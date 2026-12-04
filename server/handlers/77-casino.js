'use strict';
// The casino (spec: Casino/API.md). Chips live in the wallet (w.chips); our own bookkeeping is w.cas =
// { plays, wag, won, big, day (last free spin), turn (the open Blackjack/Poker/Mines/Hi-Lo hand) }.
// Every play is one question to the server; each player's ops run one at a time (lock) so two frames cannot spend a chip twice.
// Live tables (live roulette, rocket, horses, the pot, duels) run on the server clock: round r = floor(now / cyc).
// Their bets are kept in memory only (a restart forgets the open round).
const crypto = require('crypto');

const fl = Math.floor;
const POOL = Buffer.alloc(6 * 4096); let pos = POOL.length;
const R = () => { if (pos >= POOL.length) { crypto.randomFillSync(POOL); pos = 0; } const x = POOL.readUIntBE(pos, 6); pos += 6; return x / 281474976710656; };   // uniform [0,1), secure
const pick = (a) => a[crypto.randomInt(a.length)];
const SALT = crypto.randomBytes(16).toString('hex');
// n numbers in [0,1) that depend only on the tag (a live round's outcome; the salt is secret)
function hashN(tag, n = 1) {
  const h = crypto.createHash('sha256').update(SALT + '|' + tag).digest(), out = [];
  for (let i = 0; i < n; i++) out.push(h.readUInt32BE(i * 4) / 4294967296);
  return out;
}

// ----- pay tables and the games (pure functions) -----
// ----- pay tables (the same construction as the server) -----
const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
function rouletteWin(bets, n) {
  let win = 0;
  for (const { k, a } of bets) {
    let m = 0;
    if (/^n\d+$/.test(k)) m = +k.slice(1) === n ? 36 : 0; else if (n === 0) m = 0;
    else if (k === 'red') m = RED.has(n) ? 2 : 0; else if (k === 'black') m = RED.has(n) ? 0 : 2;
    else if (k === 'odd') m = n % 2 ? 2 : 0; else if (k === 'even') m = n % 2 ? 0 : 2;
    else if (k === 'low') m = n <= 18 ? 2 : 0; else if (k === 'high') m = n >= 19 ? 2 : 0;
    else if (/^d[123]$/.test(k)) m = Math.ceil(n / 12) === +k[1] ? 3 : 0;
    else if (/^c[123]$/.test(k)) m = ((n - 1) % 3) + 1 === +k[1] ? 3 : 0;
    win += a * m;
  }
  return win;
}
const rouletteBets = a => { const b = Array.isArray(a.bets) ? a.bets : []; if (!b.length || b.some(x => !x || !Number.isInteger(x.a) || x.a < 1 || !/^(n([0-9]|[12][0-9]|3[0-6])|red|black|odd|even|low|high|d[123]|c[123])$/.test(x.k))) return null; return b.map(x => ({ k: x.k, a: x.a })); };
const STRIPS = ['CLCBLSCLBCLD7CLBSCLWCLBS', 'LCBLCSLCDLCB7LCSBLCWLCBD', 'CBLCSLDCLBCL7SLCBLCWBLCS'].map(s => s.split(''));
const LINES = [[0, 0, 0], [1, 1, 1], [2, 2, 2], [0, 1, 2], [2, 1, 0]];
function slotLine(a, b, c, pay) { const s = [a, b, c].filter(x => x !== 'W'); if (!s.length) return pay.W; if (s.every(x => x === s[0])) return pay[s[0]]; if (a === 'C' && (b === 'C' || b === 'W')) return pay.C2; return 0; }
const SLOT_PAY = (() => {
  const base = { C2: 1.5, C: 6, L: 10, B: 18, S: 35, D: 90, 7: 250, W: 500 }; let sum = 0, n = 0; const [A, B, C] = STRIPS;
  for (const x of A) for (const y of B) for (const z of C) { sum += slotLine(x, y, z, base); n++; }
  const sc = 0.95 / (sum / n), pay = {}; for (const s in base) pay[s] = Math.round(base[s] * sc * 100) / 100; return pay;
})();
const PLINKO = {};
for (const rows of [8, 12, 16]) for (const [risk, lo, hi, pw] of [['low', 0.5, 2.2 + rows * 0.45, 2], ['med', 0.3, rows * rows * 0.22, 3], ['high', 0.2, rows * rows * rows * 0.26, 5]]) {
  const p = []; let c = 1; for (let k = 0; k <= rows; k++) { p.push(c / 2 ** rows); c = c * (rows - k) / (k + 1); }
  const raw = p.map((_, k) => lo + (hi - lo) * Math.pow(Math.abs(k - rows / 2) / (rows / 2), pw)), ev = raw.reduce((t, m, k) => t + m * p[k], 0), sc = 0.98 / ev;
  PLINKO[rows + risk] = raw.map(m => { const x = m * sc; return x >= 10 ? Math.round(x) : Math.round(x * 100) / 100; });
}
const WHEEL = [].concat(Array(30).fill(0), Array(15).fill(1.2), Array(6).fill(1.5), Array(5).fill(2), Array(2).fill(3), [5, 10]);
const KENO = {};
{ const C = (n, k) => { if (k < 0 || k > n) return 0; let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; };
  for (let n = 1; n <= 10; n++) {
    const p = []; for (let h = 0; h <= n; h++) p.push(C(10, h) * C(30, n - h) / C(40, n));
    const from = Math.max(1, Math.ceil(n * 0.4)), raw = p.map((_, h) => { if (h < from) return 0; let t = 0; for (let j = h; j <= n; j++) t += p[j]; return Math.pow(1 / t, 0.8); });
    const ev = raw.reduce((t, m, h) => t + m * p[h], 0), sc = 0.94 / ev; KENO[n] = raw.map(m => { const x = m * sc; return x >= 10 ? Math.round(x) : Math.round(x * 100) / 100; });
  } }
const SCRATCH = { cost: [10, 50, 200], prizes: [[1000, 0.00004], [250, 0.0006], [50, 0.003], [10, 0.012], [5, 0.03], [2, 0.07], [1, 0.18]], sym: ['🍒', '🍋', '🔔', '⭐', '💎', '7️⃣', '👑', '🍀'] };
const VP = [['Royal Flush', 250], ['Straight Flush', 50], ['Four of a Kind', 25], ['Full House', 9], ['Flush', 6], ['Straight', 4], ['Three of a Kind', 3], ['Two Pair', 2], ['Jacks or Better', 1]];
const EDGE = { coin: 1, dice: 1, roulette: 2.7, slots: 3, plinko: 2, wheel: 3.3, keno: 3, baccarat: 1.2, craps: 1.4, sicbo: 2.8, scratch: 3, crashx: 2, bj: 0.8, vp: 1, mines: 2, hilo: 2, lr: 2.7, crash: 2, race: 1.8, pot: 3, duel: 2 };
const NAMES = { coin: 'Coin Flip', dice: 'Dice', roulette: 'Roulette', slots: 'Slots', plinko: 'Plinko', wheel: 'Lucky Wheel', keno: 'Keno', baccarat: 'Baccarat', craps: 'Craps', sicbo: 'Sic Bo', scratch: 'Scratch Cards', crashx: 'Rocket', bj: 'Blackjack', vp: 'Video Poker', mines: 'Mines', hilo: 'Hi-Lo', lr: 'Live Roulette', crash: 'Live Rocket', race: 'Horse Racing', pot: 'The Pot', duel: 'Duels' };
const card = () => ({ r: 1 + fl(R() * 13), s: fl(R() * 4) });
const bacVal = c => (c.r >= 10 ? 0 : c.r);

// ----- one-shot games -----
const ONE = {
  coin(bet, a) { if (a.pick !== 'h' && a.pick !== 't') return { err: 'Pick heads or tails.' }; const side = R() < 0.5 ? 'h' : 't'; return { side, win: side === a.pick ? fl(bet * 1.96) : 0 }; },
  dice(bet, a) { const t = Number(a.target), over = !!a.over; if (!(t >= 2 && t <= 98) || fl(t) !== t) return { err: 'Pick a number from 2 to 98.' }; const roll = fl(R() * 10000) / 100, ch = over ? 100 - t : t, hit = over ? roll >= t : roll < t; return { roll, mult: Math.round(9900 / ch) / 100, win: hit ? fl(bet * 99 / ch) : 0 }; },
  roulette(bet, a) { const b = rouletteBets(a); if (!b) return { err: 'Place a bet on the table first.' }; const n = fl(R() * 37); return { n, win: rouletteWin(b, n) }; },
  slots(bet) { const stops = STRIPS.map(s => fl(R() * s.length)), grid = [0, 1, 2].map(row => STRIPS.map((s, i) => s[(stops[i] + row) % s.length])); let mult = 0; const lines = []; LINES.forEach((ln, i) => { const m = slotLine(grid[ln[0]][0], grid[ln[1]][1], grid[ln[2]][2], SLOT_PAY); if (m) { mult += m; lines.push({ line: i, m }); } }); return { grid, lines, win: fl(bet / 5 * mult) }; },
  plinko(bet, a) { const rows = [8, 12, 16].includes(a.rows) ? a.rows : 12, risk = ['low', 'med', 'high'].includes(a.risk) ? a.risk : 'med', path = []; let k = 0; for (let i = 0; i < rows; i++) { const r = R() < 0.5 ? 0 : 1; path.push(r); k += r; } const m = PLINKO[rows + risk][k]; return { rows, risk, path, slot: k, mult: m, win: fl(bet * m) }; },
  wheel(bet) { const i = fl(R() * 60); return { slice: i, mult: WHEEL[i], win: fl(bet * WHEEL[i]) }; },
  keno(bet, a) { const p = [...new Set(a.picks || [])].filter(x => Number.isInteger(x) && x >= 1 && x <= 40); if (p.length < 1 || p.length > 10 || p.length !== (a.picks || []).length) return { err: 'Pick 1 to 10 different numbers from 1 to 40.' }; const pool = Array.from({ length: 40 }, (_, i) => i + 1), drawn = []; for (let i = 0; i < 10; i++) drawn.push(pool.splice(fl(R() * pool.length), 1)[0]); const hits = p.filter(x => drawn.includes(x)).length, m = KENO[p.length][hits]; return { drawn, hits, mult: m, win: fl(bet * m) }; },
  baccarat(bet, a) {
    const b = a.bets || {}, st = { p: fl(b.p || 0), b: fl(b.b || 0), t: fl(b.t || 0) }; if (st.p + st.b + st.t !== bet) return { err: 'Put your chips on Player, Banker or Tie.' };
    const P = [card(), card()], B = [card(), card()], tot = h => h.reduce((s, c) => s + bacVal(c), 0) % 10;
    if (tot(P) < 8 && tot(B) < 8) { let p3 = null; if (tot(P) <= 5) { p3 = card(); P.push(p3); } const bt = tot(B.slice(0, 2)), v = p3 ? bacVal(p3) : null; const draw = p3 == null ? bt <= 5 : bt <= 2 || (bt === 3 && v !== 8) || (bt === 4 && v >= 2 && v <= 7) || (bt === 5 && v >= 4 && v <= 7) || (bt === 6 && (v === 6 || v === 7)); if (draw) B.push(card()); }
    const pt = tot(P), bt = tot(B), res = pt > bt ? 'p' : bt > pt ? 'b' : 't'; return { P, B, pt, bt, res, win: res === 't' ? st.t * 9 + st.p + st.b : res === 'p' ? st.p * 2 : fl(st.b * 1.95) };
  },
  craps(bet, a) {
    if (a.side !== 'pass' && a.side !== 'dont') return { err: 'Bet Pass or Don\'t Pass.' };
    const roll = () => [1 + fl(R() * 6), 1 + fl(R() * 6)], rolls = [roll()], sum = d => d[0] + d[1], first = sum(rolls[0]); let pass;
    if (first === 7 || first === 11) pass = true; else if (first === 2 || first === 3 || first === 12) pass = false;
    else for (let i = 0; i < 200; i++) { const d = roll(); rolls.push(d); if (sum(d) === first) { pass = true; break; } if (sum(d) === 7) { pass = false; break; } }
    const push = a.side === 'dont' && rolls.length === 1 && first === 12; return { rolls, point: rolls.length > 1 ? first : 0, pass, win: push ? bet : (a.side === 'pass') === !!pass ? bet * 2 : 0 };
  },
  sicbo(bet, a) {
    const bets = a.bets || []; if (!bets.length || bets.some(b => !/^(big|small|odd|even|triple|t([4-9]|1[0-7])|s[1-6])$/.test(b.k))) return { err: 'That is not a Sic Bo bet.' };
    const d = [1, 2, 3].map(() => 1 + fl(R() * 6)), t = d[0] + d[1] + d[2], trip = d[0] === d[1] && d[1] === d[2];
    const TOT = { 4: 61, 17: 61, 5: 31, 16: 31, 6: 18, 15: 18, 7: 13, 14: 13, 8: 9, 13: 9, 9: 7, 12: 7, 10: 7, 11: 7 }; let win = 0;
    for (const { k, a: amt } of bets) { let m = 0; if (k === 'big') m = !trip && t >= 11 ? 2 : 0; else if (k === 'small') m = !trip && t <= 10 ? 2 : 0; else if (k === 'odd') m = !trip && t % 2 ? 2 : 0; else if (k === 'even') m = !trip && t % 2 === 0 ? 2 : 0; else if (k === 'triple') m = trip ? 31 : 0; else if (k[0] === 't') m = t === +k.slice(1) ? TOT[t] : 0; else { const c = d.filter(x => x === +k[1]).length; m = c ? c + 1 : 0; } win += amt * m; }
    return { d, total: t, win };
  },
  scratch(bet) {
    let x = R(), prize = 0; for (const [m, p] of SCRATCH.prizes) { if (x < p) { prize = m; break; } x -= p; }
    const S2 = SCRATCH.sym, cells = [], winSym = prize ? S2[SCRATCH.prizes.findIndex(q => q[0] === prize) % S2.length] : null;
    if (winSym) for (let i = 0; i < 3; i++) cells.push(winSym);
    while (cells.length < 9) { const s = S2[fl(R() * S2.length)]; if (s !== winSym && cells.filter(c => c === s).length < 2) cells.push(s); }
    for (let i = 8; i > 0; i--) { const j = fl(R() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
    return { cells, mult: prize, win: bet * prize };
  },
  crashx(bet, a) { const t = Math.round(Number(a.target) * 100) / 100; if (!(t >= 1.01 && t <= 1000)) return { err: 'Pick a cash-out from 1.01x to 1000x.' }; const c = Math.max(1, fl(98 / (1 - R())) / 100); return { crash: c, target: t, win: c >= t ? fl(bet * t) : 0 }; }
};

// ----- games with turns -----
const bjVal = hd => { let t = 0, ac = 0; for (const c of hd) { t += c.r === 1 ? 11 : Math.min(10, c.r); if (c.r === 1) ac++; } while (t > 21 && ac) { t -= 10; ac--; } return t; };
const bjIsBJ = hd => hd.length === 2 && bjVal(hd) === 21;
const bjSoft = hd => { let t = 0, ac = 0; for (const c of hd) { t += c.r === 1 ? 11 : Math.min(10, c.r); if (c.r === 1) ac++; } while (t > 21 && ac) { t -= 10; ac--; } return ac > 0; };
const bjCan = st => { const hd = st.hands[st.active], c = ['hit', 'stand'], hv = bjVal(hd.cards); if (hd.cards.length === 2) { if (!bjSoft(hd.cards) && hv >= 9 && hv <= 11) c.push('double'); if (st.hands.length === 1 && Math.min(10, hd.cards[0].r) === Math.min(10, hd.cards[1].r)) c.push('split'); } return c; };
const bjView = (st, over) => ({ hands: st.hands.map(x => ({ cards: x.cards, bet: x.bet, v: bjVal(x.cards), done: x.done })), active: st.active, dealer: over ? st.dealer : [st.dealer[0]], dv: over ? bjVal(st.dealer) : null, over: !!over, can: over ? [] : bjCan(st), tip: over ? undefined : bjTip(st) });
function bjFinish(st) {
  if (st.hands.some(x => bjVal(x.cards) <= 21 && !x.bj)) while (bjVal(st.dealer) < 17 || (bjVal(st.dealer) === 17 && bjSoft(st.dealer))) st.dealer.push(card());
  const dv = bjVal(st.dealer), dbj = bjIsBJ(st.dealer); let win = 0;
  for (const x of st.hands) { const v = bjVal(x.cards); if (x.bj) win += dbj ? x.bet : x.bet * 2; else if (v > 21 || dbj) win += 0; else if (dv > 21 || v > dv) win += x.bet * 2; else if (v === dv) win += v === 21 ? x.bet * 2 : v === 20 ? fl(x.bet * 1.5) : x.bet; }
  return win;
}
function vpRank(hd) {
  const r = hd.map(c => c.r).sort((a, b) => a - b), flush = hd.every(c => c.s === hd[0].s), cnt = {}; r.forEach(x => cnt[x] = (cnt[x] || 0) + 1);
  const n = Object.values(cnt).sort((a, b) => b - a), uniq = Object.keys(cnt).length, straight = uniq === 5 && (r[4] - r[0] === 4 || (r[0] === 1 && r[1] === 10 && r[4] === 13));
  if (straight && flush) return r[0] === 1 && r[1] === 10 ? VP[0] : VP[1];
  if (n[0] === 4) return VP[2]; if (n[0] === 3 && n[1] === 2) return VP[3]; if (flush) return VP[4]; if (straight) return VP[5]; if (n[0] === 3) return VP[6]; if (n[0] === 2 && n[1] === 2) return VP[7];
  if (n[0] === 2) { const pr = +Object.keys(cnt).find(k => cnt[k] === 2); if (pr === 1 || pr >= 11) return VP[8]; }
  return ['Nothing', 0];
}
const C25 = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; };
const minesMult = (m, k) => (k ? Math.round(0.98 * C25(25, k) / C25(25 - m, k) * 100) / 100 : 1);
const hlOdds = c => ({ hi: (13 - c) / 12, lo: (c - 1) / 12 }), hlPay = st => Math.round(0.98 * st.fair * 100) / 100;
const hlView = (st, x) => Object.assign({ card: st.card, suit: st.suit, n: st.n, mult: st.n ? hlPay(st) : 1, hiX: st.card < 13 ? Math.round(97 * st.fair / hlOdds(st.card).hi) / 100 : 0, loX: st.card > 1 ? Math.round(97 * st.fair / hlOdds(st.card).lo) / 100 : 0 }, x || {});
const TURN = {
  bj(st, act, a) {
    if (act === 'deal') { const P = [card(), card()], D = [card(), card()]; st = { g: 'bj', bet: a.bet, hands: [{ cards: P, bet: a.bet, done: false, bj: bjIsBJ(P) }], dealer: D, active: 0 }; if (st.hands[0].bj || bjIsBJ(D)) return { st: null, win: bjFinish(st), view: bjView(st, true) }; return { st, view: bjView(st) }; }
    if (!st) return { err: 'Deal a hand first.' };
    const hd = st.hands[st.active]; if (!bjCan(st).includes(act)) return { err: 'You cannot do that now.' };
    let take = 0;
    if (act === 'hit') { hd.cards.push(card()); if (bjVal(hd.cards) >= 21) hd.done = true; }
    else if (act === 'stand') hd.done = true;
    else if (act === 'double') { take = hd.bet; hd.bet *= 2; hd.cards.push(card()); hd.done = true; }
    else if (act === 'split') { take = hd.bet; const [c1, c2] = hd.cards; st.hands = [{ cards: [c1, card()], bet: hd.bet, done: false }, { cards: [c2, card()], bet: hd.bet, done: false }]; st.hands.forEach(x => { if (bjVal(x.cards) === 21) x.done = true; }); }
    while (st.active < st.hands.length && st.hands[st.active].done) st.active++;
    if (st.active >= st.hands.length) { st.active = st.hands.length - 1; return { st: null, win: bjFinish(st), take, view: bjView(st, true) }; }
    return { st, take, view: bjView(st) };
  },
  vp(st, act, a) {
    if (act === 'deal') { const deck = []; for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) deck.push({ r, s }); for (let i = 51; i > 0; i--) { const j = fl(R() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; } st = { g: 'vp', bet: a.bet, deck, hand: deck.splice(0, 5) }; return { st, view: { hand: st.hand, rank: vpRank(st.hand)[0] } }; }
    if (!st || act !== 'draw') return { err: 'Deal first.' };
    const hold = new Set((a.hold || []).filter(i => Number.isInteger(i) && i >= 0 && i < 5)); st.hand = st.hand.map((c, i) => hold.has(i) ? c : st.deck.shift());
    const [name, m] = vpRank(st.hand); return { st: null, win: st.bet * m, view: { hand: st.hand, rank: name, mult: m, over: true } };
  },
  mines(st, act, a) {
    if (act === 'start') { const m = Number(a.mines); if (!Number.isInteger(m) || m < 1 || m > 24) return { err: 'Pick 1 to 24 mines.' }; const cells = Array.from({ length: 25 }, (_, i) => i), bombs = []; for (let i = 0; i < m; i++) bombs.push(cells.splice(fl(R() * cells.length), 1)[0]); st = { g: 'mines', bet: a.bet, m, bombs, picked: [] }; return { st, view: { mines: m, picked: [], mult: 1, next: minesMult(m, 1) } }; }
    if (!st) return { err: 'Start a round first.' };
    if (act === 'cash') { if (!st.picked.length) return { err: 'Open at least one tile first.' }; const mult = minesMult(st.m, st.picked.length); return { st: null, win: fl(st.bet * mult), view: { mines: st.m, picked: st.picked, bombs: st.bombs, mult, over: true, cashed: true } }; }
    const i = Number(a.i); if (!Number.isInteger(i) || i < 0 || i > 24 || st.picked.includes(i)) return { err: 'Pick a closed tile.' };
    if (st.bombs.includes(i)) return { st: null, win: 0, view: { mines: st.m, picked: st.picked, bombs: st.bombs, hit: i, mult: 0, over: true } };
    st.picked.push(i); const k = st.picked.length, mult = minesMult(st.m, k);
    if (k === 25 - st.m) return { st: null, win: fl(st.bet * mult), view: { mines: st.m, picked: st.picked, bombs: st.bombs, mult, over: true, cashed: true } };
    return { st, view: { mines: st.m, picked: st.picked, mult, next: minesMult(st.m, k + 1) } };
  },
  hilo(st, act, a) {
    if (act === 'start') { st = { g: 'hilo', bet: a.bet, card: 1 + fl(R() * 13), suit: fl(R() * 4), fair: 1, n: 0 }; return { st, view: hlView(st) }; }
    if (!st) return { err: 'Start a round first.' };
    if (act === 'cash') { if (!st.n) return { err: 'Guess at least once first.' }; return { st: null, win: fl(st.bet * hlPay(st)), view: hlView(st, { over: true, cashed: true }) }; }
    if (a.g !== 'hi' && a.g !== 'lo') return { err: 'Guess higher or lower.' };
    const p = hlOdds(st.card)[a.g]; if (!p) return { err: a.g === 'hi' ? 'Nothing is higher than a King.' : 'Nothing is lower than an Ace.' };
    const next = 1 + fl(R() * 13), was = st.card; st.card = next; st.suit = fl(R() * 4);
    if (next === was) return { st, view: hlView(st, { was, same: true }) };
    if ((a.g === 'hi') !== (next > was)) return { st: null, win: 0, view: hlView(st, { was, over: true, mult: 0 }) };
    st.fair /= p; st.n++;
    if (st.n >= 20 || hlPay(st) >= 5000) return { st: null, win: fl(st.bet * hlPay(st)), view: hlView(st, { was, over: true, cashed: true }) };
    return { st, view: hlView(st, { was }) };
  }
};


// ----- basic strategy: the Tip button on a Blackjack hand, and the simulator's player -----
function bjTip(st) {
  const hd = st.hands[st.active], can = bjCan(st), hv = bjVal(hd.cards), soft = bjSoft(hd.cards);
  const u = st.dealer[0].r === 1 ? 11 : Math.min(10, st.dealer[0].r);
  const dbl = (ok) => (ok && can.includes('double') ? 'double' : 'hit');
  if (can.includes('split')) {
    const p = Math.min(10, hd.cards[0].r === 1 ? 11 : hd.cards[0].r);
    if (p === 11 || p === 8 || (p === 9 && ![7, 10, 11].includes(u)) || (p === 7 && u <= 7) || (p === 6 && u <= 6) || ((p === 2 || p === 3) && u <= 7) || (p === 4 && (u === 5 || u === 6))) return 'split';
  }
  if (soft) return hv <= 17 ? 'hit' : hv === 18 ? (u >= 9 ? 'hit' : 'stand') : 'stand';
  if (hv <= 8) return 'hit';
  if (hv === 9) return dbl(u >= 3 && u <= 6);
  if (hv === 10) return dbl(u <= 9);
  if (hv === 11) return dbl(u <= 10);
  if (hv === 12) return u >= 4 && u <= 6 ? 'stand' : 'hit';
  if (hv <= 16) return u <= 6 ? 'stand' : 'hit';
  return 'stand';
}
function vpHold(hand) {
  const [, m] = vpRank(hand), cnt = {}; hand.forEach((c) => { cnt[c.r] = (cnt[c.r] || 0) + 1; });
  if (m >= 4) return [0, 1, 2, 3, 4];
  const idx = (f) => hand.map((c, i) => (f(c) ? i : -1)).filter((i) => i >= 0);
  const paired = idx((c) => cnt[c.r] >= 2); if (paired.length) return paired;
  for (let s = 0; s < 4; s++) { const f = idx((c) => c.s === s); if (f.length === 4) return f; }
  return idx((c) => c.r === 1 || c.r >= 11);
}

// ----- live tables: clocks and outcomes -----
const LR = { cyc: 30000, bet: 22000, pay: 27000 }, CR = { cyc: 30000, bet: 7000, k: 0.00025, cap: 190 };
const RACE = { cyc: 45000, bet: 30000, pay: 42000, odds: [2.55, 4.1, 6.1, 9.2, 14.3, 25.5], names: ['Thunderhoof', 'Biscuit', 'Midnight Run', 'Sir Trots', 'Lucky Clover', 'Longshot Larry'] };
const POT = { cyc: 120000, bet: 115000 };
const roundOf = (cfg, t) => fl(t / cfg.cyc);
const lrNumber = (r) => fl(hashN('lr|' + r)[0] * 37);
const crashFrom = (u) => Math.min(CR.cap, Math.max(1, fl(98 / (1 - u)) / 100));
const crashPoint = (r) => crashFrom(hashN('crash|' + r)[0]);
const crashAt = (r, t) => Math.round(Math.exp(CR.k * (t - (r * CR.cyc + CR.bet))) * 100) / 100;
function raceFrom(hh) {
  const left = RACE.odds.map((o, i) => ({ i, w: 1 / o })), order = [];
  for (let k = 0; k < 6; k++) {
    const tot = left.reduce((t, x) => t + x.w, 0); let x = hh[k] * tot, j = 0;
    while (j < left.length - 1 && x >= left[j].w) { x -= left[j].w; j++; }
    order.push(left.splice(j, 1)[0].i);
  }
  return order;
}
const raceOrder = (r) => raceFrom(hashN('race|' + r, 6));

// ----- bets: what a request stakes (null/throws when it is not a real bet) -----
const betOk = (b) => Number.isInteger(b) && b >= 5 && b <= 5000;
const wholes = (v, min) => Number.isInteger(v) && v >= min;
function stakeOf(op, a) {
  if (op === 'roulette') return (rouletteBets(a) || []).reduce((s, b) => s + b.a, 0);
  if (op === 'scratch') return Number.isInteger(a.tier) ? SCRATCH.cost[a.tier] : 0;
  if (op === 'baccarat') { const b = a.bets || {}; return [b.p, b.b, b.t].every((x) => x === undefined || wholes(x, 0)) ? (b.p || 0) + (b.b || 0) + (b.t || 0) : 0; }
  if (op === 'sicbo') return Array.isArray(a.bets) && a.bets.length <= 40 && a.bets.every((b) => b && wholes(b.a, 1)) ? a.bets.reduce((s, b) => s + b.a, 0) : 0;
  return Number(a.bet);
}
const SIM_ARGS = { coin: { bet: 100, pick: 'h' }, dice: { bet: 100, target: 50, over: true }, roulette: { bets: [{ k: 'red', a: 50 }, { k: 'n17', a: 50 }] }, slots: { bet: 100 },
  plinko: { bet: 100, rows: 12, risk: 'high' }, wheel: { bet: 100 }, keno: { bet: 100, picks: [3, 7, 11, 19, 23] }, baccarat: { bets: { p: 50, b: 50 } }, craps: { bet: 100, side: 'pass' },
  sicbo: { bets: [{ k: 'big', a: 50 }, { k: 'odd', a: 50 }] }, scratch: { tier: 0 }, crashx: { bet: 100, target: 2 } };
// N plays of one game with a sensible player; returns the measured return (nothing is paid)
function simulate(game, n, args) {
  let bet = 0, win = 0; const B = 100;
  if (ONE[game]) {
    const a = Object.assign({}, SIM_ARGS[game], args), s = stakeOf(game, a);
    for (let i = 0; i < n; i++) { const r = ONE[game](s, a); if (r.err) return { err: r.err }; bet += s; win += Math.max(0, fl(r.win)); }
  } else if (game === 'bj') {
    for (let i = 0; i < n; i++) {
      let r = TURN.bj(null, 'deal', { bet: B }), stake = B;
      while (r.st) { const act = bjTip(r.st); r = TURN.bj(r.st, act, {}); stake += r.take || 0; }
      bet += stake; win += r.win;
    }
  } else if (game === 'vp') {
    for (let i = 0; i < n; i++) { const d = TURN.vp(null, 'deal', { bet: B }); const r = TURN.vp(d.st, 'draw', { hold: vpHold(d.st.hand) }); bet += B; win += r.win; }
  } else if (game === 'mines') {
    for (let i = 0; i < n; i++) {
      let r = TURN.mines(null, 'start', { bet: B, mines: 3 }); const st = r.st; bet += B;
      for (let t = 0; t < 25 && r.st; t++) { r = st.picked.length >= 3 ? TURN.mines(st, 'cash', {}) : TURN.mines(st, 'pick', { i: t }); if (r.err) { r = TURN.mines(st, 'cash', {}); } }
      win += r.win || 0;
    }
  } else if (game === 'hilo') {
    for (let i = 0; i < n; i++) {
      let r = TURN.hilo(null, 'start', { bet: B }), st = r.st; bet += B;
      while (r.st) { r = st.n >= 3 ? TURN.hilo(st, 'cash', {}) : TURN.hilo(st, 'guess', { g: st.card <= 7 ? 'hi' : 'lo' }); if (r.err) r = TURN.hilo(st, 'cash', {}); }
      win += r.win || 0;
    }
  } else if (game === 'lr') {
    for (let i = 0; i < n; i++) { const a = [{ k: 'red', a: 50 }, { k: 'd2', a: 50 }]; bet += 100; win += rouletteWin(a, fl(R() * 37)); }
  } else if (game === 'crash') {
    for (let i = 0; i < n; i++) { bet += B; if (crashFrom(R()) >= 2) win += B * 2; }
  } else if (game === 'race') {
    for (let i = 0; i < n; i++) { const h = fl(R() * 6); bet += B; if (raceFrom(Array.from({ length: 6 }, R))[0] === h) win += fl(B * RACE.odds[h]); }
  } else if (game === 'pot' || game === 'duel') {
    for (let i = 0; i < n; i++) { bet += B; if (R() < 0.5) win += fl(B * 2 * (game === 'pot' ? 0.97 : 0.98)); }
  } else return { err: 'The casino has no game called that.' };
  return { rtp: win / bet, n, bet, win };
}

class CasErr extends Error {}
const fail = (m) => { throw new CasErr(m); };
const PRIZES = [20, 20, 30, 30, 40, 50, 50, 75, 100, 150, 250, 500];
const NOCHIPS = 'Not enough chips. Buy some at the cage.';

module.exports = function (srv) {
  const BOOK = { lr: new Map(), crash: new Map(), race: new Map(), pot: new Map() };   // game -> round -> Map(uid -> bet)
  const DUELS = new Map(), ENTERED = new Set(), FIRED = {}, LOCKS = new Map(), FEED = [];
  let timer = null;

  const dev = (uid) => srv.isDev(uid);
  const cas = (w) => { w.chips = w.chips || 0; return w.cas || (w.cas = { plays: 0, wag: 0, won: 0, big: 0, day: '', turn: null }); };
  const bal = (uid, w) => ({ chips: w.chips || 0, goons: dev(uid) ? -1 : w.goons });
  const book = (g, r) => { let m = BOOK[g].get(r); if (!m) BOOK[g].set(r, (m = new Map())); return m; };
  const sumA = (b) => b.bets.reduce((s, x) => s + x.a, 0);

  function lock(uid, fn) {
    const run = (LOCKS.get(uid) || Promise.resolve()).then(fn), tail = run.catch(() => {});
    LOCKS.set(uid, tail); tail.then(() => { if (LOCKS.get(uid) === tail) LOCKS.delete(uid); });
    return run;
  }
  function emit(m, only) {
    m.type = 'casinoEv'; m.now = Date.now();
    for (const c of ENTERED) if (!only || c.uid === only) try { c.send(m); } catch (e) { /* closed */ }
  }
  const take = (w, b) => { if ((w.chips || 0) < b) return false; w.chips -= b; cas(w).wag += b; return true; };
  // the stake is already taken: hand back `win`, count the play, board and feed
  function pay(w, uid, name, g, bet, win) {
    const c = cas(w); win = Math.max(0, fl(win)); c.plays++;
    if (win > 0) {
      w.chips += win; const profit = win - bet; c.big = Math.max(c.big, profit);
      if (profit > 0 && !dev(uid)) { c.won += profit; srv.lbSet(uid, 'casino:won', c.won, null, true); }
      if ((win >= bet * 10 || profit >= 800) && !dev(uid)) { const item = { n: name, g, bet, win, at: Date.now() }; FEED.push(item); if (FEED.length > 30) FEED.shift(); emit({ ev: 'feed', item }); }
    }
    return win;
  }
  // a payout outside a request (a live round, a duel): under the player's lock, tell them
  function payout(uid, name, g, bet, win) {
    return lock(uid, async () => {
      const w = await srv.wallet(uid), got = pay(w, uid, name, g, bet, win); srv.saveWallet(uid);
      emit({ ev: 'bal', bal: bal(uid, w) }, uid); return got;
    });
  }

  // ---- live tables ----
  const once = (k, r) => { if ((FIRED[k] || -1) >= r) return false; FIRED[k] = r; return true; };
  async function settle(g, r) {
    const m = BOOK[g].get(r); if (!m) return; BOOK[g].delete(r);
    const results = []; let winner = null, total = 0;
    if (g === 'pot') {
      for (const b of m.values()) total += b.bet;
      if (m.size > 1) { let x = hashN('pot|' + r)[0] * total; for (const [u, b] of m) { if (x < b.bet) { winner = u; break; } x -= b.bet; } if (winner === null) winner = [...m.keys()].pop(); }
    }
    const n = lrNumber(r), c = crashPoint(r), order = g === 'race' ? raceOrder(r) : null;
    for (const [uid, b] of m) {
      let win = 0, stake = 0;
      if (g === 'lr') { stake = sumA(b); win = rouletteWin(b.bets, n); }
      else if (g === 'crash') { stake = b.bet; if (b.out) continue; if (b.auto && b.auto <= c) win = fl(b.bet * b.auto); }
      else if (g === 'race') { stake = sumA(b); for (const x of b.bets) if (x.h === order[0]) win += fl(x.a * RACE.odds[x.h]); }
      else { stake = b.bet; win = m.size === 1 ? b.bet : uid === winner ? fl(total * 0.97) : 0; }
      results.push({ n: b.name, win: await payout(uid, b.name, g, stake, win), stake });
    }
    emit({ ev: 'paid', g, r, results: results.sort((a, b) => b.win - a.win).slice(0, 12), winner: g === 'pot' && winner !== null ? m.get(winner).name : undefined, total: g === 'pot' ? total : undefined });
  }
  const done = (p) => p.catch((e) => srv.log('[casino]', e && e.stack || e));
  function tick() {
    const t = Date.now();
    { const r = roundOf(LR, t), x = t % LR.cyc;
      if (x >= LR.bet && once('lr', r)) emit({ ev: 'lr', r, n: lrNumber(r) });
      if (x >= LR.pay) done(settle('lr', r)); done(settle('lr', r - 1)); }
    { const r = roundOf(CR, t), x = t % CR.cyc, c = crashPoint(r), boomAt = CR.bet + Math.log(c) / CR.k;
      if (x >= CR.bet && once('cg', r)) emit({ ev: 'crashGo', r });
      if (x >= boomAt) { if (once('cb', r)) emit({ ev: 'crash', r, c }); done(settle('crash', r)); }
      done(settle('crash', r - 1)); }
    { const r = roundOf(RACE, t), x = t % RACE.cyc;
      if (x >= RACE.bet && once('rc', r)) emit({ ev: 'race', r, order: raceOrder(r) });
      if (x >= RACE.pay) done(settle('race', r)); done(settle('race', r - 1)); }
    { const r = roundOf(POT, t), x = t % POT.cyc;
      if (x >= POT.bet) done(settle('pot', r)); done(settle('pot', r - 1)); }
    for (const d of [...DUELS.values()]) if (t - d.at > 600000) {   // nobody took it for ten minutes: stake back
      DUELS.delete(d.id); emit({ ev: 'duels', list: duelList() }); done(refund(d.uid, d.bet));
    }
  }
  const refund = (uid, n) => lock(uid, async () => { const w = await srv.wallet(uid); cas(w); w.chips += n; w.cas.wag -= n; srv.saveWallet(uid); emit({ ev: 'bal', bal: bal(uid, w) }, uid); });
  const ensureTimer = () => { if (!timer) { timer = setInterval(tick, 250); timer.unref(); } };
  const duelList = () => [...DUELS.values()].map((d) => ({ id: d.id, n: d.name, bet: d.bet, at: d.at }));
  function liveView(t) {
    const lst = (g, r, f) => [...(BOOK[g].get(r) || new Map()).values()].slice(0, 20).map(f);
    const lr = roundOf(LR, t), cr = roundOf(CR, t), rc = roundOf(RACE, t), pt = roundOf(POT, t), last = (f, r) => [1, 2, 3, 4, 5, 6, 7, 8].map((i) => f(r - i));
    return {
      lr: { r: lr, cyc: LR.cyc, bet: LR.bet, pay: LR.pay, n: t % LR.cyc >= LR.bet ? lrNumber(lr) : null, last: last(lrNumber, lr), players: lst('lr', lr, (b) => ({ n: b.name, a: sumA(b) })) },
      crash: { r: cr, cyc: CR.cyc, bet: CR.bet, k: CR.k, last: last(crashPoint, cr), players: lst('crash', cr, (b) => ({ n: b.name, a: b.bet, out: b.out || 0 })) },
      race: { r: rc, cyc: RACE.cyc, bet: RACE.bet, pay: RACE.pay, odds: RACE.odds, names: RACE.names, order: t % RACE.cyc >= RACE.bet ? raceOrder(rc) : null, players: lst('race', rc, (b) => ({ n: b.name, a: sumA(b) })) },
      pot: { r: pt, cyc: POT.cyc, bet: POT.bet, total: [...(BOOK.pot.get(pt) || new Map()).values()].reduce((s, b) => s + b.bet, 0), players: lst('pot', pt, (b) => ({ n: b.name, a: b.bet })) },
      duels: duelList()
    };
  }
  srv.hook('gone', (ctx) => { ENTERED.delete(ctx); });

  // ---- the API ----
  const TURNS = ['bj', 'vp', 'mines', 'hilo'];
  async function handle(ctx, m, t) {
    const uid = ctx.uid, name = ctx.acct.name, op = String(m.op || ''), a = m.a && typeof m.a === 'object' ? m.a : {};
    const w = await srv.wallet(uid), c = cas(w);
    const ok = (x) => Object.assign({ type: 'casino', rid: m.rid, ok: true, op, now: Date.now(), bal: bal(uid, w) }, x || {});
    const save = () => srv.saveWallet(uid);
    if (op === 'enter') {
      ENTERED.add(ctx); ensureTimer();
      return ok({ limits: { min: 5, max: 5000, rate: 100 }, stats: { plays: c.plays, wag: c.wag, won: c.won, big: c.big }, edge: EDGE, names: NAMES, feed: FEED.slice(-15), live: liveView(t),
        tables: { slots: SLOT_PAY, plinko: PLINKO, wheel: WHEEL, keno: KENO, scratch: SCRATCH.cost, vp: VP }, turn: c.turn ? { g: c.turn.g, bet: c.turn.bet } : null, daily: c.day !== srv.dayOf() });
    }
    if (op === 'leave') { ENTERED.delete(ctx); return ok(); }
    if (op === 'live') return ok({ live: liveView(t) });
    if (op === 'buy' || op === 'cash') {
      const n = Number(a.goons); if (!Number.isInteger(n) || n < 1 || n > 10000) fail('How many goons?');
      if (op === 'buy') {
        if (!dev(uid) && w.goons < n) fail(`You have ${w.goons} goon${w.goons === 1 ? '' : 's'}.`);
        if (!dev(uid)) await srv.ecoGive(uid, -n, 'Bought casino chips', false);
        w.chips += n * 100;
      } else {
        if (w.chips < n * 100) fail(`That needs ${n * 100} chips.`);
        w.chips -= n * 100; if (!dev(uid)) await srv.ecoGive(uid, n, 'Cashed casino chips', false);
      }
      save(); await srv.pushEco(uid); return ok();
    }
    if (op === 'daily') {
      if (c.day === srv.dayOf()) fail('You already had today\'s free spin. Come back tomorrow.');
      c.day = srv.dayOf(); const i = crypto.randomInt(PRIZES.length); w.chips += PRIZES[i]; save();
      return ok({ slice: i, prizes: PRIZES, win: PRIZES[i] });
    }
    if (ONE[op]) {
      const bet = stakeOf(op, a);
      if (!betOk(bet)) fail('Bets are 5 to 5000 chips.');
      if (w.chips < bet) fail(NOCHIPS);
      const r = ONE[op](bet, a); if (r.err) fail(r.err);
      take(w, bet); r.win = pay(w, uid, name, op, bet, r.win); r.bet = bet; save();
      return ok({ r });
    }
    if (TURN[op]) {
      const act = String(a.act || ''); const open = c.turn && c.turn.g === op ? c.turn : null, opening = act === 'deal' || act === 'start';
      if (act === 'state') return ok({ r: open ? { resume: true, bet: open.bet, view: op === 'bj' ? bjView(open) : op === 'vp' ? { hand: open.hand, rank: vpRank(open.hand)[0] } : op === 'mines' ? { mines: open.m, picked: open.picked, mult: minesMult(open.m, open.picked.length), next: minesMult(open.m, open.picked.length + 1) } : hlView(open) } : null });
      if (opening) { if (c.turn) fail('Finish your ' + NAMES[c.turn.g] + ' first.'); if (!betOk(a.bet)) fail('Bets are 5 to 5000 chips.'); if (w.chips < a.bet) fail(NOCHIPS); }
      if (op === 'bj' && open && (act === 'double' || act === 'split') && open.hands[open.active] && w.chips < open.hands[open.active].bet) fail('Not enough chips for that.');
      const r = TURN[op](opening ? null : open, act, a); if (r.err) fail(r.err);
      if (opening) take(w, a.bet); if (r.take) take(w, r.take);
      const total = opening ? a.bet : open ? (op === 'bj' ? open.hands.reduce((s, x) => s + x.bet, 0) : open.bet) : 0;
      if (r.st) { c.turn = r.st; save(); return ok({ r: { view: r.view, bet: r.st.bet } }); }
      c.turn = null; const win = pay(w, uid, name, op, Math.max(total, 1), r.win); save();
      return ok({ r: { view: r.view, win, bet: total, over: true } });
    }
    if (op === 'lr' || op === 'race') {
      const cfg = op === 'lr' ? LR : RACE, r = roundOf(cfg, t); if (t % cfg.cyc >= cfg.bet - 300) fail('Bets are closed for this round.');
      const bets = op === 'lr' ? rouletteBets(a) : (Array.isArray(a.bets) && a.bets.length && a.bets.length <= 40 && a.bets.every((b) => b && Number.isInteger(b.h) && b.h >= 0 && b.h < 6 && wholes(b.a, 1)) ? a.bets.map((b) => ({ h: b.h, a: b.a })) : null);
      if (!bets) fail('Place a bet first.');
      const stake = bets.reduce((s, b) => s + b.a, 0), mine = book(op, r).get(uid), had = mine ? sumA(mine) : 0;
      if (!betOk(stake) || had + stake > 5000) fail('Bets are 5 to 5000 chips a round.');
      if (!take(w, stake)) fail(NOCHIPS);
      const all = (mine ? mine.bets : []).concat(bets); book(op, r).set(uid, { name, bets: all }); ensureTimer(); save();
      emit({ ev: 'bet', g: op, r, n: name, a: had + stake });
      return ok({ r: { round: r, bets: all } });
    }
    if (op === 'crash') {
      const r = roundOf(CR, t), x = t % CR.cyc;
      if (a.act === 'cash') {
        const b = book('crash', r).get(uid); if (!b || b.out) fail('You have no bet in the air.');
        const cp = crashPoint(r), mult = crashAt(r, t); if (x < CR.bet) fail('The rocket has not launched yet.'); if (mult >= cp) fail('Too late: it blew up.');
        b.out = mult; const win = pay(w, uid, name, 'crash', b.bet, b.bet * mult); save();
        emit({ ev: 'out', r, n: name, mult, win }); return ok({ r: { mult, win } });
      }
      if (x >= CR.bet - 200) fail('It has launched. Bet on the next one.'); if (book('crash', r).has(uid)) fail('You are already on this rocket.');
      const auto = a.auto ? Math.round(Number(a.auto) * 100) / 100 : 0; if (auto && !(auto >= 1.01 && auto <= CR.cap)) fail('Auto cash-out is 1.01x to 190x.');
      if (!betOk(a.bet)) fail('Bets are 5 to 5000 chips.'); if (!take(w, a.bet)) fail(NOCHIPS);
      book('crash', r).set(uid, { name, bet: a.bet, auto }); ensureTimer(); save(); emit({ ev: 'bet', g: 'crash', r, n: name, a: a.bet });
      return ok({ r: { round: r, bet: a.bet, auto } });
    }
    if (op === 'pot') {
      const r = roundOf(POT, t); if (t % POT.cyc >= POT.bet - 300) fail('The pot is being drawn. Join the next one.'); if (!betOk(a.bet)) fail('Bets are 5 to 5000 chips.');
      const mine = book('pot', r).get(uid), had = mine ? mine.bet : 0; if (had + a.bet > 5000) fail('At most 5000 chips in one pot.'); if (!take(w, a.bet)) fail(NOCHIPS);
      book('pot', r).set(uid, { name, bet: had + a.bet }); ensureTimer(); save();
      emit({ ev: 'bet', g: 'pot', r, n: name, a: had + a.bet, total: [...book('pot', r).values()].reduce((s, b) => s + b.bet, 0) });
      return ok({ r: { round: r, bet: had + a.bet } });
    }
    if (op === 'duel') {
      if (a.act === 'open') {
        if ([...DUELS.values()].filter((d) => d.uid === uid).length >= 2) fail('You already have two duels waiting.');
        if (!betOk(a.bet) || a.bet > 1000) fail('Duels are 5 to 1000 chips.'); if (!take(w, a.bet)) fail(NOCHIPS);
        const id = crypto.randomBytes(5).toString('hex'); DUELS.set(id, { id, uid, name, bet: a.bet, at: t }); ensureTimer(); save();
        emit({ ev: 'duels', list: duelList() }); return ok({ r: { id } });
      }
      const d = DUELS.get(String(a.id || '')); if (!d) fail('That duel is gone.');
      if (a.act === 'cancel') {
        if (d.uid !== uid) fail('That is not your duel.');
        DUELS.delete(d.id); w.chips += d.bet; c.wag -= d.bet; save(); emit({ ev: 'duels', list: duelList() }); return ok();
      }
      if (d.uid === uid) fail('You cannot duel yourself.'); if (!take(w, d.bet)) fail(NOCHIPS);
      DUELS.delete(d.id);
      const takerWins = crypto.randomInt(2) === 1, prize = fl(d.bet * 2 * 0.98);
      pay(w, uid, name, 'duel', d.bet, takerWins ? prize : 0); save();
      done(payout(d.uid, d.name, 'duel', d.bet, takerWins ? 0 : prize));   // the owner is paid under their own lock (never wait on it here)
      emit({ ev: 'duel', id: d.id, a: d.name, b: name, bet: d.bet, winner: takerWins ? name : d.name, prize }); emit({ ev: 'duels', list: duelList() });
      return ok({ r: { won: takerWins, prize, vs: d.name } });
    }
    return fail('The casino has no game called that.');
  }

  // the casino counts its own plays (100 a minute, "Slow down a little."); the frame-level class is only a flood guard
  srv.cfg.rates.casino = { perSec: 20, burst: 300 };
  srv.on('casino', async (ctx, m) => {
    const rid = m.rid, op = String(m.op || '');
    const err = (text) => ctx.send({ type: 'casino', rid, ok: false, err: text });
    try {
      if (op === 'sim') {
        if (!srv.isDev(ctx.uid)) return err('Developers only');
        const a = m.a || {}, n = Math.min(1000000, Math.max(1, Number(a.n) | 0 || 10000)), r = simulate(String(a.game), n, a.args);
        if (r.err) return err(r.err);
        return ctx.send({ type: 'casino', rid, ok: true, op, now: Date.now(), bal: bal(ctx.uid, await srv.wallet(ctx.uid)), rtp: r.rtp, n: r.n, bet: r.bet, win: r.win });
      }
      if (op !== 'enter' && op !== 'leave' && op !== 'live' && !(m.a && m.a.act === 'state')) {   // 100 plays a minute for each connection
        const h = ctx.casinoHits || (ctx.casinoHits = []), now = Date.now();
        while (h.length && now - h[0] > 60000) h.shift();
        if (h.length >= 100) return err('Slow down a little.');
        h.push(now);
      }
      ctx.send(await lock(ctx.uid, () => handle(ctx, m, Date.now())));
    } catch (e) {
      if (e instanceof CasErr) return err(e.message);
      srv.log('[casino]', op, e && e.stack || e); err('The casino hit a snag. Try again.');
    }
  }, { rate: 'casino' });
};
