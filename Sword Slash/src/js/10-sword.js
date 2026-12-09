// ==========================================
// SWORD SLASH: one glowing orb, one target at a time. The orb locks onto a player and flies at them; that player must
// swing at the right moment to send it on (to whoever they aim at with the mouse). Every hit makes it faster. Miss and
// you are out. Last one standing wins the round.
//   WASD / arrows move · click, SPACE or F swing · SHIFT dash · Q your ability (pick it in the shop).
//   Abilities: Freeze (stop the orb for a second), Shield (survive one miss), Curve (your next hit bends round),
//   Blink (teleport away from the orb). Swords change the trail and the swing colour; coins come from rounds.
// Units: the arena is a circle of radius 20; players have radius 0.6.
// Save (synced, prefix taco): taco.swordslash.v1 = { coins, wins, rounds, best, hits, own: [swords], sword, abil, owna: [abilities], name }
// ==========================================
const KEY = 'taco.swordslash.v1';
let SV = { coins: 0, wins: 0, rounds: 0, best: 0, hits: 0, own: ['steel'], sword: 'steel', abil: 'freeze', owna: ['freeze'], name: '' };
try { SV = Object.assign(SV, JSON.parse(localStorage.getItem(KEY) || '{}') || {}); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(SV)); } catch (e) {} };
const cv = document.getElementById('cv'), g = cv.getContext('2d'), ui = document.getElementById('ui');
const $ = id => document.getElementById(id), rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SWORDS = [
    { id: 'steel', n: 'Steel Blade', c: '#e2e8f0', cost: 0 }, { id: 'ember', n: 'Ember Edge', c: '#f97316', cost: 120 }, { id: 'frost', n: 'Frostbite', c: '#38bdf8', cost: 250 },
    { id: 'venom', n: 'Venom Fang', c: '#22c55e', cost: 400 }, { id: 'void', n: 'Void Reaver', c: '#a855f7', cost: 700 }, { id: 'sun', n: 'Sunsplitter', c: '#facc15', cost: 1100 },
    { id: 'blood', n: 'Crimson Moon', c: '#e11d48', cost: 1600 }, { id: 'prism', n: 'Prism Saber', c: 'rainbow', cost: 3000 }];
const ABILS = [
    { id: 'freeze', n: 'Freeze', d: 'Stop the orb dead for 1 second', cd: 14, cost: 0 }, { id: 'shield', n: 'Shield', d: 'Survive one miss', cd: 30, cost: 300 },
    { id: 'curve', n: 'Curve', d: 'Your next hit swings wide around', cd: 10, cost: 500 }, { id: 'blink', n: 'Blink', d: 'Teleport away from the orb', cd: 12, cost: 800 }];
const BOT_NAMES = ['Kenji', 'Raven', 'Blitz', 'Nova', 'Sora', 'Viper', 'Echo', 'Ronin', 'Zephyr', 'Jinx', 'Kai', 'Mako', 'Talon', 'Pixel', 'Onyx', 'Ash'];
const R = 20, PR = .6;
// ---- the round ----
const G = { on: false, ps: [], ball: null, t: 0, keys: {}, mouse: { x: 0, y: 0 }, feed: [], bigT: 0, me: null, hits: 0, slow: 0, shake: 0, mode: 'menu', diff: 1, nBots: 7 };
window.__sword = { G, SV };
function mkPlayer(name, bot, col, sw) { return { name, bot, col, sw, x: 0, y: 0, vx: 0, vy: 0, alive: true, swing: 0, cd: 0, dashCd: 0, dash: 0, abCd: 0, shield: false, curve: false, react: rnd(.08, .2), skill: rnd(.6, 1), wx: 0, wy: 0, wt: 0, aim: 0, hits: 0 }; }
function newRound() {
    const sw = SWORDS.find(s => s.id === SV.sword) || SWORDS[0];
    G.ps = [G.me = mkPlayer(SV.name || 'You', false, '#fbbf24', sw.c)];
    const names = BOT_NAMES.slice().sort(() => Math.random() - .5);
    for (let i = 0; i < G.nBots; i++) { const b = mkPlayer(names[i], true, `hsl(${(i * 47) % 360},70%,60%)`, SWORDS[1 + Math.floor(Math.random() * (SWORDS.length - 1))].c); b.skill = clamp(rnd(.45, .85) + G.diff * .12, .3, 1.1); G.ps.push(b); }
    G.ps.forEach((p, i) => { const a = i / G.ps.length * Math.PI * 2; p.x = Math.cos(a) * R * .6; p.y = Math.sin(a) * R * .6; });
    G.ball = { x: 0, y: 0, vx: 0, vy: 0, s: 9, target: null, wait: 2, freeze: 0, trail: [], curve: 0, last: null };
    G.on = true; G.mode = 'play'; G.hits = 0; G.t = 0; G.feed = []; SV.rounds++; save(); big('FIGHT!'); paintUI();
}
function alive() { return G.ps.filter(p => p.alive); }
function pickTarget(from, aim) {
    const cands = alive().filter(p => p !== from); if (!cands.length) return null;
    if (aim !== undefined && from) {     // the one closest to where you aim
        let best = null, bs = 1e9; for (const p of cands) { let d = Math.atan2(p.y - from.y, p.x - from.x) - aim; d = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); if (d < bs) { bs = d; best = p; } }
        return best;
    }
    return cands[Math.floor(Math.random() * cands.length)];
}
function launchBall() { for (const q of G.ps) q.plan = null; const b = G.ball; b.x = 0; b.y = 0; b.s = 9 + G.diff; b.target = pickTarget(null); const a = Math.random() * 6.28; b.vx = Math.cos(a); b.vy = Math.sin(a); sfx('lock'); }
function swing(p) {
    if (!p.alive || p.cd > 0) return;
    p.swing = .22; p.cd = .62; sfx('swing');
}
function deflect(p) {
    const b = G.ball, aim = p.bot ? botAim(p) : p.aim;
    for (const q of G.ps) q.plan = null;
    b.target = pickTarget(p, aim); b.last = p;
    b.s = Math.min(95, b.s * 1.09 + .6); b.vx = Math.cos(aim); b.vy = Math.sin(aim);
    b.curve = p.curve ? (Math.random() < .5 ? -1 : 1) * 2.4 : 0; p.curve = false;
    p.hits++; G.hits++; if (p === G.me) { SV.hits++; G.slow = .08; } G.shake = .12; p.cd = .18; p.swing = .12;
    sfx('clang'); if (b.s > 45 && Math.random() < .3) big(b.s > 70 ? 'INSANE SPEED!' : 'CLASH!');
}
function out(p, by) {
    if (p.shield) { p.shield = false; feed('🛡️ ' + p.name + "'s shield broke"); sfx('shield'); G.ball.target = pickTarget(p); G.ball.vx *= -1; G.ball.vy *= -1; return; }
    p.alive = false; sfx('boom'); G.shake = .35;
    feed('💥 ' + p.name + ' is out' + (by ? ' (sent by ' + by.name + ')' : ''));
    for (let i = 0; i < 24; i++) G.sparks.push({ x: p.x, y: p.y, vx: rnd(-9, 9), vy: rnd(-9, 9), t: rnd(.3, .8), c: p.col });
    const left = alive();
    if (p === G.me) { G.place = left.length + 1; endRound(false); return; }
    if (left.length === 1) { endRound(left[0] === G.me); return; }
    const b = G.ball; b.target = null; b.wait = 1.4; b.s = Math.max(9 + G.diff, b.s * .55);
}
G.sparks = [];
function endRound(won) {
    G.on = false; const coins = (won ? 40 : 6) + G.me.hits * 3 + (won ? 0 : Math.max(0, (G.nBots + 1 - (G.place || G.nBots + 1)) * 3));
    SV.coins += coins; if (won) SV.wins++; SV.best = Math.max(SV.best, G.me.hits); save();
    big(won ? 'VICTORY!' : 'SLASHED!'); sfx(won ? 'win' : 'lose');
    G.result = { won, coins, place: won ? 1 : G.place, hits: G.me.hits };
    setTimeout(() => { G.mode = 'over'; paintUI(); }, 1400);
}
function botAim(p) { const others = alive().filter(o => o !== p); const t = others[Math.floor(Math.random() * others.length)] || p; return Math.atan2(t.y - p.y, t.x - p.x) + rnd(-.25, .25); }
// ---- abilities ----
function ability() {
    const p = G.me, a = ABILS.find(x => x.id === SV.abil); if (!G.on || !p.alive || !a || p.abCd > 0) return;
    p.abCd = a.cd; sfx('ab');
    if (a.id === 'freeze') { G.ball.freeze = 1; big('FREEZE'); }
    else if (a.id === 'shield') { p.shield = true; feed('🛡️ Shield up'); }
    else if (a.id === 'curve') { p.curve = true; feed('🌀 Next hit curves'); }
    else if (a.id === 'blink') { const b = G.ball, ang = Math.atan2(p.y - b.y, p.x - b.x); p.x = clamp(p.x + Math.cos(ang) * 7, -R, R); p.y = clamp(p.y + Math.sin(ang) * 7, -R, R); const d = Math.hypot(p.x, p.y); if (d > R - 1) { p.x *= (R - 1) / d; p.y *= (R - 1) / d; } }
}
// ---- the step ----
function step(dt) {
    if (G.slow > 0) { G.slow -= dt; dt *= .35; }
    G.t += dt; G.bigT -= dt; G.shake = Math.max(0, G.shake - dt);
    for (const s of G.sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.t -= dt; } G.sparks = G.sparks.filter(s => s.t > 0);
    if (!G.on) return;
    const b = G.ball;
    for (const p of G.ps) {
        if (!p.alive) continue;
        p.cd -= dt; p.swing -= dt; p.dashCd -= dt; p.abCd -= dt; p.dash -= dt;
        let mx = 0, my = 0;
        if (!p.bot) {
            const k = G.keys; mx = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0); my = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0);
            p.aim = Math.atan2(G.mouse.y - p.y, G.mouse.x - p.x);
        } else botThink(p, dt), mx = p.mx, my = p.my;
        const l = Math.hypot(mx, my) || 1, sp = (p.dash > 0 ? 26 : 7.5) * dt;
        p.x += mx / l * sp; p.y += my / l * sp;
        const d = Math.hypot(p.x, p.y); if (d > R - PR) { p.x *= (R - PR) / d; p.y *= (R - PR) / d; }
        for (const o of G.ps) if (o !== p && o.alive) { const dx = p.x - o.x, dy = p.y - o.y, dd = Math.hypot(dx, dy); if (dd < PR * 2 && dd > 0) { p.x += dx / dd * (PR * 2 - dd) * .5; p.y += dy / dd * (PR * 2 - dd) * .5; } }
    }
    // the orb
    if (b.freeze > 0) { b.freeze -= dt; return; }
    if (!b.target) { b.wait -= dt; b.x *= .95; b.y *= .95; if (b.wait <= 0) launchBall(); return; }
    if (!b.target.alive) { for (const q of G.ps) q.plan = null; b.target = pickTarget(b.last); if (!b.target) return; }
    const t = b.target, dx = t.x - b.x, dy = t.y - b.y, dist = Math.hypot(dx, dy) || 1;
    // home in: turn faster when slow, and a curve shot swings wide first
    const want = Math.atan2(dy, dx), cur = Math.atan2(b.vy, b.vx); let da = want - cur; da = Math.atan2(Math.sin(da), Math.cos(da));
    const turn = (6 + 120 / (b.s + 10)) * dt; let na = cur + clamp(da, -turn, turn);
    if (b.curve) { na += b.curve * dt; b.curve *= Math.pow(.2, dt); if (Math.abs(b.curve) < .1) b.curve = 0; }
    b.vx = Math.cos(na); b.vy = Math.sin(na);
    const mv = b.s * dt; b.x += b.vx * mv; b.y += b.vy * mv;
    b.trail.push({ x: b.x, y: b.y }); if (b.trail.length > 18) b.trail.shift();
    // swing in reach: deflect (only the target can)
    const reach = 1.7 + b.s * .025;
    if (t.swing > 0 && dist < reach + mv) { deflect(t); return; }
    if (dist < PR + .35) out(t, b.last);
}
function botThink(p, dt) {
    const b = G.ball; p.wt -= dt;
    if (p.wt <= 0 || Math.hypot(p.wx - p.x, p.wy - p.y) < 1) { p.wt = rnd(.6, 2); const a = Math.random() * 6.28, r = rnd(4, R - 3); p.wx = Math.cos(a) * r; p.wy = Math.sin(a) * r; }
    let mx = p.wx - p.x, my = p.wy - p.y;
    if (b && b.target === p) {
        const d = Math.hypot(b.x - p.x, b.y - p.y), reach = 1.7 + b.s * .025, eta = (d - reach) / b.s;
        // step back from the orb a little, and swing just in time (worse at high speed)
        mx = p.x - b.x; my = p.y - b.y;
        if (!p.plan) p.plan = { at: p.react * (1.4 - p.skill * .5), ok: Math.random() < clamp(p.skill * 1.25 - b.s / 110, .08, .98) };
        if (!p.plan.done && eta < p.plan.at && p.cd <= 0) { p.plan.done = true; if (p.plan.ok) swing(p); else if (Math.random() < .5) { p.plan.at = 0; swing(p); p.cd = .9; } }
        if (d < 4 && p.dashCd <= 0 && Math.random() < .01) { p.dash = .12; p.dashCd = 3; }
    } else p.plan = null;
    p.mx = mx; p.my = my;
}
// ---- sound ----
let AC = null;
function tone(f, len, type, f2, vol) { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); const o = AC.createOscillator(), v = AC.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, AC.currentTime); if (f2) o.frequency.exponentialRampToValueAtTime(f2, AC.currentTime + len); v.gain.setValueAtTime(vol || .05, AC.currentTime); v.gain.exponentialRampToValueAtTime(.0005, AC.currentTime + len); o.connect(v); v.connect(AC.destination); o.start(); o.stop(AC.currentTime + len); } catch (e) {} }
function sfx(k) {
    if (k === 'swing') tone(500, .08, 'sawtooth', 200, .025); else if (k === 'clang') { tone(1400 + Math.random() * 400, .18, 'square', 700, .05); tone(2600, .1, 'triangle', 1800, .03); }
    else if (k === 'boom') tone(120, .5, 'sawtooth', 40, .1); else if (k === 'lock') tone(700, .15, 'sine', 1200, .04); else if (k === 'ab') tone(300, .3, 'sine', 900, .06);
    else if (k === 'shield') tone(900, .3, 'triangle', 400, .06); else if (k === 'win') [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, .25, 'square', 0, .05), i * 120)); else if (k === 'lose') tone(400, .7, 'sawtooth', 80, .07);
    else if (k === 'warn') tone(1000, .05, 'square', 0, .02);
}
// ---- drawing ----
function fit() { const d = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * d; cv.height = innerHeight * d; }
addEventListener('resize', fit); fit();
let S = 20, OX = 0, OY = 0;
function swCol(c, t) { return c === 'rainbow' ? `hsl(${(t * 200) % 360},90%,60%)` : c; }
function draw() {
    const W = cv.width, H = cv.height; S = Math.min(W, H) / (R * 2.3); OX = W / 2 + (G.shake > 0 ? rnd(-1, 1) * G.shake * 30 : 0); OY = H / 2 + (G.shake > 0 ? rnd(-1, 1) * G.shake * 30 : 0);
    g.fillStyle = '#0b0b14'; g.fillRect(0, 0, W, H);
    const X = x => OX + x * S, Y = y => OY + y * S;
    // arena floor
    const gr = g.createRadialGradient(OX, OY, 0, OX, OY, R * S); gr.addColorStop(0, '#1e1b4b'); gr.addColorStop(1, '#0f0a2e'); g.fillStyle = gr; g.beginPath(); g.arc(OX, OY, R * S, 0, 7); g.fill();
    g.strokeStyle = 'rgba(148,163,184,.12)'; g.lineWidth = 1; for (let r = 4; r < R; r += 4) { g.beginPath(); g.arc(OX, OY, r * S, 0, 7); g.stroke(); }
    g.strokeStyle = '#f43f5e'; g.lineWidth = 4; g.shadowColor = '#f43f5e'; g.shadowBlur = 16; g.beginPath(); g.arc(OX, OY, R * S, 0, 7); g.stroke(); g.shadowBlur = 0;
    const b = G.ball;
    // target line
    if (b && b.target && G.on) { g.strokeStyle = b.target === G.me ? 'rgba(239,68,68,.5)' : 'rgba(255,255,255,.12)'; g.setLineDash([6, 6]); g.lineWidth = 2; g.beginPath(); g.moveTo(X(b.x), Y(b.y)); g.lineTo(X(b.target.x), Y(b.target.y)); g.stroke(); g.setLineDash([]); }
    // players
    for (const p of G.ps) {
        if (!p.alive) continue;
        const tgt = b && b.target === p;
        if (tgt) { g.strokeStyle = '#ef4444'; g.lineWidth = 3; g.beginPath(); g.arc(X(p.x), Y(p.y), (PR + .5 + Math.sin(G.t * 14) * .08) * S, 0, 7); g.stroke(); }
        if (p.shield) { g.strokeStyle = '#38bdf8'; g.lineWidth = 2; g.beginPath(); g.arc(X(p.x), Y(p.y), (PR + .3) * S, 0, 7); g.stroke(); }
        g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(X(p.x), Y(p.y + .45), PR * S, PR * .45 * S, 0, 0, 7); g.fill();
        g.fillStyle = p.col; g.beginPath(); g.arc(X(p.x), Y(p.y), PR * S, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.arc(X(p.x - .18), Y(p.y - .2), PR * .4 * S, 0, 7); g.fill();
        // the sword (a swing sweeps an arc)
        const ang = p.bot && b ? Math.atan2(b.y - p.y, b.x - p.x) : p.aim;
        const sw = p.swing > 0 ? (1 - p.swing / .22) * 2.4 - 1.2 : -.9, sa = ang + sw, c = swCol(p.sw, G.t);
        g.strokeStyle = c; g.lineWidth = .16 * S; g.lineCap = 'round'; g.beginPath(); g.moveTo(X(p.x + Math.cos(sa) * PR * .8), Y(p.y + Math.sin(sa) * PR * .8)); g.lineTo(X(p.x + Math.cos(sa) * (PR + 1.3)), Y(p.y + Math.sin(sa) * (PR + 1.3))); g.stroke();
        if (p.swing > 0) { g.strokeStyle = c; g.globalAlpha = .3; g.lineWidth = .9 * S; g.beginPath(); g.arc(X(p.x), Y(p.y), (PR + .8) * S, ang - 1.2, ang + 1.2); g.stroke(); g.globalAlpha = 1; }
        g.fillStyle = p === G.me ? '#fde68a' : 'rgba(255,255,255,.8)'; g.font = 'bold ' + Math.round(S * .55) + 'px system-ui'; g.textAlign = 'center'; g.fillText(p.name, X(p.x), Y(p.y - PR - .45));
    }
    // the orb
    if (b && (b.target || G.on)) {
        const hot = clamp(b.s / 80, 0, 1), col = b.target === G.me ? '#ef4444' : `hsl(${200 - hot * 200},95%,${60 + hot * 10}%)`;
        for (let i = 0; i < b.trail.length; i++) { const t = b.trail[i]; g.globalAlpha = i / b.trail.length * .5; g.fillStyle = col; g.beginPath(); g.arc(X(t.x), Y(t.y), (.25 + i / b.trail.length * .2) * S, 0, 7); g.fill(); }
        g.globalAlpha = 1; g.shadowColor = col; g.shadowBlur = 25; g.fillStyle = '#fff'; g.beginPath(); g.arc(X(b.x), Y(b.y), .45 * S, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(X(b.x), Y(b.y), .32 * S, 0, 7); g.fill(); g.shadowBlur = 0;
        if (b.freeze > 0) { g.strokeStyle = '#7dd3fc'; g.lineWidth = 3; g.beginPath(); g.arc(X(b.x), Y(b.y), .8 * S, 0, 7); g.stroke(); }
    }
    for (const s of G.sparks) { g.globalAlpha = clamp(s.t * 2, 0, 1); g.fillStyle = s.c; g.fillRect(X(s.x) - 3, Y(s.y) - 3, 6, 6); } g.globalAlpha = 1;
    // danger glow at the screen edge when it is coming for you
    if (G.on && b && b.target === G.me) { const d = Math.hypot(b.x - G.me.x, b.y - G.me.y), k = clamp(1 - d / 10, 0, 1); if (k > 0) { const e = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .7); e.addColorStop(0, 'rgba(239,68,68,0)'); e.addColorStop(1, 'rgba(239,68,68,' + k * .45 + ')'); g.fillStyle = e; g.fillRect(0, 0, W, H); } }
}
// ---- UI ----
let bigT = 0;
function big(t) { const e = $('big'); if (e) { e.textContent = t; e.style.opacity = 1; clearTimeout(bigT); bigT = setTimeout(() => e.style.opacity = 0, 900); } }
function feed(t) { G.feed.unshift(t); G.feed = G.feed.slice(0, 5); const e = $('feed'); if (e) e.innerHTML = G.feed.map(x => '<div>' + esc(x) + '</div>').join(''); }
let shopTab = 'swords';
function paintUI() {
    let h = '<div id="big"></div>';
    if (G.mode === 'play') h += `<div id="hud"><div class="pill">🗡️ ${alive().length} left</div><div class="pill">⚡ <b id="spd"></b></div><div class="pill">Your hits <b id="myh">0</b></div></div><div id="feed"></div>
      <div id="keys"><div class="key">Swing <small>(click/SPACE)</small><i id="k-sw"></i></div><div class="key">Dash <small>(SHIFT)</small><i id="k-da"></i></div><div class="key">${(ABILS.find(a => a.id === SV.abil) || ABILS[0]).n} <small>(Q)</small><i id="k-ab"></i></div></div>`;
    else if (G.mode === 'over') { const r = G.result; h += `<div class="panel"><h1 style="font-size:48px">${r.won ? 'VICTORY!' : 'SLASHED!'}</h1><p>${r.won ? 'Last one standing!' : 'You came #' + r.place + ' of ' + (G.nBots + 1)} · ${r.hits} hits · +${r.coins} 🪙</p><button class="btn" id="go">Next round</button><button class="btn alt" id="menu">Menu</button></div>`; }
    else h += menuHtml();
    ui.innerHTML = h; wire();
}
function menuHtml() {
    return `<div class="panel"><h1>SWORD SLASH</h1><div class="small">One orb. It locks onto someone. Swing at the right moment to send it on, faster every time. Miss and you are out.</div>
      <input id="nm" maxlength="14" placeholder="Your name" value="${esc(SV.name || myName())}" style="padding:9px 12px;border-radius:10px;border:1px solid #334155;background:#0f172a;color:#fff;font-size:16px;text-align:center;margin:8px">
      <div><button class="btn" id="go">PLAY</button></div>
      <div class="small">Opponents <select id="nb">${[3, 5, 7, 9, 11].map(n => `<option ${n === G.nBots ? 'selected' : ''}>${n}</option>`).join('')}</select> · Bots <select id="df">${['Easy', 'Normal', 'Hard', 'Insane'].map((n, i) => `<option value="${i}" ${i === G.diff ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <div class="small">🪙 <b style="color:#fbbf24">${SV.coins}</b> coins · ${SV.wins} wins in ${SV.rounds} rounds · best ${SV.best} hits in a round</div>
      <div class="tabs"><button data-st="swords" class="${shopTab === 'swords' ? 'on' : ''}">Swords</button><button data-st="abil" class="${shopTab === 'abil' ? 'on' : ''}">Abilities</button></div>
      <div class="grid">${shopTab === 'swords' ? SWORDS.map(s => { const own = SV.own.includes(s.id); return `<div class="card ${SV.sword === s.id ? 'on' : ''} ${own ? '' : 'lock'}" data-sw="${s.id}"><b>${s.n}</b><div class="sw" style="background:${s.c === 'rainbow' ? 'linear-gradient(90deg,#f43f5e,#facc15,#22c55e,#38bdf8,#a855f7)' : s.c}"></div>${own ? (SV.sword === s.id ? 'Equipped' : 'Equip') : '🪙 ' + s.cost}</div>`; }).join('')
            : ABILS.map(a => { const own = SV.owna.includes(a.id); return `<div class="card ${SV.abil === a.id ? 'on' : ''} ${own ? '' : 'lock'}" data-ab="${a.id}"><b>${a.n}</b>${a.d}<br><small>every ${a.cd} s</small><br>${own ? (SV.abil === a.id ? 'Equipped' : 'Equip') : '🪙 ' + a.cost}</div>`; }).join('')}</div>
      <div class="small">WASD move · aim with the mouse · click / SPACE / F swing · SHIFT dash · Q ability</div></div>`;
}
function myName() { try { const L = window.parent && window.parent.HGGrapevine, me = L && L.me(); if (me) return me.name; } catch (e) {} return ''; }
function wire() {
    const go = $('go'); if (go) go.onclick = () => { const n = $('nm'); if (n) { SV.name = n.value.trim().slice(0, 14); save(); } const nb = $('nb'), df = $('df'); if (nb) G.nBots = +nb.value; if (df) G.diff = +df.value; newRound(); };
    const m = $('menu'); if (m) m.onclick = () => { G.mode = 'menu'; paintUI(); };
    ui.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { shopTab = b.dataset.st; paintUI(); });
    ui.querySelectorAll('[data-sw]').forEach(b => b.onclick = () => { const s = SWORDS.find(x => x.id === b.dataset.sw); if (!SV.own.includes(s.id)) { if (SV.coins < s.cost) return; SV.coins -= s.cost; SV.own.push(s.id); } SV.sword = s.id; save(); paintUI(); });
    ui.querySelectorAll('[data-ab]').forEach(b => b.onclick = () => { const a = ABILS.find(x => x.id === b.dataset.ab); if (!SV.owna.includes(a.id)) { if (SV.coins < a.cost) return; SV.coins -= a.cost; SV.owna.push(a.id); } SV.abil = a.id; save(); paintUI(); });
    ['nm', 'nb', 'df'].forEach(id => { const e = $(id); if (e) e.onkeydown = ev => ev.stopPropagation(); });
}
function live() {
    if (G.mode !== 'play') return; const b = G.ball, me = G.me;
    const s = $('spd'); if (s) s.textContent = Math.round(b.s * 3.6) + ' km/h'; const h = $('myh'); if (h) h.textContent = me.hits;
    const bar = (id, v, mx) => { const e = $(id); if (e) e.style.width = (clamp(1 - v / mx, 0, 1) * 100) + '%'; };
    bar('k-sw', me.cd, .62); bar('k-da', me.dashCd, 3); bar('k-ab', me.abCd, (ABILS.find(a => a.id === SV.abil) || ABILS[0]).cd);
}
// ---- input ----
function toWorld(e) { const d = Math.min(2, devicePixelRatio || 1); G.mouse.x = (e.clientX * d - OX) / S; G.mouse.y = (e.clientY * d - OY) / S; }
cv.addEventListener('pointermove', toWorld);
cv.addEventListener('pointerdown', e => { toWorld(e); if (G.on) swing(G.me); });
addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    G.keys[e.code] = true; if (/Arrow|Space/.test(e.code)) e.preventDefault();
    if (!G.on) { if ((e.code === 'Enter' || e.code === 'Space') && $('go')) $('go').click(); return; }
    if (e.code === 'Space' || e.code === 'KeyF') swing(G.me);
    if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && G.me.dashCd <= 0) { G.me.dash = .13; G.me.dashCd = 3; }
    if (e.code === 'KeyQ') ability();
});
addEventListener('keyup', e => { G.keys[e.code] = false; });
addEventListener('blur', () => { G.keys = {}; });
// ---- loop ----
let last = performance.now(), liveT = 0;
function frame(now) { requestAnimationFrame(frame); let dt = Math.min(.05, (now - last) / 1000); last = now; while (dt > 0) { const h = Math.min(1 / 120, dt); step(h); dt -= h; } draw(); if ((liveT -= 1) <= 0) { liveT = 6; live(); } }
// the menu sits over a round of bots
(function demo() { G.nBots = 7; newRound(); G.me.alive = false; G.ps = G.ps.filter(p => p.bot); G.mode = 'menu'; SV.rounds--; paintUI(); })();
const _end = endRound; // in the demo, rounds restart by themselves
endRound = function (won) { if (G.mode === 'menu') { G.on = false; setTimeout(() => { if (G.mode === 'menu') { const keep = G.nBots; newRound(); G.me.alive = false; G.ps = G.ps.filter(p => p.bot); G.mode = 'menu'; SV.rounds--; G.nBots = keep; paintUI(); } }, 1500); return; } _end(won); };
requestAnimationFrame(frame);
Object.assign(window.__sword, { step, newRound, swing, deflect, ability, endRound: () => endRound });
