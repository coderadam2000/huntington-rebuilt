// ==========================================
// DOOMSDAY 1.1: Doom City and 1v1 duels.
// Doom City is 160 x 160 m: a 4 x 4 grid of city lots between streets. Lots are buildings (walk in through the doors,
// climb the stairs to the roof; neighbouring roofs are joined by bridges), towers, plazas full of crates, parks and ruins.
// Jump pads by the buildings throw you onto the roofs. Meteors strike near you: get out of the red ring.
// The layout is seeded, so it is the same for both players in a duel.
// Duels: first to 10 kills on Doom City, against a bot or online (HGNet, a 6-digit room code). Each player decides
// their own hits and tells the other ('hit'); the one who dies says so ('dead') and comes back at a spawn point.
// ==========================================
function seededRnd(seed) { let a = seed | 0; return (lo, hi) => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return lo + ((t ^ t >>> 14) >>> 0) / 4294967296 * (hi - lo); }; }
const BOXG = new THREE.BoxGeometry(1, 1, 1);
function buildCity(W, A, wm, glow) {
    const r = seededRnd(2026), rk = seededRnd(5), roofM = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: .9, flatShading: true });
    const road = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 1 }), line = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const crateM = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: .9, flatShading: true }), carM = [0x7f1d1d, 0x1e3a8a, 0x3f6212, 0x52525b].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .6, metalness: .3 }));
    const winM = new THREE.MeshBasicMaterial({ color: 0xfde68a }), leafM = new THREE.MeshStandardMaterial({ color: 0x166534, flatShading: true }), trunkM = new THREE.MeshStandardMaterial({ color: 0x5b3a1e });
    const box = (x, y0, z, sx, sy, sz, m, solid) => { const b = new THREE.Mesh(BOXG, m); b.scale.set(sx, sy, sz); b.position.set(x, y0 + sy / 2, z); W.add(b); if (solid !== false) G.blocks.push({ x0: x - sx / 2, x1: x + sx / 2, z0: z - sz / 2, z1: z + sz / 2, y0: y0 > .01 ? y0 : 0, h: y0 + sy }); return b; };
    const LOT = 28, C = [-60, -20, 20, 60], H = 6;
    // streets: dark strips with dashed lines (no collision)
    for (const c of [-80, -40, 0, 40, 80]) {
        box(c, .01, 0, 10, .02, 160, road, false); box(0, .012, c, 160, .02, 10, road, false);
        for (let k = -76; k < 80; k += 8) { box(c, .03, k, .25, .02, 3, line, false); box(k, .031, c, 3, .02, .25, line, false); }
    }
    const kinds = [], bld = {};
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        const cx = C[i], cz = C[j], v = rk(0, 1);
        const kind = (i === 1 || i === 2) && (j === 1 || j === 2) ? (v < .6 ? 'building' : v < .85 ? 'plaza' : 'park') : v < .45 ? 'building' : v < .58 ? 'tower' : v < .76 ? 'plaza' : v < .9 ? 'ruin' : 'park';
        kinds.push(kind);
        if (kind === 'building') {
            const w = r(14, 20), d = 20, t = .6;
            for (const sz of [-1, 1]) {      // north and south walls, a door in the middle
                const z = cz + sz * d / 2, seg = (w - 3) / 2;
                box(cx - 1.5 - seg / 2, 0, z, seg, H, t, wm); box(cx + 1.5 + seg / 2, 0, z, seg, H, t, wm); box(cx, 3, z, 3, H - 3, t, wm);
            }
            box(cx - w / 2, 0, cz, t, H, d, wm); box(cx + w / 2, 0, cz, t, H, d, wm);
            box(cx, H - .4, cz, w + t, .4, d + t, roofM);
            box(cx, H, cz - d / 2, w + t, .9, .3, wm); box(cx - w / 2, H, cz, .3, .9, d, wm);        // a low wall on two roof edges
            for (let k = 0; k < 3; k++) box(cx - w / 2 - .05, 2.2, cz - 6 + k * 6, .1, 1.2, 2.2, winM, false);
            // stairs up the east side, from the south end
            for (let k = 0; k < 13; k++) box(cx + w / 2 + 1.55, 0, cz + d / 2 - .5 - k, 2.5, (k + 1) * .45, 1, wm);
            // a jump pad by the west wall
            const pm = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.1, .15, 16), new THREE.MeshBasicMaterial({ color: A.accent })); pm.position.set(cx - w / 2 - 2, .08, cz + 4); W.add(pm);
            G.pads.push({ x: cx - w / 2 - 2, z: cz + 4, y: 0, m: pm });
            // inside: a few crates for cover
            for (let k = 0; k < 3; k++) box(cx + r(-w / 2 + 2, w / 2 - 2), 0, cz + r(-6, 6), 1.4, 1.4, 1.4, crateM);
            bld[i + ',' + j] = { cx, cz, w, d };
        } else if (kind === 'tower') {
            const w = r(9, 13), h = r(16, 26);
            box(cx, 0, cz, w, h, w, wm);
            for (let y = 3; y < h - 2; y += 3.2) for (const s of [-1, 1]) { box(cx + s * (w / 2 + .03), y, cz, .06, 1.1, w * .8, winM, false); box(cx, y, cz + s * (w / 2 + .03), w * .8, 1.1, .06, winM, false); }
            box(cx, h, cz, 1.2, .6, 1.2, glow, false);
            for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + .6; box(cx + Math.cos(a) * (w / 2 + 4), 0, cz + Math.sin(a) * (w / 2 + 4), 1.6, 1.6, 1.6, crateM); }
        } else if (kind === 'plaza') {
            for (let k = 0; k < 9; k++) {
                const x = cx + r(-11, 11), z = cz + r(-11, 11), s = r(1.2, 2);
                box(x, 0, z, s, s, s, crateM); if (r(0, 1) < .35) box(x, s, z, s * .8, s * .8, s * .8, crateM);
            }
            for (let k = 0; k < 3; k++) { const hz = r(0, 1) < .5; box(cx + r(-8, 8), 0, cz + r(-8, 8), hz ? r(4, 7) : .5, 1, hz ? .5 : r(4, 7), wm); }
            box(cx, 0, cz, 3, .8, 3, glow);     // a glowing plinth in the middle
        } else if (kind === 'ruin') {
            for (let k = 0; k < 7; k++) { const hz = r(0, 1) < .5, len = r(3, 9); box(cx + r(-10, 10), 0, cz + r(-10, 10), hz ? len : .7, r(1.5, 4.5), hz ? .7 : len, wm); }
            for (let k = 0; k < 8; k++) box(cx + r(-12, 12), 0, cz + r(-12, 12), r(.6, 1.3), r(.3, .7), r(.6, 1.3), wm);
        } else {   // park
            for (let k = 0; k < 8; k++) {
                const x = cx + r(-11, 11), z = cz + r(-11, 11);
                box(x, 0, z, .5, 3, .5, trunkM);
                const f = new THREE.Mesh(new THREE.ConeGeometry(1.8, 3.6, 7), leafM); f.position.set(x, 4.2, z); W.add(f);
            }
            const ring = new THREE.Mesh(new THREE.TorusGeometry(2.4, .4, 6, 18), wm); ring.rotation.x = Math.PI / 2; ring.position.set(cx, .4, cz); W.add(ring);
            G.blocks.push({ x0: cx - 2.8, x1: cx + 2.8, z0: cz - 2.8, z1: cz + 2.8, h: .8 });
        }
    }
    // bridges between the roofs of neighbouring buildings (east-west), at their north ends
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) {
        const a = bld[i + ',' + j], b = bld[(i + 1) + ',' + j]; if (!a || !b) continue;
        const x0 = a.cx + a.w / 2, x1 = b.cx - b.w / 2, z = a.cz - a.d / 2 + 4.5;
        box((x0 + x1) / 2, H - .4, z, x1 - x0, .4, 3, roofM);
        box((x0 + x1) / 2, H, z - 1.6, x1 - x0, .8, .15, glow, false); box((x0 + x1) / 2, H, z + 1.6, x1 - x0, .8, .15, glow, false);
    }
    // wrecked cars and street lamps along the streets
    for (let k = 0; k < 14; k++) {
        const alongX = r(0, 1) < .5, lane = [-40, 0, 40][Math.floor(r(0, 3))] + r(-2, 2), at = r(-70, 70);
        const x = alongX ? at : lane, z = alongX ? lane : at; if (Math.hypot(x, z) < 8) continue;
        const m = carM[Math.floor(r(0, 4))], sx = alongX ? 4 : 2, sz = alongX ? 2 : 4;
        box(x, 0, z, sx, 1.1, sz, m); box(x, 1.1, z, sx * .55, .7, sz * .55, m);
    }
    const lampM = new THREE.MeshBasicMaterial({ color: 0xfff1c1 });
    for (const c of [-40, 0, 40]) for (let k = -70; k <= 70; k += 20) {
        box(c + 4.6, 0, k, .25, 4.5, .25, wm, false);
        const l = new THREE.Mesh(new THREE.SphereGeometry(.35, 8, 6), lampM); l.position.set(c + 4.6, 4.7, k); W.add(l);
    }
    G.cityKinds = kinds;
}
// ---- meteor strikes: a red ring, then a blast ----
function strikes(dt) {
    G.strikeT -= dt;
    if (G.strikeT <= 0) {
        G.strikeT = rnd(5, 10);
        let x = 0, z = 0, k = 0; do { x = clamp(P.x + rnd(-18, 18), -HALF + 3, HALF - 3); z = clamp(P.z + rnd(-18, 18), -HALF + 3, HALF - 3); } while (blocked(x, z, 1) && ++k < 30);
        const ring = new THREE.Mesh(new THREE.RingGeometry(3.6, 4.5, 28), new THREE.MeshBasicMaterial({ color: 0xff2020, transparent: true, opacity: .7, side: THREE.DoubleSide }));
        ring.rotation.x = -Math.PI / 2; ring.position.set(x, .06, z); G.world.add(ring);
        const rock = new THREE.Mesh(new THREE.SphereGeometry(.9, 7, 5), new THREE.MeshBasicMaterial({ color: 0xffa040 })); rock.position.set(x + 30, 60, z - 20); G.world.add(rock);
        G.strikes.push({ x, z, t: 1.8, ring, rock }); sfx('warn');
    }
    for (const s of G.strikes) {
        s.t -= dt; s.ring.material.opacity = .4 + Math.abs(Math.sin(s.t * 12)) * .5;
        const k = Math.max(0, s.t / 1.8); s.rock.position.set(s.x + 30 * k, 60 * k + .5, s.z - 20 * k);
        if (s.t <= 0) { G.world.remove(s.ring); G.world.remove(s.rock); boom(new THREE.Vector3(s.x, .5, s.z), 4.5, 0); for (const e of G.es) { const d = Math.hypot(e.x - s.x, e.z - s.z); if (d < 4.5) hurtE(e, 60); } }
    }
    G.strikes = G.strikes.filter(s => s.t > 0);
}

// ---- 1v1 duels ----
const CITY = ARENAS.findIndex(a => a.city);
const DUEL = { on: false, bot: false, net: null, host: false, code: '', me: 0, them: 0, target: 10, dead: 0, opp: null, lastSend: 0, oppName: 'Opponent', over: false, status: '' };
const SPAWNS = [[0, 4], [-60, -40], [60, 40], [-40, 60], [40, -60], [-80 + 4, 0], [76, 0], [0, -76], [0, 76]];
SV.duel = SV.duel || { w: 0, l: 0 };
function oppMesh(col) {
    const grp = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: col, roughness: .6, flatShading: true }), skin = new THREE.MeshStandardMaterial({ color: 0xf1c27d });
    const body = new THREE.Mesh(new THREE.BoxGeometry(.7, .9, .4), mat); body.position.y = 1.05; grp.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(.42, .42, .42), skin); head.position.y = 1.75; grp.add(head);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(.36, .1, .05), new THREE.MeshBasicMaterial({ color: 0x22d3ee })); visor.position.set(0, 1.78, .22); grp.add(visor);
    for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(.25, .6, .25), mat); leg.position.set(s * .18, .3, 0); grp.add(leg); const arm = new THREE.Mesh(new THREE.BoxGeometry(.18, .75, .18), mat); arm.position.set(s * .46, 1.05, 0); grp.add(arm); }
    const g2 = new THREE.Mesh(new THREE.BoxGeometry(.12, .12, .6), new THREE.MeshStandardMaterial({ color: 0x18181b })); g2.position.set(.46, 1.1, .35); grp.add(g2);
    return grp;
}
function spawnPoint(far) {
    let best = SPAWNS[0], bd = -1;
    for (const s of SPAWNS) { const d = far ? Math.hypot(s[0] - far.x, s[1] - far.z) : Math.random() * 100; if (d > bd && !blocked(s[0], s[1], 1, .5)) { bd = d; best = s; } }
    return best;
}
function duelStart(bot) {
    DUEL.on = true; DUEL.bot = bot; DUEL.me = DUEL.them = 0; DUEL.dead = 0; DUEL.over = false;
    begin(CITY, true);
    G.mode = 'duel';
    Object.assign(P, { hp: 100, ar: 0, have: [true, true, true, true], mag: [15, 6, 40, 4], res: [0, 18, 80, 6], w: 0 });
    const sp = DUEL.host || bot ? SPAWNS[1] : SPAWNS[2]; P.x = sp[0]; P.z = sp[1]; while (blocked(P.x, P.z, .5, .5)) P.x += 1.5;
    const o = DUEL.opp = { x: 0, y: 0, z: 0, yaw: 0, hp: 100, tx: 0, ty: 0, tz: 0, alive: true, m: oppMesh(bot ? 0xb91c1c : 0x2563eb), cd: 1, strafe: 1, seen: 0 };
    const os = bot || !DUEL.host ? SPAWNS[2] : SPAWNS[1]; o.x = o.tx = os[0]; o.z = o.tz = os[1]; while (blocked(o.x, o.z, .5, .5)) o.x = o.tx = o.x + 1.5;
    G.world.add(o.m);
    say(bot ? 'DUEL: FIRST TO ' + DUEL.target : 'DUEL VS ' + DUEL.oppName.toUpperCase(), 2.5);
}
function duelEnd(silent) {
    if (DUEL.net) { try { DUEL.net.send('all', { t: 'bye' }); } catch (e) {} setTimeout(((n) => () => { try { n.close(); } catch (e) {} })(DUEL.net), 300); }
    DUEL.net = null; DUEL.on = false; DUEL.host = false; G.mode = '';
    if (DUEL.opp && G.world) G.world.remove(DUEL.opp.m); DUEL.opp = null;
    if (!silent) mainMenu();
}
// is the opponent on this ray before `end`? returns the distance
function duelRay(o, d, end) {
    const q = DUEL.opp; if (!q || !q.alive) return 0;
    const cx = q.x - o.x, cy = q.y + 1 - o.y, cz = q.z - o.z, along = cx * d.x + cy * d.y + cz * d.z;
    if (along < 0 || along > end) return 0;
    const px = cx - d.x * along, py = cy - d.y * along, pz = cz - d.z * along;
    return px * px + py * py * .45 + pz * pz < .5 * .5 ? along : 0;
}
function duelNear(p, r) { const q = DUEL.opp; return q && q.alive && Math.hypot(q.x - p.x, q.y + 1 - p.y, q.z - p.z) < r; }
function duelBoom(p, r, dmg) { const q = DUEL.opp; if (!q || !q.alive) return; const d = Math.hypot(q.x - p.x, q.y + 1 - p.y, q.z - p.z); if (d < r + .5) duelHit(dmg * (1 - d / (r + .5)) * .6 + 10); }
function duelHit(dmg) {
    const q = DUEL.opp; if (!q || !q.alive) return;
    dmg = Math.round(dmg);
    if (DUEL.bot) { q.hp -= dmg; q.hit = .12; if (q.hp <= 0) oppDown(); }
    else if (DUEL.net) DUEL.net.send('all', { t: 'hit', d: dmg });
}
function oppDown() {
    const q = DUEL.opp; q.alive = false; q.m.visible = false; DUEL.me++; sfx('win'); say('+1  (' + DUEL.me + ' - ' + DUEL.them + ')', 1.5);
    if (DUEL.me >= DUEL.target) return duelOver(true);
    if (DUEL.bot) setTimeout(() => { if (!DUEL.on || !DUEL.opp) return; const s = spawnPoint(P); Object.assign(q, { x: s[0], z: s[1], y: 0, hp: 100, alive: true }); q.m.visible = true; }, 2500);
}
function duelDied() {
    if (DUEL.dead > 0 || DUEL.over) return;
    DUEL.dead = 2.5; DUEL.them++; sfx('die'); say('YOU DIED  (' + DUEL.me + ' - ' + DUEL.them + ')', 2.4);
    if (DUEL.net) DUEL.net.send('all', { t: 'dead' });
    if (DUEL.them >= DUEL.target) duelOver(false);
}
function duelOver(won) {
    DUEL.over = true; G.on = false; if (won) SV.duel.w++; else SV.duel.l++; save();
    document.exitPointerLock && document.exitPointerLock();
    const bot = DUEL.bot;
    menu(`<h1 style="font-size:64px">${won ? 'YOU WIN' : 'YOU LOST'}</h1><p>${DUEL.me} - ${DUEL.them} vs ${bot ? 'the bot' : esc(DUEL.oppName)} · duels won ${SV.duel.w}, lost ${SV.duel.l}</p>${bot ? '<button class="db" id="d-again">Rematch</button>' : ''}<button class="db alt" id="d-menu">Menu</button>`);
    if (bot) $('d-again').onclick = () => duelStart(true);
    $('d-menu').onclick = () => duelEnd();
}
function duelTop() { return `DUEL · ${DUEL.me} - ${DUEL.them}<small>first to ${DUEL.target} · ${DUEL.bot ? 'vs bot' : 'vs ' + esc(DUEL.oppName)}${DUEL.dead > 0 ? ' · back in ' + Math.ceil(DUEL.dead) : ''}</small>`; }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function duelStep(dt) {
    const q = DUEL.opp; if (!q) return;
    if (DUEL.dead > 0) { DUEL.dead -= dt; P.hp = 0; if (DUEL.dead <= 0 && !DUEL.over) { const s = spawnPoint(q); Object.assign(P, { x: s[0], z: s[1], y: 0, vy: 0, hp: 100, ar: 0 }); P.mag = [15, 6, 40, 4]; P.res = [0, 18, 80, 6]; } }
    if (DUEL.bot) botStep(q, dt);
    else { const k = Math.min(1, dt * 12); q.x += (q.tx - q.x) * k; q.y += (q.ty - q.y) * k; q.z += (q.tz - q.z) * k; }
    q.m.position.set(q.x, q.y, q.z); q.m.rotation.y = q.yaw;
    q.hit = (q.hit || 0) - dt; q.m.traverse(o => { if (o.material && o.material.emissive) o.material.emissive.setHex(q.hit > 0 ? 0x661111 : 0); });
    if (DUEL.net && performance.now() - DUEL.lastSend > 60) { DUEL.lastSend = performance.now(); DUEL.net.send('all', { t: 'p', x: +P.x.toFixed(2), y: +P.y.toFixed(2), z: +P.z.toFixed(2), a: +P.yaw.toFixed(2), al: DUEL.dead > 0 ? 0 : 1 }, { fast: true }); }
}
// the bot: keep 8-16 m away, strafe, shoot when it can see you
function botStep(q, dt) {
    if (!q.alive) return;
    const dx = P.x - q.x, dz = P.z - q.z, dist = Math.hypot(dx, dz) || 1;
    q.yaw = Math.atan2(dx, dz); q.cd -= dt;
    let mx = dx / dist, mz = dz / dist;
    if (dist < 8) { mx = -mx; mz = -mz; } else if (dist < 16) { mx = -dz / dist * q.strafe; mz = dx / dist * q.strafe; if (Math.random() < dt * .6) q.strafe = -q.strafe; }
    const sp = 5.2 * dt, ox = q.x, oz = q.z; slide(q, mx * sp, mz * sp, .4, .5);
    if (Math.abs(q.x - ox) + Math.abs(q.z - oz) < sp * .3) { q.strafe = -q.strafe; slide(q, -mz * sp, mx * sp, .4, .5); }
    if (q.cd <= 0 && DUEL.dead <= 0 && dist < 40) {
        const o = { x: q.x, y: 1.5, z: q.z }, ty = P.y + 1.2, len = Math.hypot(dx, ty - 1.5, dz), d = { x: dx / len, y: (ty - 1.5) / len, z: dz / len };
        if (rayBlock(o.x, o.y, o.z, d.x, d.y, d.z, len) >= len - .3) {
            q.cd = .32;
            tracer(new THREE.Vector3(o.x, o.y, o.z), new THREE.Vector3(P.x + rnd(-.6, .6), ty + rnd(-.5, .5), P.z + rnd(-.6, .6)), 0xef4444);
            if (Math.random() < clamp(.75 - dist / 60, .15, .7)) hurtP(9);
        } else q.cd = .2;
    }
}
// ---- online: HGNet with a room code ----
function getHG() { try { if (window.HGNet) return window.HGNet; } catch (e) {} try { if (window.parent && window.parent.HGNet) return window.parent.HGNet; } catch (e) {} return null; }
function loadHG() {
    const h = getHG(); if (h) return Promise.resolve(h);
    return new Promise(res => { const s = document.createElement('script'); s.src = '../gv/vendor/hgnet.js'; s.onload = () => res(getHG()); s.onerror = () => res(null); document.head.appendChild(s); setTimeout(() => res(getHG()), 6000); });
}
function myName() { try { const L = window.parent && window.parent.HGGrapevine, me = L && L.me(); if (me) return me.name; } catch (e) {} return 'Player'; }
function duelWire(net) {
    net.on('message', (peer, m) => {
        if (!m || net !== DUEL.net) return;
        if (m.t === 'hi') { DUEL.oppName = String(m.n || 'Opponent').slice(0, 16); if (DUEL.host && !DUEL.on) { net.send('all', { t: 'go', n: myName() }); duelStart(false); } }
        else if (m.t === 'go') { DUEL.oppName = String(m.n || 'Host').slice(0, 16); if (!DUEL.on) duelStart(false); }
        else if (!DUEL.on || !DUEL.opp) return;
        else if (m.t === 'p') { const q = DUEL.opp; q.tx = m.x; q.ty = m.y; q.tz = m.z; q.yaw = m.a + Math.PI; if (!q.alive && m.al) { q.x = m.x; q.y = m.y; q.z = m.z; } q.alive = !!m.al; q.m.visible = q.alive; }
        else if (m.t === 'hit') { if (DUEL.dead <= 0 && !DUEL.over) hurtP(Math.min(140, +m.d || 0)); }
        else if (m.t === 'dead') { if (DUEL.opp.alive || true) oppDown(); }
        else if (m.t === 'bye') { if (!DUEL.over) { DUEL.over = true; G.on = false; document.exitPointerLock && document.exitPointerLock(); menu('<h1 style="font-size:54px">OPPONENT LEFT</h1><p>' + DUEL.me + ' - ' + DUEL.them + '</p><button class="db alt" id="d-menu">Menu</button>'); $('d-menu').onclick = () => duelEnd(); } }
    });
    net.on('closed', (why, text) => { if (net !== DUEL.net) return; DUEL.net = null; if (DUEL.on && !DUEL.over) { DUEL.over = true; G.on = false; document.exitPointerLock && document.exitPointerLock(); menu('<h1 style="font-size:54px">DISCONNECTED</h1><p>' + esc(text || 'The other player left.') + '</p><button class="db alt" id="d-menu">Menu</button>'); $('d-menu').onclick = () => duelEnd(); } });
    net.on('status', (t) => { DUEL.status = t; const e = $('d-st'); if (e && !DUEL.on) e.textContent = t; });
}
function duelMenu() {
    menu(`<h1 style="font-size:60px">1v1 DUEL</h1><p>Doom City, first to ${DUEL.target} kills. All four weapons. Duels won <b>${SV.duel.w}</b>, lost <b>${SV.duel.l}</b>.</p>
      <button class="db" id="d-bot">Duel a bot</button>
      <div class="drow"><button class="db alt" id="d-host">Host online</button><span>or</span><input id="d-code" maxlength="6" placeholder="6-digit code" inputmode="numeric"><button class="db alt" id="d-join">Join</button></div>
      <div class="keys" id="d-st">Host a duel and send your friend the code.</div><button class="db alt" id="d-back">Back</button>`);
    const st = (t) => { const e = $('d-st'); if (e) e.textContent = t; };
    $('d-bot').onclick = () => duelStart(true);
    $('d-back').onclick = () => { if (DUEL.net) duelEnd(true); mainMenu(); };
    $('d-code').onkeydown = (e) => e.stopPropagation();
    $('d-host').onclick = () => {
        st('Opening a room...');
        loadHG().then(HG => {
            if (!HG) return st('Online duels need the Taco Games launcher.');
            if (DUEL.net) duelEnd(true);
            const net = HG.create({ game: 'doomsday-duel' }); DUEL.net = net; DUEL.host = true; duelWire(net);
            net.host({ name: myName(), maxPlayers: 2, accept: () => true }).then(r => { DUEL.code = r.code; st('Your code: ' + r.code + ' - waiting for your opponent...'); const c = $('d-code'); if (c) c.value = r.code; }, (e) => { st(e.message || 'Could not open a room.'); DUEL.net = null; });
        });
    };
    $('d-join').onclick = () => {
        const code = ($('d-code').value || '').replace(/\D/g, ''); if (code.length !== 6) return st('Codes are 6 digits.');
        st('Joining ' + code + '...');
        loadHG().then(HG => {
            if (!HG) return st('Online duels need the Taco Games launcher.');
            if (DUEL.net) duelEnd(true);
            const net = HG.create({ game: 'doomsday-duel' }); DUEL.net = net; DUEL.host = false; duelWire(net);
            net.join(code, { name: myName() }).then(() => { st('Connected! Starting...'); net.send('all', { t: 'hi', n: myName() }); }, (e) => { st(e.message || 'Could not join.'); DUEL.net = null; });
        });
    };
}
// ---- start ----
buildArena(ARENAS[0]); cam.position.set(0, 3, 12); cam.lookAt(0, 1, 0); mainMenu(); requestAnimationFrame(frame);
// tests
Object.assign(window.__doom, { begin, step, fire, hurtE, spawnWave, save: () => SV, DUEL, duelStart, duelEnd, blocked, ARENAS });
