'use strict';
// The Grapevine tab: rooms, groups, DMs, sub-rooms, roles and permissions, moderation, history, reactions, receipts.
// A conversation is a doc (kind 'conv'); its messages are rows in grapevine.messages (seq per conversation). The last
// messages of each conversation are kept in memory after the first look, so opening a room costs no database read.
const crypto = require('crypto');

const OFFICIAL = [['announcements', '#announcements'], ['main', '#main'], ['mp-codes', '#mp-codes'], ['music', '#music'], ['bugs', '#bugs'], ['effects', '#effects']];
const SERVER_ONLY = ['announcements', 'effects'];   // only the server (and admins) post here; #effects gets every effect an admin puts on someone
const CAPS = ['post', 'invite', 'subrooms', 'rename', 'freeze', 'unfrozen', 'moderate', 'roles', 'assign', 'privacy'];
const KEEP = 150, BACKLOG = 100;
const newId = (p) => p + '-' + crypto.randomBytes(5).toString('hex');

module.exports = function (srv) {
  const st = srv.st;
  const conv = (id) => st.get('conv', String(id || ''));
  const save = (c) => st.put('conv', c.id, c);
  const seqs = new Map();           // convId -> last seq
  const recent = new Map();         // convId -> [message] (newest last), loaded on first look
  const byMsg = new Map();          // msgId -> message (for everything in `recent`)
  const myConvs = new Map();        // uid -> Set(convId)
  const cursors = (uid) => st.get('cursor', uid) || {};

  // for the admins' Info tab: all from memory
  srv.chatStats = () => {
    const kinds = {}; let msgs = 0; const rooms = [];
    for (const c of st.kind('conv').values()) { kinds[c.kind] = (kinds[c.kind] || 0) + 1; const n = seqs.get(c.id) || 0; msgs += n; if (c.kind === 'room' && !c.parentId) rooms.push({ name: c.name, members: Object.keys(c.members).length, msgs: n }); }
    return { kinds, msgs, rooms: rooms.sort((x, y) => y.msgs - x.msgs).slice(0, 20) };
  };
  srv.convCountOf = (uid) => { const s = myConvs.get(uid); return s ? s.size : 0; };
  srv.convName = (id) => { const c = conv(id); return c ? (c.kind === 'dm' ? 'a DM' : c.name) : ''; };
  function indexMember(c, uid, on) { let s = myConvs.get(uid); if (!s) myConvs.set(uid, (s = new Set())); if (on) s.add(c.id); else s.delete(c.id); }
  srv.hook('start', async () => {
    for (const r of await srv.db.all('SELECT conv_id, max(seq) AS s FROM grapevine.messages GROUP BY conv_id')) seqs.set(r.conv_id, Number(r.s));
    for (const c of st.kind('conv').values()) for (const u of Object.keys(c.members)) indexMember(c, u, true);
    for (const [id, name] of OFFICIAL) if (!conv(id)) save({ id, kind: 'room', name, official: true, created: Date.now(), members: {}, bans: [], roles: [], perms: { member: { post: !SERVER_ONLY.includes(id) } }, overrides: {} });
    // every account is in the official rooms
    for (const a of st.accts.values()) joinOfficial(a.user_id);
    dailyWipeTimer();
  });
  function joinOfficial(uid) {
    for (const [id] of OFFICIAL) { const c = conv(id); if (c && !c.members[uid] && !(c.bans || []).includes(uid)) { c.members[uid] = { role: 'member', roles: defRoles(c), at: Date.now() }; indexMember(c, uid, true); save(c); } }
  }
  srv.hook('signup', (a) => joinOfficial(a.user_id));
  const defRoles = (c) => (c.roles || []).filter((r) => r.def).map((r) => r.id);
  const top = (c) => (c && c.parentId ? conv(c.parentId) || c : c);
  const isMember = (c, uid) => !!(c && c.members[uid]);

  // ---- permissions ----
  // an admin's powers in rooms come from the owner's ticks: 'roomboss' = owner of every room; 'moderate' = may moderate anywhere
  const boss = (uid) => srv.can(uid, 'roomboss');
  function can(c, uid, cap) {
    if (!c) return false;
    if (boss(uid)) return true;
    if (cap === 'moderate' && srv.can(uid, 'moderate')) return true;
    const t = top(c), m = t.members[uid]; if (!m) return false;
    if (m.role === 'owner') return true;
    if (t.basic && ['post', 'invite', 'rename'].includes(cap)) return true;
    if (t.basic) return false;
    const base = (t.perms && t.perms.member) || {};
    if (cap in base ? base[cap] : cap === 'post') return true;
    for (const rid of m.roles || []) { const r = (t.roles || []).find((x) => x.id === rid); if (r && r.perms && r.perms[cap]) return true; }
    return false;
  }
  function standing(c, uid) {
    // the site owner outranks everyone, room owners included; an admin with 'roomboss' ranks with room owners
    const t = top(c), ac = st.acct(uid); if (ac && ac.owner) return Infinity; if (boss(uid)) return 1e12;
    if (srv.can(uid, 'moderate')) return 1e6;
    const m = t && t.members[uid]; if (!m) return -1;
    if (m.role === 'owner') return 1e12;
    let s = 0; for (const rid of m.roles || []) { const r = (t.roles || []).find((x) => x.id === rid); if (r) s = Math.max(s, (r.pos || 0) + 1); }
    if (!s && can(c, uid, 'moderate')) s = 0.25;
    return s;
  }
  function overrideAllows(c, uid, what) {
    const o = c.overrides || {}, t = top(c), m = t.members[uid];
    if (boss(uid) || (m && m.role === 'owner')) return true;
    let base = o.everyone && typeof o.everyone[what] === 'boolean' ? o.everyone[what] : true;
    let anyT = false, anyF = false;
    for (const rid of (m && m.roles) || []) { const x = o[rid]; if (x && x[what] === true) anyT = true; if (x && x[what] === false) anyF = true; }
    return anyT ? true : anyF ? false : base;
  }
  const canPost = (c, uid) => (SERVER_ONLY.includes(c.id) ? srv.can(uid, 'announce') : can(c, uid, 'post') && overrideAllows(c, uid, 'post'));

  // ---- snapshots ----
  function memberList(c) {
    const ids = Object.keys(c.members);
    const pick = c.official && ids.length > 150 ? ids.filter((u) => srv.isOnline(u)).slice(0, 150) : ids;
    return pick.map((u) => ({ userId: u, name: st.nameOf(u), role: c.members[u].role, online: srv.isOnline(u), roles: c.members[u].roles || [] })).filter((x) => x.name);
  }
  function snap(c, uid, extra) {
    const t = top(c), m = c.members[uid] || (c.parentId && t.members[uid] ? { role: t.members[uid].role } : null);
    const cur = cursors(uid)[c.id] || 0, seq = seqs.get(c.id) || 0;
    const o = { type: 'conv', id: c.id, kind: c.kind, name: c.kind === 'dm' ? '' : c.name, role: m ? (m.role || 'member') : null, notify: (m && m.notify) || 'all',
      unread: m ? Math.max(0, seq - cur) : 0, frozen: !!c.frozen, private: !!c.private, basic: !!c.basic, parentId: c.parentId || undefined,
      perms: t.perms || { member: { post: true } }, roles: t.roles || [], myRoles: (t.members[uid] && t.members[uid].roles) || [], overrides: c.overrides || {},
      subrooms: c.parentId ? [] : subs(c).map((s) => ({ id: s.id, name: s.name, members: Object.keys(s.members).length, overrides: s.overrides || {} })),
      silencedUntil: (m && m.silencedUntil) || 0, members: memberList(c) };
    if (c.parentId && !overrideAllows(c, uid, 'view')) o.hidden = true;
    return Object.assign(o, extra || {});
  }
  const subs = (c) => Array.from(st.kind('conv').values()).filter((s) => s.parentId === c.id);
  function pushConv(c, extra) { for (const u of Object.keys(c.members)) if (srv.isOnline(u)) srv.toUser(u, snap(c, u, extra)); }
  function gone(c, uid, reason) { srv.toUser(uid, { type: 'convGone', convId: c.id, reason }); }
  function roomDir() {
    return Array.from(st.kind('conv').values()).filter((c) => c.kind === 'room' && !c.private && !c.parentId && !c.official)
      .map((c) => ({ id: c.id, name: c.name, members: Object.keys(c.members).length }));
  }
  const pushRooms = () => srv.toAll({ type: 'rooms', rooms: roomDir() }, (x) => !x.lite);
  function roster() { const out = []; for (const set of srv.online.values()) for (const x of set) if (!x.lite) out.push({ peerId: x.s.pid, userId: x.uid, displayName: x.acct.name, pub: x.acct.pub }); return out; }
  let rosterT = null;
  const pushRoster = () => { clearTimeout(rosterT); rosterT = setTimeout(() => srv.toAll({ type: 'roster', peers: roster() }, (x) => !x.lite), 1500); };

  srv.hook('welcomeFields', (ctx, w) => {
    if (ctx.lite) return;
    joinOfficial(ctx.uid);
    w.convs = Array.from(myConvs.get(ctx.uid) || []).map((id) => conv(id)).filter(Boolean).map((c) => snap(c, ctx.uid));
    w.rooms = roomDir(); w.roster = roster(); w.opsPin = !!st.get('flag', 'opsPin');
  });
  srv.hook('welcome', (ctx) => { if (!ctx.lite) pushRoster(); });
  srv.hook('gone', (ctx) => { if (!ctx.lite) pushRoster(); });

  // ---- messages ----
  async function history(c) {
    let r = recent.get(c.id); if (r) return r;
    const rows = await st.read('backlog', `SELECT * FROM grapevine.messages WHERE conv_id = $1 ${c.id === 'main' ? 'AND ts >= $3' : ''} ORDER BY seq DESC LIMIT $2`,
      c.id === 'main' ? [c.id, KEEP, dayStart()] : [c.id, KEEP]);
    if (recent.has(c.id)) return recent.get(c.id);
    r = rows.reverse().map(rowMsg); recent.set(c.id, r);
    for (const m of r) byMsg.set(m.msgId, m);
    return r;
  }
  const rowMsg = (r) => ({ convId: r.conv_id, msgId: r.msg_id, userId: r.user_id, displayName: r.name, text: r.deleted ? '' : r.text, ts: Number(r.ts), seq: r.seq,
    kind: r.kind, replyTo: r.reply_to || null, reactions: r.reactions || undefined, edited: r.edited || undefined, deleted: r.deleted || undefined });
  function remember(c, m) { const r = recent.get(c.id); if (r) { r.push(m); if (r.length > KEEP) byMsg.delete(r.shift().msgId); } byMsg.set(m.msgId, m); }
  srv.findMessage = (id) => byMsg.get(id) || null;
  // deletes one message for everyone (the console's tombstone, and acting on a report); false = too old to find
  srv.tombstone = (id) => {
    const x = byMsg.get(id); if (!x) return false; const c = conv(x.convId); x.deleted = true; x.text = '';
    st.write("UPDATE grapevine.messages SET deleted = true, text = '' WHERE msg_id = $1", [x.msgId]);
    if (c) for (const u of Object.keys(c.members)) srv.toUser(u, { type: 'del', convId: c.id, targetId: x.msgId });
    return true;
  };
  function store(c, m) {
    st.write(`INSERT INTO grapevine.messages (conv_id, seq, msg_id, user_id, name, text, kind, reply_to, ts) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT DO NOTHING`,
      [c.id, m.seq, m.msgId, m.userId, m.displayName, m.text, m.kind, m.replyTo, m.ts]);
  }
  function post(c, m) {
    const seq = (seqs.get(c.id) || 0) + 1; seqs.set(c.id, seq);
    m.seq = seq; m.convId = c.id; m.ts = Date.now(); store(c, m); remember(c, m);
    const f = Object.assign({ type: 'chat' }, m);
    for (const u of Object.keys(c.members)) if (srv.isOnline(u)) srv.toUser(u, f);
    for (const set of srv.online.values()) for (const x of set) if (x.hose && !c.members[x.uid] && srv.can(x.uid, 'firehose')) x.send(f);
    return m;
  }
  srv.serverPost = (convId, text) => { const c = conv(convId); if (c) post(c, { msgId: newId('srv'), userId: 'server', displayName: 'Server', text: String(text).slice(0, 4000), kind: 'text', replyTo: null }); };

  function dayStart() { const d = srv.dayOf(); const t = new Date(d + 'T00:00:00-05:00').getTime(); return Date.now() - t > 86400e3 ? t + 3600e3 : t; }
  function dailyWipeTimer() {
    let last = srv.dayOf();
    setInterval(() => {
      const d = srv.dayOf(); if (d === last) return; last = d;
      const c = conv('main'); if (!c) return;
      recent.set('main', []);
      const since = Date.now();
      for (const u of Object.keys(c.members)) if (srv.isOnline(u)) srv.toUser(u, { type: 'convCleared', convId: 'main', since, daily: true });
    }, 30000).unref();
  }

  const need = (ctx, m, member) => {
    const c = conv(m.convId);
    if (!c) { ctx.err('gone', 'That conversation is gone.', { convId: m.convId }); return null; }
    if (member !== false && !isMember(c, ctx.uid) && !(c.parentId && isMember(top(c), ctx.uid))) { ctx.err('not-member', 'You are not in that conversation.', { convId: c.id }); return null; }
    return c;
  };
  const toast = (ctx, text, extra) => ctx.err('refused', text, extra);

  srv.on('chat', async (ctx, m) => {
    const c = need(ctx, m); if (!c) return;
    const msgId = String(m.msgId || '').slice(0, 64); if (!msgId) return;
    await history(c);
    const dup = byMsg.get(msgId);
    if (dup) { if (dup.userId === ctx.uid) ctx.send(Object.assign({ type: 'chat' }, dup)); return; }
    const kind = m.kind === 'image' ? 'image' : 'text';
    let text = String(m.text || '');
    if (kind === 'image') { if (!/^data:image\/(jpeg|png|webp|gif);base64,/.test(text) || text.length > 390000) return toast(ctx, 'That picture is too big.', { msgId }); }
    else { text = text.slice(0, 2000).trim(); if (!text) return; }
    if (kind === 'text' && srv.hasSlur(text)) return srv.isNword(text) ? srv.slurStrike(ctx.uid) : srv.spinWheel(ctx, { msgId, convId: c.id });
    if (c.frozen && !can(c, ctx.uid, 'unfrozen')) return ctx.err('frozen', 'This room is frozen: nobody can post for now.', { msgId, convId: c.id });
    const mm = c.members[ctx.uid];
    if (mm && mm.silencedUntil && mm.silencedUntil > Date.now()) return ctx.err('silenced', 'You are silenced in this room for now.', { msgId, convId: c.id });
    const muted = srv.mutedText(ctx.uid); if (muted) return ctx.err('silenced', muted, { msgId, convId: c.id });
    if (!canPost(c, ctx.uid)) return ctx.err('frozen', SERVER_ONLY.includes(c.id) ? 'Only the server posts here.' : 'You cannot post here.', { msgId, convId: c.id });
    const now = Date.now(), slow = srv.slowSecs(ctx.uid);
    if (slow && ctx.chatAt && now - ctx.chatAt < slow * 1000) return ctx.err('slow', 'Slow mode: one message every ' + slow + ' seconds.', { msgId, wait: slow * 1000 - (now - ctx.chatAt) });
    if (kind === 'text') {
      const sp = st.get('spam', ctx.uid) || {}; ctx.spamSt = ctx.spamSt || sp;
      const wait = srv.guard.spam(ctx.spamSt, text, now);
      if (wait) return ctx.err('slow', 'Slow down: wait ' + Math.ceil(wait / 1000) + ' s.', { msgId, wait });
      text = srv.chatFx(ctx.uid, srv.mask(srv.tidy(text)));
    }
    ctx.chatAt = now;
    const name = srv.nickOf(ctx.uid) || ctx.acct.name;
    post(c, { msgId, userId: ctx.uid, displayName: name, text, kind, replyTo: m.replyTo ? String(m.replyTo).slice(0, 64) : null });
  }, { rate: 'chat' });

  async function target(ctx, m) {
    const c = need(ctx, m); if (!c) return null;
    await history(c);
    const t = byMsg.get(String(m.targetId || ''));
    if (!t || t.convId !== c.id) { toast(ctx, 'That message is too old to change.'); return null; }
    return { c, t };
  }
  srv.on('edit', async (ctx, m) => {
    const x = await target(ctx, m); if (!x) return;
    if (x.t.userId !== ctx.uid || x.t.kind !== 'text' || x.t.deleted) return toast(ctx, 'You can only edit your own messages.');
    const text = srv.mask(srv.tidy(String(m.text || '').slice(0, 2000).trim())); if (!text || srv.hasSlur(text)) return;
    x.t.text = text; x.t.edited = true;
    st.write('UPDATE grapevine.messages SET text = $3, edited = true WHERE conv_id = $1 AND seq = $2', [x.c.id, x.t.seq, text]);
    for (const u of Object.keys(x.c.members)) srv.toUser(u, { type: 'edit', convId: x.c.id, targetId: x.t.msgId, text });
  });
  srv.on('del', async (ctx, m) => {
    const x = await target(ctx, m); if (!x) return;
    if (x.t.userId !== ctx.uid && !(can(x.c, ctx.uid, 'moderate') && standing(x.c, ctx.uid) > standing(x.c, x.t.userId))) return toast(ctx, 'You can only delete your own messages.');
    x.t.deleted = true; x.t.text = '';
    st.write("UPDATE grapevine.messages SET deleted = true, text = '' WHERE conv_id = $1 AND seq = $2", [x.c.id, x.t.seq]);
    for (const u of Object.keys(x.c.members)) srv.toUser(u, { type: 'del', convId: x.c.id, targetId: x.t.msgId });
  });
  srv.on('react', async (ctx, m) => {
    const x = await target(ctx, m); if (!x) return;
    const emoji = String(m.emoji || '').slice(0, 16); if (!emoji) return;
    const r = x.t.reactions || (x.t.reactions = {}), list = new Set(r[emoji] || []), name = ctx.acct.name;
    if (m.on) list.add(name); else list.delete(name);
    if (list.size) r[emoji] = Array.from(list).slice(0, 200); else delete r[emoji];
    st.write('UPDATE grapevine.messages SET reactions = $3 WHERE conv_id = $1 AND seq = $2', [x.c.id, x.t.seq, JSON.stringify(r)]);
    for (const u of Object.keys(x.c.members)) srv.toUser(u, { type: 'react', convId: x.c.id, targetId: x.t.msgId, emoji, name, on: !!m.on });
  }, { rate: 'chat' });
  srv.on('typing', (ctx, m) => {
    const c = conv(m.convId); if (!c || !isMember(c, ctx.uid) || Object.keys(c.members).length > 300) return;
    const name = srv.nickOf(ctx.uid) || ctx.acct.name;
    for (const u of Object.keys(c.members)) if (u !== ctx.uid) srv.toUser(u, { type: 'typing', convId: c.id, name });
  }, { rate: 'soft' });
  const cursorDirty = new Set();
  setInterval(() => { for (const u of cursorDirty) { const cur = st.get('cursor', u); if (cur) st.put('cursor', u, cur); } cursorDirty.clear(); }, 30000).unref();
  srv.on('seen', (ctx, m) => {
    const c = conv(m.convId); if (!c || !isMember(c, ctx.uid)) return;
    const seq = Math.max(0, Math.min(Number(m.seq) || 0, seqs.get(c.id) || 0));
    const cur = cursors(ctx.uid); if ((cur[c.id] || 0) >= seq) return;
    cur[c.id] = seq; st.kind('cursor').set(ctx.uid, cur); cursorDirty.add(ctx.uid);
    if (Object.keys(c.members).length <= 50) for (const u of Object.keys(c.members)) if (u !== ctx.uid) srv.toUser(u, { type: 'seen', convId: c.id, userId: ctx.uid, seq });
  }, { rate: 'soft' });
  srv.on('open', async (ctx, m) => {
    const c = need(ctx, m); if (!c) return;
    if (c.parentId && !overrideAllows(c, ctx.uid, 'view')) return;
    const r = await history(c);
    const msgs = r.slice(-BACKLOG).map((x) => Object.assign({}, x));
    const f = { type: 'backlog', convId: c.id, msgs, cursor: cursors(ctx.uid)[c.id] || 0 };
    if (c.id === 'main') f.since = dayStart();
    ctx.send(f);
  }, { rate: 'soft' });
  srv.on('syncConv', (ctx, m) => { const c = conv(m.convId); if (c) ctx.send(isMember(c, ctx.uid) || (c.parentId && isMember(top(c), ctx.uid)) ? snap(c, ctx.uid) : { type: 'conv', id: c.id, role: null }); }, { rate: 'soft' });
  srv.on('listRooms', (ctx) => ctx.send({ type: 'rooms', rooms: roomDir() }), { rate: 'soft' });

  // ---- making and joining ----
  function addMember(c, uid, role) { c.members[uid] = { role: role || 'member', roles: defRoles(top(c)), at: Date.now() }; indexMember(c, uid, true); }
  function removeMember(c, uid) { delete c.members[uid]; indexMember(c, uid, false); }
  srv.on('dm', (ctx, m) => {
    const t = st.byname(m.name); if (!t) return ctx.err('no-such-name', 'No account called ' + String(m.name || '').slice(0, 30) + '.');
    if (t.user_id === ctx.uid) return toast(ctx, 'That is you.');
    if (srv.blockedBy(t.user_id, ctx.uid)) return toast(ctx, 'You cannot message ' + t.name + '.');
    const id = 'dm-' + crypto.createHash('sha256').update([ctx.uid, t.user_id].sort().join('|')).digest('hex').slice(0, 16);
    let c = conv(id);
    if (!c) { c = { id, kind: 'dm', name: '', created: Date.now(), members: {}, bans: [], roles: [], perms: { member: { post: true } }, overrides: {} }; addMember(c, ctx.uid, 'member'); addMember(c, t.user_id, 'member'); save(c); }
    ctx.send(snap(c, ctx.uid, { requested: true }));
    srv.toUser(t.user_id, snap(c, t.user_id));
  });
  srv.on('createConv', (ctx, m) => {
    const kind = m.kind === 'group' ? 'group' : 'room';
    let name = String(m.name || '').replace(/^#+/, '').trim().slice(0, 40);
    if (!name || srv.badName(name)) return toast(ctx, 'Pick a different name.');
    name = srv.mask(name);
    let parent = null;
    if (m.parentId) { parent = conv(m.parentId); if (!parent || parent.parentId || !can(parent, ctx.uid, 'subrooms')) return toast(ctx, 'You cannot make rooms in there.'); }
    const mineCount = Array.from(st.kind('conv').values()).filter((c) => c.creator === ctx.uid && !c.parentId).length;
    if (!parent && mineCount >= 20 && !srv.isAdmin(ctx.uid)) return toast(ctx, 'You already made 20 rooms.');
    const c = { id: newId(kind === 'group' ? 'g' : 'r'), kind, name: kind === 'room' ? '#' + name : name, creator: ctx.uid, created: Date.now(), members: {}, bans: [],
      private: kind === 'group' || !!m.priv, basic: !!m.basic && !parent, parentId: parent ? parent.id : undefined, roles: [], perms: { member: { post: true } }, overrides: {} };
    addMember(c, ctx.uid, parent ? 'member' : 'owner'); save(c);
    ctx.send(snap(c, ctx.uid, { requested: true }));
    if (parent) pushConv(parent);
    if (c.kind === 'room' && !c.private && !parent) pushRooms();
  });
  srv.on('join', (ctx, m) => {
    const c = conv(m.convId); if (!c) return toast(ctx, 'That room is not open.');
    if (isMember(c, ctx.uid)) return ctx.send(snap(c, ctx.uid, { requested: true }));
    if ((c.bans || []).includes(ctx.uid)) return toast(ctx, 'You are banned from that room.');
    const ok = c.parentId ? isMember(top(c), ctx.uid) && overrideAllows(c, ctx.uid, 'view') : (c.kind === 'room' && !c.private) || boss(ctx.uid);
    if (!ok) return toast(ctx, 'That room is not open.');
    addMember(c, ctx.uid); save(c);
    ctx.send(snap(c, ctx.uid, { requested: true })); pushConv(c);
    if (!c.parentId && !c.private) pushRooms();
  });
  srv.on('leave', (ctx, m) => {
    const c = conv(m.convId); if (!c || !isMember(c, ctx.uid)) return;
    if (c.official) return toast(ctx, 'Everyone stays in the official rooms.');
    const wasOwner = c.members[ctx.uid].role === 'owner';
    removeMember(c, ctx.uid);
    if (wasOwner) { const next = Object.entries(c.members).sort((a, b) => a[1].at - b[1].at)[0]; if (next) next[1].role = 'owner'; }
    if (!Object.keys(c.members).length && c.kind !== 'room') st.del('conv', c.id); else save(c);
    gone(c, ctx.uid, 'left'); pushConv(c);
    if (c.kind === 'room' && !c.private) pushRooms();
  });
  function deleteConv(c) {
    for (const s of subs(c)) deleteConv(s);
    for (const u of Object.keys(c.members)) { gone(c, u, 'deleted'); indexMember(c, u, false); }
    st.del('conv', c.id); recent.delete(c.id);
    st.write('DELETE FROM grapevine.messages WHERE conv_id = $1', [c.id]);
  }
  srv.on('deleteRoom', (ctx, m) => {
    const c = conv(m.convId); if (!c || c.official) return toast(ctx, 'That room cannot be deleted.');
    if (!(boss(ctx.uid) || (c.members[ctx.uid] && c.members[ctx.uid].role === 'owner'))) return toast(ctx, 'Only the owner can delete it.');
    const parent = c.parentId && conv(c.parentId);
    deleteConv(c); pushRooms(); if (parent) pushConv(parent);
  });
  srv.on('roomEdit', (ctx, m) => {
    const c = conv(m.convId); if (!c || !c.parentId) return toast(ctx, 'Only rooms inside a room can be changed here.');
    const parent = conv(c.parentId);
    if (m.close) { if (!can(parent, ctx.uid, 'subrooms')) return toast(ctx, 'You cannot close that room.'); deleteConv(c); return pushConv(parent); }
    if (m.name) {
      if (!can(parent, ctx.uid, 'rename')) return toast(ctx, 'You cannot rename that room.');
      const n = String(m.name).replace(/^#+/, '').trim().slice(0, 40); if (!n || srv.badName(n)) return toast(ctx, 'Pick a different name.');
      c.name = srv.mask(n); save(c); pushConv(c); pushConv(parent);
    }
  });
  srv.on('addMember', (ctx, m) => {
    const c = need(ctx, m); if (!c) return;
    const t = st.byname(m.name); if (!t) return ctx.err('no-such-name', 'No account called ' + String(m.name || '').slice(0, 30) + '.');
    if (c.kind === 'dm') return toast(ctx, 'Make a group to add more people.');
    if ((c.private || c.kind === 'group') && !can(c, ctx.uid, 'invite')) return toast(ctx, 'You cannot invite people here.');
    if ((c.bans || []).includes(t.user_id)) return toast(ctx, t.name + ' is banned from this room.');
    if (srv.blockedBy(t.user_id, ctx.uid)) return toast(ctx, 'You cannot add ' + t.name + '.');
    if (isMember(c, t.user_id)) return ctx.send({ type: 'ok', op: 'addMember', name: t.name });
    addMember(c, t.user_id); save(c); pushConv(c);
    ctx.send({ type: 'ok', op: 'addMember', name: t.name });
  });

  // ---- moderation in a room ----
  srv.on('mod', (ctx, m) => {
    const c = need(ctx, m); if (!c) return;
    const op = String(m.op || ''), t = m.name ? st.byname(m.name) : null;
    const capFor = { rename: 'rename', freeze: 'freeze', unfreeze: 'freeze' }[op] || 'moderate';
    if (!can(c, ctx.uid, capFor)) return toast(ctx, 'You cannot do that here.');
    if (['silence', 'unsilence', 'kick', 'ban', 'unban'].includes(op)) {
      if (!t) return ctx.err('no-such-name', 'No account called ' + String(m.name || '').slice(0, 30) + '.');
      if (op !== 'unban' && standing(c, ctx.uid) <= standing(c, t.user_id)) return toast(ctx, 'You can only moderate people below you.');
    }
    const tm = t && c.members[t.user_id];
    switch (op) {
      case 'silence': if (!tm) return; { const n = Number(m.arg) || 0; tm.silencedUntil = n > 0 ? Date.now() + n * 60000 : 9.9e12; } break;
      case 'unsilence': if (tm) tm.silencedUntil = 0; break;
      case 'kick': if (c.official) return toast(ctx, 'Nobody can be kicked from the official rooms.'); if (tm) { removeMember(c, t.user_id); gone(c, t.user_id, 'kicked'); } break;
      case 'ban': if (c.official) return toast(ctx, 'Use a server ban for the official rooms.'); c.bans = Array.from(new Set((c.bans || []).concat(t.user_id))); if (tm) { removeMember(c, t.user_id); gone(c, t.user_id, 'banned'); } break;
      case 'unban': c.bans = (c.bans || []).filter((u) => u !== t.user_id); break;
      case 'rename': { if (c.official || c.kind === 'dm') return toast(ctx, 'That cannot be renamed.'); const n = String(m.arg || '').replace(/^#+/, '').trim().slice(0, 40); if (!n || srv.badName(n)) return toast(ctx, 'Pick a different name.'); c.name = c.kind === 'room' && !c.parentId ? '#' + srv.mask(n) : srv.mask(n); break; }
      case 'freeze': c.frozen = true; break;
      case 'unfreeze': c.frozen = false; break;
      default: return toast(ctx, 'Unknown action.');
    }
    save(c); pushConv(c);
    ctx.send({ type: 'ok', op: 'mod:' + op });
    if (op === 'rename' && c.kind === 'room' && !c.private) pushRooms();
  });
  function roomAdmin(ctx, m, cap) {
    const c = need(ctx, m); if (!c) return null;
    const t = top(c);
    if (cap === 'owner' ? !(boss(ctx.uid) || (t.members[ctx.uid] && t.members[ctx.uid].role === 'owner')) : !can(t, ctx.uid, cap)) { ctx.err('refused', 'You cannot change that here.', { convId: c.id }); ctx.send(snap(c, ctx.uid)); return null; }
    return { c, t };
  }
  const cleanPerms = (p) => { const o = {}; for (const k of CAPS) if (p && p[k] === true) o[k] = true; else if (p && p[k] === false) o[k] = false; return o; };
  srv.on('setPerms', (ctx, m) => {
    const x = roomAdmin(ctx, m, 'owner'); if (!x) return;
    x.t.perms = { member: cleanPerms(m.perms && m.perms.member) }; save(x.t); pushConv(x.t); for (const s of subs(x.t)) pushConv(s);
    ctx.send({ type: 'ok', op: 'setPerms' });
  });
  srv.on('roleSet', (ctx, m) => {
    const x = roomAdmin(ctx, m, 'roles'); if (!x) return;
    const r = m.role || {}, name = String(r.name || '').trim().slice(0, 30); if (!name) return toast(ctx, 'Roles need a name.');
    const roles = x.t.roles || (x.t.roles = []);
    let role = r.id ? roles.find((q) => q.id === r.id) : null;
    if (!role) { if (roles.length >= 30) return toast(ctx, 'A room can have 30 roles.'); role = { id: newId('role') }; roles.push(role); }
    const perms = {}; for (const k of CAPS) if (r.perms && r.perms[k] === true) perms[k] = true;
    Object.assign(role, { name, color: /^#[0-9a-fA-F]{6}$/.test(r.color || '') ? r.color : undefined, pos: Math.max(0, Math.floor(Number(r.pos) || 0)), perms });
    if (r.def === true) { for (const q of roles) delete q.def; role.def = true; } else if (r.def === false) delete role.def;
    save(x.t); pushConv(x.t);
    ctx.send({ type: 'ok', op: 'roleSet', id: role.id });
  });
  srv.on('roleDelete', (ctx, m) => {
    const x = roomAdmin(ctx, m, 'roles'); if (!x) return;
    x.t.roles = (x.t.roles || []).filter((r) => r.id !== m.roleId);
    for (const mm of Object.values(x.t.members)) mm.roles = (mm.roles || []).filter((r) => r !== m.roleId);
    save(x.t); pushConv(x.t); ctx.send({ type: 'ok', op: 'roleDelete' });
  });
  srv.on('roleOrder', (ctx, m) => {
    const x = roomAdmin(ctx, m, 'roles'); if (!x) return;
    const order = Array.isArray(m.order) ? m.order.map(String) : [];
    order.forEach((id, i) => { const r = (x.t.roles || []).find((q) => q.id === id); if (r) r.pos = order.length - i; });
    save(x.t); pushConv(x.t); ctx.send({ type: 'ok', op: 'roleOrder' });
  });
  srv.on('roleAssign', (ctx, m) => {
    const x = roomAdmin(ctx, m, 'assign'); if (!x) return;
    const t = st.byname(m.name), mm = t && x.t.members[t.user_id], r = (x.t.roles || []).find((q) => q.id === m.roleId);
    if (!mm || !r) return toast(ctx, 'They are not in this room.');
    if ((r.pos || 0) + 1 >= standing(x.t, ctx.uid)) return toast(ctx, 'You can only give roles below your own.');
    const set = new Set(mm.roles || []); if (m.on) set.add(r.id); else set.delete(r.id); mm.roles = Array.from(set);
    save(x.t); pushConv(x.t); ctx.send({ type: 'ok', op: 'roleAssign' });
  });
  srv.on('setOverrides', (ctx, m) => {
    const x = roomAdmin(ctx, m, 'roles'); if (!x) return;
    const o = {}; for (const [k, v] of Object.entries(m.overrides || {}).slice(0, 40)) { const e = {}; if (typeof v.view === 'boolean') e.view = v.view; if (typeof v.post === 'boolean') e.post = v.post; o[k] = e; }
    x.c.overrides = o; save(x.c); pushConv(x.c); if (x.c.parentId) pushConv(x.t);
    ctx.send({ type: 'ok', op: 'setOverrides' });
  });
  srv.on('setPrivacy', (ctx, m) => {
    const x = roomAdmin(ctx, m, 'privacy'); if (!x) return;
    if (x.c.official || x.c.parentId || x.c.kind !== 'room') return toast(ctx, 'That room cannot be made private.');
    x.c.private = !!m.private; save(x.c); pushConv(x.c); pushRooms(); ctx.send({ type: 'ok', op: 'setPrivacy' });
  });
  srv.on('setNotify', (ctx, m) => {
    const c = conv(m.convId); if (!c || !c.members[ctx.uid]) return;
    c.members[ctx.uid].notify = ['all', 'mentions', 'silent'].includes(m.level) ? m.level : 'all'; save(c);
  }, { rate: 'soft' });
  srv.on('roll', (ctx, m) => {
    const c = need(ctx, m); if (!c) return;
    if (!canPost(c, ctx.uid) || srv.mutedText(ctx.uid)) return ctx.err('silenced', 'You cannot post here.');
    let text;
    if (m.what === 'coin') text = '🪙 ' + (Math.random() < 0.5 ? 'Heads' : 'Tails');
    else if (m.what === 'pick') {
      const opts = (Array.isArray(m.options) ? m.options : []).slice(0, 20).map((o) => srv.mask(String(o).slice(0, 60).trim())).filter(Boolean);
      if (opts.length < 2) return toast(ctx, 'Give at least two things to pick from.');
      text = '🎯 ' + opts[Math.floor(Math.random() * opts.length)] + '\nfrom: ' + opts.join(', ');
    } else { const s = [4, 6, 8, 10, 12, 20, 100].includes(Number(m.sides)) ? Number(m.sides) : 6; text = '🎲 ' + (1 + Math.floor(Math.random() * s)) + ' · d' + s; }
    post(c, { msgId: newId('roll'), userId: ctx.uid, displayName: srv.nickOf(ctx.uid) || ctx.acct.name, text, kind: 'roll', replyTo: null });
  }, { rate: 'chat' });

  // ---- the ops console (server admins) ----
  srv.on('opsPin', (ctx, m) => {
    const p = st.get('flag', 'opsPin');
    if (!p || p.pin === require('../lib/keys').sha256hex('ops|' + String(m.pin || ''))) { ctx.opsOk = true; return ctx.send({ type: 'opsUnlocked' }); }
    ctx.err('ops-pin', 'That PIN is not right.');
  });
  srv.on('admin', async (ctx, m) => {
    if (!srv.isAdmin(ctx.uid)) return ctx.err('refused', 'Admins only.');
    if (st.get('flag', 'opsPin') && !ctx.opsOk) return ctx.err('ops-pin', 'Enter the ops PIN first.');
    const op = String(m.op || ''), t = m.name ? st.byname(m.name) : null;
    // each action needs its own power (owner ticks them); the owner and server admins have them all
    const NEED = { stats: 'inspect', series: 'inspect', convs: 'inspect', users: 'inspect', search: 'inspect', whois: 'inspect', invites: 'invites', mkinvite: 'invites', rminvite: 'invites',
      hose: 'firehose', peek: 'peek', ban: 'permaban', deviceBan: 'permaban', unban: 'ban', promote: 'admins', announce: 'announce', freeze: 'rooms', rename: 'rooms', tombstone: 'moderate', clearConv: 'wipe' };
    if (NEED[op] && !srv.can(ctx.uid, NEED[op]) && !(op === 'unban' && srv.can(ctx.uid, 'permaban'))) return ctx.err('refused', 'The owner has not given you that power.');
    const noName = () => ctx.err('no-such-name', 'No account called ' + String(m.name || '').slice(0, 30) + '.');
    switch (op) {
      case 'stats': { const r = await srv.db.one('SELECT count(*)::int AS n, coalesce(sum(length(text)),0)::bigint AS b FROM grapevine.messages'); return ctx.send({ type: 'stats', users: st.accts.size, messages: r.n, convs: st.kind('conv').size, online: srv.online.size, bytes: Number(r.b) }); }
      case 'series': {
        const since = Date.now() - 48 * 3600e3, h = (t2) => Math.floor(t2 / 3600e3);
        const msgs = await srv.db.all('SELECT (ts / 3600000)::bigint AS h, count(*)::int AS n FROM grapevine.messages WHERE ts > $1 GROUP BY 1 ORDER BY 1', [since]);
        const regs = new Map(); for (const a of st.accts.values()) { const t2 = new Date(a.created_at).getTime(); if (t2 > since) regs.set(h(t2), (regs.get(h(t2)) || 0) + 1); }
        const tu = await srv.db.all('SELECT name, count(*)::int AS n FROM grapevine.messages WHERE ts > $1 GROUP BY name ORDER BY 2 DESC LIMIT 10', [since]);
        const tr = await srv.db.all('SELECT conv_id, count(*)::int AS n FROM grapevine.messages WHERE ts > $1 GROUP BY conv_id ORDER BY 2 DESC LIMIT 10', [since]);
        return ctx.send({ type: 'series', msgs: msgs.map((r) => ({ h: Number(r.h), n: r.n })), regs: Array.from(regs, ([hh, n]) => ({ h: hh, n })), topUsers: tu, topRooms: tr.map((r) => ({ name: (conv(r.conv_id) || {}).name || r.conv_id, n: r.n })) });
      }
      case 'convs': return ctx.send({ type: 'convs', convs: Array.from(st.kind('conv').values()).filter((c) => c.kind !== 'dm').map((c) => ({ id: c.id, name: c.name, kind: c.kind, members: Object.keys(c.members).length, frozen: !!c.frozen })) });
      case 'users': {
        const counts = new Map((await srv.db.all('SELECT user_id, count(*)::int AS n FROM grapevine.messages GROUP BY user_id')).map((r) => [r.user_id, r.n]));
        const users = Array.from(st.accts.values()).map((a) => ({ userId: a.user_id, name: a.name, msgs: counts.get(a.user_id) || 0, lastSeen: new Date(a.last_seen).getTime(), isFounder: !!a.owner,
          isAdmin: srv.isAdmin(a.user_id), banned: !!(a.banned_until && new Date(a.banned_until) > new Date()), deviceBanned: (a.devs || []).some((d) => st.get('devban', d)),
          live: srv.isOnline(a.user_id) ? { sessions: srv.sessionsOf(a.user_id).length, client: srv.sessionsOf(a.user_id)[0].client, strikes: 0, last: Date.now() } : undefined }));
        return ctx.send({ type: 'users', users, me: ctx.uid, iAmFounder: !!ctx.acct.owner });
      }
      case 'invites': return ctx.send({ type: 'invites', invites: Array.from(st.kind('invite').values()) });
      case 'mkinvite': { const code = crypto.randomBytes(4).toString('hex'); st.put('invite', code, { code, usesLeft: Math.max(1, Math.min(Number(m.uses) || 1, 1000)), note: String(m.note || '').slice(0, 80), createdAt: Date.now() }); return ctx.send({ type: 'ok', op, code }); }
      case 'rminvite': st.del('invite', String(m.code || '')); return ctx.send({ type: 'ok', op });
      case 'hose': ctx.hose = !!m.on; return ctx.send({ type: 'ok', op });
      case 'peek': { const c = conv(m.convId); if (!c) return; return ctx.send({ type: 'peek', convId: c.id, msgs: (await history(c)).slice(-BACKLOG) }); }
      case 'search': {
        const q = String(m.q || '').trim(); if (q.length < 2) return ctx.send({ type: 'search', hits: [] });
        const rows = await st.read('search', "SELECT * FROM grapevine.messages WHERE text ILIKE $1 AND kind <> 'image' ORDER BY ts DESC LIMIT 50", ['%' + q.replace(/[\\%_]/g, '\\$&') + '%']);
        return ctx.send({ type: 'search', hits: rows.map(rowMsg) });
      }
      case 'whois': {
        if (!t) return noName();
        const r = await srv.db.one('SELECT count(*)::int AS n, min(ts) AS f, max(ts) AS l FROM grapevine.messages WHERE user_id = $1', [t.user_id]);
        const rec = await st.read('whois', 'SELECT * FROM grapevine.messages WHERE user_id = $1 ORDER BY ts DESC LIMIT 20', [t.user_id]);
        return ctx.send({ type: 'whois', user: { name: t.name, createdAt: new Date(t.created_at).getTime(), msgs: r.n, first: Number(r.f) || null, last: Number(r.l) || null, isFounder: !!t.owner, isAdmin: srv.isAdmin(t.user_id),
          banned: !!(t.banned_until && new Date(t.banned_until) > new Date()), convs: Array.from(myConvs.get(t.user_id) || []).map((id) => conv(id)).filter(Boolean).map((c) => ({ id: c.id, name: c.name || 'DM', role: c.members[t.user_id].role })), recent: rec.map(rowMsg) } });
      }
      case 'ban': if (!t) return noName(); srv.banAccount(t.user_id, 0, String(m.reason || '').slice(0, 200), ctx.uid); return ctx.send({ type: 'ok', op, name: t.name });
      case 'unban': if (!t) return noName(); srv.unbanAccount(t.user_id); return ctx.send({ type: 'ok', op, name: t.name });
      case 'deviceBan': if (!t) return noName(); srv.banAccount(t.user_id, 0, String(m.reason || '').slice(0, 200), ctx.uid); return ctx.send({ type: 'ok', op, name: t.name, devices: (t.devs || []).length });
      case 'promote': if (!t) return noName(); st.setAcct(t.user_id, { perms: Array.from(new Set((t.perms || []).concat(['reports', 'moderate']))) }); return ctx.send({ type: 'ok', op, name: t.name });
      case 'demote': if (!ctx.acct.owner) return ctx.err('refused', 'Only the founder can demote.'); if (!t || t.owner) return noName(); st.setAcct(t.user_id, { perms: [] }); return ctx.send({ type: 'ok', op, name: t.name });
      case 'announce': { const c = conv(m.convId || 'announcements'); if (!c) return; srv.serverPost(c.id, String(m.text || '').slice(0, 4000)); return ctx.send({ type: 'ok', op }); }
      case 'freeze': { const c = conv(m.convId); if (!c) return; c.frozen = !!m.on; save(c); pushConv(c); return ctx.send({ type: 'ok', op }); }
      case 'rename': { const c = conv(m.convId); if (!c || c.kind === 'dm') return; c.name = String(m.name || '').slice(0, 40) || c.name; save(c); pushConv(c); pushRooms(); return ctx.send({ type: 'ok', op }); }
      case 'tombstone': { if (!srv.tombstone(String(m.targetId || ''))) return ctx.err('refused', 'That message is too old to find.'); return ctx.send({ type: 'ok', op }); }
      case 'clearConv': {
        const c = conv(m.convId); if (!c) return;
        const r = await srv.db.q('DELETE FROM grapevine.messages WHERE conv_id = $1', [c.id]);
        for (const x of recent.get(c.id) || []) byMsg.delete(x.msgId); recent.set(c.id, []);
        for (const u of Object.keys(c.members)) srv.toUser(u, { type: 'convCleared', convId: c.id, since: Date.now() });
        return ctx.send({ type: 'ok', op, n: r.rowCount });
      }
      case 'pinSet': {
        if (!ctx.acct.owner) return ctx.err('refused', 'Only the founder can set the PIN.');
        const cur = st.get('flag', 'opsPin'), K = require('../lib/keys');
        if (cur && cur.pin !== K.sha256hex('ops|' + String(m.current || ''))) return ctx.err('ops-pin', 'The current PIN is not right.');
        if (!/^\d{4,12}$/.test(String(m.pin || ''))) return ctx.err('ops-pin', 'PINs are 4 to 12 digits.');
        st.put('flag', 'opsPin', { pin: K.sha256hex('ops|' + m.pin) }); ctx.opsOk = true;
        return ctx.send({ type: 'opsUnlocked', set: true });
      }
    }
  });
  // a conversation brought over by a player moving from the old server (90-move.js): same id, same members
  srv.convImport = (old, uid, msgs) => {
    if (OFFICIAL.some(([id]) => id === old.id)) { joinOfficial(uid); return 0; }
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(old.id) || !['room', 'group', 'dm'].includes(old.kind)) return 0;
    let c = conv(old.id);
    if (!c) {
      const parent = old.parentId && conv(old.parentId);
      c = { id: old.id, kind: old.kind, name: String(old.name || '').slice(0, 41), created: Date.now(), members: {}, bans: [], private: !!old.private, basic: !!old.basic,
        parentId: parent ? parent.id : undefined, frozen: !!old.frozen, roles: Array.isArray(old.roles) ? old.roles.slice(0, 30) : [],
        perms: old.perms && old.perms.member ? { member: old.perms.member } : { member: { post: true } }, overrides: old.overrides || {} };
      for (const mm of Array.isArray(old.members) ? old.members : []) if (/^[0-9a-f]{64}$/.test(mm.userId || '')) {
        c.members[mm.userId] = { role: mm.role === 'owner' ? 'owner' : 'member', roles: Array.isArray(mm.roles) ? mm.roles : [], at: Date.now() };
        indexMember(c, mm.userId, true);
      }
    }
    const hasOwner = Object.values(c.members).some((x) => x.role === 'owner');
    c.members[uid] = Object.assign(c.members[uid] || {}, { role: old.role === 'owner' && (!hasOwner || (c.members[uid] && c.members[uid].role === 'owner')) ? 'owner' : 'member',
      roles: Array.isArray(old.myRoles) ? old.myRoles.filter((r) => (c.roles || []).some((q) => q.id === r)) : [], at: Date.now(), notify: old.notify || 'all' });
    indexMember(c, uid, true); save(c);
    let n = 0, max = seqs.get(c.id) || 0;
    for (const m of Array.isArray(msgs) ? msgs : []) {
      if (!m || !m.msgId || !Number.isInteger(m.seq) || byMsg.has(m.msgId)) continue;
      st.write(`INSERT INTO grapevine.messages (conv_id, seq, msg_id, user_id, name, text, kind, reply_to, ts, edited, deleted, reactions)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) ON CONFLICT DO NOTHING`,
        [c.id, m.seq, String(m.msgId).slice(0, 64), String(m.userId || ''), String(m.displayName || ''), String(m.text || '').slice(0, 400000), m.kind || 'text', m.replyTo || null,
          Number(m.ts) || Date.now(), !!m.edited, !!m.deleted, m.reactions ? JSON.stringify(m.reactions) : null]);
      max = Math.max(max, m.seq); n++;
    }
    seqs.set(c.id, max);
    for (const x of recent.get(c.id) || []) byMsg.delete(x.msgId);
    recent.delete(c.id);
    return n;
  };
  srv.convOf = conv; srv.convPost = post; srv.convsOf = (uid) => Array.from(myConvs.get(uid) || []);
  srv.convAddMember = (c, uid, role) => { addMember(c, uid, role); save(c); };
};
