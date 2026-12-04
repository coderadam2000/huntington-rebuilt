'use strict';
// The Battle Pass (data/pass.js): bpGet -> bp; bpBuy (10 tacos) -> bp; bpClaim { lv } -> bp. Kept in the wallet:
// w.bp = { s: season id, own: 1 if bought, min: minutes played this season, got: [levels claimed] }.
const PASS = require('../data/pass');

module.exports = function (srv) {
  srv.cfg.feats.push('pass');
  function state(w) {
    const s = PASS.current(srv.dayOf());
    if (!s) return null;
    if (!w.bp || w.bp.s !== s.id) w.bp = { s: s.id, own: 0, min: 0, got: [] };
    return s;
  }
  function frame(uid, w, extra) {
    const s = state(w), day = srv.dayOf();
    if (!s) { const nx = PASS.next(day); return Object.assign({ type: 'bp', on: false, next: nx ? { name: nx.name, n: nx.n, start: nx.start } : null }, extra || {}); }
    const lv = Math.min(PASS.LEVELS, Math.floor(w.bp.min / PASS.MIN_PER_LEVEL));
    return Object.assign({ type: 'bp', on: true, id: s.id, n: s.n, name: s.name, start: s.start, end: s.end, price: PASS.PRICE,
      perLevel: PASS.MIN_PER_LEVEL, levels: PASS.LEVELS, own: !!w.bp.own, min: w.bp.min, lv, got: w.bp.got.slice(), rewards: s.rewards }, extra || {});
  }
  srv.playHooks.push((uid, w) => {
    const s = state(w); if (!s) return;
    const before = Math.floor(w.bp.min / PASS.MIN_PER_LEVEL);
    w.bp.min++;
    if (Math.floor(w.bp.min / PASS.MIN_PER_LEVEL) > before && before < PASS.LEVELS) srv.toUser(uid, frame(uid, w, { up: true }));
  });
  srv.on('bpGet', async (ctx) => { const w = await srv.wallet(ctx.uid); ctx.send(frame(ctx.uid, w)); }, { rate: 'soft' });
  srv.on('bpBuy', async (ctx) => {
    const w = await srv.wallet(ctx.uid), s = state(w);
    if (!s) return ctx.send(frame(ctx.uid, w, { err: 'There is no Battle Pass right now.' }));
    if (w.bp.own) return ctx.send(frame(ctx.uid, w));
    if (!srv.isDev(ctx.uid)) {
      if (w.goons < PASS.PRICE) return ctx.send(frame(ctx.uid, w, { err: `You have ${w.goons} tacos. The pass costs ${PASS.PRICE}.` }));
      await srv.ecoGive(ctx.uid, -PASS.PRICE, 'Battle Pass: ' + s.name, true);
    }
    w.bp.own = 1; srv.saveWallet(ctx.uid);
    ctx.send(frame(ctx.uid, w, { bought: true }));
  });
  srv.on('bpClaim', async (ctx, m) => {
    const w = await srv.wallet(ctx.uid), s = state(w), lv = Math.floor(Number(m.lv));
    if (!s) return ctx.send(frame(ctx.uid, w, { err: 'There is no Battle Pass right now.' }));
    if (!w.bp.own) return ctx.send(frame(ctx.uid, w, { err: 'Buy the pass first.' }));
    if (!(lv >= 1 && lv <= PASS.LEVELS) || w.bp.got.includes(lv)) return ctx.send(frame(ctx.uid, w));
    if (Math.floor(w.bp.min / PASS.MIN_PER_LEVEL) < lv) return ctx.send(frame(ctx.uid, w, { err: 'Play a little more to reach level ' + lv + '.' }));
    const r = s.rewards[lv - 1];
    w.bp.got.push(lv);
    if (r && typeof r === 'object' && r.goons) await srv.ecoGive(ctx.uid, r.goons, 'Battle Pass level ' + lv, true);
    else if (typeof r === 'string') { w.owned[r] = 1; srv.cosDirty(ctx.uid); }
    srv.saveWallet(ctx.uid);
    if (typeof r === 'string') await srv.pushEco(ctx.uid);
    ctx.send(frame(ctx.uid, w, { claimed: lv }));
  });
};
