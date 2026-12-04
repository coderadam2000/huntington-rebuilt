'use strict';
// Leaderboards: best value per player per board, all in memory (loaded at start), written through.
// lbBatch (launcher feed) -> lbAck {best}; lbGet -> lb {board, n, rows, me}; lbLeave; lbAdmin (freeze/unfreeze/remove).
module.exports = function (srv) {
  const st = srv.st;
  const boards = new Map();       // board -> Map(uid -> {s, d, at})
  const sorted = new Map();       // board -> cached ranking [uid...]
  let badgeCache = new Map();
  const ROWS = 100;

  srv.hook('start', async () => {
    for (const r of await srv.db.all('SELECT board, user_id, s, d, at FROM grapevine.lb')) {
      let b = boards.get(r.board); if (!b) boards.set(r.board, (b = new Map()));
      b.set(r.user_id, { s: r.s, d: r.d, at: Number(r.at) });
    }
  });
  const def = (board) => (srv.catalog && srv.catalog.boards[board]) || null;
  const lo = (board) => !!(def(board) && def(board).lo);
  const better = (board, a, b) => (lo(board) ? a < b : a > b);
  function ranking(board) {
    let r = sorted.get(board); if (r) return r;
    const b = boards.get(board) || new Map(), low = lo(board), vic = /^spikes:/.test(board);
    r = Array.from(b.keys()).filter((u) => (st.acct(u) || st.get('ghost', u)) && !(board === 'casino:won' && srv.isDev(u)));
    r.sort((x, y) => {
      const a = b.get(x), c = b.get(y);
      if (a.s !== c.s) return low ? a.s - c.s : c.s - a.s;
      if (vic) { const va = !!(a.d && a.d.victor), vc = !!(c.d && c.d.victor); if (va !== vc) return va ? -1 : 1; }
      return a.at - c.at;
    });
    sorted.set(board, r); return r;
  }
  const tier = (pos, n) => { const f = pos / Math.max(1, n); return pos === 1 || f <= 0.02 ? 1 : f <= 0.10 ? 2 : f <= 0.25 ? 3 : f <= 0.5 ? 4 : 5; };
  function dirty(board) { sorted.delete(board); badgeCache = new Map(); }

  function frozen(uid, board) {
    const f = st.get('lbfreeze', uid); if (!f) return false;
    return f.some((p) => p === '*' || board === p || board.startsWith(p));
  }
  srv.lbFreeze = (uid, prefix) => { const f = new Set(st.get('lbfreeze', uid) || []); f.add(prefix || '*'); st.put('lbfreeze', uid, Array.from(f)); };

  // the one write path (also used by the casino and the importer)
  srv.lbSet = (uid, board, s, d, force) => {
    if (!Number.isFinite(s)) return false;
    let b = boards.get(board); if (!b) boards.set(board, (b = new Map()));
    const cur = b.get(uid);
    if (!force && cur && !better(board, s, cur.s) && !(s === cur.s && d && d.victor && !(cur.d && cur.d.victor))) return false;
    const e = { s, d: d || null, at: Date.now() };
    b.set(uid, e); dirty(board);
    st.write('INSERT INTO grapevine.lb (board, user_id, s, d, at) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (board, user_id) DO UPDATE SET s = EXCLUDED.s, d = EXCLUDED.d, at = EXCLUDED.at',
      [board, uid, s, e.d ? JSON.stringify(e.d) : null, e.at]);
    return true;
  };
  srv.lbGetValue = (uid, board) => { const b = boards.get(board); const e = b && b.get(uid); return e ? e.s : null; };
  srv.lbRemove = (uid, prefix) => {
    for (const [board, b] of boards) if ((!prefix || board === prefix || board.startsWith(prefix)) && b.has(uid)) {
      b.delete(uid); dirty(board);
      st.write('DELETE FROM grapevine.lb WHERE board = $1 AND user_id = $2', [board, uid]);
    }
  };

  function submit(ctx, it) {
    const board = String(it && it.b || it && it.board || '');
    let s = Number(it && it.s);
    if (!def(board) || board === 'casino:war' || !(s > 0) || !Number.isFinite(s) || s > 1e300) return board;
    if (board === 'casino:won' || board.startsWith('hub:')) return board;          // the server writes these itself
    if (frozen(ctx.uid, board)) return board;
    if (board === 'blocky:xp') s = Math.floor(s);
    let d = it.d && typeof it.d === 'object' && !Array.isArray(it.d) ? it.d : null;
    if (d) { const j = JSON.stringify(d); if (j.length > 600) d = null; }
    srv.lbSet(ctx.uid, board, s, d);
    if (srv.cosDirty) srv.cosDirty(ctx.uid);
    return board;
  }
  srv.on('lbBatch', (ctx, m) => {
    const best = {};
    for (const it of (Array.isArray(m.items) ? m.items : []).slice(0, 80)) {
      const board = submit(ctx, it);
      if (def(board)) { const v = srv.lbGetValue(ctx.uid, board); if (v != null) best[board] = v; }
    }
    ctx.send({ type: 'lbAck', best });
  }, { rate: 'soft' });
  srv.on('lbSubmit', (ctx, m) => { submit(ctx, { b: m.board, s: m.s, d: m.d }); }, { rate: 'soft' });
  srv.on('lbLeave', (ctx, m) => { const board = String(m.board || ''); if (def(board)) srv.lbRemove(ctx.uid, board); }, { rate: 'soft' });

  srv.lbView = (board, uid, rowsMax) => {
    const r = ranking(board), b = boards.get(board) || new Map(), n = r.length, rows = [];
    const row = (u, i) => { const e = b.get(u); const o = { pos: i + 1, u, n: st.nameOf(u), s: e.s, d: e.d || undefined, tier: tier(i + 1, n), at: e.at }; if (u === uid) o.me = true; return o; };
    for (let i = 0; i < Math.min(n, rowsMax || ROWS); i++) rows.push(row(r[i], i));
    let me = null;
    const mi = uid ? r.indexOf(uid) : -1;
    if (mi >= 0) { me = { pos: mi + 1, tier: tier(mi + 1, n), s: b.get(uid).s, d: b.get(uid).d || undefined }; if (mi >= rows.length) rows.push(row(uid, mi)); }
    return { board, n, rows, me };
  };
  srv.on('lbGet', (ctx, m) => {
    const board = String(m.board || '');
    const v = srv.lbView(board, ctx.uid);
    if (def(board)) v.def = def(board);
    ctx.send(Object.assign({ type: 'lb' }, v));
  }, { rate: 'soft' });

  // ranks and record badges shown next to a name (cos.ranks / cos.rec)
  srv.lbBadges = (uid) => {
    let c = badgeCache.get(uid); if (c) return c;
    c = { ranks: {}, rec: [] };
    for (const [board, b] of boards) {
      if (!b.has(uid) || !def(board)) continue;
      const r = ranking(board), i = r.indexOf(uid); if (i < 0) continue;
      const t = tier(i + 1, r.length), g = def(board).g;
      if (!c.ranks[g] || t < c.ranks[g]) c.ranks[g] = t;
      if (i === 0 && r.length >= 2) c.rec.push(board);
    }
    badgeCache.set(uid, c); return c;
  };
  srv.lbBoardsOf = (uid) => {
    const out = [];
    for (const [board, b] of boards) if (b.has(uid)) { const r = ranking(board); out.push({ key: board, pos: r.indexOf(uid) + 1, s: b.get(uid).s, d: b.get(uid).d || undefined }); }
    return out;
  };

  srv.on('lbAdmin', (ctx, m) => {
    if (!srv.can(ctx.uid, 'leaderboards')) return ctx.send({ type: 'lbAdmin', ok: false, err: 'Admins only.' });
    const a = st.byname(m.name); if (!a) return ctx.send({ type: 'lbAdmin', ok: false, err: 'No account called ' + String(m.name || '').slice(0, 30) + '.' });
    const prefix = m.prefix ? String(m.prefix).slice(0, 40) : null, op = String(m.op || '');
    const f = new Set(st.get('lbfreeze', a.user_id) || []);
    if (op === 'freeze') { f.add(prefix || '*'); st.put('lbfreeze', a.user_id, Array.from(f)); }
    else if (op === 'unfreeze') { if (prefix) f.delete(prefix); else f.clear(); st.put('lbfreeze', a.user_id, Array.from(f)); }
    else if (op === 'remove') { srv.lbRemove(a.user_id, prefix); }
    else return ctx.send({ type: 'lbAdmin', ok: false, err: 'Unknown action.' });
    srv.audit && srv.audit(ctx.uid, 'lbAdmin', a.name, op + ' ' + (prefix || 'all'));
    ctx.send({ type: 'lbAdmin', ok: true, name: a.name, frozen: Array.from(f) });
  });
};
