// ==========================================
// BOUNCY CASTLE TYCOON: build the bounciest park in town.
//   Pick something in the Build tab and click the grass to place it (right-click or Esc to stop). Kids come in through
//   the gate, queue at a castle, pay, bounce and leave (maybe via the snack stand). Castles wear out as kids bounce: at
//   100% they go flat until you pump them back up (or hire a Pump Crew). Click a castle to upgrade it, recolour it,
//   change its ticket price or sell it. Decorations raise the park's appeal, which brings more kids.
//   Buy more land at the edges. With $1M earned in all, open a Franchise: a fresh park where everything pays double.
//   Money keeps coming while you are away (up to 2 hours).
// Grid: 32 x 20 tiles; the starting lot is the middle 14 x 10. Visitors walk in a straight line (the grass is open).
// Save (synced, prefix taco): taco.bct.v1 = { cash, earned, items: [{ t, x, y, lv, col, price, wear }], land, staff, fr, at, visits }
// ==========================================
const KEY = 'taco.bct.v1', GW = 32, GH = 20;
const CASTLES = [
    { t: 'mini', n: 'Mini Bouncer', e: '🎈', w: 2, h: 2, cost: 60, cap: 2, time: 6, price: 3, fun: 1, col: '#f472b6' },
    { t: 'classic', n: 'Classic Castle', e: '🏰', w: 3, h: 3, cost: 400, cap: 4, time: 8, price: 5, fun: 2, col: '#60a5fa' },
    { t: 'slide', n: 'Bouncy Slide', e: '🛝', w: 2, h: 4, cost: 1500, cap: 3, time: 5, price: 9, fun: 3, col: '#facc15' },
    { t: 'pirate', n: 'Pirate Ship', e: '🏴‍☠️', w: 4, h: 3, cost: 5000, cap: 6, time: 9, price: 16, fun: 4, col: '#a16207' },
    { t: 'obstacle', n: 'Obstacle Course', e: '🧗', w: 6, h: 2, cost: 15000, cap: 6, time: 10, price: 28, fun: 5, col: '#f97316' },
    { t: 'dragon', n: "Dragon's Lair", e: '🐉', w: 4, h: 4, cost: 45000, cap: 8, time: 10, price: 45, fun: 6, col: '#22c55e' },
    { t: 'space', n: 'Space Station', e: '🚀', w: 4, h: 4, cost: 140000, cap: 10, time: 11, price: 80, fun: 8, col: '#818cf8' },
    { t: 'mega', n: 'Mega Fortress', e: '👑', w: 5, h: 5, cost: 500000, cap: 16, time: 12, price: 150, fun: 10, col: '#e11d48' }];
const DECOS = [
    { t: 'flowers', n: 'Flower Bed', e: '🌷', w: 1, h: 1, cost: 20, appeal: 1 }, { t: 'tree', n: 'Tree', e: '🌳', w: 1, h: 1, cost: 35, appeal: 1.5 },
    { t: 'bench', n: 'Bench', e: '🪑', w: 1, h: 1, cost: 50, appeal: 2 }, { t: 'arch', n: 'Balloon Arch', e: '🎈', w: 2, h: 1, cost: 250, appeal: 5 },
    { t: 'fountain', n: 'Fountain', e: '⛲', w: 2, h: 2, cost: 900, appeal: 10 }, { t: 'statue', n: 'Bouncy Statue', e: '🗽', w: 1, h: 1, cost: 3000, appeal: 18 },
    { t: 'snack', n: 'Snack Stand', e: '🍿', w: 2, h: 2, cost: 300, appeal: 3, shop: 3 }, { t: 'ice', n: 'Ice Cream Cart', e: '🍦', w: 1, h: 2, cost: 2500, appeal: 6, shop: 8 }];
const ALL = CASTLES.concat(DECOS), DEF = t => ALL.find(d => d.t === t);
const COLORS = ['#f472b6', '#60a5fa', '#facc15', '#22c55e', '#f97316', '#a78bfa', '#ef4444', '#14b8a6', '#e11d48', '#ffffff'];
const NAMES = ['Mia', 'Leo', 'Ava', 'Max', 'Zoe', 'Sam', 'Ivy', 'Ben', 'Lily', 'Jay', 'Ruby', 'Finn', 'Nia', 'Owen', 'Ella', 'Kai'];
let SV = { cash: 250, earned: 0, items: [], land: 0, staff: 0, fr: 0, at: Date.now(), visits: 0 };
try { SV = Object.assign(SV, JSON.parse(localStorage.getItem(KEY) || '{}') || {}); } catch (e) {}
// only what the park is, not who is in it (queues hold the kids, and the kids point back at their castle)
const save = () => { SV.at = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(Object.assign({}, SV, { items: SV.items.map(i => ({ t: i.t, x: i.x, y: i.y, lv: i.lv || 0, col: i.col, price: i.price, wear: Math.round(i.wear || 0) })) }))); } catch (e) {} };
const cv = document.getElementById('cv'), g = cv.getContext('2d'), ui = document.getElementById('ui');
const $ = id => document.getElementById(id), rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const fmt = n => n >= 1e9 ? (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'K' : Math.floor(n).toLocaleString();
const mult = () => Math.pow(2, SV.fr || 0);
// land: rings around the middle lot
const LANDS = [{ x0: 9, y0: 5, x1: 23, y1: 15 }, { x0: 7, y0: 4, x1: 25, y1: 16, cost: 2000 }, { x0: 5, y0: 3, x1: 27, y1: 17, cost: 15000 }, { x0: 3, y0: 2, x1: 29, y1: 18, cost: 90000 }, { x0: 1, y0: 1, x1: 31, y1: 19, cost: 400000 }];
const landNow = () => LANDS[Math.min(SV.land, LANDS.length - 1)];
const GATE = { x: 16, y: 19.6 };
const STAFF = [{ n: 'Pump Crew', d: 'Pumps flat castles back up by itself', cost: 1200 }, { n: 'Pump Crew II', d: 'Repairs wear before it goes flat', cost: 12000 }, { n: 'Pump Crew III', d: 'Castles wear out half as fast', cost: 120000 }];
// ---- the park ----
const B = { kids: [], sel: null, build: null, tab: 'build', hover: null, t: 0, spawnT: 0, msgT: 0, income: [], view: { s: 32, ox: 0, oy: 0 } };
window.__bct = { SV, B };
function itemsOf(kind) { return SV.items.filter(i => kind === 'castle' ? CASTLES.some(c => c.t === i.t) : !CASTLES.some(c => c.t === i.t)); }
const isCastle = i => CASTLES.some(c => c.t === i.t);
const capOf = i => DEF(i.t).cap + Math.floor((i.lv || 0) / 2), timeOf = i => DEF(i.t).time, priceOf = i => i.price || DEF(i.t).price;
const fairPrice = i => Math.round(DEF(i.t).price * (1 + (i.lv || 0) * .35));
function appeal() { let a = 0; for (const i of SV.items) { const d = DEF(i.t); a += d.appeal || d.fun * 2 * (1 + (i.lv || 0) * .2); } return a; }
function rating() { const r = B.income.length ? B.happy / Math.max(1, B.happyN) : .7; return clamp(r, 0, 1); }
function fits(d, x, y, skip) {
    const L = landNow(); if (x < L.x0 || y < L.y0 || x + d.w > L.x1 || y + d.h > L.y1) return false;
    if (x <= GATE.x && x + d.w > GATE.x - 1 && y + d.h > L.y1 - 2) return false;        // keep the gate clear
    for (const i of SV.items) { if (i === skip) continue; const e = DEF(i.t); if (x < i.x + e.w && x + d.w > i.x && y < i.y + e.h && y + d.h > i.y) return false; }
    return true;
}
function place(t, x, y) {
    const d = DEF(t); if (!fits(d, x, y) || SV.cash < d.cost) return false;
    SV.cash -= d.cost; const it = { t, x, y, lv: 0, col: d.col || null, wear: 0, q: [], in: [] }; SV.items.push(it); save(); sfx('build'); return it;
}
// visitors
function spawnKid() {
    const castles = SV.items.filter(i => isCastle(i) && i.wear < 100); if (!castles.length) return;
    const k = { x: GATE.x + rnd(-.5, .5), y: GATE.y, tx: 0, ty: 0, st: 'walk', target: null, t: 0, col: COLORS[Math.floor(Math.random() * 8)], name: NAMES[Math.floor(Math.random() * NAMES.length)], spent: 0, happy: .6 + Math.random() * .2, rides: 0, want: 1 + Math.floor(Math.random() * 3) };
    pickCastle(k); B.kids.push(k);
}
function pickCastle(k) {
    // the most fun castle with room in its queue; a high price puts kids off
    let best = null, bs = -1e9;
    for (const i of SV.items) {
        if (!isCastle(i) || i.wear >= 100) continue; const d = DEF(i.t), q = (i.q || []).length;
        const s = d.fun * 3 - q * 1.2 - Math.max(0, priceOf(i) / fairPrice(i) - 1) * 8 + Math.random() * 3 - Math.hypot(i.x - k.x, i.y - k.y) * .05;
        if (q < capOf(i) * 3 && s > bs) { bs = s; best = i; }
    }
    if (!best) { k.st = 'leave'; k.tx = GATE.x; k.ty = GATE.y + 1; return; }
    const d = DEF(best.t); k.target = best; k.st = 'walk'; k.tx = best.x + d.w / 2; k.ty = best.y + d.h + .4;
}
function kidStep(k, dt) {
    const sp = 2.6 * dt;
    if (k.st === 'walk' || k.st === 'leave' || k.st === 'snack') {
        const dx = k.tx - k.x, dy = k.ty - k.y, d = Math.hypot(dx, dy);
        if (d > .1) { k.x += dx / d * Math.min(sp, d); k.y += dy / d * Math.min(sp, d); return; }
        if (k.st === 'leave') { k.gone = true; B.happy += k.happy; B.happyN++; return; }
        if (k.st === 'snack') { const s = k.shop; const d2 = DEF(s.t), pay = Math.round(d2.shop * mult()); earn(pay, k.x, k.y); k.happy += .08; k.st = 'leave'; k.tx = GATE.x; k.ty = GATE.y + 1; return; }
        const c = k.target; if (!c || c.wear >= 100 || !SV.items.includes(c)) return pickCastle(k);
        c.q = c.q || []; c.q.push(k); k.st = 'queue'; k.t = 0;
    } else if (k.st === 'queue') {
        const c = k.target; k.t += dt;
        if (!SV.items.includes(c) || c.wear >= 100) { c.q = (c.q || []).filter(x => x !== k); return pickCastle(k); }
        const qi = c.q.indexOf(k), d = DEF(c.t); k.x += (c.x + d.w / 2 - .4 * qi - k.x) * Math.min(1, dt * 4); k.y += (c.y + d.h + .5 + (qi % 2) * .3 - k.y) * Math.min(1, dt * 4);
        if (k.t > 25) { k.happy -= .3; c.q = c.q.filter(x => x !== k); k.st = 'leave'; k.tx = GATE.x; k.ty = GATE.y + 1; toast(k.name + ' got bored of waiting'); return; }
        c.in = c.in || [];
        if (qi === 0 && c.in.length < capOf(c)) {
            c.q.shift(); c.in.push(k); k.st = 'bounce'; k.t = 0; k.bx = rnd(.3, d.w - .3); k.by = rnd(.3, d.h - .3);
            const pay = Math.round(priceOf(c) * mult()); earn(pay, c.x + d.w / 2, c.y); k.spent += pay; SV.visits++;
            k.happy += .25 - Math.max(0, priceOf(c) / fairPrice(c) - 1) * .4;
        }
    } else if (k.st === 'bounce') {
        const c = k.target; k.t += dt;
        if (!SV.items.includes(c)) { k.st = 'leave'; k.tx = GATE.x; k.ty = GATE.y + 1; return; }
        k.x = c.x + k.bx + Math.sin(k.t * 3 + k.bx) * .3; k.y = c.y + k.by;
        c.wear = Math.min(100, (c.wear || 0) + dt * .06 * (SV.staff >= 3 ? .5 : 1) / (1 + (c.lv || 0) * .1));
        if (c.wear >= 100) { c.in = c.in.filter(x => x !== k); k.st = 'leave'; k.happy -= .2; k.tx = GATE.x; k.ty = GATE.y + 1; if (!c.flatSaid) { c.flatSaid = 1; toast(DEF(c.t).n + ' went flat! Click it to pump it up.'); sfx('flat'); } return; }
        if (k.t > timeOf(c)) {
            c.in = c.in.filter(x => x !== k); k.rides++;
            if (k.rides < k.want) return pickCastle(k);
            const shops = SV.items.filter(i => DEF(i.t).shop);
            if (shops.length && Math.random() < .6) { const s = shops[Math.floor(Math.random() * shops.length)], d = DEF(s.t); k.shop = s; k.st = 'snack'; k.tx = s.x + d.w / 2; k.ty = s.y + d.h + .3; }
            else { k.st = 'leave'; k.tx = GATE.x; k.ty = GATE.y + 1; }
        }
    }
}
const pops = [];
function earn(n, x, y) { SV.cash += n; SV.earned += n; B.income.push({ n, at: B.t }); pops.push({ x, y, t: 1, s: '+$' + fmt(n) }); if (Math.random() < .3) sfx('coin'); }
function step(dt) {
    B.t += dt;
    // kids arrive: more with more appeal and a better rating
    const rate = Math.min(6, (.25 + Math.sqrt(appeal()) * .12) * (.5 + rating()));
    B.spawnT -= dt * rate; if (B.spawnT <= 0) { B.spawnT = 1; if (B.kids.length < 60 + SV.items.length * 4) spawnKid(); }
    for (const k of B.kids) kidStep(k, dt);
    B.kids = B.kids.filter(k => !k.gone);
    // staff
    for (const i of SV.items) if (isCastle(i)) {
        if (SV.staff >= 1 && i.wear >= 100) { i.pump = (i.pump || 0) + dt; if (i.pump > 6) { i.wear = 0; i.pump = 0; i.flatSaid = 0; } }
        if (SV.staff >= 2 && i.wear > 70 && i.wear < 100) i.wear = Math.max(0, i.wear - dt * 2);
    }
    B.income = B.income.filter(x => B.t - x.at < 60);
    for (const p of pops) p.t -= dt * .8;
    while (pops.length && pops[0].t <= 0) pops.shift();
    if (B.happyN > 200) { B.happy *= .5; B.happyN *= .5; }
}
B.happy = 0; B.happyN = 0;
const perMin = () => B.income.reduce((a, x) => a + x.n, 0) * (60 / Math.max(10, Math.min(60, B.t)));
// money while away: a share of what the castles would make, up to 2 hours
function offline() {
    const away = Math.min(7200, (Date.now() - (SV.at || Date.now())) / 1000); if (away < 60) return;
    let rate = 0; for (const i of SV.items) if (isCastle(i)) rate += priceOf(i) * capOf(i) / timeOf(i) * .25;
    const got = Math.round(rate * away * mult()); if (got <= 0) return;
    SV.cash += got; SV.earned += got; save();
    setTimeout(() => toast('While you were away: +$' + fmt(got)), 600);
}
// ---- sound ----
let AC = null;
function tone(f, len, type, f2, vol) { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); const o = AC.createOscillator(), v = AC.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, AC.currentTime); if (f2) o.frequency.exponentialRampToValueAtTime(f2, AC.currentTime + len); v.gain.setValueAtTime(vol || .05, AC.currentTime); v.gain.exponentialRampToValueAtTime(.0005, AC.currentTime + len); o.connect(v); v.connect(AC.destination); o.start(); o.stop(AC.currentTime + len); } catch (e) {} }
function sfx(k) { if (k === 'coin') tone(1200, .06, 'square', 1600, .02); else if (k === 'build') tone(300, .25, 'sine', 900, .07); else if (k === 'flat') tone(500, .6, 'sawtooth', 80, .05); else if (k === 'pump') tone(200, .4, 'sine', 600, .06); else if (k === 'buy') tone(700, .1, 'square', 1100, .04); }
// ---- drawing ----
function fit() { const d = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * d; cv.height = innerHeight * d; }
addEventListener('resize', fit); fit();
function layout() {
    const d = Math.min(2, devicePixelRatio || 1), aw = cv.width - 330 * d, s = Math.floor(Math.min(aw / GW, cv.height / GH));
    B.view = { s, ox: Math.floor((aw - s * GW) / 2), oy: Math.floor((cv.height - s * GH) / 2), d };
}
function shade(c, k) { const n = parseInt(c.slice(1), 16), r = n >> 16, gg = n >> 8 & 255, b = n & 255, f = x => clamp(Math.round(x * k), 0, 255); return 'rgb(' + f(r) + ',' + f(gg) + ',' + f(b) + ')'; }
function drawCastle(i, s, X, Y, ghost) {
    const d = DEF(i.t), w = d.w * s, h = d.h * s, col = i.col || d.col || '#f472b6', flat = i.wear >= 100, bob = flat ? 0 : Math.sin(B.t * 6 + i.x) * s * .04 * ((i.in || []).length ? 1 : .2);
    g.globalAlpha = ghost ? .55 : 1;
    if (!d.cap) {   // a decoration
        g.fillStyle = 'rgba(0,0,0,.12)'; g.beginPath(); g.ellipse(X + w / 2, Y + h * .85, w * .4, h * .18, 0, 0, 7); g.fill();
        g.fillStyle = '#000'; g.font = Math.round(Math.min(w, h) * .85) + 'px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(d.e, X + w / 2, Y + h / 2); g.globalAlpha = 1; return;
    }
    const inset = s * .12, by = Y + inset - bob, bh = h - inset * 2;
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(X + inset + s * .1, Y + inset + s * .15, w - inset * 2, bh);
    if (flat) { g.fillStyle = shade(col, .7); g.beginPath(); g.ellipse(X + w / 2, Y + h * .6, w * .48, h * .3, 0, 0, 7); g.fill(); g.font = Math.round(s * .7) + 'px serif'; g.textAlign = 'center'; g.fillText('💨', X + w / 2, Y + h * .5); g.globalAlpha = 1; return; }
    // floor, walls and towers
    g.fillStyle = shade(col, .85); g.fillRect(X + inset, by, w - inset * 2, bh);
    g.fillStyle = shade(col, 1.15); g.fillRect(X + inset * 2, by + inset, w - inset * 4, bh - inset * 2);
    g.strokeStyle = shade(col, .6); g.lineWidth = Math.max(1, s * .06); g.strokeRect(X + inset, by, w - inset * 2, bh);
    const tr = s * .32;
    for (const [tx, ty] of [[X + inset, by], [X + w - inset, by], [X + inset, by + bh], [X + w - inset, by + bh]]) {
        g.fillStyle = shade(col, .95); g.beginPath(); g.arc(tx, ty, tr, 0, 7); g.fill();
        g.fillStyle = '#facc15'; g.beginPath(); g.moveTo(tx - tr * .7, ty - tr * .2); g.lineTo(tx, ty - tr * 1.5); g.lineTo(tx + tr * .7, ty - tr * .2); g.fill();
    }
    // a flag and the emoji
    g.font = Math.round(Math.min(w, h) * .38) + 'px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(d.e, X + w / 2, by + bh / 2);
    if (i.lv) { g.fillStyle = '#1e293b'; g.font = 'bold ' + Math.round(s * .35) + 'px system-ui'; g.fillText('★' + i.lv, X + w - s * .5, by + s * .45); }
    g.globalAlpha = 1;
}
function draw() {
    layout(); const { s, ox, oy } = B.view, W = cv.width, H = cv.height, L = landNow();
    g.fillStyle = '#3f6212'; g.fillRect(0, 0, W, H);
    // land you own vs land for sale
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
        const own = x >= L.x0 && x < L.x1 && y >= L.y0 && y < L.y1;
        g.fillStyle = own ? ((x + y) % 2 ? '#84cc16' : '#7cc414') : ((x + y) % 2 ? '#4d7c0f' : '#4a770e'); g.fillRect(ox + x * s, oy + y * s, s + 1, s + 1);
    }
    g.strokeStyle = '#fef9c3'; g.lineWidth = 3; g.setLineDash([8, 6]); g.strokeRect(ox + L.x0 * s, oy + L.y0 * s, (L.x1 - L.x0) * s, (L.y1 - L.y0) * s); g.setLineDash([]);
    // path from the gate (decoration only)
    g.fillStyle = '#d6d3d1'; g.fillRect(ox + (GATE.x - 1) * s, oy + (L.y1 - 1) * s, 2 * s, (GH - L.y1 + 1) * s);
    g.fillStyle = '#db2777'; g.fillRect(ox + (GATE.x - 1.6) * s, oy + (L.y1 - .3) * s, s * .5, s * .9); g.fillRect(ox + (GATE.x + 1.1) * s, oy + (L.y1 - .3) * s, s * .5, s * .9);
    g.font = 'bold ' + Math.round(s * .45) + 'px system-ui'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText('ENTRANCE', ox + GATE.x * s, oy + (L.y1 + .9) * s);
    // things, back to front
    const order = SV.items.slice().sort((a, b) => a.y - b.y);
    for (const i of order) drawCastle(i, s, ox + i.x * s, oy + i.y * s);
    for (const i of SV.items) if (isCastle(i) && i.wear > 60 && i.wear < 100) { const d = DEF(i.t); g.fillStyle = i.wear > 85 ? '#ef4444' : '#f59e0b'; g.fillRect(ox + i.x * s + 4, oy + (i.y + d.h) * s - 8, (d.w * s - 8) * i.wear / 100, 5); }
    // kids
    for (const k of B.kids.slice().sort((a, b) => a.y - b.y)) {
        const jump = k.st === 'bounce' ? Math.abs(Math.sin(k.t * 7 + k.bx * 3)) * s * .5 : 0, X = ox + k.x * s, Y = oy + k.y * s - jump;
        g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(ox + k.x * s, oy + k.y * s + s * .12, s * .16, s * .06, 0, 0, 7); g.fill();
        g.fillStyle = k.col; g.fillRect(X - s * .12, Y - s * .3, s * .24, s * .3); g.fillStyle = '#fcd9b6'; g.beginPath(); g.arc(X, Y - s * .38, s * .12, 0, 7); g.fill();
    }
    // build ghost
    if (B.build && B.hover) { const d = DEF(B.build), ok = fits(d, B.hover.x, B.hover.y) && SV.cash >= d.cost; drawCastle({ t: B.build, x: B.hover.x, y: B.hover.y, col: d.col, wear: 0 }, s, ox + B.hover.x * s, oy + B.hover.y * s, true); g.strokeStyle = ok ? '#22c55e' : '#ef4444'; g.lineWidth = 3; g.strokeRect(ox + B.hover.x * s, oy + B.hover.y * s, d.w * s, d.h * s); }
    if (B.sel && SV.items.includes(B.sel)) { const d = DEF(B.sel.t); g.strokeStyle = '#fff'; g.lineWidth = 3; g.setLineDash([6, 4]); g.strokeRect(ox + B.sel.x * s - 3, oy + B.sel.y * s - 3, d.w * s + 6, d.h * s + 6); g.setLineDash([]); }
    // money pops
    g.font = 'bold ' + Math.round(s * .45) + 'px system-ui'; g.textAlign = 'center';
    for (const p of pops) { g.globalAlpha = clamp(p.t, 0, 1); g.fillStyle = '#14532d'; g.fillText(p.s, ox + p.x * s + 1, oy + (p.y - (1 - p.t) * 1.5) * s + 1); g.fillStyle = '#4ade80'; g.fillText(p.s, ox + p.x * s, oy + (p.y - (1 - p.t) * 1.5) * s); }
    g.globalAlpha = 1;
}
// ---- UI ----
let toastT = 0;
function toast(t) { const e = $('toast'); if (e) { e.textContent = t; e.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => e.style.opacity = 0, 2200); } }
function stars() { const r = rating(); return '★★★★★'.slice(0, Math.max(1, Math.round(r * 5))) + '☆☆☆☆☆'.slice(0, 5 - Math.max(1, Math.round(r * 5))); }
function paintUI() {
    let h = `<div id="top"><div class="pill">💵 <b>$${fmt(SV.cash)}</b></div><div class="pill" id="pm"></div><div class="pill">🧒 <span id="kc"></span> kids · ✨ appeal <span id="ap"></span></div><div class="pill">Rating <span class="st" id="rt"></span></div>${SV.fr ? `<div class="pill">🏢 Franchise ${SV.fr} (x${mult()})</div>` : ''}</div><div id="toast"></div>`;
    h += `<div id="tip">${B.build ? 'Click the grass to place ' + DEF(B.build).n + ' · right-click or Esc to stop' : 'Pick something to build, or click a castle to manage it'}</div>`;
    h += `<div id="panel"><div class="tabs">${[['build', '🏰 Build'], ['deco', '🌷 Decor'], ['park', '📋 Park']].map(([k, n]) => `<button data-tab="${k}" class="${B.tab === k && !B.sel ? 'on' : ''}">${n}</button>`).join('')}</div>`;
    if (B.sel && SV.items.includes(B.sel)) h += selHtml(B.sel);
    else if (B.tab === 'park') h += parkHtml();
    else h += `<div class="list">${(B.tab === 'build' ? CASTLES : DECOS).map(d => `<div class="item ${B.build === d.t ? 'on' : ''} ${SV.cash >= d.cost ? '' : 'lock'}" data-b="${d.t}"><span class="ic">${d.e}</span><div><b>${d.n}</b><small>${d.cap ? `${d.w}×${d.h} · ${d.cap} kids · $${d.price} a go · fun ${d.fun}` : `${d.w}×${d.h} · appeal +${d.appeal}${d.shop ? ' · sells snacks $' + d.shop : ''}`}</small></div><span class="pr">$${fmt(d.cost)}</span></div>`).join('')}</div>`;
    h += '</div>';
    ui.innerHTML = h; wire(); live();
}
function selHtml(i) {
    const d = DEF(i.t), c = isCastle(i), up = upCost(i), sellBack = Math.round(d.cost * .5 * (1 + (i.lv || 0) * .5));
    return `<div class="info"><h3>${d.e} ${d.n}${i.lv ? ' ★' + i.lv : ''}</h3>${c ? `<div class="stat"><span>Kids at once</span><b>${capOf(i)}</b></div><div class="stat"><span>Ticket</span><b>$${priceOf(i)} (fair: $${fairPrice(i)})</b></div><div class="stat"><span>In the queue</span><b>${(i.q || []).length}</b></div>
      <div class="stat"><span>Wear</span><b>${Math.round(i.wear || 0)}%</b></div><div class="wear"><i style="width:${i.wear || 0}%;background:${i.wear > 85 ? '#ef4444' : '#f59e0b'}"></i></div>
      <div class="row"><button class="btn s" data-pr="-1">− $</button><button class="btn s" data-pr="1">+ $</button><button class="btn y" id="b-pump" ${i.wear > 0 ? '' : 'disabled'}>💨 Pump up ($${fmt(pumpCost(i))})</button></div>
      <div class="row"><button class="btn g" id="b-up" ${SV.cash >= up ? '' : 'disabled'}>⬆️ Upgrade ($${fmt(up)})</button></div>
      <div>Colour</div><div class="cols">${COLORS.map(co => `<i data-col="${co}" class="${i.col === co ? 'on' : ''}" style="background:${co}"></i>`).join('')}</div>` : `<div class="stat"><span>Appeal</span><b>+${d.appeal}</b></div>`}
      <div class="row"><button class="btn s" id="b-move">✋ Move</button><button class="btn r" id="b-sell">Sell (+$${fmt(sellBack)})</button><button class="btn s" id="b-desel">Done</button></div></div>`;
}
function parkHtml() {
    const next = LANDS[SV.land + 1];
    return `<div class="info"><h3>📋 Your park</h3><div class="stat"><span>Earned in all</span><b>$${fmt(SV.earned)}</b></div><div class="stat"><span>Visits</span><b>${fmt(SV.visits)}</b></div><div class="stat"><span>Castles</span><b>${itemsOf('castle').length}</b></div>
      <h3>🗺️ Land</h3>${next ? `<button class="btn g" id="b-land" ${SV.cash >= next.cost ? '' : 'disabled'}>Buy more land ($${fmt(next.cost)})</button>` : '<div>You own all the land!</div>'}
      <h3>👷 Staff</h3>${STAFF.map((s, k) => `<div class="stat"><span>${s.n}: ${s.d}</span>${SV.staff > k ? '<b>✔</b>' : SV.staff === k ? `<button class="btn" data-staff="${k}" ${SV.cash >= s.cost ? '' : 'disabled'}>$${fmt(s.cost)}</button>` : '<b>🔒</b>'}</div>`).join('')}
      <h3>🏢 Franchise</h3><div style="font-size:13px">Start a fresh park where everything pays double (forever). Needs $${fmt(frNeed())} earned in all.</div><button class="btn y" id="b-fr" ${SV.earned >= frNeed() ? '' : 'disabled'}>Open a franchise</button></div>`;
}
const upCost = i => Math.round(DEF(i.t).cost * .6 * Math.pow(1.7, i.lv || 0)), pumpCost = i => Math.round(DEF(i.t).cost * .02 + 5);
const frNeed = () => 1e6 * Math.pow(5, SV.fr || 0);
function wire() {
    ui.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { B.tab = b.dataset.tab; B.sel = null; B.build = null; paintUI(); });
    ui.querySelectorAll('[data-b]').forEach(b => b.onclick = () => { B.build = B.build === b.dataset.b ? null : b.dataset.b; paintUI(); });
    const on = (id, f) => { const e = $(id); if (e) e.onclick = f; };
    const i = B.sel;
    on('b-desel', () => { B.sel = null; paintUI(); });
    on('b-up', () => { const c = upCost(i); if (SV.cash < c) return; SV.cash -= c; i.lv = (i.lv || 0) + 1; i.price = fairPrice(i); save(); sfx('buy'); paintUI(); });
    on('b-pump', () => { const c = pumpCost(i); if (SV.cash < c) return; SV.cash -= c; i.wear = 0; i.flatSaid = 0; save(); sfx('pump'); paintUI(); });
    on('b-sell', () => { const d = DEF(i.t); SV.cash += Math.round(d.cost * .5 * (1 + (i.lv || 0) * .5)); SV.items = SV.items.filter(x => x !== i); for (const k of B.kids) if (k.target === i && k.st !== 'leave') { k.st = 'leave'; k.tx = GATE.x; k.ty = GATE.y + 1; } B.sel = null; save(); paintUI(); });
    on('b-move', () => { B.moving = i; B.build = null; toast('Click where it should go'); });
    on('b-land', () => { const n = LANDS[SV.land + 1]; if (!n || SV.cash < n.cost) return; SV.cash -= n.cost; SV.land++; save(); sfx('build'); toast('More land!'); paintUI(); });
    on('b-fr', () => { if (SV.earned < frNeed() || !confirm('Open a franchise? You start a fresh park (cash, castles and land reset) and everything pays double, forever.')) return; SV.fr = (SV.fr || 0) + 1; SV.cash = 150; SV.items = []; SV.land = 0; SV.staff = 0; B.kids = []; save(); toast('Franchise ' + SV.fr + ' open! Everything pays x' + mult()); paintUI(); });
    ui.querySelectorAll('[data-pr]').forEach(b => b.onclick = () => { i.price = Math.max(1, priceOf(i) + (+b.dataset.pr) * Math.max(1, Math.round(fairPrice(i) * .1))); save(); paintUI(); });
    ui.querySelectorAll('[data-col]').forEach(b => b.onclick = () => { i.col = b.dataset.col; save(); paintUI(); });
    ui.querySelectorAll('[data-staff]').forEach(b => b.onclick = () => { const s = STAFF[+b.dataset.staff]; if (SV.cash < s.cost) return; SV.cash -= s.cost; SV.staff++; save(); sfx('buy'); paintUI(); });
}
function live() {
    const a = $('pm'); if (a) a.innerHTML = '📈 <b>$' + fmt(perMin()) + '</b>/min'; const k = $('kc'); if (k) k.textContent = B.kids.length; const ap = $('ap'); if (ap) ap.textContent = Math.round(appeal()); const r = $('rt'); if (r) r.textContent = stars();
    const top = ui.querySelector('.pill b'); if (top) top.textContent = '$' + fmt(SV.cash);
}
// ---- input ----
function cell(e) { const { s, ox, oy, d } = B.view; return { x: Math.floor(((e.clientX * d) - ox) / s), y: Math.floor(((e.clientY * d) - oy) / s), fx: ((e.clientX * d) - ox) / s, fy: ((e.clientY * d) - oy) / s }; }
cv.addEventListener('pointermove', e => { const c = cell(e); const d = B.build ? DEF(B.build) : B.moving ? DEF(B.moving.t) : null; B.hover = d ? { x: c.x - Math.floor(d.w / 2), y: c.y - Math.floor(d.h / 2) } : c; });
cv.addEventListener('contextmenu', e => { e.preventDefault(); B.build = null; B.moving = null; paintUI(); });
cv.addEventListener('pointerdown', e => {
    if (e.button === 2) return;
    const c = cell(e);
    if (B.moving) { const d = DEF(B.moving.t), x = c.x - Math.floor(d.w / 2), y = c.y - Math.floor(d.h / 2); if (fits(d, x, y, B.moving)) { B.moving.x = x; B.moving.y = y; B.moving.q = []; B.moving.in = []; for (const k of B.kids) if (k.target === B.moving) { k.st = 'leave'; k.tx = GATE.x; k.ty = GATE.y + 1; } save(); sfx('build'); } else toast('It does not fit there'); B.moving = null; return; }
    if (B.build) {
        const d = DEF(B.build), x = c.x - Math.floor(d.w / 2), y = c.y - Math.floor(d.h / 2);
        if (SV.cash < d.cost) { toast('Not enough money'); return; }
        if (!place(B.build, x, y)) toast('It does not fit there');
        paintUI(); return;
    }
    const hit = SV.items.slice().reverse().find(i => { const d = DEF(i.t); return c.fx >= i.x && c.fx < i.x + d.w && c.fy >= i.y && c.fy < i.y + d.h; });
    B.sel = hit || null;
    if (hit && isCastle(hit) && hit.wear >= 100 && SV.cash >= pumpCost(hit)) { SV.cash -= pumpCost(hit); hit.wear = 0; hit.flatSaid = 0; sfx('pump'); toast('Pumped back up!'); save(); }
    paintUI();
});
addEventListener('keydown', e => { if (e.code === 'Escape') { B.build = null; B.sel = null; B.moving = null; paintUI(); } });
// ---- loop ----
let last = performance.now(), uiT = 0, saveT = 0;
function frame(now) {
    requestAnimationFrame(frame); let dt = Math.min(.1, (now - last) / 1000); last = now;
    step(dt); draw();
    if ((uiT -= dt) <= 0) { uiT = .5; live(); }
    if ((saveT -= dt) <= 0) { saveT = 10; save(); }
}
// a fresh park gets one castle to start
for (const i of SV.items) { i.q = []; i.in = []; }
if (!SV.items.length && !SV.earned) { SV.items.push({ t: 'mini', x: 14, y: 8, lv: 0, col: '#f472b6', wear: 0, q: [], in: [] }); }
offline(); paintUI(); requestAnimationFrame(frame);
addEventListener('beforeunload', save);
Object.assign(window.__bct, { step, place, fits, spawnKid, appeal, perMin, CASTLES, DECOS });
