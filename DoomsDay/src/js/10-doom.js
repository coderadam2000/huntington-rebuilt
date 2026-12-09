// ==========================================
// DOOMSDAY: the sky is on fire and they are coming. A first-person arena shooter.
//   Click to start (the mouse is captured; Esc lets go and pauses). WASD move, mouse look, click shoot, SPACE jump,
//   SHIFT sprint, 1-4 / wheel weapons, R reload.
//   Four arenas (Ruined Street, Reactor Core, The Crater, Sky Fortress), five waves each, a boss on the fifth.
//   Enemies: Husks (claws), Gunners (fire plasma), Drones (fly and dive), Chargers (fast, hit hard), and the bosses.
//   Weapons: Blaster (infinite), Scattergun, Plasma Rifle, Rocket Launcher (splash, it hurts you too).
//   Pickups drop from enemies and sit in the arena: health, armour, ammo, and a weapon the first time.
// Units: metres. The arena is a square of 60 with cover blocks; you are a 0.4 m cylinder, eyes at 1.6 m.
// Save (synced, prefix taco): taco.doomsday.v1 = { unlocked, best: { arena: score }, kills, deaths, cleared, duel: { w, l } }
// 1.1: Doom City (a big city map: streets, buildings you can climb, rooftop bridges, jump pads, meteor strikes),
//   and 1v1 duels on it, online with a room code or against a bot (20-duel.js).
// ==========================================
import * as THREE from 'three';
const KEY = 'taco.doomsday.v1';
let SV = { unlocked: 1, best: {}, kills: 0, deaths: 0, cleared: 0 };
try { SV = Object.assign(SV, JSON.parse(localStorage.getItem(KEY) || '{}') || {}); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(SV)); } catch (e) {} };
const $ = id => document.getElementById(id);
const ARENAS = [
    { n: 'Ruined Street', sky: 0x3b0a0a, fog: 0x2a0b0b, ground: 0x6b625a, wall: 0x8a837c, accent: 0xf97316, blocks: 14, mix: [.75, .25, 0, 0], boss: 'Butcher' },
    { n: 'Reactor Core', sky: 0x061a1a, fog: 0x07201d, ground: 0x3d4f52, wall: 0x52637a, accent: 0x22d3ee, blocks: 18, mix: [.5, .3, .2, 0], boss: 'Overseer' },
    { n: 'The Crater', sky: 0x2a1405, fog: 0x2b1406, ground: 0x7a5236, wall: 0x94603a, accent: 0xfacc15, blocks: 12, mix: [.4, .25, .15, .2], boss: 'Magma Titan' },
    { n: 'Sky Fortress', sky: 0x140a2a, fog: 0x160b2e, ground: 0x4a4560, wall: 0x6d3fc0, accent: 0xa855f7, blocks: 16, mix: [.3, .3, .2, .2], boss: 'Doombringer' },
    { n: 'Doom City', sky: 0x1c0b16, fog: 0x200c18, ground: 0x3f3f46, wall: 0x78716c, accent: 0xf43f5e, half: 80, city: true, mix: [.4, .3, .15, .15], boss: 'The Architect', free: true }];
const WEPS = [
    { n: 'Blaster', dmg: 22, rate: .2, mag: 15, rel: 1, spread: .012, pellets: 1, inf: true, col: 0x38bdf8 },
    { n: 'Scattergun', dmg: 14, rate: .8, mag: 6, rel: 1.8, spread: .09, pellets: 9, col: 0xfbbf24 },
    { n: 'Plasma Rifle', dmg: 16, rate: .08, mag: 40, rel: 1.6, spread: .02, pellets: 1, col: 0xa3e635 },
    { n: 'Rocket Launcher', dmg: 120, rate: .9, mag: 4, rel: 2, rocket: true, col: 0xf97316 }];
const ET = [ // husk, gunner, drone, charger
    { n: 'Husk', hp: 60, sp: 4.2, r: .5, h: 1.8, dmg: 12, col: 0xb91c1c, range: 1.6 }, { n: 'Gunner', hp: 70, sp: 3, r: .5, h: 1.9, dmg: 10, col: 0x6b7280, range: 22, shoot: 1 },
    { n: 'Drone', hp: 40, sp: 6.5, r: .45, h: .8, dmg: 9, col: 0x2563eb, range: 1.6, fly: 1 }, { n: 'Charger', hp: 110, sp: 8.5, r: .7, h: 1.6, dmg: 22, col: 0xb45309, range: 1.8 }];
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// ---- three.js ----
const R = new THREE.WebGLRenderer({ canvas: $('cv'), antialias: true }); R.setPixelRatio(Math.min(1.5, devicePixelRatio || 1));
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(78, 1, .05, 300); cam.rotation.order = 'YXZ'; scene.add(cam);
function fit() { R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
addEventListener('resize', fit); fit();
const hemi = new THREE.HemisphereLight(0xffe0c8, 0x403030, 1.7); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffb070, 2.2); sun.position.set(-20, 40, 10); scene.add(sun);
const flash = new THREE.PointLight(0xffd080, 0, 12); cam.add(flash); flash.position.set(.2, -.1, -.6);
// the gun in your hands
const gun = new THREE.Group(); cam.add(gun); gun.scale.setScalar(.55);
const gunBody = new THREE.Mesh(new THREE.BoxGeometry(.1, .12, .5), new THREE.MeshStandardMaterial({ color: 0x27272a, metalness: .6, roughness: .4 })); gun.add(gunBody);
const gunGlow = new THREE.Mesh(new THREE.BoxGeometry(.11, .03, .3), new THREE.MeshBasicMaterial({ color: 0x38bdf8 })); gunGlow.position.set(0, .07, -.05); gun.add(gunGlow);
const barrel = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .3, 8), new THREE.MeshStandardMaterial({ color: 0x52525b, metalness: .8 })); barrel.rotation.x = Math.PI / 2; barrel.position.set(0, .01, -.35); gun.add(barrel);
const muzzle = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff1a8 })); muzzle.position.set(0, .01, -.55); muzzle.visible = false; gun.add(muzzle);
// ---- the game ----
const G = { on: false, paused: false, arena: 0, wave: 0, waveT: 0, left: 0, es: [], shots: [], pick: [], fx: [], rockets: [], blocks: [], world: null, t: 0, kills: 0, score: 0, keys: {}, boss: null, msgT: 0 };
const P = { x: 0, y: 0, z: 0, vy: 0, yaw: 0, pitch: 0, hp: 100, ar: 0, w: 0, have: [true, false, false, false], mag: [15, 6, 40, 4], res: [0, 18, 80, 6], cd: 0, rel: 0, ground: true, hurtT: 0, bob: 0 };
window.__doom = { G, P };
let HALF = 30;
function buildArena(A) {
    if (G.world) scene.remove(G.world);
    const W = G.world = new THREE.Group(); scene.add(W); G.blocks = []; G.pads = []; G.strikes = []; G.strikeT = 8;
    HALF = A.half || 30;
    scene.background = new THREE.Color(A.sky); scene.fog = A.city ? new THREE.Fog(A.fog, 30, 150) : new THREE.Fog(A.fog, 18, 70);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, HALF * 2, 30, 30), new THREE.MeshStandardMaterial({ color: A.ground, roughness: .95, flatShading: true }));
    const fp = floor.geometry.attributes.position; for (let i = 0; i < fp.count; i++) fp.setZ(i, (Math.random() - .5) * .08); floor.geometry.computeVertexNormals();
    floor.rotation.x = -Math.PI / 2; W.add(floor);
    const glow = new THREE.MeshBasicMaterial({ color: A.accent });
    // the walls around the arena, with glowing strips
    const wm = new THREE.MeshStandardMaterial({ color: A.wall, roughness: .8, flatShading: true });
    for (let k = 0; k < 4; k++) { const w = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2 + 2, 7, 1), wm); w.position.set(k < 2 ? 0 : (k === 2 ? -1 : 1) * (HALF + .5), 3.5, k < 2 ? (k ? -1 : 1) * (HALF + .5) : 0); if (k >= 2) w.rotation.y = Math.PI / 2; W.add(w);
        const s = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2, .15, .2), glow); s.position.copy(w.position); s.position.y = 2.5; s.rotation.y = w.rotation.y; s.position.x *= .985; s.position.z *= .985; W.add(s); }
    // cover: blocks, pillars and crates (no blocks in the middle where you start)
    if (A.city) buildCity(W, A, wm, glow);
    for (let i = 0; i < (A.blocks || 0); i++) {
        let x, z; do { x = rnd(-HALF + 4, HALF - 4); z = rnd(-HALF + 4, HALF - 4); } while (Math.hypot(x, z) < 7);
        const big = Math.random() < .35, sx = big ? rnd(3, 6) : rnd(1.2, 2.2), sz = big ? rnd(1, 2) : rnd(1.2, 2.2), sy = big ? rnd(1.2, 2.2) : rnd(2.5, 5);
        const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), wm); b.position.set(x, sy / 2, z); b.rotation.y = 0; W.add(b);
        if (Math.random() < .5) { const s = new THREE.Mesh(new THREE.BoxGeometry(sx + .02, .1, sz + .02), glow); s.position.set(x, sy * .7, z); W.add(s); }
        G.blocks.push({ x0: x - sx / 2, x1: x + sx / 2, z0: z - sz / 2, z1: z + sz / 2, h: sy });
    }
    // burning sky: meteors that streak across
    G.meteors = []; for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(.8, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffa040, fog: false })); m.position.set(rnd(-150, 150), rnd(60, 120), rnd(-150, 150)); W.add(m); G.meteors.push({ m, v: new THREE.Vector3(rnd(-30, 30), -rnd(20, 40), rnd(-30, 30)) }); }
    hemi.color.setHex(0xffd0b0); sun.color.setHex(A.accent === 0x22d3ee ? 0x9be7ff : 0xffb070);
}
// ---- collisions ----
// a block may float (y0: a roof or a bridge). With no y (enemies) only blocks near the ground count.
function blocked(x, z, r, y) { if (Math.abs(x) > HALF - r || Math.abs(z) > HALF - r) return true; for (const b of G.blocks) if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r && (y === undefined ? !(b.y0 > 2) : y < b.h && y + 1.3 > (b.y0 || 0))) return true; return false; }
function slide(o, dx, dz, r, y) { if (!blocked(o.x + dx, o.z, r, y)) o.x += dx; if (!blocked(o.x, o.z + dz, r, y)) o.z += dz; }
function rayBlock(ox, oy, oz, dx, dy, dz, max) {      // distance to the first wall or block along a ray (slab test)
    let best = max;
    const test = (x0, x1, y0, y1, z0, z1) => { let t0 = 0, t1 = best; for (const [o, d, a, b] of [[ox, dx, x0, x1], [oy, dy, y0, y1], [oz, dz, z0, z1]]) { if (Math.abs(d) < 1e-9) { if (o < a || o > b) return; continue; } let ta = (a - o) / d, tb = (b - o) / d; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) return; } if (t0 < best) best = t0; };
    for (const b of G.blocks) test(b.x0, b.x1, b.y0 || 0, b.h, b.z0, b.z1);
    if (dy < 0) best = Math.min(best, -oy / dy);
    for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const d = ax ? dx * ax : dz * az; if (d > 0) best = Math.min(best, ((HALF) - (ax ? ox * ax : oz * az)) / d); }
    return best;
}
// ---- enemies ----
const eMat = {}; const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff3b1f });
function mkEnemy(t, x, z, boss) {
    const D = ET[t], grp = new THREE.Group(), k = boss ? 2.6 : 1;
    const mat = new THREE.MeshStandardMaterial({ color: D.col, roughness: .7, flatShading: true });      // one each, so only the one you hit flashes
    if (D.fly) { const b = new THREE.Mesh(new THREE.OctahedronGeometry(.45 * k, 0), mat); grp.add(b); const e = new THREE.Mesh(new THREE.SphereGeometry(.14 * k, 8, 6), eyeMat); e.position.z = .38 * k; grp.add(e); const ring = new THREE.Mesh(new THREE.TorusGeometry(.6 * k, .05 * k, 6, 16), new THREE.MeshBasicMaterial({ color: 0x60a5fa })); ring.rotation.x = Math.PI / 2; grp.add(ring); }
    else {
        const body = new THREE.Mesh(new THREE.BoxGeometry(.8 * k * (t === 3 ? 1.3 : 1), .9 * k, .5 * k), mat); body.position.y = 1.05 * k; grp.add(body);
        const head = new THREE.Mesh(new THREE.BoxGeometry(.45 * k, .4 * k, .4 * k), mat); head.position.y = 1.75 * k; grp.add(head);
        for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(.08 * k, .06 * k, .02), eyeMat); e.position.set(s * .1 * k, 1.78 * k, .21 * k); grp.add(e);
            const arm = new THREE.Mesh(new THREE.BoxGeometry(.2 * k, .8 * k, .2 * k), mat); arm.position.set(s * .55 * k * (t === 3 ? 1.2 : 1), 1.05 * k, 0); grp.add(arm);
            const leg = new THREE.Mesh(new THREE.BoxGeometry(.25 * k, .6 * k, .25 * k), mat); leg.position.set(s * .2 * k, .3 * k, 0); grp.add(leg); }
        if (D.shoot) { const g2 = new THREE.Mesh(new THREE.BoxGeometry(.15 * k, .15 * k, .6 * k), new THREE.MeshStandardMaterial({ color: 0x18181b })); g2.position.set(.55 * k, 1.1 * k, .35 * k); grp.add(g2); }
        if (t === 3) { for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.ConeGeometry(.12 * k, .5 * k, 6), new THREE.MeshStandardMaterial({ color: 0xe7e5e4 })); h.position.set(s * .2 * k, 2.05 * k, 0); h.rotation.z = -s * .4; grp.add(h); } }
    }
    grp.position.set(x, D.fly ? 2.5 : 0, z); G.world.add(grp);
    const hpk = (1 + G.arena * .25 + G.wave * .06) * (boss ? 16 : 1);
    return { t, x, z, y: D.fly ? 2.5 : 0, hp: D.hp * hpk, max: D.hp * hpk, m: grp, cd: rnd(.5, 2), boss: !!boss, k, r: D.r * k, h: D.h * k, hit: 0, dive: 0, strafe: rnd(-1, 1), dead: 0 };
}
function spawnWave() {
    G.wave++; const A = ARENAS[G.arena], boss = G.wave === 5, n = boss ? 6 : Math.round((6 + G.wave * 3 + Math.min(3, G.arena) * 2) * (A.city ? 1.4 : 1));
    for (let i = 0; i < n; i++) {
        let x, z, tries = 0; do { const a = rnd(0, Math.PI * 2); if (A.city) { const d = rnd(18, 45); x = clamp(P.x + Math.cos(a) * d, -HALF + 3, HALF - 3); z = clamp(P.z + Math.sin(a) * d, -HALF + 3, HALF - 3); } else { const d = rnd(18, HALF - 2); x = Math.cos(a) * d; z = Math.sin(a) * d; } } while ((blocked(x, z, 1) || Math.hypot(x - P.x, z - P.z) < 14) && ++tries < 200);
        const r = Math.random(); let t = 0, acc = 0; for (let k = 0; k < 4; k++) { acc += A.mix[k]; if (r < acc) { t = k; break; } }
        G.es.push(mkEnemy(t, x, z));
    }
    if (boss) { let bx = 0, bz = -HALF + 6; if (A.city) { bx = clamp(P.x, -HALF + 8, HALF - 8); bz = clamp(P.z - 28, -HALF + 8, HALF - 8); while (blocked(bx, bz, 2)) bz += 3; } const b = mkEnemy(G.arena === 1 ? 1 : G.arena === 3 ? 1 : 3, bx, bz, true); b.name = A.boss; G.es.push(b); G.boss = b; say(A.boss.toUpperCase() + ' HAS COME', 3); sfx('boss'); }
    else say('WAVE ' + G.wave, 2);
    G.left = G.es.length;
}
// ---- weapons ----
function fire() {
    const W = WEPS[P.w]; if (P.cd > 0 || P.rel > 0) return;
    if (P.mag[P.w] <= 0) { reload(); return; }
    P.mag[P.w]--; P.cd = W.rate; muzzle.visible = true; flash.intensity = 3; flash.color.setHex(W.col); G.kick = .08; sfx(P.w);
    const dir = new THREE.Vector3(); cam.getWorldDirection(dir);
    if (W.rocket) { const pos = cam.getWorldPosition(new THREE.Vector3()).add(dir.clone().multiplyScalar(.6)); const m = new THREE.Mesh(new THREE.SphereGeometry(.15, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffa040 })); m.position.copy(pos); G.world.add(m); G.rockets.push({ p: pos, v: dir.multiplyScalar(26), m, life: 4 }); return; }
    let hitAny = false;
    for (let k = 0; k < W.pellets; k++) {
        const d = dir.clone().add(new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(W.spread)).normalize();
        const o = cam.getWorldPosition(new THREE.Vector3()); let end = rayBlock(o.x, o.y, o.z, d.x, d.y, d.z, 120), target = null;
        for (const e of G.es) { if (e.dead) continue; const cx = e.x - o.x, cy = e.y + e.h * .55 - o.y, cz = e.z - o.z, along = cx * d.x + cy * d.y + cz * d.z; if (along < 0 || along > end) continue; const px = cx - d.x * along, py = cy - d.y * along, pz = cz - d.z * along, rr = Math.max(e.r, e.h * .5); if (px * px + py * py * .7 + pz * pz < rr * rr) { end = along; target = e; } }
        const dh = DUEL.on && duelRay(o, d, end); if (dh) { end = dh; target = 'opp'; }
        if (target === 'opp') { duelHit(W.dmg * (1 - end / 160)); hitAny = true; }
        else if (target) { hurtE(target, W.dmg * (1 - end / 160)); hitAny = true; }
        tracer(o.clone().add(new THREE.Vector3(.2, -.15, 0).applyEuler(cam.rotation)), o.clone().add(d.multiplyScalar(end)), W.col);
    }
    if (hitAny) { $('cross').classList.add('hit'); setTimeout(() => $('cross').classList.remove('hit'), 90); }
}
function tracer(a, b, col) { const g = new THREE.BufferGeometry().setFromPoints([a, b]), l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: .9 })); G.world.add(l); G.fx.push({ o: l, t: .06 }); }
function boom(p, r, dmg) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff8c1a, transparent: true, opacity: .85 })); m.position.copy(p); G.world.add(m); G.fx.push({ o: m, t: .35, grow: 1 });
    for (const e of G.es) { const d = Math.hypot(e.x - p.x, e.y + 1 - p.y, e.z - p.z); if (d < r + e.r) hurtE(e, dmg * (1 - d / (r + e.r)) + 20); }
    const dp = Math.hypot(P.x - p.x, P.y + 1 - p.y, P.z - p.z); if (dp < r) hurtP(40 * (1 - dp / r));
    if (DUEL.on && dmg > 0) duelBoom(p, r, dmg);
    sfx('boom'); G.shake = .35;
}
function hurtE(e, d) {
    if (e.dead) return; e.hp -= d; e.hit = .1;
    if (e.hp <= 0) {
        e.dead = 1; G.kills++; SV.kills++; G.score += e.boss ? 2000 : [100, 150, 120, 200][e.t]; G.left--;
        G.fx.push({ o: e.m, t: .5, die: 1 }); if (e === G.boss) { G.boss = null; say('BOSS DOWN', 2); }
        if (Math.random() < (e.boss ? 1 : .28)) dropAt(e.x, e.z, e.boss);
    }
}
function dropAt(x, z, rich) {
    const kinds = ['hp', 'ar', 'ammo'], k = rich ? 'ammo' : kinds[Math.floor(Math.random() * 3)];
    const col = { hp: 0x22c55e, ar: 0x3b82f6, ammo: 0xfacc15, wep: 0xf97316 }[k];
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(.3, 0), new THREE.MeshBasicMaterial({ color: col })); m.position.set(x, .6, z); G.world.add(m); G.pick.push({ x, z, k, m });
}
function reload() { const W = WEPS[P.w]; if (P.rel > 0 || P.mag[P.w] >= W.mag || (!W.inf && P.res[P.w] <= 0)) return; P.rel = W.rel; sfx('reload'); }
function hurtP(d) { const take = Math.min(P.ar, d * .6); P.ar -= take; P.hp -= d - take; P.hurtT = .3; sfx('hurt'); if (P.hp <= 0) die(); }
// ---- the loop ----
function step(dt) {
    if (!G.on || G.paused) return;
    G.t += dt; const k = G.keys;
    // move
    let fx = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0), sx = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0); const l = Math.hypot(fx, sx) || 1; fx /= l; sx /= l;
    const sp = (k.ShiftLeft ? 8.5 : 6) * dt, s = Math.sin(P.yaw), c = Math.cos(P.yaw);
    slide(P, (-s * fx + c * sx) * sp, (-c * fx - s * sx) * sp, .4, P.y + .5);
    if (fx || sx) P.bob += dt * (k.ShiftLeft ? 13 : 9);
    P.vy -= 22 * dt; P.y += P.vy * dt;
    let floorY = 0; for (const b of G.blocks) if (P.x > b.x0 - .3 && P.x < b.x1 + .3 && P.z > b.z0 - .3 && P.z < b.z1 + .3 && P.y >= b.h - .55) floorY = Math.max(floorY, b.h);
    if (P.y <= floorY) { P.y = floorY; P.vy = 0; P.ground = true; } else P.ground = false;
    if (k.Space && P.ground) { P.vy = 8; P.ground = false; }
    for (const pd of G.pads) if (P.ground && Math.hypot(P.x - pd.x, P.z - pd.z) < 1.3 && Math.abs(P.y - pd.y) < .3) { P.vy = 17; P.ground = false; sfx('pad'); }
    cam.position.set(P.x, P.y + 1.6 + Math.sin(P.bob) * .05, P.z); cam.rotation.set(P.pitch, P.yaw, 0);
    gun.position.set(.2 + Math.cos(P.bob) * .006, -.17 + Math.abs(Math.sin(P.bob)) * .01 + (P.rel > 0 ? -.1 : 0), -.42 + (G.kick || 0) * .6); G.kick = Math.max(0, (G.kick || 0) - dt * .8);
    if (G.shake > 0) { cam.rotation.x += rnd(-1, 1) * G.shake * .04; G.shake -= dt; }
    // weapon
    P.cd -= dt; if (P.rel > 0) { P.rel -= dt; if (P.rel <= 0) { const W = WEPS[P.w], need = W.mag - P.mag[P.w], take = W.inf ? need : Math.min(need, P.res[P.w]); P.mag[P.w] += take; if (!W.inf) P.res[P.w] -= take; } }
    if (G.mouse && (P.w !== 1 && P.w !== 3 || !G.fired)) { fire(); G.fired = true; }
    if (P.cd < WEPS[P.w].rate - .05) muzzle.visible = false; flash.intensity = Math.max(0, flash.intensity - dt * 30);
    P.hurtT -= dt;
    // enemies
    for (const e of G.es) {
        if (e.dead) continue; const D = ET[e.t], dx = P.x - e.x, dz = P.z - e.z, dist = Math.hypot(dx, dz) || 1;
        e.cd -= dt; e.hit -= dt;
        let mvx = dx / dist, mvz = dz / dist, sp2 = D.sp * (e.boss ? .75 : 1);
        if (D.shoot && dist < 16) { mvx = -dz / dist * e.strafe; mvz = dx / dist * e.strafe; if (Math.random() < dt * .4) e.strafe = -e.strafe; if (dist < 7) { mvx = -dx / dist; mvz = -dz / dist; } }
        if (e.t === 3 && dist < 10) sp2 *= 1.6;
        // steer around cover: try the straight way, then sideways
        const step2 = sp2 * dt, ox = e.x, oz = e.z; slide(e, mvx * step2, mvz * step2, e.r);
        if (Math.abs(e.x - ox) + Math.abs(e.z - oz) < step2 * .3) { const side = e.strafe > 0 ? 1 : -1; slide(e, -mvz * side * step2, mvx * side * step2, e.r); }
        for (const o of G.es) { if (o === e || o.dead) continue; const qx = e.x - o.x, qz = e.z - o.z, qd = Math.hypot(qx, qz), rr = e.r + o.r; if (qd < rr && qd > 0) slide(e, qx / qd * (rr - qd) * .5, qz / qd * (rr - qd) * .5, e.r); }
        if (D.fly) { e.dive = dist < 6 ? Math.min(1, e.dive + dt) : Math.max(0, e.dive - dt); e.y = 2.5 + Math.sin(G.t * 2 + e.x) * .4 - e.dive * 1.4; }
        e.m.position.set(e.x, e.y, e.z); e.m.rotation.y = Math.atan2(dx, dz); if (D.fly) e.m.children[2] && (e.m.children[2].rotation.z += dt * 6);
        e.m.traverse(o => { if (o.material && o.material.emissive) o.material.emissive.setHex(e.hit > 0 ? 0x661111 : 0); });
        // attack
        if (D.shoot && dist < 26 && e.cd <= 0) { e.cd = e.boss ? .5 : rnd(1.4, 2.4); const o = new THREE.Vector3(e.x, e.y + e.h * .6, e.z), d = new THREE.Vector3(P.x - e.x, P.y + 1.2 - o.y, P.z - e.z).normalize(); for (let s2 = e.boss ? -2 : 0; s2 <= (e.boss ? 2 : 0); s2++) { const dd = d.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), s2 * .12); const m = new THREE.Mesh(new THREE.SphereGeometry(.18, 8, 6), new THREE.MeshBasicMaterial({ color: 0x84cc16 })); m.position.copy(o); G.world.add(m); G.shots.push({ p: o.clone(), v: dd.multiplyScalar(e.boss ? 15 : 12), m, life: 4, dmg: D.dmg }); } }
        else if (!D.shoot && dist < D.range * e.k && e.cd <= 0 && Math.abs(P.y - e.y) < 2.2) { e.cd = e.boss ? .9 : 1; hurtP(D.dmg * (e.boss ? 1.8 : 1)); }
        if (e.boss && e.cd <= 0 && dist < 30 && Math.random() < dt * .5) { e.cd = 1.2; const o = new THREE.Vector3(e.x, e.h * .8, e.z), d = new THREE.Vector3(P.x - e.x, 1.2 - o.y, P.z - e.z).normalize(); for (let s2 = -3; s2 <= 3; s2++) { const dd = d.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), s2 * .15); const m = new THREE.Mesh(new THREE.SphereGeometry(.25, 8, 6), new THREE.MeshBasicMaterial({ color: 0xef4444 })); m.position.copy(o); G.world.add(m); G.shots.push({ p: o.clone(), v: dd.multiplyScalar(13), m, life: 4, dmg: 14 }); } }
    }
    G.es = G.es.filter(e => !e.dead);
    // enemy plasma
    for (const s2 of G.shots) { s2.p.addScaledVector(s2.v, dt); s2.m.position.copy(s2.p); s2.life -= dt; if (Math.hypot(s2.p.x - P.x, s2.p.y - P.y - 1, s2.p.z - P.z) < .7) { hurtP(s2.dmg); s2.life = 0; } if (blocked(s2.p.x, s2.p.z, .1, s2.p.y) || s2.p.y < 0) s2.life = 0; if (s2.life <= 0) G.world.remove(s2.m); }
    G.shots = G.shots.filter(s2 => s2.life > 0);
    // rockets
    for (const r of G.rockets) { r.p.addScaledVector(r.v, dt); r.m.position.copy(r.p); r.life -= dt; let hit = r.p.y < .1 || blocked(r.p.x, r.p.z, .1, r.p.y); for (const e of G.es) if (Math.hypot(e.x - r.p.x, e.y + e.h * .5 - r.p.y, e.z - r.p.z) < e.r + .5) hit = true; if (DUEL.on && duelNear(r.p, .9)) hit = true; if (hit || r.life <= 0) { r.life = 0; G.world.remove(r.m); boom(r.p, 4, WEPS[3].dmg); } }
    G.rockets = G.rockets.filter(r => r.life > 0);
    // pickups
    for (const p of G.pick) { p.m.rotation.y += dt * 2; p.m.position.y = .6 + Math.sin(G.t * 3 + p.x) * .15; if (Math.hypot(p.x - P.x, p.z - P.z) < 1.2) take(p); }
    G.pick = G.pick.filter(p => !p.got);
    for (const f of G.fx) { f.t -= dt; if (f.grow) f.o.scale.multiplyScalar(1 + dt * 4); if (f.die) { f.o.rotation.x += dt * 4; f.o.position.y -= dt * 2; } if (f.t <= 0) G.world.remove(f.o); }
    G.fx = G.fx.filter(f => f.t > 0);
    for (const m of G.meteors) { m.m.position.addScaledVector(m.v, dt); if (m.m.position.y < 20) m.m.position.set(rnd(-150, 150), rnd(90, 130), rnd(-150, 150)); }
    if (ARENAS[G.arena].city) strikes(dt);
    if (DUEL.on) { duelStep(dt); G.msgT -= dt; return; }
    // waves
    if (!G.es.length) {
        if (G.wave >= 5) return clearArena();
        G.waveT -= dt; if (G.waveT <= 0) { G.waveT = 3; spawnWave(); }
    } else G.waveT = 3;
    G.msgT -= dt;
}
function take(p) {
    if (p.k === 'hp') { if (P.hp >= 100) return; P.hp = Math.min(100, P.hp + 30); }
    else if (p.k === 'ar') { if (P.ar >= 100) return; P.ar = Math.min(100, P.ar + 35); }
    else if (p.k === 'wep') { P.have[p.w] = true; P.w = p.w; P.mag[p.w] = WEPS[p.w].mag; say(WEPS[p.w].n.toUpperCase() + '!', 1.5); }
    else { for (let i = 1; i < 4; i++) if (P.have[i]) P.res[i] += WEPS[i].mag * 1.5; }
    p.got = true; G.world.remove(p.m); sfx('pick');
}
// weapons are found: one per arena wave, the first time
function placeWeapons() { [[1, 8, 8], [2, -10, 12], [3, 12, -14]].forEach(([w, x, z]) => { if (P.have[w]) return; while (blocked(x, z, 1)) { x += 2; } const m = new THREE.Mesh(new THREE.BoxGeometry(.9, .3, .3), new THREE.MeshBasicMaterial({ color: WEPS[w].col })); m.position.set(x, .7, z); G.world.add(m); G.pick.push({ x, z, k: 'wep', w, m }); }); }
function clearArena() {
    G.on = false; SV.cleared++; SV.unlocked = Math.max(SV.unlocked, Math.min(ARENAS.length, G.arena + 2)); const k = String(G.arena); SV.best[k] = Math.max(SV.best[k] || 0, G.score + Math.round(P.hp) * 10); save(); sfx('win');
    document.exitPointerLock && document.exitPointerLock();
    menu(`<h1 style="font-size:64px">ARENA CLEARED</h1><p>${ARENAS[G.arena].n} · score <b>${G.score + Math.round(P.hp) * 10}</b> · ${G.kills} kills</p>${G.arena < 3 ? `<button class="db" id="d-next">Next: ${ARENAS[G.arena + 1].n}</button>` : '<p>You stopped Doomsday. For now.</p>'}<button class="db alt" id="d-menu">Menu</button>`);
    const b = $('d-next'); if (b) b.onclick = () => begin(G.arena + 1, true); $('d-menu').onclick = mainMenu;
}
function die() {
    if (DUEL.on) return duelDied();
    if (!G.on) return; G.on = false; SV.deaths++; save(); sfx('die'); document.exitPointerLock && document.exitPointerLock();
    menu(`<h1 style="font-size:70px">YOU DIED</h1><p>${ARENAS[G.arena].n} · wave ${G.wave} · score ${G.score} · ${G.kills} kills</p><button class="db" id="d-retry">Try again</button><button class="db alt" id="d-menu">Menu</button>`);
    $('d-retry').onclick = () => begin(G.arena); $('d-menu').onclick = mainMenu;
}
function begin(a, keep) {
    if (DUEL.on && !keep) duelEnd(true);
    G.arena = a; buildArena(ARENAS[a]);
    Object.assign(G, { on: true, paused: false, wave: 0, waveT: 1.5, es: [], shots: [], pick: [], fx: [], rockets: [], kills: 0, score: 0, boss: null, mouse: false });
    Object.assign(P, { x: 0, y: 0, z: 6, vy: 0, yaw: 0, pitch: 0, hp: 100, ar: keep ? P.ar : 0, cd: 0, rel: 0 });
    if (ARENAS[a].city) { P.z = 4; P.x = 0; }
    if (!keep) { P.have = [true, a >= 1, a >= 2, a >= 3]; P.mag = [15, 6, 40, 4]; P.res = [0, 18, 80, 6]; P.w = 0; }
    placeWeapons();
    $('menu').classList.add('hidden'); lock();
}
// ---- sound ----
let AC = null;
function noise(len, vol, f) { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); const n = AC.createBuffer(1, AC.sampleRate * len, AC.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2); const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), v = AC.createGain(); fl.type = 'lowpass'; fl.frequency.value = f; v.gain.value = vol; s.buffer = n; s.connect(fl); fl.connect(v); v.connect(AC.destination); s.start(); } catch (e) {} }
function tone(f, len, type, f2, vol) { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); const o = AC.createOscillator(), v = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, AC.currentTime); if (f2) o.frequency.exponentialRampToValueAtTime(f2, AC.currentTime + len); v.gain.setValueAtTime(vol || .05, AC.currentTime); v.gain.exponentialRampToValueAtTime(.0005, AC.currentTime + len); o.connect(v); v.connect(AC.destination); o.start(); o.stop(AC.currentTime + len); } catch (e) {} }
function sfx(k) {
    if (k === 'pad') { tone(200, .35, 'sine', 900, .07); return; }
    if (k === 'warn') { tone(1200, .15, 'square', 900, .03); return; }
    if (k === 0) tone(900, .12, 'square', 200, .04); else if (k === 1) noise(.35, .4, 1400); else if (k === 2) tone(600, .06, 'sawtooth', 300, .03); else if (k === 3) noise(.4, .3, 600);
    else if (k === 'boom') noise(.8, .55, 500); else if (k === 'hurt') tone(160, .2, 'sawtooth', 80, .07); else if (k === 'pick') tone(700, .12, 'triangle', 1200); else if (k === 'reload') { tone(300, .05, 'square', 0, .03); setTimeout(() => tone(520, .05, 'square', 0, .03), 300); }
    else if (k === 'boss') { tone(60, 2, 'sawtooth', 40, .08); tone(90, 2, 'sawtooth', 50, .06); } else if (k === 'win') [392, 523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, .3, 'square', 0, .04), i * 140)); else if (k === 'die') tone(200, 1.5, 'sawtooth', 30, .08);
}
// ---- HUD and menus ----
function say(t, s) { G.msg = t; G.msgT = s; }
function hud() {
    $('hp').innerHTML = Math.max(0, Math.ceil(P.hp)) + '<small>HEALTH</small>'; $('ar').innerHTML = Math.ceil(P.ar) + '<small>ARMOUR</small>';
    const W = WEPS[P.w]; $('am').innerHTML = (P.rel > 0 ? 'RELOAD' : P.mag[P.w] + ' <span style="font-size:22px">/ ' + (W.inf ? '∞' : P.res[P.w]) + '</span>') + '<small>' + W.n.toUpperCase() + '</small>';
    $('weps').innerHTML = WEPS.map((w, i) => P.have[i] ? `<div class="${i === P.w ? 'on' : ''}">${i + 1} ${w.n}</div>` : '').join('');
    $('top').innerHTML = DUEL.on ? duelTop() : `${ARENAS[G.arena].n.toUpperCase()}<small>wave ${G.wave} of 5 · ${G.es.length} left · score ${G.score}</small>`;
    $('msg').textContent = G.msgT > 0 ? G.msg : ''; $('msg').style.opacity = G.msgT > 0 ? 1 : 0;
    $('hurt').style.opacity = P.hurtT > 0 ? .9 : P.hp < 30 ? .35 : 0;
    $('bossbar').classList.toggle('hidden', !G.boss); if (G.boss) $('bossbar').firstChild.style.width = (G.boss.hp / G.boss.max * 100) + '%';
}
function menu(html) { $('menu').innerHTML = '<div class="mbox">' + html + '</div>'; $('menu').classList.remove('hidden'); }
function mainMenu() {
    if (DUEL.on) duelEnd(true);
    G.on = false;
    menu(`<h1>DOOMSDAY</h1><p>The sky is on fire and they are coming. Clear four arenas, five waves each, and the thing waiting at the end of each.</p>
      <div class="ar">${ARENAS.map((A, i) => `<button data-a="${i}" ${i < SV.unlocked || A.free ? '' : 'disabled'}><b>${A.city ? 'NEW' : i + 1}</b>${A.n}${SV.best[i] ? '<br>best ' + SV.best[i] : ''}</button>`).join('')}</div>
      <button class="db" id="d-play">PLAY</button><button class="db alt" id="d-duel">1v1 DUEL</button><div class="keys">Click to look around (Esc to pause) · WASD move · SPACE jump · SHIFT sprint · click shoot · 1-4 / wheel weapons · R reload<br>Kills ${SV.kills} · arenas cleared ${SV.cleared}</div>`);
    $('d-play').onclick = () => begin(Math.min(SV.unlocked, 4) - 1); $('d-duel').onclick = duelMenu; document.querySelectorAll('[data-a]').forEach(b => b.onclick = () => begin(+b.dataset.a));
}
document.body.insertAdjacentHTML('beforeend', `<div id="hud"><div id="hurt"></div><div id="cross"></div><div id="top"></div><div id="bossbar" class="hidden"><i></i></div><div id="msg"></div><div id="hp" class="hstat"></div><div id="ar" class="hstat"></div><div id="am" class="hstat"></div><div id="weps"></div></div><div id="menu"></div>`);
// ---- input ----
function lock() { try { const r = $('cv').requestPointerLock && $('cv').requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {} }
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && G.on) { G.paused = true; G.mouse = false; menu(`<h1 style="font-size:64px">PAUSED</h1><button class="db" id="d-res">Resume</button><button class="db alt" id="d-quit">Quit</button>`); $('d-res').onclick = () => { $('menu').classList.add('hidden'); G.paused = false; lock(); }; $('d-quit').onclick = mainMenu; } });
document.addEventListener('mousemove', e => { if (!document.pointerLockElement || !G.on) return; P.yaw -= e.movementX * .0022; P.pitch = clamp(P.pitch - e.movementY * .0022, -1.4, 1.4); });
$('cv').addEventListener('mousedown', e => { if (!G.on) return; if (!document.pointerLockElement) { lock(); return; } G.mouse = true; G.fired = false; });
addEventListener('mouseup', () => { G.mouse = false; });
addEventListener('keydown', e => { G.keys[e.code] = true; if (e.code === 'Space') e.preventDefault(); const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code); if (n >= 0 && P.have[n]) { P.w = n; P.rel = 0; gunGlow.material.color.setHex(WEPS[n].col); } if (e.code === 'KeyR') reload(); });
addEventListener('keyup', e => { G.keys[e.code] = false; });
addEventListener('wheel', e => { if (!G.on) return; let n = P.w; for (let i = 0; i < 4; i++) { n = (n + (e.deltaY > 0 ? 1 : 3)) % 4; if (P.have[n]) break; } P.w = n; P.rel = 0; gunGlow.material.color.setHex(WEPS[n].col); }, { passive: true });
let last = performance.now();
function frame(now) { requestAnimationFrame(frame); let dt = Math.min(.05, (now - last) / 1000); last = now; while (dt > 0) { const h = Math.min(1 / 60, dt); step(h); dt -= h; } if (G.on) hud(); if (G.world) R.render(scene, cam); }
// (the game starts at the end of 20-duel.js, once everything is defined)
