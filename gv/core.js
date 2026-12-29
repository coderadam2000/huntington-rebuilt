// Grapevine - core. Your normal Grapevine account inside the launcher.
//
// It signs in to the real Grapevine server with the same recovery key, over the same encrypted relay
// link the full app uses on school networks (GVLink, see vendor/gvlink.js), and exposes a small API,
// window.HGGrapevine, that the launcher UI and every game with multiplayer can use:
//   HGGrapevine.me()                      -> { name, userId, pub, status } or null when nobody is signed in
//   HGGrapevine.on('change'|'friends'|'status', fn)
//   HGGrapevine.friendState(name)         -> 'self' | 'friend' | 'incoming' | 'outgoing' | 'none'
//   HGGrapevine.addFriend(name)           -> Promise (a friend request in main Grapevine, or an accept)
//   HGGrapevine.newChallenge()            -> random string a host gives to a joining player
//   HGGrapevine.prove(challenge, context) -> Promise<{ n, k, t, s }|null>  "I am <name>", signed with the account key
//   HGGrapevine.check(proof, challenge, context) -> Promise<{ ok, name, reason }>  verified against the server
//   HGGrapevine.sync                 cloud saves: every game's saved data follows the account to other devices
// Everything here only ever talks to Grapevine's server; nothing is sent to a game.
(function () {
  'use strict';
  if (window.HGGrapevine) return;

  var CFG = Object.assign({
    // Must match client.html's CONFIG in the Grapevine repo (archiveIds and serverPubs).
    archives: ['grapevine-a-f9c20eec06f3'],   // only servers that run: a missing one costs seconds every time it is tried
    pinned: { 'grapevine-a-f9c20eec06f3': '114bee3b10b7d63870478007f5008b1dc5230389e4f5ad0786ef68b86a408ba0' },
    shards: 2,
    relays: undefined,          // tests point this at a local broker
    clientVersion: 'v12',
    // Our own server (server/ in this repo). Set once it runs; until then nobody is offered the move. Players who have
    // moved (or signed up after it went live) use it; everyone else stays on the old server above, which keeps working.
    // our server on Vultr (207-148-11-88.sslip.io), from its GV_INFO line, 2026-12-04
    next: { archive: 'grapevine-t-1ba18725a8f5', pub: '2c4a27e8c7d3edaa58baa0b335154a87072d879bfb1578f0f3dfdff06a2dc4ee', shards: 4 }
  }, window.HG_GV_CONFIG || {});
  // a config naming other servers (the test rig) does not get our real new server unless it names one too
  if (window.HG_GV_CONFIG && window.HG_GV_CONFIG.archives && !('next' in window.HG_GV_CONFIG)) CFG.next = null;

  // ---- storage that never throws ----
  var mem = {};
  var store = {
    get: function (k) { try { var v = localStorage.getItem('hgv:' + k); return v === null ? (mem[k] === undefined ? null : mem[k]) : v; } catch (e) { return mem[k] === undefined ? null : mem[k]; } },
    set: function (k, v) { mem[k] = String(v); try { localStorage.setItem('hgv:' + k, String(v)); } catch (e) {} },
    del: function (k) { delete mem[k]; try { localStorage.removeItem('hgv:' + k); } catch (e) {} }
  };
  // ---- which server: the old one, or ours ('hgv:endpoint' = 'next', per device; see move below) ----
  var OLD = { archives: CFG.archives, pinned: CFG.pinned, shards: CFG.shards, relays: CFG.relays };
  function hasNext() { return !!(CFG.next && CFG.next.archive && /^[0-9a-f]{64}$/.test(CFG.next.pub || '')); }
  function onNext() { return hasNext() && store.get('endpoint') === 'next'; }
  function applyEndpoint() {
    var n = CFG.next;
    if (onNext()) { CFG.archives = [n.archive]; CFG.pinned = {}; CFG.pinned[n.archive] = n.pub; CFG.shards = n.shards || 4; CFG.relays = n.relays || OLD.relays; }
    else { CFG.archives = OLD.archives; CFG.pinned = OLD.pinned; CFG.shards = OLD.shards; CFG.relays = OLD.relays; }
  }
  function setEndpoint(which) { if (which === 'next') store.set('endpoint', 'next'); else store.del('endpoint'); applyEndpoint(); }
  applyEndpoint();
  var te = new TextEncoder();
  var randHex = function (n) { return ED.hex(crypto.getRandomValues(new Uint8Array(n))); };
  var sha256hex = function (s) { return crypto.subtle.digest('SHA-256', te.encode(s)).then(function (d) { return ED.hex(new Uint8Array(d)); }); };
  var newKey = function () { return btoa(String.fromCharCode.apply(null, crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };

  // ---- state ----
  var st = { cos: {},
    key: '', userId: '', name: '', pub: '', kp: null, conn: null, ready: false,
    status: 'signed-out', text: '', friends: [], incoming: [], outgoing: [], haveFriends: false,
    signup: false, wanted: '', invite: '', sendKey: false, cnonce: '', welcomeOk: false,
    idx: 0, fails: 0, timer: null, ping: null, lastHeard: 0, auth: null, pending: [], lookups: {}, gen: 0
  };
  var handlers = {};
  function on(ev, fn) { (handlers[ev] = handlers[ev] || []).push(fn); return function () { off(ev, fn); }; }
  function off(ev, fn) { handlers[ev] = (handlers[ev] || []).filter(function (f) { return f !== fn; }); }
  function emit(ev, a) { (handlers[ev] || []).slice().forEach(function (f) { try { f(a); } catch (e) { console.error(e); } }); }
  function setStatus(s, t) { st.status = s; st.text = t || ''; emit('status', { status: s, text: st.text }); emit('change'); }

  // ---- connection ----
  var FATAL = { 'no-account': 1, 'bad-key': 1, 'banned': 1, 'name-taken': 1, 'bad-invite': 1, 'pow': 1, 'bad-sig': 1, 'old-client': 1, 'reg-limit': 1, 'flood': 1 };

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  // Where the time went on the last connection, step by step. Shown in the Account tab so a slow sign-in can be explained.
  var tl = { at: 0, t0: 0, steps: [] };
  function mark(name) { tl.steps.push([name, Date.now() - tl.t0]); }
  function connect() {
    if (!st.key || st.conn || st.timer) return;
    var gen = st.gen;
    tl = { at: Date.now(), t0: Date.now(), steps: [], archive: '' }; mark('start');
    var id = CFG.archives[st.idx % CFG.archives.length];
    setStatus('connecting', 'Connecting to Grapevine...');
    var c;
    try {
      c = GVLink.connect(id, {
        shards: CFG.shards, relays: CFG.relays, pinned: CFG.pinned[id] || '',
        verify: function (pub, msg, sig) { return ED.verify(pub, msg, sig); },
        onStatus: function (t) { if (st.conn === c && !st.ready) setStatus('connecting', t); }
      });
    } catch (e) { console.error(e); return retrySoon(); }
    st.conn = c; st.ready = false; st.welcomeOk = false; st.lastHeard = Date.now();
    var opened = false; tl.archive = id;
    c.on('open', function () { opened = true; st.fails = 0; (c.marks || []).forEach(function (m) { if (m[0] !== 'start') tl.steps.push([m[0], m[1]]); }); mark('link open'); });
    c.on('data', function (m) { if (st.conn === c && gen === st.gen) onFrame(c, m); });
    c.on('error', function (e) { console.warn('grapevine link:', e && e.type, e && e.message); });
    c.on('close', function (why) {
      if (st.conn !== c) return;
      st.conn = null; st.ready = false; clearInterval(st.ping);
      if (!st.key) return;
      if (!opened) { st.idx++; st.fails++; }
      if (st.auth && st.fails >= CFG.archives.length * 2 && !opened) failAuth(new Error(why === 'blocked' ? 'This network blocks the Grapevine relay servers.' : 'Could not reach the Grapevine server.'));
      setStatus(st.auth ? 'connecting' : 'offline', st.auth ? 'Reconnecting...' : 'Offline - trying again');
      retrySoon();
    });
  }

  function retrySoon() {
    if (st.timer || !st.key) return;
    var wait_ = Math.min(1000 * Math.pow(2, Math.min(st.fails, 5)), 20000) * (0.6 + Math.random() * 0.8);
    // the server dropped this one because the account is open in too many places: coming straight back would only knock
    // another one off, and they would take turns forever (each sign-in costs the database). Wait a good while instead.
    if (Date.now() - (st.kickedAt || 0) < 60000) wait_ = Math.max(wait_, 30000 + Math.random() * 30000);
    st.timer = setTimeout(function () { st.timer = null; connect(); }, wait_);
  }

  function drop() {            // sign out / switch account: nothing may linger
    st.gen++;
    clearTimeout(st.timer); st.timer = null; clearInterval(st.ping); clearInterval(sy.timer);
    var c = st.conn; st.conn = null; st.ready = false;
    try { c && c.close(); } catch (e) {}
  }

  function send(frame) {
    if (!st.conn || !st.conn.open) return false;
    try { st.conn.send(frame); return true; } catch (e) { return false; }
  }

  function failAuth(err) {
    var a = st.auth; st.auth = null;
    if (a) a.reject(err);
  }

  async function answerChallenge(c, m) {
    var archiveId = c.peer;
    var chalOk = typeof m.serverPub === 'string' && typeof m.sig === 'string' &&
      await ED.verify(m.serverPub, 'gv-challenge|' + m.nonce + '|' + c.pid, m.sig);
    var pinned = CFG.pinned[archiveId], known = store.get('srv:' + archiveId);
    var why = !chalOk ? 'did not prove who it is' : (pinned && pinned !== m.serverPub) ? 'is not the server this launcher was built for' : (known && known !== m.serverPub) ? 'is not the server you signed in to before' : '';
    if (why) { var e = new Error('The Grapevine server ' + why + '. Nothing was sent to it.'); e.fatal = true; failAuth(e); drop(); setStatus('error', e.message); return; }
    mark('server challenge'); st.cnonce = randHex(16);
    await st.kpP;                                   // derived while the network was connecting
    var sig = ED.hex(await ED.sign(st.kp, 'gv-login|' + archiveId + '|' + m.nonce + '|' + c.pid + '|' + st.cnonce));
    var hello = { type: 'hello', v: 12, userId: st.userId, pub: st.pub, sig: sig, cnonce: st.cnonce, signup: st.signup,
      client: CFG.clientVersion, rl: 1, lite: 1, dev: devId() };
    if (st.signup) {
      hello.displayName = st.wanted || undefined;
      hello.invite = st.invite || undefined;
      if (m.pow > 0) { setStatus('connecting', 'Preparing your account...'); hello.pow = await proofOfWork(m.nonce + ':' + st.pub + ':', m.pow); }
    } else if (st.sendKey) hello.key = st.key;     // an account from before signed sign-in binds its key once
    if (st.conn === c && c.open) { try { c.send(hello); } catch (e2) {} }
  }

  async function onFrame(c, m) {
    if (!m || typeof m !== 'object') return;
    st.lastHeard = Date.now();
    switch (m.type) {
      case 'challenge': return answerChallenge(c, m);
      case 'welcome': {
        var ok = typeof m.serverPub === 'string' && typeof m.sig === 'string' &&
          await ED.verify(m.serverPub, 'gv-welcome|' + st.cnonce + '|' + c.pid + '|' + m.userId, m.sig);
        var pinned = CFG.pinned[c.peer], known = store.get('srv:' + c.peer);
        if (!ok || (pinned && pinned !== m.serverPub) || (known && known !== m.serverPub)) {
          var e = new Error('The Grapevine server could not prove who it is. Nothing more was sent.'); failAuth(e); drop(); setStatus('error', e.message); return;
        }
        if (!known) store.set('srv:' + c.peer, m.serverPub);
        if (st.conn !== c) return;
        mark('signed in'); st.welcomeOk = true; st.ready = true; st.sendKey = false;
        st.userId = m.userId; st.name = m.displayName || st.name;
        st.feats = Array.isArray(m.feats) ? m.feats : [];      // what this server can do beyond the basics (e.g. 'calIcs')
        st.staff = m.staff && Array.isArray(m.staff.admins) ? m.staff : null;      // who the admins are, from the server (launcher 001-util.js)
        if (st.staff) emit('staff', st.staff);
        if (m.gamesDown && typeof m.gamesDown === 'object') emit('gamesDown', m.gamesDown);
        store.set('name', st.name);
        st.signup = false;
        setStatus('online', 'Connected to Grapevine');
        clearInterval(st.ping);
        st.ping = setInterval(function () {
          if (!st.ready) return;
          if (Date.now() - st.lastHeard > 25000) { try { c.close(); } catch (e3) {} return; }
          send({ type: 'ping' });
        }, 8000);
        send({ type: 'friendsList' });
        startSync();
        if (st.ach) send({ type: 'achSet', ach: st.ach });   // the achievements showcase, after every (re)connect
        send({ type: 'eco', cat: !st.cat });                  // tacos, what you own and wear (and the shop catalog, once)
        var a = st.auth; st.auth = null; if (a) a.resolve({ name: st.name, userId: st.userId });
        return;
      }
      case 'friends': {
        var before = { inc: st.incoming.map(function (x) { return x.name; }), fr: st.friends.map(function (x) { return x.name; }), out: st.outgoing.map(function (x) { return x.name; }), had: st.haveFriends };
        st.friends = (m.friends || []).map(function (f) { return { name: f.name, userId: f.userId, online: !!f.online }; });
        st.incoming = (m.incoming || []).map(function (f) { return { name: f.name, userId: f.userId, at: f.at }; });
        st.outgoing = (m.outgoing || []).map(function (f) { return { name: f.name, userId: f.userId, at: f.at }; });
        st.haveFriends = true;
        store.set('friends', JSON.stringify({ f: st.friends, i: st.incoming, o: st.outgoing }));
        // Tell whoever is showing notifications (the launcher puts them over the game): somebody asked, or somebody said yes.
        if (before.had) {
          st.incoming.forEach(function (x) { if (before.inc.indexOf(x.name) < 0) emit('notify', { kind: 'friendreq', title: 'Friend request', from: x.name, text: x.name + ' wants to be your friend.' }); });
          st.friends.forEach(function (x) { if (before.fr.indexOf(x.name) < 0 && before.out.indexOf(x.name) >= 0) emit('notify', { kind: 'friendok', title: 'New friend', from: x.name, text: x.name + ' accepted your friend request.' }); });
        }
        settlePending(null);
        emit('friends'); emit('change');
        return;
      }
      case 'profile': {
        var cb = st.lookups[m.name];
        if (cb) { delete st.lookups[m.name]; cb.forEach(function (f) { f(m); }); }
        return;
      }
      // tacos and the shop (see grapevine 075-economy.js): your wallet, the catalog, what others wear, leaderboards, the wheel
      case 'eco':
        st.eco = m.eco; if (m.cat) st.cat = m.cat; if (m.buys) { st.buys = st.buys || {}; for (var bk in m.buys) st.buys[bk] = m.buys[bk]; }
        if (m.gained && m.gained.n > 0) emit('notify', { kind: 'goon', title: '+' + m.gained.n + ' taco' + (m.gained.n === 1 ? '' : 's'), text: tacoWords(m.gained.why) });
        emit('eco', m); emit('change'); return;
      case 'lb': return rpcDone('lb:' + m.board, m);
      case 'lbAck': return rpcDone('lbAck', m);
      case 'casino': return rpcDone('cas:' + m.rid, m);
      case 'casinoEv': emit('casino', m); return;
      case 'report': return rpcDone('report', m);
      case 'reports': if (m.ping) { emit('reports', m); return; } return rpcDone('reports', m);
      case 'dbOut': return rpcDone('dbOut', m);
      case 'adminInfo': return rpcDone('adminInfo', m);
      case 'acctLook': return rpcDone('acctLook', m);
      case 'permsAdmin': return rpcDone('permsAdmin', m);
      case 'lbAdmin': return rpcDone('lbAdmin', m);
      case 'nickSet': return rpcDone('nickSet', m);
      case 'smod': return rpcDone('smod', m);
      case 'officialAdmin': return rpcDone('officialAdmin', m);
      case 'gameShut': return rpcDone('gameShut', m);
      case 'lbFix': return lbFixed(m);
      case 'gamesDown': return emit('gamesDown', m.games || {});      // an admin shut a game down, or opened it again
      case 'mpBonus': st.mpBonus = m; emit('mpBonus', m); return;
      case 'gchat': emit('gchat', m); return;
      case 'lchat': emit('lchat', m); return;      // the chat of a live stream
      case 'stats': return rpcDone('stats', m);
      case 'calIcs': return rpcDone('cal:' + m.rid, m);
      // likes on games, Taco Points, the weekly tacos (our server: handlers 45-perks, 55-gp)
      case 'votes': if (m.totals) st.votes = m; emit('votes', m); return rpcDone('votes', m);
      case 'gp': st.gp = m; emit('gp', m); return rpcDone('gp', m);
      // the Battle Pass and the Christmas event (handlers 57-pass)
      case 'pass': st.pass = m; emit('pass', m); return rpcDone('pass', m);
      case 'week': return rpcDone('week', m);      // a linked calendar's .ics, fetched by the server (launcher calendar/)
      case 'song': return rpcDone('song', m);      // the game chat over a running game (launcher 097-gamechat.js)
      // Evolve's collection and trades (58-evolve): answers, and what another player just did
      case 'evo': case 'evoBoard': case 'evoAdmin': return rpcDone(m.type, m);
      case 'evoPush': evoPushed(m); return;
      case 'ff': return rpcDone('ff:' + m.rid, m);      // FlipFrame's shared animations (server 72-flipframe.js)
      case 'ffPush': ffPushed(m); return;
      case 'modNotice': case 'modFx': emit(m.type, m); return;      // an admin's warning or mute, or a bonk (the launcher shows them)
      case 'tagSet': return rpcDone('tagSet', m);
      case 'savesNudge': if (st.ready && !sy.running) syncRun().catch(function () {}); return;      // an admin changed this account's saves
      case 'parties': return rpcDone('parties', m);
      case 'factivity': return rpcDone('factivity', m);
      case 'cos': for (var cu in (m.map || {})) st.cos[cu] = Object.assign({ at: Date.now() }, m.map[cu]); emit('cos', m.map); return;
      case 'spin': emit('spin', m); return;
      case 'saves': return rpcDone('saves', m);
      case 'savesData': return rpcDone('savesData', m);
      case 'ok': if (m.op === 'savesPut') return rpcDone('savesPut', m); return;
      case 'error': return onError(c, m);
      case 'pong': return;
    }
  }

  // The server still says "goons" (its field names and some of its words); the players see Tacos (2026-11-21 rename).
  function tacoWords(t) {
    return typeof t !== 'string' ? t : t.replace(/\b(goon|Goon|GOON)(s?)\b/g, function (w, g, s2) { return (g === 'goon' ? 'taco' : g === 'Goon' ? 'Taco' : 'TACO') + s2; });
  }
  function onError(c, m) {
    var code = m.code || '';
    if (m.text) m.text = tacoWords(m.text);
    if (/^(goons|not-owned|not-for-sale|owned|not-admin|bad-title|gift|no-such-name|self)$/.test(code)) { emit('ecoError', m); return; }
    if (code === 'rate') { rpcFail(new Error('Slow down a little.')); settlePending(new Error('Slow down a little.')); return; }
    if (code === 'rebind' && !st.sendKey && st.auth) { st.sendKey = true; try { c.close(); } catch (e) {} return; }   // retry once, sending the key to bind it
    if (code === 'full') { st.idx++; try { c.close(); } catch (e) {} return; }
    if (code === 'sessions') { st.kickedAt = Date.now(); setStatus('offline', 'Open in too many places: this one waits a minute.'); }
    if (code === 'no-such-name') {
      // a failed profile lookup or friend request: tell whoever asked
      Object.keys(st.lookups).forEach(function (n) { var cbs = st.lookups[n]; delete st.lookups[n]; cbs.forEach(function (f) { f(null); }); });
    }
    if (code === 'banned') emit('banned', { text: m.text || 'You are banned.' });      // the launcher locks itself (any time: at sign-in or a live kick)
    if (FATAL[code] || (st.auth && !st.ready)) {
      var err = new Error(m.text || code); err.code = code;
      failAuth(err);
      if (FATAL[code]) { drop(); setStatus('error', err.message); }
      return;
    }
    rpcFail(new Error(m.text || code));
    settlePending(new Error(m.text || code));
  }

  // friend operations resolve when the server's next friends picture arrives, or fail with its refusal
  function settlePending(err) {
    var p = st.pending.shift();
    if (!p) return;
    clearTimeout(p.t);
    if (err) p.reject(err); else p.resolve();
    if (!err) while (st.pending.length) { var q = st.pending.shift(); clearTimeout(q.t); q.resolve(); }
  }
  function friendOp(type, name) {
    name = String(name || '').trim();
    if (!name) return Promise.reject(new Error('Type a name first.'));
    if (!st.ready) return Promise.reject(new Error('Not connected to Grapevine yet.'));
    return new Promise(function (resolve, reject) {
      var p = { resolve: resolve, reject: reject, t: setTimeout(function () { var i = st.pending.indexOf(p); if (i >= 0) st.pending.splice(i, 1); reject(new Error('Grapevine did not answer. Try again.')); }, 9000) };
      st.pending.push(p);
      if (!send({ type: type, name: name })) { clearTimeout(p.t); st.pending.splice(st.pending.indexOf(p), 1); reject(new Error('Not connected to Grapevine yet.')); }
    });
  }

  // ---- sign in / up / out ----
  async function begin(key, signup, name, invite, soft) {
    key = String(key || '').trim();
    if (key.length < 32 || key.length > 200) throw new Error('That does not look like a recovery key.');
    if (!window.crypto || !crypto.subtle) throw new Error('Needs a secure (https) page.');
    drop();
    st.key = key; st.signup = !!signup; st.wanted = String(name || '').trim().slice(0, 24); st.invite = String(invite || '').trim();
    st.sendKey = false; st.friends = []; st.incoming = []; st.outgoing = []; st.haveFriends = false;
    st.userId = await sha256hex(key);
    if (store.get('uid') && store.get('uid') !== st.userId) wipeDevice();   // somebody else's leftovers never join this account
    store.set('uid', st.userId);
    // The keypair (some heavy arithmetic) is worked out while the connection is being made, not before it: the
    // server's challenge is a second or more away, and the key is only needed to answer it.
    st.pub = ''; st.kp = null;
    st.kpP = (async function () {
      var seed = new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode('gv-seed|' + key)));
      st.kp = await ED.keypair(seed); st.pub = ED.hex(st.kp.pub);
    })();
    st.fails = 0; st.idx = Math.floor(Math.random() * CFG.archives.length);
    var done = new Promise(function (resolve, reject) { st.auth = { resolve: resolve, reject: reject }; });
    connect();
    var t = setTimeout(function () { failAuth(new Error('Grapevine did not answer. Check /diag in Grapevine or try again on another network.')); }, 60000);
    try { var r = await done; clearTimeout(t); store.set('key', key); store.set('name', r.name); return r; }
    catch (e) {
      clearTimeout(t);
      var fatal = e.fatal || (e.code && FATAL[e.code]);
      if (soft && !fatal) return null;          // a saved account on a bad network keeps trying in the background
      drop(); st.key = '';
      if (!e.fatal) setStatus('signed-out', '');
      throw e;
    }
  }
  // A recovery key lives on one of the two servers. Our server is tried FIRST on a device that is not on it yet, then
  // the old one. A moved account is still on the old server too, with only its saves from before the move, and the
  // "moved" note never reaches the old server; so a device that had never seen the account (a new site such as Google
  // Sites keeps its own storage) used to sign in there and show old or empty saves (2026-12-16).
  // A device that switches over this way drops its sync record, so its first sync on our server is a first sync: the
  // account's copy wins ties and the copy with more progress wins conflicts (the overwritten value is kept as hgv:bak:).
  // An account that is only on the old server is remembered ('oldonly'), so it does not try ours on every load.
  async function beginEither(key, signup, name, invite, soft) {
    var id = hasNext() && !onNext() ? (await sha256hex('gv-old|' + String(key || '').trim())).slice(0, 16) : '';
    var tryNext = !!id && store.get('oldonly') !== id, meta0 = null;
    if (tryNext) { meta0 = [store.get('sync'), store.get('syncat')]; setEndpoint('next'); store.del('sync'); store.del('syncat'); sy.at = 0; sy.synced = false; }
    var back = function () {             // the account is not on our server (or it is unreachable): the old one, as before
      setEndpoint('old');
      if (meta0) { if (meta0[0] != null) store.set('sync', meta0[0]); if (meta0[1] != null) { store.set('syncat', meta0[1]); sy.at = Number(meta0[1]) || 0; } }
    };
    try {
      var r = await begin(key, signup, name, invite, soft);
      if (tryNext && r === null && soft) { back(); return await begin(key, signup, name, invite, soft); }  // ours did not answer
      return r;
    } catch (e) {
      var fatal = e && (e.fatal || (e.code && FATAL[e.code]));
      if (tryNext && (e.code === 'no-account' || !fatal)) {
        if (e.code === 'no-account') store.set('oldonly', id);
        back(); return await begin(key, signup, name, invite, soft);
      }
      if (!(e && e.code === 'no-account' && hasNext()) || st.flipped) throw e;
      st.flipped = true; setEndpoint(onNext() ? 'old' : 'next');
      try { return await begin(key, signup, name, invite, soft); } finally { st.flipped = false; }
    }
  }
  function signIn(key) { return beginEither(key, false); }
  function signUp(key, name, invite) { if (hasNext()) setEndpoint('next'); return begin(key, true, name, invite); }   // new accounts start on our server
  // Signing out saves everything to the account first, then clears this device, so the next person at a shared
  // Chromebook starts clean and nobody's progress leaks into somebody else's account. Returns { saved: bool }.
  async function signOut(opts) {
    var saved = false, left = [];
    // Everything on this device must be in the account before it is cleared. A sync already under way started before
    // the latest changes, so it is let to end and one of our own is run; and a connection that is only switching over
    // (the launcher moves to the direct link a moment after it connects) is waited for, up to 25 s in all.
    var until = Date.now() + 25000;      // (a slow school network: a sync already running can take a while)
    while (!saved && Date.now() < until && st.status !== 'signed-out') {
      if (sy.running) { try { await sy.running; } catch (e0) {} }
      if (!st.ready) { if (st.status !== 'connecting' && st.status !== 'online') break; await wait(250); continue; }
      try { left = (await syncRun({ noApply: true })).left || []; saved = true; } catch (e) { await wait(400); }
    }
    if ((!saved || left.length) && !(opts && opts.force)) return { saved: false, left: left };      // left: saves the account could not take (too big)
    drop(); st.key = ''; st.userId = ''; st.name = ''; st.pub = ''; st.kp = null; st.friends = []; st.incoming = []; st.outgoing = []; st.haveFriends = false;
    wipeDevice();
    ['key', 'name', 'friends', 'uid', 'met'].forEach(store.del);
    setStatus('signed-out', ''); emit('friends');
    return { saved: saved };
  }
  // a saved session comes back by itself
  function resume() {
    var k = store.get('key');
    if (!k || st.key) return Promise.resolve(null);
    st.name = store.get('name') || '';
    try { var f = JSON.parse(store.get('friends') || 'null'); if (f) { st.friends = (f.f || []).map(function (x) { x.online = false; return x; }); st.incoming = f.i || []; st.outgoing = f.o || []; } } catch (e) {}
    return beginEither(k, false, '', '', true).catch(function (e) { if (e && e.code === 'no-account') { signOut(); } return null; });
  }

  // ---- a compact SHA-256 for the sign-up proof (WebCrypto is too slow per call for ~65k digests) ----
  var SHA256 = (function () {
    var K = new Uint32Array([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
    var W = new Uint32Array(64);
    return function (bytes) {
      var len = bytes.length, bits = len * 8, padded = new Uint8Array(((len + 9 + 63) >> 6) << 6);
      padded.set(bytes); padded[len] = 0x80;
      var dv = new DataView(padded.buffer); dv.setUint32(padded.length - 4, bits >>> 0); dv.setUint32(padded.length - 8, Math.floor(bits / 0x100000000));
      var h0=0x6a09e667,h1=0xbb67ae85,h2=0x3c6ef372,h3=0xa54ff53a,h4=0x510e527f,h5=0x9b05688c,h6=0x1f83d9ab,h7=0x5be0cd19;
      for (var off = 0; off < padded.length; off += 64) {
        var i;
        for (i = 0; i < 16; i++) W[i] = dv.getUint32(off + i * 4);
        for (i = 16; i < 64; i++) { var a1 = W[i-15], b1 = W[i-2];
          W[i] = (W[i-16] + (((a1>>>7)|(a1<<25)) ^ ((a1>>>18)|(a1<<14)) ^ (a1>>>3)) + W[i-7] + (((b1>>>17)|(b1<<15)) ^ ((b1>>>19)|(b1<<13)) ^ (b1>>>10))) | 0; }
        var a=h0,b=h1,c=h2,d=h3,e=h4,f=h5,g=h6,h=h7;
        for (i = 0; i < 64; i++) {
          var t1 = (h + (((e>>>6)|(e<<26)) ^ ((e>>>11)|(e<<21)) ^ ((e>>>25)|(e<<7))) + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0;
          var t2 = ((((a>>>2)|(a<<30)) ^ ((a>>>13)|(a<<19)) ^ ((a>>>22)|(a<<10))) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
          h=g; g=f; f=e; e=(d+t1)|0; d=c; c=b; b=a; a=(t1+t2)|0;
        }
        h0=(h0+a)|0;h1=(h1+b)|0;h2=(h2+c)|0;h3=(h3+d)|0;h4=(h4+e)|0;h5=(h5+f)|0;h6=(h6+g)|0;h7=(h7+h)|0;
      }
      var out = new Uint8Array(32), ov = new DataView(out.buffer);
      [h0,h1,h2,h3,h4,h5,h6,h7].forEach(function (v, j) { ov.setUint32(j * 4, v >>> 0); });
      return out;
    };
  })();
  async function proofOfWork(prefix, bits) {
    for (var n = 0; ; n++) {
      var nonce = n.toString(36), h = SHA256(te.encode(prefix + nonce)), zeros = 0;
      for (var i = 0; i < h.length; i++) { if (h[i] === 0) { zeros += 8; continue; } zeros += Math.clz32(h[i]) - 24; break; }
      if (zeros >= bits) return nonce;
      if ((n & 2047) === 0) await wait(0);
    }
  }

  // ---- paced frames ----
  // Scores and taco claims come in bursts (a new device sends every leaderboard and achievement at once). They go out
  // at most 3 a second so a launcher never meets the server's limits; a frame the queue holds when the connection drops
  // is sent once it is back (scores and claims are safe to send twice).
  var pace = { q: [], t: null };
  // the open Evolve game listens (one at a time); while it is closed, an offer or an invitation shows as a launcher notice
  function evoPushed(m) {
    var fn = st.evoFn; if (fn) try { fn(m); return; } catch (e) { st.evoFn = null; }
    var t = { offer: 'sent you a trade offer', ask: 'wants to trade with you, live', done: 'traded with you', refused: 'said no to your trade offer' }[m.k];
    if (t) emit('notify', { kind: 'evo', title: 'Evolve', from: m.with, text: String(m.with || 'Someone') + ' ' + t + '.' });
  }
  // FlipFrame: a change to the shared project that is open goes to the game; news ("Ava shared X with you") shows as a pop-up too
  function ffPushed(m) {
    var fn = st.ffFn, took = false; if (fn) try { took = fn(m); } catch (e) { st.ffFn = null; }
    if (m.k === 'news' && !took) emit('notify', { kind: 'invite', title: m.game === 'design' ? 'Design Anything' : 'FlipFrame', text: String(m.text || ''), game: m.game === 'design' ? 'design' : 'flipframe', code: String(m.code || '') });
  }
  // the owner repairs the leaderboards (server 51-lb-hub.js): the server signs in to the old one as the owner, whose browser signs that and nothing else
  function lbFixed(m) {
    if (m.sign) {
      var txt = String(m.sign), good = st.lbFixAt && Date.now() - st.lbFixAt < 240000 && OLD.archives.some(function (id) { return txt.indexOf('gv-login|' + id + '|') === 0 && txt.split('|').length === 5; });
      if (good) st.kpP.then(function () { return ED.sign(st.kp, txt); }).then(function (g) { send({ type: 'lbFix', op: 'sig', sig: ED.hex(g) }); }, function () {}); return;
    }
    emit('lbFix', m);
  }
  function has(f) { return !!(st.ready && st.feats && st.feats.indexOf(f) >= 0); }
  function paced(frame) {
    if (pace.q.length > 400) pace.q.shift();
    pace.q.push(frame); if (!pace.t) pace.t = setTimeout(paceTick, 0);
  }
  function paceTick() {
    pace.t = null; if (!pace.q.length) return;
    if (st.ready && send(pace.q[0])) pace.q.shift();
    if (pace.q.length) pace.t = setTimeout(paceTick, st.ready ? 340 : 3000);
  }

  // ---- cloud saves ----
  // Every game keeps its progress in localStorage, and the games all run on the launcher's page, so the launcher can
  // carry the lot. Per key the device remembers the hash both sides agreed on at the last sync (its base), so a sync can
  // tell who changed what: only this device changed it -> push (a reset or delete made here syncs too); only the cloud
  // changed it -> pull; both changed it (or this device never synced it) -> the copy with MORE PROGRESS wins (saveScore),
  // and only a tie falls back to the newer copy. A deleted save travels as an empty value. The server also refuses a
  // copy with clearly less progress unless it was made on top of the cloud's current one.
  // Rules that keep it safe:
  //  * a device meeting an account for the first time lets the cloud win conflicts (and keeps the overwritten value
  //    under hgv:bak:<key>), so a fresh Chromebook never wipes real progress;
  //  * nothing is written into localStorage while a game is open (the game would overwrite it from memory anyway);
  //    it waits until the game closes;
  //  * signing out saves first and then clears the device.
  // Only the games' own keys travel (the launcher's page origin can hold other sites' data too). A new game's keys
  // must be added here and in server/handlers/30-saves.js: it is the list of prefixes the games write.
  var GAME_KEYS = CFG.saveKeys || /^(spikes100_|blocky|huntington|taco|brownEClicker|beanBrew|neon|tetrisHighScore|frontline_|lifeScorePB|marketLife|netWorthPB|td2_|td-|sov\.|lumi_|imposter_|steelstorm_|elementlab_|mayhem_|hgach|hgq:|hgmini_|beatlab_|gv:set:|hgext:|hgextdb:|flipframe_)/;
  var SAVE_MAX = 400000;
  var sy = { running: null, state: 'idle', text: '', at: Number(store.get('syncat') || 0), n: 0, timer: null, open: false, first: null, waiters: {}, synced: false };
  function syncMeta() { try { return JSON.parse(store.get('sync') || '{}'); } catch (e) { return {}; } }
  function setSync(state, text) { sy.state = state; sy.text = text || ''; emit('sync', { state: state, text: sy.text, at: sy.at }); }
  function eligible() {
    var out = [];
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && GAME_KEYS.test(k)) out.push(k); } } catch (e) {}
    return out;
  }
  // Two launcher tabs share one browser's storage. If another tab signs in as someone else (or signs out), it clears the
  // game saves here; this tab must then never sync again, or it would send that empty or other-account copy into its own
  // account as if it were the player's (2026-11-14: an account's saves were wiped this way). The stored account id is
  // read fresh from storage every time, never from this tab's memory.
  function sameAccount() { try { return !!st.userId && localStorage.getItem('hgv:uid') === st.userId; } catch (e) { return true; } }
  window.addEventListener('storage', function (e) {
    if (e.key !== 'hgv:uid' && e.key !== null) return;
    if (!st.userId || sameAccount()) return;
    clearInterval(sy.timer); drop(); st.key = ''; st.userId = '';
    setStatus('signed-out', 'You signed in or out in another tab. Reloading...');
    if (window.top === window) setTimeout(function () { try { location.reload(); } catch (x) {} }, 1200);
  });
  function wipeDevice() { try { eligible().forEach(function (k) { localStorage.removeItem(k); }); } catch (e) {} store.del('sync'); store.del('syncat'); sy.at = 0; sy.synced = false; }
  // save frames go out at most ~3 a second (the server's limit is 3 a second with a burst of 40): a big first sync
  // simply takes a few seconds longer instead of being refused
  var rpcLast = 0;
  function rpc(frame, reply) {
    var gap = rpcLast + 350 - Date.now(); rpcLast = Math.max(Date.now(), rpcLast + 350);
    if (gap > 0) return wait(gap).then(function () { return rpc0(frame, reply); });
    return rpc0(frame, reply);
  }
  function rpc0(frame, reply) {
    return new Promise(function (resolve, reject) {
      var w = { resolve: resolve, reject: reject, t: setTimeout(function () { var l = sy.waiters[reply] || []; var i = l.indexOf(w); if (i >= 0) l.splice(i, 1); reject(new Error('Grapevine did not answer.')); }, 20000) };
      (sy.waiters[reply] = sy.waiters[reply] || []).push(w);
      if (!send(frame)) { clearTimeout(w.t); sy.waiters[reply].pop(); reject(new Error('Not connected.')); }
    });
  }
  function rpcDone(reply, m) { var w = (sy.waiters[reply] || []).shift(); if (w) { clearTimeout(w.t); w.resolve(m); } }
  function rpcFail(err) { Object.keys(sy.waiters).forEach(function (k) { var l = sy.waiters[k]; sy.waiters[k] = []; l.forEach(function (w) { clearTimeout(w.t); w.reject(err); }); }); }

  // this browser's device id (see Grapevine's deviceId): lets an operator's Device ban stop new accounts from it
  function devId() {
    var ok = function (v) { return /^[A-Za-z0-9_-]{12,64}$/.test(v || ''); }, id = null;
    try { id = localStorage.getItem('gv:dev'); } catch (e) {}
    if (!ok(id)) { var c = /(?:^|;\s*)gvdev=([A-Za-z0-9_-]+)/.exec(document.cookie || ''); id = c && c[1]; }
    if (!ok(id)) id = 'd' + randHex(16);
    try { localStorage.setItem('gv:dev', id); } catch (e) {}
    try { document.cookie = 'gvdev=' + id + '; max-age=' + 60 * 60 * 24 * 3650 + '; path=/; SameSite=Lax'; } catch (e) {}
    return id;
  }
// How far along a game save is, roughly: every unlocked/true flag counts 1, every positive number counts by its size
  // (log scale: 10 -> 1, 1000 -> 3), each object entry a little. Clock times, ids, seeds and versions are ignored. Two
  // versions of the same game's save compare well this way: more played = more unlocked, bigger totals. null = unknown
  // (settings, text we cannot read), and then the newer copy wins as before.
  function saveScore(k, v) {
    if (/^gv:set:/.test(k)) return null;                         // settings, not progress
    if (v === '' || v == null) return 0;                         // deleted
    var d; try { d = JSON.parse(v); } catch (e) { d = undefined; }
    if (d === undefined) { var n = Number(v); return isFinite(n) && n > 0 && n < 1e11 ? Math.log10(1 + n) : (String(v).length > 2 ? null : 0); }
    var s = 0, nodes = 0, skip = /^(t|ts|at|time|date|ver|version|v|id|seed|rng|uid|key|.*(At|Date|Stamp|Id|Seed|Ver|Version)|last.*|saved.*|updated.*|created.*)$/;
    (function walk(x, depth, name) {
      if (++nodes > 50000 || depth > 14) return;
      if (x === true) s += 1;
      else if (typeof x === 'number') {
        if (!isFinite(x) || x <= 0 || skip.test(name)) return;
        if (x >= 1e11 && x < 1e13) return;                         // a clock time in ms
        s += Math.log10(1 + x);
      } else if (Array.isArray(x)) { for (var i = 0; i < x.length; i++) walk(x[i], depth + 1, name); }
      else if (x && typeof x === 'object') { for (var kk in x) { s += 0.05; walk(x[kk], depth + 1, kk); } }
    })(d, 0, '');
    return s;
  }
  // true when save a has clearly less progress than save b (both of the same key)
  function saveLess(k, a, b) {
    var x = saveScore(k, a), y = saveScore(k, b);
    if (x == null || y == null) return false;
    return x < y - Math.max(0.5, y * 0.02);
  }
  var H0 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';   // sha256 of '' (a deleted save)
  // FlipFrame's My models is a list of separate things, so two devices that both added some keep all of them. null: cannot
  // be joined (damaged, or more than the 80 the game takes), and then the usual rule picks one copy.
  function joinModels(a, b) {
    var L = [a, b].map(function (v) { if (v === '' || v == null) return []; try { var l = JSON.parse(v).l; return Array.isArray(l) ? l : null; } catch (e) { return null; } });
    if (!L[0] || !L[1]) return null;
    var ids = {}; L[0].forEach(function (m) { if (m && m.id) ids[m.id] = 1; });
    var more = L[1].filter(function (m) { return m && m.id && !ids[m.id]; });
    if (!more.length) return a;
    var l = L[0].concat(more).sort(function (x, y) { return ((y && y.at) || 0) - ((x && x.at) || 0); });
    return l.length > 80 ? null : JSON.stringify({ v: 1, l: l });
  }
  function syncRun(opts) {
    if (sy.running) return sy.running;
    if (!st.ready) return Promise.reject(new Error('Not connected to Grapevine.'));
    if (!sameAccount()) return Promise.reject(new Error('Another tab changed the account on this device.'));
    opts = opts || {};
    var p = (async function () {
      setSync('syncing', 'Syncing your saves...');
      var meta = syncMeta(), now = Date.now(), local = {}, firstOnDevice = !store.get('syncat');
      var keys = eligible(), seen = {}, big = {};
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i], v = localStorage.getItem(k);
        if (v == null) continue;
        if (v.length > SAVE_MAX) { big[k] = seen[k] = 1; continue; }      // too big to travel: it stays here as it is (it is not a deleted save)
        var h = await sha256hex(v), m0 = meta[k];
        var base = m0 ? (m0.b !== undefined ? m0.b : m0.h) : null;      // saves synced before bases existed: their last hash
        if (!m0 || m0.h !== h) meta[k] = { h: h, t: now, b: base };
        else if (m0.b === undefined) m0.b = base;
        local[k] = { v: v, h: h, t: meta[k].t, b: base }; seen[k] = 1;
      }
      // a save this device had synced and that is now gone was deleted here (a game's reset): it syncs as a delete.
      // But many saves gone at once is not a game's reset (another tab, a cleared browser, a storage clean-up): then
      // nothing is deleted from the account, and the account's copies come back to this device instead.
      var gone = Object.keys(meta).filter(function (k) { var m0 = meta[k], b0 = m0.b !== undefined ? m0.b : m0.h; return !seen[k] && b0 && b0 !== H0 && m0.h !== H0 && GAME_KEYS.test(k); });
      var massGone = gone.length >= 4 && gone.length * 2 >= Object.keys(meta).length;
      if (massGone) { gone.forEach(function (k) { delete meta[k]; }); try { console.warn('[saves] ' + gone.length + ' saves vanished from this device at once: taking them back from the account, not deleting them'); } catch (e) {} }
      Object.keys(meta).forEach(function (k) {
        if (seen[k]) return;
        var m0 = meta[k], base = m0.b !== undefined ? m0.b : m0.h;
        if (base && base !== H0 && GAME_KEYS.test(k)) { if (m0.h !== H0) meta[k] = { h: H0, t: now, b: base }; local[k] = { v: '', h: H0, t: meta[k].t, b: base }; }
        else if (base === H0) local[k] = { v: '', h: H0, t: m0.t, b: H0 };
        else delete meta[k];
      });
      var list = (await rpc({ type: 'savesList' }, 'saves')).items || [];
      var srv = {}; list.forEach(function (it) { srv[it.k] = it; });
      var need = [], put = [], judge = [];
      Object.keys(srv).forEach(function (k) {
        if (big[k]) return;
        var l = local[k], sh = srv[k].h;
        if (!l) { if (sh !== H0) need.push(k); return; }
        if (l.h === sh) { meta[k].b = sh; return; }
        if (l.b && l.b === l.h) need.push(k);                          // only the cloud changed it
        else if (l.b && l.b === sh) put.push(k);                       // only this device changed it
        else judge.push(k);                                            // both changed it, or never synced here
      });
      // (the account has no such save, so whatever base this device noted was never true: a server that did not know the
      // key yet refused it without a word. With that base, the next device's copy would replace this one unasked.)
      Object.keys(local).forEach(function (k) { if (!srv[k] && local[k].h !== H0) { meta[k].b = null; put.push(k); } });
      // conflicts: more progress wins; a tie goes to the newer copy (to the cloud on a device's first sync)
      for (var c = 0; c < judge.length; c += 10) {
        var part = judge.slice(c, c + 10), got0 = await rpc({ type: 'savesGet', keys: part }, 'savesData'), vals = {};
        (got0.items || []).forEach(function (it) { vals[it.k] = it.v; });
        for (var pi = 0; pi < part.length; pi++) {
          var k = part[pi], sv = vals[k] != null ? vals[k] : '', l = local[k];
          var jm = k === 'flipframe_models' ? joinModels(l.v, sv) : null;
          if (jm != null) {      // (the game reads this list afresh every time, so it may change while the game is open)
            try { if (jm !== l.v) localStorage.setItem(k, jm); } catch (e) { continue; }
            if (jm.length > SAVE_MAX) { big[k] = 1; continue; }
            var jh = await sha256hex(jm); meta[k] = { h: jh, t: now, b: srv[k].h }; local[k] = { v: jm, h: jh, t: now, b: srv[k].h };
            put.push(k); continue;
          }
          if (saveLess(k, l.v, sv)) need.push(k);
          else if (saveLess(k, sv, l.v)) { l.t = meta[k].t = now; put.push(k); }
          else if (firstOnDevice || srv[k].at > l.t) need.push(k);
          else put.push(k);
        }
      }
      var pulled = 0, deferred = 0;
      if (need.length && (sy.open || opts.noApply)) { deferred = need.length; need = []; }
      for (var j = 0; j < need.length; j += 10) {
        var got = await rpc({ type: 'savesGet', keys: need.slice(j, j + 10) }, 'savesData');
        for (var g = 0; g < (got.items || []).length; g++) {
          var it = got.items[g], old = localStorage.getItem(it.k);
          if (old != null && old !== it.v) { try { localStorage.setItem('hgv:bak:' + it.k, old); localStorage.setItem('hgv:bakfor:' + it.k, st.userId); } catch (e) {} }
          try { if (it.v === '') localStorage.removeItem(it.k); else localStorage.setItem(it.k, it.v); } catch (e) { continue; }
          var nh = srv[it.k] ? srv[it.k].h : await sha256hex(it.v);
          meta[it.k] = { h: nh, t: it.at, b: nh };
          pulled++;
        }
      }
      var pushed = 0, batch = [], size = 0, short = false;
      async function flush() {
        if (!batch.length) return;
        if (!sameAccount()) throw new Error('Another tab changed the account on this device.');
        var r = await rpc({ type: 'savesPut', items: batch }, 'savesPut'); pushed += r.stored || 0;
        if ((r.stored || 0) < batch.length) short = true;
        else batch.forEach(function (x) { if (meta[x.k]) meta[x.k].b = meta[x.k].h; });   // agreed: the new base
        batch = []; size = 0;
      }
      for (var q = 0; q < put.length; q++) {
        var pk = put[q], pv = local[pk];
        if (batch.length >= 20 || size + pv.v.length > 900000) await flush();
        batch.push({ k: pk, v: pv.v, at: Math.max(pv.t, srv[pk] ? srv[pk].at : 0), base: srv[pk] ? srv[pk].h : '' }); size += pv.v.length;
      }
      await flush();
      // the server did not take everything: ask what it holds, and call only that agreed
      var left = Object.keys(big);
      if (short) {
        var has2 = {}; ((await rpc({ type: 'savesList' }, 'saves')).items || []).forEach(function (it) { has2[it.k] = it.h; });
        put.forEach(function (k) { if (!meta[k]) return; if (has2[k] === meta[k].h) meta[k].b = meta[k].h; else if (!has2[k] && k !== 'flipframe_set') left.push(k); });
      }
      store.set('sync', JSON.stringify(meta));
      // A sync that had to hold newer saves back (a game was open) is not a finished first sync: the device must still
      // let the cloud win next time, or the game's own fresh save would be pushed over the account's real progress.
      sy.at = Date.now(); sy.n = Object.keys(local).length + pulled;
      if (!deferred) { store.set('syncat', String(sy.at)); sy.synced = true; }
      movedCheck();
      setSync('ok', deferred ? 'Saved. Newer saves from another device load when you close the game.' : left.length ? 'Saved, except ' + (left.length === 1 ? 'one save that is' : left.length + ' saves that are') + ' too big for your account and only on this device.' : 'All saves are in your account.');
      return { pulled: pulled, pushed: pushed, deferred: deferred, left: left };
    })();
    sy.running = p;
    var done = function () { sy.running = null; };
    p.then(done, function (e) { done(); setSync('error', 'Could not sync: ' + (e && e.message)); });
    return p;
  }
  function startSync() {
    clearInterval(sy.timer);
    sy.first = syncRun().then(function () { mark('saves synced'); }, function () {});
    sy.timer = setInterval(function () { if (st.ready) syncRun().catch(function () {}); }, 45000);
  }

  // ---- who is this person? (for games) ----
  function lookupPub(name) {
    return new Promise(function (resolve) {
      var hit = lookupCache[name];
      if (hit && Date.now() - hit.at < 120000) return resolve(hit.pub);
      if (!st.ready) return resolve(null);
      var list = st.lookups[name] = st.lookups[name] || [];
      var t = setTimeout(function () { var i = list.indexOf(fn); if (i >= 0) list.splice(i, 1); resolve(null); }, 6000);
      function fn(m) { clearTimeout(t); var pub = m && m.pub ? String(m.pub) : null; if (pub) lookupCache[name] = { pub: pub, at: Date.now() }; resolve(pub); }
      list.push(fn);
      if (list.length === 1) send({ type: 'profileGet', name: name });
    });
  }
  var lookupCache = {};
  var proofMsg = function (context, challenge, name, ts) { return 'gv-game|' + context + '|' + challenge + '|' + name + '|' + ts; };

  async function prove(challenge, context) {
    if (!st.kp || !st.name) return null;
    var t = Date.now();
    var s = ED.hex(await ED.sign(st.kp, proofMsg(context, challenge, st.name, t)));
    return { n: st.name, k: st.pub, t: t, s: s };
  }
  async function check(proof, challenge, context) {
    try {
      if (!proof || typeof proof.n !== 'string' || typeof proof.k !== 'string' || typeof proof.s !== 'string' || typeof proof.t !== 'number') return { ok: false, reason: 'none' };
      if (Math.abs(Date.now() - proof.t) > 5 * 60000) return { ok: false, reason: 'stale' };
      if (!(await ED.verify(proof.k, proofMsg(context, challenge, proof.n, proof.t), proof.s))) return { ok: false, reason: 'bad-signature' };
      if (!st.ready) return { ok: false, reason: 'offline', name: proof.n };
      var pub = await lookupPub(proof.n);
      if (!pub) return { ok: false, reason: 'unknown', name: proof.n };
      if (pub !== proof.k) return { ok: false, reason: 'impostor', name: proof.n };
      return { ok: true, name: proof.n };
    } catch (e) { return { ok: false, reason: 'error' }; }
  }

  // ---- people met in games ----
  function recent() { try { return JSON.parse(store.get('met') || '[]'); } catch (e) { return []; } }
  function noteMet(name, game) {
    name = String(name || '').slice(0, 24);
    if (!name || name === st.name) return;
    var list = recent().filter(function (r) { return r.name !== name; });
    list.unshift({ name: name, game: String(game || '').slice(0, 40), at: Date.now() });
    store.set('met', JSON.stringify(list.slice(0, 40)));
    emit('met');
  }

  function friendState(name) {
    if (!name) return 'none';
    if (name === st.name) return 'self';
    if (st.friends.some(function (f) { return f.name === name; })) return 'friend';
    if (st.incoming.some(function (f) { return f.name === name; })) return 'incoming';
    if (st.outgoing.some(function (f) { return f.name === name; })) return 'outgoing';
    return 'none';
  }

  // Can this browser reach a Grapevine server at all? (The launcher offers "play without an account" when it cannot,
  // so a server that is down never locks everybody out of the games.)
  // is THIS device banned? Asked the moment the launcher loads, account or not (the server answers a 'probe' hello and hangs up)
  function banCheck() {
    return new Promise(function (resolve) {
      var i = 0, done = false;
      function finish(v) { if (!done) { done = true; resolve(v); } }
      function next() {
        if (done) return;
        if (i >= CFG.archives.length) return finish(null);
        var id = CFG.archives[i++], c, t;
        try { c = GVLink.connect(id, { shards: CFG.shards, relays: CFG.relays, pinned: CFG.pinned[id] || '', verify: function (p, m, g) { return ED.verify(p, m, g); } }); }
        catch (e) { return next(); }
        t = setTimeout(function () { try { c.close(); } catch (e) {} next(); }, 15000);
        c.on('data', function (m) {
          if (!m || done) return;
          if (m.type === 'challenge') { try { c.send({ type: 'hello', probe: 1, dev: devId() }); } catch (e) {} }
          else if (m.type === 'probe') { clearTimeout(t); try { c.close(); } catch (e) {} if (m.gamesDown && typeof m.gamesDown === 'object') emit('gamesDown', m.gamesDown); finish({ banned: !!m.banned, text: m.text || '' }); }
        });
        // (a link races several routes and reports a close for each loser: give the answer a moment before moving on)
        var moved = false; c.on('close', function () { setTimeout(function () { if (!done && !moved) { moved = true; clearTimeout(t); next(); } }, 2500); });
      }
      next();
    });
  }
  function probe() {
    return new Promise(function (resolve) {
      var i = 0, done = false;
      function next() {
        if (done) return;
        if (i >= CFG.archives.length) { done = true; return resolve(false); }
        var id = CFG.archives[i++], c, t;
        try { c = GVLink.connect(id, { shards: CFG.shards, relays: CFG.relays, pinned: CFG.pinned[id] || '', verify: function (p, m, g) { return ED.verify(p, m, g); } }); }
        catch (e) { return next(); }
        t = setTimeout(function () { try { c.close(); } catch (e) {} next(); }, 15000);
        c.on('open', function () { clearTimeout(t); if (!done) { done = true; try { c.close(); } catch (e) {} resolve(true); } });
        c.on('close', function () { clearTimeout(t); next(); });
      }
      next();
    });
  }

  // ---- the move to our own server (Account tab button; gv/ui.js shows the screen) ----
  // Our server signs in to the old one as you: it sends us the old server's sign-in text, we check that is all it is
  // and sign it (the recovery key never leaves this page), and it copies everything over itself.
  function moveAvailable() { return hasNext() && !onNext() && st.ready && !!st.kp; }
  function movedCheck() {
    // another device already moved this account: the old server's sync brought the note down
    if (!hasNext() || onNext()) return;
    var n = null; try { n = JSON.parse(localStorage.getItem('hgq:gvMoved') || 'null'); } catch (e) {}
    if (!n || n.to !== CFG.next.archive) return;
    setEndpoint('next'); drop(); setStatus('connecting', 'Moving to the new server...'); connect();
    emit('moved', { auto: true }); emit('change');
  }
  function moveRun(onStep) {
    if (!moveAvailable()) return Promise.reject(new Error(onNext() ? 'You are already on the new server.' : 'Sign in first.'));
    var step = function (m) { try { onStep && onStep(m); } catch (e) {} };
    return (async function () {
      step({ step: 'sync' });
      try { if (!sy.running) await syncRun(); } catch (e) {}            // every last save onto the old server first
      await st.kpP;
      var n = CFG.next, oldIds = OLD.archives;
      // the new server signs in to the old one as this player: free this device's place there (the old server allows
      // only a few at once, and would close one of this player's other ones instead). Back on it if the move fails.
      drop(); setStatus('connecting', 'Moving to the new server...');
      return await new Promise(function (resolve, reject) {
        var c, done = false, t = setTimeout(function () { fin(new Error('The new server did not answer. Try again in a minute.')); }, 240000);
        function fin(err, val) { if (done) return; done = true; clearTimeout(t); try { c.close(); } catch (e) {} if (err) { if (!st.conn && !onNext()) connect(); reject(err); } else resolve(val); }
        try { c = GVLink.connect(n.archive, { shards: n.shards || 4, relays: n.relays || OLD.relays, pinned: n.pub, verify: function (p, m, g) { return ED.verify(p, m, g); } }); }
        catch (e) { return fin(e); }
        c.on('close', function (why) { setTimeout(function () { fin(new Error('Lost the new server (' + why + '). Nothing changed: try again.')); }, 2500); });
        c.on('data', async function (m) {
          if (!m || done) return;
          try {
            if (m.type === 'challenge') {
              var ok = m.serverPub === n.pub && await ED.verify(m.serverPub, 'gv-challenge|' + m.nonce + '|' + c.pid, m.sig);
              if (!ok) return fin(new Error('The new server could not prove who it is.'));
              var cn = randHex(16);
              var sig = ED.hex(await ED.sign(st.kp, 'gv-login|' + n.archive + '|' + m.nonce + '|' + c.pid + '|' + cn));
              step({ step: 'connect' });
              c.send({ type: 'moveStart', userId: st.userId, pub: st.pub, sig: sig, cnonce: cn });
            } else if (m.type === 'moveSign') {
              // sign only a sign-in to the old server, nothing else
              var txt = String(m.text || ''), good = oldIds.some(function (id) { return txt.indexOf('gv-login|' + id + '|') === 0 && txt.split('|').length === 5; });
              if (!good) return fin(new Error('The new server asked for something it should not. Nothing was signed.'));
              c.send({ type: 'moveSig', sig: ED.hex(await ED.sign(st.kp, txt)) });
            } else if (m.type === 'moveStep') step(m);
            else if (m.type === 'moveDone') {
              if (!m.ok) return fin(new Error(m.err || 'The move did not work. Nothing changed.'));
              try { localStorage.setItem('hgq:gvMoved', JSON.stringify({ to: n.archive, at: Date.now() })); } catch (e) {}
              setEndpoint('next'); drop(); connect();
              emit('moved', { auto: false, summary: m.summary }); emit('change');
              fin(null, m.summary || {});
            }
          } catch (e) { fin(e); }
        });
      });
    })();
  }

  window.HGGrapevine = {
    probe: probe,
    banCheck: banCheck,
    version: 1,
    config: CFG,
    me: function () { return st.name ? { name: st.name, userId: st.userId, pub: st.pub, status: st.status } : null; },
    status: function () { return { status: st.status, text: st.text, via: st.conn && st.conn.open ? (st.conn.direct ? 'direct' : 'relay') : '' }; },
    online: function () { return st.ready; },
    // the launcher's achievements summary for the profile card ({ n, of, pts, show: [{ g, n, i }] }); sent now and after reconnects
    setAchievements: function (a) { var j = JSON.stringify(a); if (j === st.achJ) return; st.achJ = j; st.ach = a; if (st.ready) send({ type: 'achSet', ach: a }); },
    friends: function () { return { friends: st.friends.slice(), incoming: st.incoming.slice(), outgoing: st.outgoing.slice(), loaded: st.haveFriends }; },
    friendState: friendState,
    addFriend: function (n) { return friendOp('friendRequest', n); },
    acceptFriend: function (n) { return friendOp('friendAccept', n); },
    declineFriend: function (n) { return friendOp('friendDecline', n); },
    removeFriend: function (n) { return friendOp('friendRemove', n); },
    newKey: newKey,
    signIn: signIn, signUp: signUp, signOut: signOut, resume: resume,
    // the move to our own server: available() -> bool, run(onStep) -> Promise<summary>, server() -> 'old' | 'new' | ''
    move: { available: moveAvailable, run: moveRun, server: function () { return hasNext() ? (onNext() ? 'new' : 'old') : ''; },
      // the Grapevine tab follows: {archive, pub, shards} of the new server once this device moved, else null
      tab: function () { return onNext() ? { archive: CFG.next.archive, pub: CFG.next.pub, shards: CFG.next.shards || 4 } : null; } },
    key: function () { return st.key; },
    newChallenge: function () { return randHex(12); },
    prove: prove, check: check,
    recent: recent, noteMet: noteMet,
    on: on, off: off,
    ready: function () { return readyP; },
    sync: {
      run: function () { return syncRun(); },
      // Older copies this device kept when the account's copy replaced them (hgv:bak:<key>), where the older one has
      // clearly more progress: a way back after progress was lost. A copy kept for another account is never offered.
      backups: function () {
        var out = [];
        try { for (var i = 0; i < localStorage.length; i++) { var bk = localStorage.key(i); if (!bk || bk.indexOf('hgv:bak:') !== 0) continue;
          var k = bk.slice(8), was = localStorage.getItem(bk), now = localStorage.getItem(k), who = localStorage.getItem('hgv:bakfor:' + k);
          if (!GAME_KEYS.test(k) || !was || (who && who !== st.userId)) continue;
          if (now == null || now === '' || saveLess(k, now, was)) out.push({ k: k, bytes: was.length, nowBytes: now ? now.length : 0, mine: !!who });
        } } catch (e) {}
        return out;
      },
      restore: function (keys) {
        (keys || []).forEach(function (k) { try { var v = localStorage.getItem('hgv:bak:' + k); if (v && GAME_KEYS.test(k)) localStorage.setItem(k, v); } catch (e) {} });
        return syncRun();
      },
      status: function () { return { state: sy.state, text: sy.text, at: sy.at, n: sy.n, synced: sy.synced }; },
      // resolves true once this visit has loaded the account's saves, false after `ms` (or at once when there is no connection to wait for)
      // what this device holds and what the account holds, key by key (the Saves tab shows it, so a problem can be seen)
      inspect: function () {
        var local = eligible().map(function (k) { var v = localStorage.getItem(k) || ''; return { k: k, bytes: v.length, big: v.length > SAVE_MAX }; });
        if (!st.ready) return Promise.resolve({ local: local, cloud: null });
        return rpc({ type: 'savesList' }, 'saves').then(function (m) { return { local: local, cloud: (m.items || []).map(function (it) { return { k: it.k, bytes: it.bytes, at: it.at }; }) }; });
      },
      whenSynced: function (ms) {
        return new Promise(function (res) {
          if (sy.synced) return res(true);
          if (st.status !== 'connecting' && st.status !== 'online') return res(false);
          var off = function () {}, t = setTimeout(function () { off(); res(false); }, ms || 25000);
          off = on('sync', function () {
            if (sy.synced) { clearTimeout(t); off(); res(true); }
            else if (sy.state === 'error') { clearTimeout(t); off(); res(false); }   // a sync that failed: do not hold the game for it
          });
          if (st.status === 'online' && st.ready && !sy.running) syncRun().catch(function () {});
        });
      },
      // resolves when the first sync after sign-in is done, or after `ms`, so a game is not launched before it
      first: function (ms) { return Promise.race([sy.first || Promise.resolve(), new Promise(function (r) { setTimeout(r, ms || 2500); })]); },
      setGameOpen: function (open) { sy.open = !!open; if (!open) st.evoFn = null; if (!open && st.ready) syncRun().catch(function () {}); }
    },
    timeline: function () { return { at: tl.at, archive: tl.archive, steps: tl.steps.slice(), total: tl.steps.length ? tl.steps[tl.steps.length - 1][1] : 0 }; },
    diagnose: function () { return GVLink.diagnose({ relays: CFG.relays }); },
    // ---- open parties (public, or on your Wi-Fi), and what your friends are playing ----
    // Beat Lab's shared songs (Grapevine 083-songs.js): share({ name, data, post }) -> { ok, code, err }; get(code) -> { ok, name, by, at, data, err }
    songs: {
      share: function (o) { o = o || {}; return st.ready ? rpc0({ type: 'songShare', name: String(o.name || 'Untitled').slice(0, 60), data: String(o.data || ''), post: !!o.post }, 'song') : Promise.resolve({ ok: false, err: 'Sign in to the launcher to share songs.' }); },
      get: function (code) { return st.ready ? rpc0({ type: 'songGet', code: String(code || '') }, 'song') : Promise.resolve({ ok: false, err: 'Sign in to the launcher to open shared songs.' }); }
    },
    // Evolve (the game calls this through parent): ready() = this server can trade; call('evoOffer', {...}) -> its answer;
    // listen(fn) hears what other players do (offers, the live table). See server/handlers/58-evolve.js for every message.
    evolve: {
      ready: function () { return has('evotrade'); },
      call: function (type, o) {
        if (!/^evo(Get|Claim|Fuse|Hatch|Offer|Answer|Board|Post|Take|Live|Npc|Admin)$/.test(type)) return Promise.reject(new Error('Unknown.'));
        return has('evotrade') ? rpc0(Object.assign({}, o || {}, { type: type }), type === 'evoBoard' || type === 'evoAdmin' ? type : 'evo') : Promise.reject(new Error('server'));
      },
      listen: function (fn) { st.evoFn = typeof fn === 'function' ? fn : null; }
    },
    // FlipFrame (the game calls this through parent): call(op, {...}) -> the server's answer; at most 6 a second, one after
    // another, so an upload in pieces never meets the limit. listen(fn): changes to the shared project that is open.
    flipframe: {
      ready: function () { return has('flipframe'); },
      call: function (op, o) {
        if (!has('flipframe')) return Promise.reject(new Error('server'));
        var rid = 'f' + (st.ffN = (st.ffN || 0) + 1) + randHex(3), gap = (st.ffAt || 0) + 165 - Date.now(); st.ffAt = Math.max(Date.now(), (st.ffAt || 0) + 165);
        return wait(Math.max(0, gap)).then(function () { return rpc0(Object.assign({}, o || {}, { type: 'ff', op: String(op), rid: rid }), 'ff:' + rid); });
      },
      listen: function (fn) { st.ffFn = typeof fn === 'function' ? fn : null; }
    },
    // the Calendar tab's linked calendars: the server fetches a Google/iCloud .ics link (browsers cannot: CORS) and returns
    // its text. Sent only to a server that says it can (welcome feats), so an older server never sees an unknown request.
    // who the admins are (null on a server that does not say): { owner: [names], admins: [names] }
    staff: function () { return st.staff || null; },
    // likes and dislikes on games, Taco Points, the weekly tacos: sent only to a server that has them (feats)
    has: has,
    // the owner's official chats (server: 80-convs.js): op 'list' | 'add' | 'set' | 'order' | 'remove' | 'restore' | 'erase' | 'clear' | 'feeds'
    gameShut: function (op, o) { return has('shutdown') ? rpc0(Object.assign({}, o || {}, { type: 'gameShut', op: String(op) }), 'gameShut') : Promise.reject(new Error('The chat server needs its next update before this works.')); },
    official: function (op, o) { return has('official') ? rpc0(Object.assign({}, o || {}, { type: 'officialAdmin', op: String(op) }), 'officialAdmin') : Promise.reject(new Error('The chat server needs its next update before this works.')); },
    // the owner's repair of the boards the server keeps itself: op 'look' | 'apply'; answers come as 'lbFix' events ({ step } while it works, then { ok, ... })
    lbFix: function (op, o) { if (!has('lbfix')) return false; st.lbFixAt = op === 'look' ? Date.now() : 0; send(Object.assign({}, o || {}, { type: 'lbFix', op: String(op) })); return true; },
    votes: {
      state: function () { return st.votes || null; },
      get: function () { return has('votes') ? rpc0({ type: 'votesGet' }, 'votes') : Promise.reject(new Error('server')); },
      vote: function (game, v) { return has('votes') ? rpc0({ type: 'gameVote', game: String(game || '').slice(0, 48), v: v }, 'votes') : Promise.reject(new Error('server')); }
    },
    gp: {
      state: function () { return st.gp || null; },
      get: function () { return has('gp') ? rpc0({ type: 'gpGet' }, 'gp') : Promise.reject(new Error('server')); },
      // a ranked result from a game: res 'win' | 'loss' | 'draw', opp = the opponent's rating (a bot's strength)
      result: function (game, res, opp) { if (has('gp')) paced({ type: 'gpResult', game: String(game || ''), res: String(res || ''), opp: Number(opp) || 0 }); },
      boost: function (n) { return has('gp') ? rpc0({ type: 'gpBoost', n: n }, 'gp') : Promise.reject(new Error('server')); }
    },
    pass: {
      state: function () { return st.pass || null; },
      get: function () { return has('pass') ? rpc0({ type: 'passGet' }, 'pass') : Promise.reject(new Error('server')); },
      buy: function () { return has('pass') ? rpc0({ type: 'passBuy' }, 'pass') : Promise.reject(new Error('server')); },
      xmas: function () { return has('xmas') ? rpc0({ type: 'xmasClaim' }, 'pass') : Promise.reject(new Error('server')); }
    },
    week: function () { return has('week') ? rpc0({ type: 'weekGet' }, 'week') : Promise.reject(new Error('server')); },
    cal: {
      can: function () { return !!(st.ready && st.feats && st.feats.indexOf('calIcs') >= 0); },
      ics: function (url) {
        if (!st.ready) return Promise.reject(new Error('Not connected to Grapevine.'));
        if (!(st.feats && st.feats.indexOf('calIcs') >= 0)) return Promise.reject(new Error('server'));
        var rid = Math.random().toString(36).slice(2, 10);
        return rpc({ type: 'calIcs', url: String(url || '').slice(0, 2000), rid: rid }, 'cal:' + rid);
      }
    },
    party: {
      open: function (o) { if (st.ready) send({ type: 'partyOpen', game: o.game, code: String(o.code), n: o.n || 1, max: o.max || 10, pub: o.pub !== false, net: o.net || null, mode: o.mode || null }); },
      close: function (code) { if (st.ready) send({ type: 'partyClose', code: String(code) }); },
      list: function (net, game) { return st.ready ? rpc({ type: 'partyList', net: net || null, game: game || null }, 'parties') : Promise.reject(new Error('Not connected to Grapevine.')); },
      activity: function (game, code, gid, where) { if (st.ready) send({ type: 'activity', game: game || null, code: code || null, gid: gid || null, where: where || null }); },
      friends: function () { return st.ready ? rpc({ type: 'friendsActivity' }, 'factivity') : Promise.reject(new Error('Not connected to Grapevine.')); },
      // the Activity page: players per day, most played games, who is playing what right now (Grapevine 082-stats.js)
      stats: function () { return st.ready ? rpc0({ type: 'statsGet' }, 'stats') : Promise.reject(new Error('Not connected to Grapevine.')); },
      // the game chat (temporary, over a running game): join a room (null leaves) and say something in it
      chatRoom: function (room) { st.gchatRoom = room || null; if (st.ready) send({ type: 'gchatJoin', room: room || undefined }); },
      liveRoom: function (code, host) { if (st.ready) send(code ? { type: 'liveJoin', code: String(code), host: host ? 1 : undefined } : { type: 'liveLeave' }); },
      liveSay: function (text) { text = String(text || '').trim(); if (!st.ready || !text) return false; send({ type: 'liveSay', text: text.slice(0, 300) }); return true; },
      liveMute: function (uid, on) { if (st.ready) send({ type: 'liveMute', uid: String(uid), on: on ? 1 : 0 }); },
      chatSay: function (room, text) { if (!st.ready || !room) return false; text = String(text || '').trim(); if (!text) return false; send({ type: 'gchatSay', room: room, text: text.slice(0, 300) }); return true; },
      // the multiplayer bonus: ask for it (an 'mpBonus' event answers, and comes by itself every minute while you play with people)
      bonus: function () { if (st.ready) send({ type: 'mpStatus' }); return st.mpBonus || null; }
    },
    // ---- tacos, the shop, profiles on show, leaderboards ----
    eco: {
      state: function () { return st.eco || null; },
      catalog: function () { return st.cat || null; },
      buys: function () { return st.buys || {}; },
      refresh: function (cat) { if (st.ready) send({ type: 'eco', cat: !!cat || !st.cat }); },
      buy: function (id) { if (st.ready) send({ type: 'ecoBuy', id: id }); },
      equip: function (slot, id, img) { if (st.ready) send({ type: 'ecoEquip', slot: slot, id: id || null, img: img || null }); },
      claim: function (kind, id, n) { if (st.ready) paced({ type: 'ecoClaim', kind: kind, id: id || null, n: n || 0 }); },
      play: function (game, active) { if (st.ready) send({ type: 'play', game: String(game || '').slice(0, 40), active: !!active }); },
      slur: function () { if (st.ready) send({ type: 'slur' }); },
      gift: function (name, n) { if (st.ready) send({ type: 'ecoGift', name: name, n: n }); },
      crate: function () { if (st.ready) send({ type: 'ecoCrate' }); },
      admin: function (op, name, id, n, text) { if (st.ready) send({ type: 'ecoAdmin', op: op, name: name, id: id || null, n: n || 0, text: text || null }); },
      lbSubmit: function (board, s, d) { if (st.ready && isFinite(s)) paced({ type: 'lbSubmit', board: board, s: s, d: d || null }); },
      // every board in one frame; resolves with { best: { board: what the server holds for you } }
      lbBatch: function (items) {
        if (!st.ready) return Promise.reject(new Error('Not connected to Grapevine.'));
        var parts = []; for (var i = 0; i < items.length; i += 80) parts.push(items.slice(i, i + 80));
        return parts.reduce(function (p, part, n) { return p.then(function (acc) { return (n ? new Promise(function (r) { setTimeout(r, 1500); }) : Promise.resolve()).then(function () { var go = function () { return rpc({ type: 'lbBatch', items: part }, 'lbAck'); }; return go().catch(function () { return new Promise(function (r) { setTimeout(r, 3000); }).then(go); }); }).then(function (m) { Object.assign(acc.best, (m && m.best) || {}); return acc; }); }); }, Promise.resolve({ best: {} }));
      },
      lbLeave: function (board) { if (st.ready) paced({ type: 'lbLeave', board: board }); },
      lbGet: function (board) { return st.ready ? rpc0({ type: 'lbGet', board: board }, 'lb:' + board) : Promise.reject(new Error('Not connected to Grapevine.')); },
      // reports (grapevine 078-reports.js): tell the admins about a player, a message, a bug. r = { kind, who, game, why, text, msgId }
      report: function (r) {
        if (!st.ready) return Promise.reject(new Error('Not connected to Grapevine.'));
        return rpc0(Object.assign({ type: 'report' }, r), 'report').then(function (m) { if (!m.ok) throw new Error(m.err || 'That did not send.'); return m; });
      },
      // admins: the inbox. op = 'list' | 'close' | 'reopen' | 'note'
      acctLook: function (name) { return st.ready ? rpc0({ type: 'acctLook', name: String(name || '') }, 'acctLook') : Promise.reject(new Error('Not connected to Grapevine.')); },
      savesAdminGet: function (name, keys) { return st.ready ? rpc0({ type: 'savesAdminGet', name: String(name || ''), keys: keys || [] }, 'acctLook') : Promise.reject(new Error('Not connected to Grapevine.')); },
      savesAdminPut: function (name, items, freeze) { return st.ready ? rpc0({ type: 'savesAdminPut', name: String(name || ''), items: items || [], freeze: freeze || null }, 'acctLook') : Promise.reject(new Error('Not connected to Grapevine.')); },
      savesRestore: function (name, keys) { return st.ready ? rpc0({ type: 'savesRestore', name: String(name || ''), keys: keys || null }, 'acctLook') : Promise.reject(new Error('Not connected to Grapevine.')); },
      permsAdmin: function (op, name, perms, block, lim) { return st.ready ? rpc0({ type: 'permsAdmin', op: op, name: name || null, perms: perms || null, block: block || null, lim: lim || null }, 'permsAdmin') : Promise.reject(new Error('Not connected to Grapevine.')); },
      lbAdmin: function (op, name, prefix) { return st.ready ? rpc0({ type: 'lbAdmin', op: op, name: String(name || ''), prefix: prefix || null }, 'lbAdmin') : Promise.reject(new Error('Not connected to Grapevine.')); },
      // admins: the moderation tools (op: list, warn, mute, slow, nick, uwu, caps, backwards, mime, pirate, clown, bonk, shame, clear, tempban, ban, unban)
      mod: function (op, name, o) { o = o || {}; return st.ready ? rpc0({ type: 'smod', op: String(op), name: name ? String(name) : undefined, mins: o.mins, secs: o.secs, text: o.text ? String(o.text) : undefined, announce: !!o.announce }, 'smod') : Promise.reject(new Error('Not connected to Grapevine.')); },
      nickSet: function (nick) { return st.ready ? rpc0({ type: 'nickSet', nick: String(nick || '') }, 'nickSet').then(function (r) { delete st.cos[st.userId]; return r; }) : Promise.reject(new Error('Not connected to Grapevine.')); },
      tagSet: function (tag, on) { return st.ready ? rpc0({ type: 'tagSet', tag: tag, on: !!on }, 'tagSet').then(function (r) { delete st.cos[st.userId]; return r; }) : Promise.reject(new Error('Not connected to Grapevine.')); },
      adminInfo: function () { return has('info') ? rpc0({ type: 'adminInfo' }, 'adminInfo') : Promise.reject(new Error('The server does not have the Info tab yet (it needs the next update).')); },
      dbOut: function () { return st.ready ? rpc0({ type: 'dbOut' }, 'dbOut') : Promise.reject(new Error('Not connected to Grapevine.')); },
      reportResolve: function (id, act, o) { o = o || {}; return st.ready ? rpc0({ type: 'reportAdmin', op: 'resolve', id: String(id), act: String(act || 'dismiss'), mins: o.mins || undefined, name: o.name ? String(o.name).slice(0, 64) : undefined, reason: o.reason ? String(o.reason).slice(0, 200) : null, note: o.note ? String(o.note).slice(0, 300) : null }, 'reports') : Promise.reject(new Error('Not connected to Grapevine.')); },
      reports: function (op, id, note) { return st.ready ? rpc0({ type: 'reportAdmin', op: op || 'list', id: id || null, note: note || null }, 'reports') : Promise.reject(new Error('Not connected to Grapevine.')); },
      // the casino (grapevine 077-casino.js): every bet is a question to the server. Resolves with its answer
      // ({ bal: { chips, tacos }, r: result, now }), rejects with the server's words. Live tables arrive as 'casino' events.
      casino: function (op, a) {
        if (!st.ready) return Promise.reject(new Error('Not connected to Grapevine.'));
        var rid = randHex(6);
        return rpc0({ type: 'casino', op: String(op), rid: rid, a: a || {} }, 'cas:' + rid).then(function (m) { if (!m.ok) { var e = new Error(tacoWords(m.err) || 'The casino said no.'); e.casino = true; throw e; } return m; });
      },
      // what other people wear: cached for 10 minutes, fetched in one batch
      cos: function (ids) {
        var want = (ids || []).filter(function (u) { var c = st.cos[u]; return u && !(c && Date.now() - c.at < 600000); });
        if (want.length && st.ready) send({ type: 'cosGet', ids: want.slice(0, 60) });
        var out = {}; (ids || []).forEach(function (u) { if (st.cos[u]) out[u] = st.cos[u]; }); return out;
      }
    }
  };
  var readyP = Promise.resolve();
})();
