'use strict';
// A client of the OLD Grapevine server, run inside this server: the same GVLink code the launcher uses. Signs in as a
// player without ever holding their recovery key: the old server's challenge is passed to the player's own browser,
// which signs it (only after checking it really is a sign-in to the old server) and hands the signature back.
const keys = require('./keys');
const { load } = require('./browserlibs');

class OldLink {
  // opts: { archive, pub (pinned old server key, '' = take what it shows), relays, shards }
  constructor(opts) { this.o = opts; this.c = null; this.frames = []; this.waiters = []; this.welcome = null; this.closed = false; }

  // signer(text) -> Promise<sigHex>; who = { userId, pub }; hello extras (lite etc.)
  async signIn(who, signer, extra) {
    const { GVLink } = load();
    const o = this.o;
    const c = this.c = GVLink.connect(o.archive, { shards: o.shards || 2, relays: o.relays || undefined, pinned: o.pub || '', direct: false,
      verify: async (p, m, s) => keys.verify(p, m, s) });
    c.on('data', (f) => this._in(f));
    c.on('close', (w) => { this.closed = true; this.closeWhy = w; for (const x of this.waiters.splice(0)) { clearTimeout(x.t); x.rej(new Error('The old server hung up (' + w + ').')); } });
    await new Promise((res, rej) => { c.on('open', res); c.on('close', (w) => rej(new Error('Could not reach the old server (' + w + ').'))); setTimeout(() => rej(new Error('The old server did not answer.')), 45000); });
    const ch = await this.next('challenge', 15000);
    if (!keys.verify(ch.serverPub, 'gv-challenge|' + ch.nonce + '|' + c.pid, ch.sig) || (o.pub && ch.serverPub !== o.pub)) throw new Error('The old server could not prove who it is.');
    const cnonce = keys.randHex(16);
    const text = 'gv-login|' + o.archive + '|' + ch.nonce + '|' + c.pid + '|' + cnonce;
    const sig = await signer(text);
    this.send(Object.assign({ type: 'hello', v: 12, userId: who.userId, pub: who.pub, sig, cnonce, signup: false, client: 'v12', rl: 1, dev: 'taco-move-' + keys.randHex(6) }, extra || {}));
    const w = await this.next(['welcome', 'error'], 20000);
    if (w.type === 'error') { const e = new Error(w.text || w.code); e.code = w.code; throw e; }
    if (!keys.verify(w.serverPub, 'gv-welcome|' + cnonce + '|' + c.pid + '|' + w.userId, w.sig) || w.serverPub !== ch.serverPub) throw new Error('The old server could not prove who it is.');
    this.welcome = w;
    this._ping = setInterval(() => { try { this.send({ type: 'ping' }); } catch (e) {} }, 8000);
    return w;
  }
  _in(f) {
    if (!f || typeof f !== 'object') return;
    const i = this.waiters.findIndex((x) => x.types.includes(f.type) && (!x.pred || x.pred(f)));
    if (i >= 0) { const x = this.waiters.splice(i, 1)[0]; clearTimeout(x.t); x.res(f); return; }
    if (f.type !== 'pong') { this.frames.push(f); if (this.frames.length > 500) this.frames.shift(); }
  }
  next(types, ms, pred) {
    types = [].concat(types);
    const i = this.frames.findIndex((f) => types.includes(f.type) && (!pred || pred(f)));
    if (i >= 0) return Promise.resolve(this.frames.splice(i, 1)[0]);
    if (this.closed) return Promise.reject(new Error('The old server hung up.'));
    return new Promise((res, rej) => {
      const x = { types, pred, res, rej, t: setTimeout(() => { this.waiters.splice(this.waiters.indexOf(x), 1); rej(new Error('The old server did not answer (' + types.join('/') + ').')); }, ms || 20000) };
      this.waiters.push(x);
    });
  }
  send(f) { this.c.send(f); }
  // one request, one reply (paced: the old server limits how fast a client may ask)
  async ask(f, type, pred, ms) {
    const now = Date.now(), gap = (this.gap || 380) - (now - (this.lastAsk || 0));
    if (gap > 0) await new Promise((r) => setTimeout(r, gap));
    this.lastAsk = Date.now();
    this.send(f);
    const r = await this.next([type, 'error'], ms || 20000, (x) => x.type === 'error' || !pred || pred(x));
    if (r.type === 'error') { if (r.code === 'rate') { await new Promise((z) => setTimeout(z, 2500)); return this.ask(f, type, pred, ms); } const e = new Error(r.text || r.code); e.code = r.code; throw e; }
    return r;
  }
  close() { clearInterval(this._ping); try { this.c && this.c.close(); } catch (e) {} }
}
module.exports = { OldLink };
