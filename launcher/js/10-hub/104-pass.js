// ===== Battle Pass and Goon Points (2026-12-03): two more pages in the Profile tab =====
// The server runs both (handlers/48-pass.js, 55-gp.js); the pages appear only when it says it has them (feats).
// Battle Pass: a new pass every 2 weeks, 10 rewards, 10 tacos; one level for every 10 minutes of play.
// Goon Points: one rating for the whole platform, raised by ranked wins (Chess, Checkers, Zoom, Sports Mix, Steel Storm Duel).
var GP_RANKS = [[0, 'Rookie', '#a3a3a3'], [800, 'Contender', '#4ade80'], [1000, 'Veteran', '#38bdf8'], [1200, 'Elite', '#a78bfa'], [1400, 'Master', '#f472b6'],
  [1700, 'Grandmaster', '#fb923c'], [2000, 'Legendary', '#facc15'], [2300, 'Unreal', '#f43f5e']];
function gpRank(r) { var o = GP_RANKS[0]; GP_RANKS.forEach(function (x) { if (r >= x[0]) o = x; }); return o; }
function gpFmt(r) { var k = gpRank(r); return Math.round(r).toLocaleString() + ' <span class="gprank" style="color:' + k[2] + '">' + k[1] + '</span>'; }
var PASS_SLOT = { title: 'Title', frame: 'Frame', banner: 'Banner', pet: 'Sidekick', music: 'Music', bubble: 'Chat banner', skin: 'Blocky skin', avatar: 'Blocky avatar', pfp: 'Picture' };
var PASSV = { asked: 0, gpAsked: 0, busy: false };
function passDate(d) { try { return new Date(d + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); } catch (e) { return d; } }
function passReward(r) {
  if (r && typeof r === 'object') return { icon: '🌮', name: r.goons + ' tacos', kind: 'Tacos' };
  var it = profItem(r) || {}, icon = it.e || (it.k === 'title' ? '🏷️' : it.k === 'music' ? '🎵' : it.k === 'frame' ? '🖼️' : it.k === 'banner' ? '🎏' : it.k === 'bubble' ? '💬' : it.k === 'skin' ? '🎨' : '🎁');
  var sw = it.c && it.c.length > 1 ? 'background:linear-gradient(135deg,' + it.c.join(',') + ')' : '';
  return { icon: icon, name: it.n || r, kind: PASS_SLOT[it.k] || '', sw: sw };
}
function passHtml() {
  var L = window.HGGrapevine, b = L.pass.state();
  if (!b) { if (Date.now() - PASSV.asked > 5000) { PASSV.asked = Date.now(); L.pass.get().then(profRender, function () {}); } return '<div class="pempty">Loading the Battle Pass...</div>'; }
  if (!b.on) return '<div class="pempty">No Battle Pass right now.' + (b.next ? ' Season ' + b.next.n + ': <b>' + profEsc(b.next.name) + '</b> starts ' + passDate(b.next.start) + '.' : ' The next one is coming soon.') + '</div>';
  var left = Math.max(0, Math.ceil((new Date(b.end + 'T00:00:00') - Date.now()) / 86400000)), toNext = b.lv >= b.levels ? 0 : b.perLevel - b.min % b.perLevel;
  var h = '<div class="bpass"><div class="bphead"><div><h3>Season ' + b.n + ': ' + profEsc(b.name) + '</h3><small>' + passDate(b.start) + ' to ' + passDate(b.end) + ' · ' + left + ' day' + (left === 1 ? '' : 's') + ' left</small></div>' +
    '<div class="bplv"><b>Level ' + b.lv + '</b>/' + b.levels + '<small>' + (toNext ? toNext + ' min of play to the next level' : 'every level reached') + '</small></div>' +
    (b.own ? '<span class="bpown">✔ You have this pass</span>' : '<button class="pb on" data-bp="buy">Buy the pass · ' + b.price + ' tacos</button>') + '</div>' +
    '<div class="bpbar"><i style="width:' + Math.min(100, b.min / (b.perLevel * b.levels) * 100) + '%"></i></div><div class="bprow">';
  b.rewards.forEach(function (r, i) {
    var lv = i + 1, x = passReward(r), got = b.got.indexOf(lv) >= 0, can = b.own && !got && b.lv >= lv;
    h += '<div class="bpcell' + (got ? ' got' : can ? ' can' : b.lv >= lv ? ' reached' : '') + '"><em>' + lv + '</em><span class="bpic" style="' + (x.sw || '') + '">' + x.icon + '</span><b>' + profEsc(x.name) + '</b><small>' + profEsc(x.kind) + '</small>' +
      (got ? '<span class="bpok">Claimed</span>' : can ? '<button class="pb" data-bp="claim" data-lv="' + lv + '">Claim</button>' : '<span class="bplock">' + (b.lv >= lv ? 'Buy the pass' : 'Level ' + lv) + '</span>') + '</div>';
  });
  return h + '</div><p class="pnote">One level for every 10 minutes you play (away from the keyboard does not count). Levels count from the start of the season, so buying later still gets them all. Rewards stay yours after the season ends.</p></div>';
}
function gpHtml() {
  var L = window.HGGrapevine, g = L.gp.state();
  if (!g) { if (Date.now() - PASSV.gpAsked > 5000) { PASSV.gpAsked = Date.now(); L.gp.get().then(profRender, function () {}); } return '<div class="pempty">Loading your Goon Points...</div>'; }
  var k = gpRank(g.r), nx = GP_RANKS.filter(function (x) { return x[0] > g.r; })[0], left = g.boost.max - g.boost.used;
  var h = '<div class="gpbox"><div class="gpbig" style="border-color:' + k[2] + '"><b>' + Math.round(g.r).toLocaleString() + '</b><span style="color:' + k[2] + '">' + k[1] + '</span>' +
    (g.pos ? '<small>#' + g.pos + ' of ' + g.of + '</small>' : '<small>Play a ranked game to get on the board</small>') + '</div>' +
    '<div class="gpinfo"><p>' + g.w + ' won · ' + g.l + ' lost' + (g.d ? ' · ' + g.d + ' drawn' : '') + (nx ? ' · ' + (nx[0] - Math.round(g.r)) + ' to ' + nx[1] : '') + '</p>' +
    '<p class="pnote">Goon Points are one rating for all of Taco Games. Win ranked games to raise it: beating someone stronger is worth more, and a loss takes some away. Counts in: ' + Object.keys(g.games || {}).map(function (x) { return profEsc(g.games[x]); }).join(', ') + '.</p>' +
    '<div class="gpboost">Boost: ' + g.boost.per + ' points a taco, ' + left + ' taco' + (left === 1 ? '' : 's') + ' left this week ' +
    [1, 5, 10].filter(function (n) { return n <= left; }).map(function (n) { return '<button class="pb" data-gpb="' + n + '">+' + n * g.boost.per + ' (' + n + ' 🌮)</button>'; }).join('') + '</div></div></div>';
  h += '<div class="gpranks">' + GP_RANKS.map(function (x) { return '<span style="color:' + x[2] + '"' + (x === k ? ' class="on"' : '') + '>' + x[1] + '<small>' + x[0] + '+</small></span>'; }).join('') + '</div>';
  return h;
}
document.addEventListener('click', function (e) {
  var t = e.target.closest && e.target.closest('#view-prof [data-bp], #view-prof [data-gpb]'); if (!t || PASSV.busy) return;
  var L = window.HGGrapevine, p;
  if (t.dataset.bp === 'buy') p = L.pass.buy();
  else if (t.dataset.bp === 'claim') p = L.pass.claim(Number(t.dataset.lv));
  else if (t.dataset.gpb) p = L.gp.boost(Number(t.dataset.gpb));
  if (!p) return;
  PASSV.busy = true; t.disabled = true;
  p.then(function (m) {
    if (m && m.err) hubToast(m.err);
    else if (m && m.bought) hubToast('You have the Season ' + m.n + ' Battle Pass!');
    else if (m && m.claimed) { var x = passReward(m.rewards[m.claimed - 1]); hubToast('Claimed: ' + x.name + (x.kind && x.kind !== 'Tacos' ? '. It is in your Locker.' : '!')); }
    else if (m && m.boosted) hubToast('+' + m.delta + ' Goon Points');
  }, function () { hubToast('That did not work. Try again.'); }).then(function () { PASSV.busy = false; profRender(); });
});
(function () {
  var m0 = profMount;
  profMount = function () {
    var r = m0.apply(this, arguments), L = window.HGGrapevine;
    if (L && L.on && !profMount.passOn) {
      profMount.passOn = true;
      L.on('bp', function (m) { if (m && m.up && m.lv) hubToast('Battle Pass level ' + m.lv + '!' + (m.own ? ' Claim your reward in Profile.' : '')); if (PROF.tab === 'pass') profRender(); });
      L.on('gp', function (m) { if (m && m.delta && m.game) hubToast((m.delta > 0 ? '+' : '') + m.delta + ' Goon Points (' + gpRank(m.r)[1] + ')'); if (PROF.tab === 'gp') profRender(); });
    }
    return r;
  };
})();
