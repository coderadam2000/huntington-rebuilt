// ==========================================
// BATTLE ROYALE: 24 drop in, one walks out. Jump from the plane (SPACE or click), steer your glider, land, loot,
// fight, and stay inside the circle: the storm closes in five times and hurts more each time.
//   WASD move · mouse aim · click shoot · R reload · 1/2 switch guns · E pick up · 3 bandage · 4 medkit · 5 shield drink
//   SHIFT sprint · M bigger map.
// Guns: Pistol, SMG, Shotgun, Assault Rifle, Sniper (rarity: grey < green < blue < purple < gold, better damage).
// Bots loot, fight with worse aim than you, heal, and run from the storm.
// Units: metres. The island is 240 x 240 with trees, rocks, a lake and five towns of buildings (loot inside).
// Save (synced, prefix taco): taco.br.v1 = { games, wins, kills, best, coins, skin, own: [skins], top5 }
// ==========================================
const KEY = 'taco.br.v1';
let SV = { games: 0, wins: 0, kills: 0, best: 0, coins: 0, skin: 0, own: [0], top5: 0 };
try { SV = Object.assign(SV, JSON.parse(localStorage.getItem(KEY) || '{}') || {}); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(SV)); } catch (e) {} };
const cv = document.getElementById('cv'), g = cv.getContext('2d'), ui = document.getElementById('ui');
const $ = id => document.getElementById(id), rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const MAP = 240, N = 24;
const SKINS = [{ c: '#facc15', cost: 0 }, { c: '#38bdf8', cost: 0 }, { c: '#f472b6', cost: 60 }, { c: '#4ade80', cost: 60 }, { c: '#f97316', cost: 120 }, { c: '#a78bfa', cost: 120 }, { c: '#ef4444', cost: 250 }, { c: '#ffffff', cost: 400 }, { c: '#111827', cost: 600 }];
const RAR = [{ n: 'Common', c: '#9ca3af', k: 1 }, { n: 'Uncommon', c: '#22c55e', k: 1.1 }, { n: 'Rare', c: '#3b82f6', k: 1.2 }, { n: 'Epic', c: '#a855f7', k: 1.32 }, { n: 'Legendary', c: '#f59e0b', k: 1.45 }];
const GUNS = {
    pistol: { n: 'Pistol', dmg: 18, rate: .28, mag: 12, rel: 1.1, spread: .05, speed: 110, range: 45, ammo: 'light' },
    smg: { n: 'SMG', dmg: 13, rate: .08, mag: 30, rel: 1.8, spread: .11, speed: 110, range: 35, ammo: 'light' },
    shotgun: { n: 'Shotgun', dmg: 11, rate: .9, mag: 5, rel: 2.4, spread: .2, pellets: 8, speed: 90, range: 18, ammo: 'shells' },
    ar: { n: 'Assault Rifle', dmg: 22, rate: .13, mag: 30, rel: 2, spread: .045, speed: 140, range: 70, ammo: 'medium' },
    sniper: { n: 'Sniper', dmg: 95, rate: 1.4, mag: 5, rel: 2.8, spread: .004, speed: 260, range: 150, ammo: 'heavy' } };
const GUNW = [['pistol', 5], ['smg', 4], ['shotgun', 3], ['ar', 3], ['sniper', 1]];
const NAMES = ['Ghost', 'Rex', 'Luna', 'Bolt', 'Ivy', 'Duke', 'Echo', 'Fang', 'Jade', 'Knox', 'Mira', 'Nash', 'Onyx', 'Pike', 'Quinn', 'Rook', 'Sage', 'Tank', 'Uma', 'Vex', 'Wren', 'Xan', 'Yara', 'Zed', 'Blaze', 'Cruz'];
// ---- the island (seeded, so it is the same each game) ----
function seeded(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const W = { trees: [], rocks: [], walls: [], floors: [], towns: [], lake: { x: 150, y: 70, r: 22 }, bushes: [] };
(function makeIsland() {
    const r = seeded(77);
    const towns = [['Pleasant Point', 50, 50], ['Rusty Row', 190, 175], ['Tilted Yards', 120, 125], ['Salty Shore', 45, 190], ['Lonely Lodge', 200, 40]];
    for (const [n, cx, cy] of towns) {
        W.towns.push({ n, x: cx, y: cy });
        for (let k = 0; k < 4 + Math.floor(r() * 3); k++) {
            const w = 10 + Math.floor(r() * 8), h = 8 + Math.floor(r() * 6), x = cx + (r() - .5) * 34 - w / 2, y = cy + (r() - .5) * 34 - h / 2, t = .6;
            if (W.floors.some(f => x < f.x + f.w + 4 && x + w + 4 > f.x && y < f.y + f.h + 4 && y + h + 4 > f.y)) continue;
            W.floors.push({ x, y, w, h, col: ['#a8a29e', '#d6d3d1', '#c4b5a5', '#94a3b8'][Math.floor(r() * 4)] });
            const door = 2.4, side = Math.floor(r() * 4);
            const wall = (x0, y0, x1, y1) => W.walls.push({ x0: Math.min(x0, x1), y0: Math.min(y0, y1), x1: Math.max(x0, x1), y1: Math.max(y0, y1) });
            // four walls, one door each on two sides
            const hw = (yy, d) => { if (d) { wall(x, yy, x + w / 2 - door / 2, yy + t); wall(x + w / 2 + door / 2, yy, x + w, yy + t); } else wall(x, yy, x + w, yy + t); };
            const vw = (xx, d) => { if (d) { wall(xx, y, xx + t, y + h / 2 - door / 2); wall(xx, y + h / 2 + door / 2, xx + t, y + h); } else wall(xx, y, xx + t, y + h); };
            hw(y, side === 0 || side === 2); hw(y + h - t, side !== 0); vw(x, side === 1 || side === 3); vw(x + w - t, side >= 2);
        }
    }
    const inBuilding = (x, y, m) => W.floors.some(f => x > f.x - m && x < f.x + f.w + m && y > f.y - m && y < f.y + f.h + m);
    const inLake = (x, y, m) => Math.hypot(x - W.lake.x, y - W.lake.y) < W.lake.r + m;
    for (let i = 0; i < 420; i++) { const x = r() * MAP, y = r() * MAP; if (!inBuilding(x, y, 4) && !inLake(x, y, 3)) W.trees.push({ x, y, r: 1.4 + r() * 1.2, tree: 1 }); }
    for (let i = 0; i < 90; i++) { const x = r() * MAP, y = r() * MAP; if (!inBuilding(x, y, 3) && !inLake(x, y, 2)) W.rocks.push({ x, y, r: 1 + r() * 1.6 }); }
    for (let i = 0; i < 140; i++) { const x = r() * MAP, y = r() * MAP; if (!inBuilding(x, y, 2) && !inLake(x, y, 1)) W.bushes.push({ x, y, r: 1.6 }); }
    W.inBuilding = inBuilding; W.solid = W.trees.concat(W.rocks);
})();
function blocked(x, y, r) {
    if (x < r || y < r || x > MAP - r || y > MAP - r) return true;
    for (const o of W.trees) { const dx = x - o.x, dy = y - o.y; if (dx * dx + dy * dy < (o.r * .55 + r) ** 2) return true; }
    for (const o of W.rocks) { const dx = x - o.x, dy = y - o.y; if (dx * dx + dy * dy < (o.r + r) ** 2) return true; }
    for (const w of W.walls) if (x > w.x0 - r && x < w.x1 + r && y > w.y0 - r && y < w.y1 + r) return true;
    return false;
}
function slide(p, dx, dy) { if (!blocked(p.x + dx, p.y, .55)) p.x += dx; if (!blocked(p.x, p.y + dy, .55)) p.y += dy; }
// does the segment hit a wall, tree or rock? returns the fraction along it
function segHit(x0, y0, x1, y1) {
    let best = 1; const dx = x1 - x0, dy = y1 - y0;
    for (const w of W.walls) { let t0 = 0, t1 = best; for (const [o, d, a, b] of [[x0, dx, w.x0, w.x1], [y0, dy, w.y0, w.y1]]) { if (Math.abs(d) < 1e-9) { if (o < a || o > b) { t0 = 2; break; } continue; } let ta = (a - o) / d, tb = (b - o) / d; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); } if (t0 <= t1 && t0 < best) best = t0; }
    const L2 = dx * dx + dy * dy || 1;
    for (const o of W.solid) { const rr = o.r * (o.tree ? .55 : 1); const t = clamp(((o.x - x0) * dx + (o.y - y0) * dy) / L2, 0, 1), px = x0 + dx * t - o.x, py = y0 + dy * t - o.y; if (px * px + py * py < rr * rr && t < best) best = t; }
    return best;
}
// ---- the match ----
const G = { ps: [], loot: [], bullets: [], fx: [], t: 0, phase: 'menu', plane: null, zone: null, me: null, keys: {}, mouse: { x: 0, y: 0, down: false }, feed: [], cam: { x: 120, y: 120 }, bigMap: false, alive: 0 };
window.__br = { G, SV, W };
function mkP(name, bot, col) { return { name, bot, col, x: 0, y: 0, hp: 100, sh: 0, alive: true, state: 'plane', z: 1, guns: [null, null], cur: 0, mag: [0, 0], ammo: { light: 0, medium: 0, shells: 0, heavy: 0 }, band: 0, med: 0, shp: 0, cd: 0, rel: 0, use: null, kills: 0, aim: 0, jumpAt: rnd(.15, .85), tx: 0, ty: 0, think: 0, enemy: null, place: 0 }; }
function gunItem(id, rar) { return { k: 'gun', id, r: rar }; }
function rollGun(r) { let tot = 0; for (const [, w] of GUNW) tot += w; let x = r() * tot; for (const [id, w] of GUNW) { x -= w; if (x <= 0) return id; } return 'pistol'; }
function rollRar(r, rich) { const x = r() + (rich ? .15 : 0); return x < .45 ? 0 : x < .7 ? 1 : x < .87 ? 2 : x < .97 ? 3 : 4; }
function makeLoot() {
    G.loot = []; const r = Math.random;
    const drop = (x, y, rich) => {
        const k = r();
        if (k < .42) { const id = rollGun(r); G.loot.push(Object.assign(gunItem(id, rollRar(r, rich)), { x, y })); G.loot.push({ k: 'ammo', a: GUNS[id].ammo, n: GUNS[id].mag * 2, x: x + 1, y: y + .6 }); }
        else if (k < .6) G.loot.push({ k: 'ammo', a: ['light', 'medium', 'shells', 'heavy'][Math.floor(r() * 4)], n: 30, x, y });
        else if (k < .75) G.loot.push({ k: 'band', n: 3, x, y }); else if (k < .85) G.loot.push({ k: 'med', n: 1, x, y });
        else if (k < .95) G.loot.push({ k: 'shp', n: 1, x, y }); else G.loot.push({ k: 'armor', n: 50, x, y });
    };
    for (const f of W.floors) for (let i = 0; i < 3; i++) drop(f.x + 1.5 + r() * (f.w - 3), f.y + 1.5 + r() * (f.h - 3), true);
    for (let i = 0; i < 90; i++) { const x = rnd(6, MAP - 6), y = rnd(6, MAP - 6); if (!blocked(x, y, 1)) drop(x, y, false); }
}
function start() {
    G.ps = [G.me = mkP(SV.name || myName() || 'You', false, SKINS[SV.skin].c)];
    const names = NAMES.slice().sort(() => Math.random() - .5);
    for (let i = 1; i < N; i++) G.ps.push(mkP(names[i % names.length], true, `hsl(${(i * 37) % 360},60%,55%)`));
    makeLoot(); G.bullets = []; G.fx = []; G.feed = []; G.t = 0;
    // the plane crosses the island on a random line
    const a = Math.random() * 6.28, cx = MAP / 2 + rnd(-30, 30), cy = MAP / 2 + rnd(-30, 30);
    G.plane = { x0: cx - Math.cos(a) * 170, y0: cy - Math.sin(a) * 170, x1: cx + Math.cos(a) * 170, y1: cy + Math.sin(a) * 170, t: 0, dur: 22 };
    G.zone = { x: rnd(70, 170), y: rnd(70, 170), r: 170, tx: 0, ty: 0, tr: 0, from: null, stage: 0, wait: 45, shrink: 0, dmg: 1 };
    nextZone();
    G.phase = 'play'; SV.games++; save(); big('Press SPACE to jump'); paintUI();
}
const ZSTAGES = [{ r: 110, wait: 50, shrink: 30, dmg: 1 }, { r: 70, wait: 40, shrink: 25, dmg: 2 }, { r: 40, wait: 35, shrink: 20, dmg: 4 }, { r: 20, wait: 30, shrink: 18, dmg: 6 }, { r: 6, wait: 25, shrink: 15, dmg: 10 }, { r: 0, wait: 20, shrink: 20, dmg: 15 }];
function nextZone() {
    const z = G.zone, s = ZSTAGES[Math.min(z.stage, ZSTAGES.length - 1)], d = Math.max(0, z.r - s.r) * Math.random(), a = Math.random() * 6.28;
    z.from = { x: z.x, y: z.y, r: z.r }; z.tx = clamp(z.x + Math.cos(a) * d, s.r, MAP - s.r); z.ty = clamp(z.y + Math.sin(a) * d, s.r, MAP - s.r); z.tr = s.r; z.wait = s.wait; z.shrink = s.shrink; z.t = 0; z.dmg = s.dmg; z.state = 'wait';
}
function zoneStep(dt) {
    const z = G.zone; z.t += dt;
    if (z.state === 'wait' && z.t >= z.wait) { z.state = 'shrink'; z.t = 0; big('The storm is closing in!'); sfx('storm'); }
    else if (z.state === 'shrink') { const k = clamp(z.t / z.shrink, 0, 1); z.x = z.from.x + (z.tx - z.from.x) * k; z.y = z.from.y + (z.ty - z.from.y) * k; z.r = z.from.r + (z.tr - z.from.r) * k; if (k >= 1) { z.stage++; nextZone(); } }
    for (const p of G.ps) if (p.alive && p.state === 'ground' && Math.hypot(p.x - z.x, p.y - z.y) > z.r) { p.stormT = (p.stormT || 0) + dt; if (p.stormT > 1) { p.stormT = 0; hurt(p, z.dmg, null, true); } }
}
function hurt(p, d, by, storm) {
    if (!p.alive) return;
    if (!storm && p.sh > 0) { const s = Math.min(p.sh, d); p.sh -= s; d -= s; }
    p.hp -= d; p.hitT = .15; p.use = null;
    if (by === G.me) G.hitMark = .15;
    if (p.hp <= 0) {
        p.alive = false; p.place = G.ps.filter(q => q.alive).length + 1;
        if (by) { by.kills++; if (by === G.me) { SV.kills++; sfx('kill'); } }
        feed((by ? by.name + ' 💥 ' : '🌀 ') + p.name, by === G.me || p === G.me);
        // drop everything
        p.guns.forEach((gg, i) => { if (gg) G.loot.push(Object.assign({}, gg, { x: p.x + rnd(-1, 1), y: p.y + rnd(-1, 1) })); });
        for (const a in p.ammo) if (p.ammo[a] > 0) G.loot.push({ k: 'ammo', a, n: p.ammo[a], x: p.x + rnd(-1.5, 1.5), y: p.y + rnd(-1.5, 1.5) });
        if (p.med) G.loot.push({ k: 'med', n: p.med, x: p.x + rnd(-1, 1), y: p.y + rnd(-1, 1) });
        if (p.band) G.loot.push({ k: 'band', n: p.band, x: p.x + rnd(-1, 1), y: p.y + rnd(-1, 1) });
        const left = G.ps.filter(q => q.alive);
        if (p === G.me) return endGame(false);
        if (left.length === 1 && left[0] === G.me) return endGame(true);
    }
}
function endGame(won) {
    if (G.phase !== 'play') return;
    const place = won ? 1 : G.me.place; G.phase = 'over';
    const coins = Math.max(2, Math.round((N - place) * 1.5)) + G.me.kills * 5 + (won ? 50 : 0);
    SV.coins += coins; if (won) SV.wins++; if (place <= 5) SV.top5++; SV.best = SV.best ? Math.min(SV.best, place) : place; save();
    G.result = { won, place, kills: G.me.kills, coins };
    sfx(won ? 'win' : 'die'); setTimeout(paintUI, won ? 800 : 1200); big(won ? '#1 VICTORY ROYALE' : 'Eliminated · #' + place);
}
// ---- guns ----
function gunOf(p) { return p.guns[p.cur]; }
function fire(p) {
    const gi = gunOf(p); if (!gi || p.cd > 0 || p.rel > 0 || p.use) return;
    if (p.mag[p.cur] <= 0) return reload(p);
    const G0 = GUNS[gi.id], rk = RAR[gi.r].k; p.mag[p.cur]--; p.cd = G0.rate;
    for (let i = 0; i < (G0.pellets || 1); i++) {
        const a = p.aim + rnd(-1, 1) * G0.spread * (p.bot ? 1.6 + (p.sloppy || 0) : 1) * (p.sprint ? 1.8 : 1);
        G.bullets.push({ x: p.x + Math.cos(p.aim) * .9, y: p.y + Math.sin(p.aim) * .9, vx: Math.cos(a) * G0.speed, vy: Math.sin(a) * G0.speed, left: G0.range, dmg: G0.dmg * rk, by: p, col: RAR[gi.r].c });
    }
    if (p === G.me || Math.hypot(p.x - G.me.x, p.y - G.me.y) < 40) sfx(gi.id);
    if (p.mag[p.cur] <= 0) reload(p);
}
function reload(p) { const gi = gunOf(p); if (!gi || p.rel > 0) return; const G0 = GUNS[gi.id]; if (p.mag[p.cur] >= G0.mag || p.ammo[G0.ammo] <= 0) return; p.rel = G0.rel; }
function finishReload(p) { const gi = gunOf(p); if (!gi) return; const G0 = GUNS[gi.id], need = G0.mag - p.mag[p.cur], take = Math.min(need, p.ammo[G0.ammo]); p.mag[p.cur] += take; p.ammo[G0.ammo] -= take; }
function pickup(p, it) {
    if (it.k === 'gun') {
        // an empty slot first; when both are full you swap the gun in your hands (a bot swaps its worse one)
        let slot = p.guns[0] ? (p.guns[1] ? (p.bot ? (p.guns[0].r <= p.guns[1].r ? 0 : 1) : p.cur) : 1) : 0;
        if (p.guns[slot]) { const old = p.guns[slot]; G.loot.push(Object.assign({}, old, { x: p.x, y: p.y })); p.ammo[GUNS[old.id].ammo] += p.mag[slot]; }
        p.guns[slot] = { k: 'gun', id: it.id, r: it.r }; p.mag[slot] = 0; p.cur = slot; p.rel = 0;
        const G0 = GUNS[it.id], take = Math.min(G0.mag, p.ammo[G0.ammo]); p.mag[slot] = take || Math.ceil(G0.mag / 2); p.ammo[G0.ammo] -= take;
    } else if (it.k === 'ammo') p.ammo[it.a] += it.n;
    else if (it.k === 'band') p.band += it.n; else if (it.k === 'med') p.med += it.n; else if (it.k === 'shp') p.shp += it.n;
    else if (it.k === 'armor') { if (p.sh >= 100) return false; p.sh = Math.min(100, p.sh + it.n); }
    it.gone = true; if (p === G.me) sfx('pick'); return true;
}
function useItem(p, k) {
    if (p.use || !p.alive || p.state !== 'ground') return;
    if (k === 'band' && p.band > 0 && p.hp < 75) p.use = { k, t: 2.5, len: 2.5 };
    else if (k === 'med' && p.med > 0 && p.hp < 100) p.use = { k, t: 5, len: 5 };
    else if (k === 'shp' && p.shp > 0 && p.sh < 100) p.use = { k, t: 3, len: 3 };
}
function finishUse(p) { const k = p.use.k; p.use = null; if (k === 'band') { p.band--; p.hp = Math.min(75, p.hp + 15); } else if (k === 'med') { p.med--; p.hp = 100; } else { p.shp--; p.sh = Math.min(100, p.sh + 50); } if (p === G.me) sfx('heal'); }
// ---- the step ----
function step(dt) {
    if (G.phase !== 'play') { stepFx(dt); return; }
    G.t += dt; const pl = G.plane;
    if (pl.t < pl.dur) pl.t += dt;
    const pk = clamp(pl.t / pl.dur, 0, 1), px = pl.x0 + (pl.x1 - pl.x0) * pk, py = pl.y0 + (pl.y1 - pl.y0) * pk;
    for (const p of G.ps) {
        if (!p.alive) continue;
        if (p.state === 'plane') { p.x = px; p.y = py; const onMap = px > 10 && py > 10 && px < MAP - 10 && py < MAP - 10; if ((p.bot && pk > p.jumpAt && onMap) || pk >= 1) jump(p); continue; }
        if (p.state === 'glide') {
            p.z -= dt / 7; let mx = 0, my = 0;
            if (p.bot) { const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy) || 1; mx = dx / d; my = dy / d; }
            else { const k = G.keys; mx = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0); my = (k.KeyS ? 1 : 0) - (k.KeyW ? 1 : 0); const l = Math.hypot(mx, my) || 1; mx /= l; my /= l; }
            p.x = clamp(p.x + mx * 14 * dt, 2, MAP - 2); p.y = clamp(p.y + my * 14 * dt, 2, MAP - 2);
            if (p.z <= 0) { p.state = 'ground'; p.z = 0; let k = 0; while (blocked(p.x, p.y, .6) && k++ < 50) { p.x += rnd(-2, 2); p.y += rnd(-2, 2); } }
            continue;
        }
        p.cd -= dt; p.hitT = (p.hitT || 0) - dt;
        if (p.rel > 0) { p.rel -= dt; if (p.rel <= 0) finishReload(p); }
        if (p.use) { p.use.t -= dt; if (p.use.t <= 0) finishUse(p); }
        if (p.bot) botStep(p, dt);
        else {
            const k = G.keys; let mx = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0), my = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0);
            const l = Math.hypot(mx, my) || 1; p.sprint = !!(k.ShiftLeft && !G.mouse.down); const sp = (p.use ? 2.2 : p.sprint ? 8 : 5.6) * (inLake(p) ? .55 : 1) * dt;
            slide(p, mx / l * sp, my / l * sp);
            p.aim = Math.atan2(G.mouse.y - p.y, G.mouse.x - p.x);
            if (G.mouse.down) fire(p);
        }
    }
    // bullets
    for (const b of G.bullets) {
        const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt, f = segHit(b.x, b.y, nx, ny);
        let hitP = null, ht = f;
        for (const p of G.ps) { if (!p.alive || p === b.by || p.state !== 'ground') continue; const dx = nx - b.x, dy = ny - b.y, L2 = dx * dx + dy * dy || 1, t = clamp(((p.x - b.x) * dx + (p.y - b.y) * dy) / L2, 0, 1), qx = b.x + dx * t - p.x, qy = b.y + dy * t - p.y; if (qx * qx + qy * qy < .55 * .55 && t < ht) { ht = t; hitP = p; } }
        const sp = Math.hypot(b.vx, b.vy) * dt;
        if (hitP) { const fall = b.left < 8 ? .6 : 1; hurt(hitP, b.dmg * fall, b.by); b.dead = true; G.fx.push({ x: b.x + (nx - b.x) * ht, y: b.y + (ny - b.y) * ht, t: .15, c: '#ef4444' }); }
        else if (f < 1) { b.dead = true; G.fx.push({ x: b.x + (nx - b.x) * f, y: b.y + (ny - b.y) * f, t: .12, c: '#e7e5e4' }); }
        b.x = nx; b.y = ny; b.left -= sp; if (b.left <= 0) b.dead = true;
    }
    G.bullets = G.bullets.filter(b => !b.dead);
    G.loot = G.loot.filter(i => !i.gone);
    zoneStep(dt); stepFx(dt);
    const me = G.me; G.cam.x += ((me.alive ? me.x : (G.spec || me).x) - G.cam.x) * Math.min(1, dt * 8); G.cam.y += ((me.alive ? me.y : (G.spec || me).y) - G.cam.y) * Math.min(1, dt * 8);
}
function stepFx(dt) { for (const f of G.fx) f.t -= dt; G.fx = G.fx.filter(f => f.t > 0); G.hitMark = (G.hitMark || 0) - dt; }
const inLake = p => Math.hypot(p.x - W.lake.x, p.y - W.lake.y) < W.lake.r;
function jump(p) {
    p.state = 'glide'; p.z = 1;
    if (p.bot) { const t = Math.random() < .7 ? W.towns[Math.floor(Math.random() * W.towns.length)] : { x: rnd(20, MAP - 20), y: rnd(20, MAP - 20) }; p.tx = t.x + rnd(-15, 15); p.ty = t.y + rnd(-15, 15); }
    else { big('Steer with WASD'); sfx('jump'); }
}
// bots: loot when unarmed, fight what they see, heal when hurt, keep inside the circle
function botStep(p, dt) {
    p.think -= dt;
    const z = G.zone, gun = gunOf(p), outZ = Math.hypot(p.x - z.x, p.y - z.y) > z.r - 4 || (z.state === 'shrink' && Math.hypot(p.x - z.tx, p.y - z.ty) > z.tr);
    if (p.think <= 0) {
        p.think = rnd(.25, .5);
        // nearest enemy in sight
        p.enemy = null; let bd = gun ? GUNS[gun.id].range * .9 : 14;
        for (const o of G.ps) { if (o === p || !o.alive || o.state !== 'ground') continue; const d = Math.hypot(o.x - p.x, o.y - p.y); if (d < bd && (!inBush(o) || d < 6) && segHit(p.x, p.y, o.x, o.y) >= 1) { bd = d; p.enemy = o; } }
        if (p.hp < 60 && !p.enemy) useItem(p, p.med ? 'med' : 'band'); else if (p.sh < 50 && !p.enemy) useItem(p, 'shp');
        if (outZ) { p.tx = z.state === 'shrink' ? z.tx : z.x; p.ty = z.state === 'shrink' ? z.ty : z.y; p.goal = 'zone'; }
        else if (!p.enemy) {
            // the best loot nearby
            let best = null, bs = 1e9;
            for (const it of G.loot) { const d = Math.hypot(it.x - p.x, it.y - p.y); if (d > 40) continue; let want = it.k === 'gun' ? (!p.guns[0] || !p.guns[1] || it.r > Math.min(...p.guns.map(x => x ? x.r : -1)) ? 0 : 99) : it.k === 'ammo' ? (p.guns.some(x => x && GUNS[x.id].ammo === it.a) ? 8 : 99) : it.k === 'armor' ? (p.sh < 100 ? 4 : 99) : 6; if (want < 50 && d + want < bs) { bs = d + want; best = it; } }
            if (best) { p.tx = best.x; p.ty = best.y; p.goal = best; }
            else if (p.goal !== 'wander' || Math.hypot(p.tx - p.x, p.ty - p.y) < 2) { const a = Math.random() * 6.28, r = Math.random() * z.r * .7; p.tx = clamp(z.x + Math.cos(a) * r, 5, MAP - 5); p.ty = clamp(z.y + Math.sin(a) * r, 5, MAP - 5); p.goal = 'wander'; }
        }
        if (p.guns[1] && p.guns[0] && p.enemy) { const d = Math.hypot(p.enemy.x - p.x, p.enemy.y - p.y), best = d < 12 ? ['shotgun', 'smg'] : ['ar', 'sniper']; const i = p.guns.findIndex(x => x && best.includes(x.id)); if (i >= 0 && i !== p.cur) { p.cur = i; p.rel = 0; } }
        p.strafe = Math.random() < .5 ? -1 : 1; p.sloppy = rnd(.6, 1.6);
    }
    let mx = p.tx - p.x, my = p.ty - p.y;
    if (p.enemy && p.enemy.alive) {
        const e = p.enemy, dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
        p.aim = Math.atan2(dy + e.y * 0, dx) + rnd(-.04, .04);
        if (gun) { const want = GUNS[gun.id].range * .45; mx = (-dy / d) * p.strafe + (d > want ? dx / d : -dx / d * .5); my = (dx / d) * p.strafe + (d > want ? dy / d : -dy / d * .5); fire(p); }
        else { mx = -dx; my = -dy; }
        if (outZ) { mx = z.x - p.x; my = z.y - p.y; }
    }
    const l = Math.hypot(mx, my); if (l > .3) { const sp = (p.use ? 2.2 : 5.2) * (inLake(p) ? .55 : 1) * dt, ox = p.x, oy = p.y; slide(p, mx / l * sp, my / l * sp); if (Math.hypot(p.x - ox, p.y - oy) < sp * .2) { p.tx = p.x + rnd(-8, 8); p.ty = p.y + rnd(-8, 8); } }
    // pick up what it is standing on
    let took = false;
    for (const it of G.loot.slice()) if (!it.gone && Math.hypot(it.x - p.x, it.y - p.y) < 1.4) { if (it.k === 'gun') { if (took || (p.guns[0] && p.guns[1] && it.r <= Math.min(p.guns[0].r, p.guns[1].r))) continue; took = true; } pickup(p, it); }
    if (gun && p.mag[p.cur] < GUNS[gun.id].mag * .3 && !p.enemy) reload(p);
}
const inBush = p => W.bushes.some(b => Math.hypot(b.x - p.x, b.y - p.y) < b.r);
// ---- sound ----
let AC = null;
function noise(len, vol, f) { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); const n = AC.createBuffer(1, AC.sampleRate * len, AC.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), v = AC.createGain(); fl.type = 'lowpass'; fl.frequency.value = f; v.gain.value = vol; s.buffer = n; s.connect(fl); fl.connect(v); v.connect(AC.destination); s.start(); } catch (e) {} }
function tone(f, len, type, f2, vol) { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); const o = AC.createOscillator(), v = AC.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, AC.currentTime); if (f2) o.frequency.exponentialRampToValueAtTime(f2, AC.currentTime + len); v.gain.setValueAtTime(vol || .05, AC.currentTime); v.gain.exponentialRampToValueAtTime(.0005, AC.currentTime + len); o.connect(v); v.connect(AC.destination); o.start(); o.stop(AC.currentTime + len); } catch (e) {} }
function sfx(k) {
    if (k === 'pistol') noise(.12, .15, 2500); else if (k === 'smg') noise(.07, .1, 3000); else if (k === 'shotgun') noise(.3, .3, 1200); else if (k === 'ar') noise(.1, .16, 2200); else if (k === 'sniper') noise(.5, .35, 900);
    else if (k === 'pick') tone(800, .08, 'square', 1200, .03); else if (k === 'heal') tone(500, .3, 'sine', 900, .05); else if (k === 'kill') tone(900, .15, 'square', 1400, .05);
    else if (k === 'jump') tone(300, .5, 'sine', 120, .05); else if (k === 'storm') tone(90, 1.2, 'sawtooth', 60, .05); else if (k === 'win') [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, .3, 'square', 0, .05), i * 130)); else if (k === 'die') tone(300, .8, 'sawtooth', 60, .07);
}
// ---- drawing ----
function fit() { const d = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * d; cv.height = innerHeight * d; }
addEventListener('resize', fit); fit();
let S = 20;
function draw() {
    const Wd = cv.width, H = cv.height, me = G.me, air = me && (me.state === 'plane' || me.state === 'glide');
    S = Math.min(Wd, H) / (air ? 70 + (me.state === 'plane' ? 40 : me.z * 30) : 46);
    const cx = G.cam.x, cy = G.cam.y, X = x => Wd / 2 + (x - cx) * S, Y = y => H / 2 + (y - cy) * S;
    g.fillStyle = '#1e40af'; g.fillRect(0, 0, Wd, H);
    g.fillStyle = '#65a30d'; g.fillRect(X(0), Y(0), MAP * S, MAP * S);
    g.fillStyle = '#4d7c0f'; for (let i = 0; i < MAP; i += 12) for (let j = 0; j < MAP; j += 12) if ((i + j) % 24 === 0) g.fillRect(X(i), Y(j), 12 * S, 12 * S);
    g.fillStyle = '#fde68a'; g.globalAlpha = .6; g.strokeStyle = '#fde68a'; g.lineWidth = 3 * S; g.strokeRect(X(0), Y(0), MAP * S, MAP * S); g.globalAlpha = 1;
    g.fillStyle = '#0ea5e9'; g.beginPath(); g.arc(X(W.lake.x), Y(W.lake.y), W.lake.r * S, 0, 7); g.fill();
    const vis = (x, y, m) => X(x) > -m * S && X(x) < Wd + m * S && Y(y) > -m * S && Y(y) < H + m * S;
    for (const f of W.floors) if (vis(f.x + f.w / 2, f.y + f.h / 2, 20)) { g.fillStyle = f.col; g.fillRect(X(f.x), Y(f.y), f.w * S, f.h * S); }
    g.fillStyle = '#44403c'; for (const w of W.walls) if (vis(w.x0, w.y0, 20)) g.fillRect(X(w.x0), Y(w.y0), (w.x1 - w.x0) * S, (w.y1 - w.y0) * S);
    // loot
    for (const it of G.loot) {
        if (!vis(it.x, it.y, 2)) continue; const x = X(it.x), y = Y(it.y);
        if (it.k === 'gun') { g.fillStyle = RAR[it.r].c; g.globalAlpha = .35; g.beginPath(); g.arc(x, y, .9 * S, 0, 7); g.fill(); g.globalAlpha = 1; g.fillStyle = '#1f2937'; g.fillRect(x - .6 * S, y - .15 * S, 1.2 * S, .3 * S); g.fillStyle = RAR[it.r].c; g.fillRect(x - .6 * S, y - .15 * S, .3 * S, .3 * S); }
        else { g.font = Math.round(.9 * S) + 'px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText({ ammo: '📦', band: '🩹', med: '💊', shp: '🧪', armor: '🦺' }[it.k], x, y); }
    }
    // players on the ground
    for (const p of G.ps) {
        if (!p.alive || p.state !== 'ground' || !vis(p.x, p.y, 3)) continue;
        const hid = inBush(p) && p !== me && Math.hypot(p.x - me.x, p.y - me.y) > 6; if (hid) continue;
        const x = X(p.x), y = Y(p.y), gi = gunOf(p);
        if (gi) { g.strokeStyle = '#1f2937'; g.lineWidth = .28 * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(p.aim) * 1.2 * S, y + Math.sin(p.aim) * 1.2 * S); g.stroke(); }
        g.fillStyle = p.hitT > 0 ? '#fff' : p.col; g.beginPath(); g.arc(x, y, .55 * S, 0, 7); g.fill(); g.strokeStyle = '#1f2937'; g.lineWidth = 2; g.stroke();
        if (p.sh > 0) { g.strokeStyle = '#60a5fa'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, .75 * S, -Math.PI / 2, -Math.PI / 2 + p.sh / 100 * 6.28); g.stroke(); }
        if (p !== me) { g.fillStyle = '#000a'; g.fillRect(x - .7 * S, y - 1.2 * S, 1.4 * S, .18 * S); g.fillStyle = '#22c55e'; g.fillRect(x - .7 * S, y - 1.2 * S, 1.4 * S * p.hp / 100, .18 * S); }
        if (p.use) { g.strokeStyle = '#fde047'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, .95 * S, -Math.PI / 2, -Math.PI / 2 + (1 - p.use.t / p.use.len) * 6.28); g.stroke(); }
    }
    // bullets
    for (const b of G.bullets) { if (!vis(b.x, b.y, 2)) continue; g.strokeStyle = b.col; g.lineWidth = .12 * S; g.beginPath(); g.moveTo(X(b.x), Y(b.y)); g.lineTo(X(b.x - b.vx * .012), Y(b.y - b.vy * .012)); g.stroke(); }
    for (const f of G.fx) { g.fillStyle = f.c; g.globalAlpha = f.t * 6; g.beginPath(); g.arc(X(f.x), Y(f.y), .3 * S, 0, 7); g.fill(); } g.globalAlpha = 1;
    // trees and bushes on top (you can hide under bushes)
    for (const t of W.bushes) if (vis(t.x, t.y, 3)) { g.fillStyle = 'rgba(21,128,61,.85)'; g.beginPath(); g.arc(X(t.x), Y(t.y), t.r * S, 0, 7); g.fill(); }
    for (const t of W.rocks) if (vis(t.x, t.y, 4)) { g.fillStyle = '#78716c'; g.beginPath(); g.arc(X(t.x), Y(t.y), t.r * S, 0, 7); g.fill(); g.fillStyle = '#a8a29e'; g.beginPath(); g.arc(X(t.x - t.r * .25), Y(t.y - t.r * .25), t.r * .45 * S, 0, 7); g.fill(); }
    for (const t of W.trees) if (vis(t.x, t.y, 5)) { g.fillStyle = '#713f12'; g.beginPath(); g.arc(X(t.x), Y(t.y), t.r * .45 * S, 0, 7); g.fill(); g.fillStyle = 'rgba(22,101,52,.82)'; g.beginPath(); g.arc(X(t.x), Y(t.y), t.r * 1.5 * S, 0, 7); g.fill(); }
    // the storm
    const z = G.zone;
    if (z) {
        const zr = Math.max(0, z.r) * S; g.beginPath(); g.rect(0, 0, Wd, H); g.moveTo(X(z.x) + zr, Y(z.y)); g.arc(X(z.x), Y(z.y), zr, 0, Math.PI * 2); g.fillStyle = 'rgba(126,34,206,.35)'; g.fill('evenodd');
        g.strokeStyle = '#c084fc'; g.lineWidth = 3; g.beginPath(); g.arc(X(z.x), Y(z.y), Math.max(0, z.r) * S, 0, 7); g.stroke();
        if (z.state === 'wait' || z.state === 'shrink') { g.strokeStyle = '#fff'; g.setLineDash([8, 8]); g.lineWidth = 2; g.beginPath(); g.arc(X(z.tx), Y(z.ty), z.tr * S, 0, 7); g.stroke(); g.setLineDash([]); }
    }
    // the plane and gliders
    if (G.plane && G.plane.t < G.plane.dur) { const pl = G.plane, k = pl.t / pl.dur, x = pl.x0 + (pl.x1 - pl.x0) * k, y = pl.y0 + (pl.y1 - pl.y0) * k, a = Math.atan2(pl.y1 - pl.y0, pl.x1 - pl.x0); g.save(); g.translate(X(x), Y(y)); g.rotate(a); g.fillStyle = '#e5e7eb'; g.fillRect(-3 * S, -.6 * S, 6 * S, 1.2 * S); g.fillRect(-.6 * S, -4 * S, 1.4 * S, 8 * S); g.fillRect(-3 * S, -1.6 * S, .8 * S, 3.2 * S); g.restore(); }
    for (const p of G.ps) if (p.alive && p.state === 'glide') { const x = X(p.x), y = Y(p.y); g.fillStyle = p === me ? '#fde047' : '#f472b6'; g.beginPath(); g.moveTo(x - 1.3 * S, y + .3 * S); g.lineTo(x, y - .8 * S); g.lineTo(x + 1.3 * S, y + .3 * S); g.fill(); g.fillStyle = p.col; g.beginPath(); g.arc(x, y + .5 * S, .35 * S, 0, 7); g.fill(); }
    if (me && me.alive && me.state === 'ground' && G.hitMark > 0) { const mx = Wd / 2 + (G.mouse.x - cx) * S, my = H / 2 + (G.mouse.y - cy) * S; g.strokeStyle = '#fff'; g.lineWidth = 2; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.moveTo(mx + a * 6, my + b * 6); g.lineTo(mx + a * 12, my + b * 12); g.stroke(); } }
    drawMinimap(Wd, H);
}
function drawMinimap(Wd, H) {
    const sz = G.bigMap ? Math.min(Wd, H) * .8 : Math.min(Wd, H) * .22, x0 = G.bigMap ? (Wd - sz) / 2 : 16, y0 = G.bigMap ? (H - sz) / 2 : 16, k = sz / MAP;
    g.fillStyle = 'rgba(30,64,175,.85)'; g.fillRect(x0 - 4, y0 - 4, sz + 8, sz + 8); g.fillStyle = '#65a30d'; g.fillRect(x0, y0, sz, sz);
    g.fillStyle = '#0ea5e9'; g.beginPath(); g.arc(x0 + W.lake.x * k, y0 + W.lake.y * k, W.lake.r * k, 0, 7); g.fill();
    g.fillStyle = '#a8a29e'; for (const f of W.floors) g.fillRect(x0 + f.x * k, y0 + f.y * k, f.w * k, f.h * k);
    if (G.bigMap) { g.fillStyle = '#fff'; g.font = 'bold 13px system-ui'; g.textAlign = 'center'; for (const t of W.towns) g.fillText(t.n, x0 + t.x * k, y0 + (t.y - 20) * k); }
    const z = G.zone; if (z) { g.strokeStyle = '#c084fc'; g.lineWidth = 2; g.beginPath(); g.arc(x0 + z.x * k, y0 + z.y * k, Math.max(0, z.r) * k, 0, 7); g.stroke(); g.strokeStyle = '#fff'; g.setLineDash([4, 4]); g.beginPath(); g.arc(x0 + z.tx * k, y0 + z.ty * k, z.tr * k, 0, 7); g.stroke(); g.setLineDash([]); }
    if (G.plane && G.plane.t < G.plane.dur) { g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x0 + G.plane.x0 * k, y0 + G.plane.y0 * k); g.lineTo(x0 + G.plane.x1 * k, y0 + G.plane.y1 * k); g.stroke(); }
    const me = G.me; if (me) { g.fillStyle = '#fde047'; g.beginPath(); g.arc(x0 + me.x * k, y0 + me.y * k, 4, 0, 7); g.fill(); g.strokeStyle = '#000'; g.stroke(); }
}
// ---- UI ----
let bigT = 0;
function big(t) { const e = $('big'); if (e) { e.textContent = t; e.style.opacity = 1; clearTimeout(bigT); bigT = setTimeout(() => e.style.opacity = 0, 2200); } }
function feed(t, mine) { G.feed.unshift({ t, mine }); G.feed = G.feed.slice(0, 6); const e = $('feed'); if (e) e.innerHTML = G.feed.map(x => `<div class="${x.mine ? 'me' : ''}">${esc(x.t)}</div>`).join(''); }
function myName() { try { const L = window.parent && window.parent.HGGrapevine, me = L && L.me(); if (me) return me.name; } catch (e) {} return ''; }
function paintUI() {
    let h = '<div id="big"></div>';
    if (G.phase === 'play') h += `<div id="hud-top"><div class="pill">👥 <b id="al"></b> alive</div><div class="pill">💀 <b id="kl"></b></div><div class="pill storm">🌀 <b id="st"></b></div></div><div id="feed"></div>
      <div id="bars"><div class="bar"><i id="shb" style="background:#3b82f6"></i><span id="shs"></span></div><div class="bar"><i id="hpb" style="background:#22c55e"></i><span id="hps"></span></div></div>
      <div id="slots"><div class="slot" id="s0"></div><div class="slot" id="s1"></div></div><div id="items"><div class="slot" id="i-band"></div><div class="slot" id="i-med"></div><div class="slot" id="i-shp"></div></div><div id="prompt" class="hidden"></div>`;
    else if (G.phase === 'over') { const r = G.result; h += `<div class="panel"><h1>${r.won ? '#1 VICTORY' : '#' + r.place}</h1><p class="small">${r.won ? 'Victory Royale! Last one standing out of ' + N + '.' : 'You placed #' + r.place + ' of ' + N + '.'} ${r.kills} kill${r.kills === 1 ? '' : 's'} · +${r.coins} coins</p><button class="btn" id="go">Play again</button><button class="btn alt" id="menu">Menu</button></div>`; }
    else h += `<div class="panel"><h1>BATTLE ROYALE</h1><p class="small">${N} drop in. One walks out. Jump from the plane, loot the towns, and stay out of the storm.</p>
      <input id="nm" maxlength="14" placeholder="Your name" value="${esc(SV.name || myName())}" style="padding:9px 12px;border-radius:10px;border:1px solid #334155;background:#0f172a;color:#fff;font-size:16px;text-align:center">
      <div class="skins">${SKINS.map((s, i) => `<div class="skin ${SV.skin === i ? 'on' : ''} ${SV.own.includes(i) || !s.cost ? '' : 'lock'}" data-sk="${i}" style="background:${s.c}">${SV.own.includes(i) || !s.cost ? '' : '<small>' + s.cost + '</small>'}</div>`).join('')}</div>
      <button class="btn" id="go">DROP IN</button>
      <p class="small">Wins ${SV.wins} · top 5 ${SV.top5} · kills ${SV.kills} · games ${SV.games}${SV.best ? ' · best #' + SV.best : ''} · coins <b style="color:#fde047">${SV.coins}</b><br>WASD move · mouse aim · click shoot · R reload · 1/2 guns · E pick up · 3/4/5 heal · SHIFT sprint · M map</p></div>`;
    ui.innerHTML = h;
    const go = $('go'); if (go) go.onclick = () => { const n = $('nm'); if (n) { SV.name = n.value.trim().slice(0, 14); save(); } start(); };
    const m = $('menu'); if (m) m.onclick = () => { G.phase = 'menu'; paintUI(); };
    const nm = $('nm'); if (nm) nm.onkeydown = e => e.stopPropagation();
    ui.querySelectorAll('[data-sk]').forEach(b => b.onclick = () => { const i = +b.dataset.sk, s = SKINS[i]; if (!SV.own.includes(i) && s.cost) { if (SV.coins < s.cost) return; SV.coins -= s.cost; SV.own.push(i); } SV.skin = i; save(); paintUI(); });
}
function live() {
    if (G.phase !== 'play') return; const me = G.me, z = G.zone;
    const set = (id, v) => { const e = $(id); if (e && e.innerHTML !== v) e.innerHTML = v; };
    set('al', String(G.ps.filter(p => p.alive).length)); set('kl', String(me.kills));
    set('st', z.state === 'wait' ? 'Storm in ' + Math.ceil(z.wait - z.t) + ' s' : 'Closing ' + Math.ceil(z.shrink - z.t) + ' s');
    const hb = $('hpb'); if (hb) hb.style.width = Math.max(0, me.hp) + '%'; set('hps', Math.ceil(Math.max(0, me.hp)) + ' HP');
    const sb = $('shb'); if (sb) sb.style.width = me.sh + '%'; set('shs', Math.ceil(me.sh) + ' SHIELD');
    for (let i = 0; i < 2; i++) { const gi = me.guns[i], e = $('s' + i); if (!e) continue; e.className = 'slot' + (me.cur === i ? ' on' : ''); set('s' + i, gi ? `<b style="color:${RAR[gi.r].c}">${GUNS[gi.id].n}</b>${me.rel > 0 && me.cur === i ? 'Reloading...' : me.mag[i] + ' / ' + me.ammo[GUNS[gi.id].ammo]}<br><small>${i + 1} · ${RAR[gi.r].n}</small>` : `<small>${i + 1} · empty</small>`); }
    set('i-band', '🩹 ' + me.band + '<br><small>3</small>'); set('i-med', '💊 ' + me.med + '<br><small>4</small>'); set('i-shp', '🧪 ' + me.shp + '<br><small>5</small>');
    const near = nearLoot(), pr = $('prompt');
    if (pr) { if (near && me.state === 'ground') { pr.classList.remove('hidden'); set('prompt', 'E: pick up ' + lootName(near)); } else if (me.state === 'plane') { pr.classList.remove('hidden'); set('prompt', 'SPACE: jump'); } else pr.classList.add('hidden'); }
}
function nearLoot() { const me = G.me; let best = null, bd = 1.8; for (const it of G.loot) { const d = Math.hypot(it.x - me.x, it.y - me.y); if (d < bd) { bd = d; best = it; } } return best; }
function lootName(it) { return it.k === 'gun' ? RAR[it.r].n + ' ' + GUNS[it.id].n : it.k === 'ammo' ? it.n + ' ' + it.a + ' ammo' : { band: 'bandages', med: 'medkit', shp: 'shield drink', armor: 'armour (+50 shield)' }[it.k]; }
// ---- input ----
function toWorld(e) { const d = Math.min(2, devicePixelRatio || 1); G.mouse.x = G.cam.x + (e.clientX * d - cv.width / 2) / S; G.mouse.y = G.cam.y + (e.clientY * d - cv.height / 2) / S; }
cv.addEventListener('pointermove', toWorld);
cv.addEventListener('pointerdown', e => { toWorld(e); if (G.phase !== 'play') return; if (G.me.state === 'plane') jump(G.me); else G.mouse.down = true; });
addEventListener('pointerup', () => { G.mouse.down = false; });
addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    G.keys[e.code] = true; if (/Arrow|Space/.test(e.code)) e.preventDefault();
    if (G.phase !== 'play') return; const me = G.me;
    if (e.code === 'Space' && me.state === 'plane') jump(me);
    if (me.state !== 'ground' || !me.alive) return;
    if (e.code === 'KeyR') reload(me); else if (e.code === 'Digit1' || e.code === 'Digit2') { me.cur = e.code === 'Digit1' ? 0 : 1; me.rel = 0; }
    else if (e.code === 'KeyE') { const it = nearLoot(); if (it) pickup(me, it); } else if (e.code === 'Digit3') useItem(me, 'band'); else if (e.code === 'Digit4') useItem(me, 'med'); else if (e.code === 'Digit5') useItem(me, 'shp');
    else if (e.code === 'KeyM') G.bigMap = !G.bigMap;
});
addEventListener('keyup', e => { G.keys[e.code] = false; });
addEventListener('blur', () => { G.keys = {}; G.mouse.down = false; });
addEventListener('wheel', e => { if (G.phase === 'play' && G.me.state === 'ground') { G.me.cur = 1 - G.me.cur; G.me.rel = 0; } }, { passive: true });
// ---- loop ----
let last = performance.now(), liveT = 0;
function frame(now) { requestAnimationFrame(frame); let dt = Math.min(.05, (now - last) / 1000); last = now; while (dt > 0) { const h = Math.min(1 / 60, dt); step(h); dt -= h; } draw(); if ((liveT -= 1) <= 0) { liveT = 6; live(); } }
G.cam.x = 120; G.cam.y = 120; paintUI(); requestAnimationFrame(frame);
Object.assign(window.__br, { start, step, jump, pickup, fire, hurt, botStep });
