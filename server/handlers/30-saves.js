'use strict';
// Cloud saves (gv/core.js syncRun): savesList / savesGet / savesPut, plus the admin side (savesAdminGet/Put,
// savesRestore) and kept copies. The list of a player's keys (k, h, bytes, at, score) is read from the database once per
// server run and then kept in memory, so a sync every 45 s costs nothing; values are only read when asked for.
// A value replaced by one with clearly less progress is kept as a copy (user_id '~bak:<uid>', k '<key>@<ms>').
const crypto = require('crypto');

const GAME_KEYS = /^(spikes100_|blocky|huntington|taco|brownEClicker|beanBrew|neon|tetrisHighScore|frontline_|lifeScorePB|marketLife|netWorthPB|td2_|td-|sov\.|lumi_|imposter_|steelstorm_|elementlab_|mayhem_|hgach|hgq:|hgmini_|beatlab_|gv:set:)/;
const SAVE_MAX = 400000, FRAME_MAX = 900000, KEEP_COPIES = 3;
const H0 = crypto.createHash('sha256').update('').digest('hex');
const sha = (v) => crypto.createHash('sha256').update(v, 'utf8').digest('hex');

function saveScore(k, v) {
  if (/^gv:set:/.test(k)) return null;
  if (v === '' || v == null) return 0;
  let d; try { d = JSON.parse(v); } catch (e) { d = undefined; }
  if (d === undefined) { const n = Number(v); return isFinite(n) && n > 0 && n < 1e11 ? Math.log10(1 + n) : (String(v).length > 2 ? null : 0); }
  let s = 0, nodes = 0;
  const skip = /^(t|ts|at|time|date|ver|version|v|id|seed|rng|uid|key|.*(At|Date|Stamp|Id|Seed|Ver|Version)|last.*|saved.*|updated.*|created.*)$/;
  (function walk(x, depth, name) {
    if (++nodes > 50000 || depth > 14) return;
    if (x === true) s += 1;
    else if (typeof x === 'number') {
      if (!isFinite(x) || x <= 0 || skip.test(name)) return;
      if (x >= 1e11 && x < 1e13) return;
      s += Math.log10(1 + x);
    } else if (Array.isArray(x)) { for (let i = 0; i < x.length; i++) walk(x[i], depth + 1, name); }
    else if (x && typeof x === 'object') { for (const kk in x) { s += 0.05; walk(x[kk], depth + 1, kk); } }
  })(d, 0, '');
  return s;
}
const less = (x, y) => x != null && y != null && x < y - Math.max(0.5, y * 0.02);

module.exports = function (srv) {
  const st = srv.st;
  const index = new Map();      // userId -> Map(k -> {h, bytes, at, sc})
  const locks = new Map();      // userId -> Promise (one write batch at a time per player)

  async function idx(uid) {
    let m = index.get(uid);
    if (m) return m;
    m = new Map();
    for (const r of await st.read('savesList', 'SELECT k, h, bytes, at, sc FROM grapevine.user_saves WHERE user_id = $1', [uid])) m.set(r.k, { h: r.h, bytes: r.bytes, at: Number(r.at), sc: r.sc });
    index.set(uid, m);
    return m;
  }
  srv.savesIndex = idx;
  srv.hook('gone', (ctx) => { if (!srv.isOnline(ctx.uid)) setTimeout(() => { if (!srv.isOnline(ctx.uid)) index.delete(ctx.uid); }, 600000); });

  function lock(uid, fn) {
    const p = (locks.get(uid) || Promise.resolve()).then(fn, fn);
    locks.set(uid, p.catch(() => {}));
    return p;
  }

  // one value in: keeps a copy of what it replaces when that had clearly more progress
  async function writeOne(t, uid, k, v, at, keepCopy) {
    const h = v === '' ? H0 : sha(v), bytes = v.length, sc = saveScore(k, v);
    if (keepCopy) {
      await t.q(`INSERT INTO grapevine.user_saves (user_id, k, v, h, bytes, at, sc)
        SELECT '~bak:' || user_id, k || '@' || $3::text, v, h, bytes, $3::bigint, sc FROM grapevine.user_saves WHERE user_id = $1 AND k = $2
        ON CONFLICT (user_id, k) DO NOTHING`, [uid, k, Date.now()]);
      const old = await t.all(`SELECT k FROM grapevine.user_saves WHERE user_id = $1 AND k LIKE $2 ORDER BY at DESC OFFSET ${KEEP_COPIES}`, ['~bak:' + uid, k.replace(/[\\%_]/g, '\\$&') + '@%']);
      for (const o of old) await t.q('DELETE FROM grapevine.user_saves WHERE user_id = $1 AND k = $2', ['~bak:' + uid, o.k]);
    }
    // delete + insert: works even where the database role may not UPDATE
    await t.q('DELETE FROM grapevine.user_saves WHERE user_id = $1 AND k = $2', [uid, k]);
    await t.q('INSERT INTO grapevine.user_saves (user_id, k, v, h, bytes, at, sc) VALUES ($1, $2, $3, $4, $5, $6, $7)', [uid, k, v, h, bytes, at, sc]);
    return { h, bytes, at, sc };
  }
  srv.savesWrite = async (uid, items, opts) => lock(uid, async () => {
    const m = await idx(uid);
    let n = 0;
    await srv.db.tx(async (t) => {
      for (const it of items) {
        const cur = m.get(it.k);
        const keep = !!cur && (opts && opts.keepAlways ? cur.h !== H0 : less(saveScore(it.k, it.v), cur.sc));
        m.set(it.k, await writeOne(t, uid, it.k, it.v, it.at || Date.now(), keep)); n++;
      }
    });
    return n;
  });

  srv.on('savesList', async (ctx) => {
    const m = await idx(ctx.uid);
    const items = [];
    for (const [k, e] of m) items.push({ k, h: e.h, bytes: e.bytes, at: e.at });
    ctx.send({ type: 'saves', items });
  }, { rate: 'soft' });

  srv.on('savesGet', async (ctx, m) => {
    const keys = (Array.isArray(m.keys) ? m.keys : []).slice(0, 10).map(String).filter((k) => GAME_KEYS.test(k));
    const rows = keys.length ? await st.read('savesGet', 'SELECT k, v, at FROM grapevine.user_saves WHERE user_id = $1 AND k = ANY($2)', [ctx.uid, keys]) : [];
    ctx.send({ type: 'savesData', items: rows.map((r) => ({ k: r.k, v: r.v, at: Number(r.at) })) });
  }, { rate: 'soft' });

  srv.on('savesPut', async (ctx, m) => {
    const items = Array.isArray(m.items) ? m.items.slice(0, 20) : [];
    let total = 0, stored = 0, regress = false;
    const ok = [];
    for (const it of items) {
      if (!it || typeof it.k !== 'string' || !GAME_KEYS.test(it.k) || it.k.length > 200 || typeof it.v !== 'string' || it.v.length > SAVE_MAX) continue;
      total += it.v.length; if (total > FRAME_MAX) break;
      ok.push({ k: it.k, v: it.v, at: Math.min(Number(it.at) || Date.now(), Date.now() + 60000), base: String(it.base || '') });
    }
    await lock(ctx.uid, async () => {
      const ix = await idx(ctx.uid);
      const go = [];
      for (const it of ok) {
        const cur = ix.get(it.k);
        // built on the cloud's current copy (or a new key): take it; otherwise refuse clearly less progress
        if (cur && it.base !== cur.h && cur.h !== H0 && less(saveScore(it.k, it.v), cur.sc)) { regress = true; continue; }
        if (cur && cur.h === (it.v === '' ? H0 : sha(it.v))) { stored++; continue; }
        go.push(it);
      }
      if (go.length) {
        await srv.db.tx(async (t) => {
          for (const it of go) { const cur = ix.get(it.k); ix.set(it.k, await writeOne(t, ctx.uid, it.k, it.v, it.at, !!cur && less(saveScore(it.k, it.v), cur.sc))); stored++; }
        });
      }
    });
    ctx.send({ type: 'ok', op: 'savesPut', stored, regress: regress || undefined });
    for (const f of srv.hooks.saved || []) try { f(ctx.uid, ok); } catch (e) {}
  }, { rate: 'soft' });

  // ---- admin ----
  async function copies(uid) {
    const rows = await st.read('backups', 'SELECT k, at FROM grapevine.user_saves WHERE user_id = $1 ORDER BY at DESC', ['~bak:' + uid]);
    return rows.map((r) => ({ k: r.k.replace(/@\d+$/, ''), at: Number(r.at), id: r.k }));
  }
  srv.saveCopies = copies;
  const who = (ctx, m, perm, perm2) => {
    if (!srv.can(ctx.uid, perm) && !(perm2 && srv.can(ctx.uid, perm2))) { ctx.send({ type: 'acctLook', ok: false, err: 'Admins only.' }); return null; }
    const a = st.byname(m.name); if (!a) { ctx.send({ type: 'acctLook', ok: false, err: 'No account called ' + String(m.name || '').slice(0, 30) + '.' }); return null; }
    return a;
  };
  srv.on('savesAdminGet', async (ctx, m) => {
    const a = who(ctx, m, 'progress'); if (!a) return;
    const ix = await idx(a.user_id);
    const list = Array.from(ix, ([k, e]) => ({ k, bytes: e.bytes, at: e.at }));
    const keys = (Array.isArray(m.keys) ? m.keys : []).slice(0, 20).map(String);
    const values = keys.length ? (await st.read('savesAdmin', 'SELECT k, v FROM grapevine.user_saves WHERE user_id = $1 AND k = ANY($2)', [a.user_id, keys])).map((r) => ({ k: r.k, v: r.v })) : [];
    ctx.send({ type: 'acctLook', ok: true, name: a.name, list, values });
  });
  srv.on('savesAdminPut', async (ctx, m) => {
    const a = who(ctx, m, 'progress'); if (!a) return;
    const items = (Array.isArray(m.items) ? m.items : []).slice(0, 40).filter((it) => it && typeof it.k === 'string' && GAME_KEYS.test(it.k) && typeof it.v === 'string' && it.v.length <= SAVE_MAX);
    const written = await srv.savesWrite(a.user_id, items.map((it) => ({ k: it.k, v: it.v, at: Date.now() })), { keepAlways: true });
    if (Array.isArray(m.freeze) && srv.lbFreeze) for (const p of m.freeze.slice(0, 40)) srv.lbFreeze(a.user_id, String(p));
    srv.toUser(a.user_id, { type: 'savesNudge' });
    srv.audit && srv.audit(ctx.uid, 'savesAdminPut', a.name, items.map((i) => i.k).join(','));
    ctx.send({ type: 'acctLook', ok: true, name: a.name, written });
  });
  srv.on('savesRestore', async (ctx, m) => {
    const a = who(ctx, m, 'accounts', 'progress'); if (!a) return;
    const want = Array.isArray(m.keys) ? new Set(m.keys.map(String)) : null;
    const all = await copies(a.user_id), newest = new Map();
    for (const c of all) if ((!want || want.has(c.k)) && !newest.has(c.k)) newest.set(c.k, c);
    if (!newest.size) return ctx.send({ type: 'acctLook', ok: true, name: a.name, restored: 0 });
    const rows = await st.read('restore', 'SELECT k, v FROM grapevine.user_saves WHERE user_id = $1 AND k = ANY($2)', ['~bak:' + a.user_id, Array.from(newest.values(), (c) => c.id)]);
    const restored = await srv.savesWrite(a.user_id, rows.map((r) => ({ k: r.k.replace(/@\d+$/, ''), v: r.v, at: Date.now() })), { keepAlways: true });
    srv.toUser(a.user_id, { type: 'savesNudge' });
    ctx.send({ type: 'acctLook', ok: true, name: a.name, restored });
  });
};
module.exports.saveScore = saveScore;
module.exports.GAME_KEYS = GAME_KEYS;
module.exports.H0 = H0;
