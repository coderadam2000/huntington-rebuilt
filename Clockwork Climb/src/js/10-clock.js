// ==========================================
// CLOCKWORK CLIMB - a story platformer. Tick, a wind-up toy, climbs the stopped clock tower of Hollowmere.
// 4 worlds x 6 floors. Each floor is a tall tower stitched from hand-made 20x10 chunks (seeded, so a floor is always the same).
// Each world adds a move: wall jump, dash, double jump, glide. Floor 6 of each world has the rising Stillness.
// Save (synced, prefix taco): taco.clock.v1 = { v, lv: { 'w-l': { t, d, g: [0/1..], pg } }, seen: { 1..4 }, intro, end, mute }
// Debug hook: window.__clock
// ==========================================
const KEY = 'taco.clock.v1';
let SV = { v: 1, lv: {}, seen: {}, intro: 0, end: 0, mute: 0 };
try { const o = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; SV = Object.assign(SV, o); SV.lv = SV.lv || {}; SV.seen = SV.seen || {}; } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(SV)); } catch (e) {} };
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const approach = (v, t, d) => v < t ? Math.min(v + d, t) : Math.max(v - d, t);
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }
const fmt = t => { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); };

// ---------- worlds and story ----------
const WORLDS = [
    { n: 'The Workshop', ab: 'Wall jump', bg: ['#3d2614', '#170d05'], t: '#7b5130', t2: '#5a3820', hi: '#b07c4c', gear: 'rgba(255,190,110,.07)', names: ['Sawdust Steps', 'Glue Pot Gap', 'Shelf Climb', 'Varnish Run', 'Lathe Loft', 'The Bench Top'],
      intro: ["THE WORKSHOP", "Wren's tools are still warm on the bench. Your tin feet grip rough walls.", "Slide down a wall, then jump off it. Walls of brass are too smooth to hold."] },
    { n: 'The Gearworks', ab: 'Dash', bg: ['#123238', '#061416'], t: '#7a4a2c', t2: '#52301b', hi: '#c97a45', gear: 'rgba(120,230,220,.06)', names: ['Copper Pipes', 'Belt Drive', 'Steam Hall', 'Ratchet Row', 'Piston Shaft', 'The Great Wheel'],
      intro: ["THE GEARWORKS", "In a drawer you find Wren's spare mainspring and click it into place.", "Press DASH (Shift or X) to burst sideways, once per jump. Green charges give it back."] },
    { n: 'The Belfry', ab: 'Double jump', bg: ['#1c2244', '#080a1c'], t: '#555a70', t2: '#3a3e50', hi: '#8a90a8', gear: 'rgba(170,190,255,.06)', names: ['Rope Room', 'Pigeon Roost', 'Echo Stairs', 'Bronze Lip', 'Clapper Way', 'The Tolling'],
      intro: ["THE BELFRY", "The bells hang frozen mid-swing. Wren's old brass key fits the slot in your back.", "Jump again in mid-air. Green charges give back your dash and your second jump."] },
    { n: 'The Clockface', ab: 'Glide', bg: ['#3a2c0c', '#0d0902'], t: '#6c5a3a', t2: '#4a3c22', hi: '#e8cf8a', gear: 'rgba(255,230,150,.08)', names: ['Numeral Nine', 'The Long Hand', 'Glass Gallery', 'Moon Window', 'Escapement', 'Midnight'],
      intro: ["THE CLOCKFACE", "Moonlight pours through the glass numerals. A page of Wren's plans folds into a little sail.", "Hold JUMP while falling to glide."] }
];
const INTRO = ["Hollowmere, New Year's Eve. At one minute to midnight the Great Clock stopped, and so did everything else.",
    "Snow hangs in the air. The fireworks wait in their tubes. Nobody in town breathes.",
    "Only clockwork still moves. You are Tick, the little wind-up toy Old Wren built.",
    "Wren's workbench is empty. Wren's footprints lead up the tower stairs. Climb."];
const ENDING = ["At the very top, behind the glass face, Old Wren sits with one hand on the frozen minute hand.",
    "\"Every year I hold it back for one breath,\" Wren says. \"Mira promised she'd be home before midnight. Twelve years now. This year it stuck, and I didn't want it to move.\"",
    "You are only a toy. You can't say anything. So you climb onto the great wheel and wind it, click by click.",
    "The hand moves. Twelve. The bells shake loose the snow and fireworks bloom over Hollowmere.",
    "Down at the station, very late, the last train of the year pulls in. Someone steps off and waves up at the tower.",
    "THE END. Thank you for climbing."];
const PAGES = {
    '1-1': "Built a little tin fellow for Mira's shelf. Named him Tick. He winds up crooked. So do I.",
    '1-2': "Mira says the tower is too loud to sleep in. I told her that's the sound of a town being on time.",
    '1-3': "Mira got the scholarship. The city! She takes the last train of the year, the 11:40.",
    '1-4': "Packed her case with her mother's scarf. She left Tick on the shelf. \"Keep him wound for me.\"",
    '1-5': "She promised: home again next New Year, before the clock strikes twelve.",
    '1-6': "I oiled every gear twice. A clock should be ready for a homecoming.",
    '2-1': "Year two. Snow, bells, fireworks. No Mira. A letter came in March: busy, so sorry.",
    '2-2': "The Gearworks needed a new belt. I kept the old one. It was running the night she left.",
    '2-3': "Year three. I wound the clock slow on purpose, just a minute. Nobody noticed but me.",
    '2-4': "Year four. I held the hand at 11:59 with my thumb. One breath. Then I let it go.",
    '2-5': "The mayor asked why the bells were late. \"Ice,\" I said. It was me.",
    '2-6': "Year six. Her letters come less often. I keep the tower loud so the house is not so quiet.",
    '3-1': "These bells were cast before Hollowmere had a name. They remember everyone who ever left.",
    '3-2': "Year eight. I wrote to her. Then I didn't send it. It's in the bell rope box.",
    '3-3': "Old Pell at the station says the last train is always late. \"Snow on the line,\" he says.",
    '3-4': "Year ten. I stopped the clock for a whole minute. The snow stood still in the air. Beautiful. Frightening.",
    '3-5': "If time never reaches twelve, she hasn't broken her promise yet. A foolish thought. I keep it anyway.",
    '3-6': "Tick watches me from the shelf. I fixed his crooked spring today. He winds straight now.",
    '4-1': "Year twelve. Tonight I'll stop it again. Just one breath, I tell myself.",
    '4-2': "The minute hand won't move. I've jammed it too well. The whole town has gone still.",
    '4-3': "If I let go, it's midnight and she isn't here. If I hold on, she's never late.",
    '4-4': "I'm so tired. I'll sit by the face a while.",
    '4-5': "Somewhere below, something small is climbing. Clockwork feet on the stairs.",
    '4-6': "Tick, if you're reading this: someone has to wind it. It was never going to be me."
};

// ---------- chunks: 20 wide x 10 tall, row 9 is the floor you enter on ----------
// # wall (grippable)  = brass (smooth)  - one-way  ^ spikes  c crumbles  s spring  < > belts  v steam vent
// b beetle  x saw  g gear  p page spot  d charge (refills dash + double jump)
const CH = [
    { w: 1, m: ["....................", "............###.....", "....................", ".......--...........", "...................p", "..###..........--...", "..........g.........", "....................", "....................", "--------------------"] },
    { w: 1, m: ["....................", "....cccc............", "....................", "..........cccc......", "....................", "...cccc.........p...", "...............g....", ".........cccc.......", "....................", "--------------------"] },
    { w: 1, m: ["....................", "..#...#.............", "..#...#.............", "..#...#....g........", "..#...#.............", "..#...#....---......", "..#.p.#.............", "..#...#.............", "..........---.......", "--------------------"] },
    { w: 1, m: ["....................", "......###...........", "....................", "..--................", ".........g..........", "......##^^^^##......", "......########......", "....................", ".................--.", "--------------------"] },
    { w: 1, m: ["....................", ".###................", "....................", "...<<<<<<<..........", "..............g.....", "..........>>>>>>>...", "....................", "..>>>>>>............", "................p...", "--------------------"] },
    { w: 1, m: ["....................", "....................", "......--............", "....................", "...............g....", "....................", "....................", "....s...............", "....#..........p....", "--------------------"] },
    { w: 1, m: ["....................", "....................", "......####.....##...", "....................", "...........g........", "...----------.......", "......b.............", "....................", ".....b..........==..", "--------------------"] },
    { w: 1, m: ["....................", "............###.....", "....................", ".......x.......--...", "....................", "...........###......", "...x............g...", "......---...........", "....................", "--------------------"] },
    { w: 1, m: ["....................", "...............#....", "...............#.--.", "..--...........#....", "...............#....", "...............#....", ".......g.......#....", "........----...#....", "...............#.p..", "--------------------"] },
    { w: 2, m: ["....................", "..............###...", "....................", ".........g..........", "..###...............", "..###^^^^^^^^^#####.", "..###############=..", "....................", "--..................", "--------------------"] },
    { w: 2, m: ["....................", "...............##...", "....................", "........--..........", "....................", "..--..............g.", "....................", "............--......", "..p.................", "--------------------"] },
    { w: 2, m: ["....................", "........###.........", "....................", "...g................", "................###.", "..........d.........", "....................", "...###..............", "...###^^^^^^^^^^^^p.", "--------------------"] },
    { w: 2, m: ["....................", "...........###......", "....................", "...x............g...", "....................", "..###.........###...", "....................", "..........x.........", "....................", "--------------------"] },
    { w: 2, m: ["....................", "..###..........###..", "....................", "....................", ".........g..........", "....................", "....................", "...p................", ".........v..........", "---------#----------"] },
    { w: 2, m: ["....................", "................##..", "....................", "..<<<<<<<<<<<<......", "....................", "...g................", "......>>>>>>>>>>>>..", "....................", "....................", "-----^^^^^^^^^^-----"] },
    { w: 3, m: ["....................", "..........##........", "....................", "...............g....", "....x...............", "....................", "...###..............", "....................", "..p.................", "------^^^^^^^-------"] },
    { w: 3, m: ["....................", "................###.", "....................", "....................", ".........g..........", "..###......d........", "..###^^^^^^^^^^^^^^.", "..################=.", "....................", "--------------------"] },
    { w: 3, m: ["....................", "......#....#........", "......#....#........", "......#....#........", "......#....#....g...", "......#....#........", "................--..", "......#....#........", "...--.........p.....", "--------------------"] },
    { w: 3, m: ["....................", "..cc................", "....................", "...............g....", "...........cc.......", "....................", "....................", "....................", "...p................", "-------^^^^^^-------"] },
    { w: 3, m: ["....................", "...............###..", "....................", "....................", "......####..........", "........b.......g...", "....................", "....................", "..b..............p..", "--------------------"] },
    { w: 4, m: ["....................", "...............###..", "....................", "#####...............", "...g................", "....................", "...............###..", "....^^^^^^^^^^^.....", "....###########...p.", "--------------------"] },
    { w: 4, m: ["....................", ".###..............g.", "....................", "...........d........", "....................", "....d...............", "....................", "....................", ".............###.p..", "--------------------"] },
    { w: 4, m: ["....................", "...###..............", "....................", "....................", "...............###..", "....x...............", "........x...........", "..g.................", "................p...", "--------------------"] },
    { w: 4, m: ["....................", "................###.", "....................", ".=====..............", ".=g.................", ".=..................", ".=........cccc......", ".=..................", ".=....p.......s.....", "--------------------"] }
];
const GOAL = ["....................", "....................", ".........E..........", ".......======.......", "....................", "..--..........--....", "....................", ".....--....--.......", "....................", "--------------------"];
const abil = w => ({ wall: w >= 1, dash: w >= 2, dbl: w >= 3, glide: w >= 4 });

// ---------- build a floor ----------
function build(w, l, forced) {
    const R = rng(w * 1009 + l * 97 + 7), n = 3 + l + (w === 4 && l === 6 ? 2 : 0);
    const pool = CH.filter(c => c.w <= w), fresh = pool.filter(c => c.w === w), list = [];
    let last = null;
    if (forced) list.push(...forced); else for (let i = 0; i < n; i++) { let c, k = 0; do { c = (R() < .55 && fresh.length) ? fresh[R() * fresh.length | 0] : pool[R() * pool.length | 0]; } while ((c === last || (i === 0 && (c.m[9] + c.m[8]).includes('^'))) && ++k < 20); list.push(c); last = c; }
    const ch = [{ m: GOAL }, ...list.slice().reverse()], rows = ['='.repeat(22)];
    ch.forEach((c, ci) => c.m.forEach((r, ri) => {
        r = (r + '....................').slice(0, 20);
        if (ci === ch.length - 1 && ri === 9) r = r.replace(/[-^]/g, '#');
        rows.push('=' + r + '=');
    }));
    const g = rows.map(r => r.split('')), GH = g.length;
    // one page per floor (picked from the chunks' page spots), keys every second chunk
    const ps = []; g.forEach((r, y) => r.forEach((c, x) => { if (c === 'p') { ps.push([x, y]); r[x] = '.'; } }));
    if (ps.length) { const p = ps[R() * ps.length | 0]; g[p[1]][p[0]] = 'p'; }
    for (let i = 2; i < list.length; i += 2) {
        const fy = GH - 1 - i * 10;                    // that chunk's floor row
        for (let x = 1; x < 21; x++) if (g[fy][x] === '-' && g[fy - 1][x] === '.' && g[fy - 2][x] === '.') { g[fy - 1][x] = 'k'; break; }
    }
    const ents = [], vents = [], gears = []; let goal = null;
    g.forEach((r, y) => r.forEach((c, x) => {
        if (c === 'b') { ents.push({ k: 'b', x: x + .1, y: y + .4, vx: 1.6, w: .8, h: .6 }); r[x] = '.'; }
        else if (c === 'x') { ents.push({ k: 'x', x: x + .5, y: y + .5, vx: 2.8, r: .42 }); r[x] = '.'; }
        else if (c === 'v') vents.push({ x, y, ph: (x * 0.37 + y * 0.11) % 2.4 });
        else if (c === 'g') gears.push(y * 22 + x);
        else if (c === 'E') goal = { x, y };
    }));
    let sx = 10; const sy = GH - 2;
    while (sx < 20 && (g[sy][sx] !== '.' || g[sy - 1][sx] !== '.')) sx++;
    return { w, l, g, GH, ents, vents, gears, goal, spawn: { x: sx + .15, y: sy + 1 - 1.3 }, fog: l === 6, name: WORLDS[w - 1].names[l - 1] };
}

// ---------- state ----------
const cv = $('cv'), ctx = cv.getContext('2d');
let T = 40, DPR = 1;
const S = { mode: 'title', L: null, w: 1, l: 1, time: 0, deaths: 0, got: [], page: 0, cp: null, cr: new Map(), hid: new Map(), parts: [], camY: 0, fogY: 0, t: 0, fin: 0, story: null };
const P = { x: 0, y: 0, w: .7, h: 1.3, vx: 0, vy: 0, ground: false, coy: 0, buf: 0, face: 1, dashT: 0, canDash: true, canDbl: true, wallLock: 0, wall: 0, drop: 0, dead: 0, sq: 1, gl: false, spr: 0 };
const K = {}, KP = {};
const TOUCH = { l: 0, r: 0, j: 0, d: 0, dn: 0 };

function resize() { DPR = Math.min(2, window.devicePixelRatio || 1); cv.width = innerWidth * DPR; cv.height = innerHeight * DPR; T = Math.max(18, Math.min(innerWidth / 22.5, innerHeight / 12)); }
addEventListener('resize', resize); resize();

// ---------- sound ----------
let AC = null;
function snd(f, d = .08, type = 'square', vol = .05, f2) {
    if (SV.mute) return;
    try {
        AC = AC || new (window.AudioContext || window.webkitAudioContext)();
        const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime;
        o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
        o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + d);
    } catch (e) {}
}

// ---------- tiles ----------
const tile = (x, y) => { const L = S.L; if (x < 0 || x > 21 || y < 0 || y >= L.GH) return '='; return L.g[y][x]; };
const broken = (x, y) => { const c = S.cr.get(y * 22 + x); return !!(c && c.gone > 0); };
function isSolid(x, y) { const c = tile(x, y); return c === '#' || c === '=' || c === '<' || c === '>' || c === 's' || c === 'v' || (c === 'c' && !broken(x, y)); }
const grip = (x, y) => tile(x, y) === '#';

function moveX(dx) {
    P.x += dx; const y0 = Math.floor(P.y + .02), y1 = Math.floor(P.y + P.h - .02);
    if (dx > 0) { const tx = Math.floor(P.x + P.w); for (let ty = y0; ty <= y1; ty++) if (isSolid(tx, ty)) { P.x = tx - P.w - .0001; P.vx = 0; return; } }
    else if (dx < 0) { const tx = Math.floor(P.x); for (let ty = y0; ty <= y1; ty++) if (isSolid(tx, ty)) { P.x = tx + 1.0001; P.vx = 0; return; } }
}
function moveY(dy) {
    const prevB = P.y + P.h; P.y += dy;
    const x0 = Math.floor(P.x + .02), x1 = Math.floor(P.x + P.w - .02);
    if (dy > 0) {
        const ty = Math.floor(P.y + P.h);
        for (let tx = x0; tx <= x1; tx++) {
            const c = tile(tx, ty);
            if (isSolid(tx, ty) || (c === '-' && prevB <= ty + .001 && P.drop <= 0)) { P.y = ty - P.h; P.vy = 0; landOn(tx, ty); return; }
        }
    } else if (dy < 0) {
        const ty = Math.floor(P.y);
        for (let tx = x0; tx <= x1; tx++) if (isSolid(tx, ty)) { P.y = ty + 1; P.vy = 0; return; }
    }
}
function landOn(tx, ty) {
    const c = tile(tx, ty);
    if (c === 's') { P.spr = { x: tx, y: ty, t: .25 }; P.bounce = 1; }
    if (c === 'c') { const k = ty * 22 + tx; if (!S.cr.has(k)) S.cr.set(k, { t: .45, gone: 0 }); }
}
function standTile() {
    const ty = Math.floor(P.y + P.h + .03), x0 = Math.floor(P.x + .02), x1 = Math.floor(P.x + P.w - .02);
    if (P.vy < 0) return null;
    for (let tx = x0; tx <= x1; tx++) { const c = tile(tx, ty); if (isSolid(tx, ty) || (c === '-' && P.y + P.h <= ty + .03 && P.drop <= 0)) return c; }
    return null;
}

// ---------- play ----------
function startLevel(w, l) {
    S.w = w; S.l = l; S.L = build(w, l); S.time = 0; S.deaths = 0; S.got = S.L.gears.map(() => 0); S.page = 0; S.cr.clear(); S.hid.clear(); S.parts = [];
    S.cp = { x: S.L.spawn.x, y: S.L.spawn.y }; S.fin = 0;
    respawn(true); S.camY = P.y - viewRows() * .6; S.mode = 'play'; S.t0 = 2.5;
    ui(); toast(WORLDS[w - 1].n + ' · ' + w + '-' + l + '<br><small>' + S.L.name + '</small>');
}
function respawn(first) {
    Object.assign(P, { x: S.cp.x, y: S.cp.y, vx: 0, vy: 0, dashT: 0, canDash: true, canDbl: true, wallLock: 0, dead: 0, ground: false, buf: 0, coy: 0, gl: false, bounce: 0 });
    S.cr.clear();
    S.fogY = S.L.fog ? Math.max(first ? S.L.GH + 2 : 0, S.cp.y + 8) : 1e9; S.t0 = first ? 2.5 : 1.2;
}
function die() {
    if (P.dead > 0 || S.fin) return;
    P.dead = .7; S.deaths++; snd(180, .3, 'sawtooth', .06, 50);
    for (let i = 0; i < 18; i++) S.parts.push({ x: P.x + P.w / 2, y: P.y + P.h / 2, vx: (Math.random() - .5) * 14, vy: (Math.random() - .8) * 14, t: .8, c: i % 3 ? '#c9d3e0' : '#ffd98a', s: .14 });
}
const viewRows = () => innerHeight / T;
const ab = () => abil(S.w);
function pressed(k) { return KP[k]; }
function inp() {
    const L = K.ArrowLeft || K.KeyA || TOUCH.l, R = K.ArrowRight || K.KeyD || TOUCH.r;
    return {
        mx: (R ? 1 : 0) - (L ? 1 : 0), down: K.ArrowDown || K.KeyS || TOUCH.dn,
        jump: pressed('Space') || pressed('ArrowUp') || pressed('KeyW') || pressed('KeyZ') || pressed('KeyC') || TOUCH.jp,
        held: K.Space || K.ArrowUp || K.KeyW || K.KeyZ || K.KeyC || TOUCH.j,
        dash: pressed('ShiftLeft') || pressed('ShiftRight') || pressed('KeyX') || pressed('KeyK') || TOUCH.dp
    };
}

function step(dt, I) {
    S.t += dt;
    const L = S.L, A = ab();
    for (const [k, c] of S.cr) { if (c.gone > 0) { c.gone -= dt; if (c.gone <= 0) S.cr.delete(k); } else { c.t -= dt; if (c.t <= 0) { c.gone = 2.6; } } }
    for (const [k, t] of S.hid) { const n = t - dt; if (n <= 0) S.hid.delete(k); else S.hid.set(k, n); }
    for (const e of L.ents) stepEnt(e, dt);
    for (let i = S.parts.length - 1; i >= 0; i--) { const p = S.parts[i]; p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 30 * dt; if (p.t <= 0) S.parts.splice(i, 1); }
    if (P.spr && (P.spr.t -= dt) <= 0) P.spr = 0;
    if (S.fin) { S.fin -= dt; if (S.fin <= 0) finish(); return; }
    if (P.dead > 0) { P.dead -= dt; if (P.dead <= 0) respawn(); return; }
    S.time += dt;
    if (L.fog) { if (S.t0 > 0) S.t0 -= dt; else S.fogY -= (.45 + .1 * S.w) * dt; S.fogY = Math.min(S.fogY, P.y + 14); if (P.y + P.h * .5 > S.fogY) die(); }

    // input timers
    if (I.jump) P.buf = .13; else P.buf -= dt;
    P.drop -= dt; P.wallLock -= dt;
    const st = standTile(); P.ground = !!st && P.vy >= 0;
    if (P.ground) { P.coy = .1; P.canDash = true; P.canDbl = true; } else P.coy -= dt;
    P.wall = 0;
    if (!P.ground && A.wall) {
        const y0 = Math.floor(P.y + .2), y1 = Math.floor(P.y + P.h - .2);
        for (let ty = y0; ty <= y1; ty++) { if (grip(Math.floor(P.x - .08), ty)) P.wall = -1; if (grip(Math.floor(P.x + P.w + .08), ty)) P.wall = 1; }
    }
    if (I.mx) P.face = I.mx;

    // dash
    if (I.dash && A.dash && P.canDash && P.dashT <= 0) {
        const d = I.mx || P.face; P.face = d; P.vx = d * 24; P.vy = 0; P.dashT = .16; P.canDash = false; snd(520, .12, 'triangle', .05, 900);
    }
    if (P.dashT > 0) {
        P.dashT -= dt; P.vy = 0; if (P.dashT <= 0) P.vx = P.face * 10;
        if (Math.random() < .6) S.parts.push({ x: P.x + P.w / 2, y: P.y + P.h * Math.random(), vx: -P.face * 3, vy: 0, t: .3, c: '#ffd98a', s: .1 });
    } else {
        if (P.wallLock <= 0) P.vx = approach(P.vx, I.mx * 9, (P.ground ? 95 : 60) * dt);
        // jumping
        if (P.buf > 0) {
            if (I.down && P.ground && st === '-') { P.drop = .25; P.buf = 0; }
            else if (P.coy > 0) { P.vy = -23; P.coy = 0; P.buf = 0; P.sq = .7; snd(330, .1, 'square', .04, 520); }
            else if (P.wall) { P.vx = -P.wall * 11; P.vy = -20; P.wallLock = .17; P.face = -P.wall; P.buf = 0; snd(300, .1, 'square', .04, 600); }
            else if (A.dbl && P.canDbl) { P.vy = -19; P.canDbl = false; P.buf = 0; snd(440, .12, 'triangle', .05, 760);
                for (let i = 0; i < 8; i++) S.parts.push({ x: P.x + P.w / 2, y: P.y + P.h, vx: (i - 3.5) * 1.5, vy: 2, t: .35, c: '#e8eef8', s: .1 }); }
        }
        P.vy += (I.held && P.vy < 0 ? 62 : 95) * dt;
        P.gl = false;
        if (P.wall && I.mx === P.wall && P.vy > 0) { P.vy = Math.min(P.vy, 4); if (Math.random() < .2) S.parts.push({ x: P.x + (P.wall > 0 ? P.w : 0), y: P.y + P.h, vx: -P.wall, vy: -1, t: .3, c: '#bfa77c', s: .08 }); }
        else if (A.glide && I.held && P.vy > 0) { P.vy = Math.min(P.vy, 2.6); P.gl = true; }
        P.vy = Math.min(P.vy, 24);
    }
    // steam vents lift
    for (const v of L.vents) if (ventOn(v) && P.x + P.w > v.x + .1 && P.x < v.x + .9 && P.y + P.h > v.y - 6 && P.y < v.y) { P.vy = approach(P.vy, -15, 150 * dt); }
    const belt = P.ground ? (st === '<' ? -4 : st === '>' ? 4 : 0) : 0;
    P.bounce = 0;
    moveX((P.vx + belt) * dt); moveY(P.vy * dt);
    if (P.bounce) { P.vy = -31; P.canDash = true; P.canDbl = true; P.coy = 0; snd(260, .2, 'triangle', .06, 900); }
    if (P.ground && !standTile() && P.vy >= 0) P.ground = false;
    P.sq = approach(P.sq, 1, 3 * dt);
    if (P.y > L.GH + 2) die();

    // tiles touched
    const x0 = Math.floor(P.x), x1 = Math.floor(P.x + P.w), y0 = Math.floor(P.y), y1 = Math.floor(P.y + P.h);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
        const c = tile(tx, ty), k = ty * 22 + tx;
        if (c === '^') { if (P.x + P.w > tx + .12 && P.x < tx + .88 && P.y + P.h > ty + .5) { die(); return; } }
        else if (c === 'g') { L.g[ty][tx] = '.'; S.got[L.gears.indexOf(k)] = 1; snd(880, .15, 'triangle', .06, 1320); burst(tx + .5, ty + .5, '#ffd98a'); }
        else if (c === 'p') { L.g[ty][tx] = '.'; S.page = 1; snd(660, .3, 'sine', .07, 990); note(PAGES[S.w + '-' + S.l]); }
        else if (c === 'k' && !(S.cp.kx === tx && S.cp.ky === ty)) { S.cp = { x: tx + .15, y: ty + 1 - P.h - .001, kx: tx, ky: ty }; snd(520, .25, 'sine', .06, 1040); toast('Wound up!'); burst(tx + .5, ty + .5, '#9fe6a0'); }
        else if (c === 'd' && !S.hid.has(k) && (!P.canDash || !P.canDbl)) { P.canDash = true; P.canDbl = true; S.hid.set(k, 2.5); snd(990, .15, 'sine', .06, 1500); burst(tx + .5, ty + .5, '#7cf29a'); }
        else if (c === 'E') { S.fin = 1.4; snd(392, 1.2, 'sine', .09); setTimeout(() => snd(523, 1.2, 'sine', .08), 250); setTimeout(() => snd(659, 1.4, 'sine', .08), 500); burst(tx + .5, ty + .5, '#ffd98a'); return; }
    }
    // enemies
    for (const e of L.ents) {
        if (e.dead) continue;
        if (e.k === 'x') { const cx = clamp(e.x, P.x, P.x + P.w), cy = clamp(e.y, P.y, P.y + P.h); if ((cx - e.x) ** 2 + (cy - e.y) ** 2 < e.r * e.r) { die(); return; } }
        else if (P.x + P.w > e.x && P.x < e.x + e.w && P.y + P.h > e.y && P.y < e.y + e.h) {
            if (P.vy > 0 && P.y + P.h < e.y + .45) { e.dead = 1; P.vy = -15; P.canDash = true; P.canDbl = true; snd(200, .15, 'square', .05, 90); burst(e.x + .4, e.y + .3, '#6b4a2a'); }
            else { die(); return; }
        }
    }
}
const ventOn = v => ((S.t + v.ph) % 2.4) < 1.3;
function stepEnt(e, dt) {
    if (e.dead) return;
    if (e.k === 'x') {
        const nx = e.x + e.vx * dt, edge = nx + Math.sign(e.vx) * e.r;
        if (isSolid(Math.floor(edge), Math.floor(e.y))) e.vx = -e.vx; else e.x = nx;
        e.rot = (e.rot || 0) + dt * 12;
    } else {
        e.vy = Math.min((e.vy || 0) + 40 * dt, 20); e.y += e.vy * dt;
        const fy = Math.floor(e.y + e.h);
        const onT = tx => isSolid(tx, fy) || tile(tx, fy) === '-';
        if (onT(Math.floor(e.x + .1)) || onT(Math.floor(e.x + e.w - .1))) { if (e.vy > 0) { e.y = fy - e.h; e.vy = 0; } }
        if (e.vy === 0) {
            const ahead = e.vx > 0 ? e.x + e.w + .05 : e.x - .05;
            if (isSolid(Math.floor(ahead), Math.floor(e.y + .3)) || !onT(Math.floor(ahead))) e.vx = -e.vx;
            else e.x += e.vx * dt;
        }
        if (e.y > S.L.GH) e.dead = 1;
        e.an = (e.an || 0) + dt * 10;
    }
}
function burst(x, y, c) { for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28; S.parts.push({ x, y, vx: Math.cos(a) * 5, vy: Math.sin(a) * 5, t: .5, c, s: .1 }); } }

function finish() {
    const id = S.w + '-' + S.l, r = SV.lv[id] || { t: 0, d: 0, g: [], pg: 0 }, first = !SV.lv[id];
    const g = S.got.map((v, i) => (v || (r.g || [])[i]) ? 1 : 0);
    SV.lv[id] = { t: r.t ? Math.min(r.t, S.time) : S.time, d: first ? S.deaths : Math.min(r.d, S.deaths), g, pg: r.pg || S.page };
    save();
    S.mode = 'done'; S.res = { first, id, time: S.time, deaths: S.deaths, gears: S.got.filter(Boolean).length, of: S.got.length, page: S.page, best: SV.lv[id].t };
    ui();
}
function nextLevel() {
    let w = S.w, l = S.l + 1;
    if (l > 6) { if (w === 4) { SV.end = 1; save(); return story(ENDING, () => { S.mode = 'title'; ui(); }); } w++; l = 1; }
    playLevel(w, l);
}
function playLevel(w, l) {
    if (!SV.seen[w]) { SV.seen[w] = 1; save(); return story(WORLDS[w - 1].intro, () => startLevel(w, l)); }
    startLevel(w, l);
}
const unlocked = (w, l) => (w === 1 && l === 1) || !!SV.lv[l === 1 ? (w - 1) + '-6' : w + '-' + (l - 1)];
function firstOpen() { for (let w = 1; w <= 4; w++) for (let l = 1; l <= 6; l++) if (!SV.lv[w + '-' + l]) return [w, l]; return [4, 6]; }
function story(lines, done) { S.mode = 'story'; S.story = { lines, i: 0, done }; ui(); }
function storyNext() { const s = S.story; if (!s) return; s.i++; if (s.i >= s.lines.length) { S.story = null; s.done(); } else ui(); }

// ---------- UI ----------
const UI = $('ui');
let toastT = 0, noteT = 0;
function toast(h) { const e = $('toast'); if (!e) return; e.innerHTML = h; e.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => e.style.opacity = 0, 1800); }
function note(t) { const e = $('note'); if (!e || !t) return; e.textContent = '"' + t + '" (Wren\'s journal)'; e.style.opacity = 1; clearTimeout(noteT); noteT = setTimeout(() => e.style.opacity = 0, 6500); }
const gearsOf = id => (SV.lv[id] && SV.lv[id].g || []).filter(Boolean).length;
function totalGears() { let a = 0; for (const k in SV.lv) a += gearsOf(k); return a; }
function pagesFound() { return Object.keys(SV.lv).filter(k => SV.lv[k].pg).length; }
function ui() {
    const m = S.mode;
    let h = '';
    if (m === 'title') {
        const [w, l] = firstOpen();
        h = `<div class="panel"><h1>CLOCKWORK CLIMB</h1><div class="tag">The Great Clock stopped at 11:59. Only you can still move.</div>
        <button class="btn" data-a="go">${Object.keys(SV.lv).length ? 'Continue (' + w + '-' + l + ')' : 'Begin'}</button>
        <button class="btn" data-a="levels">Floors</button><button class="btn" data-a="journal">Wren's Journal (${pagesFound()}/24)</button>
        <div class="row"><button class="btn small" data-a="mute">${SV.mute ? 'Sound: off' : 'Sound: on'}</button>${SV.end ? '<button class="btn small" data-a="ending">Watch ending</button>' : ''}</div>
        <div class="tag" style="font-size:14px">Move: arrows / WASD &nbsp; Jump: Space / W / Z &nbsp; Dash: Shift / X &nbsp; Pause: Esc &nbsp; Gears: ${totalGears()}</div></div>`;
    } else if (m === 'levels') {
        h = `<div class="panel"><h2>Floors</h2><div class="worlds">` + WORLDS.map((W, i) => `<div class="wrow"><div class="wn">${i + 1}. ${W.n}<small>New move: ${W.ab}</small></div>` +
            [1, 2, 3, 4, 5, 6].map(l => { const id = (i + 1) + '-' + l, r = SV.lv[id], u = unlocked(i + 1, l);
                return `<button class="lv ${r ? 'done' : ''} ${u ? '' : 'lock'}" ${u ? `data-a="lv" data-w="${i + 1}" data-l="${l}"` : 'disabled'}>${id}<small>${r ? fmt(r.t) + ' · ⚙' + gearsOf(id) + (r.pg ? ' · 📜' : '') : u ? W.names[l - 1] : '🔒'}</small></button>`; }).join('') + '</div>').join('') +
            `</div><button class="btn" data-a="title">Back</button></div>`;
    } else if (m === 'journal') {
        const ids = Object.keys(PAGES);
        h = `<div class="panel"><h2>Wren's Journal</h2><div class="journal">` + ids.map(id => SV.lv[id] && SV.lv[id].pg ? `<div class="pg"><b>${id}</b>${PAGES[id]}</div>` : `<div class="pg miss"><b>${id}</b>A missing page. Somewhere on floor ${id}.</div>`).join('') +
            `</div><button class="btn" data-a="title">Back</button></div>`;
    } else if (m === 'story') {
        const s = S.story;
        h = `<div class="panel" data-a="next"><div class="story">${s.lines[s.i]}<div class="hint">Click or press Space (${s.i + 1}/${s.lines.length})</div></div></div>`;
    } else if (m === 'play' || m === 'pause') {
        const A = ab();
        h = `<div id="hud"><div class="pill">${S.w}-${S.l} <b>${S.L.name}</b></div><div class="pill" id="hT"></div><div class="pill" id="hG"></div><div class="pill" id="hD"></div></div>
        <div id="abil"><span>Wall jump</span><span class="${A.dash ? '' : 'off'}" id="aD">Dash</span><span class="${A.dbl ? '' : 'off'}" id="aJ">Double jump</span><span class="${A.glide ? '' : 'off'}">Glide</span></div>
        <button class="btn small" id="pauseB" data-a="pause">❚❚</button><div id="toast" style="opacity:0"></div><div id="note" style="opacity:0"></div>` + touchHTML();
        if (m === 'pause') h += `<div class="panel"><h2>Paused</h2><button class="btn" data-a="resume">Resume</button><button class="btn" data-a="restart">Restart floor</button><button class="btn" data-a="levels">Floors</button><button class="btn" data-a="title">Title</button></div>`;
    } else if (m === 'done') {
        const r = S.res;
        h = `<div class="panel"><h2>Floor ${r.id} climbed!</h2><div class="res"><span>Time</span><b>${fmt(r.time)}</b><span>Best</span><b>${fmt(r.best)}</b><span>Gears</span><b>${r.gears} / ${r.of}</b><span>Falls</span><b>${r.deaths}</b><span>Journal page</span><b>${r.page ? 'found 📜' : PAGES[r.id] && SV.lv[r.id].pg ? 'already found' : 'missed'}</b></div>
        <div class="row"><button class="btn" data-a="next">${S.w === 4 && S.l === 6 ? 'Wind the clock' : 'Next floor'}</button><button class="btn" data-a="restart">Retry</button><button class="btn" data-a="levels">Floors</button></div></div>`;
    }
    UI.innerHTML = h;
    if (m === 'play') bindTouch();
}
const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
function touchHTML() { return isTouch ? `<div id="touch"><div data-t="l" style="left:18px">◀</div><div data-t="r" style="left:106px">▶</div><div data-t="dn" style="left:62px;bottom:100px">▼</div><div data-t="d" style="right:106px">Dash</div><div data-t="j" style="right:18px">Jump</div></div>` : ''; }
function bindTouch() {
    UI.querySelectorAll('#touch div').forEach(el => {
        const k = el.dataset.t;
        const on = e => { e.preventDefault(); TOUCH[k] = 1; if (k === 'j') TOUCH.jp = 1; if (k === 'd') TOUCH.dp = 1; };
        const off = e => { e.preventDefault(); TOUCH[k] = 0; };
        el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('pointerleave', off);
    });
}
UI.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'go') { if (!SV.intro) { SV.intro = 1; save(); const [w, l] = firstOpen(); return story(INTRO, () => playLevel(w, l)); } const [w, l] = firstOpen(); playLevel(w, l); }
    else if (a === 'levels' || a === 'journal' || a === 'title') { S.mode = a; ui(); }
    else if (a === 'lv') playLevel(+b.dataset.w, +b.dataset.l);
    else if (a === 'next') { if (S.mode === 'story') storyNext(); else nextLevel(); }
    else if (a === 'restart') startLevel(S.w, S.l);
    else if (a === 'pause') { S.mode = 'pause'; ui(); }
    else if (a === 'resume') { S.mode = 'play'; ui(); }
    else if (a === 'mute') { SV.mute = SV.mute ? 0 : 1; save(); ui(); }
    else if (a === 'ending') story(ENDING, () => { S.mode = 'title'; ui(); });
});
addEventListener('keydown', e => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (!K[e.code]) KP[e.code] = 1; K[e.code] = 1;
    if (S.mode === 'story' && (e.code === 'Space' || e.code === 'Enter')) storyNext();
    else if (e.code === 'Escape' || e.code === 'KeyP') { if (S.mode === 'play') { S.mode = 'pause'; ui(); } else if (S.mode === 'pause') { S.mode = 'play'; ui(); } }
    else if (e.code === 'KeyR' && S.mode === 'play') startLevel(S.w, S.l);
    else if (e.code === 'KeyM') { SV.mute = SV.mute ? 0 : 1; save(); }
});
addEventListener('keyup', e => { K[e.code] = 0; });
addEventListener('blur', () => { for (const k in K) K[k] = 0; });

// ---------- drawing ----------
function gearShape(x, y, r, teeth, rot) {
    ctx.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
        const a0 = rot + i / (teeth * 2) * Math.PI * 2, a1 = rot + (i + 1) / (teeth * 2) * Math.PI * 2, rr = i % 2 ? r * .82 : r;
        ctx.lineTo(x + Math.cos(a0) * rr, y + Math.sin(a0) * rr); ctx.lineTo(x + Math.cos(a1) * rr, y + Math.sin(a1) * rr);
    }
    ctx.closePath(); ctx.moveTo(x + r * .35, y); ctx.arc(x, y, r * .35, 0, Math.PI * 2, true);
}
function draw() {
    const W = cv.width, H = cv.height;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const vw = innerWidth, vh = innerHeight;
    const Wd = WORLDS[(S.L ? S.w : 1) - 1];
    const gr = ctx.createLinearGradient(0, 0, 0, vh); gr.addColorStop(0, Wd.bg[0]); gr.addColorStop(1, Wd.bg[1]);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, vw, vh);
    // big background gears (parallax)
    ctx.fillStyle = Wd.gear;
    for (let i = 0; i < 9; i++) {
        const r = 70 + (i * 53 % 120), gx = ((i * .379 + .1) % 1) * vw, span = vh + 500;
        const gy = (((i * 211 - S.camY * T * .25) % span) + span) % span - 250;
        gearShape(gx, gy, r, 10 + i % 5, S.t * (i % 2 ? .15 : -.12) + i); ctx.fill('evenodd');
    }
    if (!S.L || (S.mode !== 'play' && S.mode !== 'pause' && S.mode !== 'done')) { if (S.mode === 'title' || S.mode === 'story') titleArt(vw, vh); return; }
    const L = S.L, ox = Math.max(0, (vw - 22 * T) / 2) - Math.max(0, Math.min(P.x + P.w / 2 - vw / T / 2, 22 - vw / T)) * T * (22 * T > vw ? 1 : 0);
    const oy = -S.camY * T;
    ctx.save(); ctx.translate(ox, oy);
    // tower back wall
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(T, S.camY * T - T, 20 * T, vh + 2 * T);
    const r0 = Math.max(0, Math.floor(S.camY) - 1), r1 = Math.min(L.GH - 1, Math.ceil(S.camY + vh / T) + 1);
    for (let y = r0; y <= r1; y++) for (let x = 0; x < 22; x++) { const c = L.g[y][x]; if (c !== '.') drawTile(c, x, y, Wd); }
    // steam
    for (const v of L.vents) if (ventOn(v)) { ctx.fillStyle = 'rgba(230,240,245,.18)'; for (let i = 0; i < 6; i++) { const p = ((S.t * 2 + i / 6) % 1); ctx.beginPath(); ctx.arc((v.x + .5 + Math.sin(S.t * 5 + i) * .2) * T, (v.y - p * 6) * T, T * (.25 + p * .3), 0, 7); ctx.fill(); } }
    for (const e of L.ents) if (!e.dead) drawEnt(e);
    if (P.dead <= 0) drawTick();
    for (const p of S.parts) { ctx.globalAlpha = Math.min(1, p.t * 2); ctx.fillStyle = p.c; ctx.fillRect((p.x - p.s / 2) * T, (p.y - p.s / 2) * T, p.s * T, p.s * T); }
    ctx.globalAlpha = 1;
    if (L.fog && S.fogY < S.camY + vh / T + 2) {
        const fy = S.fogY * T, fg = ctx.createLinearGradient(0, fy - T, 0, fy + 3 * T);
        fg.addColorStop(0, 'rgba(190,200,220,0)'); fg.addColorStop(.3, 'rgba(190,200,220,.75)'); fg.addColorStop(1, 'rgba(120,130,160,.95)');
        ctx.fillStyle = fg; ctx.fillRect(-ox, fy - T, vw, (S.camY * T + vh) - fy + 2 * T);
        ctx.fillStyle = 'rgba(255,255,255,.7)';
        for (let i = 0; i < 24; i++) ctx.fillRect(((i * 97.3) % 22) * T, fy + ((i * 13.7 + S.t * .3) % 3) * T, 2, 2);
    }
    ctx.restore();
}
function drawTile(c, x, y, Wd) {
    const px = x * T, py = y * T, t = S.t;
    if (c === '#' || c === 'c') {
        if (c === 'c') {
            const cr = S.cr.get(y * 22 + x);
            if (cr && cr.gone > 0) { ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.setLineDash([4, 4]); ctx.strokeRect(px + 2, py + 2, T - 4, T * .45); ctx.setLineDash([]); return; }
            const sh = cr ? (Math.random() - .5) * 3 : 0;
            ctx.fillStyle = '#9a6b3c'; ctx.fillRect(px + sh, py, T, T * .5); ctx.fillStyle = '#6b4524'; ctx.fillRect(px + sh, py + T * .42, T, T * .08);
            ctx.strokeStyle = '#4a2c12'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(px + T * .3 + sh, py); ctx.lineTo(px + T * .45 + sh, py + T * .25); ctx.lineTo(px + T * .35 + sh, py + T * .5); ctx.stroke();
            return;
        }
        ctx.fillStyle = Wd.t; ctx.fillRect(px, py, T, T);
        ctx.fillStyle = Wd.t2; ctx.fillRect(px, py + T * .85, T, T * .15); ctx.fillRect(px + T * .85, py, T * .15, T);
        if (tile(x, y - 1) !== '#') { ctx.fillStyle = Wd.hi; ctx.fillRect(px, py, T, T * .1); }
        ctx.fillStyle = Wd.hi; const rv = T * .06;
        ctx.fillRect(px + T * .15, py + T * .2, rv, rv); ctx.fillRect(px + T * .75, py + T * .2, rv, rv); ctx.fillRect(px + T * .15, py + T * .7, rv, rv); ctx.fillRect(px + T * .75, py + T * .7, rv, rv);
    } else if (c === '=') {
        const g = ctx.createLinearGradient(px, 0, px + T, 0); g.addColorStop(0, '#7a5a1c'); g.addColorStop(.45, '#e8c46a'); g.addColorStop(1, '#8a6420');
        ctx.fillStyle = g; ctx.fillRect(px, py, T, T); ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(px, py + T * .48, T, T * .06);
    } else if (c === '-') {
        ctx.fillStyle = '#a77a48'; ctx.fillRect(px, py, T, T * .22); ctx.fillStyle = '#6e4a26'; ctx.fillRect(px, py + T * .18, T, T * .06);
        ctx.fillStyle = 'rgba(110,74,38,.55)'; ctx.fillRect(px + T * .45, py + T * .22, T * .1, T * .3);
    } else if (c === '^') {
        ctx.fillStyle = '#c9d0da';
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(px + i * T / 3, py + T); ctx.lineTo(px + (i + .5) * T / 3, py + T * .45); ctx.lineTo(px + (i + 1) * T / 3, py + T); ctx.fill(); }
        ctx.fillStyle = '#7d8592'; ctx.fillRect(px, py + T * .9, T, T * .1);
    } else if (c === 's') {
        const sq = P.spr && P.spr.x === x && P.spr.y === y ? .35 : 0;
        ctx.fillStyle = '#4b5563'; ctx.fillRect(px + T * .1, py + T * .8, T * .8, T * .2);
        ctx.strokeStyle = '#d1d5db'; ctx.lineWidth = 3; ctx.beginPath();
        for (let i = 0; i <= 4; i++) ctx.lineTo(px + T * (i % 2 ? .75 : .25), py + T * (.8 - i * (.12 - sq * .06)));
        ctx.stroke(); ctx.fillStyle = '#e11d48'; ctx.fillRect(px + T * .08, py + T * (.25 + sq * .25), T * .84, T * .14);
    } else if (c === '<' || c === '>') {
        ctx.fillStyle = '#2b2f36'; ctx.fillRect(px, py, T, T * .6); ctx.fillStyle = '#4b5563'; ctx.fillRect(px, py + T * .6, T, T * .4);
        const d = c === '>' ? 1 : -1, o = ((t * 4 * d) % 1 + 1) % 1;
        ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2; ctx.beginPath();
        for (let i = -1; i < 2; i++) { const cx = px + (i + o) * T * .5 + T * .25; if (cx < px || cx > px + T) continue; ctx.moveTo(cx - d * T * .1, py + T * .15); ctx.lineTo(cx + d * T * .08, py + T * .3); ctx.lineTo(cx - d * T * .1, py + T * .45); }
        ctx.stroke();
    } else if (c === 'v') {
        ctx.fillStyle = '#374151'; ctx.fillRect(px, py, T, T); ctx.fillStyle = '#111827';
        for (let i = 0; i < 4; i++) ctx.fillRect(px + T * (.12 + i * .2), py + T * .1, T * .1, T * .5);
        const on = S.L.vents.find(v => v.x === x && v.y === y); if (on && ventOn(on)) { ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(px, py, T, T * .08); }
    } else if (c === 'k') {
        const act = S.cp && S.cp.kx === x && S.cp.ky === y, cx = px + T / 2, cy = py + T * .55;
        if (act) { ctx.fillStyle = 'rgba(255,217,138,.25)'; ctx.beginPath(); ctx.arc(cx, cy, T * .6, 0, 7); ctx.fill(); }
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(act ? t * 3 : 0); ctx.fillStyle = act ? '#ffd98a' : '#8a8f99';
        ctx.fillRect(-T * .05, -T * .1, T * .1, T * .45); ctx.beginPath(); ctx.ellipse(-T * .16, -T * .2, T * .14, T * .1, 0, 0, 7); ctx.ellipse(T * .16, -T * .2, T * .14, T * .1, 0, 0, 7); ctx.fill(); ctx.restore();
    } else if (c === 'g') {
        ctx.fillStyle = '#ffd98a'; gearShape(px + T / 2, py + T / 2 + Math.sin(t * 3 + x) * T * .06, T * .3, 8, t * 2); ctx.fill('evenodd');
    } else if (c === 'p') {
        ctx.save(); ctx.translate(px + T / 2, py + T / 2 + Math.sin(t * 2) * T * .08); ctx.rotate(Math.sin(t * 1.7) * .25);
        ctx.fillStyle = '#f3e6c8'; ctx.fillRect(-T * .22, -T * .28, T * .44, T * .56); ctx.fillStyle = '#9a7a4a';
        for (let i = 0; i < 4; i++) ctx.fillRect(-T * .15, -T * .18 + i * T * .11, T * .3, 2); ctx.restore();
        ctx.fillStyle = 'rgba(255,240,200,.15)'; ctx.beginPath(); ctx.arc(px + T / 2, py + T / 2, T * .55, 0, 7); ctx.fill();
    } else if (c === 'd') {
        const k = y * 22 + x, cx = px + T / 2, cy = py + T / 2;
        if (S.hid.has(k)) { ctx.strokeStyle = 'rgba(124,242,154,.35)'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(cx, cy - T * .3); ctx.lineTo(cx + T * .22, cy); ctx.lineTo(cx, cy + T * .3); ctx.lineTo(cx - T * .22, cy); ctx.closePath(); ctx.stroke(); ctx.setLineDash([]); return; }
        ctx.fillStyle = 'rgba(124,242,154,.25)'; ctx.beginPath(); ctx.arc(cx, cy, T * .45 + Math.sin(t * 4) * 2, 0, 7); ctx.fill();
        ctx.fillStyle = '#7cf29a'; ctx.beginPath(); ctx.moveTo(cx, cy - T * .3); ctx.lineTo(cx + T * .22, cy); ctx.lineTo(cx, cy + T * .3); ctx.lineTo(cx - T * .22, cy); ctx.fill();
    } else if (c === 'E') {
        ctx.fillStyle = 'rgba(255,217,138,.2)'; ctx.beginPath(); ctx.arc(px + T / 2, py + T / 2, T * 1.4 + Math.sin(t * 2) * 4, 0, 7); ctx.fill();
        ctx.save(); ctx.translate(px + T / 2, py - T * .2); ctx.rotate(Math.sin(t * 2) * .15);
        ctx.fillStyle = '#e8b34a'; ctx.beginPath(); ctx.moveTo(-T * .2, 0); ctx.quadraticCurveTo(-T * .25, T * .6, -T * .55, T * 1.1); ctx.lineTo(T * .55, T * 1.1); ctx.quadraticCurveTo(T * .25, T * .6, T * .2, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#8a5a12'; ctx.beginPath(); ctx.arc(0, T * 1.15, T * .13, 0, 7); ctx.fill(); ctx.fillStyle = '#fff3c4'; ctx.fillRect(-T * .1, T * .2, T * .06, T * .6); ctx.restore();
    }
}
function drawEnt(e) {
    if (e.k === 'x') {
        ctx.fillStyle = '#cbd5e1'; gearShape(e.x * T, e.y * T, e.r * T, 12, e.rot || 0); ctx.fill('evenodd');
        ctx.strokeStyle = '#64748b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.x * T, e.y * T, e.r * T * .5, 0, 7); ctx.stroke();
    } else {
        const x = e.x * T, y = e.y * T, w = e.w * T, h = e.h * T;
        ctx.fillStyle = '#3f2a16'; for (let i = 0; i < 3; i++) ctx.fillRect(x + w * (.15 + i * .3), y + h * .8 + Math.sin(e.an + i * 2) * 2, 3, h * .25);
        ctx.fillStyle = '#6b4a2a'; ctx.beginPath(); ctx.ellipse(x + w / 2, y + h * .55, w / 2, h * .45, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(x, y + h * .5, w, h * .3);
        ctx.fillStyle = '#c08a52'; ctx.fillRect(x + w / 2 - 1, y + h * .12, 2, h * .55);
        ctx.fillStyle = '#ff6b35'; ctx.fillRect(e.vx > 0 ? x + w * .8 : x + w * .1, y + h * .45, 3, 3);
    }
}
function drawTick() {
    const cx = (P.x + P.w / 2) * T, by = (P.y + P.h) * T, sx = 1 / Math.sqrt(P.sq), sy = P.sq;
    ctx.save(); ctx.translate(cx, by); ctx.scale(sx, sy);
    const w = P.w * T, h = P.h * T;
    if (P.gl) { ctx.fillStyle = '#f3e6c8'; ctx.beginPath(); ctx.moveTo(-w * 1.1, -h * 1.15); ctx.quadraticCurveTo(0, -h * 1.6, w * 1.1, -h * 1.15); ctx.lineTo(0, -h * 1.05); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#9a7a4a'; ctx.lineWidth = 1; ctx.stroke(); }
    // wind-up key on the back
    const kx = -P.face * w * .55, ky = -h * .55, kr = S.t * (Math.abs(P.vx) > .5 ? 10 : 2);
    ctx.fillStyle = (ab().dash && !P.canDash) ? '#7c7c7c' : '#e8b34a';
    ctx.fillRect(kx - w * .12 * P.face - 2, ky - 2, w * .2, 4);
    ctx.save(); ctx.translate(kx - w * .2 * P.face, ky); ctx.scale(Math.cos(kr), 1);
    ctx.beginPath(); ctx.ellipse(0, -h * .12, w * .12, h * .1, 0, 0, 7); ctx.ellipse(0, h * .12, w * .12, h * .1, 0, 0, 7); ctx.fill(); ctx.restore();
    // body
    const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0); g.addColorStop(0, '#8fa3b8'); g.addColorStop(.4, '#e2ebf5'); g.addColorStop(1, '#7890a8');
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-w / 2, -h * .95, w, h * .8, w * .3) : ctx.rect(-w / 2, -h * .95, w, h * .8); ctx.fill();
    ctx.fillStyle = '#c0392b'; ctx.fillRect(-w / 2, -h * .45, w, h * .08);
    // feet
    const run = P.ground && Math.abs(P.vx) > 1 ? Math.sin(S.t * 22) * 3 : 0;
    ctx.fillStyle = '#3a4656'; ctx.fillRect(-w * .38, -h * .16 + run, w * .28, h * .16 - run); ctx.fillRect(w * .1, -h * .16 - run, w * .28, h * .16 + run);
    // face
    const fx = P.face * w * .12, blink = (S.t % 3.2) < .12 ? .2 : 1;
    ctx.fillStyle = '#1b2230'; ctx.beginPath(); ctx.ellipse(fx - w * .14, -h * .7, w * .07, h * .07 * blink, 0, 0, 7); ctx.ellipse(fx + w * .14, -h * .7, w * .07, h * .07 * blink, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff9a8a'; ctx.globalAlpha = .5; ctx.fillRect(fx - w * .3, -h * .6, w * .1, h * .04); ctx.fillRect(fx + w * .2, -h * .6, w * .1, h * .04); ctx.globalAlpha = 1;
    ctx.restore();
}
function titleArt(vw, vh) {
    ctx.fillStyle = 'rgba(255,217,138,.12)'; gearShape(vw / 2, vh * .5, Math.min(vw, vh) * .42, 24, S.t * .05); ctx.fill('evenodd');
    ctx.strokeStyle = 'rgba(255,217,138,.35)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    const R = Math.min(vw, vh) * .3; ctx.beginPath(); ctx.moveTo(vw / 2, vh / 2); ctx.lineTo(vw / 2 + Math.cos(-Math.PI / 2 - .1) * R, vh / 2 + Math.sin(-Math.PI / 2 - .1) * R);
    ctx.moveTo(vw / 2, vh / 2); ctx.lineTo(vw / 2, vh / 2 - R * .6); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 60; i++) ctx.fillRect((i * 137.5) % vw, (i * 71.3) % vh, 2, 2);
}

// ---------- loop ----------
let last = performance.now(), acc = 0;
function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (S.mode === 'play') {
        acc += dt; let n = 0;
        while (acc >= 1 / 120 && n++ < 8) { const I = inp(); step(1 / 120, I); for (const k in KP) KP[k] = 0; TOUCH.jp = 0; TOUCH.dp = 0; acc -= 1 / 120; }
        const target = clamp(P.y - viewRows() * .55, 0, Math.max(0, S.L.GH - viewRows()));
        S.camY += (target - S.camY) * Math.min(1, dt * 6);
        const hT = $('hT'); if (hT) { hT.innerHTML = '⏱ <b>' + fmt(S.time) + '</b>'; $('hG').innerHTML = '⚙ <b>' + S.got.filter(Boolean).length + '/' + S.got.length + '</b>' + (S.page ? ' 📜' : ''); $('hD').innerHTML = 'Falls <b>' + S.deaths + '</b>'; }
        const aD = $('aD'); if (aD && ab().dash) aD.className = P.canDash ? '' : 'off';
        const aJ = $('aJ'); if (aJ && ab().dbl) aJ.className = P.canDbl ? '' : 'off';
    } else { S.t += dt; for (const k in KP) KP[k] = 0; }
    draw();
    requestAnimationFrame(frame);
}
ui(); requestAnimationFrame(frame);

// ---------- rough solver (tests): can a floor be climbed with that world's moves? ----------
function solve(w, l, forced) {
    const L = build(w, l, forced), g = L.g, GH = L.GH, A = abil(w);
    const sol = (x, y) => { const c = (g[y] || [])[x]; return c === '#' || c === '=' || c === '<' || c === '>' || c === 's' || c === 'v' || c === 'c' || c === undefined; };
    const nodes = [];
    for (let y = 2; y < GH; y++) for (let x = 1; x < 21; x++) {
        const c = g[y][x];
        if ((sol(x, y) || c === '-') && !sol(x, y - 1) && !sol(x, y - 2) && g[y - 1][x] !== '^' && g[y - 2][x] !== '^') nodes.push({ x, y, k: 's', H: c === 's' ? 6.4 + (A.dbl ? 2.5 : 0) : c === 'v' ? 7.5 : (A.dbl ? 7 : 4.3) });
        if (c === 'v') nodes.push({ x, y: y - 6, k: 'a', H: A.dbl ? 3.5 : 1.5 });
        if (c === 'd') nodes.push({ x, y: y + 1, k: 'a', H: A.dbl ? 3.5 : .8 });
        if (A.wall && !sol(x, y) && !sol(x, y - 1) && y < GH - 1 && !sol(x, y + 1)) {
            if (g[y][x - 1] === '#') nodes.push({ x, y: y + 1, k: 'w', side: -1, H: 4 });
            if (g[y][x + 1] === '#') nodes.push({ x, y: y + 1, k: 'w', side: 1, H: 4 });
        }
    }
    const R0 = 5.5 + (A.dash ? 3.5 : 0) + (A.dbl ? 3 : 0);
    const reach = (a, b) => {
        const up = a.y - b.y; if (up > a.H) return false;
        if (a.k === 'w' && b.k === 'w' && a.x === b.x && a.side === b.side && up > 0.5) return false;
        const r = up > 0 ? R0 - up * .4 : R0 + (-up) * .7 + (A.glide ? 9 : 0);
        return Math.abs(a.x - b.x) <= r;
    };
    const sp = nodes.find(n => n.k === 's' && n.y === GH - 1 && Math.abs(n.x - Math.floor(L.spawn.x)) < 1);
    const seen = new Set([sp]), q = [sp];
    let ok = false;
    while (q.length) {
        const a = q.shift();
        if (Math.abs(a.x - L.goal.x) <= 6 && a.y - (L.goal.y + 1) <= a.H && a.y >= L.goal.y) { ok = true; break; }
        for (const b of nodes) if (!seen.has(b) && reach(a, b)) { seen.add(b); q.push(b); }
    }
    return { ok, rows: GH, gears: L.gears.length, page: L.g.some(r => r.includes('p')), keys: L.g.reduce((a, r) => a + r.filter(c => c === 'k').length, 0) };
}
window.__clock = { S, P, SV, CH, build, startLevel, step, solve, finish, nextLevel, ui, inp: () => ({ mx: 0, jump: 0, held: 0, dash: 0, down: 0 }) };
