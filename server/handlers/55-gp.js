'use strict';
// Taco Points: one Elo-style rating for the whole platform. Games report each ranked result (gpResult { game, res,
// opp }); a win against a stronger opponent is worth more. Tacos can boost it a little each week (gpBoost { n }).
// The number is the 'hub:gp' board. docs 'gp' (uid -> { r, n, w, l, d, at: { game: last result time }, day, dayN, bw, bn }).
const START = 1000, MIN = 100, MAX = 3000;
const RANKS = [[0, 'Rookie'], [800, 'Contender'], [1000, 'Veteran'], [1200, 'Elite'], [1400, 'Master'], [1700, 'Grandmaster'], [2000, 'Legendary'], [2300, 'Unreal']];
// the games that may report, and the opponent ratings they may claim (a bot's strength, or the other player's rating)
const GAMES = { chess: 'Chess', checkers: 'Checkers', zoom: 'Zoom', sports: 'Sports Mix', steel: 'Steel Storm Duel' };
const GAP_MS = 20000, PER_DAY = 60;            // at most one result per game every 20 s, 60 a day in all
const BOOST = { per: 5, weekMax: 20 };          // 1 taco = 5 points, up to 20 tacos a week
const rankOf = (r) => { let n = RANKS[0][1]; for (const [at, name] of RANKS) if (r >= at) n = name; return n; };

module.exports = function (srv) {
  srv.cfg.feats.push('gp');
  const st = srv.st;
  const rec = (uid) => Object.assign({ r: START, n: 0, w: 0, l: 0, d: 0, at: {}, day: '', dayN: 0, bw: '', bn: 0 }, st.get('gp', uid) || {});
  function frame(uid, g, extra) {
    const v = srv.lbView ? srv.lbView('hub:gp', uid, 1) : null;
    return Object.assign({ type: 'gp', r: Math.round(g.r), rank: rankOf(g.r), n: g.n, w: g.w, l: g.l, d: g.d, pos: v && v.me ? v.me.pos : 0, of: v ? v.n : 0,
      ranks: RANKS, boost: { per: BOOST.per, max: BOOST.weekMax, used: g.bw === srv.weekOf(srv.dayOf()) ? g.bn : 0 }, games: GAMES }, extra || {});
  }
  function save(uid, g) {
    g.r = Math.max(MIN, Math.min(MAX, g.r));
    st.put('gp', uid, g);
    srv.lbSet(uid, 'hub:gp', Math.round(g.r), { rank: rankOf(g.r) }, true);
    srv.cosDirty && srv.cosDirty(uid);
  }
  srv.gpOf = (uid) => { const g = st.get('gp', uid); return g ? Math.round(g.r) : null; };

  srv.on('gpGet', (ctx) => ctx.send(frame(ctx.uid, rec(ctx.uid))), { rate: 'soft' });
  srv.on('gpResult', (ctx, m) => {
    const game = String(m.game || ''), res = String(m.res || ''), g = rec(ctx.uid), now = Date.now(), day = srv.dayOf();
    if (!GAMES[game] || !['win', 'loss', 'draw'].includes(res)) return ctx.send(frame(ctx.uid, g, { err: 'That result does not count.' }));
    if (g.at[game] && now - g.at[game] < GAP_MS) return ctx.send(frame(ctx.uid, g, { err: 'Too soon after the last result.' }));
    if (g.day !== day) { g.day = day; g.dayN = 0; }
    if (g.dayN >= PER_DAY) return ctx.send(frame(ctx.uid, g, { err: 'That is all the ranked results for today.' }));
    const opp = Math.max(400, Math.min(2800, Math.round(Number(m.opp) || START)));
    const S = res === 'win' ? 1 : res === 'draw' ? 0.5 : 0, E = 1 / (1 + Math.pow(10, (opp - g.r) / 400));
    const K = g.n < 20 ? 32 : 20, delta = Math.round(K * (S - E));
    g.r += delta; g.n++; g.dayN++; g.at[game] = now;
    if (res === 'win') g.w++; else if (res === 'loss') g.l++; else g.d++;
    save(ctx.uid, g);
    ctx.send(frame(ctx.uid, g, { delta, game }));
  }, { rate: 'soft' });
  srv.on('gpBoost', async (ctx, m) => {
    const g = rec(ctx.uid), wk = srv.weekOf(srv.dayOf()), n = Math.floor(Number(m.n) || 0);
    if (g.bw !== wk) { g.bw = wk; g.bn = 0; }
    if (n < 1 || g.bn + n > BOOST.weekMax) return ctx.send(frame(ctx.uid, g, { err: `You can boost with ${BOOST.weekMax - g.bn} more tacos this week.` }));
    const w = await srv.wallet(ctx.uid);
    if (!srv.isDev(ctx.uid)) {
      if (w.goons < n) return ctx.send(frame(ctx.uid, g, { err: `You have ${w.goons} tacos.` }));
      await srv.ecoGive(ctx.uid, -n, 'Taco Points boost', true);
    }
    g.bn += n; g.r += n * BOOST.per;
    save(ctx.uid, g);
    ctx.send(frame(ctx.uid, g, { delta: n * BOOST.per, boosted: n }));
  });
};
module.exports.RANKS = RANKS;
module.exports.rankOf = rankOf;
