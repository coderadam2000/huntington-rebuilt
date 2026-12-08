
// ===== Admin tools (2026-11-15): what you see is what the owner allowed you =====
// Every admin power is checked by the server (ADMIN_PERMS in Grapevine's 020); this only draws the parts you may use.
// Sections: your powers and tags; one player box (look up, rebuild, put back, edit progress, leaderboards, tacos, titles);
// admins and their powers (owner); reports; database use.
var PA = { out: '', admins: null, edit: null };
var PA_GAME = {      // a save, its game, and the leaderboards its numbers feed (for "count on the leaderboards?")
  lumi_save: ['Last Light', ['lumi:']], blocky21_life: ['Blocky Shooter (rank, kills)', ['blocky:']], blocky21_settings: ['Blocky Shooter (settings)', []],
  brownEClickerSave: ['Brown E Clicker', ['clicker:total', 'clicker:asc']], brownEClickerSave_rb: ['Brown E Clicker Rebalanced', ['clicker:rb']],
  steelstorm_save: ['Steel Storm', ['steel:']], spikes100_progress: ['50 Levels of Spikes', ['spikes:']], td2_records: ['Tower Defense (records)', ['td:']],
  mayhem_save: ['Mayhem Marathon', ['mayhem:']], frontline_profile_v2: ['Frontline', ['frontline:']], tacoTetrisSurge1: ['Tetris', ['tetris:']],
  beanBrewSaveV2: ['Bean & Brew', ['coffee:']], netWorthPB: ['Market & Life (best net worth)', ['market:']], lifeScorePB: ['Market & Life (best score)', ['market:']],
  neonScores: ['Neon Dash', ['neon:']], imposter_save: ['Imposter', ['imposter:']], elementlab_challenges: ['Element Lab (challenges)', ['elementlab:']],
  'sov.hgach': ['Sovereign (records)', ['sov:']], 'hgach:v1': ['Achievements', []]
};
function paHas(p) { var e = window.HGGrapevine && window.HGGrapevine.eco.state(); return !!(e && (e.owner || (e.perms && e.perms.indexOf(p) >= 0))); }
function paName() { var i = document.getElementById('pa-look'); return i ? (i.value || '').trim() : ''; }
function paOut(html) { var o = document.getElementById('pa-lookout'); if (o) o.innerHTML = html; }
function paRender(c) {
  var e = window.HGGrapevine.eco.state() || {}, P = e.perms || [], H = function (p) { return !!e.owner || P.indexOf(p) >= 0; };
  var names = { reports: 'reports', moderate: 'delete messages', ban: 'bans', announce: 'announcements', inspect: 'console', peek: 'read any chat', rooms: 'rooms', titles: 'titles', goons: 'goons', accounts: 'accounts', progress: 'progress', leaderboards: 'leaderboards', effects: 'fun effects', permaban: 'forever bans', firehose: 'watch every message', wipe: 'wipe rooms', roomboss: 'run every room', invites: 'invite codes', chips: 'casino chips', info: 'Info tab', shop: 'free shop', dbuse: 'database use', admins: 'manage admins' };
  var h = '<div class="padmin"><p class="pnote">' + (e.owner ? 'You are the owner: you have every power.' : 'Your powers: ' + (P.map(function (p) { return names[p] || p; }).join(', ') || 'none')) + '</p>';
  // your tags
  var mine = (window.HGGrapevine.eco.cos([window.HGGrapevine.me().userId]) || {})[window.HGGrapevine.me().userId] || {}, tg = mine.tg || [];
  var tag = e.owner ? 'owner' : 'admin', on = tg.indexOf(tag) >= 0;
  h += '<h4>Your tag</h4><p class="pnote">An <b>' + (e.owner ? '★ OWNER' : 'ADMIN') + '</b> tag next to your name everywhere (chat, profile, leaderboards). Nobody can fake it, not even with a nickname. Wear it only when you want to.</p>' +
    '<div class="prow"><button class="pb' + (on ? ' on' : '') + '" data-padm="tag" data-tag="' + tag + '" data-on="' + (on ? 0 : 1) + '">' + (on ? 'Wearing it: take it off' : 'Wear the ' + (e.owner ? 'Owner' : 'Admin') + ' tag') + '</button></div>';
  // one player box
  var pt = H('accounts') || H('progress') || H('leaderboards') || H('goons') || H('titles');
  if (pt) {
    h += '<h4>A player</h4><p class="pnote">Type their exact account name (yours works too), then pick what to do.</p>' +
      '<div class="prow"><input id="pa-look" maxlength="40" placeholder="Their exact name" autocomplete="off" value="' + profEsc(PA.name || '') + '">' +
      (H('accounts') ? '<button class="pb" data-padm="look">Look up</button>' : '') +
      (H('progress') ? '<button class="pb" data-padm="edit">Edit progress</button>' : '') +
      (H('leaderboards') ? '<button class="pb" data-padm="lbtools">Leaderboards</button>' : '') + '</div>';
    if (H('goons') || H('chips')) h += '<div class="prow"><input id="pa-n" type="number" min="-100000" max="1000000" value="5" style="width:110px">' + (H('goons') ? '<button class="pb" data-padm="goons">Give tacos</button>' : '') + (H('chips') ? '<button class="pb" data-padm="chips">Give casino chips</button>' : '') + '</div>';
    if (H('titles')) {
      var titles = c.items.filter(function (i) { return i.k === 'title' && (i.x === 'Given by an admin' || i.ra); });
      h += '<div class="prow"><select id="pa-title">' + titles.map(function (t) { return '<option value="' + profEsc(t.id) + '">' + profEsc(t.n) + (t.ra ? ' (earned in a game)' : '') + '</option>'; }).join('') + '</select>' +
        '<button class="pb" data-padm="give">Give title</button><button class="pb ghost" data-padm="take">Take it back</button></div>' +
        '<div class="prow"><input id="pa-ctext" maxlength="24" placeholder="A custom title, e.g. Pizza Lord" autocomplete="off"><button class="pb" data-padm="custom">Give custom title</button></div>';
    }
    h += '<div id="pa-lookout" class="pnote" style="white-space:pre-wrap;margin:8px 0 0">' + (PA.out || '') + '</div>';
  }
  if (H('moderate') || H('ban') || H('permaban') || H('effects')) h += paModHtml(H);
  if (H('admins')) h += '<h4>Admins and their powers</h4><p class="pnote">Give each admin only what they need. Changes work at once.</p><div id="pa-admins"><button class="pb" data-padm="admins">Show admins</button></div>';
  if (H('reports')) h += '<h4>Reports</h4><div class="prow"><button class="pb" data-padm="reports">Open the reports inbox</button></div>';
  if (H('dbuse')) h += '<h4>Database use</h4><p class="pnote">How much data the database has sent the server since it last started.</p><div class="prow"><button class="pb" data-padm="dbout">Check now</button></div><pre id="pa-dbout" class="pnote" style="white-space:pre-wrap;margin:6px 0 0"></pre>';
  return h + '</div>';
}
// ---- admins and powers ----
// the powers in groups, so the owner finds them; any power the server adds later lands in 'Other'
var PA_GROUPS = [['Moderation', ['reports', 'moderate', 'effects', 'ban', 'permaban']], ['Chat', ['announce', 'inspect', 'peek', 'firehose', 'rooms', 'roomboss', 'wipe', 'invites']],
  ['Players', ['accounts', 'progress', 'leaderboards', 'titles', 'goons', 'chips', 'shop']], ['Admin', ['info', 'dbuse', 'admins']]];
function paPermGroups(keys) {
  var seen = {}, out = PA_GROUPS.map(function (g) { var ks = g[1].filter(function (k) { return keys.indexOf(k) >= 0; }); ks.forEach(function (k) { seen[k] = 1; }); return [g[0], ks]; });
  var rest = keys.filter(function (k) { return !seen[k]; }); if (rest.length) out.push(['Other', rest]);
  return out.filter(function (g) { return g[1].length; });
}
function paAdmins(r) {
  var box = document.getElementById('pa-admins'); if (!box) return;
  if (!r.ok) { box.innerHTML = '<p class="pnote">' + profEsc(r.err || 'Could not load the admins.') + '</p>'; return; }
  PA.admins = r;
  var keys = Object.keys(r.all);
  box.innerHTML = r.list.map(function (a, i) {
    return '<div class="pacard"><b>' + profEsc(a.name) + '</b>' + (a.owner ? ' <span class="ptag role-owner">★ OWNER</span> <span class="pnote">has every power</span>' :
      paPermGroups(keys).map(function (g) { return '<div class="pnote pagroup">' + g[0] + '</div><div class="pagrid">' + g[1].map(function (k) { return '<label class="paperm" title="' + profEsc((r.help && r.help[k]) || r.all[k]) + '"><input type="checkbox" data-pa-i="' + i + '" value="' + k + '"' + (a.perms.indexOf(k) >= 0 ? ' checked' : '') + '> ' + profEsc(r.all[k]) + '</label>'; }).join('') + '</div>'; }).join('') +
      '<div class="prow"><button class="pb" data-padm="psave" data-i="' + i + '" title="Saves the ticks above: ticked powers are on, unticked are off. They get the change right away, no sign-out needed.">Save powers</button><button class="pb ghost" data-padm="premove" data-i="' + i + '" title="Takes every power away: they become a normal player (no Admin tab, no admin tag, no weekly admin paycheck). Their limits and blacklist are kept in case you make them an admin again.">No longer an admin</button></div>' +
      // the owner's blacklist: people this admin may not put effects on (clown, uwu, rename, bonk, shame...)
      // the owner's limits for this admin (empty = no limit)
      (r.owner ? '<div class="prow"><label class="pnote" title="The longest mute or timed ban this admin can give, in minutes (60 = 1 hour, 1440 = 1 day, 10080 = 7 days). Longer ones are refused, and so is banning forever. Empty or 0 = no limit.">Longest mute or ban <input id="pa-limb-' + i + '" type="number" min="0" max="525600" style="width:90px" placeholder="no limit" value="' + ((a.lim || {}).ban || '') + '"> minutes</label>' +
        '<label class="pnote" title="How many tacos this admin can move in one day, given and taken added together (giving 30 and taking 20 counts as 50). The count starts again each day. Empty or 0 = no limit. Casino chips are not counted.">Most tacos a day <input id="pa-limt-' + i + '" type="number" min="0" max="1000000" style="width:90px" placeholder="no limit" value="' + ((a.lim || {}).tacos || '') + '"></label>' +
        '<button class="pb" data-padm="plim" data-i="' + i + '" title="Saves both limits for this admin. They apply right away.">Save limits</button></div>' : '') +
      (r.owner ? '<div class="prow" title="People this admin can never use fun effects on (Clown, UwU, ALL CAPS, Backwards, Mime, Pirate, Rename, Bonk, Shame). Exact account names, separated by commas. It does not stop warnings, mutes or bans. Only you can see and change this."><span class="pnote">No effects on:</span><input id="pa-fxb-' + i + '" maxlength="2000" style="flex:1" autocomplete="off" placeholder="No effects on: names, separated by commas" title="People this admin may not put effects on" value="' + profEsc((a.fxBlock || []).join(', ')) + '"><button class="pb" data-padm="pfxb" data-i="' + i + '" title="Saves the names in the box. An empty box lets this admin use effects on anyone again.">Save blacklist</button></div>' : '')) + '</div>';
  }).join('') + '<div class="prow"><input id="pa-newadmin" maxlength="40" placeholder="Make someone an admin: exact name" autocomplete="off"><button class="pb" data-padm="padd" title="Makes the account an admin with only the Reports power. Tick more powers on their card afterwards.">Make admin (reports only, to start)</button></div>';
}
// ---- the progress editor: every number, switch and short text in a save, as fields ----
function paFlat(o, pre, out, depth) {
  if (out.length > 600 || depth > 5) return out;
  if (o && typeof o === 'object') { for (var k in o) paFlat(o[k], pre ? pre + '.' + k : k, out, depth + 1); return out; }
  if (typeof o === 'number' || typeof o === 'boolean' || (typeof o === 'string' && o.length <= 60)) out.push([pre, o]);
  return out;
}
function paSetPath(o, path, v) { var p = path.split('.'), t = o; for (var i = 0; i < p.length - 1; i++) { if (!t[p[i]] || typeof t[p[i]] !== 'object') t[p[i]] = {}; t = t[p[i]]; } t[p[p.length - 1]] = v; }
function paEditList(name) {
  paOut('Reading ' + profEsc(name) + '’s saves...');
  window.HGGrapevine.eco.savesAdminGet(name, []).then(function (r) {
    if (!r.ok) { paOut(profEsc(r.err || 'Could not read them.')); return; }
    var list = (r.list || []).filter(function (x) { return x.bytes > 0; });
    list.sort(function (a, b) { return (PA_GAME[a.k] ? 0 : 1) - (PA_GAME[b.k] ? 0 : 1) || (a.k < b.k ? -1 : 1); });
    paOut('<b>Edit ' + profEsc(r.name) + '’s progress</b><br>Pick a save:<div class="prow"><select id="pa-key">' + list.map(function (x) { return '<option value="' + profEsc(x.k) + '">' + profEsc(PA_GAME[x.k] ? PA_GAME[x.k][0] + ' — ' + x.k : x.k) + ' (' + x.bytes + ' bytes)</option>'; }).join('') +
      '</select><button class="pb" data-padm="editopen">Open</button></div>' + (list.length ? '' : '<p class="pnote">They have no saves yet.</p>'));
  }, function (e) { paOut(profEsc(e.message || String(e))); });
}
function paEditOpen(name, key) {
  window.HGGrapevine.eco.savesAdminGet(name, [key]).then(function (r) {
    var raw = ((r.values || [])[0] || {}).v || '', o = null; try { o = JSON.parse(raw); } catch (e) {}
    PA.edit = { name: r.name || name, key: key, raw: raw, obj: o };
    var fields = o !== null && typeof o === 'object' ? paFlat(o, '', [], 0) : [['(value)', raw]];
    var lb = (PA_GAME[key] || [0, []])[1];
    paOut('<b>' + profEsc(PA.edit.name) + ' — ' + profEsc(PA_GAME[key] ? PA_GAME[key][0] : key) + '</b> <span class="pnote">(' + fields.length + ' fields; set any number or switch, then Save)</span>' +
      '<div class="prow"><input id="pa-find" placeholder="Find a field (e.g. credits, earned, xp)" autocomplete="off" style="flex:1"></div>' +
      (key === 'lumi_save' ? '<div class="prow"><button class="pb ghost" data-padm="lumiall">Finish every level (with all stars)</button></div>' : '') +
      '<div id="pa-fields" class="pafields">' + fields.map(function (f, i) {
        var v = f[1], inp = typeof v === 'boolean' ? '<input type="checkbox" data-pf="' + i + '"' + (v ? ' checked' : '') + '>' : '<input data-pf="' + i + '" value="' + profEsc(String(v)) + '"' + (typeof v === 'number' ? ' inputmode="decimal"' : '') + '>';
        return '<label data-path="' + profEsc(f[0].toLowerCase()) + '"><span>' + profEsc(f[0]) + '</span>' + inp + '</label>';
      }).join('') + '</div>' +
      '<details><summary>Edit it as text instead</summary><textarea id="pa-raw" rows="8" style="width:100%">' + profEsc(raw) + '</textarea></details>' +
      (lb.length ? '<div class="prow"><label><input type="radio" name="pa-lb" value="freeze" checked> Do not count it on the leaderboards (they keep the places they have now)</label></div><div class="prow"><label><input type="radio" name="pa-lb" value="count"> Count it on the leaderboards</label></div>' : '') +
      '<div class="prow"><button class="pb" data-padm="editsave">Save it to their account</button><button class="pb ghost" data-padm="edit">Back</button></div>' +
      '<p class="pnote">Their launcher loads it within seconds (a game that is open gets it when they close it). The old copy is kept on the server.</p>');
    PA.edit.fields = fields;
    var find = document.getElementById('pa-find');
    if (find) find.oninput = function () { var q = find.value.trim().toLowerCase(); document.querySelectorAll('#pa-fields label').forEach(function (l) { l.hidden = q && l.getAttribute('data-path').indexOf(q) < 0; }); };
  }, function (e) { paOut(profEsc(e.message || String(e))); });
}
function paEditSave() {
  var E = PA.edit; if (!E) return;
  var rawBox = document.getElementById('pa-raw'), v;
  if (rawBox && rawBox.value !== E.raw) v = rawBox.value;          // edited as text: that wins
  else if (E.obj !== null && typeof E.obj === 'object') {
    var o = JSON.parse(JSON.stringify(E.obj));
    E.fields.forEach(function (f, i) {
      var inp = document.querySelector('[data-pf="' + i + '"]'); if (!inp) return;
      var old = f[1], nv = typeof old === 'boolean' ? inp.checked : typeof old === 'number' ? Number(inp.value) : inp.value;
      if (typeof old === 'number' && !isFinite(nv)) return;
      if (nv !== old) paSetPath(o, f[0], nv);
    });
    v = JSON.stringify(o);
  } else { var one = document.querySelector('[data-pf="0"]'); v = one ? one.value : E.raw; }
  if (v === E.raw) { hubToast('Nothing changed.'); return; }
  var r0 = document.querySelector('input[name="pa-lb"]:checked'), freeze = r0 && r0.value === 'freeze' ? (PA_GAME[E.key] || [0, []])[1] : null;
  window.HGGrapevine.eco.savesAdminPut(E.name, [{ k: E.key, v: v }], freeze).then(function (w) {
    hubToast(w.ok ? 'Saved to ' + E.name + '’s account' + (freeze && freeze.length ? ' (not on the leaderboards)' : '') + '.' : (w.err || 'Could not save it.'));
    if (w.ok) paEditOpen(E.name, E.key);
  }, function (e) { hubToast(e.message || String(e)); });
}
function paLumiAll() {
  var E = PA.edit; if (!E || E.key !== 'lumi_save') return;
  var o = E.obj && typeof E.obj === 'object' ? E.obj : { v: 3, levels: {}, abilities: {} }, lv = o.levels = o.levels || {};
  RB_LUMI.forEach(function (id) { var r = lv[id] || {}; r.best = r.best || 60; r.moths = [true, true, true]; r.sparks = Math.max(r.sparks || 0, 99); r.clears = Math.max(r.clears || 0, 1); lv[id] = r; });
  o.abilities = { double: true, wall: true, dash: true };
  E.raw2 = JSON.stringify(o); var t = document.getElementById('pa-raw'); if (t) { t.value = E.raw2; t.closest('details').open = true; }
  hubToast('Every level is finished in the text below. Press Save to write it.');
}
// ---- leaderboards for one player ----
function paLbTools(name) {
  var prefixes = {}; Object.keys(PA_GAME).forEach(function (k) { PA_GAME[k][1].forEach(function (p) { prefixes[p] = PA_GAME[k][0].replace(/ \(.*\)$/, ''); }); });
  paOut('<b>Leaderboards for ' + profEsc(name) + '</b><div class="prow"><select id="pa-lbp">' + Object.keys(prefixes).map(function (p) { return '<option value="' + p + '">' + profEsc(prefixes[p]) + ' (' + p + ')</option>'; }).join('') + '<option value="">every game</option></select></div>' +
    '<div class="prow"><button class="pb" data-padm="lb" data-op="freeze">Freeze (their game stops counting)</button><button class="pb" data-padm="lb" data-op="unfreeze">Let it count again</button><button class="pb ghost" data-padm="lb" data-op="remove">Remove their places</button></div>');
}
// ---- clicks ----
function paClick(d, t) {
  if (d.padm && d.padm.indexOf('mod:') === 0) { paMod(d.padm.slice(4)); return true; }
  var L = window.HGGrapevine, nm = paName(); PA.name = nm;
  if (d.padm === 'openmenu') { showTab('admin'); return true; }
  if (d.padm === 'tag') { L.eco.tagSet(d.tag, d.on === '1').then(function (r) { hubToast(r.ok ? (d.on === '1' ? 'You wear the tag now.' : 'Tag taken off.') : r.err); profRender(); if (typeof admRender === 'function') setTimeout(admRender, 600); }); return true; }
  if (d.padm === 'admins') { L.eco.permsAdmin('list').then(paAdmins); return true; }
  if (d.padm === 'psave' || d.padm === 'premove') {
    var a = PA.admins && PA.admins.list[+d.i]; if (!a) return true;
    if (d.padm === 'premove' && !confirm(a.name + ' will no longer be an admin. Sure?')) return true;
    var perms = [].slice.call(document.querySelectorAll('[data-pa-i="' + d.i + '"]:checked')).map(function (x) { return x.value; });
    L.eco.permsAdmin(d.padm === 'psave' ? 'set' : 'remove', a.name, perms).then(function (r) { hubToast(r.ok ? 'Done.' : r.err); paAdmins(r.ok ? r : PA.admins); });
    return true;
  }
  if (d.padm === 'plim') {
    var c = PA.admins && PA.admins.list[+d.i]; if (!c) return true;
    var lim = { ban: +(document.getElementById('pa-limb-' + d.i) || {}).value || 0, tacos: +(document.getElementById('pa-limt-' + d.i) || {}).value || 0 };
    L.eco.permsAdmin('limits', c.name, null, null, lim).then(function (r) { hubToast(r.ok ? 'Limits saved for ' + c.name + '.' : r.err); if (r.ok) paAdmins(r); });
    return true;
  }
  if (d.padm === 'pfxb') {
    var b = PA.admins && PA.admins.list[+d.i], inp = document.getElementById('pa-fxb-' + d.i); if (!b || !inp) return true;
    var names = inp.value.split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    L.eco.permsAdmin('fxblock', b.name, null, names).then(function (r) { hubToast(r.ok ? (names.length ? b.name + ' cannot put effects on ' + names.length + (names.length === 1 ? ' person' : ' people') + ' now.' : b.name + ' can put effects on anyone again.') : r.err); if (r.ok) paAdmins(r); });
    return true;
  }
  if (d.padm === 'padd') { var who = (document.getElementById('pa-newadmin').value || '').trim(); if (!who) return true; L.eco.permsAdmin('add', who, ['reports']).then(function (r) { hubToast(r.ok ? who + ' is an admin now (reports only: tick more below).' : r.err); if (r.ok) paAdmins(r); }); return true; }
  if (d.padm === 'reports') { if (typeof reportInbox === 'function') reportInbox(); return true; }
  if (!nm && ['edit', 'lbtools', 'chips', 'editopen', 'editsave', 'lb', 'lumiall'].indexOf(d.padm) >= 0) { hubToast('Type their name first.'); return true; }
  if (d.padm === 'edit') { paEditList(nm); return true; }
  if (d.padm === 'editopen') { paEditOpen(nm, document.getElementById('pa-key').value); return true; }
  if (d.padm === 'editsave') { paEditSave(); return true; }
  if (d.padm === 'lumiall') { paLumiAll(); return true; }
  if (d.padm === 'lbtools') { paLbTools(nm); return true; }
  if (d.padm === 'lb') {
    var pre = document.getElementById('pa-lbp').value;
    if (d.op === 'remove' && !confirm('Remove ' + nm + '’s places' + (pre ? ' in this game' : ' on every board') + '?')) return true;
    L.eco.lbAdmin(d.op, nm, pre).then(function (r) { hubToast(r.ok ? 'Done. Frozen for ' + r.name + ': ' + (r.frozen.join(', ') || 'nothing') : r.err); });
    return true;
  }
  if (d.padm === 'chips') { var n = Math.round(+document.getElementById('pa-n').value || 0); if (!n) return true; L.eco.admin('chips', nm, null, n); hubToast('Gave ' + n + ' casino chips to ' + nm + '.'); return true; }
  return false;
}

// ---- moderation (2026-11-16): serious tools, funny tools, and who is muted or banned right now ----
var PA_MOD_FUN = [['clown', '🤡 Clown', 'A clown nose on their name and their messages'], ['uwu', '💕 UwU', 'Their messages come out uwu-ified'], ['caps', '📢 ALL CAPS', 'Everything they say is shouted'],
  ['backwards', '🔄 Backwards', 'Their messages come out backwards'], ['mime', '🤐 Mime', 'They can only mime'], ['pirate', '🏴‍☠️ Pirate', 'Arr, they talk like a pirate'],
  ['nick', '🏷️ Rename', 'Their name becomes the text in the reason box for a while'], ['bonk', '🔨 Bonk', 'A big BONK on their screen and in #effects'], ['shame', '🔔 Shame', 'The shame bell rings for them in #effects']];
function paModHtml(H) {
  var mins = [[10, '10 minutes'], [60, '1 hour'], [360, '6 hours'], [1440, '1 day'], [4320, '3 days'], [10080, '7 days']];
  return '<h4>Moderation</h4><p class="pnote">Type their exact name. The reason is shown to them (and in #main when you tick the box). Saying the n-word bans by itself: 1 day, then 3 days, then 7, then for good (from the second time the Server says so in #main).</p>' +
    '<div class="prow"><input id="pa-mod-name" maxlength="40" placeholder="Their exact name" autocomplete="off" value="' + profEsc(PA.name || '') + '"><select id="pa-mod-mins">' +
    mins.map(function (m) { return '<option value="' + m[0] + '"' + (m[0] === 60 ? ' selected' : '') + '>' + m[1] + '</option>'; }).join('') + '</select></div>' +
    '<div class="prow"><input id="pa-mod-why" maxlength="200" placeholder="Reason (or the new name, for Rename)" autocomplete="off" style="flex:1"><label class="pnote"><input type="checkbox" id="pa-mod-ann"> say it in #main</label></div>' +
    '<div class="prow">' + (H('moderate') ? '<button class="pb" data-padm="mod:warn">⚠️ Warn</button><button class="pb" data-padm="mod:mute">🔇 Mute</button><button class="pb" data-padm="mod:slow" title="One message every 30 seconds">🐢 Slow mode</button>' : '') +
    (H('ban') || H('permaban') ? '<button class="pb" data-padm="mod:tempban">⏳ Ban for that long</button>' + (H('permaban') ? '<button class="pb warn" data-padm="mod:ban">🔨 Ban for good</button>' : '') + '<button class="pb ghost" data-padm="mod:unban">Unban</button>' : '') +
    (H('moderate') || H('effects') ? '<button class="pb ghost" data-padm="mod:clear">Lift effects</button>' : '') + '</div>' +
    (H('effects') ? '<p class="pnote" style="margin-top:8px">For fun (they last as long as the time above):</p><div class="prow pafun">' + PA_MOD_FUN.map(function (f) { return '<button class="pb" data-padm="mod:' + f[0] + '" title="' + profEsc(f[2]) + '">' + f[1] + '</button>'; }).join('') + '</div>' : '') +
    '<div class="prow"><button class="pb ghost" data-padm="mod:list">Who is muted or banned now</button></div><div id="pa-modout" class="pnote" style="white-space:pre-wrap;margin:6px 0 0"></div>';
}
function paMod(op) {
  var L = window.HGGrapevine, out = document.getElementById('pa-modout'), v = function (id) { var e = document.getElementById(id); return e ? e.value : ''; };
  var name = (v('pa-mod-name') || paName()).trim(), why = v('pa-mod-why').trim(), mins = +v('pa-mod-mins') || 60, ann = !!(document.getElementById('pa-mod-ann') || {}).checked;
  var say = function (t) { if (out) out.textContent = t; };
  if (op === 'list') {
    say('Loading...');
    return L.eco.mod('list').then(function (r) {
      if (!r.ok) return say(r.err || 'Could not load it.');
      var fx = r.fx.map(function (x) { var k = []; if (x.e.mute) k.push('muted'); if (x.e.slow) k.push('slow mode'); if (x.e.nick) k.push('renamed "' + x.e.nick.text + '"'); for (var f in (x.e.fx || {})) k.push(f); return x.name + ': ' + k.join(', '); });
      var bans = r.bans.map(function (b) { return b.name + ': ' + (b.until ? 'banned until ' + hgTime(b.until) : 'banned for good') + (b.reason ? ' (' + b.reason + ')' : ''); });
      say((fx.length ? 'Effects:\n' + fx.join('\n') : 'Nobody is muted or under an effect.') + '\n\n' + (bans.length ? 'Bans:\n' + bans.join('\n') : 'Nobody is banned.'));
    });
  }
  if (!name) return say('Type their exact name first.');
  if ((op === 'ban' || op === 'tempban') && !confirm((op === 'ban' ? 'Ban ' + name + ' for good' : 'Ban ' + name + ' for ' + document.getElementById('pa-mod-mins').selectedOptions[0].text) + (why ? ' (' + why + ')' : '') + '?')) return;
  if (op === 'nick' && !why) return say('Type the new name in the reason box.');
  say('...');
  L.eco.mod(op, name, { mins: mins, secs: 30, text: why, announce: ann }).then(function (r) {
    if (r.ok && op !== 'list' && typeof admLook === 'function' && !document.getElementById('view-admin').hidden) admLook();
    say(r.ok ? 'Done: ' + ({ warn: 'warned' + (r.n ? ' (warning number ' + r.n + ')' : ''), clearwarns: 'warnings cleared', mute: 'muted', slow: 'slow mode on', tempban: 'banned', ban: 'banned for good', unban: 'unbanned', clear: 'effects lifted', bonk: 'bonked', shame: 'shamed', nick: 'renamed' }[op] || op + ' on') + ' (' + (r.name || name) + ').' : (r.err || 'That did not work.'));
  }).catch(function (e) { say(String(e && e.message || e)); });
}
// what a player sees from the admins, anywhere in the launcher (in a game too)
function modMount() {
  var L = window.HGGrapevine; if (!L || modMount.done) return; modMount.done = true;
  L.on('modNotice', function (m) {
    var ico = { warn: '⚠️', mute: '🔇', slow: '🐢', fun: '🎭', clear: '✅', report: '📨' }[m.kind] || '📣';
    if (m.kind === 'fun' || m.kind === 'clear') return hubToast(ico + ' ' + m.text);
    var box = document.createElement('div'); box.className = 'hubmodbox';
    box.innerHTML = '<div class="hubmodcard"><div class="ico">' + ico + '</div><b>' + (m.kind === 'warn' ? 'A warning from the admins' + (m.n > 1 ? ' (number ' + m.n + ')' : '') : m.kind === 'mute' ? 'You are muted' : m.kind === 'report' ? 'About your report' : 'From the admins') + '</b><p>' + profEsc(m.text || '') + '</p>' + (m.late && m.at ? '<p class="pnote">Sent ' + hgTime(m.at) + (m.by ? ' by ' + profEsc(m.by) : '') + ', while you were away.</p>' : (m.kind === 'warn' ? '<p class="pnote">Warnings stay on your record. More of them lead to mutes and bans. See &#128220; Rules.</p>' : '')) + '<button type="button">OK</button></div>';
    box.querySelector('button').onclick = function () { box.remove(); };
    document.body.appendChild(box);
  });
  L.on('modFx', function (m) {
    var el = document.createElement('div'); el.className = 'hubmodfx ' + (m.fx === 'shame' ? 'shame' : 'bonk');
    el.innerHTML = m.fx === 'shame' ? '<span>🔔</span><b>SHAME</b><span>🔔</span>' : '<span class="hammer">🔨</span><b>BONK</b>';
    document.body.appendChild(el); setTimeout(function () { el.remove(); }, m.fx === 'shame' ? 3600 : 1800);
    if (m.fx === 'bonk') { document.body.classList.add('hubbonked'); setTimeout(function () { document.body.classList.remove('hubbonked'); }, 500); }
  });
}
(function modWait() { if (window.HGGrapevine) modMount(); else setTimeout(modWait, 1000); })();
