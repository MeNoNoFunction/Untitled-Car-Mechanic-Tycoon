/* Statistics: lifetime numbers, money history chart, achievements. */
(function (G) {
  'use strict';
  const { U, Data: D, bus, UI } = G; const h = U.h;
  function chart(hist) {
    if (hist.length < 2) return h('div.empty', { text: 'Play a little longer — the chart fills in every 30 seconds.' });
    const W = 600, H = 170, p = 8; const maxV = Math.max(...hist.map(x => x[2]), 1); const t0 = hist[0][0], t1 = hist[hist.length - 1][0] || 1;
    const X = (t) => p + (t - t0) / Math.max(1, t1 - t0) * (W - 2 * p), Y = (v) => H - p - v / maxV * (H - 2 * p - 10);
    const line = (i) => hist.map((x, k) => (k ? 'L' : 'M') + X(x[0]).toFixed(1) + ' ' + Y(x[i]).toFixed(1)).join('');
    return h('div', { html: `<svg class="chartbox" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs><linearGradient id="hg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ffb224" stop-opacity=".4"/><stop offset="1" stop-color="#ffb224" stop-opacity="0"/></linearGradient></defs><path d="${line(2)} L${X(t1)} ${H - p} L${X(t0)} ${H - p}Z" fill="url(#hg)"/><path d="${line(2)}" fill="none" stroke="#ffb224" stroke-width="2.4"/><path d="${line(1)}" fill="none" stroke="#38d6ff" stroke-width="2"/></svg><div class="row" style="gap:14px;font-size:12px"><span class="amber">● Lifetime earnings (${U.money(maxV, true)})</span><span class="cyan">● Cash on hand</span></div>` });
  }
  G.UI.register('stats', {
    label: 'Statistics', icon: 'stats', events: ['achievement'],
    mount(root) {
      U.clear(root); const S = G.S, st = S.stats; const rep = G.Progress.rep();
      root.appendChild(UI.pageHead('Statistics', h('span.chip.cy', { text: rep.name })));
      const kv = (rows) => h('div.kv', rows.flatMap(([a, b]) => [h('span', { text: a }), h('b', { text: String(b) })]));
      root.appendChild(h('div.grid.g3', { style: { marginBottom: '14px' } },
        h('div.panel', h('h3', 'Career'), kv([['Level', S.level], ['Play time', U.time(st.playSeconds)], ['Lifetime earned', U.money(st.earned)], ['Lifetime spent', U.money(st.spent)], ['Net profit', U.money(st.profit)], ['Reputation', rep.name], ['Collection', Object.keys(S.collection.owned).length + '/' + D.vehicles.length]]),
          rep.next ? h('div', { style: { marginTop: '10px' } }, h('div.muted', { style: { fontSize: '11px' }, text: 'Next: ' + rep.next }), UI.bar(rep.progress, 'cy')) : null),
        h('div.panel', h('h3', 'Work'), kv([['Clicks', U.num(st.clicks)], ['Critical hits', U.num(st.crits)], ['Jobs done', U.num(st.jobs)], ['Orders delivered', U.num(st.orders)], ['Parts installed', U.num(st.partsInstalled)], ['Parts bought', U.num(st.partsBought)], ['Research done', st.researchDone], ['Business levels', U.num(st.bizLevels)]])),
        h('div.panel', h('h3', 'Records'), kv([['Cars bought', st.carsBought], ['Cars sold', st.carsSold], ['Best sale', U.money(st.bestSale)], ['Highest power', st.bestHp + ' hp'], ['Quickest 0–60', st.best060 < 90 ? st.best060 + ' s' : '—'], ['Most valuable build', U.money(st.bestValue)], ['Races won', `${st.racesWon}/${st.racesEntered}`], ['Dyno runs', st.dynoRuns]]))));
      root.appendChild(h('div.panel', { style: { marginBottom: '14px' } }, h('h3', UI.ic('trend', 14), 'Money history'), chart(S.history)));
      const got = Object.keys(S.achievements).length; root.appendChild(h('div.page-h', h('h2', { text: 'Achievements' }), h('span.chip.am', { text: `${got}/${D.achievements.length}` })));
      const g = h('div.grid.auto'); D.achievements.slice().sort((a, b) => (S.achievements[b.id] ? 1 : 0) - (S.achievements[a.id] ? 1 : 0)).forEach(a => g.appendChild(h('div.panel.ach' + (S.achievements[a.id] ? '.got' : ''), h('div.ai', UI.ic(S.achievements[a.id] ? 'trophy' : 'lock', 20)), h('div', h('b', { text: a.name }), h('div.muted', { style: { fontSize: '12px' }, text: a.desc }), a.reward.money ? h('div.chip.am', { style: { marginTop: '4px' }, text: '+' + U.money(a.reward.money) }) : null))));
      root.appendChild(g);
    }
  });
})(window.G);
