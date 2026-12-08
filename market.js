/* Vehicle Marketplace: buy cars (new listings, barn finds), sell or list your own, see demand trends. */
(function (G) {
  'use strict';
  const { U, Data: D, bus, UI } = G; const h = U.h;
  const M = { tab: 'buy', cls: 'all', sort: 'price', rar: 'all' };
  let timerEl, listBars = {};

  function listingCard(l) {
    const car = l.car; const veh = G.Cars.vehicle(car); const st = G.Stats.compute(car); const rc = D.config.rarities[veh.rarity];
    const c = h('div.card.rar.rar-' + veh.rarity, { style: { '--rc': rc.color } });
    const tags = h('div.row.wrap', { style: { gap: '4px' } }, UI.chip(D.config.classes[veh.class].name, 'cy'), h('span.rarity', { text: rc.name }));
    if (l.barn) tags.appendChild(UI.chip('Barn find', 'am', 'key')); if (l.modded) tags.appendChild(UI.chip('Pre-modified', 'cy', 'wrench'));
    const d = G.Market.demand(veh.class); if (d > 1.05) tags.appendChild(UI.chip('Hot demand', 'up', 'trend')); else if (d < 0.92) tags.appendChild(UI.chip('Slow demand', 'dn'));
    const deal = l.price / Math.max(1, l.value);
    c.append(h('div.thumb', { html: UI.carSvg(car, { id: 'l' }) }), h('div.row', h('h4', { text: `${veh.brand} ${veh.name}` }), h('div.sp'), UI.rankBadge(st.rank)), tags,
      h('div.kv', h('span', { text: 'Power' }), h('b', { text: Math.round(st.hp) + ' hp' }), h('span', { text: '0–60' }), h('b', { text: st.running ? st.t060.toFixed(1) + ' s' : '—' }), h('span', { text: 'Condition' }), h('b', { class: car.condition < 40 ? 'bad' : '', text: Math.round(car.condition) + '%' }), h('span', { text: 'Mileage' }), h('b', { text: U.num(car.mileage) + ' mi' }), h('span', { text: 'Est. value' }), h('b', { text: U.money(l.value) })),
      h('div.row', h('div.price', { style: { fontSize: '18px' }, text: U.money(l.price) }), h('span.chip.' + (deal < 0.96 ? 'up' : deal > 1.05 ? 'dn' : ''), { text: deal < 0.99 ? Math.round((1 - deal) * 100) + '% under value' : deal > 1.01 ? Math.round((deal - 1) * 100) + '% over value' : 'Fair price' }), h('div.sp'),
        h('button.btn.pri', { data: { cost: l.price }, text: 'Buy', onclick: () => { const r = G.Cars.buy(l); if (r) G.FX.confetti(innerWidth / 2, innerHeight / 2, 40); } })));
    return c;
  }
  function buyTab() {
    const wrap = h('div'); const S = G.S;
    const classes = h('select.select', { onchange: (e) => { M.cls = e.target.value; UI.refresh(); } }, h('option', { value: 'all', text: 'All classes' }), Object.keys(D.config.classes).map(k => { const o = h('option', { value: k, text: D.config.classes[k].name }); if (M.cls === k) o.selected = true; return o; }));
    const rar = h('select.select', { onchange: (e) => { M.rar = e.target.value; UI.refresh(); } }, h('option', { value: 'all', text: 'All rarities' }), Object.keys(D.config.rarities).map(k => { const o = h('option', { value: k, text: D.config.rarities[k].name }); if (M.rar === k) o.selected = true; return o; }));
    const sort = h('select.select', { onchange: (e) => { M.sort = e.target.value; UI.refresh(); } }, [['price', 'Price ↑'], ['priceD', 'Price ↓'], ['deal', 'Best deal'], ['hp', 'Most power']].map(([v, l]) => { const o = h('option', { value: v, text: l }); if (M.sort === v) o.selected = true; return o; }));
    timerEl = h('span.muted', { text: '' });
    const cost = Math.round(D.config.market.refreshCost * (1 + S.level * 0.25));
    wrap.appendChild(h('div.row.wrap', { style: { marginBottom: '12px' } }, classes, rar, sort, h('div.sp'), timerEl, h('button.btn.sm', { data: { cost }, text: 'Refresh · ' + U.money(cost), onclick: () => G.Market.manualRefresh() })));
    let ls = S.market.vehicles.filter(l => (M.cls === 'all' || G.Cars.vehicle(l.car).class === M.cls) && (M.rar === 'all' || G.Cars.vehicle(l.car).rarity === M.rar));
    const sf = { price: (a, b) => a.price - b.price, priceD: (a, b) => b.price - a.price, deal: (a, b) => a.price / a.value - b.price / b.value, hp: (a, b) => G.Stats.compute(b.car).hp - G.Stats.compute(a.car).hp }[M.sort]; ls.sort(sf);
    if (!ls.length) wrap.appendChild(h('div.empty', { text: 'No listings match. Try another filter or refresh the market.' }));
    else wrap.appendChild(h('div.grid.auto', ls.map(listingCard)));
    if (!G.Cars.hasRoom()) wrap.insertBefore(h('div.panel', { style: { marginBottom: '12px', borderColor: 'rgba(255,90,106,.5)' }, html: '<b class="bad">Garage full.</b> <span class="muted">Sell a car or upgrade your garage before buying another.</span>' }), wrap.firstChild);
    return wrap;
  }
  function sellTab() {
    const S = G.S; const wrap = h('div.grid.auto'); listBars = {};
    S.cars.forEach(car => {
      const veh = G.Cars.vehicle(car); const st = G.Stats.compute(car); const quick = G.Cars.quoteQuick(car), listP = G.Cars.quoteList(car);
      const c = h('div.card.rar.rar-' + veh.rarity, { style: { '--rc': D.config.rarities[veh.rarity].color } });
      c.append(h('div.thumb', { html: UI.carSvg(car, { id: 's' }) }), h('div.row', h('h4', { text: UI.carName(car) }), h('div.sp'), UI.rankBadge(st.rank)),
        h('div.kv', h('span', { text: 'Paid' }), h('b', { text: car.paid ? U.money(car.paid) : '—' }), h('span', { text: 'Condition' }), h('b', { text: Math.round(car.condition) + '%' }), h('span', { text: 'Value now' }), h('b', { text: U.money(st.value) })));
      if (car.listed) {
        const bar = UI.bar(1 - car.listed.left / car.listed.total, 'gn'); listBars[car.uid] = bar;
        c.append(h('div.muted', { text: 'Listed at ' + U.money(car.listed.price) }), bar, h('button.btn.sm', { text: 'Unlist', onclick: () => G.Cars.unlist(car.uid) }));
      } else c.append(h('div.row', h('button.btn.sm', { style: { flex: 1 }, html: `Quick sell<br><b>${U.money(quick)}</b>`, onclick: () => UI.confirm('Quick sell?', `Sell <b>${U.esc(UI.carName(car))}</b> now for <b>${U.money(quick)}</b>? Installed parts are only valued partially. Listing it usually earns more.`, 'Sell now', () => G.Cars.sellQuick(car.uid), 'bad') }),
        h('button.btn.pri.sm', { style: { flex: 1 }, html: `List for sale<br><b>~${U.money(listP)}</b>`, onclick: () => { if (G.Cars.list(car.uid)) bus.emit('sfx', 'click'); } })));
      wrap.appendChild(c);
    });
    return wrap;
  }
  function demandPanel() {
    const S = G.S; const p = h('div.panel', { style: { marginBottom: '12px' } }, h('h3', UI.ic('trend', 14), 'Market demand'));
    const g = h('div.grid.auto-s'); const tr = G.Market.trending();
    Object.keys(D.config.classes).forEach(k => { const d = G.Market.demand(k); g.appendChild(h('div.stat', { style: { gridTemplateColumns: '90px 1fr 44px' } }, h('span', { text: D.config.classes[k].name }), UI.bar((d - 0.82) / 0.46, d >= 1 ? 'gn' : 'rd'), h('b', { class: d >= 1 ? 'good' : 'bad', text: (d >= 1 ? '+' : '') + Math.round((d - 1) * 100) + '%' }))); });
    p.appendChild(g); if (tr) p.appendChild(h('div.muted', { style: { marginTop: '8px', fontSize: '12px' }, html: `Trending: <b class="amber">${D.config.classes[tr].name}</b> — values for this class are up.` })); return p;
  }
  G.UI.register('market', {
    label: 'Vehicle Marketplace', icon: 'market', events: ['market', 'car:bought', 'car:sold', 'listed', 'car:select', 'levelup'],
    mount(root) {
      U.clear(root);
      root.appendChild(UI.pageHead('Vehicle Marketplace', h('div.tabs', [['buy', 'Buy vehicles'], ['sell', 'Sell / list my cars']].map(([t, l]) => h('button.tab' + (M.tab === t ? '.on' : ''), { text: l, onclick: () => { M.tab = t; UI.refresh(); } })))));
      root.appendChild(demandPanel()); root.appendChild(M.tab === 'buy' ? buyTab() : sellTab()); UI.afford(root);
    },
    frame(dt, root) {
      if (timerEl && timerEl.isConnected) timerEl.textContent = 'New listings in ' + U.time(G.S.market.refresh);
      G.S.cars.forEach(c => { if (c.listed && listBars[c.uid]) UI.setBar(listBars[c.uid], 1 - c.listed.left / c.listed.total); });
    }
  });
})(window.G);
