'use strict';
// Parties (quick match), what friends are playing, the multiplayer taco bonus, player stats, the chat over a running
// game, shared Beat Lab songs, and linked calendars (.ics fetched for the launcher, which cannot fetch them itself).
const https = require('https');

module.exports = function (srv) {
  const st = srv.st, dayOf = srv.dayOf;
  const TICK = Number(process.env.MP_TICK_MS || 60000);

  // ---- parties: in memory only, gone after 2 minutes without a refresh ----
  const parties = new Map();     // code -> entry
  srv.on('partyOpen', (ctx, m) => {
    const code = String(m.code || ''); if (!/^[A-Za-z0-9-]{4,12}$/.test(code)) return;
    parties.set(code, { game: String(m.game || '').slice(0, 30), code, host: ctx.acct.name, uid: ctx.uid, n: Math.max(1, Math.min(Number(m.n) || 1, 64)),
      max: Math.max(2, Math.min(Number(m.max) || 10, 64)), pub: !!m.pub, net: /^[0-9a-f]{12}$/.test(String(m.net || '')) ? m.net : null,
      mode: m.mode ? String(m.mode).slice(0, 30) : null, at: Date.now() });
  }, { rate: 'soft' });
  srv.on('partyClose', (ctx, m) => { const p = parties.get(String(m.code || '')); if (p && p.uid === ctx.uid) parties.delete(p.code); }, { rate: 'soft' });
  srv.on('partyList', (ctx, m) => {
    const now = Date.now(), near = [], pub = [];
    for (const [c, p] of parties) {
      if (now - p.at > 120000 || !srv.isOnline(p.uid)) { parties.delete(c); continue; }
      if (m.game && p.game !== m.game) continue;
      const e = { game: p.game, code: p.code, host: p.host, n: p.n, max: p.max, mode: p.mode };
      if (m.net && p.net === m.net) near.push(Object.assign({ near: true }, e));
      else if (p.pub) pub.push(e);
    }
    ctx.send({ type: 'parties', near, pub });
  }, { rate: 'soft' });
  srv.hook('gone', (ctx) => { if (!srv.isOnline(ctx.uid)) for (const [c, p] of parties) if (p.uid === ctx.uid) parties.delete(c); });

  // ---- activity: what everyone is playing now ----
  const act = new Map();         // uid -> { game, code, gid, at }
  // where in the launcher each session is (tab, idle, chat room, screen...): only for the admins' Info tab, kept in memory
  srv.on('activity', (ctx, m) => {
    if (m.where && typeof m.where === 'object') { const w = {}; for (const k of ['tab', 'conv', 'scr', 'ua', 'rel', 'gameFor', 'lang', 'tz', 'net', 'mem', 'cpu', 'bat', 'vis']) if (m.where[k] != null) w[k] = String(m.where[k]).slice(0, k === 'ua' ? 200 : 60);
      w.idle = !!m.where.idle; w.hidden = !!m.where.hidden; w.at = Date.now(); ctx.where = w; }
    if (!m.game) { act.delete(ctx.uid); return; }
    act.set(ctx.uid, { game: String(m.game).slice(0, 60), code: m.code ? String(m.code).slice(0, 20) : null, gid: m.gid ? String(m.gid).slice(0, 30) : null, at: Date.now() });
  }, { rate: 'soft' });
  srv.hook('gone', (ctx) => { if (!srv.isOnline(ctx.uid)) act.delete(ctx.uid); });
  srv.actOf = (uid) => act.get(uid) || null;
  srv.partiesNow = () => Array.from(parties.values()).map((p) => ({ game: p.game, code: p.code, n: p.n, max: p.max, pub: !!p.pub, host: st.nameOf(p.uid) }));
  srv.on('friendsActivity', (ctx) => {
    const list = [];
    for (const f of srv.friendsOf(ctx.uid)) { const a = act.get(f); if (a && Date.now() - a.at < 180000) list.push({ uid: f, game: a.game, code: a.code || undefined, gid: a.gid || undefined }); }
    ctx.send({ type: 'factivity', list });
  }, { rate: 'soft' });

  // ---- multiplayer bonus: 2 tacos for every 10 minutes in the same party as someone else, 20 a day ----
  const MP = { cap: 20, every: 10, pay: 2 };
  async function mpState(uid) {
    const w = await srv.wallet(uid), d = dayOf();
    if (!w.mp || w.mp.d !== d) w.mp = { d, today: 0, min: 0 };
    return w;
  }
  const mpFrame = (w, playing) => ({ type: 'mpBonus', today: w.mp.today, cap: MP.cap, min: w.mp.min, every: MP.every, pay: MP.pay, playing: !!playing, happy: false });
  srv.on('mpStatus', async (ctx) => {
    const w = await mpState(ctx.uid);
    ctx.send(mpFrame(w, playingWithOthers().has(ctx.uid)));
  }, { rate: 'soft' });
  function playingWithOthers() {
    const groups = new Map(), out = new Set();
    for (const [uid, a] of act) {
      if (!a.gid || !a.code || !srv.isOnline(uid) || Date.now() - a.at > 180000) continue;
      const k = a.gid + '|' + a.code; if (!groups.has(k)) groups.set(k, new Set()); groups.get(k).add(uid);
    }
    for (const g of groups.values()) if (g.size >= 2) for (const u of g) out.add(u);
    return out;
  }
  setInterval(async () => {
    for (const uid of playingWithOthers()) {
      const w = await mpState(uid);
      if (w.mp.today >= MP.cap) { srv.toUser(uid, mpFrame(w, true)); continue; }
      w.mp.min++;
      if (w.mp.min >= MP.every) {
        w.mp.min = 0; const n = Math.min(MP.pay, MP.cap - w.mp.today); w.mp.today += n;
        await srv.ecoGive(uid, n, 'Played with others');
      } else srv.saveWallet(uid);
      srv.toUser(uid, mpFrame(w, true));
    }
    statTick();
  }, TICK).unref();

  // ---- stats ----
  function dayRec(d) { return st.get('day', d) || { d, players: 0, minutes: 0, peak: 0, users: {} }; }
  function statTick() {
    const d = dayOf(), r = dayRec(d);
    const on = srv.online.size; let ch = false;
    if (on > r.peak) { r.peak = on; ch = true; }
    for (const uid of srv.online.keys()) if (!r.users[uid]) { r.users[uid] = 1; r.players++; ch = true; }
    if (ch) st.put('day', d, r);
  }
  srv.statPlay = (uid, game) => {
    const d = dayOf(), r = dayRec(d); r.minutes++; if (!r.users[uid]) { r.users[uid] = 1; r.players++; } st.put('day', d, r);
    if (!game) return;
    const g = st.get('gday', d) || {}; const e = g[game] || (g[game] = { minutes: 0, users: {} }); e.minutes++; e.users[uid] = 1; st.put('gday', d, g);
  };
  let statsCache = null;
  srv.on('statsGet', (ctx) => {
    if (statsCache && Date.now() - statsCache.at < 30000) return ctx.send(Object.assign({}, statsCache.f, { online: srv.online.size }));
    const days = Array.from(st.kind('day').keys()).sort();
    const perDay = days.slice(-60).map((d) => { const r = st.get('day', d); return { d, players: r.players, minutes: r.minutes, peak: r.peak }; });
    const games = (n) => {
      const since = new Date(Date.now() - n * 86400e3).toISOString().slice(0, 10), tot = new Map();
      for (const [d, g] of st.kind('gday')) if (d >= since) for (const name in g) { const e = tot.get(name) || { name, minutes: 0, plays: 0 }; e.minutes += g[name].minutes; e.plays += Object.keys(g[name].users).length; tot.set(name, e); }
      return Array.from(tot.values()).sort((a, b) => b.minutes - a.minutes).slice(0, 15);
    };
    const now = new Map();
    for (const [uid, a] of act) if (srv.isOnline(uid) && Date.now() - a.at < 180000) { const n = a.game.replace(/\s+v?\d+(\.\d+)*$/, ''); now.set(n, (now.get(n) || 0) + 1); }
    const f = { type: 'stats', online: srv.online.size, today: dayOf(), since: days[0] || dayOf(), perDay, week: games(7), month: games(30),
      playingNow: Array.from(now, ([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n) };
    statsCache = { at: Date.now(), f };
    ctx.send(f);
  }, { rate: 'soft' });

  // ---- chat over a running game: not stored ----
  const rooms = new Map();       // room -> Set(ctx)
  const roomOk = (r) => /^g:[A-Za-z0-9 .&'!:-]{1,40}$/.test(r) || /^p:[a-z0-9-]{1,30}:[A-Za-z0-9-]{4,12}$/.test(r);
  function leaveRoom(ctx) {
    const r = ctx.gchat; if (!r) return; ctx.gchat = null;
    const set = rooms.get(r); if (!set) return; set.delete(ctx);
    if (!set.size) rooms.delete(r); else for (const c of set) c.send({ type: 'gchat', room: r, n: set.size });
  }
  srv.on('gchatJoin', (ctx, m) => {
    leaveRoom(ctx);
    const r = String(m.room || ''); if (!r || !roomOk(r)) return;
    ctx.gchat = r; if (!rooms.has(r)) rooms.set(r, new Set()); const set = rooms.get(r); set.add(ctx);
    for (const c of set) c.send({ type: 'gchat', room: r, n: set.size });
  }, { rate: 'soft' });
  srv.on('gchatSay', (ctx, m) => {
    const r = String(m.room || ''); if (ctx.gchat !== r) return ctx.send({ type: 'gchat', room: r, err: 'Join the chat first.' });
    let text = srv.tidy(String(m.text || '').trim().slice(0, 300)); if (!text) return;
    if (srv.hasSlur(text)) { srv.spinWheel(ctx); return; }
    const muted = srv.mutedText(ctx.uid); if (muted) return ctx.send({ type: 'gchat', room: r, err: muted });
    const now = Date.now(), slow = srv.slowSecs(ctx.uid);
    if (slow && ctx.gchatAt && now - ctx.gchatAt < slow * 1000) return ctx.send({ type: 'gchat', room: r, err: 'Slow mode: wait a few seconds.' });
    const wait = srv.guard.spam(ctx.gspam || (ctx.gspam = {}), text, now);
    if (wait) return ctx.send({ type: 'gchat', room: r, err: 'Slow down a little.' });
    ctx.gchatAt = now; text = srv.chatFx(ctx.uid, text);
    const from = srv.nickOf(ctx.uid) || srv.profileOf(ctx.uid).nick || ctx.acct.name;
    for (const c of rooms.get(r) || []) if (!srv.blockedBy(c.uid, ctx.uid)) c.send({ type: 'gchat', room: r, from, real: ctx.acct.name, uid: ctx.uid, text });
  }, { rate: 'chat' });
  srv.hook('gone', leaveRoom);

  // ---- songs ----
  srv.on('songShare', (ctx, m) => {
    const name = String(m.name || '').trim().slice(0, 60), data = String(m.data || '');
    if (!name || !data || data.length > 200000) return ctx.send({ type: 'song', ok: false, err: 'That song cannot be shared.' });
    const d = dayOf(), n = st.get('songday', ctx.uid) || { d, n: 0 }; if (n.d !== d) { n.d = d; n.n = 0; }
    if (n.n >= 10) return ctx.send({ type: 'song', ok: false, err: 'You can share 10 songs a day.' });
    let code; do code = String(100000 + Math.floor(Math.random() * 900000)); while (st.get('song', code));
    st.put('song', code, { name: srv.mask(name), by: ctx.uid, at: Date.now(), data });
    n.n++; st.put('songday', ctx.uid, n);
    if (m.post && srv.serverPost) srv.serverPost('music', `🎵 ${ctx.acct.name} shared "${srv.mask(name)}": code ${code} (open it in Beat Lab)`);
    ctx.send({ type: 'song', ok: true, code });
  }, { rate: 'chat' });
  srv.on('songGet', (ctx, m) => {
    const s = st.get('song', String(m.code || ''));
    if (!s) return ctx.send({ type: 'song', ok: false, err: 'No song with that code.' });
    ctx.send({ type: 'song', ok: true, name: s.name, by: st.nameOf(s.by), at: s.at, data: s.data });
  }, { rate: 'soft' });

  // ---- linked calendars ----
  srv.cfg.feats.push('calIcs');
  const CAL_HOSTS = /^(calendar\.google\.com|([a-z0-9-]+\.)*icloud\.com|outlook\.live\.com|outlook\.office365\.com)$/;
  const calCache = new Map();
  function fetchIcs(url, hops) {
    return new Promise((resolve) => {
      let u; try { u = new URL(url); } catch (e) { return resolve({ err: 'That is not a calendar link.' }); }
      if (u.protocol !== 'https:' || !CAL_HOSTS.test(u.hostname)) return resolve({ err: 'Only Google, Apple (iCloud) and Outlook calendar links work.' });
      const req = https.get(u, { timeout: 10000, headers: { 'user-agent': 'TacoGames-Calendar/1', accept: 'text/calendar,*/*' } }, (res) => {
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) { res.resume(); return hops >= 3 ? resolve({ err: 'Too many redirects.' }) : resolve(fetchIcs(new URL(res.headers.location, u).toString(), hops + 1)); }
        if (res.statusCode === 404 || res.statusCode === 410) { res.resume(); return resolve({ err: 'not-found' }); }
        if (res.statusCode !== 200) { res.resume(); return resolve({ err: 'The calendar server said ' + res.statusCode + '.' }); }
        let n = 0; const parts = [];
        res.on('data', (c) => { n += c.length; if (n > 3 * 1048576) { req.destroy(); resolve({ err: 'That calendar is too big.' }); } else parts.push(c); });
        res.on('end', () => resolve({ text: Buffer.concat(parts).toString('utf8') }));
      });
      req.on('timeout', () => { req.destroy(); resolve({ err: 'The calendar did not answer.' }); });
      req.on('error', () => resolve({ err: 'Could not reach that calendar.' }));
    });
  }
  srv.on('calIcs', async (ctx, m) => {
    const url = String(m.url || '').slice(0, 2000), rid = m.rid;
    const c = calCache.get(url);
    const r = c && Date.now() - c.at < 600000 ? c.r : await fetchIcs(url, 0);
    if (!c || c.r !== r) calCache.set(url, { at: Date.now(), r });
    if (calCache.size > 300) calCache.delete(calCache.keys().next().value);
    ctx.send(Object.assign({ type: 'calIcs', rid }, r.err ? { ok: false, err: r.err } : { ok: true, text: r.text }));
  }, { rate: 'soft' });
};
