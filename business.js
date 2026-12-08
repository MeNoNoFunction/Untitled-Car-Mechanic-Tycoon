/* Business Management: passive-income businesses, workshop equipment and garage tiers. */
(function (G) {
  'use strict';
  const { U, Data: D, bus, UI } = G; const h = U.h;
  const T = { tab: 'biz', qty: 1 };

  function bizRow(b) {
    const S = G.S; const lv = G.Biz.level(b.id); const lock = S.level < b.level; const n = T.qty === 'max' ? Math.max(1, G.Biz.maxAffordable(b.id)) : T.qty; const cost = G.Biz.cost(b.id, n);
    const nm = G.Biz.nextMilestone(b.id); const prev = [0, 10, 25, 50, 100, 200].filter(x => x <= lv).pop();
    const r = h('div.panel.bizrow' + (lock ? '.locked' : ''), h('div.bi', UI.ic(G.Icons.has(b.icon) ? b.icon : 'business', 28)),
      h('div', h('div.row', h('b', { style: { fontSize: '15px' }, text: b.name }), UI.chip('Lv ' + lv, lv ? 'am' : '')), h('div.muted', { style: { fontSize: '12px' }, text: b.desc }),
        h('div.row.wrap', { style: { gap: '5px', marginTop: '5px' } }, b.id === 'crew' ? UI.chip(`${(b.work * lv * (1 + G.mods.crewSpeed) * (1 + G.mods.workSpeed)).toFixed(1)} work/s`, 'cy') : UI.chip(`${U.money(G.Biz.incomeOf(b.id), true)}/s`, 'up'), b.perk ? UI.chip(`${b.perk.label} +${(Math.min(b.perk.max, b.perk.per * lv) * 100).toFixed(1)}%`, 'cy') : null, nm ? UI.chip(`×2 at Lv ${nm}`, 'am') : null),
        nm ? h('div', { style: { marginTop: '6px', maxWidth: '360px' } }, UI.bar((lv - prev) / (nm - prev), 'mg')) : null),
      lock ? h('div.chip.dn', { text: 'Requires Lv ' + b.level }) : h('button.btn.pri', { data: { cost }, html: `Buy ×${n}<br><b>${U.money(cost)}</b>`, onclick: (e) => { const ok = G.Biz.buy(b.id, n); if (ok) { G.FX.ring(e.clientX, e.clientY, 'rgba(56,214,255,.9)', 70); G.FX.coins(e.clientX, e.clientY, 4); } } }));
    return r;
  }
  function bizTab() {
    const w = h('div.col'); const q = h('div.tabs', [1, 10, 100, 'max'].map(n => h('button.tab' + (T.qty === n ? '.on' : ''), { text: n === 'max' ? 'Max' : '×' + n, onclick: () => { T.qty = n; UI.refresh(); } })));
    w.appendChild(h('div.row.wrap', h('div.panel', { style: { padding: '8px 14px' }, html: `Passive income <b class="price">${U.money(G.mods.incomePerSec, true)}/s</b>` }), h('div.sp'), h('span.muted', { text: 'Buy quantity' }), q));
    D.businesses.forEach(b => w.appendChild(bizRow(b))); return w;
  }
  function equipTab() {
    const S = G.S; const g = h('div.grid.auto');
    D.equipment.forEach(e => { const lv = G.Equip.level(e.id); const maxed = lv >= e.maxLevel; const lock = S.level < e.level && !e.owned; const cost = maxed ? 0 : G.Equip.cost(e.id);
      g.appendChild(h('div.card' + (lock ? '.locked' : ''), h('div.row', h('div.bi', { style: { width: '44px', height: '44px', borderRadius: '12px', display: 'grid', placeItems: 'center', background: 'rgba(255,178,36,.12)', color: '#ffb224' } }, UI.ic(G.Icons.has(e.icon) ? e.icon : 'wrench', 24)), h('div', h('b', { text: e.name }), h('div.row', { style: { gap: '4px' } }, UI.chip(`Lv ${lv}/${e.maxLevel}`, maxed ? 'up' : ''), lock ? UI.chip('Needs player Lv ' + e.level, 'dn') : null))),
        h('div.desc', { text: e.desc }), e.unlock.length ? h('div.row.wrap', { style: { gap: '4px' } }, e.unlock.map(t => UI.chip('Unlocks: ' + G.Mods.tagName(t), 'cy'))) : null,
        maxed ? h('div.chip.up', { text: 'Fully upgraded' }) : h('button.btn.pri' + (lock ? '.off' : ''), { data: { cost: lock ? 0 : cost }, text: lock ? 'Locked' : (lv ? 'Upgrade · ' : 'Buy · ') + U.money(cost), onclick: (ev) => { if (lock) return bus.emit('deny', { msg: 'Requires level ' + e.level }); if (G.Equip.buy(e.id)) G.FX.burstAt(ev.currentTarget, 'weld'); } }))); });
    return g;
  }
  function garageTab() {
    const S = G.S; const w = h('div.col');
    D.garages.forEach((gar, i) => { const cur = i === S.garage.tier; const owned = i < S.garage.tier; const next = i === S.garage.tier + 1;
      w.appendChild(h('div.panel' + (owned || cur ? '' : '.locked'), { style: cur ? { borderColor: 'rgba(255,178,36,.5)' } : {} }, h('div.row', UI.ic('garage', 26, cur ? '#ffb224' : undefined), h('div', h('b', { text: gar.name }), h('div.muted', { style: { fontSize: '12px' }, text: gar.desc })), h('div.sp'), UI.chip(`${gar.slots} cars`, 'cy'), UI.chip(`${gar.bays} bays`, 'am'),
        cur ? UI.chip('Current', 'up') : owned ? UI.chip('Owned', 'up') : next ? h('button.btn.pri.sm', { data: { cost: gar.cost }, text: (S.level < gar.level ? 'Lv ' + gar.level : U.money(gar.cost)), onclick: () => { if (S.level < gar.level) return bus.emit('deny', { msg: 'Requires level ' + gar.level }); UI.confirm('Upgrade garage?', `Upgrade to <b>${U.esc(gar.name)}</b> for ${U.money(gar.cost)}?`, 'Upgrade', () => G.Cars.upgradeGarage()); } }) : UI.chip(`Lv ${gar.level} · ${U.money(gar.cost, true)}`)))); });
    return w;
  }
  G.UI.register('business', {
    label: 'Business Management', icon: 'business', events: ['biz:bought', 'equip:bought', 'garage:upgraded', 'levelup', 'mods'],
    mount(root) {
      U.clear(root); root.appendChild(UI.pageHead('Business Management', h('div.tabs', [['biz', 'Businesses'], ['equip', 'Equipment'], ['garage', 'Garages']].map(([t, l]) => h('button.tab' + (T.tab === t ? '.on' : ''), { text: l, onclick: () => { T.tab = t; UI.refresh(); } })))));
      root.appendChild(T.tab === 'biz' ? bizTab() : T.tab === 'equip' ? equipTab() : garageTab()); UI.afford(root);
    }
  });
})(window.G);
