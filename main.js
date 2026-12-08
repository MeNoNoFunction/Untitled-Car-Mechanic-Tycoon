/* Boot sequence. */
(async function () {
  'use strict';
  const G = window.G; const boot = document.getElementById('boot');
  try {
    await G.Data.load(); G.FX.init(); G.Menu.show();
    window.addEventListener('beforeunload', () => { if (G.S && G.Loop.running) G.State.save(true); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && G.S && G.Loop.running) G.State.save(true); });
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
  } catch (e) {
    console.error(e); boot.innerHTML = '<div style="max-width:480px;text-align:center;color:#ff8f9b;padding:20px"><b>Could not start the game</b><br><small>' + String(e.message).replace(/</g, '&lt;') + '</small></div>'; return;
  }
  boot.classList.add('out'); setTimeout(() => boot.remove(), 600);
})();
