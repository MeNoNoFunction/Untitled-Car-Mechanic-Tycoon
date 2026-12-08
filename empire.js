/* Empire systems: businesses, equipment, research, offline progress and the main game loop. */
(function (G) {
  'use strict';
  const { U, Data: D, bus } = G;
  const deny = (msg) => { bus.emit('deny', { msg }); return false; };

  /* =================== BUSINESSES =================== */
  const Biz = {};
  Biz.level = (id) => G.S.businesses[id] || 0;
  Biz.cost = (id, n) => { const b = D.bizById[id]; const lv = Biz.level(id); let c = 0; for (let i = 0; i < n; i++) c += b.cost * Math.pow(b.growth, lv + i); return Math.round(c); };
  Biz.maxAffordable = (id) => { let n = 0, c = 0; const b = D.bizById[id]; const lv = Biz.level(id); let m = G.S.money; for (; n < 500; n++) { const nc = b.cost * Math.pow(b.growth, lv + n); if (c + nc > m) break; c += nc; } return n; };
  Biz.buy = (id, n) => {
    const b = D.bizById[id]; n = n || 1; if (G.S.level < b.level) return deny(`Requires level ${b.level}`);
    if (!G.Eco.spend(Biz.cost(id, n), { src: 'biz' })) return false;
    const first = Biz.level(id) === 0; G.S.businesses[id] = Biz.level(id) + n; G.S.stats.bizLevels += n;
    G.Progress.addXp(Math.sqrt(Biz.cost(id, 1)) * 0.5 * n); G.Mods.recompute(); G.Progress.check();
    bus.emit('biz:bought', { id, n, first }); bus.emit('sfx', 'buy'); return true;
  };
  Biz.incomeOf = (id) => { const b = D.bizById[id]; const lv = Biz.level(id); return b.income * lv * G.Mods.milestone(lv) * (1 + G.mods.incomeMult); };
  Biz.nextMilestone = (id) => { const lv = Biz.level(id); return [10, 25, 50, 100, 200].find(x => x > lv) || null; };
  G.Biz = Biz;

  /* =================== EQUIPMENT =================== */
  const Equip = {};
  Equip.level = (id) => G.S.equipment[id] || 0;
  Equip.cost = (id) => { const e = D.equipById[id]; return Math.round(e.cost * Math.pow(e.growth || 1, Equip.level(id))); };
  Equip.buy = (id) => {
    const e = D.equipById[id]; if (Equip.level(id) >= e.maxLevel) return false; if (G.S.level < e.level) return deny(`Requires level ${e.level}`);
    if (!G.Eco.spend(Equip.cost(id), { src: 'equip' })) return false;
    G.S.equipment[id] = Equip.level(id) + 1; G.Progress.addXp(18 + e.level * 3); G.Mods.recompute(); G.Progress.check();
    bus.emit('equip:bought', { id }); bus.emit('sfx', 'buy'); return true;
  };
  G.Equip = Equip;

  /* =================== RESEARCH =================== */
  const Research = {};
  Research.slots = () => 1 + (G.mods.researchSlots || 0);
  Research.state = (id) => {
    const S = G.S; if (S.research.done[id]) return 'done'; if (S.research.active.find(a => a.id === id)) return 'active';
    const r = D.researchById[id]; if (S.level < r.level) return 'level'; if (r.prereq.some(p => !S.research.done[p])) return 'locked'; return 'ready';
  };
  Research.start = (id) => {
    const S = G.S; const r = D.researchById[id]; const st = Research.state(id);
    if (st === 'done' || st === 'active') return false; if (st === 'level') return deny(`Requires level ${r.level}`); if (st === 'locked') return deny('Complete prerequisites first');
    if (S.research.active.length >= Research.slots()) return deny('All research slots are busy');
    if (!G.Eco.spend(r.cost, { src: 'research' })) return false;
    S.research.active.push({ id, left: r.time, total: r.time }); bus.emit('research'); bus.emit('sfx', 'click'); return true;
  };
  Research.tick = (dt) => {
    const S = G.S; if (!S.research.active.length) return;
    S.research.active.slice().forEach(a => { a.left -= dt; if (a.left <= 0) Research.finish(a.id); });
  };
  Research.finish = (id) => {
    const S = G.S; S.research.active = S.research.active.filter(a => a.id !== id); S.research.done[id] = true; S.stats.researchDone++;
    const r = D.researchById[id]; G.Progress.addXp(40 + r.level * 12); G.Mods.recompute(); G.Progress.check();
    bus.emit('research:done', r); bus.emit('research'); bus.emit('sfx', 'levelup');
  };
  G.Research = Research;

  /* =================== OFFLINE PROGRESS =================== */
  const Offline = {};
  Offline.apply = (seconds, online) => {
    const S = G.S; const cap = (D.config.offline.baseCapHours + (G.mods.offlineHours || 0)) * 3600;
    const t = Math.min(seconds, cap); const eff = online ? 1 : Math.min(0.95, D.config.offline.efficiency + (G.mods.offlineEff || 0));
    const rate = G.mods.incomePerSec + G.Jobs.estimateIncome();
    const money = Math.floor(rate * t * eff);
    const done = []; const sold = [];
    S.research.active.slice().forEach(a => { a.left -= t; if (a.left <= 0) { Research.finish(a.id); done.push(D.researchById[a.id].name); } });
    S.cars.slice().forEach(car => { if (car.listed && t >= car.listed.left) { const p = car.listed.price; S.listings = S.listings.filter(x => x !== car.uid); delete car.listed; G.Cars.finishSale(car, p, 'listing'); sold.push({ name: G.Cars.name(car), price: p }); } else if (car.listed) car.listed.left -= t; });
    // refresh board/market/orders as if time passed
    S.jobs.nextSpawn = 0; while (S.jobs.board.length < G.Jobs.slots()) { if (!G.Jobs.spawn()) break; }
    S.market.refresh -= t; S.orders.list.forEach(o => o.left -= t); S.orders.list = S.orders.list.filter(o => o.left > 0);
    while (S.orders.list.length < Math.min(G.Orders.slots(), 2)) { const o = G.Orders.generate(); if (!o) break; S.orders.list.push(o); }
    if (money > 0) G.Eco.add(money, { src: 'offline' });
    S.stats.playSeconds += online ? 0 : 0;
    return { seconds, counted: t, money, research: done, sold, capped: seconds > cap };
  };
  G.Offline = Offline;

  /* =================== MAIN LOOP =================== */
  const Loop = { running: false, acc: 0, saveT: 0, histT: 0, chT: 0 };
  Loop.update = (dt) => {
    const S = G.S; S.time += dt; S.stats.playSeconds += dt;
    // passive income
    Loop.acc += G.mods.incomePerSec * dt; if (Loop.acc >= 1) { const whole = Math.floor(Loop.acc); Loop.acc -= whole; G.Eco.add(whole, { src: 'passive' }); }
    G.Jobs.tick(dt); G.Orders.tick(dt); G.Market.tick(dt); G.Cars.tickListings(dt); Research.tick(dt); G.Work.decayCombo(dt);
    Loop.chT -= dt; if (Loop.chT <= 0) { G.Challenges.ensure(); G.Progress.check(); Loop.chT = 20; }
    Loop.histT -= dt; if (Loop.histT <= 0) { S.history.push([Math.round(S.stats.playSeconds), Math.round(S.money), Math.round(S.stats.earned)]); if (S.history.length > 300) S.history.shift(); Loop.histT = 30; }
    Loop.saveT += dt; if (S.settings.autosave > 0 && Loop.saveT >= S.settings.autosave) { Loop.saveT = 0; G.State.save(true); }
  };
  Loop.start = () => {
    if (Loop.running) return; Loop.running = true; let last = performance.now();
    const frame = (now) => {
      if (!Loop.running) return; let raw = (now - last) / 1000; last = now;
      if (raw > 3) { // tab was suspended: treat the gap like offline time at full efficiency
        const r = G.Offline.apply(raw, true); if (r.money > 0 || r.sold.length) bus.emit('offline', r); raw = 0.05;
      }
      const dt = Math.min(0.25, raw); Loop.update(dt); bus.emit('frame', dt); requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  };
  Loop.stop = () => { Loop.running = false; };
  G.Loop = Loop;
})(window.G);
