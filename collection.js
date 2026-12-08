/* Vehicle Collection: every vehicle in the game, owned or not, with rarity and set bonuses. */
(function (G) {
  'use strict';
  const { U, Data: D, bus, UI } = G; const h = U.h;
  const C = { cls: 'all' };
  G.UI.register('collection', {
    label: 'Vehicle Collection', icon: 'collection', events: ['car:bought', 'levelup'],
    mount(root) {
      U.clear(root); const S = G.S; const owned = Object.keys(S.collection.owned).length;
      const sel = h('select.select', { onchange: (e) => { C.cls = e.target.value; UI.refresh(); } }, h('option', { value: 'all', text: 'All classes' }), Object.keys(D.config.classes).map(k => { const o = h('option', { value: k, text: D.config.classes[k].name }); if (C.cls === k) o.selected = true; return o; }));
      root.appendChild(UI.pageHead('Vehicle Collection', UI.chip(`${owned}/${D.vehicles.length} collected`, 'am'), sel));
      const bp = h('div.panel', { style: { marginBottom: '14px' } }, h('h3', UI.ic('star', 14), 'Collection bonuses'), UI.bar(owned / D.vehicles.length, 'mg', true));
      const row = h('div.row.wrap', { style: { marginTop: '10px' } }); D.config.collectionBonuses.forEach(b => row.appendChild(UI.chip(`${b.owned} cars: ${b.label}`, owned >= b.owned ? 'up' : '', owned >= b.owned ? 'check' : 'lock'))); bp.appendChild(row); root.appendChild(bp);
      const grid = h('div.grid.auto');
      D.vehicles.filter(v => C.cls === 'all' || v.class === C.cls).sort((a, b) => a.unlockLevel - b.unlockLevel || a.price - b.price).forEach(v => {
        const got = S.collection.owned[v.id]; const best = S.collection.best[v.id]; const rc = D.config.rarities[v.rarity]; const lockLv = S.level < v.unlockLevel;
        const c = h('div.card.rar.rar-' + v.rarity + (got ? '' : '.locked'), { style: { '--rc': rc.color } });
        c.append(got ? h('div.thumb', { html: G.CarRender.stock(v.id, { id: 'co' }) }) : h('div.thumb', { html: G.CarRender.lockedSilhouette(v.id) }),
          h('div.row', h('h4', { text: got ? `${v.brand} ${v.name}` : '???' }), h('div.sp'), h('span.rarity', { text: rc.name })),
          h('div.row.wrap', { style: { gap: '4px' } }, UI.chip(D.config.classes[v.class].name, 'cy'), lockLv ? UI.chip('Unlocks Lv ' + v.unlockLevel, 'dn', 'lock') : UI.chip('Base ' + U.money(v.price, true))),
          got ? h('div.desc', { text: v.desc }) : h('div.desc', { text: lockLv ? 'Reach level ' + v.unlockLevel + ' to see this vehicle on the market.' : 'Find one on the marketplace to add it to your collection.' }),
          got && best ? h('div.row', UI.rankBadge(best.rank), h('span.muted', { style: { fontSize: '12px' }, text: `Best: ${best.hp} hp · ${best.t060}s 0–60 · ${best.top} mph` })) : null);
        grid.appendChild(c);
      });
      root.appendChild(grid);
    }
  });
})(window.G);
