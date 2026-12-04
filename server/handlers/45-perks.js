'use strict';
// Staff (the server says who the admins are), the admins' weekly paycheck, the weekly tacos for playing 3 days of 7,
// and likes / dislikes on games.
// docs: 'vote' (game -> { uid: 1 | -1 }), 'staffseed' (uid: the starting admin list was applied once).
module.exports = function (srv) {
  const st = srv.st;

  // ---- staff ----
  // The starting admins (by launcher name). Each gets these permissions once, the first time they sign in here; after
  // that the owner's Admins screen (permsAdmin) decides, so removing someone sticks.
  const SEED = String(process.env.GV_ADMIN_NAMES || 'BobertoDaRoberto,Alexander tomato,BillyBobJonetheTheThirds,Levybowls,Clover')
    .split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  const SEED_PERMS = ['reports', 'moderate', 'ban', 'announce', 'titles'];
  let staffCache = null;
  srv.staff = () => {
    if (staffCache) return staffCache;
    const owner = [], admins = [];
    for (const a of st.accts.values()) {
      if (a.owner) owner.push(a.name);
      else if (srv.isAdmin(a.user_id)) admins.push(a.name);
    }
    staffCache = { owner, admins };
    setTimeout(() => { staffCache = null; }, 60000);
    return staffCache;
  };
  srv.staffDirty = () => { staffCache = null; };
  srv.hook('welcomeFields', (ctx, w) => { w.staff = srv.staff(); });
  srv.cfg.feats.push('votes', 'week');

  // ---- weekly: the admins' paycheck (25 tacos), and 2 tacos for playing on 3 of the 7 days ----
  const PAY = 25, WEEK_DAYS = 3, WEEK_PAY = 2;
  async function settle(uid, w) {
    const wk = srv.weekOf(srv.dayOf());
    let changed = false;
    // a finished week: paid once, at the first sign-in or play after it ends
    if (w.wk && w.wk.w !== wk) {
      const n = Object.keys(w.wk.days || {}).length;
      if (n >= WEEK_DAYS && !w.wk.paid) await srv.ecoGive(uid, WEEK_PAY, `Played ${n} days last week`, true);
      w.wk = null; changed = true;
    }
    if (srv.isAdmin(uid) && !srv.isDev(uid) && w.adminPay !== wk) {
      w.adminPay = wk;
      await srv.ecoGive(uid, PAY, 'Admin paycheck', true);
      changed = true;
    }
    return changed;
  }
  srv.weeklySettle = settle;
  srv.hook('welcome', async (ctx, m) => {
    const a = ctx.acct;
    if (!a.owner && !srv.isAdmin(ctx.uid) && SEED.includes(String(a.name).toLowerCase()) && !st.get('staffseed', ctx.uid)) {
      st.setAcct(ctx.uid, { perms: SEED_PERMS.slice() });
      st.put('staffseed', ctx.uid, { at: Date.now() });
      srv.staffDirty(); srv.cosDirty && srv.cosDirty(ctx.uid);
      srv.audit && srv.audit(null, 'perms', a.name, 'starting admin: ' + SEED_PERMS.join(','));
    }
    const w = await srv.wallet(ctx.uid);
    if (await settle(ctx.uid, w)) srv.saveWallet(ctx.uid);
    else if (srv.isAdmin(ctx.uid)) await srv.pushEco(ctx.uid);
  });
  srv.playHooks.push(async (uid, w, game, day) => {
    await settle(uid, w);
    const wk = srv.weekOf(day);
    if (!w.wk) w.wk = { w: wk, days: {} };
    w.wk.days[day] = 1;
  });
  srv.weekInfo = (w) => {
    const wk = srv.weekOf(srv.dayOf()), days = w.wk && w.wk.w === wk ? Object.keys(w.wk.days || {}).length : 0;
    return { week: wk, days, need: WEEK_DAYS, pay: WEEK_PAY };
  };
  srv.on('weekGet', async (ctx) => {
    const w = await srv.wallet(ctx.uid);
    ctx.send(Object.assign({ type: 'week' }, srv.weekInfo(w), srv.isAdmin(ctx.uid) && !srv.isDev(ctx.uid) ? { adminPay: PAY } : {}));
  }, { rate: 'soft' });

  // ---- likes and dislikes on games: one vote per player per game ----
  const GAME_RE = /^[A-Za-z0-9 .,&'!:()\/+-]{1,48}$/;
  let totals = null;     // game -> [up, down], rebuilt after a change
  function tally() {
    if (totals) return totals;
    totals = {};
    for (const [g, v] of st.kind('vote')) { let up = 0, down = 0; for (const u in v) { if (v[u] > 0) up++; else if (v[u] < 0) down++; } totals[g] = [up, down]; }
    return totals;
  }
  function votesFrame(uid) {
    const mine = {};
    for (const [g, v] of st.kind('vote')) if (v[uid]) mine[g] = v[uid];
    return { type: 'votes', totals: tally(), mine };
  }
  srv.on('votesGet', (ctx) => ctx.send(votesFrame(ctx.uid)), { rate: 'soft' });
  srv.on('gameVote', (ctx, m) => {
    const game = String(m.game || '').trim(), v = Number(m.v) > 0 ? 1 : Number(m.v) < 0 ? -1 : 0;
    if (!GAME_RE.test(game)) return ctx.send({ type: 'votes', ok: false, err: 'No such game.' });
    const cur = st.get('vote', game);
    if (!cur && st.kind('vote').size >= 400) return ctx.send({ type: 'votes', ok: false, err: 'No such game.' });
    const doc = Object.assign({}, cur || {});
    if ((doc[ctx.uid] || 0) === v) return ctx.send(votesFrame(ctx.uid));
    if (v) doc[ctx.uid] = v; else delete doc[ctx.uid];
    if (Object.keys(doc).length) st.put('vote', game, doc); else st.del('vote', game);
    totals = null;
    ctx.send(votesFrame(ctx.uid));
  }, { rate: 'soft' });
};
