// ===== The move to the new server is required (2026-12-03) =====
// A signed-in account still on the old server gets a box over the front page it cannot close: the only way on is
// "Move now", which opens Grapevine's moving screen (gv/ui.js move()). Never over a running game; back if a move fails.
(function () {
  var css = '#hg-movenag{position:fixed;inset:0;z-index:99990;background:rgba(6,6,10,.82);display:flex;align-items:center;justify-content:center}' +
    '#hg-movenag .mn-box{width:min(440px,92vw);background:#16161c;color:#eee;border:1px solid #f5a623;border-radius:10px;padding:22px 22px 18px;box-shadow:0 20px 60px rgba(0,0,0,.6);font-family:system-ui,sans-serif;text-align:center}' +
    '#hg-movenag h2{margin:0 0 10px;font-size:18px;color:#f5a623}' +
    '#hg-movenag p{margin:0 0 16px;font-size:14px;line-height:1.45;color:#ccc}' +
    '#hg-movenag button{background:#f5a623;color:#111;border:0;border-radius:6px;padding:10px 22px;font-size:15px;font-weight:700;cursor:pointer}';
  function need() {
    var L = window.HGGrapevine;
    return !!(L && L.move && L.move.available() && window.HGGrapevineUI && window.HGGrapevineUI.move);
  }
  function check() {
    var el = document.getElementById('hg-movenag');
    var show = need() && !document.getElementById('mv-screen') && !document.documentElement.classList.contains('playing');
    if (!show) { if (el) el.remove(); return; }
    if (el) return;
    if (!document.getElementById('hg-movenag-css')) { var s = document.createElement('style'); s.id = 'hg-movenag-css'; s.textContent = css; document.head.appendChild(s); }
    el = document.createElement('div'); el.id = 'hg-movenag'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-modal', 'true');
    el.innerHTML = '<div class="mn-box"><h2>Time to move servers</h2>' +
      '<p>Taco Games has its own server now, and the old one is going away. Move your account to keep playing: your saves, tacos, shop items, friends and chats all come with you. It takes about a minute.</p>' +
      '<button type="button" id="hg-movenag-go">Move now</button></div>';
    document.body.appendChild(el);
    document.getElementById('hg-movenag-go').onclick = function () { el.remove(); window.HGGrapevineUI.move(); };
  }
  window.hgMoveNagCheck = check;
  loadGV().then(function (L) { if (L && L.on) { L.on('change', check); L.on('moved', check); } check(); }, function () {});
  setInterval(check, 3000);
})();
