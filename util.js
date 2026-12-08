/* Core utilities. Everything lives under the global namespace `G`. */
window.G = window.G || {};
(function (G) {
  'use strict';
  const U = {};

  U.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.rand = (a, b) => a + Math.random() * (b - a);
  U.randInt = (a, b) => Math.floor(U.rand(a, b + 1));
  U.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  U.chance = (p) => Math.random() < p;
  U.uid = () => Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 8);
  U.smooth = (t) => t * t * (3 - 2 * t);
  U.easeOut = (t) => 1 - Math.pow(1 - t, 3);
  U.easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  U.weighted = (items, wfn) => {
    let total = 0; const ws = items.map(i => { const w = Math.max(0, wfn(i)); total += w; return w; });
    if (total <= 0) return items[0];
    let r = Math.random() * total;
    for (let i = 0; i < items.length; i++) { r -= ws[i]; if (r <= 0) return items[i]; }
    return items[items.length - 1];
  };
  // deterministic RNG (mulberry32)
  U.rng = (seed) => { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  U.hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

  /* ---------- number formatting ---------- */
  const SUF = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi'];
  U.num = (n, d = 0) => (Math.abs(n) < 1e6 ? Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) : U.big(n));
  U.big = (n) => {
    const a = Math.abs(n); if (a < 1000) return String(Math.round(n));
    const e = Math.min(SUF.length - 1, Math.floor(Math.log10(a) / 3));
    const v = n / Math.pow(1000, e);
    return v.toFixed(Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2) + SUF[e];
  };
  U.money = (n, short) => {
    const neg = n < 0; const a = Math.abs(n);
    const s = (short || a >= 1e6) ? '$' + U.big(a) : '$' + Math.round(a).toLocaleString('en-US');
    return neg ? '-' + s : s;
  };
  U.moneyD = (n) => '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  U.pct = (v, d = 0) => (v * 100).toFixed(d) + '%';
  U.time = (s) => {
    s = Math.max(0, Math.round(s));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
    if (m > 0) return `${m}m ${String(x).padStart(2, '0')}s`;
    return `${x}s`;
  };
  U.clock = (s) => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}`; };
  U.cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  /* ---------- colour helpers ---------- */
  U.hex2rgb = (h) => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  U.rgb2hex = (r, g, b) => '#' + [r, g, b].map(v => Math.round(U.clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
  U.shade = (hex, amt) => { // amt -1..1 (neg darkens, pos lightens)
    const [r, g, b] = U.hex2rgb(hex);
    return amt >= 0 ? U.rgb2hex(r + (255 - r) * amt, g + (255 - g) * amt, b + (255 - b) * amt) : U.rgb2hex(r * (1 + amt), g * (1 + amt), b * (1 + amt));
  };
  U.mix = (a, b, t) => { const A = U.hex2rgb(a), B = U.hex2rgb(b); return U.rgb2hex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); };
  U.rgba = (hex, a) => { const [r, g, b] = U.hex2rgb(hex); return `rgba(${r},${g},${b},${a})`; };
  U.luma = (hex) => { const [r, g, b] = U.hex2rgb(hex); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };

  /* ---------- DOM helpers ---------- */
  U.$ = (s, r) => (r || document).querySelector(s);
  U.$$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  U.esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // h('div.cls#id', {attr:..., onclick:fn, html:'..'}, child|string|array ...)
  U.h = (sel, attrs, ...kids) => {
    const m = /^([a-z0-9]+)?((?:[.#][\w-]+)*)$/i.exec(sel) || [];
    const el = document.createElement(m[1] || 'div');
    (m[2] || '').replace(/([.#])([\w-]+)/g, (_, t, n) => { if (t === '.') el.classList.add(n); else el.id = n; });
    if (attrs && typeof attrs === 'object' && !(attrs instanceof Node) && !Array.isArray(attrs)) {
      for (const k in attrs) {
        const v = attrs[k]; if (v == null || v === false) continue;
        if (k === 'html') el.innerHTML = v;
        else if (k === 'text') el.textContent = v;
        else if (k === 'style' && typeof v === 'object') { for (const sk in v) { if (sk.startsWith('--')) el.style.setProperty(sk, v[sk]); else el.style[sk] = v[sk]; } }
        else if (k === 'class') v.split(' ').forEach(c => c && el.classList.add(c));
        else if (k === 'data') for (const d in v) el.dataset[d] = v[d];
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else el.setAttribute(k, v === true ? '' : v);
      }
    } else if (attrs != null) kids.unshift(attrs);
    const add = (k) => { if (k == null || k === false) return; if (Array.isArray(k)) k.forEach(add); else el.appendChild(k instanceof Node ? k : document.createTextNode(String(k))); };
    kids.forEach(add);
    return el;
  };
  U.clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };
  U.debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  U.raf = (fn) => { let q = false; return (...a) => { if (q) return; q = true; requestAnimationFrame(() => { q = false; fn(...a); }); }; };
  U.tween = (from, to, ms, onUpdate, ease) => {
    const t0 = performance.now(); const e = ease || U.easeOut; let stop = false;
    const step = (now) => { if (stop) return; const t = Math.min(1, (now - t0) / ms); onUpdate(U.lerp(from, to, e(t)), t); if (t < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step); return () => { stop = true; };
  };

  G.U = U;

  /* ---------- tiny event bus ---------- */
  const handlers = {};
  G.bus = {
    on(evt, fn) { (handlers[evt] = handlers[evt] || []).push(fn); return () => { handlers[evt] = handlers[evt].filter(f => f !== fn); }; },
    emit(evt, data) { (handlers[evt] || []).slice().forEach(fn => { try { fn(data); } catch (e) { console.error('[bus]', evt, e); } }); }
  };
})(window.G);
