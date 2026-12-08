/* Car & inventory operations, vehicle buying/selling and the marketplace (new + used). */
(function (G) {
  'use strict';
  const { U, Data: D, bus } = G;
  const Cars = {};
  const deny = (msg) => { bus.emit('deny', { msg }); return false; };

  /* ---------- garage ---------- */
  Cars.tier = () => D.garages[G.S.garage.tier];
  Cars.capacity = () => Cars.tier().slots;
  Cars.get = (uid) => G.S.cars.find(c => c.uid === uid);
  Cars.selected = () => Cars.get(G.S.garage.selected) || G.S.cars[0] || null;
  Cars.select = (uid) => { if (Cars.get(uid)) { G.S.garage.selected = uid; bus.emit('car:select', uid); } };
  Cars.name = (car) => { const v = D.vehicleById[car.model]; return car.nick || `${v.brand} ${v.name}`; };
  Cars.vehicle = (car) => D.vehicleById[car.model];
  Cars.hasRoom = () => G.S.cars.length < Cars.capacity();
  Cars.touch = (car) => {
    const st = G.Stats.compute(car); if (!st.running) return st;
    const S = G.S.stats; S.bestHp = Math.max(S.bestHp, Math.round(st.hp)); if (st.t060 < S.best060 && st.t060 > 0.5) S.best060 = +st.t060.toFixed(2);
    S.bestValue = Math.max(S.bestValue, st.value);
    const b = G.S.collection.best[car.model]; if (!b || st.pi > b.pi) G.S.collection.best[car.model] = { pi: +st.pi.toFixed(1), hp: Math.round(st.hp), t060: +st.t060.toFixed(2), rank: st.rank, top: Math.round(st.top) };
    return st;
  };

  /* ---------- inventory ---------- */
  Cars.addItem = (id, v, c) => { const it = { uid: U.uid(), id, c: c == null ? 1 : c, v: v || null }; G.S.inventory.push(it); bus.emit('inventory'); return it; };
  Cars.item = (uid) => G.S.inventory.find(i => i.uid === uid);
  Cars.sellItem = (uid) => {
    const i = G.S.inventory.findIndex(x => x.uid === uid); if (i < 0) return false;
    const it = G.S.inventory[i]; const val = G.Eco.partSellValue(it); G.S.inventory.splice(i, 1);
    G.Eco.add(val, { src: 'part', refund: true }); bus.emit('inventory'); bus.emit('sfx', 'cash'); return val;
  };
  Cars.sellJunk = () => { // sells every OEM part in the stock room
    let total = 0; G.S.inventory.slice().forEach(it => { if (D.partById[it.id].oem) total += Cars.sellItem(it.uid) || 0; }); return total;
  };
  Cars.buyPart = (defId, v, used) => {
    const def = D.partById[defId]; const lock = G.Stats.locked(def); if (lock) return deny(lock);
    const cost = G.Eco.partCost(def, v, used ? used.price : null);
    if (!G.Eco.spend(cost, { src: 'part' })) return false;
    G.S.stats.partsBought++; const it = Cars.addItem(defId, v, used ? used.c : 1); bus.emit('sfx', 'buy'); bus.emit('purchase', { item: it, cost }); return it;
  };

  /* ---------- installing ---------- */
  function place(car, item) {
    const def = D.partById[item.id]; const prev = car.parts[def.slot];
    if (prev && !D.slotById[def.slot].applied) G.S.inventory.push(prev);
    car.parts[def.slot] = { id: item.id, c: item.c, v: item.v };
    const e = G.Stats.enforce(car); e.removed.forEach(r => G.S.inventory.push(r));
    G.S.stats.partsInstalled++;
    const xp = Math.round(3 + Math.sqrt(Math.max(1, G.Stats.partPrice(def, item.v))) * 0.9); G.Progress.addXp(xp);
    Cars.touch(car); G.Stats.clearCache && 0; G.Progress.check();
    bus.emit('install', { car, slot: def.slot, def, msgs: e.msgs }); bus.emit('inventory'); bus.emit('car:changed', car);
    return e.msgs;
  }
  Cars.canInstall = (car, def, v) => {
    if (car.listed) return 'Car is listed for sale';
    const lock = G.Stats.locked(def); if (lock) return lock;
    const c = G.Stats.compat(car, def, v); if (!c.ok) return c.reasons[0];
    return null;
  };
  Cars.installFromInv = (car, uid) => {
    const it = Cars.item(uid); if (!it) return false; const def = D.partById[it.id];
    const err = Cars.canInstall(car, def, it.v); if (err) return deny(err);
    G.S.inventory.splice(G.S.inventory.indexOf(it), 1); place(car, it); bus.emit('sfx', 'install'); return true;
  };
  Cars.buyAndInstall = (car, defId, v, used) => {
    const def = D.partById[defId]; const err = Cars.canInstall(car, def, v); if (err) return deny(err);
    const cost = G.Eco.partCost(def, v, used ? used.price : null);
    if (!G.Eco.spend(cost, { src: 'part' })) return false;
    G.S.stats.partsBought++; place(car, { id: defId, c: used ? used.c : 1, v }); bus.emit('sfx', 'install'); return cost;
  };
  Cars.removePart = (car, slot) => {
    if (car.listed) return deny('Car is listed for sale'); const it = car.parts[slot]; if (!it) return false;
    if (D.slotById[slot].applied) { if (slot === 'wrap') { delete car.parts.wrap; bus.emit('car:changed', car); return true; } return false; }
    delete car.parts[slot]; G.S.inventory.push(it);
    const e = G.Stats.enforce(car); e.removed.forEach(r => G.S.inventory.push(r));
    bus.emit('inventory'); bus.emit('car:changed', car); bus.emit('sfx', 'wrench'); bus.emit('uninstall', { car, slot }); return true;
  };
  Cars.applyCosmetic = (car, defId) => {
    const def = D.partById[defId]; const err = Cars.canInstall(car, def); if (err) return deny(err);
    const cost = G.Eco.partCost(def, null); if (!G.Eco.spend(cost, { src: 'part' })) return false;
    car.parts[def.slot] = { id: defId, c: 1 }; G.S.stats.partsInstalled++; G.S.stats.partsBought++; G.Progress.addXp(Math.round(2 + Math.sqrt(cost) * 0.6)); G.Progress.check();
    bus.emit('install', { car, slot: def.slot, def, msgs: [] }); bus.emit('car:changed', car); bus.emit('sfx', 'spray'); return cost;
  };
  Cars.setTune = (car, key, val) => { car.tune[key] = U.clamp(val, 0, 1); G.Stats.clearCache(); bus.emit('car:changed', car); };

  /* ---------- buying & selling vehicles ---------- */
  Cars.buy = (listing) => {
    if (!Cars.hasRoom()) return deny('Garage is full — sell a car or expand');
    if (!G.Eco.spend(listing.price, { src: 'car' })) return false;
    const car = listing.car; car.paid = listing.price; G.S.cars.push(car);
    G.S.market.vehicles = G.S.market.vehicles.filter(l => l.id !== listing.id);
    const first = !G.S.collection.owned[car.model]; G.S.collection.owned[car.model] = true;
    G.S.stats.carsBought++; G.Progress.addXp(Math.round(10 + Math.sqrt(listing.price) * 0.8)); G.Progress.check();
    Cars.touch(car); G.Mods.recompute();
    bus.emit('car:bought', { car, first }); bus.emit('sfx', 'buy'); bus.emit('car:changed', car); return car;
  };
  Cars.quoteQuick = (car) => Math.round(G.Stats.value(car) * D.config.sell.quickRate * Eco().sellMult());
  Cars.quoteList = (car) => Math.round(G.Stats.value(car, { partRate: D.config.sell.installedPartValue + 0.12 }) * Eco().sellMult());
  const Eco = () => G.Eco;
  const removeCar = (car) => {
    G.S.cars = G.S.cars.filter(c => c.uid !== car.uid);
    if (G.S.garage.selected === car.uid) G.S.garage.selected = G.S.cars[0] ? G.S.cars[0].uid : null;
  };
  Cars.finishSale = (car, price, how) => {
    const profit = price - (car.paid || 0);
    removeCar(car); G.Eco.add(price, { src: 'sale' });
    const S = G.S.stats; S.carsSold++; S.bestSale = Math.max(S.bestSale, price);
    G.Progress.addXp(Math.round(12 + Math.sqrt(price) * 1.1)); G.Progress.check();
    bus.emit('car:sold', { car, price, profit, how }); bus.emit('car:changed', null);
  };
  Cars.sellQuick = (uid) => {
    const car = Cars.get(uid); if (!car) return false; if (G.S.cars.length <= 1) return deny("Keep at least one car in the garage"); if (car.listed) return deny('Already listed');
    Cars.finishSale(car, Cars.quoteQuick(car), 'quick'); bus.emit('sfx', 'cash'); return true;
  };
  Cars.list = (uid) => {
    const car = Cars.get(uid); if (!car || car.listed) return false; if (G.S.cars.length <= 1) return deny("Keep at least one car in the garage");
    const c = D.config.sell; const price = Math.round(Cars.quoteList(car) * U.rand(c.listMin, c.listMax) / 1.0);
    const t = U.rand(c.listSecMin, c.listSecMax) / (1 + (G.mods.marketRefresh || 0) * 0.5);
    car.listed = { price, left: t, total: t }; G.S.listings.push(car.uid); bus.emit('car:changed', car); bus.emit('listed', car); return true;
  };
  Cars.unlist = (uid) => { const car = Cars.get(uid); if (!car || !car.listed) return; delete car.listed; G.S.listings = G.S.listings.filter(x => x !== uid); bus.emit('car:changed', car); };
  Cars.tickListings = (dt) => {
    G.S.cars.slice().forEach(car => {
      if (!car.listed) return; car.listed.left -= dt;
      if (car.listed.left <= 0) { G.S.listings = G.S.listings.filter(x => x !== car.uid); const p = car.listed.price; delete car.listed; Cars.finishSale(car, p, 'listing'); bus.emit('sfx', 'cash'); }
    });
  };

  /* ---------- garage expansion ---------- */
  Cars.upgradeGarage = () => {
    const next = D.garages[G.S.garage.tier + 1]; if (!next) return false;
    if (G.S.level < next.level) return deny(`Requires level ${next.level}`);
    if (!G.Eco.spend(next.cost, { src: 'garage' })) return false;
    G.S.garage.tier++; G.Progress.addXp(next.cost / 80); bus.emit('garage:upgraded', next); bus.emit('sfx', 'levelup'); return true;
  };
  G.Cars = Cars;

  /* =================== MARKET =================== */
  const Market = {};
  Market.demand = (cls) => (G.S && G.S.market.demand[cls]) || 1;
  Market.trending = () => { const d = G.S.market.demand; let best = null; for (const k in d) if (!best || d[k] > d[best]) best = k; return best; };
  Market.rollDemand = () => {
    const d = G.S.market.demand;
    Object.keys(D.config.classes).forEach(k => { const cur = d[k] || 1; d[k] = U.clamp(cur + U.rand(-0.09, 0.09) + (1 - cur) * 0.2, 0.82, 1.28); });
    bus.emit('market');
  };
  const rareRank = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };
  Market.rarityIdx = (r) => rareRank[r];

  Market.makeListing = (opts) => {
    opts = opts || {}; const S = G.S; const lvl = S.level;
    const pool = D.vehicles.filter(v => v.unlockLevel <= lvl + 1 && (v.rarity !== 'legendary' || (lvl >= v.unlockLevel && G.S.research.done.r_hyper) || opts.force));
    if (!pool.length) return null;
    const veh = U.weighted(pool, v => D.config.rarities[v.rarity].weight * (1 + (v.unlockLevel >= lvl - 3 ? 0.6 : 0)));
    const barn = U.chance(0.05 + (S.research.done.r_market3 ? 0.04 : 0)) && rareRank[veh.rarity] >= 1;
    const cond = barn ? U.rand(10, 32) : U.rand(22, 97);
    const miles = Math.round(U.clamp((100 - cond) * 2600 + U.rand(0, 40000), 1500, 380000));
    const car = G.State.newCar(veh.id, { condition: cond, mileage: miles, paint: U.pick(veh.colors.concat(['paint_black', 'paint_white', 'paint_red', 'paint_blue', 'paint_silver', 'paint_slate', 'paint_green'])) });
    // sometimes pre-modified by the previous owner
    let modded = false;
    if (!barn && U.chance(0.22) && lvl >= 3) {
      const slotsToMod = U.pick([['exhaust'], ['intake', 'exhaust'], ['suspension', 'wheels'], ['ecu', 'intake'], ['spoiler', 'wheels'], ['tires', 'pads']]);
      slotsToMod.forEach(s => {
        const opts2 = (D.bySlot[s] || []).filter(p => !p.oem && p.tier <= 3 && p.req.level <= lvl && !(p.req.tags && p.req.tags.some(t => !G.Mods.has(t))));
        if (!opts2.length) return; const def = U.pick(opts2); let v = D.defaultVariant(def);
        if (def.variants) { const vv = G.Stats.validVariants(car, def); if (!vv.length) return; const k = D.variantKey(def); v = { [k]: s === 'wheels' ? vv[Math.min(vv.length - 1, Math.floor(vv.length / 2))] : (k === 'width' ? Math.min(veh.tire + 20, vv[vv.length - 1]) : vv[0]) }; if (k === 'width') v.width = vv.filter(x => x >= veh.tire).slice(0, 2).pop() || vv[0]; }
        if (G.Stats.compat(car, def, v).ok) { car.parts[s] = { id: def.id, c: U.rand(0.5, 0.95), v }; modded = true; }
      });
      G.Stats.enforce(car);
    }
    const value = G.Stats.value(car, { partRate: 0.7 });
    const deal = barn ? U.rand(0.5, 0.7) : U.rand(0.84, 1.14);
    return { id: U.uid(), car, price: Math.round(value * deal), deal, barn, modded, value };
  };
  Market.refresh = (free) => {
    const S = G.S; const n = D.config.market.vehicleListings + (G.mods.marketListings || 0) + (G.mods.sellBonus > 0.1 ? 1 : 0);
    S.market.vehicles = []; for (let i = 0; i < n; i++) { const l = Market.makeListing(); if (l) S.market.vehicles.push(l); }
    S.market.vehicles.sort((a, b) => a.price - b.price);
    // used parts
    const unlocked = D.parts.filter(p => !G.Stats.locked(p) && p.slot !== 'paint' && p.slot !== 'wrap' && p.slot !== 'tint');
    const up = []; const cnt = D.config.market.usedPartListings + Math.floor((G.mods.marketListings || 0) * 1.5);
    for (let i = 0; i < cnt && unlocked.length; i++) {
      const def = U.pick(unlocked); let v = D.defaultVariant(def);
      if (def.variants) { const k = D.variantKey(def); const vals = def.variants[k].values; v = { [k]: vals[Math.floor(U.rand(0, vals.length))] }; if (def.slot === 'tires') v = { width: U.pick([185, 205, 225, 245, 265]) }; if (def.slot === 'wheels') { const veh = U.pick(D.vehicles); v = { size: U.clamp(U.pick(def.variants.size.values), 14, 19) }; } }
      const cnd = U.rand(0.42, 0.96); up.push({ id: U.uid(), defId: def.id, v, c: cnd, price: 0.28 + cnd * 0.42 });
    }
    S.market.usedParts = up; S.market.refresh = D.config.market.refreshSeconds * (1 - (G.mods.marketRefresh || 0));
    bus.emit('market');
  };
  Market.manualRefresh = () => {
    const cost = Math.round(D.config.market.refreshCost * (1 + G.S.level * 0.25));
    if (!G.Eco.spend(cost, { src: 'market' })) return false; Market.refresh(); bus.emit('sfx', 'click'); return true;
  };
  Market.tick = (dt) => {
    const m = G.S.market; m.refresh -= dt; m.demandNext -= dt;
    if (m.demandNext <= 0) { Market.rollDemand(); m.demandNext = D.config.market.demandSeconds; }
    if (m.refresh <= 0) Market.refresh();
  };
  G.Market = Market;
})(window.G);
