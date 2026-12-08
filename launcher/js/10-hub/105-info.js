// ===== The Info tab (2026-12-07): admins only. Everyone online and what each is doing right now, and every number the
// server keeps (server/handlers/95-info.js). It asks only while the tab is showing, every 5 seconds. Each launcher tells
// the server where it is (tab, game, chat room, idle, screen...) with its activity frame (090-parties.js), so it shows here.
var INFO = { r: null, q: '', open: {}, timer: 0, tab: 'games', gameAt: 0, gameName: '', sort: 'doing' };

// where this launcher is: sent with the activity frame (every minute, and soon after the tab changes)
function hgWhere() {
  var g = typeof current !== 'undefined' && current && current.game, n = g ? g.name : '';
  if (n !== INFO.gameName) { INFO.gameName = n; INFO.gameAt = n ? Date.now() : 0; }
  var conv = null;
  try { var f = document.getElementById('gvapp'); if (INFO.tab === 'chat' && f && f.contentWindow.S) conv = f.contentWindow.S.active; } catch (e) {}
  var nc = navigator.connection || {};
  return { tab: INFO.tab, idle: typeof hgIdle === 'function' && hgIdle(), hidden: !!document.hidden, conv: conv,
    gameFor: INFO.gameAt ? Math.round((Date.now() - INFO.gameAt) / 60000) : null,
    scr: screen.width + 'x' + screen.height, vis: innerWidth + 'x' + innerHeight, ua: navigator.userAgent, rel: window.HG_VERSION || 'dev',
    lang: navigator.language || '', tz: (function () { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { return ''; } })(),
    net: nc.effectiveType ? nc.effectiveType + (nc.downlink ? ' ' + nc.downlink + 'Mb/s' : '') + (nc.rtt ? ' ' + nc.rtt + 'ms' : '') : '',
    mem: navigator.deviceMemory ? navigator.deviceMemory + ' GB' : '', cpu: navigator.hardwareConcurrency || '' };
}
var infoTell = (function () { var t = 0; return function () { clearTimeout(t); t = setTimeout(function () { if (typeof partyActivity === 'function') partyActivity(); }, 1500); }; })();
document.addEventListener('visibilitychange', infoTell);

// the owner always; other admins with the 'info' power (a server from before the powers were split does not send it yet)
function infoIs() { return typeof admPerms === 'function' && (admPerms().owner || admH('info')); }
function infoTabShow() { var t = document.getElementById('tab-info'); if (t) t.hidden = !infoIs(); }
document.getElementById('tab-info').addEventListener('click', function () { showTab('info'); });
(function () {
  var st = showTab;
  showTab = function (which) {
    var r = st.apply(this, arguments), v = document.getElementById('view-info'), t = document.getElementById('tab-info');
    INFO.tab = which; infoTell();
    v.hidden = which !== 'info'; t.className = 'tab' + (which === 'info' ? ' on' : '');
    clearInterval(INFO.timer);
    if (which === 'info') {
      document.getElementById('view-games').hidden = true;
      if (!infoIs()) { v.innerHTML = '<p class="pnote">Admins only.</p>'; return r; }
      infoLoad(); INFO.timer = setInterval(function () { if (!document.hidden) infoLoad(); }, 5000);
    }
    return r;
  };
})();
(function wait() { var L = window.HGGrapevine; if (!L || !L.on) return setTimeout(wait, 2000); infoTabShow(); L.on('eco', infoTabShow); })();

function infoLoad() {
  var L = window.HGGrapevine, v = document.getElementById('view-info');
  if (!L || !L.eco || !L.eco.adminInfo) return;
  if (!INFO.r) v.innerHTML = '<p class="pnote">Asking the server...</p>';
  L.eco.adminInfo().then(function (r) { INFO.r = r; infoPaint(); }, function (e) { if (!INFO.r) v.innerHTML = '<p class="pnote">' + profEsc(e.message || String(e)) + '</p>'; });
}

// ---- formatting ----
function infE(s) { return profEsc(String(s == null ? '' : s)); }
function infDur(ms) { var s = Math.max(0, Math.round(ms / 1000)); if (s < 60) return s + 's'; var m = Math.floor(s / 60); if (m < 60) return m + 'm'; var h = Math.floor(m / 60); if (h < 48) return h + 'h ' + (m % 60) + 'm'; return Math.floor(h / 24) + 'd ' + (h % 24) + 'h'; }
function infAgo(t, now) { return t ? infDur(now - t) + ' ago' : '-'; }
function infBytes(b) { b = +b || 0; return b > 1073741824 ? (b / 1073741824).toFixed(1) + ' GB' : b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : b > 1024 ? Math.round(b / 1024) + ' KB' : b + ' B'; }
function infDate(t) { return t ? new Date(t).toLocaleString() : '-'; }
function infUntil(t, now) { return t ? 'for ' + infDur(t - now) + ' more' : ''; }
function infStat(k, v, sub) { return '<div class="inf-stat"><b>' + infE(v) + '</b><span>' + infE(k) + '</span>' + (sub ? '<i>' + infE(sub) + '</i>' : '') + '</div>'; }
function infKV(o) { return Object.keys(o || {}).sort(function (a, b) { return o[b] - o[a]; }).map(function (k) { return '<span class="inf-chip">' + infE(k) + ' <b>' + infE(o[k]) + '</b></span>'; }).join('') || '<span class="pnote">none</span>'; }
var INFO_TABS = { games: 'Games page', ext: 'External Games', acct: 'Account', chat: 'Grapevine chat', mp: 'Multiplayer', cal: 'Calendar', admin: 'Admin menu', info: 'Info tab', prof: 'Profile', lb: 'Leaderboards' };
var INFO_FX = { uwu: 'UwU', caps: 'CAPS', backwards: 'backwards', mime: 'mime', pirate: 'pirate', clown: 'clown' };

// what one person is doing, in a few words
function infDoing(p, now) {
  var s = p.sessions || [], w = null; s.forEach(function (x) { if (x.where && (!w || x.where.at > w.at)) w = x.where; });
  var bits = [];
  if (p.game) bits.push('🎮 Playing <b>' + infE(p.game.name) + '</b>' + (w && w.gameFor != null && w.gameFor !== '' ? ' for ' + infE(w.gameFor) + ' min' : '') + (p.game.code ? ' · party ' + infE(p.game.code) : ''));
  else if (w && w.tab) bits.push((w.tab === 'chat' ? '💬 ' : '📄 ') + 'On ' + infE(INFO_TABS[w.tab] || w.tab) + (w.tab === 'chat' && w.convName ? ' in <b>' + infE(w.convName) + '</b>' : ''));
  else bits.push('<span class="pnote">connected (old launcher: no details)</span>');
  if (w && w.idle) bits.push('<span class="inf-tag idle">💤 idle 30m+</span>');
  if (w && w.hidden) bits.push('<span class="inf-tag">tab in background</span>');
  return bits.join(' ');
}
function infBadges(p, now) {
  var b = [];
  if (p.owner) b.push('<span class="inf-tag own">★ owner</span>'); else if (p.perms.length) b.push('<span class="inf-tag adm" title="' + infE(p.perms.join(', ')) + '">🛡️ admin</span>');
  if (p.mod.mute || p.mod.mutedUntil) b.push('<span class="inf-tag bad">🔇 muted</span>');
  if (p.mod.slow) b.push('<span class="inf-tag bad">🐢 slow ' + p.mod.slow + 's</span>');
  if (p.mod.warns) b.push('<span class="inf-tag warn">⚠️ ' + p.mod.warns + '</span>');
  Object.keys(p.mod.fx || {}).forEach(function (k) { b.push('<span class="inf-tag fx">' + infE(INFO_FX[k] || k) + '</span>'); });
  if (p.mod.nick) b.push('<span class="inf-tag fx">“' + infE(p.mod.nick) + '”</span>');
  if (p.sessions.length > 1) b.push('<span class="inf-tag">' + p.sessions.length + ' windows</span>');
  return b.join('');
}
function infPerson(p, now, owner) {
  var w = p.wallet, h = '<details class="inf-p" data-inf-uid="' + infE(p.uid) + '"' + (INFO.open[p.uid] ? ' open' : '') + '><summary>' +
    '<span class="inf-name">' + infE(p.name) + '</span>' + infBadges(p, now) + '<span class="inf-doing">' + infDoing(p, now) + '</span>' +
    '<span class="inf-small">' + (w ? '🌮 ' + w.goons : '') + ' · on ' + infDur(now - Math.min.apply(null, p.sessions.map(function (s) { return s.at; }))) + '</span></summary><div class="inf-body">';
  h += '<div class="inf-grid">' +
    '<div><h5>Account</h5>' + [['User id', p.uid.slice(0, 16) + '…'], ['Joined', infDate(p.created) + ' (' + infAgo(p.created, now) + ')'], ['Last seen', infAgo(p.lastSeen, now)],
      ['Devices used', p.devs], ['Friends', p.friends + ' (' + p.friendsOn + ' online)'], ['Chats', p.convs], ['Powers', p.owner ? 'everything' : (p.perms.join(', ') || 'none')], ['Moved from old server', p.movedFrom ? 'yes' : 'no']]
      .map(function (r) { return '<div class="inf-row"><span>' + r[0] + '</span><b>' + infE(r[1]) + '</b></div>'; }).join('') + '</div>';
  h += '<div><h5>Tacos and progress</h5>' + (w ? [['Tacos', w.goons], ['Chips', w.chips], ['Streak', w.streak + ' days (last ' + (w.lastDay || '-') + ')'], ['Time played', infDur(w.playSec * 1000)],
      ['Shop items', w.owned], ['Earned items', w.earned], ['Achievements', w.ach], ['Multiplayer tacos today', w.mpToday],
      ['Wearing', Object.keys(w.equip || {}).map(function (k) { return k + ': ' + String(w.equip[k]).replace(/^[a-z]+:/, ''); }).join(', ') || 'nothing']]
      .map(function (r) { return '<div class="inf-row"><span>' + r[0] + '</span><b>' + infE(r[1]) + '</b></div>'; }).join('') +
      (w.log.length ? '<div class="inf-row"><span>Last tacos</span><b>' + w.log.slice().reverse().map(function (l) { return (l.n > 0 ? '+' : '') + l.n + ' ' + infE(l.why); }).join('<br>') + '</b></div>' : '') : '<p class="pnote">Wallet not loaded yet.</p>') + '</div>';
  h += '<div><h5>Moderation</h5>' + [['Warnings', p.mod.warns], ['Muted', p.mod.mute ? infUntil(p.mod.mute, now) : p.mod.mutedUntil ? infUntil(p.mod.mutedUntil, now) : 'no'],
      ['Slow mode', p.mod.slow ? p.mod.slow + 's' : 'no'], ['Effects', Object.keys(p.mod.fx).map(function (k) { return (INFO_FX[k] || k) + ' ' + infUntil(p.mod.fx[k], now); }).join(', ') || 'none'],
      ['Renamed to', p.mod.nick || '-'], ['N-word strikes', p.mod.slurs]]
      .map(function (r) { return '<div class="inf-row"><span>' + r[0] + '</span><b>' + infE(r[1]) + '</b></div>'; }).join('') +
      '<div class="prow"><button class="pb" data-inf-look="' + infE(p.name) + '">Open in Admin › Players</button></div></div>';
  h += '</div><h5>Windows (' + p.sessions.length + ')</h5><div class="inf-sess">' + p.sessions.map(function (s, i) {
    var x = s.where || {};
    return '<div class="inf-s"><b>#' + (i + 1) + '</b> ' + [['Connected', infAgo(s.at, now)], ['Last message', infAgo(s.last, now)], ['Messages sent', s.frames], ['Via', s.via || '-'],
      ['Client', (s.client || '-') + (s.lite ? ' (lite)' : '')], ['Device', s.dev || '-'], owner ? ['IP', s.ip || '-'] : null, ['Release', x.rel || '-'], ['Tab', INFO_TABS[x.tab] || x.tab || '-'],
      ['Chat room', x.convName || '-'], ['Screen', x.scr || '-'], ['Window', x.vis || '-'], ['Network', x.net || '-'], ['Memory', x.mem || '-'], ['CPU cores', x.cpu || '-'],
      ['Language', x.lang || '-'], ['Time zone', x.tz || '-'], ['Reported', x.at ? infAgo(x.at, now) : 'never'], ['Browser', x.ua || '-']]
      .filter(Boolean).map(function (r) { return '<span class="inf-kv"><i>' + r[0] + '</i> ' + infE(r[1]) + '</span>'; }).join('') + '</div>';
  }).join('') + '</div></div></details>';
  return h;
}

function infoPaint() {
  var v = document.getElementById('view-info'), r = INFO.r; if (!v || v.hidden || !r) return;
  if (!r.ok) { v.innerHTML = '<p class="pnote">' + infE(r.err) + '</p>'; return; }
  var S = r.server, P = S.people, now = S.now, T = S.today;
  // keep what is open, the search box and the scroll while it repaints
  [].forEach.call(v.querySelectorAll('details[data-inf-uid]'), function (d) { INFO.open[d.getAttribute('data-inf-uid')] = d.open; });
  var q = document.getElementById('inf-q'), focused = q && document.activeElement === q, caret = q ? q.selectionStart : 0, sy = window.scrollY;
  var ql = INFO.q.toLowerCase(), people = r.people.filter(function (p) { return !ql || (p.name + ' ' + (p.game ? p.game.name : '')).toLowerCase().indexOf(ql) >= 0; });
  if (INFO.sort === 'name') people.sort(function (a, b) { return a.name.localeCompare(b.name); });
  else if (INFO.sort === 'tacos') people.sort(function (a, b) { return ((b.wallet || {}).goons || 0) - ((a.wallet || {}).goons || 0); });
  else if (INFO.sort === 'time') people.sort(function (a, b) { return Math.min.apply(null, a.sessions.map(function (s) { return s.at; })) - Math.min.apply(null, b.sessions.map(function (s) { return s.at; })); });
  var h = '<div class="inf-head"><h2>ℹ️ Info <span class="pnote">live, every 5 seconds · ' + new Date(now).toLocaleTimeString() + '</span></h2></div>';
  h += '<div class="inf-stats">' + infStat('online now', P.online, P.sessions + ' windows') + infStat('playing a game', Object.keys(S.games).reduce(function (n, k) { return n + S.games[k]; }, 0)) +
    infStat('idle', P.idle, P.hidden + ' in background') + infStat('players today', T.players, 'peak ' + T.peak + ' at once') + infStat('minutes played today', T.minutes) +
    infStat('accounts', P.accts, P.newToday + ' new in 24h') + infStat('seen in 24h', P.seenToday, P.seenWeek + ' this week') + infStat('admins', P.admins) +
    infStat('open reports', S.reports) + infStat('banned', P.banned) + infStat('muted', P.muted) + infStat('with effects', P.effects) +
    infStat('open parties', S.parties.length) + infStat('chat messages', S.chat ? S.chat.msgs : '-', S.chat ? Object.keys(S.chat.kinds).map(function (k) { return S.chat.kinds[k] + ' ' + k + 's'; }).join(', ') : '') +
    infStat('database out', S.egress.mbPerHour + ' MB/h', infBytes(S.egress.total) + ' in ' + S.egress.hours + 'h') + infStat('server up', infDur(S.up * 1000), S.node) +
    infStat('server memory', infBytes(S.mem.rss), 'heap ' + infBytes(S.mem.heap)) + infStat('machine', 'load ' + S.host.load[0], S.host.cpus + ' cores · ' + infBytes(S.host.free) + ' free of ' + infBytes(S.host.mem)) + '</div>';
  h += '<div class="prow"><input id="inf-q" placeholder="Find a person or game" autocomplete="off" value="' + infE(INFO.q) + '" style="flex:1">' +
    '<select id="inf-sort">' + [['doing', 'Playing first'], ['name', 'Name'], ['tacos', 'Most tacos'], ['time', 'Online longest']].map(function (o) { return '<option value="' + o[0] + '"' + (INFO.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' +
    '<button class="pb ghost" data-inf-all="1">Open all</button><button class="pb ghost" data-inf-all="0">Close all</button></div>';
  h += '<h3>Everyone online (' + people.length + (people.length !== r.people.length ? ' of ' + r.people.length : '') + ')</h3>' + (people.map(function (p) { return infPerson(p, now, r.owner); }).join('') || '<p class="pnote">Nobody.</p>');
  h += '<div class="inf-grid inf-more">' +
    '<div><h5>Games being played now</h5>' + infKV(S.games) + '</div>' +
    '<div><h5>Where people are</h5>' + infKV(Object.keys(S.tabs).reduce(function (o, k) { o[INFO_TABS[k] || k] = S.tabs[k]; return o; }, {})) + '</div>' +
    '<div><h5>Clients</h5>' + infKV(S.clients) + '</div>' +
    '<div><h5>Most played today</h5>' + (T.games.map(function (g) { return '<div class="inf-row"><span>' + infE(g.name) + '</span><b>' + g.minutes + ' min · ' + g.players + ' players</b></div>'; }).join('') || '<p class="pnote">Nothing yet.</p>') + '</div>' +
    '<div><h5>Open parties</h5>' + (S.parties.map(function (p) { return '<div class="inf-row"><span>' + infE(p.game) + ' ' + infE(p.code) + '</span><b>' + infE(p.host) + ' · ' + p.n + '/' + p.max + (p.pub ? '' : ' · private') + '</b></div>'; }).join('') || '<p class="pnote">None.</p>') + '</div>' +
    '<div><h5>Busiest rooms</h5>' + (S.chat ? S.chat.rooms.map(function (c) { return '<div class="inf-row"><span>' + infE(c.name) + '</span><b>' + c.msgs + ' msgs · ' + c.members + ' members</b></div>'; }).join('') : '') + '</div>' +
    '<div><h5>Admin log</h5>' + (S.audit.map(function (a) { return '<div class="inf-row"><span>' + infAgo(a.at, now) + '</span><b>' + infE(a.by || 'server') + ' ' + infE(a.op) + ' ' + infE(a.who || '') + (a.what ? ': ' + infE(a.what) : '') + '</b></div>'; }).join('') || '<p class="pnote">Empty.</p>') + '</div>' +
    '<div><h5>What the server keeps</h5>' + infKV(S.docs) + '<p class="pnote">Features: ' + infE(S.feats.join(', ')) + '</p></div></div>';
  v.innerHTML = h;
  window.scrollTo(0, sy);
  if (focused) { var q2 = document.getElementById('inf-q'); q2.focus(); try { q2.setSelectionRange(caret, caret); } catch (e) {} }
}
document.addEventListener('input', function (e) { if (e.target && e.target.id === 'inf-q') { INFO.q = e.target.value; infoPaint(); } });
document.addEventListener('change', function (e) { if (e.target && e.target.id === 'inf-sort') { INFO.sort = e.target.value; infoPaint(); } });
document.addEventListener('toggle', function (e) { var d = e.target; if (d && d.getAttribute && d.getAttribute('data-inf-uid')) INFO.open[d.getAttribute('data-inf-uid')] = d.open; }, true);
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('#view-info [data-inf-look], #view-info [data-inf-all]'); if (!b) return;
  if (b.hasAttribute('data-inf-all')) { var on = b.getAttribute('data-inf-all') === '1'; (INFO.r && INFO.r.people || []).forEach(function (p) { INFO.open[p.uid] = on; }); infoPaint(); return; }
  var name = b.getAttribute('data-inf-look');
  if (typeof ADM !== 'undefined') ADM.sec = 'players';
  if (typeof PA !== 'undefined') PA.name = name;
  showTab('admin');
  setTimeout(function () { var i = document.getElementById('pa-look'); if (i) { i.value = name; if (typeof admLook === 'function') admLook(); } }, 400);
});
