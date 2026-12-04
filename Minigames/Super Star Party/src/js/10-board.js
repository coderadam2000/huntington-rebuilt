// ==========================================
// SUPER STAR PARTY: a board-game party for 2-4 (bots fill the seats). Roll, walk around the island, collect coins and
// buy stars (20 coins) where the star sits. After every round everyone plays a short minigame for coins. Most stars
// after 10 rounds wins (coins break ties); two bonus stars go to the minigame champion and the best coin collector.
// The host runs the board and the bots and sends the state to everyone; each player plays the minigames on their own
// screen and sends a score (20-minigames.js). Save: hgmini_ssp (games, wins, stars, best), plus the lobby's hgmini_wins.
// Debug: window.__ssp (S state, fast = short waits, auto = the local player plays like a bot).
// ==========================================
const TOK = ['🦊', '🐸', '🐙', '🐧'];
const TURNS = 10, STAR_COST = 20, START_COINS = 10;
const ITEMS = {
    dice: { n: 'Double Dice', e: '🎲', cost: 6, d: 'Roll two dice this turn (2 to 12).' },
    warp: { n: 'Star Warp', e: '🌀', cost: 12, d: 'Jump to just before the star, then roll.' },
    magnet: { n: 'Coin Magnet', e: '🧲', cost: 10, d: 'Pull up to 8 coins from the richest rival.' }
};
const SPACE = { start: { c: '#10b981', l: 'GO' }, blue: { c: '#3b82f6', l: '' }, red: { c: '#ef4444', l: '' }, event: { c: '#a855f7', l: '?' }, shop: { c: '#f59e0b', l: '🛒' } };

// ---- the board: a loop of 28 spaces round the island, and two shortcuts across it (shorter, but riskier) ----
const SP = [];
(function buildBoard() {
    const N = 28, pat = ['blue', 'blue', 'event', 'blue', 'red', 'blue', 'shop'];
    for (let i = 0; i < N; i++) {
        const a = Math.PI / 2 + i / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = 0.6;
        SP.push({ id: i, x: 0.5 + 0.42 * Math.sign(c) * Math.pow(Math.abs(c), k), y: 0.49 + 0.36 * Math.sign(s) * Math.pow(Math.abs(s), k), t: i === 0 ? 'start' : pat[(i + 6) % 7], next: [(i + 1) % N], main: true });
    }
    const cut = (from, to, types, name) => {
        const a = SP[from], b = SP[to]; let prev = from;
        types.forEach((t, j) => {
            const f = (j + 1) / (types.length + 1), x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f, bend = Math.sin(f * Math.PI) * 0.5, id = SP.length;
            SP.push({ id, x: x + (0.5 - x) * bend, y: y + (0.5 - y) * bend, t, next: [] });
            if (prev === from) SP[from].next.push(id); else SP[prev].next = [id];
            prev = id;
        });
        SP[prev].next = [to];
        SP[from].names = { [SP[from].next[0]]: 'The long way', [SP[from].next[1]]: name };
    };
    cut(4, 12, ['event', 'red', 'blue'], 'Jungle shortcut');
    cut(17, 25, ['red', 'event', 'blue'], 'Volcano shortcut');
})();
const STAR_SPOTS = SP.filter(s => s.main && s.t === 'blue' && s.id > 2 && s.id < 26).map(s => s.id);
const PREV = {}; SP.forEach(s => s.next.forEach(n => { (PREV[n] = PREV[n] || []).push(s.id); }));
function dist(from, to) {      // spaces to walk from one space to another (always the shortest way)
    const seen = { [from]: 0 }, q = [from];
    while (q.length) { const v = q.shift(); if (v === to) return seen[v]; for (const n of SP[v].next) if (seen[n] === undefined) { seen[n] = seen[v] + 1; q.push(n); } }
    return 99;
}

// ---- state: the host's S is the truth; everyone else gets copies ----
let S = null;
const H = { gen: 0, botMg: {}, mgDone: 0 };              // host only
const C = { mgN: 0, toastN: 0, disp: {}, endDone: '', mgRun: null };   // this screen
const SSP = window.__ssp = { get S() { return S; }, fast: false, auto: false, SP, dist };
const spd = () => (SSP.fast ? 0.04 : 1);
const nm = pid => (S && S.P[pid] ? S.P[pid].n : '?');
const isBot = pid => !!(S.P[pid].bot || (pid === MG.me && SSP.auto));
function later(ms, f) { const g = H.gen; setTimeout(() => { if (g === H.gen) f(); }, ms * spd()); }
function rnd(n) { return Math.floor(Math.random() * n); }
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---- host: the game ----
function push() { MG.toAll({ k: 'st', s: S }); onState(S); }
function toast(text) { S.toast = { n: (S.toast ? S.toast.n : 0) + 1, text }; }
function gain(pid, n) { const p = S.P[pid], before = p.coins; p.coins = Math.max(0, p.coins + n); if (n > 0) p.earned += n; return p.coins - before; }
function newGame(roster) {
    const ids = shuffle(roster.map(r => r.id)), P = {};
    roster.forEach((r, i) => { P[r.id] = { n: String(r.name).replace(/ \(bot\)$/, ''), bot: !!r.bot, col: r.col || mgCol(i), tok: TOK[i % TOK.length], coins: START_COINS, stars: 0, items: [], pos: 0, mgw: 0, earned: 0 }; });
    return { id: Date.now().toString(36), ids, P, turn: 1, max: TURNS, cur: 0, star: STAR_SPOTS[rnd(STAR_SPOTS.length)], phase: 'intro', prompt: null, dice: null, left: 0, used: false, dbl: false,
        mgOrder: shuffle(Object.keys(MINI)), mgi: 0, mg: null, scores: {}, mgRes: null, toast: null, bonus: null };
}
function moveStar() {
    const opts = STAR_SPOTS.filter(id => id !== S.star && !S.ids.some(p => S.P[p].pos === id));
    S.star = opts[rnd(opts.length)];
}
function beginTurn() {
    const pid = S.ids[S.cur];
    S.phase = 'roll'; S.used = false; S.dbl = false; S.dice = null; S.prompt = { pid, kind: 'roll' };
    if (S.cur === 0 && S.turn === S.max) toast('🔔 Last round!');
    push(); botMaybe();
}
function botMaybe() { const pr = S.prompt; if (pr && isBot(pr.pid)) later(750, () => { if (S.prompt === pr) botAct(pr); }); }
function useItem(pid, it) {
    const p = S.P[pid], i = p.items.indexOf(it); if (i < 0 || S.used) return;
    p.items.splice(i, 1); S.used = true;
    if (it === 'dice') { S.dbl = true; toast(`${p.tok} ${p.n} uses Double Dice!`); }
    else if (it === 'warp') { const pr = PREV[S.star].filter(x => SP[x].main)[0]; p.pos = pr; toast(`${p.tok} ${p.n} warps next to the star! 🌀`); }
    else if (it === 'magnet') {
        const rich = S.ids.filter(x => x !== pid).sort((a, b) => S.P[b].coins - S.P[a].coins)[0], got = -gain(rich, -8);
        gain(pid, got); toast(`${p.tok} ${p.n} pulls ${got} coins from ${S.P[rich].n}! 🧲`);
    }
}
function doRoll() {
    const d = [1 + rnd(6)]; if (S.dbl) d.push(1 + rnd(6));
    S.dice = d; S.left = d[0] + (d[1] || 0); S.phase = 'move'; S.prompt = null;
    push(); later(1000, step);
}
function step() {
    const pid = S.ids[S.cur], p = S.P[pid];
    if (S.left <= 0) return land();
    const sp = SP[p.pos];
    if (sp.next.length > 1) { S.prompt = { pid, kind: 'branch', opts: sp.next.map(id => ({ id, n: sp.names[id] })) }; push(); botMaybe(); return; }
    moveTo(sp.next[0]);
}
function moveTo(id) {
    const pid = S.ids[S.cur], p = S.P[pid];
    p.pos = id; S.left--; S.prompt = null;
    if (id === S.star) {
        if (p.coins >= STAR_COST) { S.prompt = { pid, kind: 'star' }; push(); botMaybe(); return; }
        toast(`${p.tok} ${p.n} reaches the star, but a star costs ${STAR_COST} coins.`);
    }
    push(); later(340, step);
}
function land() {
    const pid = S.ids[S.cur], p = S.P[pid], t = SP[p.pos].t;
    S.phase = 'land';
    if (t === 'blue' || t === 'start') { gain(pid, 3); toast(`${p.tok} ${p.n}: +3 coins`); }
    else if (t === 'red') { const n = -gain(pid, -3); toast(`${p.tok} ${p.n}: -${n} coins`); }
    else if (t === 'event') doEvent(pid);
    else if (t === 'shop') {
        const cheap = Math.min(...Object.values(ITEMS).map(i => i.cost));
        if (p.items.length < 2 && p.coins >= cheap) { S.prompt = { pid, kind: 'shop' }; push(); botMaybe(); return; }
        toast(`${p.tok} ${p.n} visits the shop${p.items.length >= 2 ? ' (bag full: 2 items)' : ', but has too few coins'}.`);
    }
    push(); later(1300, endTurn);
}
function doEvent(pid) {
    const p = S.P[pid], rivals = S.ids.filter(x => x !== pid), r = rnd(7);
    if (r === 0) { gain(pid, 6); toast(`🍀 Lucky breeze! ${p.n} finds 6 coins.`); }
    else if (r === 1) { const n = -gain(pid, -5); toast(`🕳️ Pothole! ${p.n} drops ${n} coins.`); }
    else if (r === 2) { const o = rivals[rnd(rivals.length)], a = p.coins; p.coins = S.P[o].coins; S.P[o].coins = a; toast(`🔄 Coin swap! ${p.n} and ${S.P[o].n} trade wallets.`); }
    else if (r === 3) { let t = 0; rivals.forEach(o => { gain(o, -gain(pid, -2)); }); toast(`🎁 So generous! ${p.n} gives 2 coins to everyone.`); }
    else if (r === 4) { const ks = Object.keys(ITEMS), it = ks[rnd(ks.length)]; if (p.items.length < 2) { p.items.push(it); toast(`📦 A gift! ${p.n} gets a ${ITEMS[it].n}.`); } else { gain(pid, 4); toast(`📦 A gift box with 4 coins for ${p.n}.`); } }
    else if (r === 5) { moveStar(); toast('🌠 Star shower! The star flies somewhere new.'); }
    else { const b = STAR_SPOTS[rnd(STAR_SPOTS.length)]; p.pos = b; toast(`🎈 A balloon carries ${p.n} across the island!`); }
}
function endTurn() {
    S.prompt = null; S.cur++;
    if (S.cur >= S.ids.length) { S.cur = 0; startMg(); } else beginTurn();
}
function hostInput(from, m) {
    if (m.k === 'mgs') return mgScore(from, m.v);
    const pr = S && S.prompt; if (!pr || pr.pid !== from) return;
    if (pr.kind === 'roll') { if (m.k === 'use') { useItem(from, m.it); push(); } else if (m.k === 'roll') doRoll(); }
    else if (pr.kind === 'branch' && m.k === 'branch' && pr.opts.some(o => o.id === m.to)) moveTo(m.to);
    else if (pr.kind === 'star' && m.k === 'star') {
        const p = S.P[from]; S.prompt = null;
        if (m.yes && p.coins >= STAR_COST) { p.coins -= STAR_COST; p.stars++; toast(`⭐ ${p.n} gets a star!`); moveStar(); push(); later(1500, step); }
        else { push(); later(300, step); }
    } else if (pr.kind === 'shop' && m.k === 'buy') {
        const p = S.P[from], it = ITEMS[m.it]; S.prompt = null;
        if (it && p.coins >= it.cost && p.items.length < 2) { p.coins -= it.cost; p.items.push(m.it); toast(`${p.tok} ${p.n} buys a ${it.n} ${it.e}`); }
        push(); later(1100, endTurn);
    }
}
// the bots: head for the star, use items when they help, shop for what they can afford
function botAct(pr) {
    const pid = pr.pid, p = S.P[pid], far = dist(p.pos, S.star);
    if (pr.kind === 'roll') {
        let it = null;
        if (!S.used) {
            const richest = Math.max(...S.ids.filter(x => x !== pid).map(x => S.P[x].coins));
            if (p.items.includes('warp') && far > 7 && p.coins >= STAR_COST) it = 'warp';
            else if (p.items.includes('magnet') && richest >= 6) it = 'magnet';
            else if (p.items.includes('dice') && far >= 6 && far <= 12) it = 'dice';
        }
        if (it) { useItem(pid, it); push(); later(800, () => { if (S.prompt === pr) doRoll(); }); } else doRoll();
    } else if (pr.kind === 'branch') {
        const o = pr.opts.slice().sort((a, b) => dist(a.id, S.star) - dist(b.id, S.star));
        moveTo((Math.random() < 0.15 ? o[o.length - 1] : o[0]).id);
    } else if (pr.kind === 'star') hostInput(pid, { k: 'star', yes: true });
    else if (pr.kind === 'shop') {
        const can = Object.keys(ITEMS).filter(k => ITEMS[k].cost <= p.coins && !p.items.includes(k));
        let want = null;
        if (can.includes('warp') && p.coins >= STAR_COST + ITEMS.warp.cost) want = 'warp';
        else if (can.length && Math.random() < 0.6 && p.coins - 6 >= 8) want = can[rnd(can.length)];
        hostInput(pid, { k: 'buy', it: want });
    }
}
// ---- minigames (the host's side): everyone plays at once and sends a score; bots get one by their skill ----
function startMg() {
    const id = S.mgOrder[S.mgi++ % S.mgOrder.length], seed = 1 + rnd(1e9);
    S.phase = 'mg'; S.prompt = null; S.mg = { n: (S.mg ? S.mg.n : 0) + 1, id, seed }; S.scores = {}; S.mgRes = null;
    H.botMg = {};
    S.ids.forEach(pid => { if (isBot(pid)) H.botMg[pid] = MINI[id].bot(mgRng(seed), botSkill(pid)); });
    push();
    const n = S.mg.n; later((3.5 + MINI[id].dur + 8) * 1000, () => finishMg(n));
    if (S.ids.every(pid => isBot(pid))) later((3.5 + 2) * 1000, () => finishMg(n));
}
function botSkill(pid) { let h = 0; for (const ch of String(S.P[pid].n) + S.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return 0.5 + (h % 1000) / 1000 * 0.3 + (Math.random() - 0.5) * 0.4; }
function mgScore(from, v) {
    if (!S || S.phase !== 'mg' || !S.P[from] || S.scores[from] != null) return;
    S.scores[from] = Math.max(0, Math.min(100000, Math.round(Number(v) || 0)));
    if (S.ids.every(pid => isBot(pid) || S.scores[pid] != null)) finishMg(S.mg.n);
}
function finishMg(n) {
    if (!S || S.phase !== 'mg' || S.mg.n !== n) return;
    const sc = {}; S.ids.forEach(pid => { sc[pid] = S.scores[pid] != null ? S.scores[pid] : (H.botMg[pid] != null ? H.botMg[pid] : 0); });
    const pay = S.ids.length === 2 ? [10, 3] : S.ids.length === 3 ? [10, 5, 2] : [10, 5, 2, 0];
    const rows = S.ids.map(pid => ({ pid, v: sc[pid], place: 1 + S.ids.filter(o => sc[o] > sc[pid]).length })).sort((a, b) => a.place - b.place);
    rows.forEach(r => { r.pay = pay[r.place - 1] || 0; gain(r.pid, r.pay); if (r.place === 1) S.P[r.pid].mgw++; });
    S.phase = 'mgres'; S.mgRes = { n, id: S.mg.id, rows };
    push(); later(5000, nextRound);
}
function nextRound() {
    S.mgRes = null; S.turn++;
    if (S.turn > S.max) return finish();
    beginTurn();
}
function finish() {
    const bonus = [], best = (f) => { const m = Math.max(...S.ids.map(f)); return m > 0 ? S.ids.filter(p => f(p) === m) : []; };
    best(p => S.P[p].mgw).forEach(p => { S.P[p].stars++; bonus.push({ pid: p, t: '🎮 Minigame Star', why: S.P[p].mgw + ' minigames won' }); });
    best(p => S.P[p].earned).forEach(p => { S.P[p].stars++; bonus.push({ pid: p, t: '🪙 Coin Star', why: S.P[p].earned + ' coins collected' }); });
    const order = S.ids.slice().sort((a, b) => S.P[b].stars - S.P[a].stars || S.P[b].coins - S.P[a].coins);
    S.phase = 'end'; S.prompt = null; S.bonus = bonus; S.order = order;
    push();
    const w = order[0], tie = order[1] && S.P[order[1]].stars === S.P[w].stars && S.P[order[1]].coins === S.P[w].coins;
    later(3200, () => {
        const rows = order.map((p, i) => `<div class="mg-res-row"><span>${i + 1}. ${S.P[p].tok} ${mgEsc(S.P[p].n)}</span><b>⭐ ${S.P[p].stars} · 🪙 ${S.P[p].coins}</b></div>`).join('');
        const bon = bonus.map(b => `<div class="ssp-bon">${b.t}: ${mgEsc(S.P[b.pid].n)} (${b.why})</div>`).join('');
        MG.end(`<div class="mg-kicker">Super Star Party</div><h1>${tie ? 'A tie!' : mgEsc(S.P[w].n) + ' is the Superstar!'}</h1>${bon}${rows}`, tie ? null : w);
    });
}
