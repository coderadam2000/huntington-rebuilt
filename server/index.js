'use strict';
// Taco Games' own Grapevine server. Settings come from the environment (server/deploy/vultr-startup.sh writes them):
//   DATABASE_URL, GV_ARCHIVE_ID, GV_SEED or GV_SEED_FILE (32-byte ed25519 seed, hex), GV_SHARDS (relay rooms, 64 each),
//   GV_RELAYS (comma list, default: HGNet's public brokers), GV_DIRECT_PORT / GV_DIRECT_HOST / GV_DIRECT_URL,
//   POW_BITS (sign-up puzzle), GV_OLD_ARCHIVE / GV_OLD_PUB (the server players move from), GV_ADMINS (user ids)
const fs = require('fs');
const path = require('path');
const { Link } = require('./lib/link');
const { Server } = require('./lib/server');
const dbm = require('./lib/db');

function config(env) {
  const seed = env.GV_SEED || (env.GV_SEED_FILE ? fs.readFileSync(env.GV_SEED_FILE, 'utf8').trim() : '');
  if (!/^[0-9a-f]{64}$/.test(seed)) throw new Error('GV_SEED / GV_SEED_FILE must hold 64 hex characters');
  return {
    archiveId: env.GV_ARCHIVE_ID || 'grapevine-t-local',
    seed,
    dbUrl: env.DATABASE_URL || env.RIG_DB_URL || 'postgres://postgres:x@127.0.0.1:55432/grapevine_test',
    shards: Number(env.GV_SHARDS || 4),
    relays: env.GV_RELAYS === 'off' ? false : (env.GV_RELAYS ? env.GV_RELAYS.split(',').map((s) => s.trim()).filter(Boolean) : undefined),
    directPort: Number(env.GV_DIRECT_PORT || 0),
    directHost: env.GV_DIRECT_HOST || '127.0.0.1',
    directUrl: env.GV_DIRECT_URL || '',
    powBits: Number(env.POW_BITS === undefined ? 16 : env.POW_BITS),
    maxSessions: Number(env.GV_MAX_SESSIONS || 4),
    signupsPerIpDay: Number(env.GV_SIGNUPS_PER_IP || 300),
    // who owns this server: launcher names, checked only when the account MOVES (the old server vouches for the name)
    owners: String(env.GV_OWNER || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
    admins: String(env.GV_ADMINS || '').split(',').map((s) => s.trim()).filter((s) => /^[0-9a-f]{64}$/.test(s)),
    old: env.GV_OLD_ARCHIVE ? { archive: env.GV_OLD_ARCHIVE, pub: env.GV_OLD_PUB || '', relays: env.GV_OLD_RELAYS ? env.GV_OLD_RELAYS.split(',') : undefined } : null,
    feats: [],
    rates: {
      normal: { perSec: 4, burst: 40 },
      soft: { perSec: 2, burst: 30 },
      chat: { perSec: 1, burst: 8 },
      heavy: { perSec: 0.2, burst: 4 }
    }
  };
}

async function main(env) {
  const cfg = config(env || process.env);
  const db = dbm.open(cfg.dbUrl);
  await db.migrate();
  const link = new Link(cfg);
  link.on('log', (t) => console.log('[link]', t));
  const srv = new Server({ link, db, cfg });
  await srv.load();
  for (const f of fs.readdirSync(path.join(__dirname, 'handlers')).filter((x) => x.endsWith('.js')).sort()) require('./handlers/' + f)(srv);
  link.on('http', (req, res) => {
    const u = (req.url || '/').split('?')[0];
    const json = (code, o) => { res.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };
    if (u === '/health' || u === '/gv/health') return json(200, { ok: true, up: Math.round((Date.now() - srv.started) / 1000), online: srv.online.size, links: link.counts });
    if (u === '/info') return json(200, { archive: cfg.archiveId, pub: link.kp.pubHex, direct: cfg.directUrl || null, shards: cfg.shards, server: 'taco' });
    res.writeHead(404); res.end('not here');
  });
  await link.start();
  for (const f of srv.hooks.start) await f();
  console.log(`[grapevine] ${cfg.archiveId} up, key ${link.kp.pubHex}`);
  const stop = async () => { console.log('[grapevine] stopping'); await link.stop(); await db.close(); process.exit(0); };
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
  return { srv, link, db, cfg, stop };
}

module.exports = { main, config };
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
