/* Game state + persistence (LocalStorage). `G.S` always points at the live state object. */
(function (G) {
  'use strict';
  const { U, Data: D } = G;

  const State = {};
  const defaultTune = () => ({ ecu: 0.5, boost: 0.5, gear: 0.5, ride: 0.5, damp: 0.5, bias: 0.5 });

  State.newCar = (modelId, opts) => {
    opts = opts || {};
    const v = D.vehicleById[modelId];
    const car = { uid: U.uid(), model: modelId, parts: {}, tune: defaultTune(), condition: opts.condition != null ? opts.condition : 100, mileage: opts.mileage || 0, paid: opts.paid || 0, nick: '' };
    G.Stats.fitStock(car);
    if (opts.paint) car.parts.paint = { id: opts.paint };
    return car;
  };

  State.fresh = () => {
    const c = D.config;
    const s = {
      v: c.saveVersion, created: Date.now(), lastSave: Date.now(), lastSeen: Date.now(), time: 0,
      money: c.start.money, level: 1, xp: 0,
      equipment: {}, businesses: {}, research: { done: {}, active: [] },
      garage: { tier: 0, selected: null },
      cars: [], inventory: [], listings: [],
      market: { vehicles: [], usedParts: [], refresh: 0, demand: {}, demandNext: 0, bump: 0 },
      jobs: { board: [], active: [], nextSpawn: 4 },
      orders: { list: [], nextSpawn: 10 },
      challenges: { day: '', list: [] },
      stats: { earned: 0, spent: 0, jobs: 0, clicks: 0, crits: 0, carsSold: 0, carsBought: 0, partsInstalled: 0, partsBought: 0, orders: 0, racesWon: 0, racesEntered: 0, dynoRuns: 0, researchDone: 0, bizLevels: 0, playSeconds: 0, bestHp: 0, best060: 99, bestValue: 0, bestSale: 0, profit: 0 },
      achievements: {}, collection: { owned: {}, best: {} },
      settings: { vol: 0.6, sfx: true, music: true, reduce: false, particles: true, shake: true, autosave: 15 },
      history: [], flags: {}
    };
    c.start.equipment.forEach(e => s.equipment[e] = 1);
    const car = State.newCar(c.start.vehicle, { condition: c.start.condition, mileage: 118000, paint: 'paint_white' });
    s.cars.push(car); s.garage.selected = car.uid; s.collection.owned[car.model] = true;
    return s;
  };

  // Fill in any fields missing from older saves (forward compatible)
  const merge = (base, over) => {
    for (const k in over) {
      if (over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) merge(base[k], over[k]);
      else base[k] = over[k];
    }
    return base;
  };

  State.load = () => {
    try {
      const raw = localStorage.getItem(D.config.saveKey);
      if (!raw) return null;
      const s = merge(State.fresh(), JSON.parse(raw));
      s.cars = s.cars.filter(c => D.vehicleById[c.model]); s.cars.forEach(c => { c.tune = Object.assign(defaultTune(), c.tune); G.Stats.repair(c); });
      s.inventory = s.inventory.filter(i => D.partById[i.id]);
      if (!s.cars.find(c => c.uid === s.garage.selected)) s.garage.selected = s.cars[0] ? s.cars[0].uid : null;
      return s;
    } catch (e) { console.error('[save] load failed', e); return null; }
  };
  State.hasSave = () => { try { return !!localStorage.getItem(D.config.saveKey); } catch (e) { return false; } };
  State.peek = () => { try { const s = JSON.parse(localStorage.getItem(D.config.saveKey)); return s ? { level: s.level, money: s.money, play: s.stats && s.stats.playSeconds, saved: s.lastSave } : null; } catch (e) { return null; } };

  State.save = (silent) => {
    try {
      G.S.lastSave = Date.now(); G.S.lastSeen = Date.now();
      localStorage.setItem(D.config.saveKey, JSON.stringify(G.S));
      if (!silent) G.bus.emit('saved');
      return true;
    } catch (e) { console.error('[save] failed', e); G.bus.emit('toast', { type: 'bad', msg: 'Save failed (storage full or blocked).' }); return false; }
  };
  State.reset = () => { try { localStorage.removeItem(D.config.saveKey); } catch (e) { } };
  State.exportText = () => btoa(unescape(encodeURIComponent(JSON.stringify(G.S))));
  State.importText = (t) => {
    const obj = JSON.parse(decodeURIComponent(escape(atob(t.trim()))));
    if (!obj || typeof obj.money !== 'number' || !Array.isArray(obj.cars)) throw new Error('Not a valid save');
    localStorage.setItem(D.config.saveKey, JSON.stringify(obj));
  };

  State.init = (s) => { G.S = s; G.bus.emit('state:init'); };
  G.State = State;
})(window.G);
