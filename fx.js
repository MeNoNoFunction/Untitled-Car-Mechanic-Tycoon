/* Visual effects (particles, floating text, shake) and a tiny WebAudio synth (no audio files needed). */
(function (G) {
  'use strict';
  const { U, bus } = G;
  const FX = {}; let cv, ctx, parts = [], W = 0, H = 0, running = false;

  FX.init = () => {
    cv = U.h('canvas#fx'); document.body.appendChild(cv); ctx = cv.getContext('2d');
    const rs = () => { const d = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; cv.style.width = W + 'px'; cv.style.height = H + 'px'; ctx.setTransform(d, 0, 0, d, 0, 0); };
    rs(); addEventListener('resize', rs);
  };
  const on = () => G.S && G.S.settings.particles && !G.S.settings.reduce;
  const start = () => { if (running) return; running = true; let last = performance.now(); const f = (n) => { const dt = Math.min(0.05, (n - last) / 1000); last = n; step(dt); if (parts.length) requestAnimationFrame(f); else { running = false; ctx.clearRect(0, 0, W, H); } }; requestAnimationFrame(f); };
  const step = (dt) => {
    ctx.clearRect(0, 0, W, H);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
      p.vy += p.g * dt; p.vx *= (1 - p.drag * dt); p.vy *= (1 - p.drag * dt); p.px = p.x; p.py = p.y; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      const a = Math.max(0, Math.min(1, p.life / p.max)); ctx.globalAlpha = p.fade ? a : 1;
      if (p.kind === 'spark') { ctx.strokeStyle = p.c; ctx.lineWidth = p.s; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(p.px, p.py); ctx.lineTo(p.x, p.y); ctx.stroke(); }
      else if (p.kind === 'smoke') { const r = p.s * (1 + (1 - a) * 2.2); const gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); gr.addColorStop(0, p.c); gr.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = gr; ctx.globalAlpha = a * 0.5; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.3); ctx.fill(); }
      else if (p.kind === 'confetti') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore(); }
      else if (p.kind === 'coin') { ctx.save(); ctx.translate(p.x, p.y); ctx.scale(Math.abs(Math.cos(p.rot)), 1); ctx.fillStyle = '#ffd24a'; ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, p.s, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.restore(); }
      else if (p.kind === 'glow') { const r = p.s * (0.6 + 0.8 * (1 - a)); const gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); gr.addColorStop(0, p.c); gr.addColorStop(1, 'rgba(0,0,0,0)'); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = gr; ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.3); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
      else if (p.kind === 'ring') { const r = p.s * (1 - a) + 4; ctx.strokeStyle = p.c; ctx.lineWidth = 3 * a + 1; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.3); ctx.stroke(); }
    }
    ctx.globalAlpha = 1;
  };
  const add = (o) => { if (parts.length > 700) parts.splice(0, 60); parts.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, life: 1, max: 1, s: 2, c: '#fff', rot: 0, vr: 0, fade: true, kind: 'spark' }, o, { max: o.life || 1 })); start(); };

  FX.sparks = (x, y, n, o) => { if (!on()) return; o = o || {}; n = n || 14; for (let i = 0; i < n; i++) { const a = U.rand(-Math.PI * 0.95, -Math.PI * 0.05) + (o.dir || 0), sp = U.rand(120, 420) * (o.power || 1); add({ kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 900, drag: 1.2, life: U.rand(0.25, 0.7), s: U.rand(1.2, 2.6), c: U.pick(o.colors || ['#ffd36b', '#ff9a3c', '#fff1b8', '#ff6a1f']) }); } add({ kind: 'glow', x, y, s: 40 * (o.power || 1), life: 0.18, c: 'rgba(255,190,90,.9)' }); };
  FX.weld = (x, y) => { if (!on()) return; for (let i = 0; i < 26; i++) { const a = U.rand(0, 6.28), sp = U.rand(60, 300); add({ kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80, g: 700, drag: 1.4, life: U.rand(0.3, 0.8), s: U.rand(1, 2.4), c: U.pick(['#9fe8ff', '#ffffff', '#ffd36b']) }); } add({ kind: 'glow', x, y, s: 60, life: 0.35, c: 'rgba(150,230,255,.9)' }); add({ kind: 'ring', x, y, s: 60, life: 0.45, c: 'rgba(150,230,255,.8)' }); };
  FX.smoke = (x, y, n, c) => { if (!on()) return; for (let i = 0; i < (n || 6); i++) add({ kind: 'smoke', x: x + U.rand(-6, 6), y, vx: U.rand(-60, 20), vy: U.rand(-50, -10), drag: 1.2, g: -20, life: U.rand(0.8, 1.6), s: U.rand(14, 26), c: c || 'rgba(200,200,205,.8)' }); };
  FX.flame = (x, y, dir) => { if (!on()) return; for (let i = 0; i < 6; i++) add({ kind: 'glow', x, y: y + U.rand(-4, 4), vx: (dir || -1) * U.rand(160, 360), vy: U.rand(-30, 30), drag: 3, life: U.rand(0.15, 0.32), s: U.rand(12, 22), c: U.pick(['rgba(255,150,40,.9)', 'rgba(255,220,100,.9)', 'rgba(255,80,30,.8)']) }); };
  FX.confetti = (x, y, n) => { if (!on()) return; for (let i = 0; i < (n || 90); i++) { const a = U.rand(-Math.PI, 0), sp = U.rand(200, 760); add({ kind: 'confetti', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 640, drag: 0.9, life: U.rand(1.4, 2.6), s: U.rand(6, 11), vr: U.rand(-9, 9), c: U.pick(['#ff4d6d', '#ffd24a', '#4ade80', '#38bdf8', '#c084fc', '#fb923c']) }); } };
  FX.coins = (x, y, n, tx, ty) => { if (!on()) return; for (let i = 0; i < (n || 8); i++) { const a = U.rand(-Math.PI * 0.9, -Math.PI * 0.1), sp = U.rand(160, 420); add({ kind: 'coin', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 1100, drag: 0.4, life: U.rand(0.8, 1.2), s: U.rand(5, 8), vr: U.rand(8, 16) }); } };
  FX.ring = (x, y, c, s) => { if (!on()) return; add({ kind: 'ring', x, y, s: s || 70, life: 0.5, c: c || 'rgba(255,200,90,.9)' }); };
  FX.burstAt = (el, kind) => { if (!el) return; const r = el.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; if (kind === 'weld') FX.weld(x, y); else if (kind === 'confetti') FX.confetti(x, y); else FX.sparks(x, y, 18); };

  // floating text (DOM)
  FX.float = (x, y, text, cls) => {
    const el = U.h('div.floater' + (cls ? '.' + cls : ''), { text }); el.style.left = x + 'px'; el.style.top = y + 'px'; document.body.appendChild(el);
    el.style.setProperty('--dx', U.rand(-24, 24) + 'px'); setTimeout(() => el.remove(), 1200);
  };
  FX.shake = (el, power) => { if (!G.S || !G.S.settings.shake || G.S.settings.reduce) return; el = el || document.getElementById('app'); if (!el) return; el.style.setProperty('--sh', (power || 4) + 'px'); el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); };
  FX.flash = (el, cls) => { if (!el) return; el.classList.remove(cls || 'flash'); void el.offsetWidth; el.classList.add(cls || 'flash'); };
  G.FX = FX;

  /* ---------------- audio ---------------- */
  const A = {}; let ac, master, engine = null;
  A.ensure = () => {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.connect(ac.destination); } catch (e) { return false; } }
    if (ac.state === 'suspended') ac.resume(); A.volume(); return true;
  };
  A.volume = () => { if (master && G.S) master.gain.value = G.S.settings.sfx ? G.S.settings.vol * 0.6 : 0; };
  const env = (g, t, a, d, peak) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  const tone = (f, dur, type, peak, when, slide) => { if (!ac) return; const t = ac.currentTime + (when || 0); const o = ac.createOscillator(), g = ac.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur); env(g, t, 0.005, dur, peak || 0.3); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05); };
  const noise = (dur, peak, when, hp, lp) => { if (!ac) return; const t = ac.currentTime + (when || 0); const len = Math.floor(ac.sampleRate * dur); const b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len); const s = ac.createBufferSource(); s.buffer = b; const g = ac.createGain(); env(g, t, 0.002, dur, peak || 0.3); let n = s; if (hp) { const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; n.connect(f); n = f; } if (lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; n.connect(f); n = f; } n.connect(g); g.connect(master); s.start(t); };
  const SFX = {
    click: () => tone(520, 0.05, 'square', 0.12),
    work: (c) => { noise(0.06, c ? 0.4 : 0.22, 0, 1800, 9000); tone(c ? 180 : 140, 0.08, 'triangle', 0.25, 0, 70); if (c) tone(1200, 0.12, 'sine', 0.15, 0.02, 1800); },
    wrench: () => { noise(0.05, 0.2, 0, 2500); tone(900, 0.04, 'square', 0.1); tone(700, 0.04, 'square', 0.1, 0.05); },
    install: () => { noise(0.09, 0.3, 0, 600, 5000); tone(110, 0.14, 'sawtooth', 0.22, 0, 55); tone(1400, 0.06, 'square', 0.1, 0.08); },
    buy: () => { tone(660, 0.08, 'square', 0.14); tone(990, 0.12, 'square', 0.14, 0.07); },
    cash: () => { tone(1320, 0.09, 'sine', 0.22); tone(1760, 0.18, 'sine', 0.22, 0.08); noise(0.04, 0.08, 0.05, 6000); },
    spray: () => noise(0.5, 0.18, 0, 3000, 11000),
    deny: () => { tone(160, 0.18, 'sawtooth', 0.2, 0, 110); tone(120, 0.18, 'sawtooth', 0.2, 0.12, 90); },
    levelup: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.28, 'triangle', 0.22, i * 0.09)); },
    achievement: () => { [880, 1175, 1568].forEach((f, i) => tone(f, 0.22, 'sine', 0.2, i * 0.08)); },
    beep: () => tone(880, 0.12, 'square', 0.18),
    go: () => tone(1320, 0.3, 'square', 0.2),
    tick: () => tone(300, 0.03, 'square', 0.06)
  };
  A.play = (n, a) => { if (!G.S || !G.S.settings.sfx) return; if (!A.ensure()) return; const f = SFX[n]; if (f) f(a); };
  // engine rev synth for dyno / races
  A.engineStart = (kind) => {
    if (!A.ensure() || !G.S.settings.sfx) return; A.engineStop();
    const o1 = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
    o1.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = 0.0001; o1.connect(f); o2.connect(f); f.connect(g); g.connect(master); o1.start(); o2.start();
    g.gain.exponentialRampToValueAtTime(0.22, ac.currentTime + 0.15); engine = { o1, o2, g, f, kind };
  };
  A.engineRpm = (rpm, load) => { if (!engine) return; const hz = rpm / 60 * 2; const t = ac.currentTime; engine.o1.frequency.setTargetAtTime(hz, t, 0.03); engine.o2.frequency.setTargetAtTime(hz * 0.5, t, 0.03); engine.f.frequency.setTargetAtTime(500 + rpm * 0.35, t, 0.05); engine.g.gain.setTargetAtTime(0.12 + 0.14 * (load || 0.5), t, 0.05); };
  A.engineStop = () => { if (!engine) return; const e = engine; engine = null; e.g.gain.setTargetAtTime(0.0001, ac.currentTime, 0.08); setTimeout(() => { try { e.o1.stop(); e.o2.stop(); } catch (x) { } }, 400); };
  G.Audio = A;
  bus.on('sfx', (n) => A.play(n));
  bus.on('deny', () => A.play('deny'));
})(window.G);
