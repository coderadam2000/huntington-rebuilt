// ==========================================
// YEET SIMULATOR: launch things as far as humanly possible.
//   Click once to lock the angle (it sweeps up and down), click again to lock the power (hit the green zone for a
//   PERFECT YEET). In the air hold SPACE / the mouse to burn rocket fuel. Trampolines, balloons and speed rings help;
//   birds and puddles do not. Every metre pays cash; spend it on upgrades and new things to throw.
//   Zones: Backyard, Suburbs, Farmland, The Ocean (things skip on water), Desert, Mountains, and high up: Space.
//   Rebirth (from 5,000 m): upgrades and cash reset, every yeet pays +50% more for good.
// World units: metres. x = distance from the thrower, y = height.
// Save (synced, prefix taco): taco.yeet.v1 = { cash, best, total, launches, up: { str, aero, bounce, fuel, luck, wallet }, own: [obj], obj, reb }
// ==========================================
const KEY = 'taco.yeet.v1';
let SV = { cash: 0, best: 0, total: 0, launches: 0, up: { str: 0, aero: 0, bounce: 0, fuel: 0, luck: 0, wallet: 0 }, own: ['duck'], obj: 'duck', reb: 0, perfects: 0 };
try { const o = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; SV = Object.assign(SV, o); SV.up = Object.assign({ str: 0, aero: 0, bounce: 0, fuel: 0, luck: 0, wallet: 0 }, o.up || {}); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(SV)); } catch (e) {} };
const cv = document.getElementById('cv'), g = cv.getContext('2d'), ui = document.getElementById('ui');
const $ = id => document.getElementById(id), rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const fmt = n => n >= 1e9 ? (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'K' : Math.floor(n).toLocaleString();
// things to throw: mass (heavier = keeps speed, falls the same), drag, bounce, cash multiplier
const OBJS = [
    { id: 'duck', n: 'Rubber Duck', e: '🦆', cost: 0, drag: 1, bnc: 1, mult: 1 },
    { id: 'melon', n: 'Watermelon', e: '🍉', cost: 400, drag: .95, bnc: .8, mult: 1.3 },
    { id: 'gnome', n: 'Garden Gnome', e: '🧙', cost: 2000, drag: .85, bnc: .9, mult: 1.6 },
    { id: 'ball', n: 'Beach Ball', e: '🏐', cost: 6000, drag: 1.25, bnc: 1.6, mult: 1.9 },
    { id: 'bowl', n: 'Bowling Ball', e: '🎳', cost: 20000, drag: .6, bnc: .5, mult: 2.4, roll: 1 },
    { id: 'toast', n: 'Toaster', e: '🍞', cost: 75000, drag: .7, bnc: .7, mult: 3.2 },
    { id: 'couch', n: 'Couch', e: '🛋️', cost: 300000, drag: .55, bnc: .85, mult: 4.5 },
    { id: 'rocket', n: 'Toy Rocket', e: '🚀', cost: 1500000, drag: .45, bnc: .9, mult: 6, fuel: 2 },
    { id: 'taco', n: 'Golden Taco', e: '🌮', cost: 8000000, drag: .4, bnc: 1.1, mult: 10 },
    { id: 'ufo', n: 'Tiny UFO', e: '🛸', cost: 50000000, drag: .3, bnc: 1.2, mult: 16, fuel: 3 }];
const UPS = [
    { k: 'str', n: 'Strength', e: '💪', d: 'Throw harder', base: 25, f: 1.55 },
    { k: 'aero', n: 'Aerodynamics', e: '🪶', d: 'Less air drag', base: 40, f: 1.6 },
    { k: 'bounce', n: 'Bounciness', e: '🏀', d: 'Keep more speed on a bounce', base: 60, f: 1.62 },
    { k: 'fuel', n: 'Rocket Fuel', e: '🔥', d: 'Boost in the air (SPACE)', base: 120, f: 1.7 },
    { k: 'luck', n: 'Luck', e: '🍀', d: 'More trampolines, balloons, rings', base: 150, f: 1.75 },
    { k: 'wallet', n: 'Big Wallet', e: '💰', d: '+20% cash per level', base: 200, f: 1.85 }];
const ZONES = [
    { at: 0, n: 'Backyard', sky: ['#7dd3fc', '#e0f2fe'], ground: '#4ade80', dirt: '#a16207', hill: '#22c55e' },
    { at: 250, n: 'Suburbs', sky: ['#60a5fa', '#dbeafe'], ground: '#86efac', dirt: '#92400e', hill: '#94a3b8' },
    { at: 800, n: 'Farmland', sky: ['#fbbf24', '#fef3c7'], ground: '#facc15', dirt: '#78350f', hill: '#65a30d' },
    { at: 2000, n: 'The Ocean', sky: ['#38bdf8', '#e0f2fe'], ground: '#0ea5e9', dirt: '#0369a1', hill: '#0284c7', water: 1 },
    { at: 5000, n: 'Desert', sky: ['#fb923c', '#fed7aa'], ground: '#fcd34d', dirt: '#b45309', hill: '#f59e0b' },
    { at: 10000, n: 'Mountains', sky: ['#818cf8', '#e0e7ff'], ground: '#e2e8f0', dirt: '#64748b', hill: '#475569' },
    { at: 25000, n: 'Candy Land', sky: ['#f472b6', '#fce7f3'], ground: '#f9a8d4', dirt: '#be185d', hill: '#ec4899' }];
const zoneAt = x => { let z = ZONES[0]; for (const q of ZONES) if (x >= q.at) z = q; return z; };
const lvl = k => SV.up[k] || 0, cost = u => Math.round(u.base * Math.pow(u.f, lvl(u.k)));
const objOf = id => OBJS.find(o => o.id === id) || OBJS[0];
// ---- the throw ----
const Y = { phase: 'aim', ang: .6, angT: 0, pow: 0, powT: 0, x: 0, y: 0, vx: 0, vy: 0, rot: 0, spin: 0, fuel: 0, maxFuel: 0, items: [], coins: 0, cam: { x: 0, y: 0, z: 1 }, t: 0, msgT: 0, bounces: 0, perfect: false, nextItem: 30, maxY: 0, hold: false, trail: [] };
window.__yeet = { Y, SV, OBJS, UPS };
function reset() {
    Object.assign(Y, { phase: 'aim', angT: 0, powT: 0, x: 0, y: 2.2, vx: 0, vy: 0, rot: 0, spin: 0, items: [], coins: 0, bounces: 0, perfect: false, nextItem: 25, maxY: 0, trail: [], landed: 0 });
    Y.cam.x = 8; Y.cam.y = 6; Y.cam.z = 1; paintUI();
}
function launch() {
    const o = objOf(SV.obj), p = Y.pow, perfect = p > .7 && p < .82;
    const v = (22 + lvl('str') * 5.5) * (.35 + p * .8) * (perfect ? 1.25 : 1);
    Y.vx = Math.cos(Y.ang) * v; Y.vy = Math.sin(Y.ang) * v; Y.x = 1; Y.y = 2.4; Y.spin = rnd(4, 9);
    Y.maxFuel = Y.fuel = lvl('fuel') * 1.2 + (o.fuel || 0); Y.perfect = perfect; Y.phase = 'fly'; SV.launches++;
    if (perfect) { SV.perfects = (SV.perfects || 0) + 1; toast('PERFECT YEET!'); sfx('perfect'); } else sfx('throw');
    paintUI();
}
// things along the way: made ahead of the flier as it goes
function spawnItems() {
    while (Y.nextItem < Y.x + 260) {
        const x = Y.nextItem, luck = lvl('luck'), r = Math.random(), good = .35 + luck * .05, z = zoneAt(x);
        if (r < good * .45) Y.items.push({ k: z.water ? 'boat' : 'tramp', x, y: 0 });
        else if (r < good * .75) Y.items.push({ k: 'balloon', x, y: rnd(6, 40 + x * .02) });
        else if (r < good) Y.items.push({ k: 'ring', x, y: rnd(4, 30 + x * .015) });
        else if (r < good + .2) Y.items.push({ k: 'bird', x, y: rnd(8, 35 + x * .02), vx: rnd(-6, -2) });
        else if (r < good + .3) Y.items.push({ k: z.water ? 'wave' : 'mud', x, y: 0 });
        for (let i = 0; i < 3; i++) if (Math.random() < .5) Y.items.push({ k: 'coin', x: x + i * 3, y: rnd(1, 20 + x * .01) });
        Y.nextItem += rnd(18, 42) * (1 + x / 4000);
    }
    Y.items = Y.items.filter(it => it.x > Y.x - 80 && !it.used);
}
function step(dt) {
    Y.t += dt;
    if (Y.phase === 'aim') { Y.angT += dt * 1.6; Y.ang = .15 + (Math.sin(Y.angT) * .5 + .5) * 1.2; return; }
    if (Y.phase === 'power') { Y.powT += dt * 1.9; Y.pow = Math.abs((Y.powT % 2) - 1); Y.pow = 1 - Y.pow; return; }
    if (Y.phase !== 'fly') return;
    const o = objOf(SV.obj), drag = .0016 * o.drag * Math.pow(.86, lvl('aero')), sp = Math.hypot(Y.vx, Y.vy);
    // rocket fuel
    if (Y.hold && Y.fuel > 0) { Y.fuel -= dt; const k = 26 * dt / (sp || 1); Y.vx += Y.vx * k + 6 * dt; Y.vy += Y.vy * k * .5 + 9 * dt; if (Math.random() < .5) Y.trail.push({ x: Y.x, y: Y.y, t: .5 }); }
    Y.vx -= Y.vx * sp * drag * dt; Y.vy -= Y.vy * sp * drag * dt; Y.vy -= 9.8 * dt;
    Y.x += Y.vx * dt; Y.y += Y.vy * dt; Y.rot += Y.spin * dt; Y.maxY = Math.max(Y.maxY, Y.y);
    for (const t of Y.trail) t.t -= dt; Y.trail = Y.trail.filter(t => t.t > 0);
    spawnItems();
    for (const it of Y.items) {
        if (it.used) continue;
        if (it.k === 'bird') it.x += it.vx * dt;
        const dx = it.x - Y.x, dy = it.y - Y.y, near = Math.hypot(dx, dy);
        if (it.k === 'coin' && near < 2.2) { it.used = 1; Y.coins += Math.round(5 * (1 + Y.x / 300)); sfx('coin'); }
        else if (it.k === 'balloon' && near < 2.6) { it.used = 1; Y.vy = Math.max(Y.vy, 0) + 14; Y.vx += 4; toast('Balloon!'); sfx('boing'); }
        else if (it.k === 'ring' && near < 3) { it.used = 1; Y.vx *= 1.35; Y.vy += 4; toast('Speed ring!'); sfx('ring'); }
        else if (it.k === 'bird' && near < 2.2) { it.used = 1; Y.vx *= .6; Y.vy *= .5; toast('Bonk! A bird.'); sfx('bonk'); }
        else if ((it.k === 'tramp' || it.k === 'boat') && Math.abs(dx) < 3.5 && Y.y < 1.6 && Y.vy < 0) { it.used = 1; Y.vy = Math.abs(Y.vy) * 1.15 + 12; Y.vx *= 1.1; Y.y = 1.6; toast(it.k === 'boat' ? 'Bounced off a boat!' : 'Trampoline!'); sfx('boing'); }
        else if ((it.k === 'mud' || it.k === 'wave') && Math.abs(dx) < 4 && Y.y < .6) { it.used = 1; Y.vx *= .45; toast(it.k === 'wave' ? 'Splash!' : 'Mud!'); sfx('splat'); }
    }
    // the ground (or the water)
    if (Y.y <= .4) {
        Y.y = .4; const z = zoneAt(Y.x), bk = clamp((.38 + lvl('bounce') * .045) * o.bnc * (z.water ? .7 : 1), .1, .9);
        if (Math.abs(Y.vy) > 3.5) { Y.vy = Math.abs(Y.vy) * bk; Y.vx *= .78 + bk * .2; Y.bounces++; Y.spin *= .7; sfx(z.water ? 'splash' : 'thud'); }
        else { Y.vy = 0; Y.vx *= Math.pow(o.roll ? .55 : z.water ? .2 : .12, dt); Y.spin = Y.vx * .3; if (Y.vx < .6) land(); }
    }
    // camera: follow, zoom out when high or fast
    // keep the ground in view: zoom out as it climbs (until space, then follow it up)
    const high = Y.y > 600, zt = clamp(Math.min(1 / (1 + sp / 150), high ? .08 : 21 / (Y.y + 8)), .025, 1);
    Y.cam.z += (zt - Y.cam.z) * Math.min(1, dt * 3); Y.cam.x += (Y.x + 6 / Y.cam.z - Y.cam.x) * Math.min(1, dt * 6); Y.cam.y += ((high ? Y.y : 6) - Y.cam.y) * Math.min(1, dt * 4);
}
function land() {
    Y.phase = 'done'; Y.landed = performance.now();
    const o = objOf(SV.obj), d = Math.floor(Y.x), mult = o.mult * (1 + lvl('wallet') * .2) * (1 + SV.reb * .5) * (Y.perfect ? 1.2 : 1);
    const pay = Math.round(d * mult) + Y.coins, newBest = d > SV.best;
    SV.cash += pay; SV.total += d; if (newBest) SV.best = d; save(); sfx(newBest ? 'best' : 'land');
    Y.result = { d, pay, newBest, alt: Math.floor(Y.maxY), bounces: Y.bounces, zone: zoneAt(Y.x).n };
    paintUI();
}
// ---- sound ----
let AC = null;
function tone(f, len, type, f2, vol) { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); const o = AC.createOscillator(), v = AC.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, AC.currentTime); if (f2) o.frequency.exponentialRampToValueAtTime(f2, AC.currentTime + len); v.gain.setValueAtTime(vol || .06, AC.currentTime); v.gain.exponentialRampToValueAtTime(.0005, AC.currentTime + len); o.connect(v); v.connect(AC.destination); o.start(); o.stop(AC.currentTime + len); } catch (e) {} }
function sfx(k) {
    if (k === 'throw') tone(300, .3, 'triangle', 900); else if (k === 'perfect') { tone(500, .15, 'square', 1000, .05); setTimeout(() => tone(800, .25, 'square', 1600, .05), 120); }
    else if (k === 'coin') tone(1300, .08, 'square', 1800, .03); else if (k === 'boing') tone(200, .35, 'sine', 700, .08); else if (k === 'ring') tone(600, .3, 'sawtooth', 1400, .04);
    else if (k === 'bonk') tone(220, .2, 'square', 90, .07); else if (k === 'splat' || k === 'splash') tone(180, .3, 'sawtooth', 60, .05); else if (k === 'thud') tone(120, .12, 'sine', 60, .1);
    else if (k === 'best') [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, .25, 'square', 0, .05), i * 110)); else if (k === 'land') tone(400, .2, 'triangle', 300);
    else if (k === 'buy') tone(900, .1, 'square', 1300, .04);
}
// ---- drawing ----
function fit() { const d = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * d; cv.height = innerHeight * d; }
addEventListener('resize', fit); fit();
function draw() {
    const W = cv.width, H = cv.height, S = (H / 26) * Y.cam.z, gy = H * .82, z = zoneAt(Y.phase === 'fly' || Y.phase === 'done' ? Y.x : 0);
    const space = clamp((Y.cam.y - 300) / 400, 0, 1);
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, mix(z.sky[0], '#020617', space)); sky.addColorStop(1, mix(z.sky[1], '#1e1b4b', space)); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    if (space > 0) { g.fillStyle = 'rgba(255,255,255,' + space + ')'; for (let i = 0; i < 80; i++) g.fillRect((i * 977 + 13) % W, (i * 613) % (H * .7), 2, 2); }
    const sx = x => W * .3 + (x - Y.cam.x) * S, sy = y => gy - (y - Y.cam.y + 6) * S;
    // far hills (parallax)
    g.fillStyle = z.hill; g.globalAlpha = .45; g.beginPath(); g.moveTo(0, H);
    for (let px = 0; px <= W; px += 20) { const wx = (px / W) * 400 + Y.cam.x * .15; g.lineTo(px, sy(0) - (Math.sin(wx * .05) * 40 + Math.sin(wx * .013) * 70 + 90) * Math.sqrt(Y.cam.z) * (H / 700)); }
    g.lineTo(W, H); g.fill(); g.globalAlpha = 1;
    // clouds
    g.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 8; i++) { const cx = ((i * 431 - Y.cam.x * 6 * Y.cam.z) % (W + 400) + W + 400) % (W + 400) - 200, cy = H * (.1 + (i % 4) * .08); g.beginPath(); g.ellipse(cx, cy, 70, 22, 0, 0, 7); g.ellipse(cx + 40, cy - 12, 45, 20, 0, 0, 7); g.fill(); }
    // ground: colour of the zone under each strip
    const g0 = sy(0);
    for (let px = -20; px < W + 40; px += 40) { const wx = Y.cam.x + (px - W * .3) / S, zz = zoneAt(Math.max(0, wx)); g.fillStyle = zz.ground; g.fillRect(px, g0, 41, H - g0); g.fillStyle = zz.dirt; g.fillRect(px, g0 + 10, 41, H - g0); }
    // distance markers
    const step = Y.cam.z > .6 ? 10 : Y.cam.z > .3 ? 50 : 100;
    g.fillStyle = '#0f172a'; g.font = 'bold ' + Math.round(H / 50) + 'px system-ui'; g.textAlign = 'center';
    for (let m = Math.max(0, Math.floor((Y.cam.x - W * .3 / S) / step) * step); m < Y.cam.x + W / S; m += step) { const px = sx(m); g.fillRect(px - 1, g0 - 12, 3, 12); g.fillText(m + ' m', px, g0 + 30); }
    if (SV.best > 0) { const px = sx(SV.best); g.fillStyle = '#7c3aed'; g.fillRect(px - 2, g0 - 70, 4, 70); g.fillText('BEST ' + SV.best + ' m', px, g0 - 76); }
    // items
    g.textBaseline = 'middle';
    for (const it of Y.items) {
        if (it.used) continue; const px = sx(it.x), py = sy(it.y); if (px < -60 || px > W + 60) continue;
        const e = { tramp: '', boat: '⛵', balloon: '🎈', ring: '', bird: '🐦', mud: '', wave: '🌊', coin: '🪙' }[it.k];
        if (it.k === 'tramp') { g.fillStyle = '#1d4ed8'; g.fillRect(px - 3.5 * S, py - .9 * S, 7 * S, .35 * S); g.fillStyle = '#0f172a'; g.fillRect(px - 3 * S, py - .9 * S, .3 * S, .9 * S); g.fillRect(px + 2.7 * S, py - .9 * S, .3 * S, .9 * S); }
        else if (it.k === 'ring') { g.strokeStyle = '#f59e0b'; g.lineWidth = .5 * S; g.beginPath(); g.ellipse(px, py, 1.2 * S, 2.6 * S, 0, 0, 7); g.stroke(); }
        else if (it.k === 'mud') { g.fillStyle = '#713f12'; g.beginPath(); g.ellipse(px, py, 4 * S, .5 * S, 0, 0, 7); g.fill(); }
        else { g.font = Math.round((it.k === 'coin' ? 1.6 : 3) * S) + 'px serif'; g.fillText(e, px, py - (it.k === 'boat' || it.k === 'wave' ? 1.2 * S : 0)); }
    }
    // the thrower
    const tx = sx(-2.5), ty = sy(0);
    g.fillStyle = '#f97316'; g.fillRect(tx - .7 * S, ty - 3.2 * S, 1.4 * S, 2 * S); g.fillStyle = '#1e3a8a'; g.fillRect(tx - .7 * S, ty - 1.2 * S, .6 * S, 1.2 * S); g.fillRect(tx + .1 * S, ty - 1.2 * S, .6 * S, 1.2 * S);
    g.fillStyle = '#fcd34d'; g.beginPath(); g.arc(tx, ty - 3.9 * S, .7 * S, 0, 7); g.fill(); g.fillStyle = '#0f172a'; g.fillRect(tx + .15 * S, ty - 4.1 * S, .15 * S, .15 * S);
    const armA = Y.phase === 'aim' || Y.phase === 'power' ? -Y.ang - .4 : .9; g.strokeStyle = '#f97316'; g.lineWidth = .4 * S; g.beginPath(); g.moveTo(tx, ty - 2.9 * S); g.lineTo(tx + Math.cos(armA) * 1.8 * S, ty - 2.9 * S + Math.sin(armA) * 1.8 * S); g.stroke();
    // aim arrow
    if (Y.phase === 'aim' || Y.phase === 'power') { g.strokeStyle = '#0f172a'; g.lineWidth = .25 * S; g.setLineDash([.6 * S, .4 * S]); g.beginPath(); g.moveTo(sx(1), sy(2.4)); g.lineTo(sx(1 + Math.cos(Y.ang) * 9), sy(2.4 + Math.sin(Y.ang) * 9)); g.stroke(); g.setLineDash([]); }
    // rocket trail
    for (const t of Y.trail) { g.fillStyle = 'rgba(249,115,22,' + t.t * 1.6 + ')'; g.beginPath(); g.arc(sx(t.x), sy(t.y), (1 - t.t) * 1.6 * S + 2, 0, 7); g.fill(); }
    // the thing
    const o = objOf(SV.obj), ox = Y.phase === 'aim' || Y.phase === 'power' ? sx(1 + Math.cos(-armA) * 0) : sx(Y.x), oy = Y.phase === 'aim' || Y.phase === 'power' ? sy(2.6) : sy(Y.y + .4);
    g.save(); g.translate(ox, oy); g.rotate(Y.rot); g.font = Math.round(Math.max(30, 2.4 * S)) + 'px serif'; g.textAlign = 'center'; g.fillText(o.e, 0, 0); g.restore();
    // off the top of the screen: an arrow with the height
    if (oy < 0) { g.fillStyle = '#0f172a'; g.font = 'bold 18px system-ui'; g.fillText('▲ ' + Math.floor(Y.y) + ' m up', ox, 24); }
}
function mix(a, b, t) { const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)); const A = p(a), B = p(b); return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',') + ')'; }
// ---- UI ----
let toastT = 0;
function toast(t) { const e = $('toast'); if (!e) return; e.textContent = t; e.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => e.style.opacity = 0, 1100); }
function paintUI() {
    const o = objOf(SV.obj), busy = Y.phase === 'fly';
    let h = `<div id="top"><div class="pill">💵 <b>$${fmt(SV.cash)}</b></div><div class="pill best">🏆 Best <b>${fmt(SV.best)} m</b></div>${SV.reb ? `<div class="pill">♻️ Rebirth ${SV.reb} (+${SV.reb * 50}%)</div>` : ''}<div class="pill" id="live"></div></div><div id="toast"></div>`;
    h += `<div id="side" class="${busy ? 'hidden' : ''}"><div class="card"><h3>Upgrades</h3>${UPS.map(u => { const c = cost(u); return `<div class="up"><span class="ic">${u.e}</span><div><b>${u.n}</b> <small>Level ${lvl(u.k)} · ${u.d}</small></div><button class="btn" data-up="${u.k}" ${SV.cash >= c ? '' : 'disabled'}>$${fmt(c)}</button></div>`; }).join('')}</div>
      <div class="card"><h3>Things to yeet</h3><div class="objs">${OBJS.map(x => { const own = SV.own.includes(x.id); return `<div class="obj ${SV.obj === x.id ? 'on' : ''} ${own ? '' : 'lock'}" data-obj="${x.id}" title="${x.n}: cash x${x.mult}"><b>${x.e}</b>${own ? 'x' + x.mult : '$' + fmt(x.cost)}</div>`; }).join('')}</div></div>
      <div class="card"><h3>Rebirth</h3><small>Reset cash and upgrades for +50% cash forever. Needs a best of ${fmt(rebNeed())} m.</small><br><button class="btn alt" id="reb" ${SV.best >= rebNeed() ? '' : 'disabled'}>♻️ Rebirth</button></div></div>`;
    if (Y.phase === 'aim') h += `<div id="mid"><h1>YEET!</h1><p>Click to lock the angle</p></div>`;
    else if (Y.phase === 'power') h += `<div id="mid"><h1>POWER</h1><p>Click in the green for a PERFECT YEET</p></div><div id="meter"><i></i><u></u><span>POWER</span></div>`;
    else if (Y.phase === 'done' && Y.result) { const r = Y.result; h += `<div id="mid"><h1>${fmt(r.d)} m</h1><p>${r.newBest ? '🏆 NEW BEST! · ' : ''}+$${fmt(r.pay)} · ${r.zone} · ${r.bounces} bounces · ${fmt(r.alt)} m high</p><br><button class="btn big" id="again">Yeet again</button></div>`; }
    if (busy) h += `<div id="fuel" class="${Y.maxFuel ? '' : 'hidden'}"><div class="pill">🔥 Fuel (hold SPACE)</div><div class="bar"><i id="fuelbar"></i></div></div>`;
    ui.innerHTML = h;
    ui.querySelectorAll('[data-up]').forEach(b => b.onclick = e => { e.stopPropagation(); buyUp(b.dataset.up); });
    ui.querySelectorAll('[data-obj]').forEach(b => b.onclick = e => { e.stopPropagation(); pickObj(b.dataset.obj); });
    const rb = $('reb'); if (rb) rb.onclick = e => { e.stopPropagation(); rebirth(); };
    const ag = $('again'); if (ag) ag.onclick = e => { e.stopPropagation(); reset(); };
}
const rebNeed = () => 5000 * Math.pow(3, SV.reb);
function buyUp(k) { const u = UPS.find(x => x.k === k), c = cost(u); if (SV.cash < c) return; SV.cash -= c; SV.up[k] = lvl(k) + 1; save(); sfx('buy'); paintUI(); }
function pickObj(id) {
    const o = objOf(id);
    if (!SV.own.includes(id)) { if (SV.cash < o.cost) return toast('Need $' + fmt(o.cost)); SV.cash -= o.cost; SV.own.push(id); sfx('buy'); toast('Unlocked: ' + o.n + '!'); }
    SV.obj = id; save(); paintUI();
}
function rebirth() {
    if (SV.best < rebNeed() || !confirm('Rebirth? Cash and upgrades reset; every yeet pays +50% more forever.')) return;
    SV.reb++; SV.cash = 0; for (const k in SV.up) SV.up[k] = 0; save(); toast('Rebirth ' + SV.reb + '!'); reset();
}
function live() {
    const e = $('live'); if (e) e.innerHTML = Y.phase === 'fly' ? `📏 <b>${fmt(Y.x)} m</b> · ↑ ${Math.floor(Y.y)} m · ${zoneAt(Y.x).n}` : `${objOf(SV.obj).e} ${objOf(SV.obj).n}`;
    const m = document.querySelector('#meter u'); if (m) m.style.left = 'calc(' + (Y.pow * 100).toFixed(1) + '% - 3px)';
    const f = $('fuelbar'); if (f) f.style.width = (Y.maxFuel ? Y.fuel / Y.maxFuel * 100 : 0) + '%';
}
// ---- input ----
function press() {
    if (Y.phase === 'aim') { Y.phase = 'power'; Y.powT = 0; paintUI(); }
    else if (Y.phase === 'power') launch();
    else if (Y.phase === 'done' && performance.now() - Y.landed > 600) reset();
}
cv.addEventListener('pointerdown', () => { if (Y.phase === 'fly') Y.hold = true; else press(); });
addEventListener('pointerup', () => { Y.hold = false; });
addEventListener('keydown', e => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (Y.phase === 'fly') Y.hold = true; else if (!e.repeat) press(); } });
addEventListener('keyup', e => { if (e.code === 'Space') Y.hold = false; });
// ---- loop ----
let last = performance.now(), liveT = 0;
function frame(now) {
    requestAnimationFrame(frame);
    let dt = Math.min(.05, (now - last) / 1000); last = now;
    while (dt > 0) { const h = Math.min(1 / 120, dt); step(h); dt -= h; }
    draw(); if ((liveT -= 1) <= 0) { liveT = 4; live(); }
}
reset(); requestAnimationFrame(frame);
Object.assign(window.__yeet, { step, launch, reset, land, buyUp, pickObj });
