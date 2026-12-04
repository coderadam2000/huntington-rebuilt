// In-memory check of the new handlers (no Postgres needed): staff, paycheck, weekly, votes, Battle Pass, Goon Points.
// Run: node test/perks-mem.js
const S = require('path').join(__dirname, '..');
const { EventEmitter } = require('events');
const { Server } = require(S + '/lib/server');
const fs = require('fs');
const db = { q: async () => ({ rows: [] }), one: async () => null, all: async () => [], tx: async (f) => f({ q: async () => ({ rows: [] }), one: async () => null, all: async () => [] }) };
const link = new EventEmitter(); link.kp = { pubHex: 'ab' }; link.archiveId = 'x';
const cfg = require(S + '/index').config({ GV_SEED: 'a'.repeat(64) });
const srv = new Server({ link, db, cfg, log: () => {} });
let fails = 0; const ok = (n, c, x) => { console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : '  ' + JSON.stringify(x))); if (!c) fails++; };
(async () => {
  await srv.load();
  for (const f of fs.readdirSync(S + '/handlers').filter((x) => x.endsWith('.js')).sort()) require(S + '/handlers/' + f)(srv);
  for (const f of srv.hooks.start) await f();
  const PASS = require(S + '/data/pass'); const today = srv.dayOf(); const s1 = PASS.seasons[0]; s1.start = srv.prevDay(today); s1.end = '2099-01-01';
  const mk = (uid, name, extra) => { const a = Object.assign({ user_id: uid, name, pub: 'p', devs: [], perms: [], owner: false, last_seen: new Date(), created_at: new Date() }, extra || {}); srv.st._putAcct(a); return a; };
  const ctxOf = (a) => { const frames = []; const c = { uid: a.user_id, acct: a, ready: true, buckets: {}, frames, s: { close() {} } }; c.send = (f) => { frames.push(f); return true; }; c.err = (code, text) => c.send({ type: 'error', code, text });
    if (!srv.online.has(a.user_id)) srv.online.set(a.user_id, new Set()); srv.online.get(a.user_id).add(c); return c; };
  const last = (c, t) => c.frames.filter((f) => f.type === t).pop();
  const send = async (c, m) => { await srv._frame(c, m); await new Promise((r) => setTimeout(r, 5)); };
  const welcome = async (c) => { for (const f of srv.hooks.welcome) await f(c, {}, true); };

  const A = mk('a'.repeat(64), 'Clover'), B = mk('b'.repeat(64), 'Player2'), O = mk('c'.repeat(64), 'Adaboy', { owner: true });
  const a = ctxOf(A), b = ctxOf(B), o = ctxOf(O);
  // catalog: imported catalogs still get the boards and the extra items
  srv.setCatalog({ items: [{ id: 'pfp:old', k: 'pfp', n: 'Old', r: 'common', p: 3 }], boards: { 'old:x': { g: 'Old', n: 'X' } } });
  ok('imported catalog keeps its own items and gets the extras', !!srv.item('pfp:old') && !!srv.item('avatar:football') && !!srv.item('title:adm-admin'));
  ok('imported catalog gets missing boards (pulse, hub:gp)', !!srv.catalog.boards['pulse:standard'] && !!srv.catalog.boards['hub:gp'] && !!srv.catalog.boards['old:x']);
  // staff seed + paycheck
  await welcome(a); await welcome(b);
  ok('a starting admin gets perms at first sign-in', srv.isAdmin(A.user_id) && A.perms.includes('ban'), A.perms);
  ok('a normal player does not', !srv.isAdmin(B.user_id));
  const wa = await srv.wallet(A.user_id);
  ok('admin paycheck 25 once a week', wa.goons === 25, wa.goons);
  await welcome(a); ok('...not twice in a week', (await srv.wallet(A.user_id)).goons === 25);
  ok('staff list names the admin and owner', srv.staff().admins.includes('Clover') && srv.staff().owner.includes('Adaboy'), srv.staff());
  A.perms = []; srv.st.put('x', 'y', 1); await welcome(a); ok('removed admin is not re-seeded', !srv.isAdmin(A.user_id));
  A.perms = ['reports'];
  // admin titles
  await send(a, { type: 'ecoEquip', slot: 'title', id: 'title:adm-admin' }); ok('admin can wear an admin title', (await srv.wallet(A.user_id)).equip.title === 'title:adm-admin');
  await send(b, { type: 'ecoEquip', slot: 'title', id: 'title:adm-admin' }); ok('player cannot', !(await srv.wallet(B.user_id)).equip.title);
  await send(b, { type: 'ecoBuy', id: 'title:adm-admin' }); ok('admin titles are not for sale', last(b, 'error') && /admins/i.test(last(b, 'error').text), last(b, 'error'));
  A.perms = []; srv.cosDirty(A.user_id); ok('an ex-admin stops showing it', !(await srv.cosOf(A.user_id)).t); A.perms = ['reports'];
  // weekly: 3 days last week -> 2 tacos
  const wb = await srv.wallet(B.user_id); const lastWk = srv.weekOf(srv.prevDay(srv.weekOf(today)));
  wb.wk = { w: lastWk, days: { d1: 1, d2: 1, d3: 1 } }; const g0 = wb.goons; await welcome(b);
  ok('3 days last week pays 2 tacos', wb.goons === g0 + 2 && !wb.wk, { g: wb.goons, wk: wb.wk });
  wb.wk = { w: lastWk, days: { d1: 1, d2: 1 } }; await welcome(b); ok('2 days pays nothing', wb.goons === g0 + 2);
  await send(b, { type: 'play', active: true, game: 'Zoom' }); ok('playing marks today', wb.wk && wb.wk.days[today] === 1, wb.wk);
  // votes
  await send(a, { type: 'gameVote', game: 'Zoom', v: 1 }); await send(b, { type: 'gameVote', game: 'Zoom', v: -1 });
  let v = last(b, 'votes'); ok('votes total up and down', v.totals.Zoom[0] === 1 && v.totals.Zoom[1] === 1 && v.mine.Zoom === -1, v);
  await send(b, { type: 'gameVote', game: 'Zoom', v: 1 }); v = last(b, 'votes'); ok('changing a vote moves it', v.totals.Zoom[0] === 2 && v.totals.Zoom[1] === 0, v);
  await send(b, { type: 'gameVote', game: 'Zoom', v: 0 }); v = last(b, 'votes'); ok('a vote can be taken back', v.totals.Zoom[0] === 1 && !v.mine.Zoom, v);
  await send(b, { type: 'gameVote', game: '<script>', v: 1 }); ok('bad game names refused', last(b, 'votes').ok === false);
  // battle pass
  wb.goons = 12; await send(b, { type: 'bpGet' }); let p = last(b, 'bp'); ok('pass is on', p.on && p.lv === 0 && !p.own, p);
  await send(b, { type: 'bpClaim', lv: 1 }); ok('cannot claim without the pass', /Buy/.test(last(b, 'bp').err || ''));
  await send(b, { type: 'bpBuy' }); p = last(b, 'bp'); ok('buying costs 10', p.own && wb.goons === 2, { p, g: wb.goons });
  await send(b, { type: 'bpClaim', lv: 1 }); ok('level 1 not reached yet', /Play/.test(last(b, 'bp').err || ''));
  wb.bp.min = 100; await send(b, { type: 'bpClaim', lv: 1 }); ok('claim level 1 gives the title', wb.owned['title:bp-baller'] === 1 && last(b, 'bp').claimed === 1);
  await send(b, { type: 'bpClaim', lv: 10 }); ok('level 10 gives 15 tacos', wb.goons === 17, wb.goons);
  await send(b, { type: 'bpClaim', lv: 10 }); ok('claims only once', wb.goons === 17);
  await send(b, { type: 'ecoEquip', slot: 'title', id: 'title:bp-baller' }); ok('can wear a pass reward', wb.equip.title === 'title:bp-baller');
  await send(a, { type: 'ecoBuy', id: 'avatar:football' }); ok('pass rewards are not sold', /Battle Pass/.test(last(a, 'error').text));
  // goon points
  await send(b, { type: 'gpResult', game: 'chess', res: 'win', opp: 1500 }); let g = last(b, 'gp'); ok('a win vs stronger raises a lot', g.delta > 25 && g.r > 1025 && g.rank === 'Veteran', g);
  await send(b, { type: 'gpResult', game: 'chess', res: 'win', opp: 1500 }); ok('too soon is refused', /soon/.test(last(b, 'gp').err || ''));
  await send(b, { type: 'gpResult', game: 'zoom', res: 'loss', opp: 900 }); g = last(b, 'gp'); ok('a loss vs weaker costs', g.delta < 0, g);
  await send(b, { type: 'gpResult', game: 'fake', res: 'win' }); ok('unknown game refused', /count/.test(last(b, 'gp').err || ''));
  ok('board hub:gp holds it', srv.lbGetValue(B.user_id, 'hub:gp') === g.r, srv.lbGetValue(B.user_id, 'hub:gp'));
  await send(b, { type: 'gpBoost', n: 2 }); g = last(b, 'gp'); ok('boost: 2 tacos = 10 points', g.delta === 10 && wb.goons === 15, { g, w: wb.goons });
  await send(b, { type: 'gpBoost', n: 19 }); ok('weekly boost cap', /more tacos/.test(last(b, 'gp').err || ''));
  await send(b, { type: 'lbBatch', items: [{ b: 'hub:gp', s: 99999 }] }); ok('players cannot write hub:gp', srv.lbGetValue(B.user_id, 'hub:gp') === g.r);
  ok('welcome feats', ['votes', 'week', 'pass', 'gp', 'calIcs'].every((f) => cfg.feats.includes(f)), cfg.feats);
  console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
