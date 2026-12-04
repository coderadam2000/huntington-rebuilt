// ---- the minigames: each one runs on every player's own screen from the same seed, then sends one score ----
// def: { t: title, d: how to play, dur: longest it can last (s), bot(rng, skill) -> score, init(api) -> { frame(dt, t), score() } }
// api: { x (2D context), W, H, rng, key(k) held?, px (pointer x 0..1 or -1), ui (a div for buttons), finish() ends early,
//        onTap(f), onKey(f) }. A bot's score is drawn from the range a good player gets, scaled by its skill.
const lerpS = (lo, hi, k) => Math.round(lo + (hi - lo) * Math.max(0, Math.min(1, k)));
const MINI = {
    coins: { t: 'Coin Rain', e: '🪙', d: 'Move with <b>← →</b> (or the mouse). Catch coins, dodge the bombs (-2).', dur: 15,
        bot: (r, k) => lerpS(5, 20, k + (r() - 0.5) * 0.2),
        init(a) {
            const drops = []; for (let t = 0.4; t < 14.3; t += 0.42) drops.push({ t, x: 30 + a.rng() * (a.W - 60), bomb: a.rng() < 0.28, v: 150 + a.rng() * 110, y: -20, done: false });
            let bx = a.W / 2, sc = 0, flash = 0;
            return { score: () => sc, frame(dt, t) {
                if (a.px >= 0) bx += (a.px * a.W - bx) * Math.min(1, dt * 12);
                bx += ((a.key('ArrowRight') || a.key('d') ? 1 : 0) - (a.key('ArrowLeft') || a.key('a') ? 1 : 0)) * 430 * dt;
                bx = Math.max(36, Math.min(a.W - 36, bx)); flash = Math.max(0, flash - dt);
                const x = a.x; x.fillStyle = flash ? '#7f1d1d' : '#0c1a3a'; x.fillRect(0, 0, a.W, a.H);
                x.font = '26px serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
                for (const d of drops) {
                    if (d.done || t < d.t) continue; d.y = (t - d.t) * d.v - 20;
                    if (d.y > a.H - 46 && d.y < a.H - 14 && Math.abs(d.x - bx) < 42) { d.done = true; if (d.bomb) { sc = Math.max(0, sc - 2); flash = 0.25; MGS.lose(); } else { sc++; MGS.blip(); } continue; }
                    if (d.y > a.H + 20) { d.done = true; continue; }
                    x.fillText(d.bomb ? '💣' : '🪙', d.x, d.y);
                }
                x.fillStyle = '#f59e0b'; x.fillRect(bx - 38, a.H - 26, 76, 14); x.fillText('🧺', bx, a.H - 36);
            } };
        } },
    pump: { t: 'Pump It Up', e: '🎈', d: 'Press <b>Space</b> (or tap the pump) as fast as you can for 8 seconds.', dur: 8,
        bot: (r, k) => lerpS(30, 80, k + (r() - 0.5) * 0.2),
        init(a) {
            let n = 0, last = 0;
            const press = () => { const now = performance.now(); if (now - last < 60) return; last = now; n++; MGS.blip(); };
            a.ui.innerHTML = '<button class="mg-btn big" id="pm-b">PUMP!</button>'; a.ui.querySelector('#pm-b').onpointerdown = (e) => { e.preventDefault(); press(); };
            a.onKey(k => { if (k === ' ' || k === 'Enter') press(); });
            return { score: () => n, frame() {
                const x = a.x; x.fillStyle = '#0c1a3a'; x.fillRect(0, 0, a.W, a.H);
                const r = 18 + Math.min(n, 110) * 1.05; x.fillStyle = '#f43f5e'; x.beginPath(); x.ellipse(a.W / 2, a.H * 0.48, r * 0.86, r, 0, 0, 7); x.fill();
                x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.ellipse(a.W / 2 - r * 0.3, a.H * 0.48 - r * 0.4, r * 0.15, r * 0.25, -0.5, 0, 7); x.fill();
                x.strokeStyle = '#e5e7eb'; x.beginPath(); x.moveTo(a.W / 2, a.H * 0.48 + r); x.lineTo(a.W / 2, a.H); x.stroke();
                x.fillStyle = '#fff'; x.font = '900 28px system-ui'; x.textAlign = 'center'; x.fillText(n, a.W / 2, a.H * 0.48 + 10);
            } };
        } },
    memory: { t: 'Memory Lights', e: '💡', d: 'Watch the lights, then repeat them (click, or keys <b>1-4</b>). One more light each round.', dur: 45,
        bot: (r, k) => lerpS(2, 9, k + (r() - 0.5) * 0.3),
        init(a) {
            const seq = []; for (let i = 0; i < 14; i++) seq.push(Math.floor(a.rng() * 4));
            const COL = ['#ef4444', '#3b82f6', '#22c55e', '#facc15'];
            let len = 3, show = 0, inp = 0, lit = -1, litT = 0, done = 0, mode = 'show', wait = 0.8;
            const pad = (i) => ({ x: (i % 2) * a.W / 2 + 10, y: Math.floor(i / 2) * a.H / 2 + 8, w: a.W / 2 - 20, h: a.H / 2 - 16 });
            const hit = (i) => {
                if (mode !== 'input') return; lit = i; litT = 0.2;
                if (seq[inp] !== i) { mode = 'over'; MGS.lose(); setTimeout(a.finish, 700); return; }
                MGS.blip(); inp++;
                if (inp >= len) { done++; len++; inp = 0; show = 0; mode = len > seq.length ? 'over' : 'show'; wait = 0.9; if (mode === 'over') setTimeout(a.finish, 500); }
            };
            a.onTap((px, py) => hit((px > 0.5 ? 1 : 0) + (py > 0.5 ? 2 : 0)));
            a.onKey(k => { const n = +k; if (n >= 1 && n <= 4) hit(n - 1); });
            return { score: () => done, frame(dt) {
                litT -= dt; if (litT <= 0 && mode === 'input') lit = -1;
                if (mode === 'show') { wait -= dt; if (wait <= 0) { if (show < len) { lit = seq[show]; litT = 0.42; show++; wait = 0.6; MGS.blip(); } else { mode = 'input'; lit = -1; } } else if (wait < 0.18) lit = -1; }
                const x = a.x; x.fillStyle = '#0c1a3a'; x.fillRect(0, 0, a.W, a.H);
                for (let i = 0; i < 4; i++) { const p = pad(i); x.globalAlpha = lit === i ? 1 : 0.3; x.fillStyle = COL[i]; x.fillRect(p.x, p.y, p.w, p.h); x.globalAlpha = 1; x.fillStyle = '#fff'; x.font = '800 16px system-ui'; x.fillText(i + 1, p.x + 14, p.y + 22); }
                x.fillStyle = '#fff'; x.font = '800 15px system-ui'; x.textAlign = 'center'; x.fillText(mode === 'show' ? 'Watch...' : mode === 'input' ? 'Your turn: ' + (len - inp) + ' left' : 'Done', a.W / 2, a.H / 2 + 5); x.textAlign = 'left';
            } };
        } },
    bullseye: { t: 'Bullseye', e: '🎯', d: 'Stop the needle on the gold center: <b>Space</b> or tap. 5 rounds, each one faster.', dur: 25,
        bot: (r, k) => lerpS(180, 460, k + (r() - 0.5) * 0.15),
        init(a) {
            const sp = []; for (let i = 0; i < 5; i++) sp.push(2.1 + i * 0.55 + a.rng() * 0.5);
            let rd = 0, ph = a.rng() * 6, sc = 0, stop = -1, pause = 0, last = '';
            const press = () => { if (stop >= 0 || rd >= 5) return; const p = Math.sin(ph); stop = p; const pts = Math.max(0, Math.round(100 - Math.abs(p) * 170)); sc += pts; last = '+' + pts; pause = 0.9; pts > 60 ? MGS.win() : MGS.blip(); };
            a.onKey(k => { if (k === ' ' || k === 'Enter') press(); }); a.onTap(press);
            return { score: () => sc, frame(dt) {
                if (stop < 0) ph += dt * sp[Math.min(rd, 4)]; else { pause -= dt; if (pause <= 0) { stop = -1; rd++; if (rd >= 5) a.finish(); } }
                const x = a.x, cx = a.W / 2, y = a.H / 2; x.fillStyle = '#0c1a3a'; x.fillRect(0, 0, a.W, a.H);
                const g = x.createLinearGradient(30, 0, a.W - 30, 0); g.addColorStop(0, '#ef4444'); g.addColorStop(0.42, '#22c55e'); g.addColorStop(0.5, '#facc15'); g.addColorStop(0.58, '#22c55e'); g.addColorStop(1, '#ef4444');
                x.fillStyle = g; x.fillRect(30, y - 22, a.W - 60, 44);
                const p = stop >= 0 ? stop : Math.sin(ph), nx = cx + p * (a.W / 2 - 30);
                x.fillStyle = '#fff'; x.fillRect(nx - 3, y - 36, 6, 72);
                x.font = '800 16px system-ui'; x.textAlign = 'center'; x.fillText('Round ' + Math.min(rd + 1, 5) + ' / 5   ·   ' + sc + ' points', cx, 34);
                if (stop >= 0) { x.font = '900 26px system-ui'; x.fillText(last, cx, a.H - 40); } x.textAlign = 'left';
            } };
        } },
    dodge: { t: 'Meteor Dodge', e: '☄️', d: 'Move with <b>← →</b> (or the mouse). Grab the stars, dodge the meteors (a hit drops 2).', dur: 15,
        bot: (r, k) => lerpS(3, 13, k + (r() - 0.5) * 0.25),
        init(a) {
            const obj = []; for (let t = 0.3; t < 14.5; t += 0.3) obj.push({ t, x: 20 + a.rng() * (a.W - 40), star: a.rng() < 0.3, v: 170 + a.rng() * 140, done: false });
            let px = a.W / 2, sc = 0, inv = 0;
            return { score: () => sc, frame(dt, t) {
                if (a.px >= 0) px += (a.px * a.W - px) * Math.min(1, dt * 10);
                px += ((a.key('ArrowRight') || a.key('d') ? 1 : 0) - (a.key('ArrowLeft') || a.key('a') ? 1 : 0)) * 380 * dt;
                px = Math.max(20, Math.min(a.W - 20, px)); inv = Math.max(0, inv - dt);
                const x = a.x; x.fillStyle = '#070b1f'; x.fillRect(0, 0, a.W, a.H);
                x.font = '24px serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
                for (const o of obj) {
                    if (o.done || t < o.t) continue; const y = (t - o.t) * o.v - 20;
                    if (y > a.H - 44 && y < a.H - 12 && Math.abs(o.x - px) < 24) {
                        if (o.star) { o.done = true; sc++; MGS.blip(); continue; }
                        if (!inv) { o.done = true; sc = Math.max(0, sc - 2); inv = 1; MGS.lose(); continue; }
                    }
                    if (y > a.H + 20) { o.done = true; continue; }
                    x.fillText(o.star ? '⭐' : '☄️', o.x, y);
                }
                x.globalAlpha = inv && Math.floor(t * 12) % 2 ? 0.3 : 1; x.font = '30px serif'; x.fillText('🚀', px, a.H - 28); x.globalAlpha = 1;
                x.fillStyle = '#fff'; x.font = '800 16px system-ui'; x.fillText('⭐ ' + sc, 40, 20); x.textBaseline = 'alphabetic'; x.textAlign = 'left';
            } };
        } },
    math: { t: 'Quick Math', e: '➗', d: 'Pick the right answer (click, or keys <b>1-4</b>). 8 sums; a wrong answer locks you for a second.', dur: 22,
        bot: (r, k) => lerpS(25, 85, k + (r() - 0.5) * 0.2),
        init(a) {
            const qs = []; for (let i = 0; i < 8; i++) {
                const op = Math.floor(a.rng() * 3), A = 2 + Math.floor(a.rng() * (op === 2 ? 10 : 40)), B = 2 + Math.floor(a.rng() * (op === 2 ? 10 : 30));
                const ans = op === 0 ? A + B : op === 1 ? A - B : A * B, ch = new Set([ans]);
                while (ch.size < 4) ch.add(ans + (Math.floor(a.rng() * 11) - 5 || 7));
                const opts = Array.from(ch).sort(() => a.rng() - 0.5); qs.push({ q: `${A} ${'+−×'[op]} ${B}`, ans, opts });
            }
            let i = 0, sc = 0, lock = 0, t0 = 0, tNow = 0;
            const paint = () => { a.ui.innerHTML = i < 8 ? qs[i].opts.map((o, j) => `<button class="mg-btn" data-j="${j}">${j + 1}: ${o}</button>`).join('') : ''; a.ui.querySelectorAll('button').forEach(b => { b.onclick = () => pick(+b.dataset.j); }); };
            const pick = (j) => {
                if (i >= 8 || lock > 0 || qs[i].opts[j] === undefined) return;
                if (qs[i].opts[j] === qs[i].ans) { sc += 10; i++; MGS.blip(); paint(); if (i >= 8) { sc += Math.max(0, Math.floor(a.dur - tNow)); a.finish(); } }
                else { lock = 1; MGS.lose(); }
            };
            a.onKey(k => { const n = +k; if (n >= 1 && n <= 4) pick(n - 1); }); paint();
            return { score: () => sc, frame(dt, t) {
                tNow = t; lock = Math.max(0, lock - dt);
                const x = a.x; x.fillStyle = lock ? '#3b0d0d' : '#0c1a3a'; x.fillRect(0, 0, a.W, a.H);
                x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '900 48px system-ui'; x.fillText(i < 8 ? qs[i].q + ' = ?' : 'All done!', a.W / 2, a.H / 2 + 10);
                x.font = '800 15px system-ui'; x.fillText('Question ' + Math.min(i + 1, 8) + ' / 8   ·   ' + sc + ' points', a.W / 2, 34); x.textAlign = 'left';
            } };
        } },
    chests: { t: 'Lucky Chests', e: '🧰', d: 'Pick a chest (click, or keys <b>1-4</b>). Three rounds; some hold more coins than others... and one is empty.', dur: 20,
        contents: (r) => { const out = []; for (let k = 0; k < 3; k++) out.push([10, 5, 2, 0].sort(() => r() - 0.5)); return out; },
        bot(r) { const c = MINI.chests.contents(r); return c.reduce((s, row) => s + row[Math.floor(Math.random() * 4)], 0); },
        init(a) {
            const c = MINI.chests.contents(a.rng); let rd = 0, sc = 0, open = -1, wait = 0;
            const pick = (j) => { if (open >= 0 || rd >= 3) return; open = j; sc += c[rd][j]; wait = 1.3; c[rd][j] >= 5 ? MGS.win() : MGS.blip(); };
            a.onTap((px) => pick(Math.max(0, Math.min(3, Math.floor(px * 4))))); a.onKey(k => { const n = +k; if (n >= 1 && n <= 4) pick(n - 1); });
            return { score: () => sc, frame(dt) {
                if (open >= 0) { wait -= dt; if (wait <= 0) { open = -1; rd++; if (rd >= 3) a.finish(); } }
                const x = a.x; x.fillStyle = '#0c1a3a'; x.fillRect(0, 0, a.W, a.H); x.textAlign = 'center'; x.textBaseline = 'middle';
                for (let j = 0; j < 4; j++) {
                    const cx = a.W / 8 + j * a.W / 4; x.font = '54px serif'; x.fillText(open >= 0 ? (c[Math.min(rd, 2)][j] ? '💰' : '🕸️') : '🧰', cx, a.H / 2);
                    x.font = '800 16px system-ui'; x.fillStyle = '#fff'; x.fillText(open >= 0 ? (c[Math.min(rd, 2)][j] + ' 🪙') : String(j + 1), cx, a.H / 2 + 52);
                    if (open === j) { x.strokeStyle = '#facc15'; x.lineWidth = 3; x.strokeRect(cx - 44, a.H / 2 - 44, 88, 110); }
                }
                x.fillText('Round ' + Math.min(rd + 1, 3) + ' / 3   ·   ' + sc + ' coins', a.W / 2, 26); x.textAlign = 'left'; x.textBaseline = 'alphabetic';
            } };
        } }
};

// ---- the runner: an intro with a countdown, the game, then the score goes to the host ----
function runMg(mg) {
    const def = MINI[mg.id], box = mgEl('ssp-mg');
    stopMg(); box.classList.remove('hidden');
    box.innerHTML = `<div class="mg-card ssp-mgcard"><div class="mg-kicker">Minigame</div><h2>${def.e} ${def.t}</h2><p class="mg-how">${def.d}</p>
      <div class="ssp-mgwrap"><canvas id="ssp-mgc" width="480" height="300"></canvas><div id="ssp-cd"></div></div><div class="mg-row" id="ssp-mgui"></div><div id="ssp-mgst" class="mg-sub"></div></div>`;
    const cv = mgEl('ssp-mgc'), x = cv.getContext('2d'), ui = mgEl('ssp-mgui'), keys = {}, taps = [], keyFs = [];
    const R = C.mgRun = { on: true, raf: 0, ended: false };
    const api = { x, W: 480, H: 300, rng: mgRng(mg.seed), dur: def.dur, px: -1, ui, key: k => !!keys[k], onTap: f => taps.push(f), onKey: f => keyFs.push(f), finish: () => end() };
    R.kd = e => { if (!R.on) return; if ([' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) e.preventDefault(); keys[e.key] = true; if (!e.repeat && R.playing) keyFs.forEach(f => f(e.key)); };
    R.ku = e => { keys[e.key] = false; };
    addEventListener('keydown', R.kd); addEventListener('keyup', R.ku);
    cv.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); api.px = (e.clientX - r.left) / r.width; });
    cv.addEventListener('pointerdown', e => { const r = cv.getBoundingClientRect(); api.px = (e.clientX - r.left) / r.width; if (R.playing) taps.forEach(f => f(api.px, (e.clientY - r.top) / r.height)); });
    const game = def.init(api);
    let t0 = 0, last = 0, cd = 3;
    const cdEl = mgEl('ssp-cd'), st = mgEl('ssp-mgst');
    function end() {
        if (R.ended) return; R.ended = true; R.playing = false; cancelAnimationFrame(R.raf);
        const v = game.score(); ui.innerHTML = ''; cdEl.textContent = '';
        st.innerHTML = `Your score: <b>${v}</b>. Waiting for the others...`;
        MG.toHost({ k: 'mgs', v });
    }
    if (SSP.auto) { setTimeout(() => { if (!R.ended) { R.ended = true; MG.toHost({ k: 'mgs', v: def.bot(mgRng(mg.seed + 1), 0.6) }); } }, 200 * spd()); return; }
    game.frame(0, 0);
    const tick = (now) => {
        if (!R.on) return; R.raf = requestAnimationFrame(tick);
        if (!R.playing) { if (!t0) t0 = now; const left = 3 - Math.floor((now - t0) / 1000 / spd()); if (left !== cd) { cd = left; if (cd > 0) MGS.blip(); } cdEl.textContent = cd > 0 ? cd : 'GO!';
            if (cd <= 0) { R.playing = true; t0 = now; last = now; setTimeout(() => { if (R.playing) cdEl.textContent = ''; }, 500); } return; }
        const t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now;
        game.frame(dt, t);
        if (t >= def.dur) end();
    };
    R.raf = requestAnimationFrame(tick);
}
function stopMg() { const R = C.mgRun; if (!R) return; R.on = false; R.playing = false; cancelAnimationFrame(R.raf); removeEventListener('keydown', R.kd); removeEventListener('keyup', R.ku); C.mgRun = null; }
