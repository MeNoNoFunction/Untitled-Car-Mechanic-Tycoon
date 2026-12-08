/* UI shell: HUD, navigation, view lifecycle, toasts, modals and shared widgets used by every view. */
(function (G) {
  'use strict';
  const { U, Data: D, bus } = G;
  const h = U.h;
  const UI = { views: {}, order: [], cur: null, curName: null, root: null, subs: [], modalQ: [], modalOpen: false };
  G.UI = UI;

  UI.register = (name, def) => { def.name = name; UI.views[name] = def; if (!UI.order.includes(name)) UI.order.push(name); };
  UI.icon = (n, size, color) => G.Icons.get(n, { size: size || 20, color });
  UI.ic = (n, size, color) => h('span.ico', { html: UI.icon(n, size, color) });
  UI.rankBadge = (rank, big) => h('span.rank' + (big ? '.lg' : ''), { style: { '--rc': G.Stats.rankColor(rank) }, text: rank });
  UI.bar = (p, cls, tall) => { const el = h('div.bar' + (cls ? '.' + cls : '') + (tall ? '.tall' : ''), h('i')); el.style.setProperty('--p', U.clamp(p * 100, 0, 100) + '%'); return el; };
  UI.setBar = (el, p) => el.style.setProperty('--p', U.clamp(p * 100, 0, 100) + '%');
  UI.chip = (txt, cls, ico) => h('span.chip' + (cls ? '.' + cls : ''), ico ? UI.ic(ico, 12) : null, txt);
  UI.carSvg = (car, o) => G.CarRender.svg(car, o);
  UI.carName = (car) => G.Cars.name(car);

  /* ---------- toasts ---------- */
  UI.toast = (msg, type, icon) => {
    const box = U.$('#toasts'); if (box.children.length > 4) box.firstChild.remove();
    const el = h('div.toast' + (type ? '.' + type : ''), UI.ic(icon || (type === 'bad' ? 'cross' : type === 'good' ? 'check' : type === 'gold' ? 'star' : 'bolt'), 18), h('div', { html: msg }));
    el.querySelector('.ico').classList.add('ti'); box.appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, 3400);
  };

  /* ---------- modals (queued so level-ups / offline reports never stack) ---------- */
  UI.modal = (o) => {
    UI.modalQ.push(o); if (!UI.modalOpen) nextModal();
  };
  function nextModal() {
    const o = UI.modalQ.shift(); if (!o) { UI.modalOpen = false; return; }
    UI.modalOpen = true; const rootEl = U.$('#modal-root');
    const close = () => { bg.style.opacity = 0; bg.style.transition = 'opacity .18s'; setTimeout(() => { bg.remove(); if (o.onClose) o.onClose(); nextModal(); }, 170); };
    const m = h('div.modal' + (o.wide ? '.wide' : '') + (o.cls ? '.' + o.cls : ''));
    if (o.title) m.appendChild(h('h2', o.title));
    if (o.body) { if (typeof o.body === 'string') m.appendChild(h('div', { html: o.body })); else m.appendChild(o.body); }
    const acts = h('div.acts'); (o.actions || [{ label: 'Close' }]).forEach(a => acts.appendChild(h('button.btn' + (a.cls ? '.' + a.cls.split(' ').join('.') : ''), { text: a.label, onclick: () => { if (a.fn && a.fn(m) === false) return; close(); } })));
    m.appendChild(acts);
    const bg = h('div.modal-bg', { onmousedown: (e) => { if (e.target === bg && !o.sticky) close(); } }, m); rootEl.appendChild(bg);
    if (o.onOpen) o.onOpen(m);
  }
  UI.confirm = (title, msg, okLabel, fn, cls) => UI.modal({ title, body: `<p class="muted">${msg}</p>`, actions: [{ label: 'Cancel', cls: 'ghost' }, { label: okLabel || 'Confirm', cls: cls || 'pri', fn: () => { fn(); } }] });

  /* ---------- button ripples ---------- */
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest && e.target.closest('.btn'); if (!b || b.disabled) return;
    const r = b.getBoundingClientRect(), s = Math.max(r.width, r.height) * 0.6; const rp = h('span.ripple'); rp.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px`;
    b.appendChild(rp); setTimeout(() => rp.remove(), 600);
  }, true);
  // range sliders: keep the filled track in sync
  document.addEventListener('input', (e) => { const t = e.target; if (t.type === 'range') t.style.setProperty('--v', ((t.value - t.min) / (t.max - t.min) * 100) + '%'); });
  UI.range = (min, max, step, val, onInput, onChange) => {
    const el = h('input', { type: 'range', min, max, step, value: val }); el.style.setProperty('--v', ((val - min) / (max - min) * 100) + '%');
    if (onInput) el.addEventListener('input', () => onInput(parseFloat(el.value))); if (onChange) el.addEventListener('change', () => onChange(parseFloat(el.value))); return el;
  };

  /* ---------- part presentation helpers shared by builder / shop / market ---------- */
  const f1 = (v, d) => (+v).toFixed(d == null ? 1 : d);
  UI.partChips = (def, v) => {
    const c = []; const s = def.slot;
    if (s === 'engine') { c.push(`${def.cfg} ${f1(def.disp)}L`, `${Math.round(def.hp)} hp`, `${Math.round(def.tq)} lb-ft`); if (def.aspiration !== 'na') c.push(def.aspiration === 'turbo' ? 'Turbo' : def.aspiration === 'sc' ? 'Supercharged' : U.cap(def.aspiration)); else c.push('NA'); c.push(`${def.redline} rpm`); }
    else {
      if (def.hp) c.push(`+${f1(def.hp * 100)}% power`);
      if (def.boost) c.push(`${f1(def.boost)} psi`);
      if (s === 'induction') c.push(def.kind === 'sc' ? 'Supercharger' : 'Turbo');
      if (s === 'cooling' && def.cap) c.push(`Cooling ×${f1(def.cap)}`);
      if (s === 'fuel' && def.flow) c.push(`Flow ×${f1(def.flow)}`);
      if (s === 'internals') c.push(`Strength ×${f1(def.strength)}`);
      if (s === 'ecu') { c.push(`Tune range`, `+${def.boostMax || 0} psi max`); }
      if (['clutch', 'transmission', 'axles'].includes(s) && def.cap) c.push(`${def.cap} Nm rated`);
      if (s === 'transmission') { c.push(`${def.gears.length}-speed ${def.type}`, `Shift ${f1(def.shift, 2)}s`); }
      if (s === 'differential') { c.push(`Traction +${Math.round(def.traction * 100)}%`); }
      if (s === 'drivetrain') c.push(def.layout);
      if (def.handling) c.push(`${def.handling > 0 ? '+' : ''}${f1(def.handling)} handling`);
      if (s === 'suspension') c.push(U.cap(def.type));
      if (def.comfort) c.push(`${def.comfort > 0 ? '+' : ''}${def.comfort} comfort`);
      if (def.df) c.push(`Downforce +${f1(def.df * 100, 0)}`);
      if (s === 'tires') c.push(U.cap(def.compound), `Grip ${f1(def.grip, 2)}`);
      if (s === 'wheels') c.push(U.cap(def.design));
      if (['rotors', 'bbk'].includes(s)) { c.push(`${def.diam} mm`, `Force ×${f1(def.force, 2)}`); }
      if (['calipers', 'pads'].includes(s) && def.mult) c.push(`Bite ×${f1(def.mult, 2)}`);
      if (def.widthBonus) c.push(`+${def.widthBonus} mm tire room`);
      if (def.rigid) c.push(`Rigidity +${def.rigid}`);
      if (s === 'paint') c.push(U.cap(def.finish)); if (s === 'wrap') c.push(U.cap(def.kind)); if (s === 'tint') c.push(`${Math.round(def.opacity * 100)}% dark`);
      if (def.looks > 0) c.push(`+${f1(def.looks, 0)} style`);
    }
    if (def.weight) c.push(`${f1(G.Stats.partWeight(def, v), 1)} kg`);
    return c;
  };
  // stat change chips between two computed stat blocks
  UI.deltaChips = (a, b) => {
    const out = []; const add = (label, va, vb, unit, d, goodUp, th) => {
      const diff = vb - va; if (Math.abs(diff) < (th || 0.0001)) return; const better = goodUp ? diff > 0 : diff < 0;
      out.push(UI.chip(`${label} ${diff > 0 ? '+' : ''}${diff.toFixed(d)}${unit || ''}`, better ? 'up' : 'dn'));
    };
    add('HP', a.hp, b.hp, '', 0, true, 0.5); add('0-60', a.t060, b.t060, 's', 2, false, 0.02); add('Top', a.top, b.top, '', 0, true, 1.5); add('Handling', a.handling, b.handling, '', 0, true, 0.5);
    add('Brakes', a.braking, b.braking, '', 0, true, 0.5); add('Rel', a.reliability, b.reliability, '', 0, true, 0.5); add('Wt', a.mass, b.mass, 'kg', 0, false, 1.5); add('Style', a.style, b.style, '', 0, true, 0.5); add('Comfort', a.comfort, b.comfort, '', 0, true, 0.5);
    add('mpg', a.mpg, b.mpg, '', 1, true, 0.3);
    return out;
  };
  UI.partThumb = (def, v) => {
    const s = def.slot;
    if (['paint', 'wrap', 'tint'].includes(s)) return h('span', { html: G.CarRender.swatch(def, 40) });
    if (s === 'wheels') return h('span', { html: G.CarRender.wheelIcon(def.design, def.color, 40) });
    const ic = { induction: 'turbo', cooling: 'radiator', swaybars: 'swaybar', controlarms: 'arm', differential: 'diff', drivetrain: 'layout', headlights: 'headlight', taillights: 'taillight', rollcage: 'cage', materials: 'material', gauges: 'gauge', tires: 'tire', internals: 'piston', transmission: 'gearbox', suspension: 'coilover', fenders: 'fender', bodykit: 'bodykit', steering: 'steering', dash: 'dash', seats: 'seat' }[s] || s;
    return UI.ic(G.Icons.has(ic) ? ic : 'cog', 26);
  };
  UI.tierDots = (t) => { const w = h('span.tier-dots'); for (let i = 0; i < 5; i++) w.appendChild(h('i' + (i < t ? '.on' : ''))); return w; };
  UI.variantSelect = (car, def, cur, onChange) => {
    if (!def.variants) return null; const k = D.variantKey(def); const vv = def.variants[k]; const valid = (car ? G.Stats.validVariants(car, def) : vv.values) || vv.values;
    const sel = h('select.select'); valid.forEach(val => { const idx = vv.values.indexOf(val); const mult = vv.priceMult ? vv.priceMult[idx] : 1; const lab = (vv.unit === '"' ? val + '"' : vv.unit === 'mm' ? val + ' mm' : String(val)) + (mult && mult !== 1 ? `  ·  ×${mult.toFixed(2)}` : ''); const o = h('option', { value: val, text: lab }); if (cur && cur[k] == val) o.selected = true; sel.appendChild(o); });
    sel.addEventListener('change', () => { const raw = sel.value; const v = typeof vv.values[0] === 'number' ? parseFloat(raw) : raw; onChange({ [k]: v }); });
    return h('label.varsel', h('span.muted', { text: vv.label }), sel);
  };

  /* ---------- HUD ---------- */
  const hud = { disp: 0, last: 0, tgt: 0, dirT: 0 };
  function buildHud() {
    const el = U.$('#hud'); U.clear(el);
    el.append(
      h('div.brand', UI.ic('cog', 18, '#ffb224'), D.config.title || 'Untitled'),
      h('div.hud-money', h('b#hud-money', { text: '$0' }), h('small#hud-inc', { text: '' })),
      h('div.hud-lvl', h('div.top', h('b#hud-lvl', { text: 'Lv 1' }), h('span#hud-xp', { text: '' })), UI.bar(0, 'cy', true)),
      h('div.hud-rep', h('span', { text: 'Reputation' }), h('b#hud-rep', { text: '' })),
      h('div.hud-sp'),
      h('div.save-dot#savedot', { title: 'Saved' }),
      h('button.hud-btn', { title: 'Menu / Settings', onclick: () => G.Menu.open(), html: UI.icon('settings', 20) })
    );
    hud.bar = U.$('.hud-lvl .bar', el);
  }
  function updateHud(dt, force) {
    const S = G.S; const m = U.$('#hud-money'); if (!m) return;
    hud.tgt = S.money; const diff = hud.tgt - hud.disp;
    if (Math.abs(diff) > 0.5) { hud.disp += diff * Math.min(1, dt * 9); if (Math.abs(hud.tgt - hud.disp) < 1) hud.disp = hud.tgt; } else hud.disp = hud.tgt;
    const txt = U.money(hud.disp); if (m.textContent !== txt || force) m.textContent = txt;
    hud.dirT -= dt; if (hud.dirT <= 0 || force) {
      hud.dirT = 0.25;
      const inc = G.mods.incomePerSec + G.Jobs.estimateIncome() * 0.0; const it = (inc > 0 ? '+' + U.money(inc, true) + '/s' : 'no passive income yet'); const i = U.$('#hud-inc'); if (i.textContent !== it) i.textContent = it;
      const need = G.Progress.xpFor(S.level); U.$('#hud-lvl').textContent = 'Lv ' + S.level; U.$('#hud-xp').textContent = S.level >= D.config.levelCap ? 'MAX' : `${U.num(S.xp)} / ${U.num(need)} XP`;
      UI.setBar(hud.bar, S.level >= D.config.levelCap ? 1 : S.xp / need);
      const r = G.Progress.rep(); U.$('#hud-rep').textContent = r.name;
    }
  }
  bus.on('money', (e) => {
    const m = U.$('#hud-money'); if (!m || !e) return; if (Math.abs(e.delta) < 1) return; m.classList.remove('up', 'down'); void m.offsetWidth; m.classList.add(e.delta > 0 ? 'up' : 'down'); clearTimeout(hud.ct); hud.ct = setTimeout(() => m.classList.remove('up', 'down'), 350);
  });

  /* ---------- nav ---------- */
  const NAV = [['garage', 'Garage', 'garage'], ['builder', 'Builder', 'builder'], ['shop', 'Parts', 'shop'], ['market', 'Market', 'market'], ['jobs', 'Jobs', 'jobs'], ['business', 'Business', 'business'], ['research', 'R&D', 'research'], ['collection', 'Collection', 'collection'], ['stats', 'Stats', 'stats']];
  function buildNav() {
    const el = U.$('#nav'); U.clear(el);
    NAV.forEach(([id, label, ic]) => { el.appendChild(h('button.nav-btn#nav-' + id, { onclick: () => { UI.go(id); bus.emit('sfx', 'click'); }, title: label }, UI.ic(ic, 24), h('span', { text: label }), h('span.badge.hidden', { text: '' }))); });
  }
  function updateBadges() {
    const S = G.S; const set = (id, n, cls) => { const b = U.$('#nav-' + id + ' .badge'); if (!b) return; if (n > 0) { b.classList.remove('hidden'); b.className = 'badge' + (cls ? ' ' + cls : ''); if (b.textContent !== String(n)) b.textContent = n; } else b.classList.add('hidden'); };
    set('jobs', S.jobs.board.length + S.orders.list.length + S.challenges.list.filter(c => !c.claimed && G.Challenges.progress(c) >= c.target).length);
    set('research', S.research.active.length === 0 && D.research.some(r => G.Research.state(r.id) === 'ready' && S.money >= r.cost) ? 1 : 0, 'g');
    set('builder', G.Cars.selected() && G.Cars.selected().condition < 100 && !S.jobs.active.length ? 0 : 0);
  }

  /* ---------- view switching ---------- */
  UI.go = (name) => {
    const v = UI.views[name]; if (!v) return;
    if (UI.cur && UI.cur.unmount) UI.cur.unmount(UI.root);
    UI.subs.forEach(f => f()); UI.subs = [];
    const view = U.$('#view'); U.clear(view);
    const root = h('div.page#page-' + name); view.appendChild(root); UI.root = root; UI.cur = v; UI.curName = name;
    U.$$('.nav-btn').forEach(b => b.classList.toggle('on', b.id === 'nav-' + name));
    const redraw = U.raf(() => { if (UI.cur !== v) return; UI.refresh(); });
    (v.events || []).forEach(e => UI.subs.push(bus.on(e, redraw)));
    v.mount(root); G.S.flags.lastView = name;
  };
  UI.refresh = () => {
    const v = UI.cur; if (!v) return; const root = UI.root;
    const keeps = [root].concat(U.$$('.keep', root)).map(e => e.scrollTop);
    if (v.refresh) v.refresh(root); else { U.clear(root); v.mount(root); }
    [root].concat(U.$$('.keep', root)).forEach((e, i) => { if (keeps[i]) e.scrollTop = keeps[i]; });
  };
  UI.afford = (root) => { if (!root || !G.S) return; const m = G.S.money; U.$$('[data-cost]', root).forEach(b => b.classList.toggle('poor', m + 1e-6 < +b.dataset.cost)); };
  UI.pageHead = (title, ...extra) => h('div.page-h', h('h2', { text: title }), h('div.sp'), ...extra);

  /* ---------- global event wiring (toasts, FX, sound) ---------- */
  function wire() {
    bus.on('toast', (t) => UI.toast(t.msg, t.type, t.icon));
    bus.on('deny', (e) => { UI.toast(e.msg, 'bad'); G.Audio.play('deny'); G.FX.shake(null, 3); });
    bus.on('sfx', (n) => G.Audio.play(n));
    bus.on('levelup', (e) => {
      G.Audio.play('levelup'); G.FX.confetti(innerWidth / 2, innerHeight * 0.4, 140); G.FX.ring(innerWidth / 2, innerHeight * 0.4, 'rgba(255,200,90,.9)', 220);
      const body = h('div.levelup', h('div.muted', { text: 'LEVEL UP' }), h('div.big', { text: e.level }), h('p', { html: `Bonus <b class="price">${U.money(e.bonus)}</b>` }));
      if (e.unlocks.length) { body.appendChild(h('div.h3', { style: { justifyContent: 'center', marginTop: '10px' }, text: 'Unlocked' })); e.unlocks.slice(0, 8).forEach((u, i) => { const row = h('div.unlock', UI.ic({ vehicle: 'cars', parts: 'cog', biz: 'business', equip: 'wrench', garage: 'garage', research: 'flask', race: 'flag' }[u.type] || 'star', 18, '#ffb224'), h('span', { text: u.text })); row.style.animationDelay = (i * 0.07) + 's'; body.appendChild(row); }); if (e.unlocks.length > 8) body.appendChild(h('div.muted', { text: `+${e.unlocks.length - 8} more` })); }
      UI.modal({ body, cls: 'levelmodal', actions: [{ label: 'Keep building', cls: 'pri' }] });
    });
    bus.on('achievement', (a) => { UI.toast(`<b>Achievement</b><br>${U.esc(a.name)}${a.reward.money ? ' · +' + U.money(a.reward.money) : ''}`, 'gold', 'trophy'); G.Audio.play('achievement'); G.FX.ring(innerWidth - 60, innerHeight - 60, 'rgba(255,200,90,.9)', 90); });
    bus.on('car:bought', (e) => { UI.toast(`Bought <b>${U.esc(UI.carName(e.car))}</b>${e.first ? ' — new for your collection!' : ''}`, 'good', 'cars'); if (e.first) G.FX.confetti(innerWidth / 2, innerHeight / 2, 60); });
    bus.on('car:sold', (e) => { UI.toast(`Sold <b>${U.esc(UI.carName(e.car))}</b> for ${U.money(e.price)} <span class="${e.profit >= 0 ? 'good' : 'bad'}">(${e.profit >= 0 ? '+' : ''}${U.money(e.profit)})</span>`, 'good', 'money'); G.FX.coins(innerWidth / 2, innerHeight / 2, 16); });
    bus.on('order:done', (e) => { UI.toast(`Order delivered to ${U.esc(e.order.client)}: +${U.money(e.pay)}`, 'gold', 'trophy'); G.FX.confetti(innerWidth / 2, innerHeight / 2, 80); });
    bus.on('order:new', () => UI.toast('New customer order received', null, 'jobs'));
    bus.on('research:done', (r) => UI.toast(`Research complete: <b>${U.esc(r.name)}</b>`, 'good', 'flask'));
    bus.on('garage:upgraded', (g) => { UI.toast(`Garage upgraded: <b>${U.esc(g.name)}</b>`, 'gold', 'garage'); G.FX.confetti(innerWidth / 2, innerHeight / 2, 100); });
    bus.on('biz:bought', (e) => { if (e.first) UI.toast(`New business: <b>${U.esc(D.bizById[e.id].name)}</b>`, 'good', D.bizById[e.id].icon); });
    bus.on('equip:bought', (e) => UI.toast(`Equipment: <b>${U.esc(D.equipById[e.id].name)}</b>`, 'good', D.equipById[e.id].icon));
    bus.on('saved', () => { const d = U.$('#savedot'); if (d) { d.classList.add('on'); setTimeout(() => d.classList.remove('on'), 900); } });
    bus.on('offline', (r) => UI.offlineReport(r));
    bus.on('frame', (dt) => { updateHud(dt); UI.at = (UI.at || 0) - dt; if (UI.at <= 0) { UI.at = 0.35; UI.afford(UI.root); } if (UI.cur && UI.cur.frame) UI.cur.frame(dt, UI.root); UI.bt = (UI.bt || 0) - dt; if (UI.bt <= 0) { UI.bt = 0.6; updateBadges(); } });
    bus.on('mods', () => updateHud(0, true));
  }
  UI.offlineReport = (r) => {
    const body = h('div', h('p.muted', { text: `You were away for ${U.time(r.seconds)}${r.capped ? ` (progress capped at ${U.time(r.counted)})` : ''}.` }), h('div.kv', h('span', { text: 'Earned while away' }), h('b.price', { text: U.money(r.money) })));
    if (r.research && r.research.length) body.appendChild(h('p', { html: 'Research finished: ' + r.research.map(U.esc).join(', ') }));
    if (r.sold && r.sold.length) r.sold.forEach(s => body.appendChild(h('p', { html: `Sold <b>${U.esc(s.name)}</b> for ${U.money(s.price)}` })));
    UI.modal({ title: 'Welcome back', body, actions: [{ label: 'Collect', cls: 'pri', fn: () => { G.FX.coins(innerWidth / 2, innerHeight / 2, 24); } }] });
  };

  UI.start = () => {
    buildHud(); buildNav(); if (!UI.wired) { wire(); UI.wired = true; }
    hud.disp = G.S.money; updateHud(0, true); updateBadges();
    U.$('#app').classList.remove('hidden'); UI.go(G.S.flags.lastView && UI.views[G.S.flags.lastView] ? G.S.flags.lastView : 'garage');
  };
  UI.stop = () => { U.$('#app').classList.add('hidden'); };
})(window.G);
