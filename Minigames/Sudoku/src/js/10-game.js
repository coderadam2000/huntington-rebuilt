// ==========================================
// SUDOKU: the classic 9 x 9 logic puzzle, as a race. Everyone gets the same puzzle (made from the room's seed, always
// with exactly one solution). Fill every row, column and 3 x 3 box with 1-9. First to finish wins; a wrong number
// costs 10 seconds. Bots solve at a steady pace (faster on Easy). Play alone with 0 bots.
// Keys: 1-9 place, 0/Backspace/Delete clear, arrows move, N notes (pencil marks), H hint (+30 s).
// Save: hgmini_sudoku = { diff, best: { easy, medium, hard } (seconds), solved }
// ==========================================
const DIFFS = { easy: { holes: 38, bot: [9, 14], n: 'Easy' }, medium: { holes: 47, bot: [12, 20], n: 'Medium' }, hard: { holes: 54, bot: [16, 28], n: 'Hard' } };
let SVD = { diff: 'medium', best: {}, solved: 0 };
try { SVD = Object.assign(SVD, JSON.parse(mgLs('hgmini_sudoku') || '{}') || {}); } catch (e) {}
const saveD = () => mgLs('hgmini_sudoku', JSON.stringify(SVD));
const S = { sol: [], giv: [], cur: [], notes: [], sel: 40, noteMode: false, on: false, start: 0, pen: 0, prog: {}, done: {}, diff: 'medium', bots: {}, sendT: 0, mist: 0 };
window.__sudoku = S;
// ---- puzzle making (seeded) ----
function shuffle(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function ok(g, i, v) { const r = Math.floor(i / 9), c = i % 9, br = r - r % 3, bc = c - c % 3; for (let k = 0; k < 9; k++) { if (g[r * 9 + k] === v || g[k * 9 + c] === v || g[(br + Math.floor(k / 3)) * 9 + bc + k % 3] === v) return false; } return true; }
function fill(g, r) { const i = g.indexOf(0); if (i < 0) return true; for (const v of shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], r)) { if (ok(g, i, v)) { g[i] = v; if (fill(g, r)) return true; g[i] = 0; } } return false; }
// count solutions (stops at 2): the cell with the fewest options first
function count(g, lim) {
    let best = -1, opts = null;
    for (let i = 0; i < 81; i++) if (!g[i]) { const o = []; for (let v = 1; v <= 9; v++) if (ok(g, i, v)) o.push(v); if (!o.length) return 0; if (!opts || o.length < opts.length) { best = i; opts = o; if (o.length === 1) break; } }
    if (best < 0) return 1;
    let n = 0; for (const v of opts) { g[best] = v; n += count(g, lim - n); if (n >= lim) break; } g[best] = 0; return n;
}
function makePuzzle(seed, diff) {
    const r = mgRng(seed), sol = new Array(81).fill(0); fill(sol, r);
    const g = sol.slice(); let holes = 0;
    for (const i of shuffle([...Array(81).keys()], r)) {
        if (holes >= DIFFS[diff].holes) break;
        const keep = g[i]; g[i] = 0;
        if (count(g.slice(), 2) !== 1) g[i] = keep; else holes++;
    }
    return { sol, giv: g };
}
// ---- the screen ----
document.getElementById('app').innerHTML = `<div id="sd"><div id="sd-board"></div><div id="sd-side"><div id="sd-msg"></div><div id="sd-info"></div>
  <div id="sd-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-n="${n}">${n}</button>`).join('')}</div>
  <div class="sd-tools"><button class="sd-tool" id="sd-note">✏️ Notes (N)</button><button class="sd-tool" id="sd-erase">⌫ Erase</button><button class="sd-tool" id="sd-hint">💡 Hint (+30 s)</button><button class="sd-tool" id="sd-chk">Mistakes: <b id="sd-mist">0</b></button></div>
  <div id="sd-race"></div></div></div>`;
const board = document.getElementById('sd-board');
for (let i = 0; i < 81; i++) { const d = document.createElement('div'); const r = Math.floor(i / 9), c = i % 9; d.className = 'sc' + (c === 3 || c === 6 ? ' c' + c : '') + (r === 3 || r === 6 ? ' r' + r : ''); d.dataset.i = i; board.appendChild(d); }
const elapsed = () => S.on || S.endAt ? Math.floor(((S.endAt || performance.now()) - S.start) / 1000) + S.pen : 0;
const fmt = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
function paint() {
    const sel = S.sel, sv = S.cur[sel], sr = Math.floor(sel / 9), scl = sel % 9;
    board.querySelectorAll('.sc').forEach((d, i) => {
        const v = S.cur[i], r = Math.floor(i / 9), c = i % 9, peer = r === sr || c === scl || (Math.floor(r / 3) === Math.floor(sr / 3) && Math.floor(c / 3) === Math.floor(scl / 3));
        d.classList.toggle('giv', !!S.giv[i]); d.classList.toggle('usr', !S.giv[i] && !!v); d.classList.toggle('bad', !!v && v !== S.sol[i]);
        d.classList.toggle('sel', i === sel); d.classList.toggle('peer', peer && i !== sel); d.classList.toggle('same', !!sv && v === sv && i !== sel);
        d.innerHTML = v ? v : S.notes[i] && S.notes[i].size ? '<div class="nt">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => '<i>' + (S.notes[i].has(n) ? n : '') + '</i>').join('') + '</div>' : '';
    });
    const cnt = {}; for (let i = 0; i < 81; i++) if (S.cur[i] && S.cur[i] === S.sol[i]) cnt[S.cur[i]] = (cnt[S.cur[i]] || 0) + 1;
    document.querySelectorAll('#sd-pad button').forEach(b => b.classList.toggle('done', cnt[b.dataset.n] === 9));
    document.getElementById('sd-note').classList.toggle('on', S.noteMode); document.getElementById('sd-mist').textContent = S.mist;
}
function correct() { let n = 0; for (let i = 0; i < 81; i++) if (!S.giv[i] && S.cur[i] === S.sol[i]) n++; return n; }
function holes() { return S.giv.filter(v => !v).length || 1; }
function paintRace() {
    const n = holes();
    document.getElementById('sd-race').innerHTML = MG.roster.length > 1 ? MG.roster.map(p => { const v = S.prog[p.id] || 0, d = S.done[p.id];
        return `<div class="sd-lane"><span>${mgEsc(p.name)}${p.id === MG.me ? ' (you)' : ''}</span><div class="sd-bar"><i style="width:${(v / n * 100).toFixed(0)}%;background:${p.col}"></i></div><span>${d ? fmt(d.s) : Math.round(v / n * 100) + '%'}</span></div>`; }).join('') : '';
    document.getElementById('sd-info').textContent = DIFFS[S.diff].n + ' · ' + fmt(elapsed()) + (S.pen ? ' (incl. +' + S.pen + ' s)' : '') + (SVD.best[S.diff] ? ' · best ' + fmt(SVD.best[S.diff]) : '');
}
function put(n) {
    const i = S.sel; if (!S.on || S.giv[i] || S.done[MG.me]) return;
    if (S.noteMode && n) { S.notes[i] = S.notes[i] || new Set(); S.notes[i].has(n) ? S.notes[i].delete(n) : S.notes[i].add(n); paint(); return; }
    if (S.cur[i] === n) return;
    S.cur[i] = n;
    if (n && n !== S.sol[i]) { S.mist++; S.pen += 10; MGS.lose && MGS.lose(); }
    else if (n) {
        MGS.blip && MGS.blip();
        // clear this number from the notes it rules out
        const r = Math.floor(i / 9), c = i % 9; for (let k = 0; k < 81; k++) { const kr = Math.floor(k / 9), kc = k % 9; if ((kr === r || kc === c || (Math.floor(kr / 3) === Math.floor(r / 3) && Math.floor(kc / 3) === Math.floor(c / 3))) && S.notes[k]) S.notes[k].delete(n); }
    }
    S.prog[MG.me] = correct(); paint(); report();
    if (S.cur.every((v, k) => v === S.sol[k])) finished();
}
function report(force) { if (force || performance.now() - S.sendT > 300) { S.sendT = performance.now(); MG.toHost({ k: 'p', n: S.prog[MG.me] }, true); } }
function finished() {
    S.endAt = performance.now(); const s = elapsed(); S.done[MG.me] = { s }; S.on = false;
    SVD.solved++; if (!SVD.best[S.diff] || s < SVD.best[S.diff]) SVD.best[S.diff] = s; saveD();
    document.getElementById('sd-msg').textContent = 'Solved in ' + fmt(s) + '!'; MGS.win && MGS.win();
    MG.toHost({ k: 'done', s }); paintRace();
}
board.addEventListener('pointerdown', e => { const d = e.target.closest('.sc'); if (!d) return; S.sel = +d.dataset.i; paint(); });
document.getElementById('sd-pad').addEventListener('click', e => { const b = e.target.closest('button'); if (b) put(+b.dataset.n); });
document.getElementById('sd-note').onclick = () => { S.noteMode = !S.noteMode; paint(); };
document.getElementById('sd-erase').onclick = () => { if (!S.giv[S.sel]) { S.cur[S.sel] = 0; if (S.notes[S.sel]) S.notes[S.sel].clear(); S.prog[MG.me] = correct(); paint(); } };
document.getElementById('sd-hint').onclick = hint;
function hint() {
    if (!S.on) return; let i = S.sel;
    if (S.giv[i] || S.cur[i] === S.sol[i]) { i = S.cur.findIndex((v, k) => !S.giv[k] && v !== S.sol[k]); if (i < 0) return; S.sel = i; }
    S.pen += 30; S.noteMode = false; const nm = S.noteMode; put(S.sol[i]); S.noteMode = nm;
}
addEventListener('keydown', e => {
    if (!S.on || e.target.tagName === 'INPUT') return;
    const k = e.key, s = S.sel;
    if (k >= '1' && k <= '9') put(+k);
    else if (k === '0' || k === 'Backspace' || k === 'Delete') { if (!S.giv[s]) { S.cur[s] = 0; S.prog[MG.me] = correct(); paint(); } }
    else if (k === 'ArrowUp') S.sel = (s + 72) % 81; else if (k === 'ArrowDown') S.sel = (s + 9) % 81;
    else if (k === 'ArrowLeft') S.sel = s - s % 9 + (s % 9 + 8) % 9; else if (k === 'ArrowRight') S.sel = s - s % 9 + (s % 9 + 1) % 9;
    else if (k === 'n' || k === 'N') S.noteMode = !S.noteMode; else if (k === 'h' || k === 'H') hint();
    else return;
    e.preventDefault(); paint();
});
setInterval(() => { if (MG.started || S.on) paintRace(); }, 500);
// ---- the race (the host runs the bots) ----
function hostLoop() {
    if (!MG.isHost() || !S.live) return;
    const el = (performance.now() - S.start) / 1000, n = holes();
    for (const p of MG.roster) if (p.bot && !S.done[p.id]) { S.prog[p.id] = Math.min(n, Math.floor(el / S.bots[p.id])); if (S.prog[p.id] >= n) S.done[p.id] = { s: Math.round(el) }; }
    MG.toAll({ k: 'pr', prog: S.prog, done: S.done }, true); paintRace();
    const all = MG.roster.every(p => S.done[p.id]), humansDone = MG.roster.filter(p => !p.bot).every(p => S.done[p.id]);
    if (all || humansDone || el > 1800) return end();
    setTimeout(hostLoop, 400);
}
function end() {
    S.live = false; S.on = false;
    const rows = MG.roster.slice().sort((a, b) => ((S.done[a.id] || { s: 1e9 }).s - (S.done[b.id] || { s: 1e9 }).s) || ((S.prog[b.id] || 0) - (S.prog[a.id] || 0)));
    const n = holes();
    MG.end(`<h1>${mgEsc(rows[0].name)} wins!</h1>` + rows.map((p, i) => `<div class="mg-res-row"><span>${['🥇', '🥈', '🥉'][i] || (i + 1) + '.'} ${mgEsc(p.name)}</span><b>${S.done[p.id] ? fmt(S.done[p.id].s) : Math.round((S.prog[p.id] || 0) / n * 100) + '%'}</b></div>`).join(''), rows[0].id);
}
function begin(seed, diff) {
    S.diff = diff; const P = makePuzzle(seed, diff);
    Object.assign(S, { sol: P.sol, giv: P.giv, cur: P.giv.slice(), notes: [], sel: 40, on: true, live: true, start: performance.now(), pen: 0, prog: {}, done: {}, mist: 0, endAt: 0, noteMode: false });
    const r = mgRng(seed ^ 77), b = DIFFS[diff].bot; for (const p of MG.roster) if (p.bot) S.bots[p.id] = b[0] + r() * (b[1] - b[0]);
    document.getElementById('sd-msg').textContent = MG.roster.length > 1 ? 'GO! First to finish wins.' : 'Good luck!';
    paint(); paintRace(); if (MG.isHost()) setTimeout(hostLoop, 400);
}
MG.init({
    id: 'mg-sudoku', title: 'Sudoku', color: '#38bdf8', min: 1, max: 8, bots: 7, defBots: 1,
    sub: 'The classic number puzzle, as a race.', howto: 'Fill every row, column and 3×3 box with the numbers 1 to 9. Click a square, then a number (or type it). <b>N</b> toggles notes. A wrong number costs 10 seconds; a hint costs 30. Everyone gets the same puzzle: first to finish wins. Pick 0 bots to play alone.' +
        '<div id="sd-diff">' + Object.keys(DIFFS).map(k => `<button data-d="${k}" class="${SVD.diff === k ? 'on' : ''}">${DIFFS[k].n}</button>`).join('') + '</div>',
    onStart(roster, seed) {
        if (MG.isHost()) { MG.toAll({ k: 'cfg', d: SVD.diff, seed }); begin(seed, SVD.diff); }
        else { S.wait = seed; document.getElementById('sd-msg').textContent = 'Getting the puzzle...'; }
    },
    onMsg(from, m) {
        if (m.k === 'cfg' && !MG.isHost()) begin(m.seed, DIFFS[m.d] ? m.d : 'medium');
        else if (MG.isHost() && m.k === 'p') S.prog[from] = m.n;
        else if (MG.isHost() && m.k === 'done') { S.prog[from] = holes(); S.done[from] = { s: m.s }; }
        else if (m.k === 'pr' && !MG.isHost()) { for (const id in m.prog) if (+id !== MG.me) S.prog[id] = m.prog[id]; for (const id in m.done) if (+id !== MG.me) S.done[id] = m.done[id]; paintRace(); }
    },
    onQuit() { S.on = false; S.live = false; }, onEnd() { S.on = false; S.live = false; }
});
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('#sd-diff [data-d]'); if (!b) return; SVD.diff = b.dataset.d; saveD(); document.querySelectorAll('#sd-diff button').forEach(x => x.classList.toggle('on', x === b)); });
S.make = makePuzzle; S.count = count;
