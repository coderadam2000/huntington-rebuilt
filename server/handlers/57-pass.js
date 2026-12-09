'use strict';
// Battle Pass (2026-12-08): a season every 2 months, 30 tiers, a free track and a premium track (10 tacos).
// XP comes from active play minutes (40-eco 'play' -> srv.playHooks): 10 a minute, up to 60 minutes a day, plus 100 for the
// first minute each day. Rewards are paid as soon as a tier is reached (and premium ones on buying, for tiers already reached).
// The Christmas event (12/12-12/24) doubles pass XP and has one gift a day (xmasClaim).
// State lives in the wallet (w.pass = { s, xp, prem, got, pgot, d, dm }; w.xmas = { days: { 'YYYY-MM-DD': 1 } }): no extra reads.
const S = require('../data/seasons');
const XP_MIN = 10, MIN_DAY = 60, XP_DAILY = 100;

module.exports = function (srv) {
  srv.cfg.feats.push('pass', 'xmas');
  const seasonOn = (day) => S.SEASONS.find((s) => day >= s.start && day < s.end) || null;
  const nextSeason = (day) => S.SEASONS.find((s) => s.start > day) || null;
  const xmasOn = (day) => day >= S.XMAS.start && day <= S.XMAS.end;
  const xmasIdx = (day) => Math.round((Date.parse(day + 'T12:00:00Z') - Date.parse(S.XMAS.start + 'T12:00:00Z')) / 864e5);
  const T = {}; for (const s of S.SEASONS) T[s.id] = S.tiers(s);
  const tierOf = (xp) => Math.min(S.TIERS, Math.floor(xp / S.XP_TIER));
  // the wallet's pass for this season (a new season starts it over)
  function passOf(w, s) {
    if (!w.pass || w.pass.s !== s.id) w.pass = { s: s.id, xp: 0, prem: 0, got: 0, pgot: 0, d: '', dm: 0 };
    return w.pass;
  }
  function pay(w, r, why, gained) {
    if (!r) return;
    if (r.tacos) { w.goons = Math.max(0, (w.goons || 0) + r.tacos); w.log.push({ n: r.tacos, why, at: Date.now() }); if (w.log.length > 40) w.log.splice(0, w.log.length - 40); gained.tacos += r.tacos; }
    for (const id of [r.item].concat(r.also || [])) if (id && srv.item(id) && !w.owned[id]) { w.owned[id] = 1; gained.items.push(id); }
  }
  // pay every reward reached and not yet paid
  function settle(w, s) {
    const p = passOf(w, s), t = tierOf(p.xp), g = { tacos: 0, items: [] };
    for (; p.got < t; p.got++) pay(w, T[s.id][p.got].free, 'Battle Pass tier ' + (p.got + 1), g);
    if (p.prem) for (; p.pgot < t; p.pgot++) pay(w, T[s.id][p.pgot].prem, 'Battle Pass premium tier ' + (p.pgot + 1), g);
    return g;
  }
  function frame(uid, w, extra) {
    const day = srv.dayOf(), s = seasonOn(day), nx = nextSeason(day);
    const f = { type: 'pass', day, cost: S.COST, tiers: S.TIERS, xpTier: S.XP_TIER, xpMin: XP_MIN, minDay: MIN_DAY, xpDaily: XP_DAILY,
      seasons: S.SEASONS.map((x) => ({ id: x.id, n: x.n, name: x.name, e: x.e, start: x.start, end: x.end, c: x.c })),
      next: nx ? nx.id : '', xmas: xmasFrame(w, day) };
    if (s) {
      const p = passOf(w, s);
      f.season = s.id; f.track = T[s.id];
      f.me = { xp: p.xp, tier: tierOf(p.xp), prem: !!p.prem, mins: p.d === day ? p.dm : 0 };
      f.mul = xmasOn(day) ? S.XMAS.xpMul : 1;
    }
    return Object.assign(f, extra || {});
  }
  function xmasFrame(w, day) {
    const x = w.xmas || { days: {} };
    return { start: S.XMAS.start, end: S.XMAS.end, on: xmasOn(day), today: xmasOn(day) ? xmasIdx(day) : -1, mul: S.XMAS.xpMul,
      gifts: S.XMAS_GIFTS, all: S.XMAS_ALL, got: Object.keys(x.days).map(xmasIdx).filter((i) => i >= 0) };
  }

  // a minute of play: XP, then any tiers reached
  srv.playHooks.push(async (uid, w, game, day) => {
    const s = seasonOn(day); if (!s) return;
    const p = passOf(w, s);
    if (p.d !== day) { p.d = day; p.dm = 0; p.xp += XP_DAILY; }
    if (p.dm < MIN_DAY) { p.dm++; p.xp += XP_MIN * (xmasOn(day) ? S.XMAS.xpMul : 1); }
    const before = p.got, g = settle(w, s);
    if (p.got > before && srv.isOnline(uid)) { srv.toUser(uid, frame(uid, w, { up: p.got, gained: g })); await srv.pushEco(uid); }
  });

  srv.on('passGet', async (ctx) => ctx.send(frame(ctx.uid, await srv.wallet(ctx.uid))), { rate: 'soft' });
  srv.on('passBuy', async (ctx) => {
    const w = await srv.wallet(ctx.uid), day = srv.dayOf(), s = seasonOn(day);
    if (!s) return ctx.send(frame(ctx.uid, w, { err: 'No season is running right now.' }));
    const p = passOf(w, s);
    if (p.prem) return ctx.send(frame(ctx.uid, w, { err: 'You already have the premium pass.' }));
    if (!srv.isDev(ctx.uid)) {
      if (w.goons < S.COST) return ctx.send(frame(ctx.uid, w, { err: `The premium pass costs ${S.COST} tacos. You have ${w.goons}.` }));
      w.goons -= S.COST; w.log.push({ n: -S.COST, why: 'Battle Pass Season ' + s.n, at: Date.now() });
    }
    p.prem = 1;
    const g = settle(w, s);
    srv.saveWallet(ctx.uid);
    ctx.send(frame(ctx.uid, w, { bought: s.id, gained: g }));
    await srv.pushEco(ctx.uid);
  });
  srv.on('xmasClaim', async (ctx) => {
    const w = await srv.wallet(ctx.uid), day = srv.dayOf();
    if (!xmasOn(day)) return ctx.send(frame(ctx.uid, w, { err: 'The Christmas event runs December 12 to 24.' }));
    w.xmas = w.xmas || { days: {} };
    if (w.xmas.days[day]) return ctx.send(frame(ctx.uid, w, { err: 'You already opened today\'s gift. Come back tomorrow!' }));
    w.xmas.days[day] = 1;
    const g = { tacos: 0, items: [] }, i = xmasIdx(day);
    pay(w, S.XMAS_GIFTS[i], 'Christmas gift, day ' + (i + 1), g);
    if (Object.keys(w.xmas.days).length === S.XMAS_GIFTS.length) pay(w, { item: S.XMAS_ALL }, 'Opened every Christmas gift', g);
    srv.saveWallet(ctx.uid);
    ctx.send(frame(ctx.uid, w, { opened: i, gained: g }));
    await srv.pushEco(ctx.uid);
  });
};
module.exports.seasons = S;
