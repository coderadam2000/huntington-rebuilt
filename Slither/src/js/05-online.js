// ==========================================
// SLITHER 1.1 ONLINE: every human player joins the same arena (HGNet, the launcher's multiplayer).
//   Everyone tries the one public room code. If nobody is serving it, that player becomes the host; when the host
//   leaves, the next player to notice takes over (the snakes keep going: each player runs their own snake).
//   Each player runs their own snake and reports it to the host 10 times a second; the host runs the bots and sends one
//   snapshot of every snake to everyone. A snake dies when its owner says so ('d'), with the points its orbs go on.
//   The orbs on the floor are the same for everyone: a fixed field (cells seeded by position) plus death orbs with ids.
//   Eating one is told to the host, which tells everyone; an eaten floor orb grows back after a while.
// (Defined before 10-slither.js: only functions here touch the game, and they are called once it has loaded.)
// ==========================================
const ON = (function () {
    let CODE = '738465';                     // the public arena's room code (fixed: everyone meets there)
    try { const t = localStorage.getItem('hgq:slitherRoom'); if (/^\d{6}$/.test(t || '')) CODE = t; } catch (e) {}   // tests use their own room
    const CELL_O = 400, PER_CELL = 7, REGROW = 25000, SNAP_MS = 100, STALE = 3000, MAXP = 40;
    const st = { net: null, host: false, guest: false, myId: 0, state: 'off', name: '', snaps: new Map(), eatQ: [], eatOut: [], regrow: [], deathN: 0,
        stop: null, lastSnap: 0, lastSend: 0, field: false, tries: 0, lastEatSend: 0 };
    const live = () => st.host || st.guest;
    function getHG() {
        try { if (window.HGNet) return window.HGNet; } catch (e) {}
        try { if (window.parent && window.parent.HGNet) return window.parent.HGNet; } catch (e) {}
        return null;
    }
    function loadHG() {
        const have = getHG(); if (have) return Promise.resolve(have);
        return new Promise(res => {
            const s = document.createElement('script'); s.src = '../gv/vendor/hgnet.js';
            s.onload = () => res(getHG()); s.onerror = () => res(null); document.head.appendChild(s);
            setTimeout(() => res(getHG()), 6000);
        });
    }
    function setState(x) { st.state = x; const e = document.getElementById('sl-net'); if (e) e.innerHTML = statusText(); const b = document.getElementById('sl-play'); if (b && !W.on) b.textContent = label(); }
    function humans() { return W.snakes.filter(s => !s.dead && !s.bot).length; }
    function statusText() {
        if (st.state === 'off') return 'Offline: you play against bots.';
        if (st.state === 'connecting') return '🌐 Finding the online arena...';
        const n = Math.max(1, humans() + (W.on ? 0 : 1));
        return '🌐 Online arena · <b>' + n + '</b> player' + (n === 1 ? '' : 's') + ' here' + (st.host ? ' (you keep the bots running)' : '');
    }
    const label = () => live() ? 'Play online' : st.state === 'connecting' ? 'Play (connecting...)' : 'Play';
    // ---- the orb field: the same for everyone ----
    function seeded(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    function makeField() {
        W.orbs = W.orbs.filter(o => o.id && o.id[0] === 'd');
        const n = Math.ceil(R / CELL_O);
        for (let cx = -n; cx < n; cx++) for (let cy = -n; cy < n; cy++) {
            const r = seeded(cx * 7919 + cy * 104729 + 1);
            for (let i = 0; i < PER_CELL; i++) {
                const x = (cx + r()) * CELL_O, y = (cy + r()) * CELL_O, v = 1 + r() * 1.4, hue = Math.floor(r() * 360);
                if (x * x + y * y > (R - 40) * (R - 40)) continue;
                addOrb(x, y, v, `hsl(${hue},90%,62%)`, 'a' + cx + ',' + cy + ',' + i);
            }
        }
        st.field = true;
    }
    // an orb was eaten here (by my snake, or by one of my bots if I am the host)
    function ate(o) {
        st.eatOut.push(o.id);
        if (o.id[0] === 'a') st.regrow.push({ o, at: Date.now() + REGROW });
    }
    // someone else ate these
    function gone(ids) {
        const set = new Set(ids);
        for (const o of W.orbs) if (!o.eaten && set.has(o.id)) { o.eaten = 1; if (o.id[0] === 'a') st.regrow.push({ o, at: Date.now() + REGROW }); }
    }
    function orbTick() {
        const now = Date.now();
        if (st.regrow.length && st.regrow[0].at <= now) {
            const back = st.regrow.filter(r => r.at <= now); st.regrow = st.regrow.filter(r => r.at > now);
            for (const r of back) { r.o.eaten = 0; if (!W.orbs.includes(r.o)) W.orbs.push(r.o); }
        }
        // death orbs fade after a minute so the floor does not fill up
        if (W.orbs.length > 2600) { const cut = now - 60000; W.orbs = W.orbs.filter(o => !(o.id && o.id[0] === 'd' && o.at < cut)); }
        flushEats();
    }
    function flushEats() {
        const now = Date.now(); if (!st.eatOut.length || now - st.lastEatSend < 150 || !st.net) return;
        st.lastEatSend = now;
        const ids = st.eatOut.splice(0, 300);
        if (st.host) st.net.send('all', { t: 'e', ids }); else st.net.send('host', { t: 'e', ids });
    }
    // ---- deaths ----
    function died(s, by) {
        if (!st.net) return;
        const n = Math.min(s.pts.length, 80), each = Math.max(1, s.mass * .8 / n), p = [];
        for (let i = 0; i < n; i++) { const q = s.pts[Math.floor(i * s.pts.length / n)]; p.push(Math.round(q.x + rnd(-8, 8)), Math.round(q.y + rnd(-8, 8))); }
        const m = { t: 'd', id: s.nid, by: by ? by.nid || '' : '', bn: by ? by.name : '', k: s.skin, v: Math.round(each * 10) / 10, p, n: ++st.deathN };
        dropOrbs(m);
        st.net.send('all', m);
    }
    function dropOrbs(m) {
        const cols = SKINS[m.k] ? SKINS[m.k].c : ['#fff'], now = Date.now();
        for (let i = 0; i < m.p.length; i += 2) { const o = addOrb(m.p[i], m.p[i + 1], m.v, cols[(i / 2) % cols.length], 'd' + m.id + '.' + m.n + '.' + i); o.at = now; }
    }
    function onDie(m) {
        const s = W.snakes.find(x => x.nid === m.id && x.remote);
        dropOrbs(m);
        if (s) { s.dead = true; W.snakes = W.snakes.filter(x => x !== s); }
        const by = m.by && W.snakes.find(x => x.nid === m.by && !x.remote);   // my snake or my bot got the kill
        if (by) { by.kills++; if (by === W.me) { W.kills++; SV.kills++; save(); tone(880, .18, 'triangle', 1320); } }
    }
    // ---- other snakes: drawn from their owner's reports ----
    function myNid() { return 'p' + st.myId + '.' + st.name.length + Math.floor(Math.random() * 1e6); }
    function snakeOf(e) {
        let s = W.snakes.find(x => x.nid === e[0]);
        if (s && !s.remote) return null;            // that is mine
        if (!s) { s = mkSnake(e[7] || '...', e[1], e[2], e[6] || 0, e[0][0] === 'b'); s.nid = e[0]; s.remote = true; s.pts = [{ x: e[1], y: e[2] }]; W.snakes.push(s); }
        return s;
    }
    function applySnap(list) {
        const now = performance.now();
        for (const e of list) {
            const s = snakeOf(e); if (!s) continue;
            s.sx = e[1]; s.sy = e[2]; s.a = s.ta = e[3] / 100; s.mass = e[4] / 10; s.boost = !!e[5]; s.skin = e[6] || 0; if (e[7]) s.name = e[7]; s.seen = now; s.sAt = now;
        }
        W.snakes = W.snakes.filter(s => !s.remote || now - (s.seen || 0) < STALE);
    }
    // a remote snake: slide toward where its owner says it is, a little ahead in time, and let the body follow
    function remoteStep(s, dt) {
        const h = s.pts[0], v = s.boost ? BOOST_V : BASE_V, ahead = Math.min(.25, (performance.now() - (s.sAt || 0)) / 1000);
        const tx = s.sx + Math.cos(s.a) * v * ahead, ty = s.sy + Math.sin(s.a) * v * ahead;
        const k = Math.min(1, dt * 10), nx = h.x + (tx - h.x) * k, ny = h.y + (ty - h.y) * k;
        if (Math.hypot(tx - h.x, ty - h.y) > 600) { s.pts = [{ x: tx, y: ty }]; return; }   // too far behind: jump
        follow(s, nx, ny);
    }
    const ent = (s) => [s.nid, Math.round(s.pts[0].x), Math.round(s.pts[0].y), Math.round(s.a * 100), Math.round(s.mass * 10), s.boost && s.mass > 12 ? 1 : 0, s.skin, s.name];
    // the host's snapshot: my snake, my bots, and every player's last report
    function hostSnap() {
        const list = [];
        for (const s of W.snakes) {
            if (s.dead) continue;
            if (!s.remote) list.push(ent(s));
            else if (s.sx !== undefined) list.push([s.nid, Math.round(s.sx), Math.round(s.sy), Math.round(s.a * 100), Math.round(s.mass * 10), s.boost ? 1 : 0, s.skin, s.name]);
        }
        st.net.send('all', { t: 's', l: list }, { fast: true });
    }
    // ---- connecting: join the public room, or open it ----
    function connect() {
        if (st.state === 'connecting') return;
        setState('connecting');
        loadHG().then(HG => {
            if (!HG) return setState('off');
            const net = HG.create({ game: 'slither' }); st.net = net; wire(net);
            net.join(CODE, { name: st.name || SV.name || 'Player' }).then(() => {
                st.guest = true; st.myId = net.id; afterLink();
            }, (e) => {
                if (st.net !== net) return;
                try { net.close(); } catch (x) {}
                st.net = null;
                if (e && e.code === 'not-found') return hostIt(HG);
                if (e && e.code === 'full') { setState('off'); return; }
                retry();
            });
        });
    }
    function hostIt(HG) {
        const net = HG.create({ game: 'slither' }); st.net = net; wire(net);
        net.host({ name: st.name || SV.name || 'Host', maxPlayers: MAXP, code: CODE, accept: () => true }).then((r) => {
            if (r.code !== CODE) { try { net.close(); } catch (x) {} st.net = null; return retry(); }   // someone else opened it first: join them
            st.host = true; st.myId = 0; afterLink();
            st.stop = HG.every(33, (ms) => { step(Math.min(.05, ms / 1000)); if (Date.now() - st.lastSnap >= SNAP_MS) { st.lastSnap = Date.now(); hostSnap(); } });
        }, () => { if (st.net === net) st.net = null; retry(); });
    }
    function retry() { st.host = st.guest = false; setState('connecting'); st.state = 'wait'; if (++st.tries > 6) return setState('off'); setTimeout(() => { st.state = 'off'; connect(); }, 800 + Math.random() * 2500); }
    function afterLink() {
        st.tries = 0;
        // bots from the offline demo go; the shared floor comes in
        W.snakes = W.snakes.filter(s => s === W.me || s.remote || (st.host && s.bot));
        if (!st.field) makeField();
        if (W.me) W.me.nid = W.me.nid || myNid();
        setState('on');
    }
    function lost() {
        if (st.stop) { try { st.stop(); } catch (e) {} st.stop = null; }
        st.net = null; st.host = st.guest = false;
        // the others vanish; my own snake keeps going while we find (or become) the new host
        W.snakes = W.snakes.filter(s => !s.remote);
        st.state = 'off'; setState('connecting'); st.state = 'off';
        setTimeout(connect, 300 + Math.random() * 2200);
    }
    function wire(net) {
        net.on('message', (peer, m) => {
            if (!m || typeof m !== 'object' || st.net !== net) return;
            if (m.t === 's' && st.guest) applySnap(m.l || []);
            else if (m.t === 'p' && st.host && Array.isArray(m.e)) applySnap([m.e]);
            else if (m.t === 'e' && Array.isArray(m.ids)) { gone(m.ids); if (st.host) { st.eatOut.push(...m.ids.slice(0, 300)); } }
            else if (m.t === 'd' && m.id && Array.isArray(m.p)) onDie(m);
        });
        net.on('closed', () => { if (st.net === net) lost(); });
        net.on('join', () => setState('on'));
        net.on('leave', () => setTimeout(() => setState('on'), 50));
    }
    // a player's own snake, 10 times a second (the host puts its own in the snapshot)
    setInterval(() => {
        if (!st.guest || !st.net || !W.me || W.me.dead || !W.on) return;
        st.net.send('host', { t: 'p', e: ent(W.me) }, { fast: true });
        flushEats();
    }, SNAP_MS);
    setInterval(() => { if (live() && !W.on) setState('on'); }, 2000);
    return {
        live, ate, died, orbTick, remoteStep, label, statusText, myNid,
        hostDrives: () => st.host && !!st.stop,
        botsWanted: () => st.host ? Math.max(6, 16 - humans()) : 0,
        wantName: (n) => { st.name = n; },
        start: () => { st.name = SV.name || ''; if (getHG() || /^https?:/.test(location.protocol)) connect(); },
        st
    };
})();
