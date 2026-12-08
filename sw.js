/* Offline support: cache the whole game on first load (only runs when served over http/https). */
const CACHE = 'autogame-v1';
const ASSETS = ['./', 'index.html', 'css/style.css', 'manifest.webmanifest', 'data/data-bundle.js',
  'js/core/util.js', 'js/core/data.js', 'js/core/state.js', 'js/systems/stats.js', 'js/systems/economy.js', 'js/systems/cars.js', 'js/systems/work.js', 'js/systems/empire.js',
  'js/render/icons.js', 'js/render/car.js', 'js/render/garage.js', 'js/fx/fx.js', 'js/ui/shell.js', 'js/ui/garage.js', 'js/ui/builder.js', 'js/ui/shop.js', 'js/ui/market.js',
  'js/ui/jobs.js', 'js/ui/business.js', 'js/ui/research.js', 'js/ui/collection.js', 'js/ui/statistics.js', 'js/ui/menu.js', 'js/main.js',
  'data/config.json', 'data/bodystyles.json', 'data/slots.json', 'data/vehicles.json', 'data/engines.json', 'data/parts.json', 'data/equipment.json', 'data/garages.json',
  'data/businesses.json', 'data/research.json', 'data/jobs.json', 'data/orders.json', 'data/achievements.json', 'data/challenges.json'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
