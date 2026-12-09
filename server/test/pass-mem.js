// In-memory check of the Battle Pass and the Christmas event (no Postgres). Run: node test/pass-mem.js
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
  const today = srv.dayOf();
  const mk = (uid, name, extra) => { const a = Object.assign({ user_id: uid, name, pub: 'p', devs: [], perms: [], owner: false, last_seen: new Date(), created_at: new Date() }, extra || {}); srv.st._putAcct(a); return a; };
  const ctxOf = (a) => { const frames = []; const c = { uid: a.user_id, acct: a, ready: true, buckets: {}, frames, s: { close() {} } }; c.send = (f) => { frames.push(f); return true; }; c.err = (code, text) => c.send({ type: 'error', code, text });
    if (!srv.online.has(a.user_id)) srv.online.set(a.user_id, new Set()); srv.online.get(a.user_id).add(c); return c; };
  const last = (c, t) => c.frames.filter((f) => f.type === t).pop();
  const send = async (c, m) => { await srv._frame(c, m); await new Promise((r) => setTimeout(r, 5)); };
  const welcome = async (c) => { for (const f of srv.hooks.welcome) await f(c, {}, true); };

  const A = mk('a'.repeat(64), 'Clover'), O = mk('c'.repeat(64), 'Adaboy', { owner: true });
  const a = ctxOf(A); ctxOf(O); void welcome;
  let day = '2026-12-08'; srv.dayOf = () => day;
  await send(a, { type: 'passGet' });
  ok('before season 1: no season, next is s1', !last(a, 'pass').season && last(a, 'pass').next === 's1', last(a, 'pass'));
  ok('pass items are in the catalog and not for sale', srv.item('title:bp1-hall-of-famer') && srv.item('title:bp1-hall-of-famer').p === 0 && srv.item('pet:xmas26-reindeer'));
  day = '2026-12-09';
  const w = await srv.wallet(A.user_id); w.goons = 15;
  const minute = async (d) => { for (const f of srv.playHooks) await f(A.user_id, w, 'Zoom', d); };
  for (let i = 0; i < 70; i++) await minute(day);
  ok('one day: 100 + 60 minutes x 10 XP (cap)', w.pass.xp === 700 && w.pass.mins === undefined, w.pass);
  await minute('2026-12-10');
  ok('next day: tier 1 reached, free tier 1 has nothing, tier counter moved', w.pass.got === 1 && w.pass.xp === 810, w.pass);
  for (let i = 0; i < 59; i++) await minute('2026-12-10');
  const g0 = w.goons;
  await minute('2026-12-11'); // 810+590+110 = 1510 -> tier 1
  for (let i = 0; i < 60; i++) await minute('2026-12-11');
  ok('tier 2 pays 1 free taco', w.pass.got >= 2 && w.goons === g0 + 1, { p: w.pass, g: w.goons, g0 });
  await send(a, { type: 'passBuy' });
  ok('buying premium costs 10 and pays premium tiers reached (tier 1 picture)', last(a, 'pass').me.prem && w.owned['pfp:bp1-p3'] && w.goons === g0 + 1 - 10 + (w.pass.pgot - 1), { me: last(a, 'pass').me, g: w.goons });
  await send(a, { type: 'passBuy' });
  ok('cannot buy twice', /already/.test(last(a, 'pass').err || ''));
  // christmas doubles XP
  const x0 = w.pass.xp; await minute('2026-12-12'); await minute('2026-12-12');
  ok('christmas: daily 100 + 2 x 20', w.pass.xp === x0 + 140, w.pass.xp - x0);
  day = '2026-12-11'; await send(a, { type: 'xmasClaim' }); ok('no gift before 12/12', /December 12/.test(last(a, 'pass').err || ''));
  for (let d = 12; d <= 24; d++) { day = '2026-12-' + d; await send(a, { type: 'xmasClaim' }); }
  ok('13 gifts: reindeer, north pole, nice list', w.owned['pet:xmas26-reindeer'] && w.owned['title:xmas26-north-pole'] && w.owned['title:xmas26-nice'] && last(a, 'pass').xmas.got.length === 13, last(a, 'pass').xmas);
  await send(a, { type: 'xmasClaim' }); ok('one a day', /already/.test(last(a, 'pass').err || ''));
  day = '2027-02-09'; await send(a, { type: 'passGet' });
  ok('season 2 starts over', last(a, 'pass').season === 's2' && last(a, 'pass').me.xp === 0 && !last(a, 'pass').me.prem);
  ok('track: 30 tiers, last premium is the legendary title', last(a, 'pass').track.length === 30 && last(a, 'pass').track[29].prem.item === 'title:bp2-chrononaut');
  console.log(fails ? fails + ' failed' : 'all ok'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
