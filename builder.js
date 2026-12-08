/* Vehicle Builder: slot browser, part buying/installing, live stat preview, dyno curve, tuning. */
(function (G) {
  'use strict';
  const { U, Data: D, bus, UI } = G; const h = U.h;
  const B = { slot: 'engine', tab: 'shop', pick: {}, q: '', over: null };
  let R = {}; // live element references for soft updates

  /* ---------- shared dyno chart ---------- */
  UI.dynoSvg = (curve, o) => {
    o = o || {}; const W = 360, H = 160, pl = 34, pr = 10, pt = 10, pb = 22;
    if (!curve) return h('div.empty', { text: 'No engine installed' });
    const hpM = Math.max(...curve.hp), tqM = Math.max(...curve.tq); const top = Math.max(hpM, tqM) * 1.12 || 1;
    const rmin = curve.rpm[0], rmax = curve.rpm[curve.rpm.length - 1];
    const X = (r) => pl + (r - rmin) / (rmax - rmin) * (W - pl - pr), Y = (v) => pt + (1 - v / top) * (H - pt - pb);
    const path = (arr) => arr.map((v, i) => (i ? 'L' : 'M') + X(curve.rpm[i]).toFixed(1) + ' ' + Y(v).toFixed(1)).join('');
    let g = ''; const steps = 4; for (let i = 0; i <= steps; i++) { const v = top * i / steps; g += `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="rgba(255,255,255,.07)"/><text x="${pl - 5}" y="${Y(v) + 3}" fill="#8e99ad" font-size="9" text-anchor="end">${Math.round(v)}</text>`; }
    const rstep = rmax > 7000 ? 2000 : 1000; for (let r = Math.ceil(rmin / rstep) * rstep; r <= rmax; r += rstep) g += `<text x="${X(r)}" y="${H - 7}" fill="#8e99ad" font-size="9" text-anchor="middle">${r / 1000}k</text>`;
    const ih = curve.hp.indexOf(hpM), it = curve.tq.indexOf(tqM); const id = 'dy' + Math.floor(Math.random() * 1e6);
    const clip = o.animate ? `<clipPath id="${id}"><rect class="dclip" x="0" y="0" width="0" height="${H}"/></clipPath>` : '';
    const svg = h('div', { html: `<svg class="dynoc" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="height:${o.h || 150}px"><defs>${clip}<linearGradient id="${id}g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ffb224" stop-opacity=".35"/><stop offset="1" stop-color="#ffb224" stop-opacity="0"/></linearGradient></defs>${g}
      <g ${o.animate ? `clip-path="url(#${id})"` : ''}><path d="${path(curve.hp)} L${X(rmax)} ${Y(0)} L${X(rmin)} ${Y(0)}Z" fill="url(#${id}g)"/><path d="${path(curve.tq)}" fill="none" stroke="#38d6ff" stroke-width="2" stroke-linejoin="round"/><path d="${path(curve.hp)}" fill="none" stroke="#ffb224" stroke-width="2.4" stroke-linejoin="round"/>
      <circle cx="${X(curve.rpm[ih])}" cy="${Y(hpM)}" r="4" fill="#ffb224"/><circle cx="${X(curve.rpm[it])}" cy="${Y(tqM)}" r="4" fill="#38d6ff"/></g>
      <text x="${W - pr}" y="${pt + 8}" text-anchor="end" font-size="10" fill="#ffb224">● ${Math.round(hpM)} hp @ ${curve.rpm[ih]}</text><text x="${W - pr}" y="${pt + 21}" text-anchor="end" font-size="10" fill="#38d6ff">● ${Math.round(tqM)} lb-ft @ ${curve.rpm[it]}</text></svg>` });
    svg.peak = { hp: hpM, tq: tqM, hpR: curve.rpm[ih], tqR: curve.rpm[it] }; return svg;
  };

  function dynoRun(car) {
    const st = G.Dyno.run(car); if (!st) return; const holder = h('div'); const chart = UI.dynoSvg(st.curve, { animate: true, h: 200 }); holder.appendChild(chart);
    const read = h('div.row', { style: { justifyContent: 'center', marginTop: '8px', fontSize: '18px', fontWeight: 800 } }, h('span.muted', { text: 'RPM' }), h('b#dyrpm', { text: '—' }));
    holder.appendChild(read);
    let stop = null;
    UI.modal({ title: 'Dyno run', body: holder, wide: false, sticky: true, actions: [{ label: 'Done', cls: 'pri' }], onClose: () => { if (stop) stop(); G.Audio.engineStop(); },
      onOpen: () => {
        G.Audio.ensure(); G.Audio.engineStart(st.aspiration); const clip = U.$('.dclip', chart); const rp = st.curve.rpm; const lo = rp[0], hi = rp[rp.length - 1]; const out = U.$('#dyrpm', holder);
        stop = U.tween(0, 1, 3600, (v) => { clip.setAttribute('width', 360 * v); const rpm = lo + (hi - lo) * v; out.textContent = Math.round(rpm); const i = Math.min(rp.length - 1, Math.round(v * (rp.length - 1))); G.Audio.engineRpm(rpm, st.curve.hp[i] / Math.max(...st.curve.hp)); if (v >= 1) { G.Audio.engineStop(); out.textContent = Math.round(hi) + ' · redline'; G.FX.ring(innerWidth / 2, innerHeight / 2, 'rgba(255,178,36,.8)', 140); } }, U.easeInOut);
      } });
  }

  /* ---------- helpers ---------- */
  function getVar(car, def) {
    if (!def.variants) return null; const veh = G.Cars.vehicle(car); const k = D.variantKey(def); const valid = G.Stats.validVariants(car, def) || [];
    let p = B.pick[def.id]; if (p && valid.includes(p[k])) return p;
    const hint = def.slot === 'wheels' ? (car.parts.wheels && car.parts.wheels.v ? car.parts.wheels.v.size : veh.wheel) : def.slot === 'tires' ? (car.parts.tires && car.parts.tires.v ? car.parts.tires.v.width : veh.tire) : null;
    let v = D.defaultVariant(def, hint); if (!valid.includes(v[k]) && valid.length) v = { [k]: valid[Math.min(valid.length - 1, Math.floor(valid.length / 2))] };
    B.pick[def.id] = v; return v;
  }
  UI.getVar = getVar;
  const slotName = (id) => D.slotById[id].label;
  function partName(it) { const d = D.partById[it.id]; return d.name + (it.v ? ' · ' + D.variantLabel(d, it.v) : ''); }
  function curStats(car, over) { return G.Stats.compute(car, over); }
  function setPreview(car, over) { if (R.prev && R.prev.isConnected) R.prev.innerHTML = UI.carSvg(car, { id: 'b', over, lights: true }); }

  /* ---------- left: slots ---------- */
  function slotsPanel(car) {
    const col = h('div.col-scroll.keep');
    const sel = h('select.select', { style: { width: '100%' }, onchange: (e) => G.Cars.select(e.target.value) });
    G.S.cars.forEach(c => { const o = h('option', { value: c.uid, text: UI.carName(c) + (c.listed ? ' (listed)' : '') }); if (c.uid === car.uid) o.selected = true; sel.appendChild(o); });
    col.appendChild(h('div.row', sel, h('button.btn.sm.ico-only', { title: 'Rename', html: UI.icon('wrench', 16), onclick: () => rename(car) })));
    D.groups.forEach(grp => {
      const wrap = h('div.slotgroup', h('div.gh', UI.ic(grp.icon, 14), grp.label));
      D.slots.filter(s => s.group === grp.id).forEach(s => {
        const it = car.parts[s.id]; const def = it ? D.partById[it.id] : null;
        const btn = h('button.slotbtn' + (B.slot === s.id ? '.on' : ''), { onclick: () => { B.slot = s.id; B.q = ''; B.over = null; UI.refresh(); bus.emit('sfx', 'click'); } },
          UI.ic(G.Icons.has(s.icon) ? s.icon : 'cog', 20, B.slot === s.id ? '#ffb224' : undefined),
          h('div', h('div.nm', { text: s.label }), h('div.pn' + (!def && s.required ? '.miss' : ''), { text: def ? def.name : (s.required ? 'MISSING' : 'None') })),
          def ? UI.tierDots(def.oem ? 0 : def.tier) : null);
        wrap.appendChild(btn);
      });
      col.appendChild(wrap);
    });
    return col;
  }
  function rename(car) {
    const inp = h('input.input', { value: car.nick || '', placeholder: UI.carName({ model: car.model, nick: '' }), maxlength: 28, style: { width: '100%' } });
    UI.modal({ title: 'Nickname', body: inp, actions: [{ label: 'Cancel', cls: 'ghost' }, { label: 'Save', cls: 'pri', fn: () => { car.nick = inp.value.trim().slice(0, 28); bus.emit('car:changed', car); UI.refresh(); } }], onOpen: () => setTimeout(() => inp.focus(), 50) });
  }

  /* ---------- center: preview, stats, tune ---------- */
  function statsPanel(st) {
    const p = h('div.panel', h('h3', UI.ic('stats', 14), 'Performance'));
    if (!st.running) p.appendChild(h('div.issue.bad', UI.ic('cross', 14), 'Vehicle is not roadworthy: ' + st.issues.slice(0, 3).join(', ')));
    const bars = h('div.col');
    const add = (l, v, max, cls, txt) => bars.appendChild(h('div.stat', h('span', { text: l }), UI.bar(v / max, cls), h('b', { text: txt })));
    add('Power', st.hp, Math.max(600, st.hp * 1.1), 'mg', Math.round(st.hp) + ' hp'); add('Handling', st.handling, 100, 'cy', Math.round(st.handling)); add('Braking', st.braking, 100, 'cy', Math.round(st.braking));
    add('Reliab.', st.reliability, 100, 'gn', Math.round(st.reliability)); add('Style', st.style, 100, '', Math.round(st.style)); add('Comfort', st.comfort, 100, 'gn', Math.round(st.comfort));
    p.appendChild(bars);
    p.appendChild(h('div.kv', { style: { marginTop: '12px' } },
      h('span', { text: 'Torque' }), h('b', { text: Math.round(st.tq) + ' lb-ft' }), h('span', { text: 'Weight' }), h('b', { text: Math.round(st.mass) + ' kg' }), h('span', { text: 'Power / weight' }), h('b', { text: Math.round(st.pw) + ' hp/t' }),
      h('span', { text: '0–60 mph' }), h('b', { text: st.running ? st.t060.toFixed(2) + ' s' : '—' }), h('span', { text: '0–100 mph' }), h('b', { text: st.running ? st.t0100.toFixed(2) + ' s' : '—' }),
      h('span', { text: '¼ mile' }), h('b', { text: st.running ? st.qm.toFixed(2) + ' s @ ' + Math.round(st.qmTrap) + ' mph' : '—' }), h('span', { text: 'Top speed' }), h('b', { text: Math.round(st.top) + ' mph' }),
      h('span', { text: '60–0 stop' }), h('b', { text: Math.round(st.stopFt) + ' ft' }), h('span', { text: 'Fuel economy' }), h('b', { text: st.mpg.toFixed(1) + ' mpg' }), h('span', { text: 'Layout' }), h('b', { text: st.layout }),
      h('span', { text: 'Torque limit' }), h('b', { text: Math.round(st.tqCap) + ' Nm' }), h('span', { text: 'Value' }), h('b.price', { text: U.money(st.value) })));
    if (st.issues.length && st.running) { const box = h('div', { style: { marginTop: '8px' } }); st.issues.forEach(i => box.appendChild(h('div.issue', UI.ic('bolt', 14), i))); p.appendChild(box); }
    return p;
  }
  function tunePanel(car, st) {
    const p = h('div.panel', h('h3', UI.ic('cog', 14), 'Tuning'));
    const ecu = car.parts.ecu ? D.partById[car.parts.ecu.id] : null; const susp = car.parts.suspension ? D.partById[car.parts.suspension.id] : null;
    const ecuOk = !!(ecu && !ecu.oem); const boostOk = ecuOk && st.aspiration !== 'na'; const adj = !!(susp && susp.adj);
    const rows = [['ecu', 'ECU tune', 'Safe', 'Aggressive', ecuOk, 'Needs an aftermarket ECU'], ['boost', 'Boost', 'Low', 'High', boostOk, ecuOk ? 'Needs forced induction' : 'Needs aftermarket ECU + forced induction'],
      ['gear', 'Gearing', 'Short', 'Tall', true, ''], ['ride', 'Ride height', 'Low', 'High', adj, 'Needs adjustable suspension'], ['damp', 'Damping', 'Soft', 'Stiff', adj, 'Needs adjustable suspension'], ['bias', 'Brake bias', 'Front', 'Rear', true, '']];
    const t = h('div.tune'); R.tune = {};
    rows.forEach(([k, label, lo, hi, ok, why]) => {
      const val = h('span', { text: Math.round(car.tune[k] * 100) + '%' });
      const sl = UI.range(0, 1, 0.01, car.tune[k], (v) => { val.textContent = Math.round(v * 100) + '%'; car.tune[k] = v; softUpdate(true); }, (v) => { G.Cars.setTune(car, k, v); }); if (!ok) { sl.disabled = true; sl.style.opacity = .35; }
      t.appendChild(h('div.tr', h('div.lab', h('b', { text: label }), val), sl, h('div.row', { style: { justifyContent: 'space-between', fontSize: '10px' } }, h('span.dim', { text: lo }), ok ? null : h('span.warn', { text: why }), h('span.dim', { text: hi }))));
    });
    p.appendChild(t); p.appendChild(h('button.btn.sm', { style: { marginTop: '10px' }, text: 'Reset tune', onclick: () => { Object.keys(car.tune).forEach(k => car.tune[k] = 0.5); G.Stats.clearCache(); bus.emit('car:changed', car); UI.refresh(); } }));
    return p;
  }
  function dynoPanel(st) {
    const p = h('div.panel', h('h3', UI.ic('trend', 14), 'Dyno'), R.dynoHolder = h('div')); R.dynoHolder.appendChild(UI.dynoSvg(st.curve));
    p.appendChild(h('div.row', { style: { marginTop: '8px' } }, h('span.muted', { style: { fontSize: '12px' }, text: st.running ? `Redline ${st.redline} rpm${st.boost ? ' · ' + st.boost.toFixed(1) + ' psi' : ''}` : '' }), h('div.sp'),
      G.Dyno.available() ? h('button.btn.cy.sm', { text: 'Dyno run', onclick: () => dynoRun(G.Cars.selected()) }) : h('span.chip', { title: G.Mods.tagSource('dyno'), text: 'Dyno locked' })));
    return p;
  }

  /* ---------- right: parts ---------- */
  function currentCard(car) {
    const s = D.slotById[B.slot]; const it = car.parts[B.slot]; const def = it ? D.partById[it.id] : null;
    const card = h('div.panel', h('h3', UI.ic(G.Icons.has(s.icon) ? s.icon : 'cog', 14), s.label, s.required ? UI.chip('required', 'am') : null, s.applied ? UI.chip('applied', 'cy') : null));
    if (!def) { card.appendChild(h('div.' + (s.required ? 'issue' : 'muted'), { text: s.required ? 'Nothing fitted. The car will not run until you install a part.' : 'Nothing installed.' })); return card; }
    const row = h('div.row', h('div.partrow.cur', { style: { flex: 1 } }, h('div.ph', UI.partThumb(def, it.v)), h('div.pt', h('b', { text: partName(it) }), h('div.meta', def.oem ? UI.chip('Stock', 'cy') : UI.chip(def.brand), it.c < 1 ? UI.chip(Math.round(it.c * 100) + '% cond', it.c < 0.5 ? 'dn' : '') : null, UI.partChips(def, it.v).slice(0, 4).map(c => UI.chip(c))), h('span'))));
    card.appendChild(row);
    if (!s.applied || s.id === 'wrap') { card.appendChild(h('div.row', { style: { marginTop: '8px' } }, h('div.sp'), h('button.btn.sm' + (car.listed ? '.off' : ''), { text: s.id === 'wrap' ? 'Remove wrap' : 'Remove → stock room', onclick: () => G.Cars.removePart(car, B.slot) }))); }
    return card;
  }
  function partRow(car, def, base, o) {
    o = o || {}; const v = o.item ? o.item.v : getVar(car, def); const slot = def.slot; const applied = D.slotById[slot].applied;
    const over = { [slot]: { id: def.id, v, c: o.item ? o.item.c : 1 } };
    const st = curStats(car, over); const lock = G.Stats.locked(def); const cmp = G.Stats.compat(car, def, v);
    const cur = car.parts[slot] && car.parts[slot].id === def.id && JSON.stringify(car.parts[slot].v || null) === JSON.stringify(v || null);
    const cost = o.item ? 0 : G.Eco.partCost(def, v);
    const row = h('div.partrow' + (cur ? '.cur' : '') + ((lock || !cmp.ok) && !o.item ? '.locked' : ''));
    row.addEventListener('mouseenter', () => { B.over = over; setPreview(car, over); }); row.addEventListener('mouseleave', () => { B.over = null; setPreview(car); });
    const pt = h('div.pt', h('div.row', { style: { gap: '6px' } }, h('b', { text: def.name }), UI.tierDots(def.tier)),
      h('div.meta', UI.chip(def.brand), o.item ? UI.chip(Math.round(o.item.c * 100) + '% cond', o.item.c < 0.5 ? 'dn' : 'up') : null, UI.partChips(def, v).map(c => UI.chip(c))));
    if (!cur && st.running !== undefined && !lock) { const base_ = base; const d = UI.deltaChips(base_, st); if (d.length) pt.appendChild(h('div.delta', d)); }
    if (lock) pt.appendChild(h('div.issue', UI.ic('lock', 13), lock)); else if (!cmp.ok) pt.appendChild(h('div.issue', UI.ic('cross', 13), cmp.reasons[0]));
    if (def.variants && !o.item) pt.appendChild(UI.variantSelect(car, def, v, (nv) => { B.pick[def.id] = nv; UI.refresh(); }));
    if (def.desc) pt.appendChild(h('div.dim', { style: { fontSize: '11px' }, text: def.desc }));
    const pa = h('div.pa');
    if (cur) pa.appendChild(UI.chip('Installed', 'up', 'check'));
    else if (o.item) {
      pa.appendChild(h('button.btn.good.sm' + (car.listed || !cmp.ok ? '.off' : ''), { text: 'Install', onclick: () => G.Cars.installFromInv(car, o.item.uid) }));
      pa.appendChild(h('button.btn.sm', { text: 'Sell ' + U.money(G.Eco.partSellValue(o.item)), onclick: () => G.Cars.sellItem(o.item.uid) }));
    } else if (!lock) {
      const ok = cmp.ok && !car.listed;
      pa.appendChild(h('div.price', { text: U.money(cost) }));
      pa.appendChild(h('button.btn.pri.sm' + (ok ? '' : '.off'), { data: { cost }, text: applied ? 'Apply' : 'Buy & install', onclick: (e) => { if (!ok) return bus.emit('deny', { msg: car.listed ? 'Car is listed for sale' : cmp.reasons[0] }); const r = applied ? G.Cars.applyCosmetic(car, def.id) : G.Cars.buyAndInstall(car, def.id, v); if (r) { B.over = null; } } }));
      if (!applied) pa.appendChild(h('button.btn.sm', { data: { cost }, text: 'Buy to stock', onclick: () => G.Cars.buyPart(def.id, v) }));
    } else pa.appendChild(h('div.price.no', { text: U.money(G.Stats.partPrice(def, v)) }));
    row.append(h('div.ph', UI.partThumb(def, v)), pt, pa); return row;
  }
  function renderList(car, box) {
    U.clear(box); const base = curStats(car); const q = B.q.toLowerCase();
    if (B.tab === 'stock') {
      const items = G.S.inventory.filter(i => D.partById[i.id].slot === B.slot && (!q || D.partById[i.id].name.toLowerCase().includes(q)));
      if (!items.length) { box.appendChild(h('div.empty', { text: 'No spare ' + slotName(B.slot).toLowerCase() + ' parts in your stock room.' })); return; }
      items.forEach(it => box.appendChild(partRow(car, D.partById[it.id], base, { item: it }))); return;
    }
    let defs = (D.bySlot[B.slot] || []).filter(d => !d.oem && (!q || d.name.toLowerCase().includes(q) || d.brand.toLowerCase().includes(q)));
    defs.sort((a, b) => (G.Stats.locked(a) ? 1 : 0) - (G.Stats.locked(b) ? 1 : 0) || a.tier - b.tier || a.price - b.price);
    if (!defs.length) box.appendChild(h('div.empty', { text: 'No parts match.' }));
    defs.forEach(d => box.appendChild(partRow(car, d, base)));
  }
  function partsPanel(car) {
    const col = h('div.col-scroll.keep'); col.appendChild(currentCard(car));
    const n = G.S.inventory.filter(i => D.partById[i.id].slot === B.slot).length;
    const box = h('div.col'); R.list = box;
    const q = h('input.input', { placeholder: 'Search parts…', value: B.q, style: { flex: 1, minWidth: 0 }, oninput: (e) => { B.q = e.target.value; renderList(car, box); } });
    col.appendChild(h('div.row', h('div.tabs', h('button.tab' + (B.tab === 'shop' ? '.on' : ''), { text: 'Shop', onclick: () => { B.tab = 'shop'; UI.refresh(); } }), h('button.tab' + (B.tab === 'stock' ? '.on' : ''), { text: 'Stock room' + (n ? ` (${n})` : ''), onclick: () => { B.tab = 'stock'; UI.refresh(); } })), q));
    col.appendChild(box); renderList(car, box); return col;
  }

  /* ---------- assemble ---------- */
  function softUpdate(light) {
    const car = G.Cars.selected(); if (!car || UI.curName !== 'builder' || !R.stat || !R.stat.isConnected) return;
    const st = curStats(car); setPreview(car, B.over);
    const ns = statsPanel(st); R.stat.replaceWith(ns); R.stat = ns; if (R.rank) { const r = UI.rankBadge(st.rank, true); R.rank.replaceWith(r); R.rank = r; }
    if (R.dynoHolder) { U.clear(R.dynoHolder); R.dynoHolder.appendChild(UI.dynoSvg(st.curve)); }
  }
  const softDeb = U.raf(() => softUpdate());

  G.UI.register('builder', {
    label: 'Vehicle Builder', icon: 'builder',
    events: ['install', 'uninstall', 'inventory', 'car:select', 'car:bought', 'car:sold', 'mods', 'research:done', 'equip:bought'],
    mount(root) {
      const car = G.Cars.selected(); U.clear(root); root.style.padding = '12px';
      if (!car) { root.appendChild(h('div.empty', { text: 'No vehicle selected.' })); return; }
      if (!D.slotById[B.slot]) B.slot = 'engine';
      const st = curStats(car); const veh = G.Cars.vehicle(car);
      R.prev = h('div'); R.prev.innerHTML = UI.carSvg(car, { id: 'b', lights: true });
      R.rank = UI.rankBadge(st.rank, true);
      const preview = h('div.preview', R.prev, h('div.tl', h('b', { style: { fontSize: '16px' }, text: UI.carName(car) }), h('div.muted', { style: { fontSize: '12px' }, text: `${veh.brand} ${veh.name} · ${st.layout} · ${st.cfg}${st.aspiration !== 'na' ? ' ' + (st.aspiration === 'sc' ? 'SC' : 'Turbo') : ''}` })), h('div.tr', R.rank));
      R.stat = statsPanel(st);
      const center = h('div.col-scroll.keep', preview, car.listed ? h('div.panel', { style: { borderColor: 'rgba(255,178,36,.5)' }, html: '<b class="amber">This car is listed for sale.</b> <span class="muted">Unlist it on the Market tab to modify it.</span>' }) : null, h('div.grid.g2', R.stat, h('div.col', dynoPanel(st), tunePanel(car, st))));
      root.appendChild(h('div.builder', slotsPanel(car), center, partsPanel(car)));
    },
    unmount() { R = {}; B.over = null; }
  });
  bus.on('car:changed', () => { if (G.UI.curName === 'builder') softDeb(); });
  bus.on('install', (e) => {
    (e.msgs || []).forEach(m => UI.toast(m));
    if (G.UI.curName === 'builder' && R.prev) { const r = R.prev.getBoundingClientRect(); G.FX.weld(r.left + r.width * (0.3 + Math.random() * 0.4), r.top + r.height * 0.55); G.FX.flash(R.prev.parentNode, 'flash'); G.FX.float(r.left + r.width / 2, r.top + 30, e.def.name, 'cy'); }
  });
})(window.G);
