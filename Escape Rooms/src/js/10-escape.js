// ==========================================
// ESCAPE ROOMS - engine. The rooms themselves are data (05-rooms.js).
// A room: walls of objects. Click an object to look, take, read or open its lock. Pick an item, then click an object to use it,
// or click another item to combine them. Hints come in order, from the first step you have not done yet.
// Save (synced, prefix taco): taco.escape.v1 = { v, done: { id: { t, h } }, cur: { id, F, inv, t, h, w } }
// Debug hook: window.__esc
// ==========================================
const KEY = 'taco.escape.v1';
let SV = { v: 1, done: {}, cur: null };
try { const o = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; SV = Object.assign(SV, o); SV.done = SV.done || {}; } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(SV)); } catch (e) {} };
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const fmt = t => { t = Math.floor(t); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0'); };
const COL = { red: '#ef4444', orange: '#f97316', yellow: '#facc15', green: '#22c55e', blue: '#3b82f6', purple: '#a855f7', white: '#f9fafb', black: '#111827', pink: '#f472b6' };

const G = { mode: 'hub', R: null, F: {}, inv: [], sel: null, w: 0, t: 0, h: 0, msg: '', ov: null, lk: null };
const room = id => ROOMS.find(r => r.id === id);

// ---------- conditions and actions ----------
function cond(s) {
    if (!s) return true;
    return s.split(' ').every(tok => { const neg = tok[0] === '!', k = neg ? tok.slice(1) : tok; const v = k.startsWith('has:') ? G.inv.includes(k.slice(4)) : !!G.F[k]; return neg ? !v : v; });
}
function itemName(id) { const it = G.R.items[id]; return it ? it[1] : id; }
function run(a, usedItem) {
    if (!a) return false;
    if (a.if && !cond(a.if)) { say(a.no || 'Nothing happens.'); return false; }
    if (usedItem && a.keep !== true) G.inv = G.inv.filter(i => i !== usedItem);
    if (a.take) [].concat(a.take).forEach(t => G.inv = G.inv.filter(i => i !== t));
    if (a.give) [].concat(a.give).forEach(g => { if (!G.inv.includes(g)) G.inv.push(g); });
    if (a.set) [].concat(a.set).forEach(f => G.F[f] = 1);
    if (a.unset) [].concat(a.unset).forEach(f => delete G.F[f]);
    let m = a.say || '';
    for (const [i, r] of (G.R.auto || []).entries()) if (!G.F['auto' + i] && cond(r[0])) { G.F['auto' + i] = 1; [].concat(r[1].set || []).forEach(f => G.F[f] = 1); m += (m ? ' ' : '') + (r[1].say || ''); }
    if (a.give) m += (m ? ' ' : '') + 'Got: ' + [].concat(a.give).map(g => G.R.items[g][0] + ' ' + itemName(g)).join(', ') + '.';
    if (m) say(m);
    if (a.read) paper(a.read);
    if (a.win) { win(); return true; }
    keep(); return true;
}
function view(o) {
    if (!o.alt) return o;
    for (const [c, v] of o.alt) if (cond(c)) return Object.assign({}, o, v);
    return o;
}
function visible(o) { if (o.if && !cond(o.if)) return false; if (o.give && !o.stay && !o.lock && G.F['g_' + o.id]) return false; return true; }

// ---------- playing ----------
function enter(id, fresh) {
    const R = room(id); G.R = R;
    const c = SV.cur && SV.cur.id === id && !fresh ? SV.cur : null;
    G.F = c ? c.F : {}; G.inv = c ? c.inv : (R.start || []).slice(); G.t = c ? c.t : 0; G.h = c ? c.h : 0; G.w = c ? c.w || 0 : 0; G.sel = null;
    G.mode = 'room'; G.ov = c ? null : { k: 'intro' };
    G.msg = c ? 'You are back in ' + R.n + '.' : '';
    keep(); draw();
}
function keep() { if (G.mode !== 'room') return; SV.cur = { id: G.R.id, F: G.F, inv: G.inv, t: G.t, h: G.h, w: G.w }; save(); }
function say(m) { G.msg = m; const e = $('msg'); if (e) e.innerHTML = esc(m); }
function paper(t) { G.ov = { k: 'paper', t }; draw(); }
function walls() { return G.R.walls.map((w, i) => i).filter(i => cond(G.R.walls[i].if)); }
function turn(d) { const ws = walls(), k = ws.indexOf(G.w); G.w = ws[(k + d + ws.length) % ws.length]; G.sel = null; keep(); draw(); }
function clickObj(id) {
    const o = G.R.walls[G.w].o.find(x => x.id === id); if (!o) return;
    const v = view(o);
    if (G.sel) {
        const it = G.sel; G.sel = null;
        const a = v.use && v.use[it];
        if (a) run(a, it); else say(`You can't use the ${itemName(it)} on the ${v.n.toLowerCase()}.`);
        return draw();
    }
    if (v.lock && !G.F[o.id + '_open']) { if (v.lock.if && !cond(v.lock.if)) { say(v.lock.no || v.look || v.n); return draw(); } openLock(o); return; }
    if (v.give && !G.F['g_' + o.id]) { if (v.if2 && !cond(v.if2)) { say(v.no || v.look); return draw(); } G.F['g_' + o.id] = 1; run({ give: v.give, say: v.say, set: v.set }); return draw(); }
    if (v.act) { run(v.act); return draw(); }
    if (v.read) { say(v.look || 'You read the ' + v.n.toLowerCase() + '.'); paper(v.read); return; }
    say(v.look || v.n); draw();
}
function clickItem(id) {
    if (!G.sel) { G.sel = id; say(G.R.items[id][2] + ' (Now click something to use it on, or another item to combine.)'); return draw(); }
    if (G.sel === id) { G.sel = null; const r = G.R.items[id][3]; if (r) paper(r); else say(G.R.items[id][2]); return draw(); }
    const a = G.sel, b = id; G.sel = null;
    const m = (G.R.mix || []).find(x => (x[0] === a && x[1] === b) || (x[0] === b && x[1] === a));
    if (m) { run(Object.assign({ take: [a, b] }, m[2])); } else say(`The ${itemName(a)} and the ${itemName(b)} don't go together.`);
    draw();
}
function hint() {
    const h = (G.R.h || []).find(x => !cond(x[0]));
    G.h++; keep();
    G.ov = { k: 'hint', t: h ? h[1] : 'You have everything you need. Look for the way out!' }; draw();
}
function win() {
    const R = G.R, d = SV.done[R.id];
    if (!d || G.t < d.t) SV.done[R.id] = { t: G.t, h: d ? Math.min(d.h, G.h) : G.h };
    else SV.done[R.id].h = Math.min(d.h, G.h);
    SV.cur = null; save();
    G.ov = { k: 'win' }; draw();
}

// ---------- locks ----------
function openLock(o) {
    const L = view(o).lock, n = L.a.length;
    G.lk = { o, L, v: L.k === 'digits' ? Array(n).fill(0) : L.k === 'letters' ? Array(n).fill(0) : L.k === 'bits' ? Array(n).fill(0) : [], txt: '' };
    G.ov = { k: 'lock' }; draw();
}
function lockCheck() {
    const { o, L, v } = G.lk; let got;
    if (L.k === 'digits') got = v.join('');
    else if (L.k === 'letters') got = v.map(i => String.fromCharCode(65 + i)).join('');
    else if (L.k === 'bits') got = v.join('');
    else if (L.k === 'text') got = (($('lkT') || {}).value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    else got = v.join('|');
    const want = L.k === 'sym' ? L.a.join('|') : L.k === 'text' ? L.a.toUpperCase().replace(/[^A-Z0-9]/g, '') : L.a;
    if (got === want) { G.F[o.id + '_open'] = 1; G.ov = null; G.lk = null; run(L.then || { say: 'Click! It opens.' }); draw(); }
    else { const b = $('lkBox'); if (b) { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); } if (L.k === 'sym') { G.lk.v = []; drawLock(); } }
}
function drawLock() {
    const { o, L, v } = G.lk, n = L.a.length; let body = '';
    if (L.k === 'digits' || L.k === 'letters') {
        body = '<div class="wheels">' + v.map((x, i) => `<div class="wh"><button data-w="${i}" data-d="1">▲</button><div>${L.k === 'digits' ? x : String.fromCharCode(65 + x)}</div><button data-w="${i}" data-d="-1">▼</button></div>`).join('') + '</div><div class="row"><button class="btn" data-l="check">Try it</button><button class="btn alt" data-l="close">Step back</button></div>';
    } else if (L.k === 'bits') {
        body = '<div class="wheels">' + v.map((x, i) => `<div class="wh"><button data-b="${i}" style="height:70px;width:56px;background:${x ? '#16a34a' : '#4b5563'}">${x ? 'ON' : 'OFF'}</button><small>${i + 1}</small></div>`).join('') + '</div><div class="row"><button class="btn" data-l="check">Pull the lever</button><button class="btn alt" data-l="close">Step back</button></div>';
    } else if (L.k === 'text') {
        body = `<div class="row"><input id="lkT" maxlength="24" autocomplete="off" placeholder="?"></div><div class="row"><button class="btn" data-l="check">Try it</button><button class="btn alt" data-l="close">Step back</button></div>`;
    } else {
        const opts = L.opts, isCol = !!L.col;
        body = `<div class="entered">${v.map(s => isCol ? `<i style="background:${COL[s]}"></i>` : `<span>${esc(s)}</span>`).join(' ') || '<small style="color:#6b7280">enter ' + n + '</small>'}</div>
        <div class="syms">${opts.map(s => isCol ? `<button data-s="${s}" style="background:${COL[s]}" title="${s}"></button>` : `<button data-s="${esc(s)}" class="${s.length > 2 && !/\p{Extended_Pictographic}/u.test(s) ? 'txt' : ''}">${esc(s)}</button>`).join('')}</div>
        <div class="row"><button class="btn alt" data-l="clear">Clear</button><button class="btn alt" data-l="close">Step back</button></div>`;
    }
    $('ovIn').innerHTML = `<div class="box" id="lkBox"><h2>${esc(view(o).n)}</h2><p>${esc(L.p || '')}</p>${body}</div>`;
    const t = $('lkT'); if (t) { t.focus(); t.onkeydown = e => { if (e.key === 'Enter') lockCheck(); }; }
}

// ---------- drawing ----------
const UI = $('ui');
function draw() {
    if (G.mode === 'hub') return drawHub();
    const R = G.R, W = R.walls[G.w], ws = walls();
    let h = `<div id="top"><button class="btn alt" data-a="hub">◀ Rooms</button><div class="nm">${R.e} ${esc(R.n)}</div><div class="tm" id="tm">${fmt(G.t)}</div><button class="btn" data-a="hint">💡 Hint${G.h ? ' (' + G.h + ')' : ''}</button><button class="btn alt" data-a="story">📜</button></div>
    <div id="scene" class="${G.sel ? 'using' : ''}"><div id="wall" style="background:linear-gradient(${W.c || R.c[0]}, ${R.c[1]})"><div class="floor"></div><div class="wn">${esc(W.n)} · ${ws.indexOf(G.w) + 1}/${ws.length}</div>`;
    for (const o of W.o) { if (!visible(o)) continue; const v = view(o); h += `<button class="ob" data-o="${o.id}" style="left:${o.x}%;top:${o.y}%;font-size:${o.s || 56}px">${v.e}<span>${esc(v.n)}</span></button>`; }
    h += `</div>${ws.length > 1 ? '<button class="nav l" data-a="l">◀</button><button class="nav r" data-a="r">▶</button>' : ''}</div>
    <div id="bar"><div id="msg">${esc(G.msg || 'Click things to look at them. Pick up items, then use them on things.')}</div><div id="inv">${G.inv.map(i => `<button class="it ${G.sel === i ? 'sel' : ''}" data-i="${i}" title="${esc(itemName(i))}">${R.items[i][0]}</button>`).join('')}</div></div>`;
    if (G.ov) {
        h += `<div class="ov" data-a="${G.ov.k === 'lock' || G.ov.k === 'win' || G.ov.k === 'intro' ? '' : 'close'}"><div id="ovIn">`;
        if (G.ov.k === 'paper') h += `<div class="paper">${esc(G.ov.t)}</div>`;
        else if (G.ov.k === 'hint') h += `<div class="box"><h2>💡 Hint</h2><p>${esc(G.ov.t)}</p><div class="row"><button class="btn" data-a="close">Got it</button></div></div>`;
        else if (G.ov.k === 'intro' || G.ov.k === 'story') h += `<div class="box"><h2>${R.e} ${esc(R.n)}</h2><p>${esc(R.story)}</p><div class="row"><button class="btn" data-a="close">${G.ov.k === 'intro' ? 'Begin' : 'Back'}</button></div></div>`;
        else if (G.ov.k === 'win') { const d = SV.done[R.id]; h += `<div class="box"><h2>Escaped! ${'⭐'.repeat(stars(G.h))}</h2><p>${esc(R.end)}</p><p>Time <b>${fmt(G.t)}</b> · Hints <b>${G.h}</b> · Best <b>${fmt(d.t)}</b></p><div class="row">${nextRoom() ? '<button class="btn" data-a="next">Next room</button>' : ''}<button class="btn alt" data-a="hub">All rooms</button></div></div>`; }
        h += '</div></div>';
    }
    UI.innerHTML = h;
    if (G.ov && G.ov.k === 'lock') drawLock();
}
const stars = h => h === 0 ? 3 : h <= 3 ? 2 : 1;
const unlocked = i => i < 3 || !!SV.done[ROOMS[i - 1].id] || !!SV.done[ROOMS[i].id];
function nextRoom() { const i = ROOMS.indexOf(G.R); return ROOMS[i + 1] && unlocked(i + 1) ? ROOMS[i + 1] : null; }
function drawHub() {
    const n = Object.keys(SV.done).length;
    UI.innerHTML = `<div class="hub"><h1>ESCAPE ROOMS</h1><div class="sub">20 rooms, 20 stories. ${n} escaped. Medium difficulty. Your progress is saved if you leave; hints cost a star.</div><div class="grid">` +
        ROOMS.map((r, i) => { const d = SV.done[r.id], u = unlocked(i), cur = SV.cur && SV.cur.id === r.id;
            return `<button class="rc ${d ? 'done' : ''} ${u ? '' : 'lock'} ${cur ? 'cur' : ''}" ${u ? `data-r="${r.id}"` : 'disabled'}><div class="ic">${u ? r.e : '🔒'}</div><b>${i + 1}. ${u ? esc(r.n) : 'Locked'}</b><small>${u ? esc(r.tag) : 'Escape the room before it to open this one.'}</small><div class="st">${d ? '⭐'.repeat(stars(d.h)) + ' best ' + fmt(d.t) : cur ? '▶ In progress ' + fmt(SV.cur.t) : ''}</div></button>`; }).join('') + '</div></div>';
}
UI.addEventListener('click', e => {
    const t = e.target;
    const r = t.closest('[data-r]'); if (r && G.mode === 'hub') return enter(r.dataset.r);
    if (G.ov && G.ov.k === 'lock') {
        const w = t.closest('[data-w]'), b = t.closest('[data-b]'), s = t.closest('[data-s]'), l = t.closest('[data-l]'), L = G.lk.L;
        if (w) { const i = +w.dataset.w, m = L.k === 'digits' ? 10 : 26; G.lk.v[i] = (G.lk.v[i] + +w.dataset.d + m) % m; drawLock(); }
        else if (b) { const i = +b.dataset.b; G.lk.v[i] = G.lk.v[i] ? 0 : 1; drawLock(); }
        else if (s) { G.lk.v.push(s.dataset.s); drawLock(); if (G.lk.v.length >= L.a.length) setTimeout(lockCheck, 250); }
        else if (l) { const k = l.dataset.l; if (k === 'check') lockCheck(); else if (k === 'clear') { G.lk.v = []; drawLock(); } else { G.ov = null; G.lk = null; draw(); } }
        return;
    }
    const a = t.closest('[data-a]'), o = t.closest('[data-o]'), it = t.closest('[data-i]');
    if (a && a.dataset.a) {
        const k = a.dataset.a;
        if (k === 'close') { G.ov = null; draw(); }
        else if (k === 'hub') { keep(); G.mode = 'hub'; G.ov = null; draw(); }
        else if (k === 'l') turn(-1); else if (k === 'r') turn(1);
        else if (k === 'hint') hint();
        else if (k === 'story') { G.ov = { k: 'story' }; draw(); }
        else if (k === 'next') enter(nextRoom().id, true);
        return;
    }
    if (G.ov) return;
    if (o) clickObj(o.dataset.o); else if (it) clickItem(it.dataset.i);
    else if (G.sel && t.closest('#wall')) { G.sel = null; draw(); }
});
addEventListener('keydown', e => {
    if (G.mode !== 'room') return;
    if (G.ov && G.ov.k === 'lock') { if (e.key === 'Escape') { G.ov = null; draw(); } return; }
    if (G.ov) { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { if (G.ov.k !== 'win') { G.ov = null; draw(); } } return; }
    if (e.key === 'ArrowLeft') turn(-1); else if (e.key === 'ArrowRight') turn(1); else if (e.key === 'Escape' && G.sel) { G.sel = null; draw(); }
});
setInterval(() => { if (G.mode === 'room' && (!G.ov || G.ov.k !== 'win') && !document.hidden) { G.t++; const e = $('tm'); if (e) e.textContent = fmt(G.t); if (G.t % 5 === 0) keep(); } }, 1000);
draw();
window.__esc = { G, SV, ROOMS, enter, clickObj, clickItem, lockCheck, cond, hint, draw };
