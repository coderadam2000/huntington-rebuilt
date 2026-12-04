'use strict';
const { startBroker } = require('./broker');
const { Link } = require('../lib/link');
const keys = require('../lib/keys');
const { load } = require('../lib/browserlibs');
(async () => {
  const broker = await startBroker(19301);
  const seed = keys.randHex(32);
  const link = new Link({ archiveId: 'gv-test-' + keys.randHex(4), seed, shards: 1, relays: [broker.url], directPort: 19302, directUrl: 'ws://127.0.0.1:19302/gv' });
  link.on('log', (t) => process.env.V && console.log('[link]', t));
  link.on('session', (s) => s.on('frame', (f) => s.send({ echo: f, via: s.via })));
  await link.start();
  const { GVLink } = load();
  const t0 = Date.now();
  const c = GVLink.connect(link.archiveId, { shards: 1, relays: [broker.url], pinned: link.kp.pubHex, verify: async (p, m, s) => keys.verify(p, m, s) });
  const got = await new Promise((res, rej) => {
    c.on('open', () => c.send({ hi: 1 }));
    c.on('data', res); c.on('close', (w) => rej(new Error('closed: ' + w)));
    setTimeout(() => rej(new Error('timeout')), 20000);
  });
  console.log('relay echo', JSON.stringify(got), Date.now() - t0, 'ms');
  // direct door
  const ws = new (require('ws'))('ws://127.0.0.1:19302/gv');
  await new Promise((r) => ws.on('open', r));
  ws.send(JSON.stringify({ k: 'ke', v: 1, pub: 'AAAA' }));
  ws.close();
  c.close(); await link.stop(); await broker.close();
  console.log('PASS'); process.exit(0);
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
