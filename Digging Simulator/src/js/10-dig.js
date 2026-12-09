// ==========================================
// DIGGING SIMULATOR: dig all the way to the centre of the Earth.
//   A/D or ←/→ walk and dig sideways, S/↓ dig down, W/↑ climb your tunnel (and dig up). Ores go in your backpack; when
//   it is full, go up (or T to teleport home) and sell. Spend cash on a better shovel, a bigger backpack, a heat suit
//   (the deep layers burn), a brighter lamp, faster boots and a quicker teleporter. The elevator takes you back down to
//   any 100 km you have reached. Dynamite (E) blasts a 3 x 3 hole.
//   1 tile = 5 km: the inner core starts at 5,150 km (tile 1030) and the centre is at 6,371 km (tile 1274).
//   Reach the centre to win; then rebirth for +50% cash on everything.
// The world is the same every visit (seeded by position) but the holes are not kept: the elevator is how you go back.
// Save (synced, prefix taco): taco.dig.v1 = { cash, up: { shovel, bag, suit, lamp, boots, tele }, deep, best, sold, reb, won, dyn }
// ==========================================
const KEY = 'taco.dig.v1';
let SV = { cash: 0, up: { shovel: 0, bag: 0, suit: 0, lamp: 0, boots: 0, tele: 0 }, deep: 0, best: 0, sold: 0, reb: 0, won: 0, dyn: 0 };
try { const o = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; SV = Object.assign(SV, o); SV.up = Object.assign({ shovel: 0, bag: 0, suit: 0, lamp: 0, boots: 0, tele: 0 }, o.up || {}); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(SV)); } catch (e) {} };
const cv = document.getElementById('cv'), g = cv.getContext('2d'), ui = document.getElementById('ui');
const $ = id => document.getElementById(id), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const fmt = n => n >= 1e12 ? (n / 1e12).toFixed(2) + 'T' : n >= 1e9 ? (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'K' : Math.floor(n).toLocaleString();
const WIDTH = 40, CORE = 1274, KM = 5;
// ---- what the Earth is made of ----
const ORES = {
    coal: { n: 'Coal', c: '#1c1917', v: 2 }, copper: { n: 'Copper', c: '#c2410c', v: 5 }, iron: { n: 'Iron', c: '#a8a29e', v: 9 }, fossil: { n: 'Fossil', c: '#fef3c7', v: 25 },
    silver: { n: 'Silver', c: '#e5e7eb', v: 30 }, gold: { n: 'Gold', c: '#facc15', v: 70 }, quartz: { n: 'Quartz', c: '#f5d0fe', v: 110 }, ruby: { n: 'Ruby', c: '#e11d48', v: 260 },
    sapphire: { n: 'Sapphire', c: '#2563eb', v: 420 }, emerald: { n: 'Emerald', c: '#10b981', v: 650 }, obsidian: { n: 'Obsidian', c: '#4c1d95', v: 1100 }, diamond: { n: 'Diamond', c: '#a5f3fc', v: 2200 },
    magmite: { n: 'Magmite', c: '#f97316', v: 5000 }, ironheart: { n: 'Iron Heart', c: '#94a3b8', v: 12000 }, corestone: { n: 'Core Crystal', c: '#fde047', v: 40000 }, star: { n: 'Star Shard', c: '#ffffff', v: 120000 } };
const LAYERS = [
    { to: 8, n: 'Topsoil', c: '#78350f', c2: '#92400e', hard: 1, heat: 0, ores: [['coal', 6], ['copper', 3]] },
    { to: 40, n: 'Clay', c: '#9a3412', c2: '#7c2d12', hard: 2, heat: 0, ores: [['coal', 5], ['copper', 5], ['iron', 3], ['fossil', 1]] },
    { to: 100, n: 'Stone', c: '#57534e', c2: '#44403c', hard: 4, heat: 0, ores: [['iron', 6], ['silver', 3], ['fossil', 1], ['gold', 1]] },
    { to: 200, n: 'Granite', c: '#78716c', c2: '#57534e', hard: 8, heat: 0, ores: [['silver', 4], ['gold', 4], ['quartz', 2], ['ruby', .6]] },
    { to: 330, n: 'Crystal Caves', c: '#3b0764', c2: '#581c87', hard: 14, heat: 1, ores: [['quartz', 5], ['ruby', 3], ['sapphire', 2], ['emerald', .7]] },
    { to: 500, n: 'Upper Mantle', c: '#7f1d1d', c2: '#991b1b', hard: 24, heat: 2, ores: [['ruby', 3], ['sapphire', 3], ['emerald', 2], ['obsidian', 1]], lava: .03 },
    { to: 700, n: 'Lower Mantle', c: '#9a3412', c2: '#c2410c', hard: 40, heat: 3, ores: [['emerald', 3], ['obsidian', 3], ['diamond', 1.4]], lava: .05 },
    { to: 1030, n: 'Outer Core', c: '#b45309', c2: '#d97706', hard: 65, heat: 4, ores: [['diamond', 3], ['magmite', 2], ['ironheart', .6]], lava: .07 },
    { to: 1274, n: 'Inner Core', c: '#ca8a04', c2: '#eab308', hard: 110, heat: 5, ores: [['magmite', 3], ['ironheart', 2], ['corestone', 1], ['star', .15]], lava: .04 }];
const layerOf = y => LAYERS.find(L => y < L.to) || LAYERS[LAYERS.length - 1];
const SHOVELS = ['Plastic Spoon', 'Garden Trowel', 'Wooden Shovel', 'Iron Shovel', 'Steel Spade', 'Power Drill', 'Jackhammer', 'Diamond Drill', 'Laser Drill', 'Plasma Bore', 'Quantum Digger', 'Core Breaker'];
const SUITS = ['T-shirt', 'Fire Jacket', 'Heat Suit', 'Magma Armour', 'Lava Walker', 'Core Suit'];
const UPS = [
    { k: 'shovel', n: 'Shovel', e: '⛏️', max: SHOVELS.length - 1, base: 30, f: 3.1, show: l => SHOVELS[l] + ' (power ' + power(l) + ')' },
    { k: 'bag', n: 'Backpack', e: '🎒', max: 20, base: 25, f: 2.35, show: l => bagSize(l) + ' slots' },
    { k: 'suit', n: 'Heat Suit', e: '🧯', max: SUITS.length - 1, base: 2500, f: 9, show: l => SUITS[l] + ' (heat ' + l + ')' },
    { k: 'lamp', n: 'Lamp', e: '🔦', max: 8, base: 60, f: 2.6, show: l => 'light ' + (4 + l * 1.5) + ' tiles' },
    { k: 'boots', n: 'Boots', e: '👢', max: 8, base: 80, f: 2.4, show: l => 'speed ' + (100 + l * 18) + '%' },
    { k: 'tele', n: 'Teleporter', e: '🌀', max: 8, base: 150, f: 2.5, show: l => 'every ' + teleCd(l) + ' s' }];
const lv = k => SV.up[k] || 0, power = l => Math.round(Math.pow(1.85, l) * 10) / 10, bagSize = l => Math.round(10 * Math.pow(1.32, l)), teleCd = l => Math.max(5, 45 - l * 5);
const cost = u => Math.round(u.base * Math.pow(u.f, lv(u.k)));
// ---- the world: seeded by position; dug holes are kept only for this visit ----
function hash(x, y, s) { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s + 1, 1442695041) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); h = Math.imul(h ^ h >>> 16, 2246822519); h ^= h >>> 13; return (h >>> 0) / 4294967296; }
const dug = new Set(), mined = new Set();
const K = (x, y) => x + y * 64;
// tile: 0 air, 1 rock, 2 ore (with .o), 3 lava, 4 bedrock wall
function tile(x, y) {
    if (y < 0) return { t: 0 };
    if (x < 0 || x >= WIDTH || y > CORE) return { t: 4 };
    if (dug.has(K(x, y))) return { t: 0 };
    const L = layerOf(y), h = hash(x, y, 1);
    if (y > 12 && h < .025) return { t: 0 };                                     // little caves
    if (L.lava && hash(x, y, 2) < L.lava && y > 2) return { t: 3 };
    const h3 = hash(x, y, 3);
    if (h3 < .11 + y * .00004 && !mined.has(K(x, y))) { let tot = 0; for (const [, w] of L.ores) tot += w; let r = hash(x, y, 4) * tot; for (const [o, w] of L.ores) { r -= w; if (r <= 0) return { t: 2, o }; } }
    return { t: 1 };
}
// ---- the player ----
const P = { x: 20, y: -1, dx: 0, dy: 0, fx: 20, fy: -1, mv: 0, digT: 0, digAt: null, hp: 100, bag: [], teleAt: 0, fallT: 0, dead: false, msgT: 0, face: 1 };
const G = { keys: {}, shop: false, t: 0, win: false };
window.__dig = { P, SV, G, tile, dug, LAYERS };
const depthKm = y => Math.max(0, y) * KM;
function dig(x, y) {
    const t = tile(x, y); if (t.t === 4 || t.t === 0) return true;
    if (t.t === 2 && P.bag.length >= bagSize(lv('bag'))) { say('Backpack full! Go up and sell (T to teleport)'); return false; }
    const L = layerOf(y), need = L.hard * (t.t === 3 ? 2 : 1) * (t.t === 2 ? 1.3 : 1);
    if (L.heat > lv('suit') + 1) { say('Too hot! You need a better heat suit for the ' + L.n); return false; }
    P.digAt = P.digAt && P.digAt.x === x && P.digAt.y === y ? P.digAt : { x, y, p: 0 };
    P.digAt.p += power(lv('shovel')) / need * 0.075 * 60 * G.dt;
    if (Math.random() < .2) sfx('dig');
    if (P.digAt.p >= 1) {
        dug.add(K(x, y)); P.digAt = null;
        if (t.t === 2) { mined.add(K(x, y)); P.bag.push(t.o); sfx('ore'); if (ORES[t.o].v >= 1000) say('Found ' + ORES[t.o].n + '! ($' + fmt(val(t.o)) + ')'); }
        return true;
    }
    return false;
}
const val = o => ORES[o].v * (1 + SV.reb * .5);
function move(dx, dy) {
    if (P.mv > 0) return;
    const nx = P.x + dx, ny = P.y + dy, t = tile(nx, ny);
    if (t.t === 4) return;
    if (dy < 0 && ny < -1) return;
    if (t.t !== 0) { if (!dig(nx, ny)) return; if (tile(nx, ny).t !== 0) return; }
    if (dy < 0 && P.y < 0) return;      // no climbing into the sky
    P.fx = P.x; P.fy = P.y; P.x = nx; P.y = ny; P.mv = .14 / (1 + lv('boots') * .18) * (dy < 0 ? 1.4 : 1);
    if (P.y > SV.deep) { SV.deep = P.y; if (Math.floor(P.y / 20) > Math.floor((P.y - 1) / 20)) save(); }
    if (P.y >= CORE && !G.win) winGame();
}
function step(dt) {
    G.t += dt; G.dt = dt;
    if (G.shop || P.dead) return;
    P.mv = Math.max(0, P.mv - dt);
    const k = G.keys, L = layerOf(Math.max(0, P.y));
    if (P.mv <= 0) {
        if (k.ArrowLeft || k.KeyA) { P.face = -1; move(-1, 0); } else if (k.ArrowRight || k.KeyD) { P.face = 1; move(1, 0); }
        else if (k.ArrowDown || k.KeyS) move(0, 1); else if (k.ArrowUp || k.KeyW) move(0, -1);
        else P.digAt = null;
        // gravity: fall when there is air below and you are not climbing
        if (P.mv <= 0 && tile(P.x, P.y + 1).t === 0 && !(k.ArrowUp || k.KeyW) && P.y >= -1) { P.fallT += dt; if (P.fallT > .06) { P.fallT = 0; P.fx = P.x; P.fy = P.y; P.y++; P.mv = .05; if (P.y > SV.deep) SV.deep = P.y; } }
    }
    // heat and lava
    const hot = Math.max(0, L.heat - lv('suit')) * (P.y > 0 ? 1 : 0), lava = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => tile(P.x + a, P.y + b).t === 3);
    if (hot > 0 || lava) { P.hp -= dt * (hot * 6 + (lava ? 10 : 0)); if (P.hp <= 0) faint(); }
    else if (P.y < 0) P.hp = Math.min(100, P.hp + dt * 25); else P.hp = Math.min(100, P.hp + dt * 2);
    P.msgT -= dt;
}
function faint() {
    P.dead = true; const lost = P.bag.length; P.bag = []; sfx('faint');
    say('You fainted from the heat and lost ' + lost + ' ore. Back to the surface...');
    setTimeout(() => { P.dead = false; P.hp = 100; home(); }, 1600);
}
function home() { P.x = 20; P.y = -1; P.fx = P.x; P.fy = P.y; P.mv = 0; P.digAt = null; }
function tele() {
    const cd = teleCd(lv('tele')) * 1000, left = P.teleAt + cd - Date.now();
    if (P.y < 0) return;
    if (left > 0) return say('Teleporter charging: ' + Math.ceil(left / 1000) + ' s');
    P.teleAt = Date.now(); home(); sfx('tele'); say('Home!');
}
function sell() {
    if (!P.bag.length) return say('Nothing to sell. Go dig!');
    let tot = 0; for (const o of P.bag) tot += val(o);
    SV.cash += tot; SV.sold += P.bag.length; P.bag = []; save(); sfx('sell'); say('Sold for $' + fmt(tot) + '!');
}
function elevator(y) { if (y > SV.deep) return; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) dug.add(K(20 + dx, y + dy)); P.x = 20; P.y = y; P.fx = 20; P.fy = y; G.shop = false; sfx('tele'); say(layerOf(y).n + ', ' + fmt(depthKm(y)) + ' km down'); paintUI(); }
function dynamite() {
    if (SV.dyn <= 0) return say('No dynamite. Buy some at the surface.');
    if (P.y < 0) return;
    SV.dyn--; save(); sfx('boom');
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = P.x + dx, y = P.y + dy, t = tile(x, y); if (t.t === 4 || y < 0) continue; if (layerOf(y).heat > lv('suit') + 1) continue; if (t.t === 2 && P.bag.length < bagSize(lv('bag'))) { mined.add(K(x, y)); P.bag.push(t.o); } if (t.t !== 0) dug.add(K(x, y)); }
}
function winGame() {
    G.win = true; SV.won = (SV.won || 0) + 1; save(); sfx('win');
    G.shop = true; paintUI(true);
}
function rebirth() { if (!SV.won || !confirm('Rebirth? Your cash and upgrades reset; every ore is worth +50% more forever.')) return; SV.reb++; SV.cash = 0; for (const k in SV.up) SV.up[k] = 0; SV.deep = 0; SV.won = 0; save(); dug.clear(); mined.clear(); home(); G.win = false; G.shop = false; paintUI(); }
let sayT = 0;
function say(t) { const e = $('msg'); if (e) { e.textContent = t; e.style.opacity = 1; clearTimeout(sayT); sayT = setTimeout(() => e.style.opacity = 0, 2200); } }
// ---- sound ----
let AC = null;
function tone(f, len, type, f2, vol) { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); const o = AC.createOscillator(), v = AC.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, AC.currentTime); if (f2) o.frequency.exponentialRampToValueAtTime(f2, AC.currentTime + len); v.gain.setValueAtTime(vol || .05, AC.currentTime); v.gain.exponentialRampToValueAtTime(.0005, AC.currentTime + len); o.connect(v); v.connect(AC.destination); o.start(); o.stop(AC.currentTime + len); } catch (e) {} }
function sfx(k) {
    if (k === 'dig') tone(140 + Math.random() * 60, .05, 'square', 80, .02); else if (k === 'ore') tone(900, .12, 'triangle', 1500, .05); else if (k === 'sell') [600, 800, 1000].forEach((f, i) => setTimeout(() => tone(f, .12, 'square', 0, .04), i * 80));
    else if (k === 'tele') tone(300, .4, 'sine', 1400, .06); else if (k === 'boom') tone(80, .6, 'sawtooth', 30, .12); else if (k === 'faint') tone(400, .8, 'sawtooth', 60, .07);
    else if (k === 'buy') tone(700, .1, 'square', 1100, .04); else if (k === 'win') [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => tone(f, .3, 'square', 0, .05), i * 140));
}
// ---- drawing ----
function fit() { const d = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * d; cv.height = innerHeight * d; }
addEventListener('resize', fit); fit();
function draw() {
    const W = cv.width, H = cv.height, T = Math.round(Math.min(W, H) / 15), k = P.mv > 0 ? clamp(P.mv / .14, 0, 1) : 0;
    const px = P.x + (P.fx - P.x) * k * 0, py = P.y, camX = (P.x + .5) * T - W / 2, camY = (py + .5) * T - H / 2;
    g.fillStyle = '#7dd3fc'; g.fillRect(0, 0, W, H);
    const x0 = Math.floor(camX / T) - 1, x1 = Math.ceil((camX + W) / T) + 1, y0 = Math.floor(camY / T) - 1, y1 = Math.ceil((camY + H) / T) + 1;
    // sky things: the town on the surface
    if (y0 < 0) {
        const gy = -camY; g.fillStyle = '#bae6fd'; g.fillRect(0, 0, W, gy);
        const sh = (x, w, h, c, label) => { const sx = x * T - camX; g.fillStyle = c; g.fillRect(sx, gy - h * T, w * T, h * T); g.fillStyle = '#0c0a09'; g.font = 'bold ' + Math.round(T * .35) + 'px system-ui'; g.textAlign = 'center'; g.fillText(label, sx + w * T / 2, gy - h * T - 8); };
        sh(3, 5, 3, '#b45309', '💰 SELL'); sh(10, 6, 3.4, '#1d4ed8', '🛒 UPGRADES'); sh(30, 4, 5, '#57534e', '🛗 ELEVATOR');
    }
    for (let y = Math.max(0, y0); y <= y1; y++) {
        const L = layerOf(y);
        for (let x = x0; x <= x1; x++) {
            const sx = x * T - camX, sy = y * T - camY, t = tile(x, y);
            if (t.t === 0) { g.fillStyle = '#1c1917'; g.fillRect(sx, sy, T + 1, T + 1); continue; }
            if (t.t === 4) { g.fillStyle = '#0c0a09'; g.fillRect(sx, sy, T + 1, T + 1); continue; }
            if (t.t === 3) { g.fillStyle = (G.t * 4 + x + y) % 2 < 1 ? '#f97316' : '#ea580c'; g.fillRect(sx, sy, T + 1, T + 1); continue; }
            g.fillStyle = hash(x, y, 9) < .5 ? L.c : L.c2; g.fillRect(sx, sy, T + 1, T + 1);
            if (y === 0) { g.fillStyle = '#4d7c0f'; g.fillRect(sx, sy, T + 1, T * .25); }
            if (t.t === 2) { const c = ORES[t.o].c; g.fillStyle = c; for (let i = 0; i < 4; i++) { const a = hash(x, y, 10 + i), b = hash(x, y, 20 + i); g.fillRect(sx + T * (.15 + a * .55), sy + T * (.15 + b * .55), T * .22, T * .22); } if (ORES[t.o].v >= 2200) { g.fillStyle = 'rgba(255,255,255,' + (.3 + Math.sin(G.t * 5 + x) * .3) + ')'; g.fillRect(sx + T * .45, sy + T * .45, T * .1, T * .1); } }
        }
    }
    // digging cracks
    if (P.digAt) { const sx = P.digAt.x * T - camX, sy = P.digAt.y * T - camY; g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < P.digAt.p * 6; i++) { g.moveTo(sx + T / 2, sy + T / 2); g.lineTo(sx + T * hash(i, 1, 5), sy + T * hash(i, 2, 5)); } g.stroke(); }
    // the digger
    const sx = P.x * T - camX, sy = P.y * T - camY;
    g.fillStyle = '#f59e0b'; g.fillRect(sx + T * .25, sy + T * .05, T * .5, T * .22);             // helmet
    g.fillStyle = '#fde68a'; g.fillRect(sx + T * .3, sy + T * .25, T * .4, T * .25);
    g.fillStyle = '#2563eb'; g.fillRect(sx + T * .25, sy + T * .5, T * .5, T * .3); g.fillStyle = '#1e3a8a'; g.fillRect(sx + T * .28, sy + T * .8, T * .16, T * .2); g.fillRect(sx + T * .56, sy + T * .8, T * .16, T * .2);
    g.fillStyle = '#0c0a09'; g.fillRect(sx + T * (P.face > 0 ? .55 : .35), sy + T * .33, T * .08, T * .08);
    g.fillStyle = '#fef08a'; g.fillRect(sx + T * .45, sy + T * .1, T * .1, T * .1);
    // darkness with a light around you
    if (P.y > 2) {
        const r = (4 + lv('lamp') * 1.5) * T, cx = sx + T / 2, cy = sy + T / 2, gr = g.createRadialGradient(cx, cy, r * .3, cx, cy, r);
        const dark = clamp(P.y / 60, .4, .97); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,' + dark + ')');
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
    }
    // heat haze
    const L = layerOf(Math.max(0, P.y)), hot = Math.max(0, L.heat - lv('suit'));
    if (hot > 0) { g.fillStyle = 'rgba(239,68,68,' + (.08 + .05 * Math.sin(G.t * 6)) * hot + ')'; g.fillRect(0, 0, W, H); }
}
// ---- UI ----
function paintUI(won) {
    const size = bagSize(lv('bag')), here = P.y < 0;
    let h = `<div id="hud"><div class="row"><div class="pill">💵 <b>$${fmt(SV.cash)}</b></div><div class="pill bag ${P.bag.length >= size ? 'full' : ''}" id="bagp">🎒 <b>${P.bag.length}/${size}</b></div><div class="pill" id="dep"></div><div class="pill">🧨 ${SV.dyn}</div></div>
      <div class="bar"><i id="hpbar" style="background:#ef4444"></i></div><div class="pill" style="font-size:12px">${SHOVELS[lv('shovel')]} · ${SUITS[lv('suit')]}${SV.reb ? ' · ♻️ x' + (1 + SV.reb * .5) : ''}</div></div>
      <div id="depthbar"><i id="dmark"></i><u style="top:${(SV.deep / CORE * 100).toFixed(1)}%"></u>${LAYERS.map((L, i) => i === 0 || (LAYERS[i - 1].to >= 100) ? `<span style="top:${((i ? LAYERS[i - 1].to : 0) / CORE * 100).toFixed(1)}%">${i ? L.n : 'Surface'}</span>` : '').join('')}</div>
      <div id="msg"></div><div id="help">A/D walk & dig · S dig down · W climb · E dynamite · T teleport home${here ? ' · at the surface: SELL, UPGRADES, ELEVATOR' : ''}</div>
      <div id="acts">${here ? '<button class="btn go" id="b-sell">💰 Sell (Q)</button><button class="btn" id="b-shop">🛒 Upgrades & Elevator (U)</button>' : '<button class="btn alt" id="b-tele">🌀 Teleport home (T)</button>'}</div>`;
    if (G.shop) {
        if (won) h += `<div id="shop"><h2>🌍 You reached the centre of the Earth!</h2><p class="sub">6,371 km down. Incredible digging. Rebirth to start over with +50% on every ore, or keep digging for Star Shards.</p><button class="btn go" id="b-reb">♻️ Rebirth</button> <button class="btn alt" id="b-close">Keep digging</button></div>`;
        else h += `<div id="shop"><h2>🛒 Upgrades</h2><div class="sub">You have $${fmt(SV.cash)}. Deepest: ${fmt(depthKm(SV.deep))} km (${layerOf(SV.deep).n}).</div>
          <div class="ups">${UPS.map(u => { const l = lv(u.k), mx = l >= u.max, c = cost(u); return `<div class="up"><b>${u.e} ${u.n}</b><small>${u.show(l)}</small>${mx ? '<span class="nx">MAX</span>' : `<span class="nx">Next: ${u.show(l + 1)}</span><button class="btn" data-up="${u.k}" ${SV.cash >= c ? '' : 'disabled'}>$${fmt(c)}</button>`}</div>`; }).join('')}
          <div class="up"><b>🧨 Dynamite</b><small>Blasts 3 x 3 (E). You have ${SV.dyn}.</small><button class="btn" id="b-dyn" ${SV.cash >= dynCost() ? '' : 'disabled'}>$${fmt(dynCost())} for 3</button></div></div>
          <h2 style="margin-top:14px">🛗 Elevator</h2><div class="sub">Ride down to any 100 km you have reached.</div><div class="elev">${elevStops().map(y => `<button class="btn alt" data-el="${y}">${fmt(depthKm(y))} km · ${layerOf(y).n}</button>`).join('') || '<span class="sub">Dig past 100 km first.</span>'}</div>
          ${SV.won ? '<p><button class="btn go" id="b-reb">♻️ Rebirth (+50% cash)</button></p>' : ''}<p><button class="btn alt" id="b-close">Close (U)</button></p></div>`;
    }
    ui.innerHTML = h;
    const on = (id, f) => { const e = $(id); if (e) e.onclick = (ev) => { ev.stopPropagation(); f(); }; };
    on('b-sell', () => { sell(); paintUI(); }); on('b-shop', () => { G.shop = true; paintUI(); }); on('b-tele', () => { tele(); paintUI(); }); on('b-close', () => { G.shop = false; paintUI(); }); on('b-reb', rebirth);
    on('b-dyn', () => { const c = dynCost(); if (SV.cash < c) return; SV.cash -= c; SV.dyn += 3; save(); sfx('buy'); paintUI(); });
    ui.querySelectorAll('[data-up]').forEach(b => b.onclick = () => { const u = UPS.find(x => x.k === b.dataset.up), c = cost(u); if (SV.cash < c || lv(u.k) >= u.max) return; SV.cash -= c; SV.up[u.k] = lv(u.k) + 1; save(); sfx('buy'); paintUI(); });
    ui.querySelectorAll('[data-el]').forEach(b => b.onclick = () => elevator(+b.dataset.el));
    G.uiKey = uiKey();
}
const dynCost = () => Math.round(40 * Math.pow(1.6, Math.min(30, Math.floor(SV.deep / 60))));
const elevStops = () => { const out = []; for (let y = 20; y <= SV.deep; y += 20) out.push(y); return out; };
const uiKey = () => [P.y < 0, P.bag.length, SV.cash, G.shop, SV.dyn, lv('bag')].join('|');
function live() {
    if (G.uiKey !== uiKey()) paintUI();
    const d = $('dep'); if (d) d.textContent = '⛏️ ' + fmt(depthKm(P.y)) + ' km · ' + (P.y < 0 ? 'Surface' : layerOf(P.y).n);
    const hb = $('hpbar'); if (hb) hb.style.width = Math.max(0, P.hp) + '%';
    const m = $('dmark'); if (m) m.style.top = (clamp(P.y, 0, CORE) / CORE * 100) + '%';
}
// ---- input ----
addEventListener('keydown', e => {
    G.keys[e.code] = true; if (/Arrow|Space/.test(e.code)) e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'KeyT') tele(); else if (e.code === 'KeyE') dynamite();
    else if (e.code === 'KeyQ' && P.y < 0) sell(); else if (e.code === 'KeyU' && P.y < 0) { G.shop = !G.shop; paintUI(); }
    else if (e.code === 'Escape' && G.shop) { G.shop = false; paintUI(); }
});
addEventListener('keyup', e => { G.keys[e.code] = false; });
addEventListener('blur', () => { G.keys = {}; });
// touch / mouse: hold on a side of the digger to go that way
cv.addEventListener('pointerdown', e => { const dx = e.clientX - innerWidth / 2, dy = e.clientY - innerHeight / 2; G.keys = {}; G.keys[Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'KeyD' : 'KeyA') : (dy > 0 ? 'KeyS' : 'KeyW')] = true; });
addEventListener('pointerup', () => { G.keys = {}; });
// ---- loop ----
let last = performance.now(), liveT = 0;
function frame(now) { requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now; step(dt); draw(); if ((liveT -= dt) <= 0) { liveT = .15; live(); } }
paintUI(); requestAnimationFrame(frame);
Object.assign(window.__dig, { step, move, sell, tele, elevator, dynamite, ORES, UPS, bagSize, layerOf });
