
// ===== What the server is told, so tacos and leaderboards follow your play =====
// - playtime: once a minute while a game is open AND you touched it (key, click, tap) in that minute
// - claims: unlocked achievements (gv/ach.js keeps them in 'hgach:v1'), Blocky waves cleared and ranks gained
// - leaderboards: each game's best numbers, read from its own save (games do not have to report anything)
// The server checks and caps every claim; this only says what happened.
var FEED = { lastInput: Date.now(), sent: {}, left: {}, uid: '' };
// AFK rule (2026-11-17): after 30 minutes with no key, click, tap or mouse movement (in a game or the launcher) you
// stop progressing: no play time, no tacos for playing, no multiplayer bonus. The next input starts it again.
var HG_IDLE_MS = 30 * 60000;
function hgIdle() { return Date.now() - FEED.lastInput >= HG_IDLE_MS; }
(function () { var mk = function () { FEED.lastInput = Date.now(); }; ['keydown', 'pointerdown', 'touchstart', 'wheel'].forEach(function (t) { document.addEventListener(t, mk, { passive: true, capture: true }); }); var n = 0; document.addEventListener('mousemove', function () { if (++n % 20 === 0) mk(); }, { passive: true, capture: true }); })();
try { localStorage.removeItem('hgv:lbsent'); localStorage.removeItem('hgv:claimed'); } catch (e) {}      // (the old per-device memory: it made a second account, or a refused frame, never send)
function feedRd(k) { try { var v = localStorage.getItem(k); if (v == null) return null; try { return JSON.parse(v); } catch (e) { return v; } } catch (e) { return null; } }
// a board the server does not know yet is never sent (new boards ship in the game first, then on the server)
function feedHasBoard(k) { try { var c = window.HGGrapevine && window.HGGrapevine.eco && window.HGGrapevine.eco.catalog(); return !!(c && c.boards && c.boards[k]); } catch (e) { return false; } }
function feedNum(v) { v = Number(v); return isFinite(v) ? v : 0; }
// you are playing when you press, click or tap in the game (its page is ours, so we can listen to it)
function feedWatch() {
  var f = document.getElementById('frame'); if (!f) return;
  var mark = function () { FEED.lastInput = Date.now(); };
  try {
    var w = f.contentWindow; if (!w || w.__hgFeed) return; w.__hgFeed = 1;
    ['keydown', 'pointerdown', 'touchstart', 'wheel'].forEach(function (t) { w.addEventListener(t, mark, { passive: true, capture: true }); });
    var mm = 0; w.addEventListener('mousemove', function () { if (++mm % 20 === 0) mark(); }, { passive: true, capture: true });
  } catch (e) {}
}
setInterval(function () {
  var L = window.HGGrapevine; if (!L || !L.me() || !L.online()) return;
  if (typeof current !== 'undefined' && current && current.game) {
    feedWatch();
    if (!document.hidden && !hgIdle()) L.eco.play(current.game.name, true);
  }
}, 60000);
function clickerTotal(key) {
  var b = feedRd(key) || {}, s = b.state || {}, l = b.life || {}, r = b.run || {}, m = b.meta || {};
  return [Math.max(feedNum(l.earned), feedNum(r.earned), feedNum(s.brownEs)), { ascensions: feedNum(m.ascensions) }];
}
// Blocky Shooter: total XP over every prestige (rank r needs 600 + 200r XP; 50 ranks)
function blockyXP(l) { var per = 0; for (var r = 1; r < 50; r++) per += 600 + 200 * r; return feedNum(l.prestige) * per + feedNum(l.xp); }
function blockyRanks(l) { var x = feedNum(l.xp), r = 1; while (r < 50 && x >= 600 + 200 * r) { x -= 600 + 200 * r; r++; } return feedNum(l.prestige) * 49 + (r - 1); }
// board -> [value, details] from the saves (0 / nothing = not on the board yet)
var LB_FEED = [
  // 100 LOS 2.3: beating the game (and beating it in one life) is sent along, so the board puts victors above everyone else at 100
  ['spikes:level', function () { var s = feedRd('spikes100_progress') || {}; return [feedNum(s.unlocked), s.beaten ? { victor: 'beat all 100' } : null]; }],
  ['spikes:onelife', function () { var s = feedRd('spikes100_progress') || {}; return [feedNum(s.bestOneLife), feedNum(s.bestOneLife) >= 100 ? { victor: 'all 100 in one life' } : null]; }],
  // Chess and Checkers (2026-11-20): highest rating and most wins, per game. Sent only once the server lists the boards.
  ['mini:*', function () {
    var s = feedRd('hgmini_cc') || {}, out = [];
    ['chess', 'checkers'].forEach(function (g) { var r = s[g] || {};
      if (feedNum(r.n) > 0 && feedHasBoard('mini:' + g + '-elo')) out.push(['mini:' + g + '-elo', feedNum(r.elo), { peak: feedNum(r.peak), games: feedNum(r.n) }]);
      if (feedNum(r.w) > 0 && feedHasBoard('mini:' + g + '-wins')) out.push(['mini:' + g + '-wins', feedNum(r.w), { lost: feedNum(r.l), drawn: feedNum(r.d) }]); });
    return out;
  }],
  // Zoom (2026-11-21): race wins and Grand Prix trophies. Sent only once the server lists the boards.
  ['zoom:*', function () {
    var st = ((feedRd('hgmini_zoom') || {}).stats) || {}, out = [];
    if (feedNum(st.wins) > 0 && feedHasBoard('zoom:wins')) out.push(['zoom:wins', feedNum(st.wins), { races: feedNum(st.races), podiums: feedNum(st.podiums) }]);
    if (feedNum(st.trophies) > 0 && feedHasBoard('zoom:trophies')) out.push(['zoom:trophies', feedNum(st.trophies), { gold: feedNum(st.gold) }]);
    return out;
  }],
  ['spikes:endless', function () { var s = feedRd('spikes100_progress') || {}; return [feedNum(s.bestEndless)]; }],
  // Tetris Surge keeps its top 5 per mode in best[mode] = [{ s: score, l: lines, t: ms, ... }] (sprint is sorted by time)
  ['tetris:score', function () { var t = feedRd('tacoTetrisSurge1') || {}, b = 0, m = '', bl = 0; for (var k in (t.best || {})) if (k !== 'sprint') (Array.isArray(t.best[k]) ? t.best[k] : []).forEach(function (e) { if (e && feedNum(e.s) > b) { b = feedNum(e.s); m = k; bl = feedNum(e.l); } }); b = Math.max(b, feedNum(feedRd('tetrisHighScore'))); return [b, m ? { mode: m, lines: bl } : null]; }],
  ['tetris:lines', function () { var st = (feedRd('tacoTetrisSurge1') || {}).stats || {}; return [feedNum(st.lines), { tetrises: feedNum(st.tetrises), games: feedNum(st.games) }]; }],
  ['tetris:floor', function () { var st = (feedRd('tacoTetrisSurge1') || {}).stats || {}; return [feedNum(st.bestFloor), { bosses: feedNum(st.bosses) }]; }],
  ['tetris:sprint', function () { var a = ((feedRd('tacoTetrisSurge1') || {}).best || {}).sprint, b = 0; (Array.isArray(a) ? a : []).forEach(function (e) { var t = e && feedNum(e.t) / 1000; if (t >= 1 && (!b || t < b)) b = t; }); return [b ? +b.toFixed(2) : 0]; }],
  // Brown E Clicker: every E ever made is life.earned (the balance in state.brownEs goes down when you spend or ascend).
  // Three auto-clicker strikes (the game's own guard, 'brownEClicker_ac') take you off its boards.
  ['clicker:total', function () { if (feedNum(feedRd('brownEClicker_ac')) >= 3) return [0, null, 'leave']; return clickerTotal('brownEClickerSave'); }],
  ['clicker:asc', function () { if (feedNum(feedRd('brownEClicker_ac')) >= 3) return [0, null, 'leave']; return [feedNum(((feedRd('brownEClickerSave') || {}).meta || {}).ascensions)]; }],
  ['clicker:rb', function () { if (feedNum(feedRd('brownEClicker_ac')) >= 3) return [0, null, 'leave']; return clickerTotal('brownEClickerSave_rb'); }],
  ['coffee:best', function () { var s = (feedRd('beanBrewSaveV2') || {}).stats || {}; return [feedNum(s.earned), { served: feedNum(s.served) }]; }],
  ['market:worth', function () { if (feedNum(feedRd('marketLife_ac')) >= 3) return [0, null, 'leave']; return [feedNum(feedRd('netWorthPB'))]; }],      // (3 autoclicker strikes: off the board)
  ['market:score', function () { if (feedNum(feedRd('marketLife_ac')) >= 3) return [0, null, 'leave']; return [Math.floor(feedNum(feedRd('lifeScorePB')))]; }],
  ['td:endless', function () { var t = feedRd('td2_records') || {}; return [feedNum(t.bestEndless), { kills: feedNum(t.kills) }]; }],
  ['td:best', function () { var t = feedRd('td2_records') || {}; return [feedNum(t.best), { games: feedNum(t.games) }]; }],
  ['mayhem:crowns', function () { var s = (feedRd('mayhem_save') || {}).stats || {}; return [feedNum(s.crowns), { shows: feedNum(s.shows) }]; }],
  ['mayhem:qualified', function () { var s = (feedRd('mayhem_save') || {}).stats || {}; return [feedNum(s.qualified), { shows: feedNum(s.shows) }]; }],
  ['steel:wins', function () { var s = (feedRd('steelstorm_save') || {}).stats || {}; return [feedNum(s.wins), { matches: feedNum(s.matches) }]; }],
  ['steel:kills', function () { var s = (feedRd('steelstorm_save') || {}).stats || {}; return [feedNum(s.kills), { deaths: feedNum(s.deaths) }]; }],
  ['frontline:wins', function () { var f = feedRd('frontline_profile_v2') || {}; return [feedNum(f.wins), { kills: feedNum(f.kills), online: feedNum(f.mpWins) }]; }],
  ['sov:best', function () { var s = feedRd('sov.hgach') || {}; return [feedNum(s.conquered), { wars: feedNum(s.warsWon), years: feedNum(s.years) }]; }],
  ['neon:best', function () { var a = feedRd('neonScores') || [], b = 0; (Array.isArray(a) ? a : []).forEach(function (x) { var v = feedNum(x && x.val); if (v < 100000) b = Math.max(b, v); }); return [b]; }],      // (Legend mode's 100 quadrillion never counts)
  ['ndr:best', function () { var b = Math.floor(feedNum(feedRd('taco.ndr.best'))); return [b < 1e6 ? b : 0]; }],
  ['blocky:xp', function () { var l = feedRd('blocky21_life') || {}; return [blockyXP(l), { prestige: feedNum(l.prestige), kills: feedNum(l.kills) }]; }],
  ['blocky:wave', function () { var l = feedRd('blocky21_life') || {}, b = 0, k = ''; for (var x in (l.best || {})) if (feedNum(l.best[x]) > b) { b = feedNum(l.best[x]); k = x; } return [b, k ? { mode: k } : null]; }],
  ['blocky:kills', function () { var l = feedRd('blocky21_life') || {}; return [feedNum(l.kills), { headshots: feedNum(l.headshots) }]; }],
  ['blocky:classes', function () { var l = feedRd('blocky21_life') || {}; return [Math.min(240, feedNum(l.clsTotal)), null]; }],      // (5.4: the sum of the 8 class levels)
  ['elementlab:ch', function () { var d = feedRd('elementlab_challenges') || {}; return [Object.keys(d).length]; }],
  ['imposter:wins', function () { var s = feedRd('imposter_save') || {}, st = s.stats || s; return [feedNum(st.wins) || (feedNum(st.crewWins) + feedNum(st.impWins))]; }],
  // Last Light: every level's best time, and the full game = the 41 levels of the main game added up (only once all are done).
  // 1.5: Frostveil (6-1..6-11, after The Gloom) has its own level boards but stays out of the full game, One Life and
  // flawless (those keep meaning the main game); trial medals are one more board (bronze 1, silver 2, gold 3, Lumen 4).
  ['lumi:*', function () {
    var lr = feedRd('lumi_save') || {}, lv = lr.levels || {}, out = [], ids = [], sum = 0, done = 0;
    for (var w = 1; w <= 4; w++) for (var n = 1; n <= 10; n++) ids.push(w + '-' + n); ids.push('5-1');      // (Last Light 1.2: 10 levels a world)
    ids.forEach(function (id) { var b = lv[id] && feedNum(lv[id].best); if (b > 0) { out.push(['lumi:lv' + id, b]); sum += b; done++; } });
    if (done === ids.length) out.push(['lumi:full', +sum.toFixed(2), { levels: 41 }]);
    for (var f = 1; f <= 11; f++) { var fb = lv['6-' + f] && feedNum(lv['6-' + f].best); if (fb > 0) out.push(['lumi:lv6-' + f, fb]); }
    if (lr.runs && feedNum(lr.runs.onelife) > 0) out.push(['lumi:onelife', feedNum(lr.runs.onelife)]);
    // Last Light 1.7: the best LINEAR Run (seconds, lower is better). Sent only once the server lists the board.
    if (lr.linear && feedNum(lr.linear.best) > 0 && feedHasBoard('lumi:linear')) out.push(['lumi:linear', +feedNum(lr.linear.best).toFixed(2), { falls: feedNum(lr.linear.bestFalls), runs: feedNum(lr.linear.runs) }]);
    var fl = 0; ids.forEach(function (id) { if (lv[id] && lv[id].perfect === true) fl++; });
    if (fl > 0) out.push(['lumi:flawless', Math.min(fl, 41), { of: 41 }]);
    var tr = lr.trials && typeof lr.trials === 'object' ? lr.trials : {}, pts = 0, gold = 0;
    for (var tk in tr) { var m = Math.min(4, Math.max(0, Math.floor(feedNum(tr[tk] && tr[tk].m)))); pts += m; if (m >= 3) gold++; }
    if (pts > 0) out.push(['lumi:medals', Math.min(pts, 208), { gold: gold }]);
    return out;
  }],
  // 2026-11-22: boards for the newer games (and every minigame). Each is sent only once the server lists it
  // (see SERVER_TODO.md, 1), so they can ship here first. The six lobby minigames count wins in 'hgmini_wins' (mg.js).
  ['new:*', function () {
    var out = [], add = function (k, v, d) { v = feedNum(v); if (v > 0 && feedHasBoard(k)) out.push([k, v, d || null]); };
    var sum = function (o, f) { var t = 0; for (var k in (o && typeof o === 'object' ? o : {})) t += feedNum(f ? f(o[k]) : o[k]); return t; };
    var wc = feedRd('taco.worldconflict.v1') || {}; add('wc:wins', wc.wins, { worlds: feedNum(wc.games) }); add('wc:reign', wc.bestYears, { worlds: feedNum(wc.games) });
    var cr = feedRd('taco.craft.v1') || {}; add('craft:made', cr.made, { sold: feedNum(cr.sold) });
    var pc = feedRd('taco.pancake.v1') || {}; add('pancake:best', pc.best, { lives: feedNum(pc.lives), escaped: feedNum(pc.escaped) });
    var bb = (feedRd('taco.bbb.v1') || {}).best || {}, fc = 0; for (var bk in bb) if (bb[bk] && bb[bk].fc) fc++;
    add('bbb:score', sum(bb, function (x) { return x && x.s; }), { songs: Object.keys(bb).length }); add('bbb:fc', fc);
    var dd = feedRd('taco.doomsday.v1') || {}; add('doom:score', sum(dd.best), { cleared: feedNum(dd.cleared) }); add('doom:kills', dd.kills, { deaths: feedNum(dd.deaths) });
    var zv = feedRd('taco.zvy.v1') || {}; add('zvy:endless', zv.endlessBest, { escapes: feedNum(zv.wins) }); add('zvy:kills', zv.kills, { deaths: feedNum(zv.deaths) });
    var sl = feedRd('taco.slither.v1') || {}; add('slither:best', sl.best, { games: feedNum(sl.games) }); add('slither:kills', sl.kills);
    var lb = feedRd('taco.bulb.v1') || {}; add('bulb:total', Math.floor(feedNum(lb.allTime)), { rewires: feedNum(lb.rewires) });
    var bc = feedRd('taco.bbclassic.v1') || {}; add('bbclassic:earned', Math.floor(feedNum(bc.earned)), { sold: feedNum(bc.sold) }); add('bbclassic:best', bc.best);
    var pp = (feedRd('taco.pulsepath.v1') || {}).rankedBest || {};
    add('pulse:standard', Math.floor(feedNum(pp.standard))); add('pulse:survival', Math.floor(feedNum(pp.survival))); add('pulse:mania', Math.floor(feedNum(pp.maniaRush)));
    var sk = feedRd('taco.sketch.v1') || {}; add('sketch:best', Math.floor(feedNum(sk.best)), { runs: feedNum(sk.runs) });
    var bs = feedRd('hgmini_bs') || {}; add('mini:battleship-wins', bs.w, { lost: feedNum(bs.l), fewest: feedNum(bs.best) });
    var sp = feedRd('hgmini_sports') || {}; add('mini:sports-wins', sum(sp.w), { played: sum(sp.p) });
    var rk = feedRd('hgmini_rock') || {}; add('mini:rock-time', Math.floor(feedNum(rk.total)), { sessions: feedNum(rk.sessions) });
    var mw = feedRd('hgmini_wins') || {};
    [['mg-reaction', 'reaction'], ['mg-snake', 'snake'], ['mg-typing', 'typing'], ['mg-pong', 'pong'], ['mg-connect4', 'connect4'], ['mg-ssp', 'ssp'], ['mg-tictactoe', 'tictactoe']].forEach(function (g) {
      var r = mw[g[0]] || {}; add('mini:' + g[1] + '-wins', r.w, { played: feedNum(r.p) }); });
    return out;
  }]
];
// Scores go up in one frame (lbBatch) and the server answers with what it holds, so nothing is "sent" until the server
// has it. What was sent is remembered per account and only for this visit: a launcher that opens sends everything once
// (the server keeps the better number), which also repairs a board the server lost or refused before.
function feedBoards() {
  var out = [], leave = [];
  LB_FEED.forEach(function (x) {
    try {
      var r = x[1]();
      if (/:\*$/.test(x[0])) r.forEach(function (y) { out.push([y[0], y[1], y[2]]); });
      else if (r[2] === 'leave') leave.push(x[0]);
      else out.push([x[0], r[0], r[1]]);
    } catch (e) {}
  });
  return { out: out, leave: leave };
}
function feedNow() {
  var L = window.HGGrapevine; if (!L || !L.me() || !L.online() || !L.eco) return;
  var uid = L.me().userId || L.me().name; if (FEED.uid !== uid) { FEED.uid = uid; FEED.sent = {}; FEED.left = {}; }
  var f = feedBoards(), items = [];
  f.out.forEach(function (y) { var v = y[1]; if (!(v > 0) || !isFinite(v) || FEED.sent[y[0]] === v) return; items.push({ b: y[0], s: v, d: y[2] || null }); });
  f.leave.forEach(function (b) { if (!FEED.left[b]) { FEED.left[b] = 1; L.eco.lbLeave(b); } });
  if (items.length) L.eco.lbBatch(items).then(function (m) {
    items.forEach(function (it) { FEED.sent[it.b] = it.s; });
    if (typeof lbRefresh === 'function') lbRefresh(Object.keys((m && m.best) || {}));
  }, function () {      // a server from before lbBatch never answers it: send them one by one, as before
    if (FEED.uid === uid && L.online()) items.forEach(function (it) { FEED.sent[it.b] = it.s; L.eco.lbSubmit(it.b, it.s, it.d); });
  });
  // taco claims: exactly the achievements the server does not have yet (it tells us which it has)
  var got = feedRd('hgach:v1') || {}, e = L.eco.state() || {}, has = {}, n = 0;
  if (Array.isArray(e.achIds)) e.achIds.forEach(function (id) { has[id] = 1; });
  else { try { has = JSON.parse(localStorage.getItem('hgv:claimed:' + uid) || '{}'); } catch (x) { has = {}; } }
  FEED.claimed = FEED.claimed || {};
  for (var id in got) if (!has[id] && !FEED.claimed[id] && n < 60) { L.eco.claim('ach', id); FEED.claimed[id] = 1; has[id] = 1; n++; }
  if (!Array.isArray(e.achIds)) { try { localStorage.setItem('hgv:claimed:' + uid, JSON.stringify(has)); } catch (x) {} }
  var bl = feedRd('blocky21_life');
  if (bl) {
    var wv = feedNum(bl.waves), rk = blockyRanks(bl);
    if (wv > 0 && FEED.waves !== wv) { FEED.waves = wv; L.eco.claim('waves', null, wv); }
    if (rk > 0 && FEED.rank !== rk) { FEED.rank = rk; L.eco.claim('rank', null, rk); }
  }
}
setInterval(feedNow, 120000);
function feedMount() {
  var L = window.HGGrapevine; if (!L || feedMount.done) return; feedMount.done = true;
  L.on('eco', function () {
    if (!FEED.first) { FEED.first = 1; setTimeout(feedNow, 1500); }
    var e = L.eco.state(); if (e && !e.checkedIn && !FEED.daily) { FEED.daily = 1; L.eco.claim('daily'); }      // the daily check-in taco (once a day, the server decides)
  });
  // the wheel, for the launcher's own chats (the hub rooms): the server spins it and may ban
  L.on('spin', function (m) { if (!document.querySelector('#gvapp') || document.getElementById('view-chat').hidden) hubWheel(m); });
}
function hubWheel(m) {
  var old = document.getElementById('hwheel'); if (old) old.remove();
  var w = document.createElement('div'); w.id = 'hwheel'; var labels = ['BAN', 'SAFE', 'SAFE', 'SAFE', 'SAFE'];
  w.innerHTML = '<div class="wcard"><h2>You said the word.</h2><p>Spin the wheel. One slot in five bans you for good.</p><div class="wwrap"><div class="wptr">&#9660;</div><div class="wdisc">' +
    labels.map(function (l, i) { return '<span style="transform:rotate(' + (i * 72 + 36) + 'deg) translateY(-62px)">' + l + '</span>'; }).join('') + '</div></div><div class="wres"></div><button class="wok" style="display:none">Got it</button></div>';
  document.body.appendChild(w);
  var disc = w.querySelector('.wdisc'), turn = 360 * 6 - (m.seg * 72 + 36) + (Math.random() * 40 - 20);
  requestAnimationFrame(function () { requestAnimationFrame(function () { disc.style.transform = 'rotate(' + turn + 'deg)'; }); });
  setTimeout(function () { var r = w.querySelector('.wres'); if (m.ban) { r.className = 'wres ban'; r.textContent = 'BAN. You are banned for good.'; }
    else { r.className = 'wres safe'; r.textContent = 'Safe. That was your other chance.'; var ok = w.querySelector('.wok'); ok.style.display = ''; ok.onclick = function () { w.remove(); }; } }, 5200);
}
