/* Main menu, pause/settings modal, save export/import and reset. */
(function (G) {
  'use strict';
  const { U, Data: D, bus, UI } = G; const h = U.h;
  const Menu = {};
  G.Menu = Menu;

  Menu.applySettings = () => { const s = G.S && G.S.settings; if (!s) return; document.body.classList.toggle('reduce', !!s.reduce); G.Audio.volume(); };

  Menu.show = () => {
    const el = U.$('#menu'); U.clear(el); el.classList.remove('hidden'); UI.stop();
    const pick = D.vehicles[Math.floor(Math.random() * D.vehicles.length)];
    const peek = G.State.peek(); const btns = h('div.menu-btns');
    if (peek) btns.appendChild(h('button.btn.pri.lg', { onclick: () => Menu.continueGame(), html: `Continue<br><small style="font-weight:500;opacity:.8">Level ${peek.level} · ${U.money(peek.money, true)} · ${U.time(peek.play || 0)} played</small>` }));
    btns.appendChild(h('button.btn.lg' + (peek ? '' : '.pri'), { text: 'New game', onclick: () => { if (peek) UI.confirm('Start a new game?', 'This overwrites your current save.', 'Overwrite', () => Menu.newGame(), 'bad'); else Menu.newGame(); } }));
    btns.appendChild(h('button.btn', { text: 'Import save', onclick: () => Menu.importDialog(true) }));
    el.appendChild(h('div.menu-box', h('div.menu-car', { html: G.CarRender.stock(pick.id, { id: 'mn', lights: true, spin: true }) }), h('h1.menu-title', { text: D.config.title || 'Untitled Auto Game' }), h('div.menu-sub', { text: 'Build · Tune · Sell · Expand' }), btns));
  };
  Menu.hide = () => U.$('#menu').classList.add('hidden');

  function begin(isNew) {
    Menu.hide(); G.Mods.recompute(); Menu.applySettings();
    if (isNew) { G.Market.rollDemand(); G.Market.refresh(); for (let i = 0; i < 3; i++) G.Jobs.spawn(); G.Challenges.ensure(); }
    else {
      if (!G.S.market.vehicles.length) G.Market.refresh(); G.Challenges.ensure();
      const away = (Date.now() - (G.S.lastSeen || Date.now())) / 1000;
      if (away > 60) { const r = G.Offline.apply(away, false); if (r.money > 0 || r.sold.length || r.research.length) setTimeout(() => bus.emit('offline', r), 600); }
    }
    G.S.lastSeen = Date.now(); G.State.save(true); G.Loop.start(); UI.start();
    if (isNew) setTimeout(() => UI.modal({ title: 'Welcome to your garage', body: '<p class="muted">You have a beat-up hatchback, a few tools and $1,500. <b>Tap the car</b> (or hold / press Space) to repair it, take jobs from the <b>Jobs</b> tab, then upgrade parts in the <b>Builder</b>. Sell your builds for profit and grow your business.</p>', actions: [{ label: "Let's go", cls: 'pri' }] }), 400);
  }
  Menu.continueGame = () => { const s = G.State.load(); if (!s) return Menu.newGame(); G.State.init(s); begin(false); };
  Menu.newGame = () => { G.State.reset(); G.State.init(G.State.fresh()); begin(true); };

  Menu.importDialog = (fromMenu) => {
    const ta = h('textarea.input', { placeholder: 'Paste exported save text here…' });
    UI.modal({ title: 'Import save', body: h('div', h('p.muted', { text: 'Paste a save exported from this game. It replaces your current progress.' }), ta), actions: [{ label: 'Cancel', cls: 'ghost' }, { label: 'Import', cls: 'pri', fn: () => { try { G.State.importText(ta.value); UI.toast('Save imported', 'good'); setTimeout(() => Menu.continueGame(), 150); } catch (e) { UI.toast('Import failed: ' + e.message, 'bad'); return false; } } }] });
  };
  Menu.exportDialog = () => {
    G.State.save(true); const text = G.State.exportText(); const ta = h('textarea.input', { readonly: true, value: text }); ta.value = text;
    UI.modal({ title: 'Export save', body: h('div', h('p.muted', { text: 'Copy this text somewhere safe, or download it as a file.' }), ta), actions: [{ label: 'Download .txt', fn: () => { const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/plain' })), download: 'autogame-save.txt' }); document.body.appendChild(a); a.click(); a.remove(); return false; } }, { label: 'Copy', cls: 'pri', fn: () => { ta.select(); try { navigator.clipboard.writeText(text); } catch (e) { document.execCommand('copy'); } UI.toast('Copied to clipboard', 'good'); return false; } }, { label: 'Close', cls: 'ghost' }] });
  };

  Menu.open = () => {
    const S = G.S; const set = S.settings; const body = h('div');
    const sw = (label, key, cb) => h('label.switch', h('span', { text: label }), h('input', { type: 'checkbox', checked: !!set[key], onchange: (e) => { set[key] = e.target.checked; Menu.applySettings(); if (cb) cb(); G.State.save(true); } }));
    body.append(h('div.h3', 'Settings'), h('div.switch', h('span', { text: 'Volume' }), UI.range(0, 1, 0.05, set.vol, (v) => { set.vol = v; G.Audio.volume(); }, () => { G.Audio.play('click'); G.State.save(true); })),
      sw('Sound effects', 'sfx'), sw('Particle effects', 'particles'), sw('Screen shake', 'shake'), sw('Reduce motion', 'reduce'),
      h('label.switch', h('span', { text: 'Autosave interval' }), h('select.select', { onchange: (e) => { set.autosave = +e.target.value; G.State.save(true); } }, [[0, 'Off'], [10, '10 s'], [15, '15 s'], [30, '30 s'], [60, '60 s']].map(([v, l]) => { const o = h('option', { value: v, text: l }); if (set.autosave === v) o.selected = true; return o; }))));
    UI.modal({ title: 'Menu', body, actions: [
      { label: 'Save now', cls: 'good', fn: () => { if (G.State.save()) UI.toast('Game saved', 'good', 'save'); return false; } },
      { label: 'Export', fn: () => { setTimeout(Menu.exportDialog, 220); } }, { label: 'Import', fn: () => { setTimeout(() => Menu.importDialog(false), 220); } },
      { label: 'Main menu', fn: () => { G.State.save(true); G.Loop.stop(); setTimeout(Menu.show, 200); } },
      { label: 'Reset game', cls: 'bad', fn: () => { setTimeout(() => UI.confirm('Reset all progress?', 'This permanently deletes your save and starts over. This cannot be undone.', 'Delete everything', () => { G.Loop.stop(); G.State.reset(); Menu.newGame(); }, 'bad'), 220); } },
      { label: 'Close', cls: 'ghost' }] });
  };
})(window.G);
