'use strict';
// Test helpers: a broker, a server, and clients that sign in exactly like gv/core.js does.
const crypto = require('crypto');
const { startBroker } = require('./broker');
const keys = require('../lib/keys');
const { load } = require('../lib/browserlibs');

const UNIT_DB = process.env.TEST_DB_URL || 'postgres://postgres:x@127.0.0.1:55432/grapevine_unit';
let port = 19400 + Math.floor(Math.random() * 400);
async function stack(extraEnv) {
  const broker = await startBroker(port++);
  const dport = port++;
  const env = Object.assign({ GV_SEED: keys.randHex(32), GV_ARCHIVE_ID: 'gv-t-' + keys.randHex(4), GV_RELAYS: broker.url, GV_SHARDS: '1',
    GV_DIRECT_PORT: String(dport), GV_DIRECT_URL: `ws://127.0.0.1:${dport}/gv`, POW_BITS: '4',
    DATABASE_URL: UNIT_DB }, extraEnv || {});
  if (!(extraEnv && extraEnv.KEEP_DB)) { const { Client } = require('pg'); const c = new Client({ connectionString: env.DATABASE_URL }); await c.connect(); await c.query('DROP SCHEMA IF EXISTS grapevine CASCADE'); await c.end(); }
  const app = await require('../index').main(env);
  return { broker, app, env, close: async () => { await app.link.stop(); await app.db.close(); await broker.close(); } };
}

function newKey() { return crypto.randomBytes(32).toString('base64url'); }

// opts: { key, signup, name, direct }
async function client(st, opts) {
  const { GVLink } = load();
  const id = keys.fromRecoveryKey(opts.key);
  const c = GVLink.connect(st.env.GV_ARCHIVE_ID, { shards: 1, relays: [st.broker.url], pinned: st.app.link.kp.pubHex,
    direct: opts.direct === true ? undefined : false, verify: async (p, m, s) => keys.verify(p, m, s) });
  const frames = [], waiters = [];
  const me = { c, frames, uid: id.userId, pub: id.pub, kp: id.kp,
    send: (f) => c.send(f),
    next(type, ms, pred) {
      const i = frames.findIndex((f) => f.type === type && (!pred || pred(f)));
      if (i >= 0) return Promise.resolve(frames.splice(i, 1)[0]);
      return new Promise((res, rej) => {
        const w = { type, pred, res, t: setTimeout(() => { waiters.splice(waiters.indexOf(w), 1); rej(new Error('no ' + type + ' frame; got ' + frames.map((f) => f.type + (f.code ? ':' + f.code : '')).join(','))); }, ms || 8000) };
        waiters.push(w);
      });
    },
    async rpc(f, type, ms, pred) { frames.length = 0; c.send(f); return me.next(type, ms, pred); },
    close: () => c.close()
  };
  c.on('data', (f) => {
    const w = waiters.find((x) => x.type === f.type && (!x.pred || x.pred(f)));
    if (w) { clearTimeout(w.t); waiters.splice(waiters.indexOf(w), 1); w.res(f); } else if (!(f.type === 'challenge' && opts.manual)) frames.push(f);
    if (f.type === 'challenge' && opts.manual) { me.challenge = f; if (me.onChallenge) me.onChallenge(f); return; }
    if (f.type === 'challenge' && opts.manual) { me.challenge = f; return; }
    if (f.type === 'challenge') {
      const cn = keys.randHex(16);
      me.cnonce = cn;
      const hello = { type: 'hello', v: 12, userId: id.userId, pub: id.pub, cnonce: cn, signup: !!opts.signup, client: 'v12', rl: 1, lite: opts.full ? undefined : 1, dev: 'test',
        sig: keys.sign(id.kp, 'gv-login|' + st.env.GV_ARCHIVE_ID + '|' + f.nonce + '|' + c.pid + '|' + cn) };
      if (opts.signup) {
        hello.displayName = opts.name;
        for (let n = 0; ; n++) if (keys.powBits(f.nonce + ':' + id.pub + ':', n.toString(36)) >= f.pow) { hello.pow = n.toString(36); break; }
      }
      c.send(hello);
    }
  });
  await new Promise((res, rej) => { c.on('open', res); c.on('close', (w) => rej(new Error('closed ' + w))); setTimeout(() => rej(new Error('link timeout')), 20000); });
  return me;
}
async function signin(st, opts) {
  const me = await client(st, opts);
  const w = await Promise.race([me.next('welcome', 15000), me.next('error', 15000)]);
  me.welcome = w;
  return me;
}
const T0 = Date.now();
function check(cond, what, extra) { if (!cond) throw new Error('FAILED: ' + what + (extra ? ' — ' + extra : '')); console.log('  ok', what, process.env.TEST_TIME ? '(' + Math.round((Date.now() - T0) / 1000) + 's)' : ''); }
module.exports = { stack, client, signin, newKey, check };
