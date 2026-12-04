'use strict';
// Sign-in (challenge / hello / welcome, as gv/core.js answerChallenge() and the Grapevine tab expect), then every frame
// goes to the handler registered for its type. Handlers live in ../handlers/*.js and register with srv.on(type, fn).
const keys = require('./keys');

const NAME_RE = /^[A-Za-z0-9_][A-Za-z0-9_ .-]{1,22}[A-Za-z0-9_.]$|^[A-Za-z0-9_]{2,3}$/;

class Server {
  constructor({ link, db, cfg, log }) {
    this.link = link; this.db = db; this.cfg = cfg; this.log = log || ((...a) => console.log(...a));
    this.handlers = Object.create(null);
    this.online = new Map();          // userId -> Set(ctx)
    this.hooks = { welcome: [], gone: [], signup: [], start: [] };
    this.cache = new Map();           // small in-memory cache shared by handlers (never read lists per message)
    this.started = Date.now();
    link.on('session', (s) => this._session(s));
  }
  on(type, fn, opts) { this.handlers[type] = { fn, rate: (opts && opts.rate) || 'normal', anon: !!(opts && opts.anon) }; }
  hook(ev, fn) { this.hooks[ev].push(fn); }

  // ---- presence / delivery ----
  isOnline(uid) { const s = this.online.get(uid); return !!(s && s.size); }
  toUser(uid, frame, except) {
    const set = this.online.get(uid); if (!set) return 0;
    let n = 0; for (const c of set) if (c !== except && c.send(frame)) n++;
    return n;
  }
  toAll(frame, filter) { for (const set of this.online.values()) for (const c of set) if (!filter || filter(c)) c.send(frame); }
  sessionsOf(uid) { return Array.from(this.online.get(uid) || []); }

  // ---- one connection ----
  _session(s) {
    const ctx = { s, srv: this, db: this.db, uid: '', acct: null, nonce: keys.randHex(16), ready: false, lite: false,
      buckets: Object.create(null), dev: '', at: Date.now(), via: s.via, ip: s.ip || '' };
    ctx.send = (f) => s.send(f);
    ctx.err = (code, text, extra) => s.send(Object.assign({ type: 'error', code, text: text || code }, extra || {}));
    s.on('open', () => {
      s.send({ type: 'challenge', nonce: ctx.nonce, serverPub: this.link.kp.pubHex,
        sig: keys.sign(this.link.kp, 'gv-challenge|' + ctx.nonce + '|' + s.pid), pow: this.cfg.powBits });
    });
    // a link that never signs in is dropped
    ctx.authTimer = setTimeout(() => { if (!ctx.ready) s.close('no-hello'); }, 60000);
    s.on('frame', (m) => this._frame(ctx, m).catch((e) => { this.log('[frame]', m && m.type, e && e.stack || e); try { ctx.err('server', 'Something went wrong on the server.'); } catch (x) {} }));
    s.on('close', () => {
      clearTimeout(ctx.authTimer);
      if (ctx.uid) {
        const set = this.online.get(ctx.uid);
        if (set) { set.delete(ctx); if (!set.size) this.online.delete(ctx.uid); }
        for (const f of this.hooks.gone) try { f(ctx); } catch (e) { this.log('[gone]', e); }
      }
    });
  }

  _rate(ctx, cls) {
    const R = this.cfg.rates[cls] || this.cfg.rates.normal;
    const now = Date.now();
    let b = ctx.buckets[cls];
    if (!b) b = ctx.buckets[cls] = { t: R.burst, at: now };
    b.t = Math.min(R.burst, b.t + (now - b.at) / 1000 * R.perSec); b.at = now;
    if (b.t < 1) return false;
    b.t -= 1; return true;
  }

  async _frame(ctx, m) {
    if (!m || typeof m !== 'object' || typeof m.type !== 'string') return;
    if (m.type === 'hello') return this._hello(ctx, m);
    if (m.type === 'ping') { ctx.send({ type: 'pong', t: m.t }); return; }
    if (m.type === 'pong') return;
    const h = this.handlers[m.type];
    if (!h) { this.log('[unknown]', m.type); return; }
    if (!ctx.ready && !h.anon) return ctx.err('not-signed-in', 'Sign in first.');
    if (!this._rate(ctx, h.rate)) {
      if (h.rate === 'soft') return;        // launcher traffic: refused quietly, never punished
      return ctx.err('rate', 'Slow down a little.', { op: m.type });
    }
    await h.fn(ctx, m);
  }

  async _hello(ctx, m) {
    if (ctx.ready || ctx.helloBusy) return;
    ctx.helloBusy = true;
    try {
      const s = ctx.s;
      const uid = String(m.userId || ''), pub = String(m.pub || ''), cn = String(m.cnonce || '');
      if (!/^[0-9a-f]{64}$/.test(uid) || !/^[0-9a-f]{64}$/.test(pub) || !/^[0-9a-f]{8,64}$/.test(cn)) return ctx.err('bad-sig', 'That sign-in was not valid.');
      if (!keys.verify(pub, 'gv-login|' + this.link.archiveId + '|' + ctx.nonce + '|' + s.pid + '|' + cn, String(m.sig || ''))) return ctx.err('bad-sig', 'That sign-in was not valid.');
      let acct = await this.db.one('SELECT * FROM grapevine.accounts WHERE user_id = $1', [uid]);
      if (m.signup && !acct) {
        if (this.cfg.powBits > 0 && keys.powBits(ctx.nonce + ':' + pub + ':', String(m.pow || '')) < this.cfg.powBits) return ctx.err('pow', 'Your computer did not finish the sign-up puzzle. Try again.');
        const name = String(m.displayName || '').trim();
        if (!NAME_RE.test(name)) return ctx.err('bad-name', 'Names are 2 to 24 letters, numbers, spaces, dots, dashes or underscores.');
        const limit = await this._signupAllowed(ctx);
        if (!limit) return ctx.err('reg-limit', 'Too many new accounts from here today. Try again tomorrow.');
        try {
          acct = await this.db.one(`INSERT INTO grapevine.accounts (user_id, pub, name, created_at, last_seen, dev)
            VALUES ($1, $2, $3, now(), now(), $4) RETURNING *`, [uid, pub, name, String(m.dev || '').slice(0, 64)]);
        } catch (e) {
          if (e.code === '23505') return ctx.err('name-taken', 'That name is taken.');
          throw e;
        }
        for (const f of this.hooks.signup) await f(acct);
      } else if (!acct) {
        return ctx.err('no-account', 'There is no account for that recovery key on this server.');
      }
      if (acct.pub !== pub) return ctx.err('bad-key', 'That recovery key does not match this account.');
      if (acct.banned_until && new Date(acct.banned_until) > new Date()) return ctx.err('banned', acct.ban_text || 'You are banned.');
      const mine = this.sessionsOf(uid);
      if (mine.length >= this.cfg.maxSessions) {
        // the oldest one makes way (a Chromebook left open somewhere)
        const old = mine.sort((a, b) => a.at - b.at)[0];
        old.err('sessions', 'Signed in somewhere else.'); setTimeout(() => old.s.close('sessions'), 200);
      }
      ctx.uid = uid; ctx.acct = acct; ctx.ready = true; ctx.lite = !!m.lite; ctx.dev = String(m.dev || '').slice(0, 64);
      ctx.client = String(m.client || '').slice(0, 16); clearTimeout(ctx.authTimer);
      if (!this.online.has(uid)) this.online.set(uid, new Set());
      this.online.get(uid).add(ctx);
      this.db.q('UPDATE grapevine.accounts SET last_seen = now() WHERE user_id = $1', [uid]).catch(() => {});
      ctx.send({ type: 'welcome', userId: uid, displayName: acct.name, serverPub: this.link.kp.pubHex,
        sig: keys.sign(this.link.kp, 'gv-welcome|' + cn + '|' + s.pid + '|' + uid), feats: this.cfg.feats,
        server: 'taco', admin: !!(acct.perms && acct.perms.length) || undefined });
      for (const f of this.hooks.welcome) { try { await f(ctx, m); } catch (e) { this.log('[welcome hook]', e && e.stack || e); } }
    } finally { ctx.helloBusy = false; }
  }

  async _signupAllowed(ctx) {
    if (!ctx.ip || !this.cfg.signupsPerIpDay) return true;
    const k = 'su:' + ctx.ip, now = Date.now();
    const e = this.cache.get(k) || { n: 0, at: now };
    if (now - e.at > 86400e3) { e.n = 0; e.at = now; }
    if (e.n >= this.cfg.signupsPerIpDay) return false;
    e.n++; this.cache.set(k, e); return true;
  }
}

module.exports = { Server, NAME_RE };
