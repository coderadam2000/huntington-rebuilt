// In-memory check of the new handlers (no Postgres needed): staff, paycheck, weekly, votes, Taco Points.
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

  const A = mk('a'.repeat(64), 'Clover'), B = mk('b'.repeat(64), 'Player2'), O = mk('c'.repeat(64), 'Adaboy', { owner: true });
  const a = ctxOf(A), b = ctxOf(B), o = ctxOf(O);
  // catalog: imported catalogs still get the boards and the extra items
  srv.setCatalog({ items: [{ id: 'pfp:old', k: 'pfp', n: 'Old', r: 'common', p: 3 }], boards: { 'old:x': { g: 'Old', n: 'X' } } });
  ok('imported catalog keeps its own items and gets the extras', !!srv.item('pfp:old') && !!srv.item('pfp:x-galaxy') && !!srv.item('title:adm-admin'));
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
  wb.goons = 17;
  // goon points
  await send(b, { type: 'gpResult', game: 'chess', res: 'win', opp: 1500 }); let g = last(b, 'gp'); ok('a win vs stronger raises a lot', g.delta > 25 && g.r > 1025 && g.rank === 'Veteran', g);
  await send(b, { type: 'gpResult', game: 'chess', res: 'win', opp: 1500 }); ok('too soon is refused', /soon/.test(last(b, 'gp').err || ''));
  await send(b, { type: 'gpResult', game: 'zoom', res: 'loss', opp: 900 }); g = last(b, 'gp'); ok('a loss vs weaker costs', g.delta < 0, g);
  await send(b, { type: 'gpResult', game: 'fake', res: 'win' }); ok('unknown game refused', /count/.test(last(b, 'gp').err || ''));
  ok('board hub:gp holds it', srv.lbGetValue(B.user_id, 'hub:gp') === g.r, srv.lbGetValue(B.user_id, 'hub:gp'));
  await send(b, { type: 'gpBoost', n: 2 }); g = last(b, 'gp'); ok('boost: 2 tacos = 10 points', g.delta === 10 && wb.goons === 15, { g, w: wb.goons });
  await send(b, { type: 'gpBoost', n: 19 }); ok('weekly boost cap', /more tacos/.test(last(b, 'gp').err || ''));
  await send(b, { type: 'lbBatch', items: [{ b: 'hub:gp', s: 99999 }] }); ok('players cannot write hub:gp', srv.lbGetValue(B.user_id, 'hub:gp') === g.r);
  ok('welcome feats', ['votes', 'week', 'gp', 'calIcs'].every((f) => cfg.feats.includes(f)) && !cfg.feats.includes('pass'), cfg.feats);
  // effects: #effects room, and the owner's blacklist for each admin
  A.perms = ['moderate', 'effects'];
  const fxLog = []; const sp = srv.serverPost; srv.serverPost = (id, t) => { fxLog.push(id); sp(id, t); };
  await send(a, { type: 'smod', op: 'clown', name: 'Player2', mins: 5 });
  ok('an effect posts in #effects, not #main', last(a, 'smod').ok && fxLog.includes('effects') && !fxLog.includes('main'), fxLog);
  await send(a, { type: 'permsAdmin', op: 'fxblock', name: 'Clover', block: ['Player2'] });
  ok('only the owner sets a blacklist', last(a, 'permsAdmin').ok === false);
  await send(o, { type: 'permsAdmin', op: 'fxblock', name: 'Clover', block: ['Player2'] });
  ok('owner sets it, list shows it', last(o, 'permsAdmin').ok && last(o, 'permsAdmin').list.find((x) => x.name === 'Clover').fxBlock.includes('Player2'), last(o, 'permsAdmin'));
  for (const op of ['uwu', 'nick', 'bonk']) { await send(a, { type: 'smod', op, name: 'Player2', mins: 5, text: 'x' }); ok('blacklisted: ' + op + ' refused', last(a, 'smod').ok === false); }
  await send(a, { type: 'smod', op: 'warn', name: 'Player2' }); ok('...a warning still works', last(a, 'smod').ok === true);
  await send(o, { type: 'smod', op: 'uwu', name: 'Player2', mins: 5 }); ok('...the owner is not limited', last(o, 'smod').ok === true);
  await send(o, { type: 'permsAdmin', op: 'fxblock', name: 'Clover', block: [] });
  await send(a, { type: 'smod', op: 'uwu', name: 'Player2', mins: 5 }); ok('cleared blacklist: allowed again', last(a, 'smod').ok === true);
  srv.serverPost = sp;
  // the admins' Info tab
  await send(b, { type: 'activity', game: 'Sovereign', gid: 'sov', where: { tab: 'games', idle: false, scr: '1366x768', ua: 'x'.repeat(500) } });
  await send(b, { type: 'adminInfo' }); ok('Info: players are refused', last(b, 'adminInfo').ok === false);
  await send(o, { type: 'adminInfo' }); let inf = last(o, 'adminInfo');
  const pb = inf && inf.people.find((p) => p.name === 'Player2');
  ok('Info: owner sees people, what they play and where they are', inf.ok && pb && pb.game.name === 'Sovereign' && pb.sessions[0].where.scr === '1366x768' && pb.sessions[0].where.ua.length === 200, pb);
  ok('Info: server numbers', inf.server.people.online >= 2 && inf.server.games.Sovereign === 1 && inf.server.mem.rss > 0, inf.server.people);
  ok('Info: owner sees IPs', 'ip' in pb.sessions[0]);
  A.perms = ['reports']; a.infoAt = 0; await send(a, { type: 'adminInfo' }); ok('Info: needs its own power', last(a, 'adminInfo').ok === false);
  A.perms = ['info']; a.infoAt = 0; await send(a, { type: 'adminInfo' }); inf = last(a, 'adminInfo');
  ok('Info: an admin sees it, without IPs', inf.ok && !('ip' in inf.people.find((p) => p.name === 'Player2').sessions[0]));
  // the owner's control over each power
  A.perms = ['reports'];
  const errs = () => a.frames.filter((f) => f.type === 'error').pop();
  for (const op of ['hose', 'peek', 'ban', 'deviceBan', 'promote', 'clearConv', 'stats', 'mkinvite', 'announce']) { a.frames.length = 0; await send(a, { type: 'admin', op, name: 'Player2', convId: 'main' }); ok('console ' + op + ' needs its power', errs() && errs().code === 'refused', a.frames); }
  A.perms = ['moderate']; await send(a, { type: 'smod', op: 'clown', name: 'Player2', mins: 5 }); ok('moderate alone: no effects', last(a, 'smod').ok === false);
  A.perms = ['ban']; await send(a, { type: 'smod', op: 'ban', name: 'Player2' }); ok('ban alone: no forever ban', last(a, 'smod').ok === false);
  await send(o, { type: 'permsAdmin', op: 'limits', name: 'Clover', lim: { ban: 60, tacos: 50 } });
  ok('owner sets limits, list shows them', last(o, 'permsAdmin').list.find((x) => x.name === 'Clover').lim.ban === 60);
  await send(a, { type: 'smod', op: 'tempban', name: 'Player2', mins: 120 }); ok('ban limit: 2 hours refused', last(a, 'smod').ok === false && /at most/.test(last(a, 'smod').err));
  await send(a, { type: 'permsAdmin', op: 'limits', name: 'Clover', lim: {} }); ok('only the owner sets limits', last(a, 'permsAdmin').ok === false);
  A.perms = ['goons']; a.frames.length = 0; await send(a, { type: 'ecoAdmin', op: 'goons', name: 'Player2', n: 40 });
  a.frames.length = 0; await send(a, { type: 'ecoAdmin', op: 'goons', name: 'Player2', n: 20 }); ok('taco limit: 60 in a day refused', a.frames.some((f) => /at most 50 tacos/.test(JSON.stringify(f))), a.frames);
  await send(o, { type: 'permsAdmin', op: 'limits', name: 'Clover', lim: {} });
  // an admin-changer who is not the owner
  A.perms = ['admins', 'reports']; B.perms = ['reports'];
  await send(a, { type: 'permsAdmin', op: 'set', name: 'Player2', perms: ['reports', 'ban'] }); ok('admin-changer cannot give powers they lack', last(a, 'permsAdmin').ok === false);
  await send(a, { type: 'permsAdmin', op: 'set', name: 'Clover', perms: ['reports', 'ban'] }); ok('...nor change themselves', last(a, 'permsAdmin').ok === false);
  B.perms = ['reports', 'wipe']; await send(a, { type: 'permsAdmin', op: 'set', name: 'Player2', perms: [] }); ok('...and powers they lack stay', B.perms.includes('wipe') && !B.perms.includes('reports'), B.perms);
  B.perms = []; A.perms = [];
  // 2026-12-08: admins keep what they had when the powers were split (once, never twice)
  const mig = srv.hooks.start.find((f) => /permsV2/.test(String(f)));
  srv.st.del('flag', 'permsV2'); A.perms = ['moderate', 'goons']; B.perms = [];
  await mig();
  ok('migration: an old admin keeps the console, rooms, Info, forever bans', ['permaban', 'firehose', 'roomboss', 'peek', 'inspect', 'wipe', 'invites', 'announce', 'rooms', 'info'].every((p) => A.perms.includes(p)), A.perms);
  ok('migration: moderate keeps effects, goons keeps chips', A.perms.includes('effects') && A.perms.includes('chips'));
  ok('migration: players get nothing', B.perms.length === 0);
  A.perms = ['reports']; await mig(); ok('migration runs only once', A.perms.join() === 'reports', A.perms);
  await send(o, { type: 'permsAdmin', op: 'list' }); const hl = last(o, 'permsAdmin');
  ok('every power has a description', Object.keys(hl.all).every((k) => hl.help[k] && hl.help[k].length > 40), Object.keys(hl.all).filter((k) => !hl.help[k]));
  A.perms = [];
  // the owner has every power: no limits, no blacklist, outranks room owners
  srv.st.put('fxblock', O.user_id, { u: [B.user_id] }); srv.st.put('adminlim', O.user_id, { ban: 1, tacos: 1 });
  await send(o, { type: 'smod', op: 'clown', name: 'Player2', mins: 5 }); ok('owner: a blacklist never stops them', last(o, 'smod').ok === true);
  await send(o, { type: 'smod', op: 'tempban', name: 'Player2', mins: 600 }); ok('owner: limits never apply', last(o, 'smod').ok === true);
  await send(o, { type: 'smod', op: 'unban', name: 'Player2' }); srv.st.del('fxblock', O.user_id); srv.st.del('adminlim', O.user_id);
  ok('owner: every power', Object.keys(srv.ALL_PERMS).every((p) => srv.can(O.user_id, p)));
  // acting on reports: a long list, each action needing its power; the name can be fixed by the admin
  const rep = async (kind, extra) => { await send(b, Object.assign({ type: 'report', kind, why: 'other', text: 'something bad happened here' }, extra)); return Array.from(srv.st.kind('report').values()).sort((x, y) => y.at - x.at)[0]; };
  const res = async (c, id, act, o) => { c.frames.length = 0; await send(c, Object.assign({ type: 'reportAdmin', op: 'resolve', id, act }, o || {})); return last(c, 'reports'); };
  let rp = await rep('bug', {});
  A.perms = ['reports'];
  await send(a, { type: 'reportAdmin', op: 'list' }); const al = last(a, 'reports');
  ok('reports list sends the actions', al.acts && al.acts.length >= 30, al.acts && al.acts.length);
  let rr = await res(a, rp.id, 'warn', { name: 'Clover' }); ok('reports-only: cannot warn', rr.ok === false);
  rr = await res(a, rp.id, 'escalate'); ok('reports-only: escalate keeps it open', rr.ok && srv.st.get('report', rp.id).state === 'open' && srv.st.get('report', rp.id).escalated);
  rr = await res(a, rp.id, 'ask'); ok('ask needs a note', rr.ok === false);
  rr = await res(a, rp.id, 'thanks'); ok('thanks closes it', rr.ok && srv.st.get('report', rp.id).state === 'closed');
  rp = await rep('player', { who: 'Clovr' });
  rr = await res(o, rp.id, 'mute60'); ok('misspelled name: told to fix it', rr.ok === false && /Fix the name/.test(rr.err), rr);
  const C = mk('d'.repeat(64), 'Clovr2'); rr = await res(o, rp.id, 'mute60', { name: 'Clovr2' });
  ok('owner mutes with the fixed name', rr.ok && srv.modOf(C.user_id).mute > Date.now(), rr);
  rp = await rep('bug', {}); A.perms = ['reports', 'effects']; srv.st.put('fxblock', A.user_id, { u: [C.user_id] });
  rr = await res(a, rp.id, 'clown', { name: 'Clovr2' }); ok('report actions respect the blacklist', rr.ok === false, rr);
  srv.st.del('fxblock', A.user_id); A.perms = ['reports', 'ban']; srv.st.put('adminlim', A.user_id, { ban: 60 });
  rr = await res(a, rp.id, 'tempban1440', { name: 'Clovr2' }); ok('report actions respect the ban limit', rr.ok === false && /at most/.test(rr.err), rr);
  rr = await res(a, rp.id, 'ban', { name: 'Clovr2' }); ok('ban forever needs its power', rr.ok === false);
  srv.st.del('adminlim', A.user_id); A.perms = [];
  console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
