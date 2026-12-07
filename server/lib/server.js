'use strict';
// Sign-in (challenge / hello / welcome, as gv/core.js answerChallenge() and the Grapevine tab expect), then every frame
// goes to the handler registered for its type. Handlers live in ../handlers/*.js and register with srv.on(type, fn).
const keys = require('./keys');
const { State } = require('./state');

const NAME_RE = /^[A-Za-z0-9_][A-Za-z0-9_ .-]{0,22}[A-Za-z0-9_.]$/;
const DEV_RE = /^[A-Za-z0-9_-]{6,64}$/;

class Server {
  constructor({ link, db, cfg, log }) {
    this.link = link; this.db = db; this.cfg = cfg; this.log = log || ((...a) => console.log(...a));
    this.st = new State(db, this.log);
    this.handlers = Object.create(null);
    this.online = new Map();          // userId -> Set(ctx)
    this.hooks = { welcome: [], gone: [], signup: [], start: [], welcomeFields: [], ready: [] };
    this.cache = new Map();           // small in-memory cache shared by handlers
    this.started = Date.now();
    link.on('session', (s) => this._session(s));
  }
  async load() { await this.st.load(); }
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
  // permissions: the owner has every one; admins have the ones in their list
  can(uid, perm) {
    const a = this.st.acct(uid); if (!a) return false;
    if (a.owner || this.cfg.admins.includes(uid)) return true;
    return Array.isArray(a.perms) && (a.perms.includes(perm) || a.perms.includes('*'));
  }
  isAdmin(uid) { const a = this.st.acct(uid); return !!(a && (a.owner || this.cfg.admins.includes(uid) || (a.perms && a.perms.length))); }
  deviceBanned(dev) {
    if (!dev) return null;
    const b = this.st.get('devban', dev);
    if (!b) return null;
    if (b.until && b.until < Date.now()) { this.st.del('devban', dev); return null; }
    return b;
  }

  // ---- one connection ----
  _session(s) {
    const ctx = { s, srv: this, db: this.db, uid: '', acct: null, nonce: keys.randHex(16), ready: false, lite: false,
      buckets: Object.create(null), dev: '', at: Date.now(), via: s.via, ip: s.ip || '', subs: new Set() };
    ctx.send = (f) => s.send(f);
    ctx.err = (code, text, extra) => s.send(Object.assign({ type: 'error', code, text: text || code }, extra || {}));
    s.on('open', () => {
      s.send({ type: 'challenge', nonce: ctx.nonce, serverPub: this.link.kp.pubHex,
        sig: keys.sign(this.link.kp, 'gv-challenge|' + ctx.nonce + '|' + s.pid), pow: this.cfg.powBits });
    });
    ctx.authTimer = setTimeout(() => { if (!ctx.ready) s.close('no-hello'); }, 60000);
    s.on('frame', (m) => this._frame(ctx, m).catch((e) => { this.log('[frame]', m && m.type, e && e.stack || e); }));
    s.on('close', () => {
      clearTimeout(ctx.authTimer);
      if (ctx.uid && ctx.ready) {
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
    ctx.lastAt = Date.now(); ctx.nFrames = (ctx.nFrames || 0) + 1;   // for the admins' Info tab
    if (m.type === 'hello') return this._hello(ctx, m);
    if (m.type === 'ping') { ctx.send({ type: 'pong' }); return; }
    if (m.type === 'pong') return;
    const h = this.handlers[m.type];
    if (!h) return;
    if (!ctx.ready && !h.anon) return;
    if (!this._rate(ctx, h.rate)) {
      if (h.rate === 'soft') return;        // launcher traffic: refused quietly, never punished
      return ctx.err('rate', 'Slow down a little.', { op: m.type, msgId: m.msgId });
    }
    try { await h.fn(ctx, m); }
    catch (e) { this.log('[handler]', m.type, e && e.stack || e); }
  }

  async _hello(ctx, m) {
    if (ctx.ready || ctx.helloBusy) return;
    // the launcher's ban check at every load: is this device banned? (no account needed)
    if (m.probe) {
      const b = this.deviceBanned(String(m.dev || ''));
      ctx.send({ type: 'probe', banned: !!b, text: b ? (b.text || 'You are banned.') : '' });
      setTimeout(() => ctx.s.close('probe'), 300);
      return;
    }
    ctx.helloBusy = true;
    try {
      const s = ctx.s, st = this.st;
      const uid = String(m.userId || ''), pub = String(m.pub || ''), cn = String(m.cnonce || '');
      const dev = DEV_RE.test(String(m.dev || '')) ? String(m.dev) : '';
      if (!/^[0-9a-f]{64}$/.test(uid) || !/^[0-9a-f]{64}$/.test(pub) || !/^[0-9a-f]{8,64}$/.test(cn)) return ctx.err('bad-sig', 'That sign-in was not valid.');
      if (!keys.verify(pub, 'gv-login|' + this.link.archiveId + '|' + ctx.nonce + '|' + s.pid + '|' + cn, String(m.sig || ''))) return ctx.err('bad-sig', 'That sign-in was not valid.');
      const db = this.deviceBanned(dev);
      if (db) return ctx.err('banned', db.text || 'You are banned.');
      let acct = st.acct(uid);
      if (m.signup && !acct) {
        if (this.cfg.powBits > 0 && keys.powBits(ctx.nonce + ':' + pub + ':', String(m.pow || '')) < this.cfg.powBits) return ctx.err('pow', 'Your computer did not finish the sign-up puzzle. Try again.');
        const name = String(m.displayName || '').trim().replace(/\s+/g, ' ');
        if (!NAME_RE.test(name) || name.toLowerCase() === 'server') return ctx.err('bad-name', 'Names are 2 to 24 letters, numbers, spaces, dots, dashes or underscores.');
        if (this.badName && this.badName(name)) return ctx.err('bad-name', 'Pick a different name.');
        if (st.byname(name)) return ctx.err('name-taken', 'That name is taken.');
        if (!this._signupAllowed(ctx)) return ctx.err('reg-limit', 'Too many new accounts from here today. Try again tomorrow.');
        const owner = st.accts.size === 0 && !this.cfg.old;   // with an old server, its owner arrives by moving
        try {
          acct = await st.addAcct({ user_id: uid, pub, name, dev, devs: dev ? [dev] : [], owner });
        } catch (e) {
          if (e.code === '23505') return ctx.err('name-taken', 'That name is taken.');
          throw e;
        }
        ctx.fresh = true;
        for (const f of this.hooks.signup) await f(acct, ctx);
      } else if (!acct) {
        return ctx.err('no-account', 'There is no account for that recovery key on this server.');
      }
      if (acct.pub !== pub) return ctx.err('bad-key', 'That recovery key does not match this account.');
      if (acct.banned_until && new Date(acct.banned_until) > new Date()) return ctx.err('banned', acct.ban_text || 'You are banned.');
      if (dev && !(acct.devs || []).includes(dev)) st.setAcct(uid, { devs: (acct.devs || []).concat(dev).slice(-20), dev });
      const mine = this.sessionsOf(uid);
      if (mine.length >= this.cfg.maxSessions) {
        const old = mine.sort((a, b) => a.at - b.at)[0];
        old.err('sessions', 'Open in too many places: this one waits a minute.'); setTimeout(() => old.s.close('sessions'), 200);
      }
      ctx.uid = uid; ctx.acct = acct; ctx.ready = true; ctx.lite = !!m.lite; ctx.dev = dev;
      ctx.client = String(m.client || '').slice(0, 16); clearTimeout(ctx.authTimer);
      if (!this.online.has(uid)) this.online.set(uid, new Set());
      const first = !this.online.get(uid).size;
      this.online.get(uid).add(ctx);
      st.setAcct(uid, { last_seen: new Date() });
      const w = { type: 'welcome', userId: uid, displayName: acct.name, serverPub: this.link.kp.pubHex,
        sig: keys.sign(this.link.kp, 'gv-welcome|' + cn + '|' + s.pid + '|' + uid), feats: this.cfg.feats,
        server: 'taco', isAdmin: this.isAdmin(uid), isFounder: !!acct.owner, images: true, fresh: !!ctx.fresh };
      for (const f of this.hooks.welcomeFields) { try { f(ctx, w); } catch (e) { this.log('[welcomeFields]', e && e.stack || e); } }
      ctx.send(w);
      for (const f of this.hooks.welcome) { try { await f(ctx, m, first); } catch (e) { this.log('[welcome hook]', e && e.stack || e); } }
    } finally { ctx.helloBusy = false; }
  }

  _signupAllowed(ctx) {
    if (!ctx.ip || !this.cfg.signupsPerIpDay) return true;
    const k = 'su:' + ctx.ip, now = Date.now();
    const e = this.cache.get(k) || { n: 0, at: now };
    if (now - e.at > 86400e3) { e.n = 0; e.at = now; }
    if (e.n >= this.cfg.signupsPerIpDay) return false;
    e.n++; this.cache.set(k, e); return true;
  }
}

module.exports = { Server, NAME_RE };
