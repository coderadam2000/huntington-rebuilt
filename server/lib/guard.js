'use strict';
// Copied verbatim from gv/app.html (GUARD): the server and the Grapevine tab must judge text identically.
const GUARD = (() => {
  const MAP = { '1': 'i', '!': 'i', '|': 'i', '¡': 'i', 'і': 'i', 'ı': 'i', 'ї': 'i', '3': 'e', 'е': 'e', 'є': 'e', 'ё': 'e', '4': 'a', '@': 'a', 'а': 'a',
    '9': 'g', '6': 'g', 'ɡ': 'g', 'ԍ': 'g', 'ġ': 'g', 'п': 'n', 'ո': 'n', 'η': 'n', 'г': 'r', 'ʀ': 'r', '$': 's', '5': 's', 'ѕ': 's', 'у': 'y', 'ү': 'y' };
  const INVIS = /[­͏؜ᅟᅠ឴឵᠎​-‏‪-‮⁠-⁯﻿]/;
  // one output character per UTF-16 unit, so a match's position is its position in the original text
  function fold(t) {
    let o = '';
    for (let i = 0; i < t.length;) {
      const cp = t.codePointAt(i), w = cp > 0xffff ? 2 : 1, ch = String.fromCodePoint(cp);
      let c = '\u0001';
      if (!INVIS.test(ch)) {
        const l = ch.toLowerCase();
        c = MAP[l] || l.normalize('NFKD').charAt(0) || l;
        c = MAP[c] || c;
        if (c.length !== 1 || c.charCodeAt(0) > 0xffff) c = '\u0001';
      }
      o += c + (w === 2 ? '\u0001' : ''); i += w;
    }
    return o;
  }
  const S = '[^a-z]{0,3}';
  const WORD = new RegExp(`(?<![a-z])n${S}[iy]+${S}(?:g${S}){2,}(?!l|ard)(?:e+${S}r+|a+h?|uh|r)?(?:${S}[sz])?`, 'g');
  const NAME = /(?<!s)n[iy]+g{2,}(?!l)/;
  const has = t => { WORD.lastIndex = 0; return WORD.test(fold(String(t || ''))); };
  const badName = n => { const f = fold(String(n || '')).replace(/[^a-z]/g, ''); return NAME.test(f) || has(n); };
  function mask(t) {
    t = String(t ?? ''); if (!t) return t;
    const f = fold(t); let out = '', at = 0, m; WORD.lastIndex = 0;
    while ((m = WORD.exec(f))) { out += t.slice(at, m.index) + '*'.repeat(m[0].length); at = m.index + m[0].length; if (!m[0].length) WORD.lastIndex++; }
    return at ? out + t.slice(at) : t;
  }
  // ---- spam heat ----
  const norm = t => String(t || '').toLowerCase().normalize('NFKC').replace(/\s+/g, ' ').replace(/(.)\1{2,}/gu, '$1$1').trim();
  const bigrams = t => { const b = new Map(); for (let i = 0; i < t.length - 1; i++) { const k = t.slice(i, i + 2); b.set(k, (b.get(k) || 0) + 1); } return b; };
  function similar(a, b) {
    if (a === b) return true;
    if (a.length < 4 || b.length < 4) return false;
    if (a.length > 60 && b.length > 60) {      // long messages: compare word pairs (any two English paragraphs share most letter pairs)
      const wp = t => { const w = t.split(' '), m = new Set(); for (let i = 0; i < w.length - 1; i++) m.add(w[i] + ' ' + w[i + 1]); return m; };
      const P = wp(a), Q = wp(b); let k = 0; for (const x of P) if (Q.has(x)) k++;
      return k / Math.max(1, Math.min(P.size, Q.size)) >= 0.6;
    }
    const A = bigrams(a), B = bigrams(b); let n = 0;
    for (const [k, v] of A) n += Math.min(v, B.get(k) || 0);
    return 2 * n / (a.length - 1 + b.length - 1) >= 0.8;
  }
  const gap = h => h < 1.5 ? 0 : Math.min(60000, Math.round(700 * Math.pow(1.6, h - 1.5)));
  // st: per-account state, kept by the caller. Returns 0 (send it) or the milliseconds to wait. commit=false only asks.
  function spam(st, text, now, commit = true) {
    const heat = Math.max(0, (st.heat || 0) - (now - (st.at || now)) / 6000);
    const t = norm(text), last = (st.last || []).filter(x => x.at > now - 120000);
    const isSim = last.some(x => similar(x.t, t)), isShort = [...t.replace(/[\s\p{P}]/gu, '')].length <= 3;
    const spammy = isSim || isShort;
    let wait = 0, h = heat;
    if (spammy && now < (st.nextAt || 0)) { wait = st.nextAt - now; h = Math.min(heat + 0.5, 12); }
    else if (spammy) h = Math.min(heat + (isSim ? 1 : 0.6), 12);
    // walls of text: a long message is fine, but more than ~3000 characters a minute is pasting, not talking
    const vol = (st.vol || []).filter(x => x.at > now - 60000), chars = vol.reduce((n, x) => n + x.n, 0) + t.length;
    if (t.length > 280 && chars > 3000) { wait = Math.max(wait, 5000, (vol[0] ? vol[0].at + 60000 - now : 0)); h = Math.min(h + 1, 12); }
    if (!commit) return wait;
    if (!wait) { vol.push({ n: t.length, at: now }); st.vol = vol.slice(-20); }
    st.heat = h; st.at = now;
    if (wait) { st.nextAt = Math.max(st.nextAt || 0, now + gap(h), now + wait); return st.nextAt - now; }
    if (spammy) st.nextAt = now + gap(h);
    last.push({ t, at: now }); if (last.length > 8) last.shift(); st.last = last;
    return 0;
  }
  // tidy: what a message may look like, applied by the server before it is stored (the client shows the same). A character
  // repeated past 6 times is cut to 6 ("!!!!!!!!!!!" -> "!!!!!!"), a short chunk repeated past 4 times to 4 ("lollollollollol",
  // emoji walls), no more than one blank line in a row, at most 12 lines (the rest joins the last line), runs of spaces to 3.
  function tidy(text) {
    let t = String(text || '');
    t = t.replace(/(.)\1{6,}/gsu, (m, c) => c.repeat(6));
    t = t.replace(/(.{2,24}?)\1{4,}/gsu, (m, c) => c.repeat(4));
    t = t.replace(/[ \t]{4,}/g, '   ').replace(/\n[ \t]*\n(?:[ \t]*\n)+/g, '\n\n');
    const lines = t.split('\n'); if (lines.length > 12) t = lines.slice(0, 11).join('\n') + '\n' + lines.slice(11).map(l => l.trim()).filter(Boolean).join(' ');
    return t;
  }
  return { has, badName, mask, spam, fold, tidy };
})();
module.exports = GUARD;
