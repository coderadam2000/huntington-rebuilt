'use strict';
// The one-time move from the old Grapevine server (Account tab: "Move to the new server").
//   client -> moveStart {userId, pub, sig, cnonce}   (sig = the same sign-in signature as a hello: proves the key)
//   server -> moveSign {text}   client checks text starts with 'gv-login|<old archive>|' and answers moveSig {sig}
//   server -> moveStep {step, n?, of?} ... moveDone {ok, summary | err}
// The server signs in to the old server as the player and copies everything itself (the player cannot make up
// tacos), writes it here in one go, then leaves a note on the old server (save key hgq:gvMoved) so the player's other
// devices move by themselves. The old account is not changed otherwise.
const keys = require('../lib/keys');
const { OldLink } = require('../lib/oldlink');
const { H0 } = require('./30-saves');

module.exports = function (srv) {
  const st = srv.st, cfg = srv.cfg;
  const busy = new Set();
  let running = 0; const queue = [];
  const slot = () => new Promise((r) => { if (running < 3) { running++; r(); } else queue.push(r); });
  const free = () => { const n = queue.shift(); if (n) n(); else running--; };

  srv.on('moveStart', async (ctx, m) => {
    const done = (o) => ctx.send(Object.assign({ type: 'moveDone' }, o));
    if (!cfg.old) return done({ ok: false, err: 'This server is not set up to move accounts yet.' });
    const uid = String(m.userId || ''), pub = String(m.pub || ''), cn = String(m.cnonce || '');
    if (!/^[0-9a-f]{64}$/.test(uid) || !/^[0-9a-f]{64}$/.test(pub) || !/^[0-9a-f]{8,64}$/.test(cn) ||
      !keys.verify(pub, 'gv-login|' + srv.link.archiveId + '|' + ctx.nonce + '|' + ctx.s.pid + '|' + cn, String(m.sig || ''))) return done({ ok: false, err: 'That sign-in was not valid.' });
    const have = st.acct(uid);
    if (have) return have.pub === pub ? done({ ok: true, already: true, summary: { name: have.name } }) : done({ ok: false, err: 'That recovery key does not match this account.' });
    if (busy.has(uid)) return done({ ok: false, err: 'Already moving: wait for it to finish.' });
    busy.add(uid); ctx.moveBusy = true;
    const step = (s, n, of) => ctx.send({ type: 'moveStep', step: s, n, of });
    step('queue'); await slot();
    const ol = new OldLink(cfg.old);
    try {
      step('connect');
      const signer = (text) => new Promise((res, rej) => {
        ctx.moveSig = (sig) => { ctx.moveSig = null; res(sig); };
        ctx.send({ type: 'moveSign', text });
        setTimeout(() => { if (ctx.moveSig) { ctx.moveSig = null; rej(new Error('Your browser did not sign in to the old server.')); } }, 30000);
      });
      const w = await ol.signIn({ userId: uid, pub }, signer);
      const data = await pull(ol, w, uid, step);
      step('write');
      const summary = await write(uid, pub, w, data);
      step('mark');
      // a note on the old server: every other device signed in there moves itself at its next sync
      try {
        const v = JSON.stringify({ to: srv.link.archiveId, pub: srv.link.kp.pubHex, at: Date.now() });
        const cur = data.saveList.find((x) => x.k === 'hgq:gvMoved');
        await ol.ask({ type: 'savesPut', items: [{ k: 'hgq:gvMoved', v, at: Date.now(), base: cur ? cur.h : '' }] }, 'ok', (x) => x.op === 'savesPut');
      } catch (e) { srv.log('[move] could not leave the note on the old server:', e.message); }
      srv.audit(uid, 'move', w.displayName, JSON.stringify(summary));
      done({ ok: true, summary });
      // the first move also brings the shared data (every leaderboard, the shop), once: public, so any account can read it
      if (!st.get('meta', 'imported')) {
        try { const n = await importShared(ol, data); st.put('meta', 'imported', Object.assign({ at: Date.now(), by: uid }, n)); await st.flush(); srv.log('[move] shared data copied', JSON.stringify(n)); }
        catch (e) { srv.log('[move] shared data not copied (the next move tries again):', e.message); }
      }
    } catch (e) {
      srv.log('[move]', uid.slice(0, 8), e && e.stack || e);
      done({ ok: false, err: e && e.code === 'no-account' ? 'The old server has no account for this recovery key.' : (e && e.message) || 'The move did not work.' });
    } finally { ol.close(); busy.delete(uid); ctx.moveBusy = false; free(); }
  }, { anon: true, rate: 'heavy' });
  srv.on('moveSig', (ctx, m) => { if (ctx.moveSig && /^[0-9a-f]{128}$/.test(String(m.sig || ''))) ctx.moveSig(String(m.sig)); }, { anon: true });

  // ---- everything about one player, read from the old server ----
  async function pull(ol, w, uid, step) {
    const d = { saveList: [], saves: [], eco: null, buys: {}, cat: null, friends: null, profile: null, cos: null, convs: [] };
    step('saves', 0, 0);
    const list = await ol.ask({ type: 'savesList' }, 'saves');
    d.saveList = (list.items || []).filter((x) => x && typeof x.k === 'string');
    const want = d.saveList.filter((x) => x.h !== H0 && x.k !== 'hgq:gvMoved').map((x) => x.k);
    for (let i = 0; i < want.length; i += 10) {
      const r = await ol.ask({ type: 'savesGet', keys: want.slice(i, i + 10) }, 'savesData');
      for (const it of r.items || []) if (typeof it.k === 'string' && typeof it.v === 'string') d.saves.push({ k: it.k, v: it.v, at: Number(it.at) || Date.now() });
      step('saves', Math.min(i + 10, want.length), want.length);
    }
    step('tacos');
    const eco = await ol.ask({ type: 'eco', cat: true }, 'eco', (x) => !!x.eco);
    d.eco = eco.eco || null; d.buys = eco.buys || {}; d.cat = eco.cat || null;
    step('friends');
    d.friends = await ol.ask({ type: 'friendsList' }, 'friends');
    step('profile');
    try { d.profile = await ol.ask({ type: 'profileGet', name: w.displayName }, 'profile', (x) => x.name === w.displayName, 8000); } catch (e) {}
    try { const c = await ol.ask({ type: 'cosGet', ids: [uid] }, 'cos', null, 8000); d.cos = (c.map || {})[uid] || null; } catch (e) {}
    const convs = (Array.isArray(w.convs) ? w.convs : []).filter((c) => c && c.id && c.role);
    let i = 0;
    for (const c of convs) {
      step('chats', ++i, convs.length);
      let msgs = [];
      if (!['main', 'announcements'].includes(c.id)) {
        try { const b = await ol.ask({ type: 'open', convId: c.id }, 'backlog', (x) => x.convId === c.id, 10000); msgs = b.msgs || []; } catch (e) {}
      }
      d.convs.push({ c, msgs });
    }
    return d;
  }

  // ---- shared data, once: the shop catalog and every leaderboard (top rows; players keep their old-server names) ----
  async function importShared(ol, d) {
    const out = { catalog: 0, boards: 0, rows: 0 };
    ol.gap = Number(process.env.GV_IMPORT_GAP) || 650;   // slower than one player's own requests: about 125 boards, a minute and a half
    const c = d.cat;
    if (c && Array.isArray(c.items) && c.items.length && c.boards && typeof c.boards === 'object') {
      const have = await srv.db.one("SELECT 1 AS x FROM grapevine.settings WHERE k = 'catalog'");
      if (!have) {
        const v = { items: c.items, boards: c.boards, prices: c.prices || {} };
        await srv.db.q("INSERT INTO grapevine.settings (k, v, at) VALUES ('catalog', $1, now()) ON CONFLICT (k) DO NOTHING", [JSON.stringify(v)]);
        srv.setCatalog(v); out.catalog = c.items.length;
      }
    }
    const boards = Object.keys((srv.catalog && srv.catalog.boards) || {});
    for (const board of boards) {
      let r = null;
      for (let t = 0; t < 2 && !r; t++) {
        try { r = await ol.ask({ type: 'lbGet', board }, 'lb', (x) => x.board === board, 10000); } catch (e) { if (ol.closed) throw e; }
      }
      if (!r) continue;
      out.boards++;
      for (const row of Array.isArray(r.rows) ? r.rows : []) {
        const u = String(row.u || row.userId || ''), s = Number(row.s);
        if (!/^[0-9a-f]{64}$/.test(u) || !Number.isFinite(s)) continue;
        const dd = row.d && typeof row.d === 'object' && JSON.stringify(row.d).length <= 600 ? row.d : null;
        if (srv.lbSet(u, board, s, dd)) out.rows++;
        const n = String(row.n || row.name || '').slice(0, 24);
        if (n && !st.acct(u) && !(st.get('ghost', u) || {}).n) st.put('ghost', u, { n });
      }
    }
    return out;
  }

  // ---- written here, all of it, before the player is told it worked ----
  async function write(uid, pub, w, d) {
    let name = String(w.displayName || '').trim().slice(0, 24) || 'Player-' + uid.slice(0, 6);
    const clash = st.byname(name);
    if (clash && clash.user_id !== uid) {
      // the old server's name wins: a new account that took it meanwhile gets a number added
      const other = clash.name + '-' + (100 + Math.floor(Math.random() * 900));
      st.setAcct(clash.user_id, { name: other });
      srv.notice(clash.user_id, { kind: 'warn', text: 'Your name was taken on the old server by a player who just moved here, so you are now ' + other + '. Ask an admin to change it.' });
    }
    // the owner named in the server's settings (GV_OWNER), or else the old server's owner; nobody gets it by moving first
    const named = (cfg.owners || []).includes(name.toLowerCase());
    const owner = (named || (!(cfg.owners || []).length && w.isFounder === true)) && ![...st.accts.values()].some((a) => a.owner);
    const acct = await st.addAcct({ user_id: uid, pub, name, owner, moved_at: new Date(), moved_from: cfg.old.archive });
    if (srv.hooks.signup) for (const f of srv.hooks.signup) await f(acct, null);
    // saves
    const saves = d.saves.filter((s) => s.v.length <= 400000);
    for (let i = 0; i < saves.length; i += 40) await srv.savesWrite(uid, saves.slice(i, i + 40));
    // tacos, things owned and worn, achievements paid
    const e = d.eco || {};
    const wl = await srv.wallet(uid);
    wl.goons = e.goons > 0 ? Math.floor(e.goons) : 0;
    wl.chips = e.chips > 0 ? Math.floor(e.chips) : 0;
    wl.owned = {}; for (const id of e.owned || []) if (typeof id === 'string') wl.owned[id] = 1;
    wl.owned['pfp:free-smile'] = 1;
    wl.earned = {}; for (const id of e.earned || []) if (typeof id === 'string') wl.earned[id] = 1;
    wl.equip = e.equip && typeof e.equip === 'object' ? e.equip : {};
    wl.ctitles = e.ctitles && typeof e.ctitles === 'object' ? e.ctitles : {};
    wl.ach = {}; for (const id of e.achIds || []) wl.ach[String(id)] = 1;
    wl.streak = Number(e.streak) || 0; wl.lastDay = e.checkedIn ? srv.dayOf() : ''; wl.playSec = Number(e.playSec) || 0;
    wl.buys = {};
    wl.log = (Array.isArray(e.log) ? e.log : []).slice(-30).map((l) => ({ n: Number(l.n) || 0, why: String(l.why || ''), at: Number(l.at) || Date.now() }));
    wl.log.push({ n: 0, why: 'Moved to the new server', at: Date.now() });
    srv.saveWallet(uid);
    // friends (people who have not moved yet show up once they do: same user id on both servers)
    const f = d.friends || {};
    for (const x of f.friends || []) if (/^[0-9a-f]{64}$/.test(x.userId || '') && !srv.areFriends(uid, x.userId)) srv.setFriendEdge(uid, x.userId, 'ok', uid);
    for (const x of f.incoming || []) if (/^[0-9a-f]{64}$/.test(x.userId || '')) srv.setFriendEdge(uid, x.userId, 'req', x.userId, x.at);
    for (const x of f.outgoing || []) if (/^[0-9a-f]{64}$/.test(x.userId || '')) srv.setFriendEdge(uid, x.userId, 'req', uid, x.at);
    // profile, nickname, showcase
    const p = (d.profile && d.profile.profile) || {};
    const prof = { about: String(p.about || '').slice(0, 160), status: String(p.status || '').slice(0, 60), color: /^#[0-9a-f]{6}$/.test(p.color || '') ? p.color : '' };
    if (p.ach) prof.ach = p.ach;
    if (d.cos && d.cos.nn) prof.nick = String(d.cos.nn).slice(0, 24);
    if (d.cos && Array.isArray(d.cos.tg)) prof.tags = d.cos.tg.filter((t) => t === 'admin' || t === 'owner');
    st.setAcct(uid, { profile: prof });
    // blocks and mutes (by name, for people already here)
    const bm = { block: [], mute: [] };
    for (const n of w.blocks || []) { const a = st.byname(n); if (a) bm.block.push(a.user_id); }
    for (const n of w.mutes || []) { const a = st.byname(n); if (a) bm.mute.push(a.user_id); }
    if (bm.block.length || bm.mute.length) st.put('bm', uid, bm);
    // conversations and their history
    let msgs = 0;
    for (const { c, msgs: list } of d.convs) msgs += srv.convImport ? srv.convImport(c, uid, list) : 0;
    await st.flush();
    return { name, saves: saves.length, goons: wl.goons, owned: Object.keys(wl.owned).length, earned: Object.keys(wl.earned).length,
      friends: (f.friends || []).length, chats: d.convs.length, messages: msgs, achievements: Object.keys(wl.ach).length };
  }
};
