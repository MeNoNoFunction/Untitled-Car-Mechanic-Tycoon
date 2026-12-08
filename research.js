/* Research & Development: tiered tech tree with timed research. */
(function (G) {
  'use strict';
  const { U, Data: D, bus, UI } = G; const h = U.h;
  let bars = {};
  G.UI.register('research', {
    label: 'Research & Development', icon: 'research', events: ['research', 'research:done', 'levelup', 'mods'],
    mount(root) {
      U.clear(root); bars = {}; const S = G.S;
      root.appendChild(UI.pageHead('Research & Development', h('span.chip.cy', { text: `Slots ${S.research.active.length}/${G.Research.slots()}` }), h('span.chip', { text: `${Object.keys(S.research.done).length}/${D.research.length} complete` })));
      const levels = [...new Set(D.research.map(r => r.level))].sort((a, b) => a - b); const tree = h('div.tree');
      levels.forEach(lv => {
        const row = h('div', h('div.h3', UI.ic('flask', 14), 'Level ' + lv), h('div.tier-row'));
        D.research.filter(r => r.level === lv).forEach(r => {
          const st = G.Research.state(r.id); const act = S.research.active.find(a => a.id === r.id);
          const node = h('div.node.' + st, h('div.row', UI.ic(G.Icons.has(r.icon) ? r.icon : 'flask', 20, st === 'done' ? '#4ade80' : '#38d6ff'), h('b', { text: r.name })), h('div.muted', { style: { fontSize: '12px' }, text: r.desc }),
            r.prereq.length ? h('div.dim', { style: { fontSize: '11px' }, text: 'Needs: ' + r.prereq.map(p => D.researchById[p].name).join(', ') }) : null);
          if (st === 'done') node.appendChild(UI.chip('Researched', 'up', 'check'));
          else if (st === 'active') { const b = UI.bar(1 - act.left / act.total, 'cy'); bars[r.id] = { b, act, t: h('span.muted', { text: U.time(act.left) }) }; node.append(b, bars[r.id].t); }
          else { node.appendChild(h('div.row', UI.chip(U.money(r.cost, true), 'am'), UI.chip(U.time(r.time), '', 'clock'), h('div.sp'),
            h('button.btn.pri.sm' + (st === 'ready' ? '' : '.off'), { data: { cost: st === 'ready' ? r.cost : 0 }, text: st === 'level' ? 'Lv ' + r.level : st === 'locked' ? 'Locked' : 'Research', onclick: () => { if (G.Research.start(r.id)) G.FX.burstAt(node, 'sparks'); } }))); }
          row.lastChild.appendChild(node);
        });
        tree.appendChild(row);
      });
      root.appendChild(tree); UI.afford(root);
    },
    frame() { for (const id in bars) { const o = bars[id]; if (!o.b.isConnected) continue; UI.setBar(o.b, 1 - o.act.left / o.act.total); o.t.textContent = U.time(o.act.left) + ' left'; } }
  });
})(window.G);
