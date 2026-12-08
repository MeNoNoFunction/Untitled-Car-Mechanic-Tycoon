/* Vehicle performance simulation & compatibility rules.
   Parts interact: power is limited by fuel + cooling, strength by internals, torque by clutch/gearbox/axle ratings,
   acceleration comes from a real gear-by-gear simulation with a traction limit, etc. */
(function (G) {
  'use strict';
  const { U, Data: D } = G;
  const Stats = {};
  const ORDER = ['drivetrain', 'engine', 'induction', 'transmission', 'clutch', 'differential', 'axles', 'fenders', 'wheels', 'tires', 'rotors', 'calipers', 'bbk'];
  const MPH = 2.23694, G0 = 9.81, RHO = 1.2;

  /* ---------------- stock fitting ---------------- */
  Stats.stockIds = (veh) => {
    const ids = {};
    D.slots.forEach(s => {
      if (s.id === 'engine') ids.engine = veh.engine;
      else if (s.id === 'transmission') ids.transmission = veh.transmission;
      else if (s.id === 'drivetrain') ids.drivetrain = 'oem_drivetrain_' + veh.layout;
      else if (s.id === 'paint') ids.paint = veh.colors[0];
      else if (s.id === 'tint') ids.tint = 'tint_0';
      else if (D.partById[`oem_${s.id}_${veh.grade}`]) ids[s.id] = `oem_${s.id}_${veh.grade}`;
    });
    return ids;
  };
  Stats.stockVariant = (veh, def) => {
    if (!def.variants) return null;
    if (def.slot === 'wheels') return { size: veh.wheel };
    if (def.slot === 'tires') return { width: veh.tire };
    return D.defaultVariant(def);
  };
  Stats.fitStock = (car) => {
    const veh = D.vehicleById[car.model]; const ids = Stats.stockIds(veh);
    car.parts = {};
    for (const slot in ids) { const def = D.partById[ids[slot]]; car.parts[slot] = { id: def.id, c: 1, v: Stats.stockVariant(veh, def) }; }
  };
  // make sure required slots exist (used on load)
  Stats.repair = (car) => {
    const veh = D.vehicleById[car.model]; const ids = Stats.stockIds(veh);
    for (const k in car.parts) { if (!car.parts[k] || !D.partById[car.parts[k].id]) delete car.parts[k]; }
    D.slots.forEach(s => {
      if (s.required && !car.parts[s.id] && ids[s.id]) { const def = D.partById[ids[s.id]]; car.parts[s.id] = { id: def.id, c: 1, v: Stats.stockVariant(veh, def) }; }
    });
  };
  const stockWeightCache = {};
  Stats.stockWeight = (veh) => {
    if (stockWeightCache[veh.id] != null) return stockWeightCache[veh.id];
    const ids = Stats.stockIds(veh); let w = 0;
    for (const slot in ids) { const def = D.partById[ids[slot]]; w += def.weight * D.variantWeightMult(def, Stats.stockVariant(veh, def)); }
    return (stockWeightCache[veh.id] = w);
  };

  /* ---------------- price helpers ---------------- */
  Stats.partPrice = (def, v) => Math.round(def.price * D.variantPriceMult(def, v));
  Stats.partWeight = (def, v) => def.weight * D.variantWeightMult(def, v);
  Stats.layoutOf = (car) => { const p = car.parts.drivetrain; return p ? D.partById[p.id].layout : D.vehicleById[car.model].layout; };

  /* ---------------- requirements / compatibility ---------------- */
  Stats.locked = (def) => {
    const r = def.req || {}; const M = G.Mods;
    if (r.level && G.S.level < r.level) return `Requires level ${r.level}`;
    if (r.tags) for (const t of r.tags) if (!M.has(t)) return M.tagSource(t);
    return null;
  };
  Stats.compat = (car, def, v) => {
    const veh = D.vehicleById[car.model]; const reasons = []; const c = def.compat || {};
    const P = car.parts; const def_ = (s) => P[s] ? D.partById[P[s].id] : null;
    const wheelSize = P.wheels && P.wheels.v ? P.wheels.v.size : veh.wheel;
    switch (def.slot) {
      case 'engine': if (def.bay > veh.bay) reasons.push(`Too big for the ${veh.name}'s engine bay`); break;
      case 'induction': { const e = def_('engine'); if (e && e.aspiration !== 'na') reasons.push('Engine is already turbo/supercharged'); break; }
      case 'transmission': { const l = Stats.layoutOf(car); if (def.layouts && !def.layouts.includes(l)) reasons.push(`Doesn't fit ${l} layout`); break; }
      case 'drivetrain': if (!veh.layouts.includes(def.layout)) reasons.push(`${veh.name} can't be converted to ${def.layout}`); break;
      case 'wheels': if (v && v.size > veh.maxWheel) reasons.push(`Max wheel size is ${veh.maxWheel}"`); break;
      case 'tires': { const f = def_('fenders'); const mx = veh.maxTire + (f ? f.widthBonus || 0 : 0); if (v && v.width > mx) reasons.push(`Max tire width is ${mx} mm (try wider fenders)`); break; }
      case 'rotors': case 'bbk': if (c.minWheel && wheelSize < c.minWheel) reasons.push(`Needs ${c.minWheel}"+ wheels`); break;
    }
    if (c.notStyles && c.notStyles.includes(veh.style)) reasons.push(`Doesn't suit a ${veh.style}`);
    if (c.styles && !c.styles.includes(veh.style)) reasons.push('Not available for this body style');
    return { ok: reasons.length === 0, reasons };
  };
  Stats.maxTire = (car) => { const veh = D.vehicleById[car.model]; const f = car.parts.fenders; return veh.maxTire + (f ? D.partById[f.id].widthBonus || 0 : 0); };
  Stats.validVariants = (car, def) => {
    if (!def.variants) return null; const k = D.variantKey(def); const vals = def.variants[k].values;
    const veh = D.vehicleById[car.model];
    return vals.filter(val => {
      if (def.slot === 'wheels') return val <= veh.maxWheel && val >= 14;
      if (def.slot === 'tires') return val <= Stats.maxTire(car);
      return true;
    });
  };
  Stats.autoFit = (car, slot) => {
    const veh = D.vehicleById[car.model]; const cands = (D.bySlot[slot] || []).filter(p => p.oem);
    const pref = D.partById[`oem_${slot}_${veh.grade}`];
    const order = pref ? [pref].concat(cands.filter(p => p !== pref)) : cands;
    const prev = car.parts[slot] ? D.partById[car.parts[slot].id] : null;
    if (slot === 'transmission') order.sort((a, b) => (prev && b.type === prev.type ? 1 : 0) - (prev && a.type === prev.type ? 1 : 0) || b.cap - a.cap);
    for (const d of order) {
      const v = Stats.stockVariant(veh, d); const r = Stats.compat(car, d, v);
      if (r.ok) { car.parts[slot] = { id: d.id, c: 1, v }; return d; }
    }
    return null;
  };
  // Remove parts that no longer fit; returns removed items + messages
  Stats.enforce = (car) => {
    const removed = [], msgs = []; const veh = D.vehicleById[car.model];
    for (let pass = 0; pass < 5; pass++) {
      let changed = false;
      for (const slot of ORDER) {
        const it = car.parts[slot]; if (!it) continue; const def = D.partById[it.id];
        if (slot === 'tires' && it.v) { const mx = Stats.maxTire(car); if (it.v.width > mx) { const vals = def.variants.width.values.filter(x => x <= mx); it.v = { width: vals[vals.length - 1] }; msgs.push(`Tires resized to ${it.v.width} mm`); } }
        if (slot === 'wheels' && it.v && it.v.size > veh.maxWheel) it.v = { size: veh.maxWheel };
        const r = Stats.compat(car, def, it.v);
        if (!r.ok) {
          delete car.parts[slot]; removed.push(it); msgs.push(`${def.name} removed: ${r.reasons[0]}`); changed = true;
          const fit = D.slotById[slot].required ? Stats.autoFit(car, slot) : null;
          if (fit) msgs.push(`Fitted ${fit.name}`);
        }
      }
      if (!changed) break;
    }
    return { removed, msgs };
  };

  /* ---------------- torque curve model ---------------- */
  const kindShape = { na: [0.62, 1.7, 0.4], turbo: [0.5, 1.2, 0.45], sc: [0.46, 0.95, 0.5] };
  const smooth = (t) => { t = U.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  function makeCurve(kind, lag, redline, hp) {
    const [xp, k, fl] = kindShape[kind] || kindShape.na;
    const shape = (x) => {
      let s = Math.max(fl, 1 - k * (x - xp) * (x - xp)); if (x < 0.2) s *= 0.55 + 0.45 * smooth(x / 0.2);
      if (kind === 'turbo' && lag > 0) s *= 1 - lag * (1 - smooth((x - 0.22 - lag * 0.2) / 0.3));
      return s;
    };
    let maxP = 0; for (let x = 0.15; x <= 1.0001; x += 0.01) maxP = Math.max(maxP, shape(x) * x * redline / 5252);
    const pk = hp / maxP; // peak torque scale (lb-ft)
    return { shape, pk, tq: (x) => pk * shape(x), hp: (x) => pk * shape(x) * x * redline / 5252 };
  }

  /* ---------------- main computation ---------------- */
  const cache = new Map();
  function resolve(car, over) {
    const m = {};
    D.slots.forEach(s => {
      let it = over && (s.id in over) ? over[s.id] : car.parts[s.id];
      if (it) { const def = D.partById[it.id]; if (def) m[s.id] = { def, v: it.v, c: it.c == null ? 1 : it.c, id: it.id }; }
    });
    return m;
  }
  function cacheKey(car, over) {
    let k = car.model + '|' + Math.round(car.condition / 2) + '|' + Math.round(car.mileage / 20000) + '|' + JSON.stringify(car.tune) + '|' + (G.Mods ? G.Mods.sig : '');
    D.slots.forEach(s => { const it = over && (s.id in over) ? over[s.id] : car.parts[s.id]; if (it) k += '|' + it.id + (it.v ? Object.values(it.v)[0] : '') + (it.c != null && it.c < 1 ? '~' + Math.round(it.c * 10) : ''); });
    return k;
  }

  Stats.compute = (car, over) => {
    const out = Stats.computeCached(car, over);
    out.value = Stats.value(car, { over }); // value depends on live market demand, so never cached
    return out;
  };
  Stats.computeCached = (car, over) => {
    const key = cacheKey(car, over);
    if (cache.has(key)) return cache.get(key);
    const out = compute(car, over);
    if (cache.size > 300) cache.clear();
    cache.set(key, out); return out;
  };

  function compute(car, over) {
    const veh = D.vehicleById[car.model]; const P = resolve(car, over); const T = car.tune; const M = G.mods || {};
    const ch = veh.chassis; const out = { issues: [], flags: {}, running: true };
    const eng = P.engine && P.engine.def;
    D.slots.forEach(s => { if (s.required && !P[s.id]) { out.running = false; out.issues.push(`Missing ${s.label}`); } });
    if (!eng) { return Object.assign(out, { hp: 0, tq: 0, mass: veh.weight, t060: 99, top: 0, handling: 0, braking: 0, reliability: 0, mpg: 0, value: 0, pi: 0, rank: 'E', style: 0, comfort: 0, curve: null, qm: 99, veh }); }
    const g = (s, k, d) => (P[s] && P[s].def[k] != null ? P[s].def[k] : (d == null ? 0 : d));
    const cond = U.clamp(car.condition, 0, 100) / 100;

    // ---------- engine power ----------
    let add = g('intake', 'hp') + g('exhaust', 'hp') + g('fuel', 'hp');
    const ecu = P.ecu && P.ecu.def; const ecuTuned = ecu && !ecu.locked;
    let ecuRisk = 0;
    if (ecuTuned) {
      const gain = (0.55 + 0.9 * T.ecu) * (1 + (M.tuneBonus || 0));
      add += ecu.hp * gain; ecuRisk = ecu.risk * (0.25 + 1.5 * T.ecu);
    }
    let kind = eng.aspiration, effi = kind === 'turbo' ? 0.8 : kind === 'sc' ? 0.7 : 0, lag = kind === 'turbo' ? 0.5 : 0, boostNow = eng.boost || 0, baseBoost = boostNow;
    if (P.induction && eng.aspiration === 'na') { const ind = P.induction.def; kind = ind.kind; effi = ind.eff; lag = ind.lag; boostNow = ind.boost; baseBoost = 0; }
    const boostDelta = (ecuTuned && boostNow > 0) ? T.boost * ecu.boostMax * 0.8 : 0;
    const tunedBoost = boostNow + boostDelta;
    const forcedMult = boostNow > 0 ? (1 + tunedBoost / 14.7 * effi) / (1 + baseBoost / 14.7 * effi) : 1;
    const hpRaw = eng.hp * (1 + add) * forcedMult;

    // fuel limit
    const fuelCap = eng.hp * g('fuel', 'flow', 1.2);
    let hpA = hpRaw, leanFrac = 0;
    if (hpRaw > fuelCap) { hpA = fuelCap + (hpRaw - fuelCap) * 0.35; leanFrac = (hpRaw - fuelCap) / hpRaw; out.flags.lean = true; out.issues.push('Fuel system maxed out — engine running lean'); }
    // cooling limit
    const heatRatio = (hpRaw / (eng.hp * 1.3)) / g('cooling', 'cap', 1);
    let heatPen = 0; if (heatRatio > 1) { heatPen = Math.min(0.16, (heatRatio - 1) * 0.2); out.flags.heat = true; out.issues.push('Cooling insufficient — heat soak'); }
    // internals strength
    const strength = eng.strength * g('internals', 'strength', 1);
    const stress = hpRaw / (eng.hp * strength); out.stress = stress;
    if (stress > 1) { out.flags.stress = true; out.issues.push('Internals overstressed — risk of failure'); }
    const redline = eng.redline + g('internals', 'rpm') + (ecuTuned ? g('ecu', 'rpm') : 0);
    const condMult = 0.9 + 0.1 * cond;
    const hp = hpA * (1 - heatPen) * condMult;
    const curve = makeCurve(kind, lag, redline, hp);
    const tqPeak = curve.pk * Math.max(...[0.3, 0.4, 0.5, 0.6, 0.7].map(x => curve.shape(x)));

    // ---------- drivetrain ----------
    const trans = P.transmission && P.transmission.def, dt = P.drivetrain && P.drivetrain.def, diff = P.differential && P.differential.def, ax = P.axles && P.axles.def, clutch = P.clutch && P.clutch.def;
    const layout = dt ? dt.layout : veh.layout;
    const lossBase = (dt ? dt.loss : 0.14) + (ax ? ax.loss || 0 : 0);
    let eff = (trans ? trans.eff : 0.9) * (diff ? diff.eff || 0.985 : 0.985) * (1 - lossBase);
    const hasClutch = trans && (trans.type === 'manual' || trans.type === 'seq');
        // factory parts that shipped with this car are matched to its factory engine
    const sIds = Stats.stockIds(veh), stockTq = D.partById[veh.engine].tq * 1.3;
    const own = (slot, def) => def && def.oem && P[slot] && P[slot].id === sIds[slot];
    const capOf = (slot, def) => own(slot, def) ? Math.max(def.cap, stockTq) : def.cap;
    const clutchCap2 = hasClutch && clutch ? capOf('clutch', clutch) : 99999;
    const axCap = ax ? capOf('axles', ax) : 99999, trCap = trans ? capOf('transmission', trans) : 99999;
    let drivePen = 0;
    const overRate = (tq, cap, w) => tq > cap ? (tq / cap - 1) * w : 0;
    if (tqPeak > clutchCap2) { eff *= Math.pow(U.clamp(clutchCap2 / tqPeak, 0.6, 1), 0.8); out.flags.slip = true; out.issues.push('Clutch slipping — torque exceeds rating'); }
    drivePen += overRate(tqPeak, clutchCap2, 30) + overRate(tqPeak, trCap, 55) + overRate(tqPeak, axCap, 40);
    if (tqPeak > trCap) { out.flags.transOver = true; out.issues.push('Gearbox torque rating exceeded'); }
    if (tqPeak > axCap) { out.flags.axleOver = true; out.issues.push('Axles overloaded'); }
    const wheelHp = hp * eff;

    // ---------- mass ----------
    let curW = 0; for (const s in P) curW += Stats.partWeight(P[s].def, P[s].v);
    const mass = Math.max(400, veh.weight + curW - Stats.stockWeight(veh));

    // ---------- tires / traction ----------
    const tire = P.tires && P.tires.def, tw = P.tires && P.tires.v ? P.tires.v.width : veh.tire;
    const whl = P.wheels && P.wheels.def, wsize = P.wheels && P.wheels.v ? P.wheels.v.size : veh.wheel;
    const widthF = Math.pow(tw / 205, 0.28);
    const wheelGrip = whl ? whl.grip || 0 : 0;
    const mu = U.clamp((tire ? tire.grip : 0.9) * widthF * 1.05 + wheelGrip, 0.5, 1.95);
    const muL = U.clamp((tire ? tire.launch : 0.9) * widthF * 1.05 + wheelGrip, 0.5, 2.1);
    const bias = veh.bias; const fdrv = layout === 'FWD' ? bias - 0.1 : layout === 'RWD' ? (1 - bias) + 0.1 : 0.93;
    const diffTrac = diff ? diff.traction || 0 : 0;

    // ---------- aero ----------
    const cdAdd = ['bumper', 'hood', 'spoiler', 'fenders', 'skirts', 'bodykit'].reduce((a, s) => a + g(s, 'cd'), 0);
    const dfCl = ['bumper', 'spoiler', 'fenders', 'skirts', 'bodykit'].reduce((a, s) => a + g(s, 'df'), 0);
    const widthAdd = P.fenders ? (P.fenders.def.widthBonus || 0) : 0;
    const wTireExtra = Math.max(0, tw - veh.tire) / 1000; // wider tires = more drag
    const area = ch.area * (1 + widthAdd / 3000 + wTireExtra * 0.05);
    const susp = P.suspension && P.suspension.def;
    const ride = susp ? (susp.adj ? susp.rideMin + (susp.rideMax - susp.rideMin) * T.ride : (susp.ride || 0)) : 0;
    const rideDrop = -ride;
    const CdA = (ch.cd + cdAdd - Math.min(0.03, Math.max(0, rideDrop) * 0.0003)) * area;

    // ---------- gearing & simulation ----------
    const gears = trans ? trans.gears : [3.5, 2, 1.4, 1, 0.8];
    const fdBase = diff ? (P.differential.v && P.differential.v.ratio ? P.differential.v.ratio : diff.fd) : 3.9;
    const fdScale = 0.86 + 0.28 * T.gear; const fd = fdBase * fdScale;
    const r = veh.od / 2000; // tire radius (m)
    const shift = Math.max(0.02, (trans ? trans.shift : 0.4) + (hasClutch && clutch ? clutch.shift || 0 : 0));
    const sim = simulate({ curve, redline, gears, fd, eff, r, mass: mass + 80, mu: muL, fdrv, diffTrac, CdA, dfCl, area, shift, kind });
    // top speed: best-gear power vs drag
    let top = 0;
    for (let v = 15; v < 170; v += 0.5) {
      let best = 0;
      for (let i = 0; i < gears.length; i++) { const rpm = v / r * gears[i] * fd * 60 / (2 * Math.PI); const x = rpm / redline; if (x <= 1.0 && x > 0.2) best = Math.max(best, curve.hp(x)); }
      if (best <= 0) { top = v - 0.5; out.flags.gearLimited = true; break; }
      const pw = best * eff * 745.7; const need = 0.5 * RHO * CdA * v * v * v + 0.013 * (mass + 80) * G0 * v;
      if (pw < need) { top = v; break; } top = v;
    }
    const topMph = top * MPH;

    // ---------- handling ----------
    let handling = ch.handling + g('suspension', 'handling') + g('swaybars', 'handling') + g('controlarms', 'handling') + g('differential', 'handling') + g('seats', 'handling') + g('rollcage', 'rigid') * 0.6;
    handling += (mu - 1.0) * 20; handling += (1450 - mass) * 0.009; handling += dfCl * 30;
    handling += Math.min(3, Math.max(0, rideDrop) / 14) - Math.max(0, rideDrop - 80) / 10;
    if (susp && susp.adj) handling += 3 * (1 - Math.abs(T.damp - 0.6) * 2);
    handling += layout === 'AWD' ? 2 : layout === 'FWD' ? -1 : 0;
    handling *= 0.9 + 0.1 * cond; handling = U.clamp(handling, 5, 100);

    // ---------- braking ----------
    const bb = P.bbk && P.bbk.def;
    let force = (bb ? bb.force * (bb.mult || 1) : g('rotors', 'force', 1) * g('calipers', 'mult', 1)) * g('pads', 'mult', 1);
    const fade = (bb ? bb.fade : g('rotors', 'fade', 1)) * g('pads', 'fade', 1);
    const optBias = veh.bias * 0.9 + 0.05; const biasPen = 1 - Math.abs(T.bias - optBias) * 0.3;
    const brakeG = 0.72 * force * Math.pow(1400 / mass, 0.5) * biasPen * (0.92 + 0.08 * cond);
    const decel = Math.min(brakeG, mu * 0.97 + dfCl * 0.25);
    const stopFt = (26.82 * 26.82) / (2 * decel * G0) * 3.281;
    const physScore = U.clamp((decel - 0.45) / 1.05 * 100 * (0.88 + 0.12 * Math.min(fade, 1.6)), 0, 100);
    const braking = U.clamp(0.8 * physScore + 0.2 * ch.braking, 2, 100);

    // ---------- reliability ----------
    let rel = ch.reliability;
    for (const s in P) rel += P[s].def.rel || 0;
    rel -= (kind === 'turbo' ? 4 : kind === 'sc' ? 3 : 0) * (P.induction || eng.aspiration !== 'na' ? 1 : 0);
    const stressPen = stress > 0.85 ? (stress - 0.85) * 80 : 0;
    rel -= stressPen + leanFrac * 80 + Math.max(0, heatRatio - 1) * 35 + ecuRisk * 20 + drivePen;
    const wearW = { engine: 14, transmission: 8, clutch: 5, suspension: 4, rotors: 3, tires: 3, differential: 3 };
    for (const s in wearW) if (P[s]) rel -= (1 - P[s].c) * wearW[s];
    rel -= (tunedBoost - 14) > 0 ? (tunedBoost - 14) * 0.8 : 0;
    rel *= 0.55 + 0.45 * cond;
    const reliability = U.clamp(rel, 1, 100);

    // ---------- economy / comfort / style ----------
    const stockEng = D.partById[veh.engine];
    const mpgBase = ch.mpg * ((eng.mpg || 1) / (stockEng.mpg || 1)) * Math.pow(veh.weight / mass, 0.4) * Math.pow(stockEng.hp / Math.max(40, hp), 0.2);
    const mpg = U.clamp(mpgBase * (tire ? tire.mpg : 1) * g('fuel', 'mpg', 1) * (1 - Math.min(0.08, Math.max(0, CdA / area - ch.cd) * 2)), 5, 90);
    let looks = 0; for (const s in P) looks += P[s].def.looks || 0;
    const style = U.clamp(looks * 0.85, 0, 100);
    const comfort = U.clamp(38 + g('seats', 'comfort') * 2.5 + g('suspension', 'comfort') * 1.6 + g('materials', 'comfort') * 2 + g('rollcage', 'comfort') - Math.max(0, tw - 225) * 0.04, 0, 100);

    const t060 = sim.t060, rating = (() => {
      const a = U.clamp((12 - t060) / 9.8, 0, 1), tp = U.clamp((topMph - 85) / 155, 0, 1);
      return 100 * (0.42 * a + 0.16 * tp + 0.26 * handling / 100 + 0.16 * braking / 100);
    })();
    const rank = Stats.rank(rating);

    Object.assign(out, {
      veh, hp, hpRaw, tq: tqPeak, wheelHp, mass, pw: hp / (mass / 1000), lbPerHp: (mass * 2.20462) / Math.max(1, hp),
      t060: sim.t060, t0100: sim.t0100, qm: sim.qm, qmTrap: sim.qmTrap, top: topMph, handling, braking, stopFt, decel, reliability, mpg, style, comfort,
      pi: rating, rank, redline, boost: tunedBoost, aspiration: kind, layout, mu, muL, rideDrop, tireWidth: tw, wheelSize: wsize, cd: CdA / area, df: dfCl,
      eff, tqCap: Math.min(clutchCap2, trCap, axCap), profile: sim.profile, curveFn: curve, gears, fd, kind, lag,
      cfg: eng.cfg, disp: eng.disp, cond: car.condition, tireCompound: tire ? tire.compound : 'eco', fuelCap, stressRatio: stress, heatRatio
    });
    out.curve = (() => { const rp = [], hpv = [], tqv = []; for (let x = 0.15; x <= 1.0001; x += 0.025) { rp.push(Math.round(x * redline)); hpv.push(curve.hp(x)); tqv.push(curve.tq(x)); } return { rpm: rp, hp: hpv, tq: tqv }; })();
    return out;
  }

  function simulate(p) {
    const dt = 0.01; let t = 0, v = 0, x = 0, gi = 0, shiftLeft = 0; const n = p.gears.length;
    const res = { t060: 30, t0100: 40, qm: 60, qmTrap: 0, profile: [] }; let got60 = false, got100 = false, gotQm = false, nextRec = 0;
    const launchRpm = 0.58 * p.redline;
    while (t < 60 && !gotQm) {
      const G_ = p.gears[gi] * p.fd;
      let rpm = v / p.r * G_ * 60 / (2 * Math.PI);
      if (gi === 0 && rpm < launchRpm) rpm = launchRpm;
      const xr = rpm / p.redline;
      let F = 0;
      if (shiftLeft > 0) shiftLeft -= dt;
      else {
        if (xr > 0.985 && gi < n - 1) { gi++; shiftLeft = p.shift; }
        else if (xr <= 1.0) {
          const T = p.curve.tq(Math.max(xr, 0.15)) * 1.3558; // N·m
          const Fe = T * G_ * p.eff / p.r;
          const Ft = p.mu * (p.mass * G0 + 0.5 * RHO * p.dfCl * p.area * v * v) * p.fdrv * (1 + p.diffTrac);
          F = Math.min(Fe, Ft);
        }
      }
      const drag = 0.5 * RHO * p.CdA * v * v + 0.013 * p.mass * G0;
      const a = (F - drag) / (p.mass * 1.06);
      v = Math.max(0, v + a * dt); x += v * dt; t += dt;
      if (!got60 && v >= 26.82) { res.t060 = t; got60 = true; }
      if (!got100 && v >= 44.7) { res.t0100 = t; got100 = true; }
      if (t >= nextRec) { res.profile.push([t, x, v]); nextRec += 0.1; }
      if (x >= 402.3) { res.qm = t; res.qmTrap = v * MPH; gotQm = true; res.profile.push([t, x, v]); }
      if (!isFinite(v) || (t > 8 && v < 1)) break;
    }
    return res;
  }

  /* ---------------- ranking / value ---------------- */
  Stats.rank = (pi) => { const rs = D.config.perfRanks; let r = rs[0]; rs.forEach(x => { if (pi >= x.min) r = x; }); return r.name; };
  Stats.rankColor = (name) => (D.config.perfRanks.find(x => x.name === name) || D.config.perfRanks[0]).color;
  Stats.conditionFactor = (cond) => 0.3 + 0.7 * Math.pow(U.clamp(cond, 0, 100) / 100, 1.3);

  // partRate: what fraction of a part's list price counts towards the car's value
  Stats.value = (car, ctx) => {
    ctx = ctx || {};
    const veh = D.vehicleById[car.model]; const ids = Stats.stockIds(veh); const rate = ctx.partRate != null ? ctx.partRate : D.config.sell.installedPartValue;
    const demand = G.Market ? G.Market.demand(veh.class) : 1;
    const mileF = U.clamp(1 - car.mileage / 700000, 0.78, 1);
    let v = veh.price * (veh.valueBoost || 1) * Stats.conditionFactor(car.condition) * mileF * demand;
    let parts = 0; const P = resolve(car, ctx.over);
    for (const slot in P) {
      const it = P[slot]; if (it.id === ids[slot] || it.def.oem) continue;
      parts += Stats.partPrice(it.def, it.v) * (0.55 + 0.45 * it.c);
    }
    v += parts * rate;
    const running = !D.slots.some(s => s.required && !P[s.id]);
    if (!running) v *= 0.45;
    return Math.max(50, Math.round(v));
  };
  Stats.base = (modelId) => { const c = G.State.newCar(modelId, { condition: 100 }); return Stats.compute(c); };
  Stats.clearCache = () => cache.clear();

  G.Stats = Stats;
})(window.G);
