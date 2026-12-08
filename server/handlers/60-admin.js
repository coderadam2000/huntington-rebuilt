'use strict';
// Reports, moderation (smod), admin permissions, account lookups, bans, the database-use view.
// docs: 'report' (id), 'mod' (uid: warns, mute, slow, fx, nick), 'notice' (uid: queued while offline), 'audit' (id).
const GUARD = require('../lib/guard');

const FOREVER = new Date('9999-01-01T00:00:00Z');
const MODE = { uwu: 'UwU mode', caps: 'Caps mode', backwards: 'Backwards mode', mime: 'Mime mode', pirate: 'Pirate mode', clown: 'Clown mode' };
const WHY_TEXT = { slur: 'Slurs or hate', sexual: 'Sexual content', bully: 'Bullying or harassment', threat: 'Threats or scary stuff', cheat: 'Cheating',
  name: 'Bad name or picture', alt: 'Alt account (ban dodging)', spam: 'Spam', other: 'Something else', bug: 'Bug' };
const FUN = { uwu: 'UwU-ified', caps: 'STUCK ON CAPS', backwards: 'talking backwards', mime: 'a mime', pirate: 'a pirate', clown: 'a clown' };
const mins = (n) => (n >= 1440 ? Math.round(n / 1440) + ' day' + (n >= 2880 ? 's' : '') : n >= 60 ? Math.round(n / 60) + ' hour' + (n >= 120 ? 's' : '') : n + ' minute' + (n === 1 ? '' : 's'));

module.exports = function (srv) {
  const st = srv.st;
  srv.mask = GUARD.mask; srv.badName = GUARD.badName; srv.hasSlur = GUARD.has; srv.tidy = GUARD.tidy; srv.guard = GUARD;
  let auditN = 0;
  srv.audit = (by, op, who, what) => st.put('audit', Date.now().toString(36) + (auditN++ % 1000), { by: st.nameOf(by), op, who, what: String(what || '').slice(0, 200), at: Date.now() });

  // ---- notices (warn, mute ...): delivered now, or at the next sign-in ----
  // kept until delivered: a page closed a moment ago still looks online for a few seconds (the relay notices a leave
  // after ~3 s), so a notice sent live stays queued until that connection is still there 8 s later
  srv.notice = (uid, n) => {
    n = Object.assign({ type: 'modNotice', at: Date.now(), nid: Math.random().toString(36).slice(2, 10) }, n);
    const q = st.get('notice', uid) || []; q.push(n); st.put('notice', uid, q.slice(-10));
    if (!srv.isOnline(uid)) return;
    const to = srv.sessionsOf(uid);
    srv.toUser(uid, n);
    setTimeout(() => {
      const now = srv.sessionsOf(uid);
      if (!to.some((c) => now.includes(c))) return;
      const left = (st.get('notice', uid) || []).filter((x) => x.nid !== n.nid);
      if (left.length) st.put('notice', uid, left); else st.del('notice', uid);
    }, 8000);
  };
  // a few seconds after sign-in: the launcher listens for these only once its pieces are up
  srv.hook('welcome', (ctx) => {
    setTimeout(() => {
      if (!srv.sessionsOf(ctx.uid).includes(ctx)) return;
      const q = st.get('notice', ctx.uid);
      if (q && q.length) { for (const n of q) ctx.send(Object.assign({}, n, { late: true })); st.del('notice', ctx.uid); }
    }, 3000);
  });

  // ---- moderation state ----
  const mod = (uid) => st.get('mod', uid) || { warns: [], fx: {} };
  const putMod = (uid, m) => { st.put('mod', uid, m); srv.cosDirty && srv.cosDirty(uid); };
  srv.modOf = mod;
  // is this person allowed to talk right now? '' = yes, else the reason
  srv.mutedText = (uid) => {
    const a = st.acct(uid);
    if (a && a.muted_until && new Date(a.muted_until) > new Date()) return 'You are muted for now.';
    const m = st.get('mod', uid);
    if (m && m.mute && m.mute > Date.now()) return 'You are muted for ' + mins(Math.ceil((m.mute - Date.now()) / 60000)) + '.';
    return '';
  };
  srv.slowSecs = (uid) => { const m = st.get('mod', uid); return m && m.slow && m.slowUntil > Date.now() ? m.slow : 0; };
  // fun effects an admin put on someone's chat
  srv.chatFx = (uid, text) => {
    const m = st.get('mod', uid); if (!m || !m.fx) return text;
    const on = (k) => m.fx[k] && m.fx[k] > Date.now();
    if (on('mime')) return '*waves arms silently*';
    if (on('uwu')) text = text.replace(/[rl]/g, 'w').replace(/[RL]/g, 'W').replace(/n([aeiou])/g, 'ny$1') + ' uwu';
    if (on('pirate')) text = text.replace(/\byou\b/gi, 'ye').replace(/\bmy\b/gi, 'me').replace(/\bhello\b|\bhi\b/gi, 'ahoy') + ', arr!';
    if (on('clown')) text = '🤡 ' + text + ' 🤡';
    if (on('caps')) text = text.toUpperCase();
    if (on('backwards')) text = Array.from(text).reverse().join('');
    return text;
  };
  srv.nickOf = (uid) => { const m = st.get('mod', uid); return m && m.nick && (!m.nick.until || m.nick.until > Date.now()) ? m.nick.text : ''; };

  // bans: account + its devices; mins 0 = forever
  srv.banAccount = (uid, minutes, reason, by) => {
    const a = st.acct(uid); if (!a) return;
    const until = minutes > 0 ? new Date(Date.now() + minutes * 60000) : FOREVER;
    const text = (minutes > 0 ? 'banned for ' + mins(minutes) : 'banned') + (reason ? ': ' + reason : '');
    st.setAcct(uid, { banned_until: until, ban_text: text });
    for (const d of a.devs || []) st.put('devban', d, { uid, text, until: minutes > 0 ? until.getTime() : 0 });
    for (const c of srv.sessionsOf(uid)) { c.err('banned', text); setTimeout(() => c.s.close('banned'), 300); }
    if (by !== undefined) srv.audit(by, 'ban', a.name, text);
    return text;
  };
  srv.unbanAccount = (uid) => {
    const a = st.acct(uid); if (!a) return;
    st.setAcct(uid, { banned_until: null, ban_text: null });
    for (const [d, b] of st.kind('devban')) if (b.uid === uid || (a.devs || []).includes(d)) st.del('devban', d);
  };
  // repeat slurs: 1 day, 3 days, 7 days, then for good
  // the n-word in chat: 1 day, 3 days, 7 days, then for good; from the second time the Server says so in #main
  const NWORD = /n+i+g+(?:a|e|u|h)/;
  srv.isNword = (t) => NWORD.test(GUARD.fold(String(t || '')).replace(/[^a-z]/g, ''));
  srv.slurStrike = (uid) => {
    const m = mod(uid), now = Date.now();
    if (m.slurAt && now - m.slurAt < 5000) return '';           // one strike per burst
    m.slurs = (m.slurs || 0) + 1; m.slurAt = now; putMod(uid, m);
    const ladder = [1440, 4320, 10080, 0], n = ladder[Math.min(m.slurs - 1, 3)];
    const t = srv.banAccount(uid, n, 'saying the n-word', null);
    const a = st.acct(uid), ord = ['first', 'second', 'third', 'fourth'][Math.min(m.slurs - 1, 3)];
    if (a && m.slurs > 1) srv.announce(a.name + ' is banned ' + (n ? 'for ' + mins(n) : 'for good') + ' for saying the n-word (' + ord + ' time' + (m.slurs > 4 ? ', ' + m.slurs + ' in all' : '') + ').');
    srv.audit(null, 'slur ban', a ? a.name : uid, t);
    return t;
  };
  srv.announce = (text) => { if (srv.serverPost) srv.serverPost('main', text); };
  // every effect an admin puts on someone (fun modes, renames, bonk, shame, and their end) goes to #effects, not #main;
  // the launcher never counts that room as unread
  srv.fxPost = (text) => { if (srv.serverPost) srv.serverPost('effects', text); };

  // ---- reports ----
  const reportsOpen = () => { let n = 0; for (const r of st.kind('report').values()) if (r.state === 'open') n++; return n; };
  srv.on('report', (ctx, m) => {
    const kind = ['player', 'message', 'bug', 'other'].includes(m.kind) ? m.kind : 'other';
    const why = String(m.why || 'other').slice(0, 20), text = String(m.text || '').slice(0, 800);
    const now = Date.now(); ctx.repAt = (ctx.repAt || []).filter((t) => t > now - 600000);
    const mine = st.get('repflood', ctx.uid) || []; const recent = mine.filter((t) => t > now - 600000);
    if (recent.length >= 5) return ctx.send({ type: 'report', ok: false, err: 'You sent a lot of reports. Try again in a few minutes.' });
    let who = null, msg = null;
    if (m.who) { const a = st.byname(m.who); if (a && a.user_id === ctx.uid) return ctx.send({ type: 'report', ok: false, err: 'That is you.' }); who = { n: a ? a.name : String(m.who).slice(0, 30), u: a ? a.user_id : null }; }
    if (kind === 'message' && m.msgId) {
      const got = srv.findMessage ? srv.findMessage(String(m.msgId)) : null;
      if (srv.findMessage && !got) return ctx.send({ type: 'report', ok: false, err: 'That message is gone.' });
      if (got) { msg = { text: String(got.text || '').slice(0, 800), convId: got.convId, msgId: got.msgId }; if (!who) who = { n: got.displayName || st.nameOf(got.userId), u: got.userId }; }
    }
    const id = now.toString(36) + Math.random().toString(36).slice(2, 5);
    st.put('report', id, { id, kind, why, text, who, msg, game: m.game ? String(m.game).slice(0, 60) : null, by: { n: ctx.acct.name, u: ctx.uid }, at: now, state: 'open', note: '' });
    recent.push(now); st.put('repflood', ctx.uid, recent);
    ctx.send({ type: 'report', ok: true, id });
    const ping = { type: 'reports', ping: 1, open: reportsOpen() };
    for (const uid of srv.online.keys()) if (srv.can(uid, 'reports')) srv.toUser(uid, ping);
  }, { rate: 'chat' });

  function reportList() {
    const all = Array.from(st.kind('report').values()).sort((a, b) => b.at - a.at).slice(0, 200);
    const times = new Map(); for (const r of st.kind('report').values()) if (r.who && r.who.u) times.set(r.who.u, (times.get(r.who.u) || 0) + 1);
    return { ok: true, open: reportsOpen(), list: all.map((r) => Object.assign({}, r, { whyText: WHY_TEXT[r.why] || r.why, times: r.who && r.who.u ? times.get(r.who.u) || 1 : 0, warns: r.who && r.who.u ? mod(r.who.u).warns.length : 0 })) };
  }
  srv.on('reportAdmin', (ctx, m) => {
    if (!srv.can(ctx.uid, 'reports')) return ctx.send({ type: 'reports', ok: false, err: 'Admins only.' });
    const op = String(m.op || 'list'), r = m.id ? st.get('report', String(m.id)) : null;
    if (op !== 'list' && !r) return ctx.send({ type: 'reports', ok: false, err: 'No such report.' });
    if (op === 'close' || op === 'reopen') { r.state = op === 'close' ? 'closed' : 'open'; r.closedBy = op === 'close' ? ctx.acct.name : null; r.closedAt = op === 'close' ? Date.now() : null; st.put('report', r.id, r); }
    else if (op === 'note') { r.note = String(m.note || '').slice(0, 400); st.put('report', r.id, r); }
    else if (op === 'resolve') {
      const act = String(m.act || 'dismiss'), reason = String(m.reason || '').slice(0, 200);
      if (act !== 'dismiss' && !(r.who && r.who.u)) return ctx.send({ type: 'reports', ok: false, err: 'There is nobody to act on in this report.' });
      if (act === 'tempban' && !srv.can(ctx.uid, 'ban') && !srv.can(ctx.uid, 'permaban')) return ctx.send({ type: 'reports', ok: false, err: 'You cannot ban.' });
      if (act === 'ban' && !srv.can(ctx.uid, 'permaban')) return ctx.send({ type: 'reports', ok: false, err: 'You cannot ban forever.' });
      if (act === 'mute' || act === 'tempban') { const no = srv.banTooLong(ctx.uid, Number(m.mins) || 60); if (no) return ctx.send({ type: 'reports', ok: false, err: no }); }
      if ((act === 'warn' || act === 'mute') && !srv.can(ctx.uid, 'moderate')) return ctx.send({ type: 'reports', ok: false, err: 'You cannot moderate.' });
      const u = r.who && r.who.u;
      if (act === 'warn') warn(ctx, u, reason || 'a report');
      else if (act === 'mute') mute(ctx, u, Math.max(1, Math.min(Number(m.mins) || 60, 43200)), reason);
      else if (act === 'tempban') srv.banAccount(u, Math.max(1, Math.min(Number(m.mins) || 60, 525600)), reason, ctx.uid);
      else if (act === 'ban') srv.banAccount(u, 0, reason, ctx.uid);
      r.state = 'closed'; r.outcome = r.did = act; r.closedBy = ctx.acct.name; r.closedAt = Date.now();
      if (m.note) { r.reply = String(m.note).slice(0, 400); srv.notice(r.by.u, { kind: 'report', text: r.reply }); }
      st.put('report', r.id, r);
      return ctx.send(Object.assign({ type: 'reports' }, reportList(), { ok: true, did: act }));
    } else if (op !== 'list') return ctx.send({ type: 'reports', ok: false, err: 'Unknown action.' });
    ctx.send(Object.assign({ type: 'reports' }, reportList()));
  });

  // ---- 2026-12-08: powers split up. Every admin keeps what they could do before, once: any admin could use the whole chat
  // console, run every room and see the Info tab; 'moderate' gave the fun effects, 'ban' gave forever bans, 'goons' gave chips.
  // After this the owner turns each off by hand. (flag 'permsV2' so it never runs twice and never undoes the owner's choices)
  srv.hook('start', () => {
    if (st.get('flag', 'permsV2')) return;
    const ANY = ['permaban', 'announce', 'inspect', 'peek', 'firehose', 'rooms', 'roomboss', 'wipe', 'invites', 'info'];
    for (const a of st.accts.values()) {
      if (a.owner || !Array.isArray(a.perms) || !a.perms.length) continue;
      const add = ANY.slice(); if (a.perms.includes('moderate')) add.push('effects'); if (a.perms.includes('goons')) add.push('chips');
      const perms = Array.from(new Set(a.perms.concat(add)));
      if (perms.length !== a.perms.length) { st.setAcct(a.user_id, { perms }); srv.audit(null, 'perms kept', a.name, perms.join(',')); }
    }
    st.put('flag', 'permsV2', { at: Date.now() });
  });

  // ---- each admin's limits, set by the owner (doc 'adminlim', uid -> { ban: most minutes, tacos: most a day }); none = no limit ----
  srv.adminLim = (uid) => { const a = st.acct(uid); if (!a || a.owner || srv.cfg.admins.includes(uid)) return {}; return st.get('adminlim', uid) || {}; };
  // the longest mute or ban this admin may give: null = fine, else the refusal
  srv.banTooLong = (uid, minutes) => { const l = srv.adminLim(uid).ban; return l && (!minutes || minutes > l) ? 'The owner lets you mute or ban for at most ' + mins(l) + '.' : null; };
  // tacos given or taken today, against the admin's daily limit: null = fine, else the refusal (and counts it when fine)
  srv.tacoBudget = (uid, n) => {
    const l = srv.adminLim(uid).tacos; if (!l) return null;
    const d = srv.dayOf(), u = st.get('adminuse', uid); const used = u && u.d === d ? u.n : 0;
    if (used + Math.abs(n) > l) return 'The owner lets you move at most ' + l + ' tacos a day (' + Math.max(0, l - used) + ' left today).';
    st.put('adminuse', uid, { d, n: used + Math.abs(n) }); return null;
  };

  // ---- smod ----
  function warn(ctx, uid, why) {
    const m = mod(uid); m.warns.push({ why: String(why || '').slice(0, 200), at: Date.now(), by: ctx.acct.name }); putMod(uid, m);
    srv.notice(uid, { kind: 'warn', text: 'Warning from an admin' + (why ? ': ' + why : '.'), n: m.warns.length, by: ctx.acct.name });
    return m.warns.length;
  }
  function mute(ctx, uid, minutes, why) {
    const m = mod(uid); m.mute = Date.now() + minutes * 60000; putMod(uid, m);
    srv.notice(uid, { kind: 'mute', text: 'You are muted for ' + mins(minutes) + (why ? ': ' + why : '.') });
  }
  // effects, and the owner's blacklist for each admin: who that admin may not put them on (doc 'fxblock', admin uid -> { u: [uid] })
  const FX_OPS = ['uwu', 'caps', 'backwards', 'mime', 'pirate', 'clown', 'nick', 'bonk', 'shame'];
  const fxBlocked = (by, uid) => { const a = st.acct(by); if (a && (a.owner || srv.cfg.admins.includes(by))) return false; const b = st.get('fxblock', by); return !!(b && b.u && b.u.includes(uid)); };
  srv.on('smod', (ctx, m) => {
    const op = String(m.op || ''), reply = (o) => ctx.send(Object.assign({ type: 'smod', op }, o));
    const need = op === 'ban' ? ['permaban'] : ['tempban', 'unban'].includes(op) ? ['ban', 'permaban'] : ['list', 'info'].includes(op) ? ['moderate', 'ban', 'effects'] : FX_OPS.includes(op) ? ['effects'] : op === 'clear' ? ['moderate', 'effects'] : ['moderate'];
    if (!need.some((p) => srv.can(ctx.uid, p))) return reply({ ok: false, err: 'Admins only.' });
    if (op === 'list') {
      const fx = [], bans = [];
      for (const [uid, x] of st.kind('mod')) { const e = {}; if (x.mute > Date.now()) e.mute = x.mute; if (x.slowUntil > Date.now()) e.slow = x.slow; if (x.nick) e.nick = x.nick; const f = {}; for (const k in x.fx || {}) if (x.fx[k] > Date.now()) f[k] = x.fx[k]; if (Object.keys(f).length) e.fx = f; if (Object.keys(e).length && st.nameOf(uid)) fx.push({ name: st.nameOf(uid), e }); }
      for (const a of st.accts.values()) if (a.banned_until && new Date(a.banned_until) > new Date()) bans.push({ name: a.name, until: new Date(a.banned_until) >= FOREVER ? 0 : new Date(a.banned_until).getTime(), reason: a.ban_text || '' });
      return reply({ ok: true, fx, bans });
    }
    const a = st.byname(m.name); if (!a) return reply({ ok: false, err: 'No account called ' + String(m.name || '').slice(0, 30) + '.' });
    const uid = a.user_id, x = mod(uid), text = String(m.text || '').slice(0, 200);
    const minutes = Math.max(1, Math.min(Math.floor(Number(m.mins) || 10), 525600));
    if (op === 'mute' || op === 'tempban') { const no = srv.banTooLong(ctx.uid, minutes); if (no) return reply({ ok: false, err: no }); }
    if (FX_OPS.includes(op) && fxBlocked(ctx.uid, uid)) return reply({ ok: false, err: 'The owner does not let you put effects on ' + a.name + '.' });
    const say = (t) => { if (m.announce) srv.announce(t); };
    switch (op) {
      case 'info': {
        let reps = 0; for (const r of st.kind('report').values()) if (r.who && r.who.u === uid) reps++;
        const ban = a.banned_until && new Date(a.banned_until) > new Date() ? { until: new Date(a.banned_until) >= FOREVER ? 0 : new Date(a.banned_until).getTime(), reason: a.ban_text } : null;
        return reply({ ok: true, name: a.name, count: x.warns.length, reports: reps, ban, warns: x.warns.slice().reverse(), fx: x.fx });
      }
      case 'warn': { const n = warn(ctx, uid, text); say(a.name + ' got a warning' + (text ? ': ' + text : '.')); return reply({ ok: true, n }); }
      case 'clearwarns': x.warns = []; putMod(uid, x); return reply({ ok: true, n: 0 });
      case 'mute': mute(ctx, uid, minutes, text); say(a.name + ' is muted for ' + mins(minutes) + '.'); return reply({ ok: true });
      case 'slow': { const secs = Math.max(2, Math.min(Number(m.secs) || 10, 600)); x.slow = secs; x.slowUntil = Date.now() + minutes * 60000; putMod(uid, x); srv.notice(uid, { kind: 'slow', text: 'Slow mode: one message every ' + secs + ' seconds for ' + mins(minutes) + '.' }); return reply({ ok: true }); }
      case 'nick': x.nick = text ? { text: text.slice(0, 24), until: Date.now() + minutes * 60000 } : null; putMod(uid, x);
        if (x.nick) srv.fxPost('For the next ' + mins(minutes) + ', ' + a.name + ' shall be known as "' + x.nick.text + '".');
        return reply({ ok: true });
      case 'uwu': case 'caps': case 'backwards': case 'mime': case 'pirate': case 'clown':
        x.fx = x.fx || {}; x.fx[op] = Date.now() + minutes * 60000; putMod(uid, x);
        srv.notice(uid, { kind: 'fun', text: MODE[op] + ' for ' + mins(minutes) + ': an admin made you ' + FUN[op] + '.' }); srv.fxPost(a.name + ' is ' + FUN[op] + ' for ' + mins(minutes) + '!'); return reply({ ok: true });
      case 'bonk': case 'shame': srv.toUser(uid, { type: 'modFx', fx: op }); srv.fxPost(op === 'bonk' ? '🔨 BONK! ' + a.name + ' got bonked.' : '🔔 Shame! Shame! The shame bell rings for ' + a.name + '.'); return reply({ ok: true });
      case 'clear': { const had = Object.values(x.fx || {}).some((t) => t > Date.now()) || !!(x.nick && (!x.nick.until || x.nick.until > Date.now())); x.fx = {}; x.nick = null; if (srv.can(ctx.uid, 'moderate')) { x.mute = 0; x.slow = 0; x.slowUntil = 0; } /* effects only: the mute stays */ putMod(uid, x); srv.notice(uid, { kind: 'clear', text: 'You are back to normal now.' }); say(a.name + ' is back to normal now.'); if (had) srv.fxPost(a.name + ' is back to normal now.'); return reply({ ok: true }); }
      case 'tempban': { const t = srv.banAccount(uid, minutes, text, ctx.uid); say(a.name + ' is ' + t); return reply({ ok: true }); }
      case 'ban': { const t = srv.banAccount(uid, 0, text, ctx.uid); say(a.name + ' is ' + t); return reply({ ok: true }); }
      case 'unban': srv.unbanAccount(uid); srv.audit(ctx.uid, 'unban', a.name, ''); return reply({ ok: true });
    }
    reply({ ok: false, err: 'Unknown action.' });
  });

  // ---- admin permissions (owner, or perm 'admins') ----
  srv.on('permsAdmin', async (ctx, m) => {
    const reply = (o) => ctx.send(Object.assign({ type: 'permsAdmin', all: srv.ALL_PERMS, help: srv.PERM_HELP }, o));
    if (!ctx.acct.owner && !srv.can(ctx.uid, 'admins')) return reply({ ok: false, err: 'Only the owner can change admins.' });
    const op = String(m.op || 'list');
    if (op === 'fxblock') {
      if (!ctx.acct.owner) return reply({ ok: false, err: 'Only the owner sets who an admin may not put effects on.' });
      const a = st.byname(m.name); if (!a) return reply({ ok: false, err: 'No account called ' + String(m.name || '').slice(0, 30) + '.' });
      const names = (Array.isArray(m.block) ? m.block : []).map((n) => String(n).trim()).filter(Boolean).slice(0, 200), u = [], bad = [];
      for (const n of names) { const b = st.byname(n); if (b) { if (!u.includes(b.user_id)) u.push(b.user_id); } else bad.push(n.slice(0, 30)); }
      if (bad.length) return reply({ ok: false, err: 'No account called ' + bad.join(', ') + '.' });
      if (u.length) st.put('fxblock', a.user_id, { u }); else st.del('fxblock', a.user_id);
      srv.audit(ctx.uid, 'effects blacklist', a.name, u.map((x) => st.nameOf(x)).join(','));
    } else if (op === 'limits') {
      if (!ctx.acct.owner) return reply({ ok: false, err: 'Only the owner sets limits.' });
      const a = st.byname(m.name); if (!a) return reply({ ok: false, err: 'No account called ' + String(m.name || '').slice(0, 30) + '.' });
      const l = m.lim || {}, o = {}, ban = Math.floor(Number(l.ban) || 0), tacos = Math.floor(Number(l.tacos) || 0);
      if (ban > 0) o.ban = Math.min(ban, 525600); if (tacos > 0) o.tacos = Math.min(tacos, 1000000);
      if (Object.keys(o).length) st.put('adminlim', a.user_id, o); else st.del('adminlim', a.user_id);
      srv.audit(ctx.uid, 'limits', a.name, JSON.stringify(o));
    } else if (op !== 'list') {
      const a = st.byname(m.name); if (!a) return reply({ ok: false, err: 'No account called ' + String(m.name || '').slice(0, 30) + '.' });
      if (a.owner) return reply({ ok: false, err: 'The owner already has everything.' });
      // someone with 'admins' who is not the owner: never themselves, never another admin-changer, never past their own powers
      const boss = ctx.acct.owner || srv.cfg.admins.includes(ctx.uid);
      if (!boss && a.user_id === ctx.uid) return reply({ ok: false, err: 'Only the owner changes your powers.' });
      if (!boss && (a.perms || []).includes('admins')) return reply({ ok: false, err: 'Only the owner changes ' + a.name + '.' });
      if (!boss) { const over = (Array.isArray(m.perms) ? m.perms : []).map(String).filter((p) => p === 'admins' || !srv.can(ctx.uid, p)); if (over.length && op !== 'remove') return reply({ ok: false, err: 'You cannot give powers you do not have: ' + over.join(', ') + '.' }); }
      let perms = op === 'remove' ? [] : op === 'add' ? (Array.isArray(m.perms) && m.perms.length ? m.perms : ['reports']) : (m.perms || []);
      perms = Array.from(new Set(perms.map(String).filter((p) => srv.ALL_PERMS[p])));
      if (op === 'add') perms = Array.from(new Set((a.perms || []).concat(perms)));
      if (!boss) {   // powers they do not hold themselves stay as the owner set them
        const keep = (a.perms || []).filter((p) => !srv.can(ctx.uid, p) || p === 'admins');
        if (op === 'remove' && keep.length) return reply({ ok: false, err: 'Only the owner can take ' + a.name + '\'s other powers away.' });
        perms = Array.from(new Set(perms.concat(keep)));
      }
      st.setAcct(a.user_id, { perms });
      srv.cosDirty && srv.cosDirty(a.user_id);
      srv.audit(ctx.uid, 'perms', a.name, perms.join(','));
      srv.staffDirty && srv.staffDirty();
      await srv.pushEco(a.user_id);
    }
    const list = Array.from(st.accts.values()).filter((a) => a.owner || (a.perms && a.perms.length)).map((a) => ({ name: a.name, owner: !!a.owner || undefined, perms: a.owner ? Object.keys(srv.ALL_PERMS) : a.perms,
      fxBlock: a.owner ? undefined : ((st.get('fxblock', a.user_id) || {}).u || []).map((x) => st.nameOf(x)).filter(Boolean),
      lim: a.owner ? undefined : st.get('adminlim', a.user_id) || {} }));
    reply({ ok: true, list, owner: !!ctx.acct.owner });
  });

  // ---- one account at a glance ----
  srv.on('acctLook', async (ctx, m) => {
    if (!srv.can(ctx.uid, 'accounts')) return ctx.send({ type: 'acctLook', ok: false, err: 'Admins only.' });
    const a = st.byname(m.name); if (!a) return ctx.send({ type: 'acctLook', ok: false, err: 'No account called ' + String(m.name || '').slice(0, 30) + '.' });
    const w = await srv.wallet(a.user_id), ix = await srv.savesIndex(a.user_id);
    ctx.send({ type: 'acctLook', ok: true, name: a.name, lastSeen: new Date(a.last_seen).getTime(), created: new Date(a.created_at).getTime(),
      goons: w.goons, chips: w.chips || 0, owned: Object.keys(w.owned).length, earned: Object.keys(w.earned).length,
      saves: Array.from(ix, ([k, e]) => ({ k, bytes: e.bytes, at: e.at })), boards: srv.lbBoardsOf(a.user_id),
      backups: (await srv.saveCopies(a.user_id)).map((c) => ({ k: c.k, at: c.at })), log: w.log.slice(-20).map((l) => ({ n: l.n, why: l.why })),
      achIds: Object.keys(w.ach), movedFrom: a.moved_from || undefined });
  });

  // ---- what the database sends us (egress) ----
  srv.on('dbOut', (ctx) => {
    if (!srv.can(ctx.uid, 'dbuse')) return ctx.send({ type: 'dbOut', ok: false, err: 'Admins only.' });
    const e = st.egress, hours = Math.max(1 / 60, (Date.now() - e.since) / 3600e3);
    const top = Array.from(e.q, ([q, x]) => ({ q, kb: Math.round(x.b / 102.4) / 10, calls: x.calls })).sort((a, b) => b.kb - a.kb).slice(0, 12);
    ctx.send({ type: 'dbOut', ok: true, mbPerHour: Math.round(e.total / 1048576 / hours * 100) / 100, hours: Math.round(hours * 10) / 10, sessions: srv.online.size, total: e.total, top });
  });
};
