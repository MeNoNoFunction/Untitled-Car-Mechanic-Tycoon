/* Parts Shop: browse every part by category with filters, buy used parts, manage the stock room. */
(function (G) {
  'use strict';
  const { U, Data: D, bus, UI } = G; const h = U.h;
  const P = { tab: 'new', group: 'all', slot: 'all', q: '', sort: 'tier', hideLocked: false, pick: {} };

  function variantFor(def) { if (!def.variants) return null; const k = D.variantKey(def); const p = P.pick[def.id]; if (p) return p; const v = D.defaultVariant(def); P.pick[def.id] = v; return v; }
  function row(def, o) {
    o = o || {}; const v = o.v !== undefined ? o.v : variantFor(def); const lock = G.Stats.locked(def); const car = G.Cars.selected();
    const cost = o.used ? G.Eco.partCost(def, v, o.used.price) : G.Eco.partCost(def, v);
    const r = h('div.partrow' + (lock && !o.item ? '.locked' : ''));
    const pt = h('div.pt', h('div.row', { style: { gap: '6px' } }, h('b', { text: def.name }), UI.tierDots(def.tier), D.slotById[def.slot] ? UI.chip(D.slotById[def.slot].label, 'cy') : null),
      h('div.meta', UI.chip(def.brand), o.c != null ? UI.chip(Math.round(o.c * 100) + '% cond', o.c < 0.5 ? 'dn' : 'up') : null, UI.partChips(def, v).map(c => UI.chip(c))));
    if (lock) pt.appendChild(h('div.issue', UI.ic('lock', 13), lock));
    if (def.variants && !o.used && !o.item) pt.appendChild(UI.variantSelect(car, def, v, (nv) => { P.pick[def.id] = nv; refresh(); }));
    else if (v) pt.appendChild(h('span.chip', { text: D.variantLabel(def, v) }));
    if (def.desc) pt.appendChild(h('div.dim', { style: { fontSize: '11px' }, text: def.desc }));
    const pa = h('div.pa');
    if (o.item) {
      pa.appendChild(h('div.price', { text: U.money(G.Eco.partSellValue(o.item)) }));
      const c = car && !car.listed ? G.Cars.canInstall(car, def, o.item.v) : 'No car'; pa.appendChild(h('button.btn.good.sm' + (c ? '.off' : ''), { title: c || '', text: 'Install on ' + (car ? 'selected' : 'car'), onclick: () => { if (c) return bus.emit('deny', { msg: c }); G.Cars.installFromInv(car, o.item.uid); } }));
      pa.appendChild(h('button.btn.sm', { text: 'Sell', onclick: () => G.Cars.sellItem(o.item.uid) }));
    } else if (lock) pa.appendChild(h('div.price.no', { text: U.money(G.Stats.partPrice(def, v)) }));
    else {
      pa.appendChild(h('div.price', { text: U.money(cost) })); if (o.used) pa.appendChild(h('span.chip.am', { text: Math.round((1 - o.used.price) * 100) + '% off' }));
      pa.appendChild(h('button.btn.pri.sm', { data: { cost }, text: 'Buy', onclick: () => { const it = G.Cars.buyPart(def.id, v, o.used); if (it && o.used) { G.S.market.usedParts = G.S.market.usedParts.filter(x => x.id !== o.used.id); bus.emit('market'); } if (it) G.FX.coins(innerWidth / 2, innerHeight / 2, 5); } }));
      const c = car ? G.Cars.canInstall(car, def, v) : 'No car'; if (!D.slotById[def.slot].applied && !o.used) pa.appendChild(h('button.btn.sm' + (c ? '.off' : ''), { data: { cost }, title: c || '', text: 'Buy & fit', onclick: () => { if (c) return bus.emit('deny', { msg: c }); G.Cars.buyAndInstall(car, def.id, v); } }));
    }
    r.append(h('div.ph', UI.partThumb(def, v)), pt, pa); return r;
  }
  function list() {
    const box = h('div.col'); const q = P.q.toLowerCase();
    if (P.tab === 'stock') {
      let items = G.S.inventory.filter(i => (P.slot === 'all' || D.partById[i.id].slot === P.slot) && (!q || D.partById[i.id].name.toLowerCase().includes(q)));
      if (!items.length) return h('div.empty', { text: 'Your stock room is empty. Parts you remove or replace land here.' });
      items.slice().reverse().forEach(it => box.appendChild(row(D.partById[it.id], { item: it, v: it.v, c: it.c }))); return box;
    }
    if (P.tab === 'used') {
      const u = G.S.market.usedParts.filter(x => (P.slot === 'all' || D.partById[x.defId].slot === P.slot) && (!q || D.partById[x.defId].name.toLowerCase().includes(q)));
      if (!u.length) return h('div.empty', { text: 'No used parts match. The listings refresh periodically.' });
      u.forEach(x => box.appendChild(row(D.partById[x.defId], { used: x, v: x.v, c: x.c }))); return box;
    }
    let defs = D.parts.filter(d => !d.oem && (P.group === 'all' || D.slotById[d.slot].group === P.group) && (P.slot === 'all' || d.slot === P.slot) && (!q || d.name.toLowerCase().includes(q) || d.brand.toLowerCase().includes(q)));
    if (P.hideLocked) defs = defs.filter(d => !G.Stats.locked(d));
    const so = { tier: (a, b) => a.tier - b.tier || a.price - b.price, price: (a, b) => a.price - b.price, priceD: (a, b) => b.price - a.price, name: (a, b) => a.name.localeCompare(b.name) }[P.sort];
    defs.sort((a, b) => (G.Stats.locked(a) ? 1 : 0) - (G.Stats.locked(b) ? 1 : 0) || so(a, b));
    if (!defs.length) return h('div.empty', { text: 'No parts match your filters.' });
    defs.slice(0, 120).forEach(d => box.appendChild(row(d))); if (defs.length > 120) box.appendChild(h('div.muted', { text: `Showing 120 of ${defs.length} — narrow the filters.` })); return box;
  }
  function refresh() { UI.refresh(); }
  G.UI.register('shop', {
    label: 'Parts Shop', icon: 'shop', events: ['inventory', 'market', 'mods', 'car:select', 'research:done', 'equip:bought', 'levelup', 'install'],
    mount(root) {
      U.clear(root); const car = G.Cars.selected();
      const nUsed = G.S.market.usedParts.length, nStock = G.S.inventory.length;
      const tabs = h('div.tabs', ['new', 'used', 'stock'].map(t => h('button.tab' + (P.tab === t ? '.on' : ''), { onclick: () => { P.tab = t; refresh(); }, text: { new: 'New parts', used: `Used parts (${nUsed})`, stock: `Stock room (${nStock})` }[t] })));
      const head = UI.pageHead('Parts Shop', tabs);
      if (P.tab === 'stock' && nStock) head.appendChild(h('button.btn.sm', { text: 'Sell all stock parts', onclick: () => { const t = G.Cars.sellJunk(); UI.toast(t ? 'Sold stock OEM parts for ' + U.money(t) : 'No stock OEM parts to sell', t ? 'good' : null); } }));
      root.appendChild(head);
      if (car) root.appendChild(h('div.muted', { style: { marginBottom: '10px' }, html: `Fitting to: <b>${U.esc(UI.carName(car))}</b> — use the Builder for live previews and stat changes.` }));
      const slotSel = h('select.select', { onchange: (e) => { P.slot = e.target.value; refresh(); } }, h('option', { value: 'all', text: 'All categories' }));
      D.groups.forEach(g => { if (P.group !== 'all' && g.id !== P.group) return; const og = h('optgroup', { label: g.label }); D.slots.filter(s => s.group === g.id).forEach(s => { const o = h('option', { value: s.id, text: s.label }); if (P.slot === s.id) o.selected = true; og.appendChild(o); }); slotSel.appendChild(og); });
      const groups = h('div.tabs', [['all', 'All']].concat(D.groups.map(g => [g.id, g.label])).map(([id, l]) => h('button.tab' + (P.group === id ? '.on' : ''), { text: l, onclick: () => { P.group = id; P.slot = 'all'; refresh(); } })));
      const sort = h('select.select', { onchange: (e) => { P.sort = e.target.value; refresh(); } }, [['tier', 'Sort: tier'], ['price', 'Price ↑'], ['priceD', 'Price ↓'], ['name', 'Name']].map(([v, l]) => { const o = h('option', { value: v, text: l }); if (P.sort === v) o.selected = true; return o; }));
      const box = h('div'); const draw = () => { U.clear(box); box.appendChild(list()); UI.afford(root); };
      const search = h('input.input', { placeholder: 'Search…', value: P.q, oninput: (e) => { P.q = e.target.value; draw(); } });
      const hl = h('label.row', { style: { gap: '6px' } }, h('input', { type: 'checkbox', checked: P.hideLocked, onchange: (e) => { P.hideLocked = e.target.checked; refresh(); } }), h('span.muted', { text: 'Hide locked' }));
      root.appendChild(h('div.panel', { style: { marginBottom: '12px' } }, P.tab === 'new' ? h('div.col', groups, h('div.row.wrap', slotSel, sort, search, hl)) : h('div.row.wrap', slotSel, search)));
      root.appendChild(box); draw();
    }
  });
})(window.G);
