'use strict';
// Friends, profiles, nicknames, tags, blocks and mutes, the achievements showcase.
// Friend edges live in docs kind 'fr' (id = "<a>|<b>" sorted): { a, b, state: 'req'|'ok', from, at }.
module.exports = function (srv) {
  const st = srv.st;
  const pair = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
  // per-user index of edges, built once and kept current
  const idx = new Map();
  const addIdx = (u, id) => { let s = idx.get(u); if (!s) idx.set(u, (s = new Set())); s.add(id); };
  srv.hook('start', () => { for (const [id, e] of st.kind('fr')) { addIdx(e.a, id); addIdx(e.b, id); } });

  function picture(uid) {
    const friends = [], incoming = [], outgoing = [];
    for (const id of idx.get(uid) || []) {
      const e = st.get('fr', id); if (!e) continue;
      const other = e.a === uid ? e.b : e.a, name = st.nameOf(other);
      if (!name) continue;
      if (e.state === 'ok') friends.push({ name, userId: other, online: srv.isOnline(other) });
      else if (e.from === uid) outgoing.push({ name, userId: other, at: e.at });
      else incoming.push({ name, userId: other, at: e.at });
    }
    friends.sort((x, y) => x.name.localeCompare(y.name));
    return { type: 'friends', friends, incoming, outgoing };
  }
  const push = (uid) => { if (srv.isOnline(uid)) srv.toUser(uid, picture(uid)); };
  srv.friendsOf = (uid) => { const out = []; for (const id of idx.get(uid) || []) { const e = st.get('fr', id); if (e && e.state === 'ok') out.push(e.a === uid ? e.b : e.a); } return out; };
  srv.areFriends = (a, b) => { const e = st.get('fr', pair(a, b)); return !!(e && e.state === 'ok'); };
  srv.friendsPicture = picture;
  srv.setFriendEdge = (a, b, state, from, at) => { const id = pair(a, b); st.put('fr', id, { a: a < b ? a : b, b: a < b ? b : a, state, from: from || a, at: at || Date.now() }); addIdx(a, id); addIdx(b, id); };

  srv.on('friendsList', (ctx) => ctx.send(picture(ctx.uid)), { rate: 'soft' });
  const target = (ctx, m) => {
    const a = st.byname(m.name);
    if (!a) { ctx.err('no-such-name', 'No account called ' + String(m.name || '').slice(0, 30) + '.'); return null; }
    if (a.user_id === ctx.uid) { ctx.err('self', 'That is you.'); return null; }
    return a;
  };
  srv.on('friendRequest', (ctx, m) => {
    const t = target(ctx, m); if (!t) return;
    const id = pair(ctx.uid, t.user_id), e = st.get('fr', id);
    if (blockedBy(t.user_id, ctx.uid)) { ctx.send(picture(ctx.uid)); return; }
    if (e && e.state === 'ok') { ctx.send(picture(ctx.uid)); return; }
    if (e && e.state === 'req' && e.from !== ctx.uid) srv.setFriendEdge(ctx.uid, t.user_id, 'ok', e.from);   // they asked first: friends
    else srv.setFriendEdge(ctx.uid, t.user_id, 'req', ctx.uid);
    ctx.send(picture(ctx.uid)); push(t.user_id); srv.toUser(ctx.uid, picture(ctx.uid), ctx);
  });
  srv.on('friendAccept', (ctx, m) => {
    const t = target(ctx, m); if (!t) return;
    const e = st.get('fr', pair(ctx.uid, t.user_id));
    if (e && e.state === 'req' && e.from === t.user_id) srv.setFriendEdge(ctx.uid, t.user_id, 'ok', e.from);
    ctx.send(picture(ctx.uid)); push(t.user_id); srv.toUser(ctx.uid, picture(ctx.uid), ctx);
  });
  const drop = (ctx, m) => {
    const t = target(ctx, m); if (!t) return;
    const id = pair(ctx.uid, t.user_id);
    if (st.get('fr', id)) st.del('fr', id);
    ctx.send(picture(ctx.uid)); push(t.user_id); srv.toUser(ctx.uid, picture(ctx.uid), ctx);
  };
  srv.on('friendDecline', drop); srv.on('friendRemove', drop);

  // online / offline: friends get a fresh picture
  srv.hook('welcome', (ctx, m, first) => { if (first) for (const f of srv.friendsOf(ctx.uid)) push(f); });
  srv.hook('gone', (ctx) => { if (!srv.isOnline(ctx.uid)) for (const f of srv.friendsOf(ctx.uid)) push(f); });

  // ---- profiles ----
  srv.profileOf = (uid) => { const a = st.acct(uid); return Object.assign({ about: '', status: '', color: '' }, (a && a.profile) || {}); };
  srv.on('profileGet', (ctx, m) => {
    const a = st.byname(m.name);
    if (!a) return ctx.err('no-such-name', 'No account called ' + String(m.name || '').slice(0, 30) + '.');
    ctx.send({ type: 'profile', name: String(m.name), realName: a.name, userId: a.user_id, pub: a.pub, profile: srv.profileOf(a.user_id),
      since: a.created_at, online: srv.isOnline(a.user_id) });
  }, { rate: 'soft' });
  srv.on('profileSet', (ctx, m) => {
    const p = m.profile || {};
    const cur = srv.profileOf(ctx.uid);
    const next = Object.assign({}, cur, {
      about: String(p.about || '').slice(0, 160), status: String(p.status || '').slice(0, 60),
      color: /^#[0-9a-f]{6}$/.test(String(p.color || '')) ? String(p.color) : ''
    });
    if (srv.mask) { next.about = srv.mask(next.about); next.status = srv.mask(next.status); }
    st.setAcct(ctx.uid, { profile: next });
    ctx.send({ type: 'profile', name: ctx.acct.name, profile: next, userId: ctx.uid, pub: ctx.acct.pub });
  });
  srv.on('achSet', (ctx, m) => {
    const a = m.ach || {};
    const show = (Array.isArray(a.show) ? a.show : []).slice(0, 12).map((x) => ({ g: String(x.g || '').slice(0, 40), n: String(x.n || '').slice(0, 60), i: String(x.i || '').slice(0, 8) }));
    const ach = { n: Math.max(0, Math.floor(Number(a.n) || 0)), of: Math.max(0, Math.floor(Number(a.of) || 0)), pts: Math.max(0, Math.floor(Number(a.pts) || 0)), show };
    const cur = srv.profileOf(ctx.uid);
    if (JSON.stringify(cur.ach) === JSON.stringify(ach)) return;
    st.setAcct(ctx.uid, { profile: Object.assign(cur, { ach }) });
  }, { rate: 'soft' });

  // ---- blocks and mutes (by name), held per user in docs kind 'bm' ----
  const bm = (uid) => st.get('bm', uid) || { block: [], mute: [] };
  function blockedBy(owner, other) { const b = st.get('bm', owner); return !!(b && b.block.includes(other)); }
  srv.blockedBy = blockedBy;
  for (const kind of ['block', 'mute']) {
    srv.on(kind, (ctx, m) => {
      const t = st.byname(m.name); if (!t) return ctx.err('no-such-name', 'No account called ' + String(m.name || '').slice(0, 30) + '.');
      const cur = bm(ctx.uid), list = new Set(cur[kind]);
      if (m.on) list.add(t.user_id); else list.delete(t.user_id);
      cur[kind] = Array.from(list); st.put('bm', ctx.uid, cur);
      ctx.send({ type: kind === 'block' ? 'blocked' : 'muted', name: t.name, on: !!m.on });
    });
  }
  srv.hook('welcomeFields', (ctx, w) => {
    const b = bm(ctx.uid);
    w.blocks = b.block.map((u) => st.nameOf(u)).filter(Boolean);
    w.mutes = b.mute.map((u) => st.nameOf(u)).filter(Boolean);
  });

  // ---- nickname, tags ----
  srv.on('nickSet', (ctx, m) => {
    const nick = String(m.nick || '').trim().replace(/\s+/g, ' ');
    if (nick && (nick.length < 2 || nick.length > 24)) return ctx.send({ type: 'nickSet', ok: false, err: 'Nicknames are 2 to 24 characters.' });
    if (nick && srv.badName && srv.badName(nick)) return ctx.send({ type: 'nickSet', ok: false, err: 'Pick a different nickname.' });
    const p = srv.profileOf(ctx.uid); p.nick = nick; st.setAcct(ctx.uid, { profile: p }); if (srv.cosDirty) srv.cosDirty(ctx.uid);
    ctx.send({ type: 'nickSet', ok: true, nick });
  });
  srv.on('tagSet', (ctx, m) => {
    const tag = m.tag === 'owner' ? 'owner' : m.tag === 'admin' ? 'admin' : '';
    if (!tag) return ctx.send({ type: 'tagSet', ok: false, err: 'No such tag.' });
    if (tag === 'owner' && !ctx.acct.owner) return ctx.send({ type: 'tagSet', ok: false, err: 'Only the owner can wear that.' });
    if (tag === 'admin' && !srv.isAdmin(ctx.uid)) return ctx.send({ type: 'tagSet', ok: false, err: 'Only admins can wear that.' });
    const p = srv.profileOf(ctx.uid); const tags = new Set(p.tags || []);
    if (m.on) tags.add(tag); else tags.delete(tag);
    p.tags = Array.from(tags); st.setAcct(ctx.uid, { profile: p }); if (srv.cosDirty) srv.cosDirty(ctx.uid);
    ctx.send({ type: 'tagSet', ok: true, tag, on: !!m.on });
  });
  // tags actually shown: only the ones the account really has right now
  srv.tagsOf = (uid) => {
    const p = srv.profileOf(uid), a = st.acct(uid), out = [];
    for (const t of p.tags || []) if ((t === 'owner' && a && a.owner) || (t === 'admin' && srv.isAdmin(uid))) out.push(t);
    return out;
  };
};
