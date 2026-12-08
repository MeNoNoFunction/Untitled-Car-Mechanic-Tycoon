/* Active & idle work: click-to-work, service jobs, customer orders, daily challenges, drag racing, dyno. */
(function (G) {
  'use strict';
  const { U, Data: D, bus } = G;
  const deny = (msg) => { bus.emit('deny', { msg }); return false; };

  /* =================== WORK (clicking) =================== */
  const Work = { combo: 1, lastClick: 0, focus: null };
  Work.comboMax = () => D.config.work.comboMax + (G.mods.comboMax || 0);
  Work.power = () => G.mods.clickBase * Work.combo;
  Work.click = (at) => {
    const S = G.S, W = D.config.work, M = G.mods;
    const now = performance.now(); Work.lastClick = now;
    Work.combo = Math.min(Work.comboMax(), Work.combo + 0.07);
    const crit = U.chance(W.critChance + M.critChance);
    let units = M.clickBase * Work.combo * (1 + M.workSpeed * 0.5); if (crit) units *= (W.critMult + M.critMult);
    const res = Work.apply(units, true);
    if (res.kind === 'none') return Object.assign(res, { crit: false, units: 0 });
    S.stats.clicks++; if (crit) S.stats.crits++;
    res.crit = crit; res.units = units; res.combo = Work.combo; bus.emit('work', res); return res;
  };
  Work.decayCombo = (dt) => {
    if (performance.now() - Work.lastClick > 700) Work.combo = Math.max(1, Work.combo - D.config.work.comboDecay * dt);
  };
  // apply work units to the focused job, else repair the selected car
  Work.apply = (units, manual) => {
    const S = G.S; const act = S.jobs.active;
    if (act.length) {
      const job = act.find(j => j.uid === Work.focus) || act[0];
      Jobs.progress(job, units); return { kind: 'job', job };
    }
    const car = G.Cars.selected();
    if (car && !car.listed && car.condition < 100) {
      const R = D.config.repair; const gain = Math.min(100 - car.condition, units * R.perClick * (1 + G.mods.repairMult));
      const val = G.Stats.value(car); const cost = val * R.partsCostRate * gain;
      if (!G.Eco.spend(cost, { src: 'repair' })) return { kind: 'broke', need: cost };
      car.condition += gain; if (car.condition > 99.95) car.condition = 100;
      G.Progress.addXp(gain * 0.35); G.Stats.clearCache && 0;
      bus.emit('car:changed', car); return { kind: 'repair', car, gain };
    }
    return { kind: 'none' };
  };

  /* =================== SERVICE JOBS =================== */
  const Jobs = {};
  Jobs.slots = () => D.config.jobs.boardSlots + (G.mods.jobSlots || 0);
  Jobs.bays = () => G.Cars.tier().bays;
  Jobs.refill = () => D.config.jobs.refillSeconds / (1 + 0.16 * (Jobs.bays() - 1));
  Jobs.maxTier = () => { let t = 0; D.config.jobs.tierLevels.forEach((l, i) => { if (G.S.level >= l) t = i; }); return t; };
  Jobs.spawn = () => {
    const S = G.S; const mt = Jobs.maxTier();
    const pool = D.jobs.filter(j => j.tier <= mt && (!j.equip || G.Mods.has(j.equip)));
    if (!pool.length) return null;
    const t = U.weighted(pool, j => 1 + j.tier * 1.1 + (j.tier === mt ? 2 : 0));
    const lvl = S.level; const pay = U.rand(t.pay[0], t.pay[1]) * (1 + D.config.jobs.payLevelScale * (lvl - 1)) * (1 + (G.mods.jobPay || 0));
    const job = { uid: U.uid(), tpl: t.id, name: t.name, icon: t.icon, work: Math.round(t.work * (1 + 0.03 * (lvl - 1))), progress: 0, pay: Math.round(pay), xp: Math.round(t.xp * (1 + 0.05 * (lvl - 1))), model: U.pick(D.vehicles.filter(v => v.unlockLevel <= lvl + 4)).id, color: U.pick(['#c8102e', '#1c4fd8', '#c3c9d1', '#14151a', '#f2f4f7', '#0f6a43', '#f4c20d', '#5f6874']), tier: t.tier };
    S.jobs.board.push(job);
    if (G.mods.autoAccept) Jobs.accept(job.uid, true);
    bus.emit('jobs'); return job;
  };
  Jobs.accept = (uid, silent) => {
    const S = G.S; const i = S.jobs.board.findIndex(j => j.uid === uid); if (i < 0) return false;
    if (S.jobs.active.length >= Jobs.bays()) return silent ? false : deny('All bays are busy — finish a job or expand your garage');
    const [j] = S.jobs.board.splice(i, 1); S.jobs.active.push(j); if (!Work.focus) Work.focus = j.uid; bus.emit('jobs'); if (!silent) bus.emit('sfx', 'click'); return true;
  };
  Jobs.drop = (uid) => { const S = G.S; S.jobs.active = S.jobs.active.filter(j => j.uid !== uid); S.jobs.board = S.jobs.board.filter(j => j.uid !== uid); bus.emit('jobs'); };
  Jobs.progress = (job, units) => {
    job.progress += units;
    if (job.progress >= job.work) Jobs.complete(job);
    else bus.emit('jobs:progress', job);
  };
  Jobs.complete = (job) => {
    const S = G.S; S.jobs.active = S.jobs.active.filter(j => j.uid !== job.uid);
    if (Work.focus === job.uid) Work.focus = S.jobs.active[0] ? S.jobs.active[0].uid : null;
    G.Eco.add(job.pay, { src: 'job' }); G.Progress.addXp(job.xp); S.stats.jobs++;
    // pull the next waiting job in automatically when auto-dispatch is researched
    if (G.mods.autoAccept && S.jobs.board.length) Jobs.accept(S.jobs.board[0].uid, true);
    G.Progress.check(); bus.emit('job:done', job); bus.emit('jobs'); bus.emit('sfx', 'cash');
  };
  Jobs.tick = (dt) => {
    const S = G.S; const J = S.jobs;
    // crew works every open bay
    if (G.mods.crewWork > 0 && J.active.length) J.active.slice().forEach(j => Jobs.progress(j, G.mods.crewWork * dt));
    J.nextSpawn -= dt;
    if (J.nextSpawn <= 0) { if (J.board.length < Jobs.slots()) Jobs.spawn(); J.nextSpawn = Jobs.refill(); }
    if (G.mods.autoAccept) while (J.board.length && J.active.length < Jobs.bays()) Jobs.accept(J.board[0].uid, true);
  };
  Jobs.estimateIncome = () => { // used for offline progress: crew throughput capped by board refill
    const mt = Jobs.maxTier(); const pool = D.jobs.filter(j => j.tier <= mt && (!j.equip || G.Mods.has(j.equip)));
    if (!pool.length || !G.mods.crewWork) return 0; const lvl = G.S.level;
    const avgPay = pool.reduce((a, j) => a + (j.pay[0] + j.pay[1]) / 2, 0) / pool.length * (1 + D.config.jobs.payLevelScale * (lvl - 1)) * (1 + G.mods.jobPay);
    const avgWork = pool.reduce((a, j) => a + j.work, 0) / pool.length * (1 + 0.03 * (lvl - 1));
    const byCrew = G.mods.crewWork * Math.min(Jobs.bays(), 2) / avgWork; const byRefill = 1 / Jobs.refill();
    return Math.min(byCrew, byRefill) * avgPay * 0.8;
  };

  /* =================== CUSTOMER ORDERS =================== */
  const Orders = {};
  const NAMES = ['Dana', 'Marcus', 'Priya', 'Tomas', 'Kei', 'Olu', 'Sasha', 'Rafael', 'Hana', 'Jules', 'Mina', 'Dmitri', 'Ines', 'Callum', 'Noor', 'Beck'];
  const SURN = ['Hart', 'Okoye', 'Lindqvist', 'Moreau', 'Tanaka', 'Voss', 'Quinn', 'Reyes', 'Patel', 'Novak', 'Brandt', 'Kowal'];
  Orders.slots = () => D.config.orders.slots + (G.mods.orderSlots || 0);
  const interp = (n, lvl) => { let v = n.base + (n.per || 0) * lvl; if (n.min != null) v = Math.max(n.min, v); if (n.max != null) v = Math.min(n.max, v); return v; };
  Orders.generate = () => {
    const S = G.S; const lvl = S.level; const pool = D.orders.filter(o => o.minLevel <= lvl); if (!pool.length) return null;
    const tpl = U.pick(pool); const needs = [];
    const jit = () => U.rand(0.94, 1.06);
    tpl.needs.forEach(n => {
      const k = n.k; let v = interp(n, lvl);
      if (k === 'hp') { const x = Math.round(v * jit() / 5) * 5; needs.push({ k, val: x, label: `≥ ${x} hp` }); }
      else if (k === 't060') { const x = +(v * jit()).toFixed(1); needs.push({ k, val: x, label: `0-60 mph ≤ ${x.toFixed(1)} s` }); }
      else if (k === 'et') { const x = +(v * jit()).toFixed(1); needs.push({ k, val: x, label: `¼ mile ≤ ${x.toFixed(1)} s` }); }
      else if (k === 'top') { const x = Math.round(v * jit() / 5) * 5; needs.push({ k, val: x, label: `Top speed ≥ ${x} mph` }); }
      else if (k === 'handling' || k === 'braking' || k === 'style' || k === 'comfort' || k === 'pi') { const x = Math.round(v * jit()); needs.push({ k, val: x, label: `${U.cap(k === 'pi' ? 'Performance rating' : k)} ≥ ${x}` }); }
      else if (k === 'weightMax') { const x = Math.round(v / 10) * 10; needs.push({ k, val: x, label: `Weight ≤ ${x} kg` }); }
      else if (k === 'mpgMin') { const x = Math.round(v); needs.push({ k, val: x, label: `≥ ${x} mpg` }); }
      else if (k === 'wheelMin') { const x = Math.round(v); needs.push({ k, val: x, label: `Wheels ≥ ${x}"` }); }
      else if (k === 'rideDrop') { const x = Math.round(v / 5) * 5; needs.push({ k, val: x, label: `Lowered ≥ ${x} mm` }); }
      else if (k === 'styleMax') needs.push({ k, val: n.base, label: `Looks stock (style ≤ ${n.base})` });
      else if (k === 'tractionTire') needs.push({ k, val: 1.14, label: 'Sport/performance tires' });
      else if (k === 'dragTire') needs.push({ k, val: 'drag', label: 'Drag radials fitted' });
      else if (k === 'aspiration') needs.push({ k, val: 'forced', label: 'Turbo or supercharged' });
      else if (k === 'cfg') { const c = U.pick(lvl >= 20 ? ['V8', 'V10', 'V12'] : lvl >= 8 ? ['V8', 'I6', 'V6'] : ['V8']); needs.push({ k, val: c, label: `${c} engine` }); }
      else if (k === 'paint') { const ps = D.bySlot.paint.filter(p => p.tier <= 2); const p = U.pick(ps); needs.push({ k, val: p.id, label: `Painted ${p.name}` }); }
      else if (k === 'rarityMin') needs.push({ k, val: 2, label: 'Rare or better vehicle' });
      else if (k === 'cond') needs.push({ k, val: n.base, label: `Condition ≥ ${n.base}%` });
      else if (k === 'rideMin') needs.push({ k, val: 0, label: 'Not lowered' });
    });
    const premium = U.rand(tpl.premium[0], tpl.premium[1]);
    return { uid: U.uid(), tpl: tpl.id, name: tpl.name, flavor: tpl.flavor, client: U.pick(NAMES) + ' ' + U.pick(SURN), classes: tpl.classes || null, needs, premium, left: D.config.orders.expireSeconds * U.rand(0.8, 1.2) };
  };
  Orders.checkNeed = (n, car, st) => {
    const d = (cur, ok) => ({ ok, cur });
    switch (n.k) {
      case 'hp': return d(Math.round(st.hp) + ' hp', st.hp >= n.val);
      case 't060': return d(st.t060.toFixed(1) + ' s', st.t060 <= n.val);
      case 'et': return d(st.qm.toFixed(1) + ' s', st.qm <= n.val);
      case 'top': return d(Math.round(st.top) + ' mph', st.top >= n.val);
      case 'handling': return d(Math.round(st.handling), st.handling >= n.val);
      case 'braking': return d(Math.round(st.braking), st.braking >= n.val);
      case 'style': return d(Math.round(st.style), st.style >= n.val);
      case 'comfort': return d(Math.round(st.comfort), st.comfort >= n.val);
      case 'pi': return d(Math.round(st.pi), st.pi >= n.val);
      case 'weightMax': return d(Math.round(st.mass) + ' kg', st.mass <= n.val);
      case 'mpgMin': return d(st.mpg.toFixed(0) + ' mpg', st.mpg >= n.val);
      case 'wheelMin': return d(st.wheelSize + '"', st.wheelSize >= n.val);
      case 'rideDrop': return d(Math.round(st.rideDrop) + ' mm', st.rideDrop >= n.val);
      case 'styleMax': return d(Math.round(st.style), st.style <= n.val);
      case 'tractionTire': return d(U.cap(st.tireCompound), ['sport', 'perf', 'track', 'slick'].includes(st.tireCompound));
      case 'dragTire': return d(U.cap(st.tireCompound), st.tireCompound === 'drag');
      case 'aspiration': return d(st.aspiration === 'na' ? 'NA' : 'Forced', st.aspiration !== 'na');
      case 'cfg': return d(st.cfg, st.cfg === n.val);
      case 'paint': { const p = car.parts.paint; return d(p ? D.partById[p.id].name : '—', p && p.id === n.val); }
      case 'rarityMin': return d(U.cap(G.Cars.vehicle(car).rarity), G.Market.rarityIdx(G.Cars.vehicle(car).rarity) >= n.val);
      case 'cond': return d(Math.round(car.condition) + '%', car.condition >= n.val);
      case 'rideMin': return d(Math.round(st.rideDrop) + ' mm', st.rideDrop <= 0);
    }
    return d('', true);
  };
  Orders.evaluate = (order, car) => {
    const st = G.Stats.compute(car); const veh = G.Cars.vehicle(car); const rows = [];
    if (order.classes) rows.push({ label: 'Class: ' + order.classes.map(c => D.config.classes[c].name).join(' / '), ok: order.classes.includes(veh.class), cur: D.config.classes[veh.class].name });
    order.needs.forEach(n => { const r = Orders.checkNeed(n, car, st); rows.push({ label: n.label, ok: r.ok, cur: r.cur }); });
    rows.push({ label: 'Roadworthy', ok: st.running, cur: st.running ? 'Yes' : 'No' });
    return { rows, ok: rows.every(r => r.ok), st };
  };
  Orders.payout = (order, car) => Math.round(G.Stats.value(car, { partRate: 0.9 }) * order.premium * (1 + (G.mods.orderPay || 0)));
  Orders.eligible = (order) => G.S.cars.filter(c => !c.listed && Orders.evaluate(order, c).ok);
  Orders.fulfill = (uid, carUid) => {
    const S = G.S; const o = S.orders.list.find(x => x.uid === uid); const car = G.Cars.get(carUid); if (!o || !car) return false;
    if (car.listed) return deny('Car is listed for sale'); if (S.cars.length <= 1) return deny('Keep at least one car in the garage');
    const ev = Orders.evaluate(o, car); if (!ev.ok) return deny("That car doesn't meet the requirements");
    const pay = Orders.payout(o, car); S.orders.list = S.orders.list.filter(x => x.uid !== uid);
    S.cars = S.cars.filter(c => c.uid !== carUid); if (S.garage.selected === carUid) S.garage.selected = S.cars[0].uid;
    G.Eco.add(pay, { src: 'order' }); S.stats.orders++; S.stats.bestSale = Math.max(S.stats.bestSale, pay);
    G.Progress.addXp(Math.round(45 + S.level * 9 + Math.sqrt(pay) * 0.6)); G.Progress.check();
    bus.emit('order:done', { order: o, pay, car }); bus.emit('car:changed', null); bus.emit('orders'); bus.emit('sfx', 'cash'); return pay;
  };
  Orders.dismiss = (uid) => { G.S.orders.list = G.S.orders.list.filter(x => x.uid !== uid); bus.emit('orders'); };
  Orders.tick = (dt) => {
    const O = G.S.orders; O.list.forEach(o => o.left -= dt); const before = O.list.length; O.list = O.list.filter(o => o.left > 0); if (O.list.length !== before) bus.emit('orders');
    O.nextSpawn -= dt;
    if (O.nextSpawn <= 0) { if (O.list.length < Orders.slots()) { const o = Orders.generate(); if (o) { O.list.push(o); bus.emit('orders'); bus.emit('order:new', o); } } O.nextSpawn = D.config.orders.refreshSeconds * U.rand(0.7, 1.1) / (1 + 0.1 * (Jobs.bays() - 1)); }
  };

  /* =================== DAILY CHALLENGES =================== */
  const Challenges = {};
  const dayKey = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  Challenges.ensure = () => {
    const S = G.S; const day = dayKey(); if (S.challenges.day === day && S.challenges.list.length) return;
    const rnd = U.rng(U.hash(day + 'x')); const pool = D.challenges.filter(c => !c.tag || G.Mods.has(c.tag)); const picks = [];
    while (picks.length < Math.min(3, pool.length)) { const c = pool[Math.floor(rnd() * pool.length)]; if (!picks.includes(c)) picks.push(c); }
    S.challenges = { day, list: picks.map(c => { const lvl = S.level; const target = Math.max(1, Math.round(c.base * (1 + lvl * c.scale))); const mult = 1 + lvl * 0.12; return { id: c.id, target, base: S.stats[c.stat] || 0, claimed: false, reward: { money: Math.round(c.reward.money * mult), xp: Math.round(c.reward.xp * (1 + lvl * 0.05)) } }; }) };
    bus.emit('challenges');
  };
  Challenges.progress = (ch) => { const t = D.challenges.find(c => c.id === ch.id); return Math.min(ch.target, Math.max(0, (G.S.stats[t.stat] || 0) - ch.base)); };
  Challenges.claim = (id) => {
    const ch = G.S.challenges.list.find(c => c.id === id); if (!ch || ch.claimed || Challenges.progress(ch) < ch.target) return false;
    ch.claimed = true; G.Eco.add(ch.reward.money, { src: 'challenge' }); G.Progress.addXp(ch.reward.xp); bus.emit('challenges'); bus.emit('sfx', 'cash'); bus.emit('toast', { type: 'good', msg: `Challenge complete: +${U.money(ch.reward.money)}` }); return true;
  };

  /* =================== DRAG RACING =================== */
  const Races = {};
  Races.unlocked = () => G.Mods.has('racing');
  Races.list = () => D.config.races;
  Races.run = (raceId, carUid, reaction) => {
    const r = D.config.races.find(x => x.id === raceId); const car = G.Cars.get(carUid); if (!r || !car) return null;
    if (car.listed) return deny('Car is listed for sale'); const st = G.Stats.compute(car); if (!st.running) return deny('Car is not roadworthy');
    if (G.S.level < r.level) return deny(`Requires level ${r.level}`);
    if (!G.Eco.spend(r.fee, { src: 'race' })) return null;
    G.S.stats.racesEntered++;
    const foul = reaction < 0; const react = foul ? 0.5 : Math.max(0.03, reaction);
    const oppET = r.et * U.rand(0.97, 1.03); const oppReact = U.rand(0.12, 0.35);
    const breakdown = st.reliability < 50 && U.chance((50 - st.reliability) / 110);
    const youET = st.qm; const you = youET + react, opp = oppET + oppReact; const win = !breakdown && you < opp;
    const prize = win ? Math.round(r.prize * (1 + (G.mods.raceBonus || 0))) : 0;
    car.mileage += 2; if (breakdown) car.condition = Math.max(5, car.condition - 18); else car.condition = Math.max(5, car.condition - 0.6);
    if (win) { G.Eco.add(prize, { src: 'race' }); G.S.stats.racesWon++; }
    G.Progress.addXp(win ? r.xp : Math.round(r.xp * 0.3)); G.Progress.check();
    const result = { race: r, win, breakdown, foul, react, oppReact, youET, oppET, trap: st.qmTrap, prize, profile: st.profile, st };
    bus.emit('race:done', result); bus.emit('car:changed', car); return result;
  };
  G.Races = Races;

  /* =================== DYNO =================== */
  const Dyno = {};
  Dyno.available = () => G.Mods.has('dyno');
  Dyno.run = (car) => {
    if (!Dyno.available()) return deny('Requires a Chassis Dyno (Business › Equipment)');
    const st = G.Stats.compute(car); if (!st.running) return deny('Car is not roadworthy');
    G.S.stats.dynoRuns++; G.Progress.addXp(8 + G.S.level); G.Progress.check(); bus.emit('dyno', { car, st }); return st;
  };
  G.Work = Work; G.Jobs = Jobs; G.Orders = Orders; G.Challenges = Challenges; G.Dyno = Dyno;
})(window.G);
