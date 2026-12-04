// ---- the screen: player cards, the island board, the action bar, toasts, minigame results ----
document.getElementById('app').innerHTML = `<div id="ssp-top"></div><div id="ssp-boardwrap"><canvas id="ssp-board"></canvas><div id="ssp-round"></div><div id="ssp-dice"></div></div>
  <div id="ssp-bar"><div id="ssp-msg"></div><div id="ssp-act" class="mg-row"></div></div><div id="ssp-toast"></div><div id="ssp-mg" class="hidden"></div>`;
const bcv = mgEl('ssp-board'), bx = bcv.getContext('2d');
let BW = 0, BH = 0;
function fitBoard() {
    const w = mgEl('ssp-boardwrap'), r = w.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    BW = r.width; BH = r.height; bcv.width = BW * dpr; bcv.height = BH * dpr; bcv.style.width = BW + 'px'; bcv.style.height = BH + 'px'; bx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', fitBoard); setTimeout(fitBoard, 0);
const myTurn = (kind) => S && S.prompt && S.prompt.pid === MG.me && (!kind || S.prompt.kind === kind) && !SSP.auto;
function act(m) { MG.toHost(m); }

// everyone: a new state from the host
function onState(s) {
    S = s;
    if (s.toast && s.toast.n !== C.toastN) { C.toastN = s.toast.n; showToast(s.toast.text); }
    if (s.phase === 'mg' && s.mg && s.mg.n !== C.mgN) { C.mgN = s.mg.n; runMg(s.mg); }
    if (s.phase === 'mgres' && s.mgRes) showMgRes(s.mgRes);
    if (s.phase !== 'mg' && s.phase !== 'mgres') { stopMg(); mgEl('ssp-mg').classList.add('hidden'); }
    if (s.phase === 'end' && C.endDone !== s.id) { C.endDone = s.id; saveRecord(s); }
    if (s.phase === 'move' && s.dice) MGS.blip();
    render();
}
function showToast(text) {
    const t = mgEl('ssp-toast'), d = document.createElement('div'); d.className = 'ssp-t'; d.textContent = text; t.appendChild(d);
    setTimeout(() => d.classList.add('out'), 2600 * Math.max(spd(), 0.3)); setTimeout(() => d.remove(), 3100 * Math.max(spd(), 0.3));
    while (t.children.length > 3) t.firstChild.remove();
}
function showMgRes(r) {
    stopMg(); const box = mgEl('ssp-mg'); box.classList.remove('hidden');
    const def = MINI[r.id];
    box.innerHTML = `<div class="mg-card ssp-mgcard"><div class="mg-kicker">Minigame results</div><h2>${def.e} ${def.t}</h2>` +
        r.rows.map(x => `<div class="mg-res-row${x.pid === MG.me ? ' me' : ''}"><span>${['🥇', '🥈', '🥉', '4.'][x.place - 1] || x.place + '.'} ${S.P[x.pid].tok} ${mgEsc(S.P[x.pid].n)} <small>${x.v}</small></span><b>+${x.pay} 🪙</b></div>`).join('') + '</div>';
    if (r.rows.find(x => x.pid === MG.me && x.place === 1)) MGS.win();
}
function saveRecord(s) {
    if (!s.P[MG.me]) return;
    let r = null; try { r = JSON.parse(mgLs('hgmini_ssp') || 'null'); } catch (e) {} r = r && typeof r === 'object' ? r : {};
    r.games = (r.games | 0) + 1; r.stars = (r.stars | 0) + s.P[MG.me].stars; r.best = Math.max(r.best | 0, s.P[MG.me].stars);
    if (s.order && s.order[0] === MG.me) r.wins = (r.wins | 0) + 1;
    mgLs('hgmini_ssp', JSON.stringify(r));
}

// the cards and the action bar (HTML); the board is drawn every frame
function render() {
    if (!S) { mgEl('ssp-top').innerHTML = ''; mgEl('ssp-msg').textContent = ''; mgEl('ssp-act').innerHTML = ''; return; }
    const order = S.ids.slice().sort((a, b) => S.P[b].stars - S.P[a].stars || S.P[b].coins - S.P[a].coins), active = S.ids[S.cur];
    mgEl('ssp-top').innerHTML = S.ids.map(pid => {
        const p = S.P[pid], rank = order.indexOf(pid) + 1;
        return `<div class="ssp-card${pid === active && S.phase !== 'mg' && S.phase !== 'mgres' ? ' on' : ''}${pid === MG.me ? ' me' : ''}" style="--pc:${p.col}"><span class="ssp-rank">${rank}</span><span class="ssp-tok">${p.tok}</span>
          <div><b>${mgEsc(p.n)}${p.bot ? ' <small>bot</small>' : ''}</b><div class="ssp-num">⭐ ${p.stars} <span>🪙 ${p.coins}</span> ${p.items.map(i => ITEMS[i].e).join(' ')}</div></div></div>`;
    }).join('');
    mgEl('ssp-round').textContent = S.phase === 'end' ? 'Game over' : `Round ${Math.min(S.turn, S.max)} / ${S.max}`;
    mgEl('ssp-dice').textContent = S.dice && (S.phase === 'move' || S.phase === 'land' || (S.prompt && S.prompt.kind !== 'roll')) ? S.dice.map(d => '⚀⚁⚂⚃⚄⚅'[d - 1]).join(' ') + (S.left > 0 ? `  ${S.left} to go` : '') : '';
    const msg = mgEl('ssp-msg'), bar = mgEl('ssp-act'), pr = S.prompt, who = pr ? S.P[pr.pid] : S.P[active];
    let m = '', b = '';
    if (S.phase === 'intro') m = 'Get ready! The star costs ' + STAR_COST + ' coins. Most stars after ' + S.max + ' rounds wins.';
    else if (S.phase === 'mg' || S.phase === 'mgres') m = 'Minigame time!';
    else if (S.phase === 'end') m = '🏁 The party is over!';
    else if (myTurn('roll')) {
        m = `Your turn! ${S.used ? '' : 'Use an item first, or just roll.'}`;
        b = `<button class="mg-btn big" data-a="roll">🎲 Roll (Space)</button>` + (S.used ? '' : S.P[MG.me].items.map(i => `<button class="mg-btn" data-a="use" data-it="${i}" title="${ITEMS[i].d}">${ITEMS[i].e} ${ITEMS[i].n}</button>`).join(''));
    } else if (myTurn('branch')) { m = 'Which way?'; b = pr.opts.map((o, j) => `<button class="mg-btn${j ? '' : ' big'}" data-a="branch" data-to="${o.id}">${j + 1}: ${o.n} (${dist(o.id, S.star)} to ⭐)</button>`).join(''); }
    else if (myTurn('star')) { m = `The star! Buy it for ${STAR_COST} coins?`; b = `<button class="mg-btn big" data-a="star" data-yes="1">⭐ Buy the star</button><button class="mg-btn" data-a="star">Not now</button>`; }
    else if (myTurn('shop')) {
        const me = S.P[MG.me]; m = `🛒 The shop (you have ${me.coins} coins, room for ${2 - me.items.length} item${me.items.length === 1 ? '' : 's'})`;
        b = Object.keys(ITEMS).map(k => `<button class="mg-btn" data-a="buy" data-it="${k}" ${ITEMS[k].cost > me.coins ? 'disabled' : ''} title="${ITEMS[k].d}">${ITEMS[k].e} ${ITEMS[k].n} · ${ITEMS[k].cost} 🪙</button>`).join('') + '<button class="mg-btn" data-a="buy">Leave</button>';
    } else if (pr) m = `${who.tok} ${mgEsc(who.n)} is ${pr.kind === 'roll' ? 'rolling' : pr.kind === 'branch' ? 'picking a path' : pr.kind === 'star' ? 'thinking about the star' : 'shopping'}...`;
    else if (who) m = `${who.tok} ${mgEsc(who.n)}'s turn`;
    msg.innerHTML = m; if (bar.dataset.h !== b) { bar.innerHTML = b; bar.dataset.h = b; }
}
mgEl('ssp-act').addEventListener('click', e => {
    const t = e.target.closest('[data-a]'); if (!t || !S) return; const a = t.dataset.a;
    if (a === 'roll') act({ k: 'roll' }); else if (a === 'use') act({ k: 'use', it: t.dataset.it });
    else if (a === 'branch') act({ k: 'branch', to: +t.dataset.to }); else if (a === 'star') act({ k: 'star', yes: !!t.dataset.yes });
    else if (a === 'buy') act({ k: 'buy', it: t.dataset.it || null });
});
addEventListener('keydown', e => {
    if (!S || C.mgRun || mgVisible('mg-lobby') || mgVisible('mg-res') || mgVisible('mg-confirm') || e.repeat) return;
    if ((e.key === ' ' || e.key === 'Enter') && myTurn('roll')) { e.preventDefault(); act({ k: 'roll' }); }
    else if (myTurn('branch') && (e.key === '1' || e.key === '2')) { const o = S.prompt.opts[+e.key - 1]; if (o) act({ k: 'branch', to: o.id }); }
});

// ---- the board ----
const PALMS = [[0.36, 0.38], [0.6, 0.66], [0.5, 0.3], [0.42, 0.58], [0.76, 0.5], [0.24, 0.5]];
function drawBoard(now) {
    requestAnimationFrame(drawBoard);
    if (!BW) return;
    const x = bx, w = BW, h = BH, R = Math.max(9, Math.min(w, h) * 0.03), P = (s) => [s.x * w, s.y * h], t = now / 1000;
    const sea = x.createLinearGradient(0, 0, 0, h); sea.addColorStop(0, '#0e3a6b'); sea.addColorStop(1, '#0a2547'); x.fillStyle = sea; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(255,255,255,.06)'; x.lineWidth = 2; for (let i = 0; i < 9; i++) { const y = (i + 0.5) / 9 * h + Math.sin(t + i) * 4; x.beginPath(); for (let k = 0; k <= 20; k++) x.lineTo(k / 20 * w, y + Math.sin(k + t * 1.5 + i) * 3); x.stroke(); }
    x.fillStyle = '#e9d8a6'; x.beginPath(); x.ellipse(w / 2, h / 2, w * 0.47, h * 0.45, 0, 0, 7); x.fill();
    x.fillStyle = '#4d9a4a'; x.beginPath(); x.ellipse(w / 2, h / 2, w * 0.36, h * 0.32, 0, 0, 7); x.fill();
    x.fillStyle = '#7c4a2d'; x.beginPath(); x.moveTo(w * 0.62, h * 0.47); x.lineTo(w * 0.68, h * 0.33); x.lineTo(w * 0.74, h * 0.47); x.fill();
    x.fillStyle = '#f97316'; x.beginPath(); x.arc(w * 0.68, h * 0.335, 5 + Math.sin(t * 3) * 1.5, 0, 7); x.fill();
    x.font = Math.round(R * 1.6) + 'px serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    PALMS.forEach(([px, py]) => x.fillText('🌴', px * w, py * h));
    // paths
    x.lineWidth = Math.max(3, R * 0.35); x.strokeStyle = 'rgba(255,255,255,.55)'; x.setLineDash([R * 0.5, R * 0.4]);
    SP.forEach(s => s.next.forEach(n => { const [a, b] = P(s), [c, d] = P(SP[n]); x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); }));
    x.setLineDash([]);
    // spaces
    SP.forEach(s => {
        const [px, py] = P(s), k = SPACE[s.t];
        x.fillStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.arc(px + 2, py + 3, R, 0, 7); x.fill();
        x.fillStyle = k.c; x.beginPath(); x.arc(px, py, R, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke();
        if (k.l) { x.fillStyle = '#fff'; x.font = '900 ' + Math.round(R * (k.l === 'GO' ? 0.8 : 1)) + 'px system-ui'; x.fillText(k.l, px, py + 1); }
    });
    if (S) {
        const [sx, sy] = P(SP[S.star]); const pulse = 1 + Math.sin(t * 4) * 0.12;
        x.fillStyle = 'rgba(250,204,21,.45)'; x.beginPath(); x.arc(sx, sy, R * 1.8 * pulse, 0, 7); x.fill();
        x.fillStyle = '#facc15'; x.beginPath(); x.arc(sx, sy, R, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke();
        x.font = Math.round(R * 1.3 * pulse) + 'px serif'; x.fillText('⭐', sx, sy + 1);
        const at = {}; S.ids.forEach(pid => { const p = S.P[pid]; (at[p.pos] = at[p.pos] || []).push(pid); });
        S.ids.forEach(pid => {
            const p = S.P[pid], [tx, ty] = P(SP[p.pos]), grp = at[p.pos], i = grp.indexOf(pid), off = grp.length > 1 ? (i - (grp.length - 1) / 2) * R * 1.1 : 0;
            const d = C.disp[pid] || (C.disp[pid] = { x: tx, y: ty }); d.x += (tx + off - d.x) * 0.2; d.y += (ty - R * 0.9 - d.y) * 0.2;
            const bob = pid === S.ids[S.cur] && S.phase !== 'mg' ? Math.abs(Math.sin(t * 5)) * R * 0.4 : 0;
            x.fillStyle = p.col; x.beginPath(); x.arc(d.x, d.y - bob, R * 0.85, 0, 7); x.fill(); x.strokeStyle = pid === MG.me ? '#fff' : 'rgba(0,0,0,.5)'; x.lineWidth = 2.5; x.stroke();
            x.font = Math.round(R * 1.1) + 'px serif'; x.fillText(p.tok, d.x, d.y - bob + 1);
        });
    }
    x.textBaseline = 'alphabetic'; x.textAlign = 'left';
}
requestAnimationFrame(drawBoard);

MG.init({
    id: 'mg-ssp', title: 'Super Star Party', color: '#facc15', min: 2, max: 4, bots: 3, defBots: 3,
    sub: 'A board-game party on a tiny island. Collect coins, buy stars, win minigames.',
    howto: 'Roll and walk the island: <b>blue</b> +3 coins, <b>red</b> -3, <b>?</b> a surprise, <b>🛒</b> the item shop. Reach the <b>⭐</b> with ' + STAR_COST +
        ' coins to buy a star. After each round, everyone plays a minigame for coins. Most stars after ' + TURNS + ' rounds wins.',
    onStart(roster) {
        H.gen++; stopMg(); C.mgN = 0; C.disp = {}; S = null; mgEl('ssp-toast').innerHTML = ''; fitBoard();
        if (MG.isHost()) { S = newGame(roster); toast('🎉 Let the party begin!'); push(); later(1600, beginTurn); } else render();
    },
    onMsg(from, m) {
        if (m.k === 'st') { if (!MG.isHost()) onState(m.s); return; }
        if (MG.isHost() && S) hostInput(from, m);
    },
    onLeave(id) {
        if (!MG.isHost() || !S || !S.P[id] || S.phase === 'end') return;
        S.P[id].bot = true; toast(`${S.P[id].n} left: a bot takes over.`);
        if (S.phase === 'mg' && S.scores[id] == null) { S.scores[id] = MINI[S.mg.id].bot(mgRng(S.mg.seed), 0.5); mgScore(id, S.scores[id]); }
        push(); botMaybe();
    },
    onEnd() { H.gen++; stopMg(); mgEl('ssp-mg').classList.add('hidden'); }
});
Object.assign(SSP, { MINI, runMg, stopMg, C, mgRng });      // for tests
