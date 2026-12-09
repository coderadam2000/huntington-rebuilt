// ===== Season tab (2026-12-08): the Battle Pass (a season every 2 months, 30 tiers, premium 10 tacos) and events =====
// The server runs it (handlers/57-pass.js) and sends everything shown here; the tab appears when it says it has it (feats).
// The Christmas event (12/12-12/24): a gift a day, double pass XP, snow on the launcher.
var SEAS = { asked: 0, busy: false, mounted: false };
function seasL() { var L = window.HGGrapevine; return L && L.me && L.me() && L.has && L.has('pass') ? L : null; }
function seasState() { var L = seasL(); return L ? L.pass.state() : null; }
function seasAsk() {
  var L = seasL(); if (!L || Date.now() - SEAS.asked < 5000) return;
  SEAS.asked = Date.now(); L.pass.get().then(seasPaint, function () {});
}
function seasDate(d) { var p = d.split('-'); return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+p[1] - 1] + ' ' + (+p[2]) + ', ' + p[0]; }
function seasDaysLeft(end, day) { return Math.max(0, Math.round((Date.parse(end + 'T12:00:00Z') - Date.parse(day + 'T12:00:00Z')) / 864e5)); }
// a reward as a little tile: tacos, or the catalog item (picture, pet, title, frame, banner, bubble)
function seasReward(r) {
  if (!r) return '<div class="srw none"></div>';
  if (!r.item) return '<div class="srw tac" title="' + r.tacos + ' taco' + (r.tacos === 1 ? '' : 's') + '"><b>🌮</b><small>' + r.tacos + '</small></div>';
  var it = (typeof profItem0 === 'function' && profItem0(r.item)) || { n: r.item.split(':')[1], k: r.item.split(':')[0] };
  var c = it.c || ['#888', '#444'], bg = 'linear-gradient(135deg,' + c.join(',') + ')';
  var face = it.e ? '<b>' + it.e + '</b>' : it.k === 'title' ? '<b class="stt">' + profEsc(it.n) + '</b>' : '<b class="ssw" style="background:' + bg + '"></b>';
  return '<div class="srw ' + it.k + (r.tacos ? ' big' : '') + '" title="' + profEsc(it.n) + ' (' + it.k + ')">' + face + '<small>' + profEsc(it.k === 'pfp' ? 'picture' : it.k === 'pet' ? 'sidekick' : it.k) + '</small></div>';
}
function seasHtml() {
  var L = seasL(), L0 = window.HGGrapevine;
  if (!L) return '<div class="pempty">' + (L0 && L0.me && L0.me() ? 'The Battle Pass is not on this server yet.' : 'Sign in to Grapevine (the Account tab) to get the Battle Pass.') + '</div>';
  var b = seasState(); if (!b) { seasAsk(); return '<div class="pempty">Loading the season...</div>'; }
  var h = xmasHtml(b);
  var s = b.seasons.filter(function (x) { return x.id === b.season; })[0];
  if (!s) {
    var nx = b.seasons.filter(function (x) { return x.id === b.next; })[0];
    h += '<div class="scard"><h2>🎟️ Battle Pass</h2><p class="pnote">' + (nx ? 'Season ' + nx.n + ': ' + nx.e + ' ' + profEsc(nx.name) + ' starts ' + seasDate(nx.start) + '.' : 'No season is running.') + '</p></div>';
    return h + seasList(b);
  }
  var me = b.me, inT = me.xp - me.tier * b.xpTier, pct = me.tier >= b.tiers ? 100 : Math.round(inT / b.xpTier * 100), left = seasDaysLeft(s.end, b.day);
  h += '<div class="scard shead" style="--s1:' + s.c[0] + ';--s2:' + s.c[1] + '"><div class="sbadge">' + s.e + '</div><div class="sinfo"><small>BATTLE PASS · SEASON ' + s.n + '</small><h2>' + profEsc(s.name) + '</h2>' +
    '<p>' + left + ' day' + (left === 1 ? '' : 's') + ' left · ends ' + seasDate(s.end) + (b.mul > 1 ? ' · <b class="sx2">🎄 Double XP</b>' : '') + '</p>' +
    '<div class="sbar"><i style="width:' + pct + '%"></i><span>Tier ' + me.tier + ' / ' + b.tiers + (me.tier < b.tiers ? ' · ' + inT + ' / ' + b.xpTier + ' XP' : ' · maxed!') + '</span></div>' +
    '<p class="pnote">Earn XP by playing any game: ' + b.xpDaily + ' for your first minute each day, then ' + (b.xpMin * (b.mul || 1)) + ' a minute (up to ' + b.minDay + ' minutes a day; today: ' + me.mins + ').</p></div>' +
    '<div class="sbuy">' + (me.prem ? '<span class="sprem">⭐ Premium pass</span>' : '<button class="pb" data-pass="buy">⭐ Get premium for ' + b.cost + ' 🌮</button><small>Unlocks every premium reward, also the ones for tiers you already reached.</small>') + '</div></div>';
  h += '<div class="strack"><div class="srow lbl"><span></span><b>Free</b><b>⭐ Premium</b></div>' + b.track.map(function (t) {
    var got = me.tier >= t.t;
    return '<div class="srow' + (got ? ' got' : '') + (t.t === me.tier + 1 ? ' next' : '') + '"><span class="stier">' + t.t + '</span>' + seasReward(t.free) +
      '<div class="' + (me.prem ? '' : 'slock') + '">' + seasReward(t.prem) + '</div></div>';
  }).join('') + '</div>';
  return h + seasList(b);
}
function seasList(b) {
  return '<div class="scard"><h3>Seasons</h3><div class="slist">' + b.seasons.map(function (x) {
    return '<span class="' + (x.id === b.season ? 'on' : x.end <= b.day ? 'past' : '') + '"><b>' + x.e + '</b> Season ' + x.n + ': ' + profEsc(x.name) + '<small>' + seasDate(x.start) + ' - ' + seasDate(x.end) + '</small></span>';
  }).join('') + '</div></div>';
}
function xmasHtml(b) {
  var x = b.xmas; if (!x || b.day > x.end) return '';
  if (!x.on) return '<div class="scard xmas"><h2>🎄 Christmas Event</h2><p>Starts ' + seasDate(x.start) + ': a free gift every day until ' + seasDate(x.end) + ', and double Battle Pass XP.</p></div>';
  var opened = x.got.indexOf(x.today) >= 0;
  return '<div class="scard xmas"><h2>🎄 Christmas Event <small>until ' + seasDate(x.end) + '</small></h2><p>Open a gift every day. Battle Pass XP is doubled. Open all ' + x.gifts.length + ' for the Nice List title!</p>' +
    '<div class="xgifts">' + x.gifts.map(function (g, i) {
      var has = x.got.indexOf(i) >= 0, cls = has ? 'open' : i === x.today ? 'today' : i < x.today ? 'missed' : 'shut';
      return '<div class="xg ' + cls + '"><small>Dec ' + (12 + i) + '</small>' + (has || i < x.today ? seasReward(g) : '<b class="xbox">🎁</b>') + '</div>';
    }).join('') + '</div>' + (opened ? '<p class="pnote">Today\'s gift is open. Come back tomorrow!</p>' : '<button class="pb xopen" data-pass="xmas">🎁 Open today\'s gift</button>') + '</div>';
}
function seasPaint() {
  seasDash();
  var v = document.getElementById('view-pass'); if (!v || v.hidden) return;
  setHtml(v, '<div class="seas">' + seasHtml() + '</div>');
}
// the season strip on the Games page: pass progress, today's gift, Taco Points
function seasDash() {
  var d = document.getElementById('dash'); if (!d) return;
  var L = seasL(), b = seasState(), cards = [];
  if (L && !b) seasAsk();
  if (b && b.season) {
    var s = b.seasons.filter(function (x) { return x.id === b.season; })[0], me = b.me, pct = me.tier >= b.tiers ? 100 : Math.round((me.xp - me.tier * b.xpTier) / b.xpTier * 100);
    cards.push('<button class="dcard dpass" data-dash="pass" style="--s1:' + s.c[0] + ';--s2:' + s.c[1] + '"><b class="dico">' + s.e + '</b><span><small>Season ' + s.n + ' · ' + profEsc(s.name) + '</small>Tier ' + me.tier + ' / ' + b.tiers + (me.prem ? ' ⭐' : '') +
      '<i class="dbar"><i style="width:' + pct + '%"></i></i></span></button>');
  } else if (b && b.next) {
    var n = b.seasons.filter(function (x) { return x.id === b.next; })[0];
    cards.push('<button class="dcard" data-dash="pass"><b class="dico">' + n.e + '</b><span><small>Battle Pass</small>Season ' + n.n + ' starts ' + seasDate(n.start) + '</span></button>');
  }
  if (b && b.xmas && b.xmas.on) {
    var open = b.xmas.got.indexOf(b.xmas.today) >= 0;
    cards.push('<button class="dcard dxmas' + (open ? '' : ' ready') + '" data-dash="pass"><b class="dico">' + (open ? '🎄' : '🎁') + '</b><span><small>Christmas Event</small>' + (open ? 'Gift opened · back tomorrow' : 'Your gift is ready!') + '</span></button>');
  }
  var g = L && L.has('gp') && L.gp.state();
  if (L && L.has('gp') && !g && !SEAS.gpAsked) { SEAS.gpAsked = 1; L.gp.get().then(seasDash, function () {}); }
  if (g) cards.push('<button class="dcard" data-dash="gp"><b class="dico">🏅</b><span><small>Taco Points</small>' + Math.round(g.r).toLocaleString() + ' · ' + profEsc(g.rank) + '</span></button>');
  d.hidden = !cards.length;
  setHtml(d, cards.join(''));
}
document.addEventListener('click', function (e) {
  var t = e.target.closest && e.target.closest('[data-dash]');
  if (t) { if (t.dataset.dash === 'gp') { PROF.tab = 'gp'; showTab('prof'); } else showTab('pass'); return; }
  t = e.target.closest && e.target.closest('#view-pass [data-pass]'); if (!t || SEAS.busy) return;
  var L = seasL(); if (!L) return;
  if (t.dataset.pass === 'buy') { var b = seasState(); if (!b || !confirm('Get the premium Battle Pass for ' + b.cost + ' tacos?')) return; }
  SEAS.busy = true; t.disabled = true;
  (t.dataset.pass === 'buy' ? L.pass.buy() : L.pass.xmas()).then(function (m) {
    if (m && m.err) hubToast(m.err);
    else if (m) seasGained(m.gained, m.bought ? 'Premium pass unlocked!' : 'Gift opened!');
  }, function () { hubToast('That did not work. Try again.'); }).then(function () { SEAS.busy = false; seasPaint(); });
});
function seasGained(g, head) {
  if (!g) return hubToast(head);
  var parts = g.items.map(function (id) { var it = typeof profItem0 === 'function' && profItem0(id); return it ? it.n : id; });
  if (g.tacos) parts.push(g.tacos + ' taco' + (g.tacos === 1 ? '' : 's'));
  hubToast(head + (parts.length ? ' You got: ' + parts.join(', ') : ''));
}
document.getElementById('tab-pass').addEventListener('click', function () { showTab('pass'); });
(function () {
  var st = showTab;
  showTab = function (which) {
    var r = st.apply(this, arguments), v = document.getElementById('view-pass'), t = document.getElementById('tab-pass');
    v.hidden = which !== 'pass'; t.className = 'tab' + (which === 'pass' ? ' on' : '');
    if (which === 'pass') { document.getElementById('view-games').hidden = true; loadGV().then(function () { SEAS.asked = 0; seasAsk(); seasPaint(); }, function () {}); seasPaint(); }
    return r;
  };
})();
(function wait() {
  var L = window.HGGrapevine; if (!L || !L.on) return setTimeout(wait, 2000);
  L.on('pass', function (m) {
    if (m && m.up) seasGained(m.gained, 'Battle Pass tier ' + m.up + '!');
    seasPaint();
  });
  L.on('gp', seasDash);
  setInterval(function () { if (hubShown()) { if (!seasState()) seasAsk(); seasDash(); } }, 10000);
})();
hubWake(seasPaint);

// ---- Christmas look: snow over the launcher Dec 12 - Dec 26 (New York days; the event itself ends on the 24th) ----
(function () {
  var day = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
  if (localStorage.getItem('hgq:xmasLook') === 'force') day = '2026-12-20';
  if (day < '2026-12-12' || day > '2026-12-26' || localStorage.getItem('hgq:xmasLook') === 'off') return;
  document.documentElement.classList.add('xmas');
  var sn = document.createElement('div'); sn.id = 'snow'; sn.setAttribute('aria-hidden', 'true');
  var h = ''; for (var i = 0; i < 40; i++) h += '<i style="left:' + (Math.random() * 100).toFixed(1) + '%;animation-duration:' + (8 + Math.random() * 10).toFixed(1) + 's;animation-delay:-' + (Math.random() * 18).toFixed(1) + 's;font-size:' + (8 + Math.random() * 10).toFixed(0) + 'px">❄</i>';
  sn.innerHTML = h; document.body.appendChild(sn);
})();
