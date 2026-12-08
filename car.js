/* Layered side-profile car renderer (pure SVG, generated from data).
   Every visual part lives in its own <g data-slot="..."> layer, so parts can be swapped, highlighted or animated
   independently. Body silhouette is generated from the vehicle's `style` preset + `shape` overrides. */
(function (G) {
  'use strict';
  const { U, Data: D } = G;
  const CR = {};
  let counter = 0;
  const CAL = { red: '#e11d2e', yellow: '#ffd60a', blue: '#2f6bff', orange: '#ff7a00', gold: '#d4a017', silver: '#c5ccd6', black: '#1a1b1f' };
  const f = (n) => (Math.round(n * 10) / 10);
  const pt = (x, y) => f(x) + ' ' + f(y);

  /* ---------------- paint & wrap ---------------- */
  function paintDefs(id, hex, finish) {
    const top = U.shade(hex, finish === 'matte' ? 0.06 : 0.22), bot = U.shade(hex, finish === 'candy' ? -0.5 : -0.32);
    let stops;
    if (finish === 'chrome') {
      const t = (a) => U.mix('#e9eef5', hex, a);
      stops = [[0, t(0.1)], [0.32, t(0.45)], [0.46, '#ffffff'], [0.5, U.shade(hex, -0.55)], [0.62, t(0.7)], [0.8, U.shade(hex, -0.25)], [1, U.shade(hex, -0.5)]];
    } else if (finish === 'pearl') stops = [[0, U.mix(hex, '#ffffff', 0.45)], [0.45, hex], [1, U.mix(hex, '#7a5cff', 0.4)]];
    else if (finish === 'matte') stops = [[0, top], [0.5, hex], [1, bot]];
    else stops = [[0, top], [0.38, hex], [0.75, U.shade(hex, -0.12)], [1, bot]];
    return `<linearGradient id="pg${id}" x1="0" y1="0" x2="0" y2="1">${stops.map(s => `<stop offset="${s[0]}" stop-color="${s[1]}"/>`).join('')}</linearGradient>
      <pattern id="fl${id}" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".6" fill="#fff" opacity=".5"/><circle cx="4" cy="4" r=".5" fill="#fff" opacity=".35"/><circle cx="4.5" cy="1.5" r=".4" fill="#000" opacity=".25"/></pattern>`;
  }
  function wrapDefs(id, w) {
    const k = w.kind, a = w.c1, b = w.c2; const rnd = U.rng(U.hash(k));
    if (k === 'carbon') return `<pattern id="wp${id}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="${a}"/><rect width="4" height="4" fill="${b}"/><rect x="4" y="4" width="4" height="4" fill="${b}"/></pattern>`;
    if (k === 'hex') return `<pattern id="wp${id}" width="14" height="12.1" patternUnits="userSpaceOnUse"><rect width="14" height="12.1" fill="${a}"/><path d="M3.5 0 L10.5 0 L14 6 L10.5 12.1 L3.5 12.1 L0 6Z" fill="none" stroke="${b}" stroke-width="1"/></pattern>`;
    if (k === 'digital') { let r = ''; for (let i = 0; i < 40; i++) r += `<rect x="${Math.floor(rnd() * 8) * 8}" y="${Math.floor(rnd() * 8) * 8}" width="${rnd() > .5 ? 8 : 16}" height="8" fill="${rnd() > .5 ? b : U.shade(a, -.35)}"/>`; return `<pattern id="wp${id}" width="64" height="64" patternUnits="userSpaceOnUse"><rect width="64" height="64" fill="${a}"/>${r}</pattern>`; }
    if (k === 'gradient') return `<linearGradient id="wp${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
    if (k === 'satin') return `<linearGradient id="wp${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${U.shade(a, .25)}"/><stop offset=".5" stop-color="${a}"/><stop offset="1" stop-color="${U.shade(a, -.3)}"/></linearGradient>`;
    return '';
  }
  function wrapLayer(id, w, g) {
    const k = w.kind, a = w.c1, b = w.c2; const rnd = U.rng(U.hash(k + 'w')); const { x0, x1, yT, yB, s } = g.bb;
    const W = x1 - x0, H = yB - yT;
    if (['carbon', 'hex', 'digital', 'gradient', 'satin'].includes(k)) return `<rect x="${x0}" y="${yT}" width="${W}" height="${H}" fill="url(#wp${id})" opacity="${k === 'gradient' ? 0.88 : 0.95}"/>`;
    if (k === 'stripes') { const y = g.Y(g.shape.belt - 200); return `<rect x="${x0}" y="${y}" width="${W}" height="${9 * s * 6}" fill="${a}"/><rect x="${x0}" y="${y + 9 * s * 6 + 4}" width="${W}" height="${5 * s * 6}" fill="${b}"/>`; }
    if (k === 'checker') { let r = ''; const sq = 7; const y = g.Y(g.shape.sill + 140); for (let i = 0; i < W / sq; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2 === 0) r += `<rect x="${x0 + i * sq}" y="${y + j * sq}" width="${sq}" height="${sq}" fill="${b}"/>`; return `<rect x="${x0}" y="${y}" width="${W}" height="${sq * 3}" fill="${a}" opacity=".9"/>` + r; }
    if (k === 'camo') { let r = `<rect x="${x0}" y="${yT}" width="${W}" height="${H}" fill="${U.shade(a, -.1)}"/>`; for (let i = 0; i < 26; i++) { const cx = x0 + rnd() * W, cy = yT + rnd() * H, rx = 16 + rnd() * 34, ry = 8 + rnd() * 18; r += `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(rx)}" ry="${f(ry)}" fill="${rnd() > .5 ? b : U.shade(a, .22)}" opacity=".92" transform="rotate(${f(rnd() * 60 - 30)} ${f(cx)} ${f(cy)})"/>`; } return r; }
    if (k === 'flames') {
      const sh = g.shape, xF = g.X(g.L - 110), bottom = g.Y(sh.sill - 40), step = 78 * s * 5.2; let r = '';
      for (let n = 0; n < 3; n++) {
        const col = n === 0 ? a : n === 1 ? b : '#fff3a0'; const sc = 1 - n * 0.28; let d = `M${f(xF)} ${f(bottom)} L${f(xF)} ${f(g.Y(sh.sill + 120 * sc))}`;
        for (let i = 0; i < 7; i++) {
          const hT = (70 + 190 * (1 - i / 7)) * sc, tx = xF - (i + 0.9) * step, vx = xF - (i + 1) * step;
          d += ` Q${f(xF - (i + 0.25) * step)} ${f(g.Y(sh.sill + hT * 0.45))} ${f(tx)} ${f(g.Y(sh.sill + hT))} Q${f(tx + step * 0.12)} ${f(g.Y(sh.sill + hT * 0.3))} ${f(vx)} ${f(g.Y(sh.sill + 55 * sc))}`;
        }
        d += ` L${f(xF - 7.5 * step)} ${f(bottom)}Z`; r += `<path d="${d}" fill="${col}"/>`;
      }
      return r;
    }
    if (k === 'sunburst') { let r = `<rect x="${x0}" y="${yT}" width="${W}" height="${H}" fill="${a}"/>`; const cx = x0 + W * 0.25, cy = yB; for (let i = 0; i < 14; i++) { const a1 = (i / 14) * Math.PI, a2 = a1 + Math.PI / 28; r += `<path d="M${f(cx)} ${f(cy)} L${f(cx + Math.cos(a1) * 900)} ${f(cy - Math.sin(a1) * 900)} L${f(cx + Math.cos(a2) * 900)} ${f(cy - Math.sin(a2) * 900)}Z" fill="${b}" opacity=".85"/>`; } return r; }
    return '';
  }

  /* ---------------- geometry ---------------- */
  function geometry(veh, car, P, T) {
    const shape = Object.assign({}, D.styles[veh.style], veh.shape || {});
    const L = shape.L; const s = Math.min(0.17, 800 / L);
    const susp = P.suspension; const sd = susp && susp.def;
    const ride = sd ? (sd.adj ? sd.rideMin + (sd.rideMax - sd.rideMin) * T.ride : (sd.ride || 0)) : 0;
    const drop = U.clamp(-ride, -30, 120);
    const yG = 345; const x0 = (920 - L * s) / 2;
    const X = (mm) => x0 + mm * s;
    const dy = drop * s * 0.9; // body drops relative to wheels
    const Y = (mm) => yG - mm * s + dy;
    const rimIn = P.wheels && P.wheels.v ? P.wheels.v.size : veh.wheel;
    const R = veh.od / 2 * s; const rimR = Math.min(R - 6, rimIn * 25.4 / 2 * s);
    const frontX = X(L - shape.fo), rearX = X(L - shape.fo - shape.WB), wy = yG - R;
    return { shape, L, s, X, Y, yG, x0, dy, R, rimR, rimIn, frontX, rearX, wy, drop, XF: () => X(L), bb: { x0: X(-30), x1: X(L + 30), yT: Y(shape.H + 40), yB: Y(0) + 40, s } };
  }

  function bodyPath(g) {
    const sh = g.shape, L = g.L, X = g.X, Y = g.Y; const xD = sh.xD * L, xC = sh.xC * L, xB = sh.xB * L, xA = sh.xA * L; const rk = sh.rake;
    const hoodEnd = L - 150 * (0.6 + sh.fascia * 0.8);
    const roofMid = Math.max(sh.H, sh.H + 0);
    let d = `M${pt(X(0), Y(sh.rbot))}`;
    d += ` L${pt(X(0), Y(sh.tail - 70))} Q${pt(X(0), Y(sh.tail))} ${pt(X(30 + (1 - rk) * 20), Y(sh.tail))}`;
    d += ` L${pt(X(xD), Y(sh.deck))}`;
    // rear window / C pillar
    const dxr = xC - xD, dyr = sh.H - sh.deck;
    d += ` C${pt(X(xD + dxr * (0.12 + 0.35 * rk)), Y(sh.deck + dyr * (0.02 + 0.22 * (1 - rk))))} ${pt(X(xC - dxr * (0.3 + 0.15 * (1 - rk))), Y(sh.H - dyr * 0.03))} ${pt(X(xC), Y(sh.H))}`;
    // roof
    d += ` Q${pt(X((xC + xB) / 2), Y(roofMid + 18))} ${pt(X(xB), Y(sh.H - 4))}`;
    // windshield
    const dxw = xA - xB, dyw = sh.H - sh.cowl;
    d += ` C${pt(X(xB + dxw * 0.35), Y(sh.H - dyw * 0.2))} ${pt(X(xA - dxw * 0.35), Y(sh.cowl + dyw * 0.18))} ${pt(X(xA), Y(sh.cowl))}`;
    // hood
    d += ` C${pt(X(xA + (hoodEnd - xA) * 0.4), Y(sh.cowl - (sh.cowl - sh.nose) * 0.1))} ${pt(X(xA + (hoodEnd - xA) * 0.75), Y(sh.nose + (sh.cowl - sh.nose) * 0.1))} ${pt(X(hoodEnd), Y(sh.nose))}`;
    // nose
    const noseTipY = sh.nose - 70 - 60 * sh.fascia;
    d += ` Q${pt(X(L), Y(sh.nose - 8))} ${pt(X(L), Y(noseTipY))}`;
    d += ` L${pt(X(L - 8), Y(sh.noseLow + 30))} Q${pt(X(L - 12), Y(sh.noseLow))} ${pt(X(L - 50), Y(sh.noseLow))}`;
    // underside
    d += ` L${pt(X(L - 280), Y(sh.sill))} L${pt(X(310), Y(sh.sill))} L${pt(X(40), Y(sh.rbot))} Z`;
    return d;
  }

  function windowPath(g) {
    const sh = g.shape, L = g.L, X = g.X, Y = g.Y; const xD = sh.xD * L, xC = sh.xC * L, xB = sh.xB * L, xA = sh.xA * L;
    const xFb = xA - (xA - xB) * 0.25 * sh.glassFront - 30, yTop = sh.H - 62;
    const xFt = xB - (xA - xB) * 0.02 + 4;
    const xRb = xC - Math.min((xC - xD) * 0.08, 40) + (sh.xD > 0.2 ? -(xC - xD) * 0.2 : 40), xRt = xC + 40;
    const pts = { fb: [X(xFb), Y(sh.belt)], ft: [X(xFt - 10), Y(yTop + 8)], rt: [X(xRt), Y(yTop)], rb: [X(xRb), Y(sh.belt)] };
    const d = `M${pt(...pts.fb)} L${pt(...pts.ft)} Q${pt(X((xFt + xRt) / 2), Y(yTop + 22))} ${pt(...pts.rt)} L${pt(...pts.rb)} Z`;
    return { d, pts, mid: X((xFt + xRt) / 2 + (xRb - xFb) * 0.1) };
  }

  /* ---------------- wheel ---------------- */
  function wheelSVG(cx, cy, R, rimR, design, color, rotorR, caliperHex, id, spin) {
    const dark = U.shade(color, -0.55), lite = U.shade(color, 0.35); const ps = [];
    ps.push(`<circle r="${f(R)}" fill="#0e0f12"/>`);
    ps.push(`<circle r="${f(R - 1.6)}" fill="none" stroke="#1b1d22" stroke-width="3.2" stroke-dasharray="5 3.4"/>`);
    ps.push(`<circle r="${f(R - 5)}" fill="none" stroke="#23262d" stroke-width="1"/>`);
    ps.push(`<path d="M${f(-R * 0.82)} ${f(-R * 0.3)} A${f(R * 0.87)} ${f(R * 0.87)} 0 0 1 ${f(-R * 0.3)} ${f(-R * 0.82)}" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="2.4" stroke-linecap="round"/>`);
    ps.push(`<circle r="${f(rimR + 1.5)}" fill="${dark}"/>`);
    // rotor + caliper
    ps.push(`<circle r="${f(rotorR)}" fill="url(#rotor${id})"/><circle r="${f(rotorR * 0.86)}" fill="none" stroke="rgba(0,0,0,.35)" stroke-width="${f(rotorR * 0.12)}" stroke-dasharray="2.2 2.4"/>`);
    const a1 = -62 * Math.PI / 180, a2 = 6 * Math.PI / 180, r1 = rotorR * 0.5, r2 = rotorR * 1.03;
    ps.push(`<path d="M${f(Math.cos(a1) * r1)} ${f(Math.sin(a1) * r1)} L${f(Math.cos(a1) * r2)} ${f(Math.sin(a1) * r2)} A${f(r2)} ${f(r2)} 0 0 1 ${f(Math.cos(a2) * r2)} ${f(Math.sin(a2) * r2)} L${f(Math.cos(a2) * r1)} ${f(Math.sin(a2) * r1)} A${f(r1)} ${f(r1)} 0 0 0 ${f(Math.cos(a1) * r1)} ${f(Math.sin(a1) * r1)}Z" fill="${caliperHex}" stroke="rgba(0,0,0,.4)" stroke-width=".8"/>`);
    // spokes
    const sp = [];
    const n = (k) => Array.from({ length: k }, (_, i) => i * 360 / k);
    const barrel = `<circle r="${f(rimR)}" fill="none" stroke="${lite}" stroke-width="2"/>`;
    const rr = rimR;
    switch (design) {
      case 'steel': sp.push(`<circle r="${f(rr)}" fill="${color}"/>`, ...n(6).map(a => `<circle cx="${f(Math.cos(a * Math.PI / 180) * rr * 0.58)}" cy="${f(Math.sin(a * Math.PI / 180) * rr * 0.58)}" r="${f(rr * 0.14)}" fill="#14151a"/>`), `<circle r="${f(rr * 0.3)}" fill="${U.shade(color, .15)}" stroke="${dark}"/>`); break;
      case 'mesh': sp.push(`<circle r="${f(rr)}" fill="${U.shade(color, -.25)}"/>`, ...n(18).map(a => `<path d="M0 0 L${f(Math.cos((a + 14) * Math.PI / 180) * rr * .97)} ${f(Math.sin((a + 14) * Math.PI / 180) * rr * .97)}" stroke="${color}" stroke-width="${f(rr * 0.07)}"/>`), ...n(18).map(a => `<path d="M0 0 L${f(Math.cos((a - 14) * Math.PI / 180) * rr * .97)} ${f(Math.sin((a - 14) * Math.PI / 180) * rr * .97)}" stroke="${color}" stroke-width="${f(rr * 0.07)}"/>`), `<circle r="${f(rr * .32)}" fill="${color}"/><circle r="${f(rr * .14)}" fill="${dark}"/>`); break;
      case 'split7': sp.push(...n(7).map(a => `<g transform="rotate(${a})"><path d="M${f(rr * .2)} ${f(-rr * .1)} L${f(rr * .97)} ${f(-rr * .12)} L${f(rr * .97)} ${f(-rr * .02)} L${f(rr * .2)} ${f(-rr * .03)}Z M${f(rr * .2)} ${f(rr * .03)} L${f(rr * .97)} ${f(rr * .02)} L${f(rr * .97)} ${f(rr * .12)} L${f(rr * .2)} ${f(rr * .1)}Z" fill="${color}"/></g>`), `<circle r="${f(rr * .24)}" fill="${color}"/><circle r="${f(rr * .1)}" fill="${dark}"/>`); break;
      case 'turbine': sp.push(`<circle r="${f(rr)}" fill="${U.shade(color, -.35)}"/>`, ...n(10).map(a => `<g transform="rotate(${a})"><path d="M${f(rr * .15)} 0 Q${f(rr * .6)} ${f(-rr * .42)} ${f(rr * .97)} ${f(-rr * .16)} L${f(rr * .97)} ${f(rr * .02)} Q${f(rr * .6)} ${f(-rr * .24)} ${f(rr * .15)} ${f(rr * .12)}Z" fill="${color}"/></g>`), `<circle r="${f(rr * .2)}" fill="${color}"/>`); break;
      case 'deepdish': sp.push(`<circle r="${f(rr)}" fill="${U.shade(color, -.2)}" stroke="${lite}" stroke-width="${f(rr * 0.2)}"/>`, ...n(6).map(a => `<g transform="rotate(${a})"><rect x="${f(rr * .12)}" y="${f(-rr * .07)}" width="${f(rr * .66)}" height="${f(rr * .14)}" rx="2" fill="${color}"/></g>`), `<circle r="${f(rr * .22)}" fill="${dark}"/>`); break;
      case 'forged10': sp.push(...n(10).map(a => `<g transform="rotate(${a})"><path d="M${f(rr * .16)} ${f(-rr * .07)} L${f(rr * .98)} ${f(-rr * .12)} L${f(rr * .98)} ${f(rr * .12)} L${f(rr * .16)} ${f(rr * .07)}Z" fill="${color}"/></g>`), `<circle r="${f(rr * .22)}" fill="${color}"/><circle r="${f(rr * .1)}" fill="#c5ccd6"/>`); break;
      case 'aero': sp.push(`<circle r="${f(rr)}" fill="${color}"/>`, `<circle r="${f(rr * .78)}" fill="none" stroke="${dark}" stroke-width="${f(rr * 0.07)}" stroke-dasharray="${f(rr * .5)} ${f(rr * .2)}"/>`, `<circle r="${f(rr * .5)}" fill="none" stroke="${dark}" stroke-width="${f(rr * 0.05)}"/>`, `<circle r="${f(rr * .16)}" fill="${lite}"/>`); break;
      case 'race7': sp.push(...n(7).map(a => `<g transform="rotate(${a})"><path d="M${f(rr * .18)} ${f(-rr * .14)} L${f(rr * .99)} ${f(-rr * .2)} L${f(rr * .99)} ${f(rr * .2)} L${f(rr * .18)} ${f(rr * .14)}Z" fill="${U.shade(color, -.1)}"/></g>`), `<circle r="${f(rr * .96)}" fill="none" stroke="${lite}" stroke-width="1" stroke-dasharray="1.6 3.4"/>`, `<polygon points="${n(6).map(a => f(Math.cos(a * Math.PI / 180) * rr * .17) + ',' + f(Math.sin(a * Math.PI / 180) * rr * .17)).join(' ')}" fill="#ffd36b" stroke="#7a5a10" stroke-width=".8"/>`); break;
      case 'drag': sp.push(...n(5).map(a => `<g transform="rotate(${a})"><path d="M${f(rr * .12)} ${f(-rr * .04)} L${f(rr * .98)} ${f(-rr * .07)} L${f(rr * .98)} ${f(rr * .07)} L${f(rr * .12)} ${f(rr * .04)}Z" fill="${color}"/></g>`), `<circle r="${f(rr * .3)}" fill="${color}"/><circle r="${f(rr * .16)}" fill="${dark}"/>`); break;
      default: sp.push(...n(5).map(a => `<g transform="rotate(${a})"><path d="M${f(rr * .15)} ${f(-rr * .13)} L${f(rr * .98)} ${f(-rr * .2)} L${f(rr * .98)} ${f(rr * .2)} L${f(rr * .15)} ${f(rr * .13)}Z" fill="${color}"/></g>`), `<circle r="${f(rr * .28)}" fill="${color}"/><circle r="${f(rr * .12)}" fill="${dark}"/>`);
    }
    return `<g transform="translate(${f(cx)} ${f(cy)})">${ps.join('')}<g class="wspin">${sp.join('')}</g>${barrel}<circle r="${f(rimR + 1.5)}" fill="none" stroke="rgba(0,0,0,.5)" stroke-width="1"/></g>`;
  }

  /* ---------------- main renderer ---------------- */
  CR.svg = (car, opts) => {
    opts = opts || {}; const id = (opts.id || 'c') + (counter++);
    const veh = D.vehicleById[car.model]; const T = car.tune || {};
    const P = {};
    D.slots.forEach(sl => { const it = opts.over && (sl.id in opts.over) ? opts.over[sl.id] : car.parts[sl.id]; if (it && D.partById[it.id]) P[sl.id] = { def: D.partById[it.id], v: it.v, id: it.id }; });
    const g = geometry(veh, car, P, T); const sh = g.shape, X = g.X, Y = g.Y, s = g.s, L = g.L;
    const paint = P.paint ? P.paint.def : D.partById[veh.colors[0]]; const base = paint.color; const finish = paint.finish;
    const body = bodyPath(g); const win = windowPath(g);
    const wrap = P.wrap ? P.wrap.def : null; const tintOp = P.tint ? P.tint.def.opacity : 0;
    const bumper = (P.bumper && P.bumper.def.visual.style) || 'stock', hood = (P.hood && P.hood.def.visual.style) || 'stock';
    const fend = (P.fenders && P.fenders.def.visual.style) || 'stock', skirt = P.skirts ? P.skirts.def.visual.style : null, kit = P.bodykit ? P.bodykit.def.visual.style : null;
    const spoiler = P.spoiler ? P.spoiler.def.visual.style : null, hl = P.headlights ? P.headlights.def.visual : { style: 'sharp', glow: '#fff' }, tl = P.taillights ? P.taillights.def.visual : { style: 'led', glow: '#f33' };
    const wdef = P.wheels ? P.wheels.def : null; const calHex = CAL[(P.bbk ? P.bbk.v && P.bbk.v.color : P.calipers && P.calipers.v && P.calipers.v.color) || 'silver'] || CAL.silver;
    const rotorDiam = (P.bbk ? P.bbk.def.diam : P.rotors ? P.rotors.def.diam : 280); const rotorR = Math.min(g.rimR * 0.92, rotorDiam / 2 * s * 0.98);
    const carbonish = (st) => ['carbon', 'race', 'carbonvent'].includes(st);
    const trim = U.shade(base, -0.5); const dark = '#0c0d10'; const carbonFill = 'url(#cf' + id + ')';
    const nx = X(L), by = Y(g.shape.noseLow);
    let out = `<svg class="car-svg${opts.spin ? ' spinning' : ''}" xmlns="http://www.w3.org/2000/svg" viewBox="${opts.viewBox || '0 40 920 340'}" preserveAspectRatio="xMidYMid meet">`;
    // defs
    out += `<defs>${paintDefs(id, base, finish)}
      <clipPath id="bc${id}"><path d="${body}"/></clipPath>
      <pattern id="cf${id}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#15171b"/><rect width="4" height="4" fill="#23262c"/><rect x="4" y="4" width="4" height="4" fill="#23262c"/></pattern>
      <linearGradient id="rotor${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9dee6"/><stop offset="1" stop-color="#7d8794"/></linearGradient>
      <linearGradient id="gl${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9fd0ee"/><stop offset=".5" stop-color="#3b5f7c"/><stop offset="1" stop-color="#16222e"/></linearGradient>
      <linearGradient id="sh${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="${finish === 'matte' ? 0 : finish === 'chrome' ? 0.1 : 0.42}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <radialGradient id="shd${id}"><stop offset="0" stop-color="#000" stop-opacity=".62"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
      <linearGradient id="beam${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${hl.glow}" stop-opacity=".55"/><stop offset="1" stop-color="${hl.glow}" stop-opacity="0"/></linearGradient>
      <radialGradient id="tg${id}"><stop offset="0" stop-color="${tl.glow}" stop-opacity=".9"/><stop offset="1" stop-color="${tl.glow}" stop-opacity="0"/></radialGradient>
      ${wrap ? wrapDefs(id, wrap) : ''}</defs>`;
    // shadow
    out += `<ellipse cx="${f(X(L / 2))}" cy="${f(g.yG + 3)}" rx="${f(L * s * 0.56)}" ry="12" fill="url(#shd${id})"/>`;
    // rear spoiler posts behind body for wings is drawn later. Exhaust first (under the body line)
    const tip = P.exhaust ? P.exhaust.def.tip || 'single' : 'single';
    out += `<g data-slot="exhaust">${exhaustSVG(g, tip)}</g>`;
    // body
    out += `<g data-slot="paint"><path d="${body}" fill="url(#pg${id})" stroke="${U.shade(base, -0.55)}" stroke-width="1.6" stroke-linejoin="round"/>`;
    if (finish === 'metallic' || finish === 'pearl' || finish === 'candy') out += `<g clip-path="url(#bc${id})"><rect x="${g.bb.x0}" y="${g.bb.yT}" width="${g.bb.x1 - g.bb.x0}" height="${g.bb.yB - g.bb.yT}" fill="url(#fl${id})" opacity="${finish === 'candy' ? 0.18 : 0.3}"/></g>`;
    out += `</g>`;
    out += `<g clip-path="url(#bc${id})">`;
    if (wrap) out += `<g data-slot="wrap">${wrapLayer(id, wrap, g)}</g>`;
    // gloss highlight bands
    out += `<g data-slot="gloss"><path d="M${pt(X(0), Y(sh.belt + 4))} L${pt(X(L), Y(sh.belt - 20))} L${pt(X(L), Y(sh.belt - 80))} L${pt(X(0), Y(sh.belt - 50))}Z" fill="url(#sh${id})"/><path d="M${pt(X(L * 0.05), Y(sh.sill + 120))} L${pt(X(L * 0.97), Y(sh.sill + 115))}" stroke="rgba(0,0,0,.16)" stroke-width="2"/></g>`;
    // shoulder / door lines
    const xA = sh.xA * L, xB = sh.xB * L, xC = sh.xC * L;
    out += `<g data-slot="doors" fill="none" stroke="rgba(0,0,0,.38)" stroke-width="1.3" stroke-linecap="round">
      <path d="M${pt(win.pts.fb[0] - 2, win.pts.fb[1])} Q${pt(win.pts.fb[0] - 6, Y(sh.belt - 300))} ${pt(win.pts.fb[0] - 4, Y(sh.sill + 40))}"/>
      <path d="M${pt(win.mid, win.pts.fb[1])} L${pt(win.mid, Y(sh.sill + 40))}"/>
      <path d="M${pt(win.pts.rb[0] + 8, win.pts.rb[1])} L${pt(win.pts.rb[0] + 6, Y(sh.sill + 40))}"/>
      <path d="M${pt(win.pts.fb[0] - 4, Y(sh.sill + 40))} L${pt(win.pts.rb[0] + 6, Y(sh.sill + 40))}" opacity=".5"/>
      <path d="M${pt(win.mid - 40, Y(sh.belt - 70))} h22" stroke="rgba(255,255,255,.55)" stroke-width="2.4"/><path d="M${pt(win.pts.fb[0] + 40, Y(sh.belt - 70))} h22" stroke="rgba(255,255,255,.55)" stroke-width="2.4"/></g>`;
    // hood overlay
    out += `<g data-slot="hood">${hoodOverlay(g, hood, id, base)}</g>`;
    // front bumper overlay + rear
    out += `<g data-slot="bumper">${bumperOverlay(g, bumper, id)}</g>`;
    out += `</g>`;
    // side mirror
    out += `<path d="M${pt(win.pts.fb[0] + 4, win.pts.fb[1] - 2)} q14 -4 22 6 q-12 8 -24 2z" fill="${U.shade(base, -0.15)}" stroke="${trim}" stroke-width="1"/>`;
    // glass + interior
    out += `<g data-slot="tint"><path d="${win.d}" fill="url(#gl${id})" stroke="${dark}" stroke-width="2.4"/>`;
    out += `<g clip-path="url(#wc${id})">${interiorSVG(g, win, P, tintOp)}</g>`;
    out += `<path d="${win.d}" fill="rgba(6,10,16,${tintOp})"/>`;
    out += `<path d="M${pt(win.pts.ft[0] + 20, win.pts.ft[1] + 8)} L${pt(win.pts.fb[0] - 4, win.pts.fb[1] - 6)} L${pt(win.pts.fb[0] + 18, win.pts.fb[1] - 6)} L${pt(win.pts.ft[0] + 44, win.pts.ft[1] + 8)}Z" fill="rgba(255,255,255,.16)"/>`;
    out += `<path d="M${pt(win.mid - 1, win.pts.ft[1] + 14)} L${pt(win.mid - 1, win.pts.fb[1])}" stroke="${dark}" stroke-width="5"/></g>`;
    out = out.replace('</defs>', `<clipPath id="wc${id}"><path d="${win.d}"/></clipPath></defs>`);
    // wheel wells
    const wells = [g.rearX, g.frontX].map(cx => `<circle cx="${f(cx)}" cy="${f(g.wy)}" r="${f(g.R + 9)}" fill="#07080a"/>`).join('');
    out += `<g clip-path="url(#bc${id})" data-slot="wells">${wells}</g>`;
    out += [g.rearX, g.frontX].map(cx => `<circle cx="${f(cx)}" cy="${f(g.wy)}" r="${f(g.R + 9.5)}" fill="none" stroke="${U.shade(base, -0.5)}" stroke-width="1.6" clip-path="url(#bc${id})"/>`).join('');
    // wheels
    const wcol = wdef ? (wdef.color || '#c3c9d1') : '#999'; const design = wdef ? wdef.design : 'steel';
    out += `<g data-slot="wheels">` + [g.rearX, g.frontX].map(cx => wheelSVG(cx, g.wy, g.R, g.rimR, design, wcol, rotorR, calHex, id)).join('') + `</g>`;
    // fender flares
    out += `<g data-slot="fenders">${fenderSVG(g, fend, base, trim)}</g>`;
    // skirts + kit + splitter + spoiler + lights
    out += `<g data-slot="skirts">${skirt ? skirtSVG(g, skirt, base, id) : ''}</g>`;
    out += `<g data-slot="bodykit">${kit ? kitSVG(g, kit, base, id) : ''}</g>`;
    out += `<g data-slot="splitter">${splitterSVG(g, bumper, id, base)}</g>`;
    out += `<g data-slot="spoiler">${spoiler ? spoilerSVG(g, spoiler, base, id) : ''}</g>`;
    out += `<g data-slot="headlights">${headlightSVG(g, hl, id, opts.lights)}</g><g data-slot="taillights">${tailSVG(g, tl, id, opts.lights)}</g>`;
    out += `</svg>`;
    return out;
  };

  /* ---------------- component drawers ---------------- */
  function exhaustSVG(g, tip) {
    const X = g.X, Y = g.Y, y = Y(g.shape.rbot + 40); const mk = (yy, r) => `<rect x="${f(X(-30))}" y="${f(yy - r)}" width="${f(46 * g.s * 2.2)}" height="${f(r * 2)}" rx="${f(r * 0.7)}" fill="url(#chrome)" stroke="#444a54" stroke-width="1"/><ellipse cx="${f(X(-30))}" cy="${f(yy)}" rx="${f(r * 0.5)}" ry="${f(r)}" fill="#0a0a0c" stroke="#9aa4b2" stroke-width="1"/>`;
    const grad = `<defs><linearGradient id="chrome" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2f5f9"/><stop offset=".5" stop-color="#9aa4b2"/><stop offset="1" stop-color="#4a525e"/></linearGradient></defs>`;
    if (tip === 'quad') return grad + mk(y - 6, 5) + mk(y + 8, 5);
    if (tip === 'dual') return grad + mk(y - 1, 5.5) + mk(y + 12, 5.5);
    if (tip === 'center') return grad + mk(y + 4, 8);
    return grad + mk(y + 4, 5);
  }
  function hoodOverlay(g, style, id, base) {
    if (style === 'stock') return '';
    const sh = g.shape, L = g.L, X = g.X, Y = g.Y; const xA = sh.xA * L, xe = L - 150; const len = xe - xA;
    const yTop = (x) => { const t = (x - xA) / len; return sh.cowl + (sh.nose - sh.cowl) * t; };
    let out = '';
    const poly = `M${pt(X(xA + 30), Y(yTop(xA + 30)))} L${pt(X(xe), Y(yTop(xe)))} L${pt(X(xe), Y(yTop(xe) - 55))} L${pt(X(xA + 30), Y(yTop(xA + 30) - 55))}Z`;
    if (style === 'carbon' || style === 'carbonvent') out += `<path d="${poly}" fill="url(#cf${id})"/>`;
    if (style === 'alu') out += `<path d="${poly}" fill="rgba(255,255,255,.07)"/>`;
    if (style === 'vent' || style === 'carbonvent') for (let i = 0; i < 4; i++) { const x = xA + len * (0.45 + i * 0.1); out += `<path d="M${pt(X(x), Y(yTop(x) - 4))} l${f(12 * g.s * 5)} ${f(-1)}" stroke="#0b0c0f" stroke-width="3" stroke-linecap="round"/>`; }
    if (style === 'scoop') { const x1 = xA + len * 0.38, x2 = xA + len * 0.78; out += `<path d="M${pt(X(x1), Y(yTop(x1)))} L${pt(X(x1 + 40), Y(yTop(x1) + 60))} L${pt(X(x2), Y(yTop(x2) + 58))} L${pt(X(x2 + 60), Y(yTop(x2)))}Z" fill="${U.shade(base, -0.1)}" stroke="${U.shade(base, -0.5)}" stroke-width="1.4"/><path d="M${pt(X(x2 - 10), Y(yTop(x2) + 52))} L${pt(X(x2 + 52), Y(yTop(x2) + 4))}" stroke="#08090b" stroke-width="7"/>`; }
    return out;
  }
  function bumperOverlay(g, style, id) {
    const sh = g.shape, L = g.L, X = g.X, Y = g.Y, s = g.s; let o = '';
    const yTop = sh.nose - 150; const lo = sh.noseLow;
    const open = (x1, x2, y1, y2, fill) => `<path d="M${pt(X(x1), Y(y2))} L${pt(X(x2), Y(y2))} L${pt(X(x2 - 20), Y(y1))} L${pt(X(x1 + 20), Y(y1))}Z" fill="${fill || '#0b0c0f'}" opacity=".92"/>`;
    o += `<path d="M${pt(X(L - 15), Y(sh.nose - 135))} L${pt(X(L - 360), Y(sh.nose - 135))}" stroke="rgba(0,0,0,.25)" stroke-width="1.4"/>`;
    o += open(L - 330, L - 40, lo + 30, lo + 100); // lower intake
    if (style === 'stock') o += `<circle cx="${f(X(L - 55))}" cy="${f(Y(lo + 135))}" r="5" fill="#f5e7a8" opacity=".85"/>`;
    if (style === 'lip') o += open(L - 300, L - 60, lo + 40, lo + 75, '#101114');
    if (['sport', 'aggr', 'carbon', 'race'].includes(style)) {
      o += open(L - 360, L - 20, lo + 15, lo + 150);
      o += `<path d="M${pt(X(L - 340), Y(lo + 82))} L${pt(X(L - 40), Y(lo + 82))}" stroke="#3a3d45" stroke-width="2" stroke-dasharray="3 3"/>`;
    }
    if (carbonish(style)) o += `<path d="M${pt(X(L - 400), Y(lo))} L${pt(X(L), Y(lo))} L${pt(X(L), Y(lo + 125))} L${pt(X(L - 400), Y(lo + 125))}Z" fill="url(#cf${id})" opacity=".92"/>` + open(L - 330, L - 40, lo + 20, lo + 100);
    if (style === 'race') o += `<circle cx="${f(X(L - 30))}" cy="${f(Y(lo + 70))}" r="6" fill="none" stroke="#e11d2e" stroke-width="3"/>`;
    // rear diffuser fins
    if (['aggr', 'carbon', 'race', 'sport'].includes(style)) for (let i = 0; i < 4; i++) o += `<path d="M${pt(X(60 + i * 45), Y(sh.rbot + 8))} L${pt(X(70 + i * 45), Y(sh.rbot + 70))}" stroke="#0b0c0f" stroke-width="3.2"/>`;
    return o;
  }
  const carbonish = (st) => ['carbon', 'race'].includes(st);
  function splitterSVG(g, style, id, base) {
    if (style === 'stock') return ''; const sh = g.shape, L = g.L, X = g.X, Y = g.Y; const lo = sh.noseLow;
    const ext = { lip: 25, sport: 35, aggr: 55, carbon: 70, race: 85 }[style] || 0; const col = carbonish(style) ? `url(#cf${id})` : '#121317';
    let o = `<path d="M${pt(X(L - 360), Y(lo + 4))} L${pt(X(L + ext), Y(lo - 6))} L${pt(X(L + ext - 8), Y(lo - 28))} L${pt(X(L - 360), Y(lo + 22))}Z" fill="${col}" stroke="#000" stroke-width="1"/>`;
    if (style === 'aggr' || style === 'race') o += `<path d="M${pt(X(L - 70), Y(lo + 120))} L${pt(X(L + 28), Y(lo + 70))} L${pt(X(L - 20), Y(lo + 62))}Z" fill="${col}" stroke="#000" stroke-width=".8"/>`;
    return o;
  }
  function skirtSVG(g, style, base, id) {
    const sh = g.shape, X = g.X, Y = g.Y, L = g.L; const h = { sport: 14, aero: 20, carbon: 20, race: 26 }[style] || 16; const col = style === 'carbon' || style === 'race' ? `url(#cf${id})` : U.shade(base, -0.3);
    const x1 = (L - sh.fo - sh.WB) + 330, x2 = (L - sh.fo) - 330;
    return `<path d="M${pt(X(x1), Y(sh.sill + 40))} L${pt(X(x2), Y(sh.sill + 40))} L${pt(X(x2 - 20), Y(sh.sill - h * 6))} L${pt(X(x1 + 20), Y(sh.sill - h * 6))}Z" fill="${col}" stroke="#000" stroke-width="1"/>` + (style === 'race' ? `<path d="M${pt(X(x1 + 20), Y(sh.sill - h * 6 + 18))} L${pt(X(x2 - 20), Y(sh.sill - h * 6 + 18))}" stroke="#e11d2e" stroke-width="2"/>` : '');
  }
  function kitSVG(g, style, base, id) {
    const sh = g.shape, X = g.X, Y = g.Y, L = g.L; const n = { street: 1, sport: 2, gt: 3, ultra: 4 }[style] || 1; let o = '';
    for (let i = 0; i < n; i++) o += `<path d="M${pt(X(L - 90 - i * 40), Y(sh.noseLow + 140 + i * 18))} L${pt(X(L + 6 + i * 6), Y(sh.noseLow + 105 + i * 12))} L${pt(X(L - 40 - i * 40), Y(sh.noseLow + 96 + i * 12))}Z" fill="${i % 2 ? '#121317' : '#e11d2e'}" stroke="#000" stroke-width=".8"/>`;
    // rear diffuser
    o += `<path d="M${pt(X(-10 - n * 8), Y(sh.rbot - 8))} L${pt(X(260), Y(sh.rbot + 28))} L${pt(X(260), Y(sh.rbot + 112))} L${pt(X(0), Y(sh.rbot + 112))}Z" fill="${n > 2 ? `url(#cf${id})` : '#121317'}" stroke="#000" stroke-width="1"/>`;
    for (let i = 0; i < 2 + n; i++) o += `<path d="M${pt(X(20 + i * 48), Y(sh.rbot + 108))} L${pt(X(34 + i * 48), Y(sh.rbot + 30))}" stroke="#000" stroke-width="2.6"/>`;
    return o;
  }
  function spoilerSVG(g, style, base, id) {
    const sh = g.shape, X = g.X, Y = g.Y, s = g.s; const dk = sh.deck + (sh.xD > 0.2 ? 0 : 0); const tailY = sh.tail; const x0 = 10;
    const fill = ['wing_carbon', 'wing_swan'].includes(style) ? `url(#cf${id})` : U.shade(base, -0.25);
    if (style === 'lip') return `<path d="M${pt(X(x0 + 10), Y(tailY))} L${pt(X(x0 + 240), Y(tailY - 6))} L${pt(X(x0 + 230), Y(tailY + 28))} L${pt(X(x0 + 10), Y(tailY + 6))}Z" fill="${fill}" stroke="#000" stroke-width="1"/>`;
    if (style === 'ducktail') return `<path d="M${pt(X(x0), Y(tailY - 4))} Q${pt(X(x0 + 20), Y(tailY + 70))} ${pt(X(x0 + 220), Y(tailY + 30))} L${pt(X(x0 + 240), Y(tailY - 6))}Z" fill="${fill}" stroke="#000" stroke-width="1"/>`;
    const lift = { wing_low: 85, wing_gt: 150, wing_carbon: 165, wing_swan: 200 }[style] || 100; const ch = { wing_low: 250, wing_gt: 300, wing_carbon: 320, wing_swan: 330 }[style]; const hgt = { wing_low: 52, wing_gt: 85, wing_carbon: 95, wing_swan: 100 }[style];
    const yw = Y(tailY + lift);
    let o = '';
    if (style === 'wing_swan') o += `<path d="M${pt(X(x0 + 150), Y(tailY))} C${pt(X(x0 + 150), Y(tailY + lift + 50))} ${pt(X(x0 + 200), Y(tailY + lift + 70))} ${pt(X(x0 + 230), Y(tailY + lift + 10))}" fill="none" stroke="#14151a" stroke-width="5"/>`;
    else for (const px of [x0 + 70, x0 + 230]) o += `<rect x="${f(X(px))}" y="${f(yw)}" width="6" height="${f(Y(tailY) - yw)}" fill="#14151a"/>`;
    o += `<g transform="rotate(-6 ${f(X(x0 + ch / 2))} ${f(yw)})"><rect x="${f(X(x0))}" y="${f(yw - hgt * s * 0.5)}" width="${f(ch * s)}" height="${f(hgt * s)}" rx="4" fill="${fill}" stroke="#000" stroke-width="1.2"/><path d="M${pt(X(x0 + 10), yw)} L${pt(X(x0 + ch - 10), yw)}" stroke="rgba(255,255,255,.25)" stroke-width="1.5"/></g>`;
    return o;
  }
  function fenderSVG(g, style, base, trim) {
    if (style === 'stock') return ''; const th = { flare: 4, wide: 7, widex: 9, race: 10 }[style] || 4; let o = '';
    [g.rearX, g.frontX].forEach(cx => {
      const r = g.R + 9; const a1 = Math.PI * 1.02, a2 = Math.PI * 1.98;
      o += `<path d="M${f(cx + Math.cos(a1) * (r + th))} ${f(g.wy + Math.sin(a1) * (r + th))} A${f(r + th)} ${f(r + th)} 0 0 1 ${f(cx + Math.cos(a2) * (r + th))} ${f(g.wy + Math.sin(a2) * (r + th))}" fill="none" stroke="${style === 'race' ? '#14151a' : U.shade(base, -0.12)}" stroke-width="${th}" stroke-linecap="round"/>`;
      o += `<path d="M${f(cx + Math.cos(a1) * (r + th * 1.6))} ${f(g.wy + Math.sin(a1) * (r + th * 1.6))} A${f(r + th * 1.6)} ${f(r + th * 1.6)} 0 0 1 ${f(cx + Math.cos(a2) * (r + th * 1.6))} ${f(g.wy + Math.sin(a2) * (r + th * 1.6))}" fill="none" stroke="rgba(0,0,0,.45)" stroke-width="1.2"/>`;
      if (style !== 'flare') for (let i = 0; i < 11; i++) { const a = Math.PI * (1.08 + i * 0.084); o += `<circle cx="${f(cx + Math.cos(a) * (r + th * 0.6))}" cy="${f(g.wy + Math.sin(a) * (r + th * 0.6))}" r="1.5" fill="#cfd5dd" stroke="#000" stroke-width=".4"/>`; }
    });
    return o;
  }
  function headlightSVG(g, hl, id, on) {
    const sh = g.shape, X = g.X, Y = g.Y, L = g.L; const cx = X(L - 105), cy = Y(sh.nose - 78); let o = '';
    if (on) o += `<path d="M${f(cx + 12)} ${f(cy - 8)} L${f(cx + 230)} ${f(cy - 44)} L${f(cx + 230)} ${f(cy + 52)} L${f(cx + 12)} ${f(cy + 8)}Z" fill="url(#beam${id})"/>`;
    const st = hl.style;
    if (st === 'round') o += `<circle cx="${f(cx)}" cy="${f(cy)}" r="9" fill="#e8e8ea" stroke="#333" stroke-width="2"/><circle cx="${f(cx)}" cy="${f(cy)}" r="5" fill="${on ? hl.glow : '#fffbe6'}"/>`;
    else if (st === 'bar') o += `<rect x="${f(cx - 34)}" y="${f(cy - 4)}" width="52" height="7" rx="3.5" fill="${on ? '#fff' : '#d8f1ff'}" stroke="#1a1b20" stroke-width="1.6"/>`;
    else if (st === 'laser') o += `<path d="M${f(cx - 30)} ${f(cy - 3)} L${f(cx + 12)} ${f(cy - 8)} L${f(cx + 16)} ${f(cy + 3)} L${f(cx - 26)} ${f(cy + 6)}Z" fill="${on ? '#fff' : '#d8f1ff'}" stroke="#1a1b20" stroke-width="1.5"/><path d="M${f(cx - 22)} ${f(cy + 1)} L${f(cx + 10)} ${f(cy - 3)}" stroke="#4cc9ff" stroke-width="1.6"/>`;
    else if (st === 'proj') o += `<path d="M${f(cx - 26)} ${f(cy - 7)} L${f(cx + 12)} ${f(cy - 8)} L${f(cx + 16)} ${f(cy + 5)} L${f(cx - 22)} ${f(cy + 7)}Z" fill="#cfd6df" stroke="#1a1b20" stroke-width="1.6"/><circle cx="${f(cx)}" cy="${f(cy)}" r="4.6" fill="${on ? '#fff' : '#9fc4ff'}" stroke="#1a1b20"/><circle cx="${f(cx)}" cy="${f(cy)}" r="7.4" fill="none" stroke="${on ? '#fff' : '#bcd3f2'}" stroke-width="1"/>`;
    else o += `<path d="M${f(cx - 28)} ${f(cy - 6)} L${f(cx + 12)} ${f(cy - 9)} L${f(cx + 16)} ${f(cy + 3)} L${f(cx - 24)} ${f(cy + 6)}Z" fill="${on ? '#fff' : '#e4f0ff'}" stroke="#1a1b20" stroke-width="1.6"/><path d="M${f(cx - 20)} ${f(cy)} L${f(cx + 8)} ${f(cy - 3)}" stroke="#7aa8d6" stroke-width="1.2"/>`;
    return o;
  }
  function tailSVG(g, tl, id, on) {
    const sh = g.shape, X = g.X, Y = g.Y; const cx = X(40), cy = Y(sh.tail - 90); const st = tl.style; let o = '';
    const c = on ? '#ff3b4a' : '#a9101f';
    if (on) o += `<circle cx="${f(cx)}" cy="${f(cy)}" r="38" fill="url(#tg${id})"/>`;
    if (st === 'round') o += `<circle cx="${f(cx)}" cy="${f(cy)}" r="8" fill="${c}" stroke="#222" stroke-width="2"/>`;
    else if (st === 'bar' || st === 'oled') o += `<rect x="${f(cx - 8)}" y="${f(cy - 20)}" width="9" height="${st === 'oled' ? 36 : 30}" rx="3" fill="${c}" stroke="#1a1b20" stroke-width="1.4"/>`;
    else if (st === 'smoked') o += `<path d="M${f(cx - 10)} ${f(cy - 10)} L${f(cx + 16)} ${f(cy - 8)} L${f(cx + 14)} ${f(cy + 8)} L${f(cx - 10)} ${f(cy + 10)}Z" fill="${on ? '#e22f3d' : '#4a1017'}" stroke="#111" stroke-width="1.4"/>`;
    else if (st === 'seq') { for (let i = 0; i < 4; i++) o += `<rect x="${f(cx - 8 + i * 5)}" y="${f(cy - 13 + i * 0)}" width="4" height="${f(26 - i * 2)}" fill="${on ? '#ff5566' : '#a9101f'}"/>`; }
    else o += `<path d="M${f(cx - 10)} ${f(cy - 12)} L${f(cx + 18)} ${f(cy - 8)} L${f(cx + 15)} ${f(cy + 10)} L${f(cx - 10)} ${f(cy + 12)}Z" fill="${c}" stroke="#1a1b20" stroke-width="1.6"/>`;
    return o;
  }
  function interiorSVG(g, win, P, tintOp) {
    if (tintOp > 0.7) return ''; const { fb, ft, rt, rb } = win.pts; let o = ''; const cx = win.mid - 70; const base = fb[1];
    { const xs = [ft[0], rt[0], fb[0], rb[0]]; const x0 = Math.min(...xs), x1 = Math.max(...xs); o += `<rect x="${f(x0)}" y="${f(Math.min(ft[1], rt[1]) + 3)}" width="${f(x1 - x0)}" height="${f(Math.max(0, base - Math.min(ft[1], rt[1]) - 3))}" fill="#14181d" opacity=".75"/>`; }
    const seat = (P.seats && P.seats.def.visual.style) || 'bench'; const sc = seat === 'carbon' ? '#23262c' : seat === 'race' ? '#c92a2a' : seat === 'lux' ? '#c9b89a' : seat === 'bucket' ? '#2c3037' : '#555d6a';
    const sx = cx; o += `<path d="M${f(sx)} ${f(base)} L${f(sx - 4)} ${f(ft[1] + 14)} Q${f(sx + 6)} ${f(ft[1] + 6)} ${f(sx + 16)} ${f(ft[1] + 14)} L${f(sx + 22)} ${f(base)}Z" fill="${sc}"/>`;
    o += `<rect x="${f(sx - 2)}" y="${f(ft[1] + 6)}" width="16" height="12" rx="5" fill="${U.shade(sc, 0.12)}"/>`;
    const st = (P.steering && P.steering.def.visual.style) || 'stock';
    o += `<ellipse cx="${f(fb[0] + 34)}" cy="${f(base - 22)}" rx="${st === 'flat' || st === 'race' ? 4 : 5}" ry="${st === 'flat' ? 13 : 16}" fill="none" stroke="${st === 'suede' ? '#6b5a44' : '#0b0c0f'}" stroke-width="3.4" transform="rotate(24 ${f(fb[0] + 34)} ${f(base - 22)})"/>`;
    const cage = P.rollcage && P.rollcage.def.visual.style;
    if (cage) { o += `<path d="M${f(rb[0] + 18)} ${f(base)} L${f(rt[0] - 6)} ${f(rt[1] + 6)} L${f(win.mid + 40)} ${f(ft[1] + 5)}" fill="none" stroke="#d9dde3" stroke-width="3.2" opacity=".9"/>`; if (cage !== 'bar') o += `<path d="M${f(ft[0] + 24)} ${f(ft[1] + 6)} L${f(win.mid + 40)} ${f(ft[1] + 5)} M${f(win.mid)} ${f(ft[1] + 5)} L${f(win.mid + 8)} ${f(base)}" stroke="#d9dde3" stroke-width="3" fill="none"/>`; if (cage === 'full' || cage === 'fia') o += `<path d="M${f(rb[0] + 30)} ${f(base - 10)} L${f(win.mid + 30)} ${f(ft[1] + 26)}" stroke="#d9dde3" stroke-width="2.4" fill="none"/>`; }
    return o;
  }

  /* ---------------- public helpers ---------------- */
  CR.stock = (modelId, o) => { const c = G.State.newCar(modelId, { condition: 100, paint: o && o.paint }); return CR.svg(c, Object.assign({ id: 's' }, o || {})); };
  CR.lockedSilhouette = (modelId) => `<div class="silhouette">${CR.stock(modelId, { id: 'lk' })}</div>`;

  // small standalone thumbnails used by part cards
  CR.wheelIcon = (design, color, size) => {
    const id = 'wi' + (counter++);
    return `<svg viewBox="-30 -30 60 60" width="${size || 44}" height="${size || 44}"><defs><linearGradient id="rotor${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9dee6"/><stop offset="1" stop-color="#7d8794"/></linearGradient></defs>${wheelSVG(0, 0, 27, 19, design, color || '#c3c9d1', 15, '#e11d2e', id)}</svg>`;
  };
  CR.swatch = (def, size) => {
    const id = 'sw' + (counter++); size = size || 44;
    if (def.slot === 'paint') return `<svg viewBox="0 0 40 40" width="${size}" height="${size}"><defs>${paintDefs(id, def.color, def.finish)}</defs><rect x="2" y="2" width="36" height="36" rx="9" fill="url(#pg${id})" stroke="rgba(255,255,255,.25)"/>${['metallic', 'pearl', 'candy'].includes(def.finish) ? `<rect x="2" y="2" width="36" height="36" rx="9" fill="url(#fl${id})" opacity=".35"/>` : ''}<path d="M6 10 q14 -8 28 0" stroke="rgba(255,255,255,.4)" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`;
    if (def.slot === 'wrap') { const g = { bb: { x0: 0, x1: 40, yT: 0, yB: 40, s: 0.1 }, shape: { belt: 400, sill: 100 }, Y: (m) => 40 - m / 12, XF: () => 40, X: (m) => m / 12, L: 400 }; return `<svg viewBox="0 0 40 40" width="${size}" height="${size}"><defs><clipPath id="c${id}"><rect x="2" y="2" width="36" height="36" rx="9"/></clipPath>${wrapDefs(id, def)}</defs><g clip-path="url(#c${id})">${wrapLayer(id, def, g)}</g><rect x="2" y="2" width="36" height="36" rx="9" fill="none" stroke="rgba(255,255,255,.25)"/></svg>`; }
    if (def.slot === 'tint') return `<svg viewBox="0 0 40 40" width="${size}" height="${size}"><rect x="2" y="2" width="36" height="36" rx="9" fill="#9fd0ee"/><rect x="2" y="2" width="36" height="36" rx="9" fill="rgba(6,10,16,${def.opacity})"/><rect x="2" y="2" width="36" height="36" rx="9" fill="none" stroke="rgba(255,255,255,.25)"/></svg>`;
    return '';
  };
  CR.lightsOnDemo = null;
  G.CarRender = CR;
})(window.G);
