// The one-time move to our own server, in the launcher: an "old" server (the rig's, rig-archive-a) and a "new" one this
// suite starts (rig-archive-n, its own database). A player with a save, tacos, a title and a friend presses
// "Move to the new server" in the Account tab: the moving screen runs, everything is on the new server, the button is
// gone, a reload stays on the new server, a second device of the same account moves by itself, and the Grapevine tab
// follows. A move that fails (the new server cannot reach the old one) changes nothing.
//   bash tools/rig/reset.sh && NODE_PATH=/opt/node22/lib/node_modules node tools/tests/gv-move.mjs
import { chromium } from 'playwright';
import fs from 'node:fs';
import { spawn, execSync } from 'node:child_process';

const HUB = process.env.HUB_URL || 'http://127.0.0.1:8090/index.html';
const ARCHIVE = process.env.RIG_ARCHIVE || 'rig-archive-a';
const NEXT = 'rig-archive-n';
const MQTT = process.env.MQTT_JS || '/home/user/grapevine/relay/mqtt.min.js';
const PEERJS = process.env.PEERJS_JS || '/home/user/grapevine/node_modules/peerjs/dist/peerjs.min.js';
const TOOLS = process.env.HG_TOOLS || '/tmp/hg-tools';
const ROOT = new URL('../../', import.meta.url).pathname;
const PG = process.env.MOVE_PG || 'postgres://postgres:x@127.0.0.1:55432';
let failures = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  — ' + extra : ''}`); if (!ok) failures++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 20000, every = 250) {
  const t0 = Date.now();
  for (;;) { try { const v = await fn(); if (v) return v; } catch {} if (Date.now() - t0 > ms) return null; await sleep(every); }
}
const json = async (u) => (await fetch(u)).json();

// ---- the new server ----
const oldInfo = await json('http://127.0.0.1:8787/info');
try { execSync(`psql "${PG}/postgres" -q -c "CREATE DATABASE grapevine_move"`, { stdio: 'ignore' }); } catch (e) {}
execSync(`psql "${PG}/grapevine_move" -q -c "DROP SCHEMA IF EXISTS grapevine CASCADE"`, { stdio: 'ignore' });
let srv = null;
function startNew(extra) {
  const log = fs.openSync('/tmp/rig-move-new.log', 'a');
  srv = spawn('node', ['index.js'], { cwd: ROOT + 'server', stdio: ['ignore', log, log], env: Object.assign({}, process.env, {
    GV_ARCHIVE_ID: NEXT, GV_SEED: '1f1e2d3c4b5a69788796a5b4c3d2e1f00f1e2d3c4b5a69788796a5b4c3d2e1f1', GV_RELAYS: 'ws://127.0.0.1:9001', GV_SHARDS: '2',
    POW_BITS: '8', NEW_ACCOUNT_MS: '0', GV_DIRECT_PORT: '8788', GV_DIRECT_URL: 'ws://127.0.0.1:8788/gv', DATABASE_URL: PG + '/grapevine_move',
    GV_OLD_ARCHIVE: ARCHIVE, GV_OLD_PUB: oldInfo.pub, GV_OLD_RELAYS: 'ws://127.0.0.1:9001' }, extra || {}) });
  return until(() => json('http://127.0.0.1:8788/info'), 20000);
}
const stopNew = async () => { if (srv) { srv.kill('SIGTERM'); await until(() => srv.exitCode !== null || srv.signalCode, 5000); srv = null; } };
const newInfo = await startNew();
check('the new server runs', !!(newInfo && newInfo.pub));

const browser = await chromium.launch({ executablePath: process.env.RIG_CHROME || undefined,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const NEXTCFG = { archive: NEXT, pub: newInfo.pub, shards: 2, relays: ['ws://127.0.0.1:9001'] };
let tabArchives = [];
async function device(ctx, withNext = true) {
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('    [pageerror]', e.message));
  await page.route(/cdn\.jsdelivr\.net\/npm\/mqtt|unpkg\.com\/mqtt/, r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(MQTT) }));
  await page.route(/cdn\.jsdelivr\.net\/npm\/peerjs/, r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(PEERJS) }));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.route(/cdn\.tailwindcss\.com/, r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(TOOLS + '/node_modules/tailwindcss-cdn/tailwindcss.js') }));
  await page.route('**/gv/app.html', async r => {
    let html = fs.readFileSync(ROOT + 'gv/app.html', 'utf8');
    html = html.replace(/archiveIds: \[[\s\S]*?\],/, `archiveIds: ['${ARCHIVE}'],`)
      .replace(/relay: \{ shards: 2 \}/, "relay: { shards: 2, relays: ['ws://127.0.0.1:9001'] }")
      .replace("connect-src 'self' ", "connect-src 'self' ws://127.0.0.1:9001 ws://127.0.0.1:9999 ws://127.0.0.1:8787 ws://127.0.0.1:8788 ")
      .replace(/peerOptions: \{\s*debug: [0-9],?/, "peerOptions: { debug: 0, host: '127.0.0.1', port: 9999, path: '/gv', secure: false,")
      .replace(/serverPubs: \{[^}]*\}/, 'serverPubs: {}');
    await r.fulfill({ contentType: 'text/html', body: html });
  });
  await page.addInitScript(a => { window.HG_GV_CONFIG = a; },
    { archives: [ARCHIVE], pinned: {}, shards: 2, relays: ['ws://127.0.0.1:9001'], next: withNext ? NEXTCFG : null });
  await page.goto(HUB);
  await page.evaluate(() => { try { localStorage.setItem('hgv:tour', '2'); } catch (e) {} });
  return page;
}
const status = p => p.evaluate(() => HGGrapevine.status().status).catch(() => '');
async function createAccount(page, name) {
  await page.waitForSelector('#gate .gl .seg', { timeout: 20000 });
  await page.click('#gate .gl .seg button:nth-child(2)');
  await page.fill('#gate #gl-name', name);
  await page.click('#gate #gl-go');
  await page.waitForSelector('#gate #gl-newkey', { timeout: 5000 });
  const key = await page.$eval('#gate #gl-newkey', e => e.textContent);
  await page.check('#gate #gl-saved');
  await page.click('#gate #gl-fin');
  return key;
}
async function signInWith(page, key) {
  await page.waitForSelector('#gate .gl .seg', { timeout: 20000 });
  await page.click('#gate .gl .seg button:nth-child(1)');
  await page.fill('#gate #gl-key', key);
  await page.click('#gate #gl-go');
}
const server = p => p.evaluate(() => HGGrapevine.move.server());
const openAcct = async p => { await p.click('#tour .skip', { timeout: 2000 }).catch(() => {}); await p.evaluate(() => document.getElementById('tab-acct').click()); };

try {
  // ---- the old server: an owner, and the player who will move ----
  const ctxO = await browser.newContext(), ctxA = await browser.newContext(), ctxB = await browser.newContext();
  const O = await device(ctxO, false);
  await createAccount(O, 'MoveBoss');
  check('the owner is online on the old server', !!await until(async () => await status(O) === 'online', 30000));
  // made before the new server existed (new sign-ups go straight to the new one), then the launcher learns of it
  const A0 = await device(ctxA, false);
  const key = await createAccount(A0, 'Mover');
  await until(async () => await status(A0) === 'online', 30000); await A0.close();
  const A = await device(ctxA);
  check('the player is online on the old server', !!await until(async () => await status(A) === 'online', 30000));
  check('...and the launcher knows the new server exists', await server(A) === 'old');
  await A.evaluate(() => { localStorage.setItem('td2_save', JSON.stringify({ wave: 31, gold: 777 })); });
  await A.evaluate(() => HGGrapevine.sync.run());
  check('a save reached the old server', !!await until(() => A.evaluate(() => HGGrapevine.sync.status().state === 'ok'), 20000));
  const g0 = await until(() => A.evaluate(() => { const e = HGGrapevine.eco.state(); return e ? String(e.goons) : null; }), 15000);
  await O.evaluate(() => HGGrapevine.eco.admin('goons', 'Mover', null, 25));
  let goons = +g0 + 25;
  check('the owner gave the player 25 tacos', !!await until(() => A.evaluate(g => (HGGrapevine.eco.state() || {}).goons === g, goons), 15000));
  await A.evaluate(() => HGGrapevine.addFriend('MoveBoss')); await sleep(800);
  await O.evaluate(() => HGGrapevine.acceptFriend('Mover'));
  check('they are friends', !!await until(() => A.evaluate(() => HGGrapevine.friends().friends.some(f => f.name === 'MoveBoss')), 15000));

  // the second device of the same account, still on the old server
  const B = await device(ctxB);
  await signInWith(B, key);
  check('a second device signs in on the old server', !!await until(async () => await status(B) === 'online', 30000) && await server(B) === 'old');

  // ---- a move that cannot reach the old server changes nothing ----
  await stopNew(); await startNew({ GV_OLD_RELAYS: 'ws://127.0.0.1:9' });
  await openAcct(A);
  check('the Account tab offers the move', !!await A.waitForSelector('#gl-move', { timeout: 15000 }).catch(() => null));
  await A.click('#gl-move');
  check('the moving screen opens', !!await A.waitForSelector('#mv-screen', { timeout: 5000 }).catch(() => null));
  const fail = await until(() => A.$('#mv-retry'), 90000, 500);
  check('a failed move says so and offers to try again', !!fail);
  check('...and the player is still on the old server', await server(A) === 'old' && await status(A) === 'online');
  await A.click('#mv-close').catch(() => {});

  // ---- the real move ----
  goons = await A.evaluate(() => HGGrapevine.eco.state().goons);   // what it is now (a daily bonus may have come in)
  await stopNew(); await startNew();
  await openAcct(A);
  await A.waitForSelector('#gl-move', { timeout: 15000 });
  await A.click('#gl-move');
  await A.waitForSelector('#mv-screen', { timeout: 5000 });
  const seen = []; let watching = true;
  (async () => { while (watching) { seen.push(await A.evaluate(() => HGGrapevine.status().status + '/' + HGGrapevine.move.server()).catch(() => '?')); await sleep(400); } })();
  if (process.env.MOVE_SHOT) { await sleep(2500); await A.screenshot({ path: process.env.MOVE_SHOT }); }
  const done = await until(() => A.$('#mv-done'), 120000, 500);
  watching = false;
  check('the player stays signed in while moving', seen.every(x => /^(online|connecting)\//.test(x)), [...new Set(seen)].join(' '));
  check('the moving screen finishes', !!done, done ? '' : await A.$eval('#mv-screen', e => e.textContent.slice(0, 200)).catch(() => ''));
  const shot = await A.$eval('#mv-screen', e => e.textContent).catch(() => '');
  check('...with a summary of what moved', shot.includes(String(goons)) && /save/i.test(shot), shot.slice(-200));
  await A.click('#mv-done').catch(() => {});
  check('the player is on the new server', !!await until(async () => await server(A) === 'new' && await status(A) === 'online', 30000));
  await openAcct(A); await sleep(500);
  check('the button is gone', !await A.$('#gl-move'));
  check('tacos arrived', !!await until(() => A.evaluate(g => (HGGrapevine.eco.state() || {}).goons === g, goons), 15000));
  const rows = await until(async () => { const r = await fetch('http://127.0.0.1:8788/health'); return r.ok; });
  check('the new server holds the save', execSync(`psql "${PG}/grapevine_move" -tA -c "SELECT v FROM grapevine.user_saves WHERE k = 'td2_save'"`).toString().includes('"wave":31') && !!rows);

  await A.reload(); await A.evaluate(() => { try { localStorage.setItem('hgv:tour', '2'); } catch (e) {} });
  check('after a reload it stays on the new server', !!await until(async () => await server(A) === 'new' && await status(A) === 'online', 30000));

  // the Grapevine tab follows
  await A.evaluate(() => { const t = document.getElementById('tab-chat'); if (t) t.click(); });
  tabArchives = await until(() => A.evaluate(() => {
    const m = /CONFIG\.archiveIds = (\[[^\]]*\])/.exec(document.getElementById('gvapp').srcdoc || ''); return m ? JSON.parse(m[1]) : null; }), 20000);
  check('the Grapevine tab talks to the new server', Array.isArray(tabArchives) && tabArchives[0] === NEXT, JSON.stringify(tabArchives));

  // ---- the second device moves by itself at its next sync ----
  await B.evaluate(() => HGGrapevine.sync.run());
  check('the second device moved by itself', !!await until(async () => await server(B) === 'new' && await status(B) === 'online', 45000));

  // ---- a sign-in on a fresh device finds the account on the new server ----
  const ctxC = await browser.newContext(); const C = await device(ctxC);
  await signInWith(C, key);
  check('a fresh device with the key ends up on the new server', !!await until(async () => await server(C) === 'new' && await status(C) === 'online', 45000));
  // ---- a brand-new player starts on the new server ----
  const ctxN = await browser.newContext(); const N = await device(ctxN);
  await createAccount(N, 'FreshFace');
  check('a new player is made on the new server, and stays there', !!await until(async () => await server(N) === 'new' && await status(N) === 'online', 45000));
  check('...the account is in the new server\'s database, not the old one\'s',
    execSync(`psql "${PG}/grapevine_move" -tA -c "SELECT count(*) FROM grapevine.accounts WHERE name = 'FreshFace'"`).toString().trim() === '1' &&
    execSync(`psql "${PG}/grapevine_test" -tA -c "SELECT count(*) FROM grapevine.accounts WHERE name = 'FreshFace'"`).toString().trim() === '0');
} catch (e) { console.log('ERROR', e && e.stack || e); failures++; }
await browser.close(); await stopNew();
console.log(failures ? `${failures} FAILED` : 'all passed');
process.exit(failures ? 1 : 0);
