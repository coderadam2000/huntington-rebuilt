// ===== Taco Points (2026-12-03): one more page in the Profile tab =====
// The server runs it (handlers/55-gp.js); the page appears only when it says it has it (feats).
// Taco Points: one rating for the whole platform, raised by ranked wins (Chess, Checkers, Zoom, Sports Mix, Steel Storm Duel).
var GP_RANKS = [[0, 'Rookie', '#a3a3a3'], [800, 'Contender', '#4ade80'], [1000, 'Veteran', '#38bdf8'], [1200, 'Elite', '#a78bfa'], [1400, 'Master', '#f472b6'],
  [1700, 'Grandmaster', '#fb923c'], [2000, 'Legendary', '#facc15'], [2300, 'Unreal', '#f43f5e']];
function gpRank(r) { var o = GP_RANKS[0]; GP_RANKS.forEach(function (x) { if (r >= x[0]) o = x; }); return o; }
function gpFmt(r) { var k = gpRank(r); return Math.round(r).toLocaleString() + ' <span class="gprank" style="color:' + k[2] + '">' + k[1] + '</span>'; }
var PASSV = { gpAsked: 0, busy: false };
function gpHtml() {
  var L = window.HGGrapevine, g = L.gp.state();
  if (!g) { if (Date.now() - PASSV.gpAsked > 5000) { PASSV.gpAsked = Date.now(); L.gp.get().then(profRender, function () {}); } return '<div class="pempty">Loading your Taco Points...</div>'; }
  var k = gpRank(g.r), nx = GP_RANKS.filter(function (x) { return x[0] > g.r; })[0], left = g.boost.max - g.boost.used;
  var h = '<div class="gpbox"><div class="gpbig" style="border-color:' + k[2] + '"><b>' + Math.round(g.r).toLocaleString() + '</b><span style="color:' + k[2] + '">' + k[1] + '</span>' +
    (g.pos ? '<small>#' + g.pos + ' of ' + g.of + '</small>' : '<small>Play a ranked game to get on the board</small>') + '</div>' +
    '<div class="gpinfo"><p>' + g.w + ' won · ' + g.l + ' lost' + (g.d ? ' · ' + g.d + ' drawn' : '') + (nx ? ' · ' + (nx[0] - Math.round(g.r)) + ' to ' + nx[1] : '') + '</p>' +
    '<p class="pnote">Taco Points are one rating for all of Taco Games. Win ranked games to raise it: beating someone stronger is worth more, and a loss takes some away. Counts in: ' + Object.keys(g.games || {}).map(function (x) { return profEsc(g.games[x]); }).join(', ') + '.</p>' +
    '<div class="gpboost">Boost: ' + g.boost.per + ' points a taco, ' + left + ' taco' + (left === 1 ? '' : 's') + ' left this week ' +
    [1, 5, 10].filter(function (n) { return n <= left; }).map(function (n) { return '<button class="pb" data-gpb="' + n + '">+' + n * g.boost.per + ' (' + n + ' 🌮)</button>'; }).join('') + '</div></div></div>';
  h += '<div class="gpranks">' + GP_RANKS.map(function (x) { return '<span style="color:' + x[2] + '"' + (x === k ? ' class="on"' : '') + '>' + x[1] + '<small>' + x[0] + '+</small></span>'; }).join('') + '</div>';
  return h;
}
document.addEventListener('click', function (e) {
  var t = e.target.closest && e.target.closest('#view-prof [data-gpb]'); if (!t || PASSV.busy) return;
  var L = window.HGGrapevine, p;
  if (t.dataset.gpb) p = L.gp.boost(Number(t.dataset.gpb));
  if (!p) return;
  PASSV.busy = true; t.disabled = true;
  p.then(function (m) {
    if (m && m.err) hubToast(m.err);
    else if (m && m.boosted) hubToast('+' + m.delta + ' Taco Points');
  }, function () { hubToast('That did not work. Try again.'); }).then(function () { PASSV.busy = false; profRender(); });
});
(function () {
  var m0 = profMount;
  profMount = function () {
    var r = m0.apply(this, arguments), L = window.HGGrapevine;
    if (L && L.on && !profMount.gpOn) {
      profMount.gpOn = true;
      L.on('gp', function (m) { if (m && m.delta && m.game) hubToast((m.delta > 0 ? '+' : '') + m.delta + ' Taco Points (' + gpRank(m.r)[1] + ')'); if (PROF.tab === 'gp') profRender(); });
    }
    return r;
  };
})();
