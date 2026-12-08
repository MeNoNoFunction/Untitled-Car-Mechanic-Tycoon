/* Customer Jobs: service board, customer orders, daily challenges, drag racing. */
(function (G) {
  'use strict';
  const { U, Data: D, bus, UI } = G; const h = U.h;
  const J = { tab: 'board', raceCar: null };
  let race = null;

  function jobCard(j) {
    const S = G.S; const full = S.jobs.active.length >= G.Jobs.bays(); const veh = D.vehicleById[j.model];
    return h('div.panel.job.rise', h('div.ji', UI.ic(G.Icons.has(j.icon) ? j.icon : 'wrench', 24)), h('div', h('b', { text: j.name }), h('div.muted', { style: { fontSize: '12px' }, text: `${veh ? veh.brand + ' ' + veh.name : ''} · ${U.num(j.work)} work` }), h('div.row.wrap', { style: { gap: '4px', marginTop: '4px' } }, UI.chip(U.money(j.pay), 'am'), UI.chip('+' + j.xp + ' XP', 'cy'))),
      h('div.col', h('button.btn.good.sm' + (full ? '.off' : ''), { text: 'Accept', onclick: () => { if (G.Jobs.accept(j.uid)) UI.go('garage'); } }), h('button.btn.ghost.sm', { text: 'Skip', onclick: () => G.Jobs.drop(j.uid) })));
  }
  function boardTab() {
    const S = G.S; const w = h('div');
    w.appendChild(h('div.panel', { style: { marginBottom: '12px' } }, h('div.row.wrap', UI.ic('wrench', 18, '#ffb224'), h('b', { text: `Bays ${S.jobs.active.length}/${G.Jobs.bays()}` }), h('span.muted', { text: `Click power ${G.mods.clickBase.toFixed(1)} · crew ${G.mods.crewWork ? G.mods.crewWork.toFixed(1) + '/s' : 'none'}` }), h('div.sp'), h('span.muted#jobtimer', { text: '' }))));
    if (S.jobs.active.length) { w.appendChild(h('div.h3', 'In progress')); w.appendChild(h('div.grid.auto', S.jobs.active.map(j => h('div.panel', h('div.row', h('b', { text: j.name }), h('div.sp'), UI.chip(U.money(j.pay), 'am')), UI.bar(j.progress / j.work, 'cy'), h('div.row', { style: { marginTop: '8px' } }, h('button.btn.sm', { text: 'Focus', onclick: () => { G.Work.focus = j.uid; UI.go('garage'); } }), h('div.sp'), h('button.btn.ghost.sm', { text: 'Abandon', onclick: () => G.Jobs.drop(j.uid) })))))); }
    w.appendChild(h('div.h3', { style: { marginTop: '14px' }, text: `Job board (${S.jobs.board.length}/${G.Jobs.slots()})` }));
    w.appendChild(S.jobs.board.length ? h('div.grid.auto', S.jobs.board.map(jobCard)) : h('div.empty', { text: 'No jobs right now — new ones arrive every few seconds.' }));
    return w;
  }
  function orderCard(o) {
    const S = G.S; const cars = S.cars.filter(c => !c.listed); const best = cars.map(c => ({ c, ev: G.Orders.evaluate(o, c) })).sort((a, b) => b.ev.rows.filter(r => r.ok).length - a.ev.rows.filter(r => r.ok).length)[0];
    const card = h('div.panel.rise', h('div.row', h('b', { text: o.name }), h('div.sp'), UI.chip(U.time(o.left), 'am', 'clock')), h('div.muted', { style: { fontSize: '12px' }, text: `${o.client} — ${o.flavor}` }));
    const ok = G.Orders.eligible(o);
    if (best) { const col = h('div.col', { style: { marginTop: '8px' } }); best.ev.rows.forEach(r => col.appendChild(h('div.row', { style: { fontSize: '12px' } }, UI.ic(r.ok ? 'check' : 'cross', 14, r.ok ? '#4ade80' : '#ff5a6a'), h('span', { text: r.label }), h('div.sp'), h('span.muted', { text: r.cur })))); card.appendChild(h('div.muted', { style: { fontSize: '11px', marginTop: '6px' }, text: 'Closest match: ' + UI.carName(best.c) })); card.appendChild(col); }
    const sel = h('select.select', { style: { flex: 1 } }); const pool = ok.length ? ok : cars; pool.forEach(c => sel.appendChild(h('option', { value: c.uid, text: `${UI.carName(c)} → ${U.money(G.Orders.payout(o, c))}` })));
    card.appendChild(h('div.row', { style: { marginTop: '10px' } }, sel, h('button.btn.pri.sm' + (ok.length ? '' : '.off'), { text: ok.length ? 'Deliver' : 'No match', onclick: () => { if (!ok.length) return bus.emit('deny', { msg: 'None of your cars meet the requirements yet' }); G.Orders.fulfill(o.uid, sel.value); } }), h('button.btn.ghost.sm', { text: 'Decline', onclick: () => G.Orders.dismiss(o.uid) })));
    return card;
  }
  function ordersTab() {
    const S = G.S; const w = h('div'); w.appendChild(h('div.muted', { style: { marginBottom: '10px' }, text: 'Customers pay a premium for cars built to their spec. Delivering sells the car — build one, tune it, hand it over.' }));
    w.appendChild(S.orders.list.length ? h('div.grid.auto', S.orders.list.map(orderCard)) : h('div.empty', { text: 'No orders at the moment. Customers arrive every couple of minutes.' })); return w;
  }
  function challengesTab() {
    G.Challenges.ensure(); const w = h('div.grid.auto');
    G.S.challenges.list.forEach(c => { const t = D.challenges.find(x => x.id === c.id); const p = G.Challenges.progress(c); const done = p >= c.target;
      w.appendChild(h('div.panel', h('b', { text: t.name }), h('div.muted', { text: t.desc.replace('{n}', U.num(c.target)) }), UI.bar(p / c.target, 'gn'), h('div.row', { style: { marginTop: '8px' } }, h('span.muted', { text: `${U.num(p)} / ${U.num(c.target)}` }), h('div.sp'), UI.chip(U.money(c.reward.money), 'am'), UI.chip('+' + c.reward.xp + ' XP', 'cy')),
        h('button.btn.sm' + (c.claimed ? '.off' : done ? '.good' : '.off'), { style: { marginTop: '8px' }, text: c.claimed ? 'Claimed' : done ? 'Claim reward' : 'In progress', onclick: () => { if (G.Challenges.claim(c.id)) G.FX.confetti(innerWidth / 2, innerHeight / 2, 50); } }))); });
    return h('div', h('div.muted', { style: { marginBottom: '10px' }, text: 'Challenges reset every day.' }), w);
  }

  /* ---------- drag racing ---------- */
  function trackTab() {
    const S = G.S; const w = h('div');
    if (!G.Races.unlocked()) return h('div.empty', { html: `Drag racing needs a <b>Racing Workshop</b>.<br><span class="muted">${U.esc(G.Mods.tagSource('racing'))}</span>` });
    const cars = S.cars.filter(c => !c.listed); if (!J.raceCar || !cars.find(c => c.uid === J.raceCar)) J.raceCar = (G.Cars.selected() || cars[0] || {}).uid;
    const sel = h('select.select', { onchange: (e) => { J.raceCar = e.target.value; } }); cars.forEach(c => { const o = h('option', { value: c.uid, text: `${UI.carName(c)} · ${G.Stats.compute(c).qm.toFixed(2)}s` }); if (c.uid === J.raceCar) o.selected = true; sel.appendChild(o); });
    w.appendChild(h('div.row.wrap', { style: { marginBottom: '12px' } }, h('span.muted', { text: 'Race with:' }), sel));
    const g = h('div.grid.auto');
    G.Races.list().forEach(r => { const lock = S.level < r.level; g.appendChild(h('div.panel' + (lock ? '.locked' : ''), h('div.row', UI.ic('flag', 18, '#ff4fa3'), h('b', { text: r.name }), h('div.sp'), UI.chip('Lv ' + r.level, lock ? 'dn' : '')), h('div.kv', { style: { margin: '8px 0' } }, h('span', { text: 'Entry fee' }), h('b', { text: U.money(r.fee) }), h('span', { text: 'Prize' }), h('b.price', { text: U.money(Math.round(r.prize * (1 + (G.mods.raceBonus || 0)))) }), h('span', { text: 'Rival ¼ mile' }), h('b', { text: '~' + r.et.toFixed(1) + ' s' })),
      h('button.btn.pri.sm' + (lock ? '.off' : ''), { data: { cost: lock ? 0 : r.fee }, text: lock ? 'Locked' : 'Race!', onclick: () => { if (lock) return bus.emit('deny', { msg: `Requires level ${r.level}` }); startRace(r); } }))); });
    w.appendChild(g); return w;
  }
  function startRace(r) {
    const car = G.Cars.get(J.raceCar); if (!car) return; const st = G.Stats.compute(car); if (!st.running) return bus.emit('deny', { msg: 'Car is not roadworthy' });
    if (G.S.money < r.fee) return bus.emit('deny', { msg: 'Not enough money for the entry fee' });
    const lights = h('div.tree-lights', [0, 1, 2, 3].map(() => h('i'))); const lane1 = h('div.race-lane', h('div.fin'), h('div.rc', { html: UI.carSvg(car, { id: 'r1', spin: true }) })); const lane2 = h('div.race-lane', h('div.fin'), h('div.rc', { html: G.CarRender.stock('torrin_pico', { id: 'r2', spin: true, paint: 'paint_red' }) }));
    const msg = h('div', { style: { textAlign: 'center', fontWeight: 800, fontSize: '18px', minHeight: '28px' }, text: 'Stage your car…' });
    const go = h('button.btn.good.lg', { style: { width: '100%' }, text: 'Hold… wait for green, then TAP!' }); const body = h('div', lights, lane1, h('div', { style: { height: '8px' } }), lane2, msg, h('div', { style: { height: '10px' } }), go);
    const state = { phase: 'stage', t0: 0, react: null, done: false, timers: [] }; race = state;
    const finish = (react) => { if (state.done) return; state.done = true; state.timers.forEach(clearTimeout); const res = G.Races.run(r.id, car.uid, react); if (!res) return; animateRace(res, lane1, lane2, lights, msg, () => { go.textContent = 'Close'; go.className = 'btn lg'; go.onclick = () => { document.querySelector('.modal-bg .acts .btn').click(); }; }); };
    const act = () => { if (state.done) return; if (state.phase === 'wait') { state.timers.forEach(clearTimeout); msg.textContent = 'False start!'; msg.className = 'bad'; finish(-1); } else if (state.phase === 'go') finish((performance.now() - state.t0) / 1000); };
    go.onclick = act; const key = (e) => { if (e.code === 'Space') { e.preventDefault(); act(); } };
    UI.modal({ title: r.name, body, sticky: true, actions: [{ label: 'Leave', cls: 'ghost', fn: () => { if (!state.done && G.S.money >= 0) { state.done = true; state.timers.forEach(clearTimeout); } removeEventListener('keydown', key); } }], onClose: () => removeEventListener('keydown', key),
      onOpen: () => { addEventListener('keydown', key); const L = lights.children; state.phase = 'wait'; G.Audio.ensure(); [0, 1, 2].forEach(i => state.timers.push(setTimeout(() => { L[i].className = 'y'; G.Audio.play('tick'); }, 500 + i * 550))); state.timers.push(setTimeout(() => { L[3].className = 'g'; for (let i = 0; i < 3; i++) L[i].className = ''; state.phase = 'go'; state.t0 = performance.now(); msg.textContent = 'GO!'; G.Audio.play('go'); }, 500 + 3 * 550 + U.rand(150, 900))); } });
  }
  function animateRace(res, lane1, lane2, lights, msg, done) {
    const total = Math.max(res.youET + res.react, res.oppET + res.oppReact); const c1 = lane1.querySelector('.rc'), c2 = lane2.querySelector('.rc'); const W = lane1.clientWidth - 90; const dur = Math.min(5200, 2600 + total * 150);
    const pos = (t, et, react) => U.clamp((t - react) / et, 0, 1); const ease = (p) => p * p * (3 - 2 * p) * 0.35 + p * 0.65;
    G.Audio.engineStart('na'); const t0 = performance.now(); let fin = false;
    const step = (now) => { const t = (now - t0) / dur * total; const p1 = pos(t, res.youET, res.react), p2 = pos(t, res.oppET, res.oppReact);
      c1.style.transform = `translateX(${ease(res.breakdown ? Math.min(p1, 0.55) : p1) * W}px)`; c2.style.transform = `translateX(${ease(p2) * W}px)`; G.Audio.engineRpm(2500 + 4500 * Math.min(1, t / total), 0.8);
      if (t < total + 0.2) requestAnimationFrame(step); else if (!fin) { fin = true; G.Audio.engineStop();
        if (res.foul) { msg.textContent = 'False start — disqualified'; msg.className = 'bad'; } else if (res.breakdown) { msg.textContent = 'Engine blew up!'; msg.className = 'bad'; G.FX.smoke(innerWidth / 2, innerHeight / 2, 18, 'rgba(60,60,60,.8)'); G.FX.shake(null, 8); }
        else if (res.win) { msg.innerHTML = `<span class="good">WIN! +${U.money(res.prize)}</span><br><span class="muted" style="font-size:12px">${res.youET.toFixed(2)}s vs ${res.oppET.toFixed(2)}s · reaction ${res.react.toFixed(3)}s</span>`; G.FX.confetti(innerWidth / 2, innerHeight / 2, 100); G.Audio.play('achievement'); }
        else { msg.innerHTML = `<span class="bad">Lost</span><br><span class="muted" style="font-size:12px">${res.youET.toFixed(2)}s vs ${res.oppET.toFixed(2)}s · reaction ${res.react.toFixed(3)}s</span>`; }
        done(); } };
    requestAnimationFrame(step);
  }

  G.UI.register('jobs', {
    label: 'Customer Jobs', icon: 'jobs', events: ['jobs', 'orders', 'challenges', 'job:done', 'order:done', 'mods', 'levelup', 'car:sold'],
    mount(root) {
      U.clear(root); const S = G.S;
      const nOrd = S.orders.list.length, nCh = S.challenges.list.filter(c => !c.claimed && G.Challenges.progress(c) >= c.target).length;
      const tabs = h('div.tabs', [['board', `Service board (${S.jobs.board.length})`], ['orders', `Customer orders (${nOrd})`], ['daily', 'Daily challenges' + (nCh ? ` (${nCh}!)` : '')], ['track', 'Drag strip']].map(([t, l]) => h('button.tab' + (J.tab === t ? '.on' : ''), { text: l, onclick: () => { J.tab = t; UI.refresh(); } })));
      root.appendChild(UI.pageHead('Customer Jobs', tabs));
      root.appendChild(J.tab === 'board' ? boardTab() : J.tab === 'orders' ? ordersTab() : J.tab === 'daily' ? challengesTab() : trackTab()); UI.afford(root);
    },
    frame() { const t = document.getElementById('jobtimer'); if (t) t.textContent = 'Next job in ' + U.time(G.S.jobs.nextSpawn); }
  });
})(window.G);
