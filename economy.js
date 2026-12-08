/* Modifiers (aggregated bonuses), money handling, XP/levels, reputation and achievements. */
(function (G) {
  'use strict';
  const { U, Data: D, bus } = G;

  /* ---------------- Mods: every bonus in the game is aggregated here ---------------- */
  const Mods = { sig: '' };
  const TAG_NAMES = { hoist: 'Engine Hoist', paint: 'Spray Booth', ecu: 'Diagnostic Scanner', align: 'Alignment Rack', weld: 'Welding Rig', dyno: 'Chassis Dyno', racing: 'Racing Workshop' };

  Mods.recompute = () => {
    const S = G.S; const m = { clickPower: 0, workSpeed: 0, critChance: 0, critMult: 0, comboMax: 0, sellBonus: 0, partDiscount: 0, jobSlots: 0, jobPay: 0, marketListings: 0, marketRefresh: 0, researchSlots: 0, offlineHours: 0, offlineEff: 0, incomeMult: 0, tuneBonus: 0, repairMult: 0, autoAccept: false, raceBonus: 0, orderSlots: 0, orderPay: 0, xpMult: 0, crewSpeed: 0 };
    const tags = new Set(); const addEffects = (e, mult) => { for (const k in e) { if (k === 'unlock') e[k].forEach(t => tags.add(t)); else if (typeof e[k] === 'boolean') { if (e[k]) m[k] = true; } else m[k] = (m[k] || 0) + e[k] * (mult || 1); } };
    D.equipment.forEach(e => { const lv = S.equipment[e.id] || 0; if (lv > 0) { addEffects(e.effect, lv); e.unlock.forEach(t => tags.add(t)); } });
    for (const id in S.research.done) { const r = D.researchById[id]; if (r) addEffects(r.effect, 1); }
    let crewLv = 0, income = 0;
    D.businesses.forEach(b => {
      const lv = S.businesses[b.id] || 0; if (!lv) return;
      if (b.perk) m[b.perk.key] += Math.min(b.perk.max, b.perk.per * lv);
      if (b.unlock) b.unlock.forEach(t => tags.add(t));
      if (b.id === 'crew') crewLv = lv; else income += b.income * lv * Mods.milestone(lv);
    });
    // collection bonuses
    const owned = Object.keys(S.collection.owned).length;
    D.config.collectionBonuses.forEach(c => { if (owned >= c.owned) addEffects(c.bonus, 1); });
    // reputation
    const rep = G.Progress.rep(); m.sellBonus += rep.tier * 0.0075; m.jobPay += rep.tier * 0.02;
    m.partDiscount = Math.min(0.6, m.partDiscount);
    m.crewLevel = crewLv; m.crewWork = crewLv * D.bizById.crew.work * (1 + m.crewSpeed) * (1 + m.workSpeed);
    m.incomePerSec = income * (1 + m.incomeMult);
    m.clickBase = D.config.work.baseClick + m.clickPower;
    m.tags = tags; G.mods = m;
    Mods.sig = [m.tuneBonus.toFixed(3)].join(',');
    bus.emit('mods');
  };
  Mods.milestone = (lv) => Math.pow(2, [10, 25, 50, 100, 200].filter(x => lv >= x).length);
  Mods.has = (t) => !!(G.mods && G.mods.tags.has(t));
  Mods.tagSource = (t) => {
    const e = D.equipment.find(x => x.unlock.includes(t)); if (e) return `Requires ${e.name} (Business › Equipment)`;
    const r = D.research.find(x => x.effect.unlock && x.effect.unlock.includes(t)); if (r) return `Requires research: ${r.name}`;
    const b = D.businesses.find(x => x.unlock && x.unlock.includes(t)); if (b) return `Requires ${b.name}`;
    return 'Locked';
  };
  Mods.tagName = (t) => TAG_NAMES[t] || t;
  G.Mods = Mods;

  /* ---------------- Eco: money ---------------- */
  const Eco = {};
  Eco.add = (n, o) => {
    n = Math.round(n * 100) / 100; if (n <= 0) return 0; o = o || {};
    G.S.money += n; if (!o.refund) { G.S.stats.earned += n; G.S.stats.profit += n; }
    bus.emit('money', { delta: n, src: o.src, at: o.at }); return n;
  };
  Eco.can = (n) => G.S.money >= n;
  Eco.spend = (n, o) => {
    if (n < 0 || G.S.money + 1e-6 < n) { bus.emit('deny', { msg: 'Not enough money' }); return false; }
    G.S.money -= n; G.S.stats.spent += n; G.S.stats.profit -= n; bus.emit('money', { delta: -n, src: o && o.src }); return true;
  };
  Eco.partCost = (def, v, used) => {
    let p = Stats().partPrice(def, v); p *= (1 - (G.mods ? G.mods.partDiscount : 0));
    if (used != null) p *= used; return Math.max(1, Math.round(p));
  };
  Eco.partSellValue = (item) => { const def = D.partById[item.id]; return Math.max(1, Math.round(Stats().partPrice(def, item.v) * D.config.sell.partResale * (0.5 + 0.5 * (item.c == null ? 1 : item.c)))); };
  Eco.sellMult = () => 1 + (G.mods ? G.mods.sellBonus : 0);
  const Stats = () => G.Stats;
  G.Eco = Eco;

  /* ---------------- Progress: xp, levels, reputation, achievements ---------------- */
  const Progress = {};
  Progress.xpFor = (lvl) => Math.round(D.config.xp.base * Math.pow(lvl, D.config.xp.power));
  Progress.addXp = (n) => {
    if (n <= 0) return; const S = G.S; n = Math.round(n * (1 + (G.mods ? G.mods.xpMult : 0)));
    S.xp += n; bus.emit('xp', { delta: n });
    while (S.level < D.config.levelCap && S.xp >= Progress.xpFor(S.level)) {
      S.xp -= Progress.xpFor(S.level); S.level++;
      Progress.levelUp(S.level);
    }
    if (S.level >= D.config.levelCap) S.xp = Math.min(S.xp, Progress.xpFor(S.level) - 1);
  };
  Progress.unlocksAt = (lvl) => {
    const out = [];
    D.vehicles.filter(v => v.unlockLevel === lvl).forEach(v => out.push({ type: 'vehicle', text: `${v.brand} ${v.name}` }));
    const np = D.parts.filter(p => !p.oem && p.req && p.req.level === lvl).length; if (np) out.push({ type: 'parts', text: `${np} new part${np > 1 ? 's' : ''}` });
    D.businesses.filter(b => b.level === lvl).forEach(b => out.push({ type: 'biz', text: b.name }));
    D.equipment.filter(e => e.level === lvl && !e.owned).forEach(e => out.push({ type: 'equip', text: e.name }));
    D.garages.filter(g => g.level === lvl && g.id > 0).forEach(g => out.push({ type: 'garage', text: g.name }));
    D.research.filter(r => r.level === lvl).forEach(r => out.push({ type: 'research', text: r.name }));
    D.config.races.filter(r => r.level === lvl).forEach(r => out.push({ type: 'race', text: r.name }));
    return out;
  };
  Progress.levelUp = (lvl) => {
    const bonus = Math.round(150 * lvl * Math.pow(1.12, lvl));
    G.Eco.add(bonus, { src: 'level', refund: true });
    bus.emit('levelup', { level: lvl, bonus, unlocks: Progress.unlocksAt(lvl) });
    Mods.recompute(); Progress.check();
  };
  Progress.rep = () => {
    const tiers = D.config.reputation; const e = G.S ? G.S.stats.earned : 0; let t = 0;
    tiers.forEach((x, i) => { if (e >= x.at) t = i; });
    const nxt = tiers[t + 1]; const cur = tiers[t];
    return { tier: t, name: cur.name, next: nxt ? nxt.name : null, progress: nxt ? (e - cur.at) / (nxt.at - cur.at) : 1, nextAt: nxt ? nxt.at : null };
  };
  Progress.statValue = (stat) => {
    const S = G.S;
    if (stat === 'level') return S.level; if (stat === 'owned') return Object.keys(S.collection.owned).length;
    return S.stats[stat] || 0;
  };
  Progress.check = () => {
    const S = G.S; let any = false;
    D.achievements.forEach(a => {
      if (S.achievements[a.id]) return; const v = Progress.statValue(a.stat);
      const ok = a.op === '<=' ? (v <= a.value && v > 0) : v >= a.value;
      if (ok) {
        S.achievements[a.id] = Date.now(); any = true;
        if (a.reward.money) G.Eco.add(a.reward.money, { src: 'achievement', refund: true });
        if (a.reward.xp) Progress.addXp(a.reward.xp);
        bus.emit('achievement', a);
      }
    });
    return any;
  };
  G.Progress = Progress;
})(window.G);
