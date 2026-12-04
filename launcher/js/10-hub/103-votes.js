// ===== Likes and dislikes on games (2026-12-03): one vote per player per game, totals on every card =====
// The server keeps the votes (handlers/45-perks.js: gameVote, votesGet). Shown only when it says it has them ('votes'
// in the welcome feats). A game's key is its name without a version number, so a new version keeps its votes.
var VOTES = { at: 0, busy: false };
function voteKey(g) { return String(g.name || '').replace(/<[^>]+>/g, '').replace(/\s+v?\d+(\.\d+)*\s*(beta|alpha)?$/i, '').replace(/[^A-Za-z0-9 .,&'!:()\/+-]/g, '').trim().slice(0, 48); }
function voteFmt(n) { return n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1) + 'k' : String(n); }
function votesOn() { var L = window.HGGrapevine; return !!(L && L.has && L.has('votes')); }
function votesDecorate() {
  var L = window.HGGrapevine, on = votesOn(), v = on && L.votes.state();
  [].forEach.call(document.querySelectorAll('#grid .game, #grid-mini .game, #grid-ext .game'), function (b) {
    var g = GAMES.filter(function (x) { return x.dir === b.dataset.dir; })[0], info = b.querySelector('.info'); if (!g || !info) return;
    var box = b.querySelector('.gvote');
    if (!on) { if (box) box.remove(); return; }
    var k = voteKey(g); if (!k) return;
    if (!box) {
      box = document.createElement('div'); box.className = 'gvote';
      box.innerHTML = '<span role="button" class="gv-up" title="I like this game">&#128077; <b></b></span><span role="button" class="gv-down" title="Not for me">&#128078; <b></b></span>';
      box.onclick = function (e) {
        e.stopPropagation(); e.preventDefault();
        var t = e.target.closest('.gv-up, .gv-down'); if (!t || VOTES.busy) return;
        var cur = (L.votes.state() && L.votes.state().mine[k]) || 0, want = t.classList.contains('gv-up') ? 1 : -1;
        VOTES.busy = true;
        L.votes.vote(k, cur === want ? 0 : want).then(function (m) { if (m && m.err && typeof hubToast === 'function') hubToast(m.err); })
          .catch(function () {}).then(function () { VOTES.busy = false; votesDecorate(); });
      };
      info.appendChild(box);
    }
    var t = (v && v.totals && v.totals[k]) || [0, 0], mine = (v && v.mine && v.mine[k]) || 0;
    box.querySelector('.gv-up b').textContent = voteFmt(t[0]); box.querySelector('.gv-down b').textContent = voteFmt(t[1]);
    box.querySelector('.gv-up').classList.toggle('on', mine > 0); box.querySelector('.gv-down').classList.toggle('on', mine < 0);
  });
}
function votesLoad(force) {
  if (!votesOn() || document.hidden) return;
  if (!force && Date.now() - VOTES.at < 300000) return;
  VOTES.at = Date.now();
  window.HGGrapevine.votes.get().catch(function () {});
}
function votesMount() {
  var L = window.HGGrapevine; if (!L || !L.on || votesMount.done) return; votesMount.done = true;
  L.on('votes', function () { try { votesDecorate(); } catch (e) {} });
  L.on('change', function () { votesLoad(false); try { votesDecorate(); } catch (e) {} });
  setInterval(function () { votesLoad(false); }, 60000);
  votesLoad(true);
}
// cards are drawn by render(), Grapevine arrives through profMount() (020 piece): hook both (by name, never a kept reference)
(function () {
  var r0 = render;
  render = function () { var r = r0.apply(this, arguments); try { votesDecorate(); } catch (e) {} return r; };
  var m0 = profMount;
  profMount = function () { var r = m0.apply(this, arguments); try { votesMount(); } catch (e) {} return r; };
})();
