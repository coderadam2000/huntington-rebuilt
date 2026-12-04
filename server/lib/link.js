'use strict';
// The server half of GVLink (gv/vendor/gvlink.js has the client half and the wire format):
//   client -> {k:'ke', v:1, pub}            P-256 public key (raw, base64)
//   server -> {k:'ke', pub, pid, spub, sig, direct?}   sig = ed25519('gv-link|<cpub>|<spub b64>|<pid>')
//   both   -> {k:'d', n, c}                 AES-256-GCM, key = HKDF(ECDH, info 'gv-link|cpub|spub|pid'),
//                                           iv = [dir,0,0,0, n as u64 BE] (client->server dir 0, server->client dir 1)
//   server -> {k:'nk'}                      "I do not know your key": the client starts over
// Reached two ways: rooms on the public MQTT relays (HGNet, one room per shard, 64 guests each), and the direct
// door (a WebSocket the server announces inside the signed key exchange; https sites need it behind wss://).
const crypto = require('crypto');
const http = require('http');
const { EventEmitter } = require('events');
const { WebSocketServer } = require('ws');
const keys = require('./keys');
const { load } = require('./browserlibs');

const b64 = (b) => Buffer.from(b).toString('base64');
function nonce(dir, n) { const b = Buffer.alloc(12); b[0] = dir; b.writeBigUInt64BE(BigInt(n), 4); return b; }

// One secured conversation with one client, whichever way it came in.
class Session extends EventEmitter {
  constructor(link, via, sendRaw, closeRaw) {
    super();
    this.link = link; this.via = via; this._sendRaw = sendRaw; this._closeRaw = closeRaw;
    this.pid = ''; this.key = null; this.tx = 0; this.rx = 0; this.open = false; this.closed = false;
    this.at = Date.now();
  }
  _onRaw(m) {
    if (!m || typeof m !== 'object' || this.closed) return;
    if (m.k === 'ke') return this._keyExchange(m);
    if (m.k === 'd') {
      if (!this.key) { this._sendRaw({ k: 'nk' }); return; }
      if (!Number.isSafeInteger(m.n) || m.n <= this.rx || typeof m.c !== 'string' || m.c.length > this.link.maxFrame) return;
      let obj;
      try {
        const buf = Buffer.from(m.c, 'base64');
        const d = crypto.createDecipheriv('aes-256-gcm', this.key, nonce(0, m.n));
        d.setAuthTag(buf.subarray(buf.length - 16));
        obj = JSON.parse(Buffer.concat([d.update(buf.subarray(0, buf.length - 16)), d.final()]).toString('utf8'));
      } catch (e) { return; }      // forged or damaged: ignored
      this.rx = m.n;
      this.emit('frame', obj);
    }
  }
  _keyExchange(m) {
    if (this.key) return;             // one key per conversation
    let cpub;
    try { cpub = Buffer.from(String(m.pub || ''), 'base64'); if (cpub.length !== 65) return; } catch (e) { return; }
    const ecdh = crypto.createECDH('prime256v1');
    ecdh.generateKeys();
    let secret;
    try { secret = ecdh.computeSecret(cpub); } catch (e) { return; }
    const cpubB64 = String(m.pub), spubB64 = b64(ecdh.getPublicKey());
    this.pid = 'rl-' + keys.randHex(6);
    const info = `gv-link|${cpubB64}|${spubB64}|${this.pid}`;
    this.key = Buffer.from(crypto.hkdfSync('sha256', secret, Buffer.alloc(0), Buffer.from(info, 'utf8'), 32));
    const reply = { k: 'ke', pub: spubB64, pid: this.pid, spub: this.link.kp.pubHex, sig: keys.sign(this.link.kp, info) };
    if (this.via === 'relay' && this.link.directUrl) reply.direct = this.link.directUrl;
    this._sendRaw(reply);
    this.open = true;
    this.emit('open');
  }
  send(obj) {
    if (!this.open || this.closed) return false;
    const n = ++this.tx;
    const c = crypto.createCipheriv('aes-256-gcm', this.key, nonce(1, n));
    const ct = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final(), c.getAuthTag()]);
    this._sendRaw({ k: 'd', n, c: ct.toString('base64') });
    return true;
  }
  close(why) {
    if (this.closed) return;
    this.closed = true; this.open = false;
    try { this._closeRaw(); } catch (e) {}
    this.emit('close', why || 'closed');
  }
  _gone(why) { if (this.closed) return; this.closed = true; this.open = false; this.emit('close', why || 'gone'); }
}

class Link extends EventEmitter {
  // opts: { archiveId, seed (hex), shards, relays, directPort, directHost, directUrl, maxFrame }
  constructor(opts) {
    super();
    this.archiveId = opts.archiveId;
    this.kp = keys.fromSeed(opts.seed);
    this.shards = Math.max(1, Math.min(Number(opts.shards) || 2, 8));
    this.relays = opts.relays;
    this.directPort = opts.directPort || 0;
    this.directHost = opts.directHost || '127.0.0.1';
    this.directUrl = opts.directUrl || '';
    this.maxFrame = opts.maxFrame || 2_000_000;
    this.nets = []; this.http = null; this.wss = null;
    this.counts = { relay: 0, direct: 0 };
  }
  async start() {
    if (this.relays !== false) {
      const { HGNet, GVLink } = load();
      for (let i = 0; i < this.shards; i++) {
        const { game, code } = await GVLink.address(this.archiveId, i);
        this._hostShard(HGNet, game, code, i);
      }
    }
    if (this.directPort) await this._startDirect();
    return this;
  }
  _hostShard(HGNet, game, code, i) {
    const net = HGNet.create({ game, forceRelay: true, peer: false, resume: false, relays: this.relays || undefined });
    const guests = new Map();
    net.on('join', (pub) => {
      const s = new Session(this, 'relay', (m) => net.send(pub.id, m), () => net.kick(pub.id, 'closed'));
      s.shard = i;
      guests.set(pub.id, s); this.counts.relay++;
      s.on('close', () => { if (guests.get(pub.id) === s) { guests.delete(pub.id); this.counts.relay--; } });
      this.emit('session', s);
    });
    net.on('message', (pub, m) => { const s = pub && guests.get(pub.id); if (s) s._onRaw(m); });
    net.on('leave', (pub) => { const s = pub && guests.get(pub.id); if (s) s._gone('left'); });
    net.on('status', (t) => this.emit('log', `shard ${i}: ${t}`));
    net.host({ code, name: 'gv', maxPlayers: 64 }).then(
      (c) => { if (String(c) !== code && String(net.code) !== code) this.emit('log', `shard ${i}: WARNING room code ${code} was taken, got ${c}`); this.emit('log', `shard ${i} hosting ${game}/${code}`); },
      (e) => this.emit('log', `shard ${i} could not host: ${e && e.message}`));
    this.nets.push(net);
  }
  async _startDirect() {
    this.http = http.createServer((req, res) => this.emit('http', req, res));
    this.wss = new WebSocketServer({ server: this.http, path: '/gv', maxPayload: this.maxFrame + 1024 });
    this.wss.on('connection', (ws, req) => {
      const s = new Session(this, 'direct', (m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); }, () => ws.close());
      s.ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
      this.counts.direct++;
      ws.on('message', (data) => { let m; try { m = JSON.parse(String(data)); } catch (e) { return; } s._onRaw(m); });
      ws.on('close', () => { this.counts.direct--; s._gone('closed'); });
      ws.on('error', () => {});
      this.emit('session', s);
    });
    await new Promise((r) => this.http.listen(this.directPort, this.directHost, r));
    this.emit('log', `direct door on ${this.directHost}:${this.directPort}/gv`);
  }
  async stop() {
    for (const n of this.nets) { try { n.close(); } catch (e) {} }
    this.nets = [];
    if (this.wss) { for (const c of this.wss.clients) try { c.terminate(); } catch (e) {} this.wss.close(); }
    if (this.http) await new Promise((r) => this.http.close(() => r()));
  }
}

module.exports = { Link, Session };
