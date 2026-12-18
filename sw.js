// Service worker de Quiz Party : jeu utilisable hors ligne après un premier chargement réussi.
// Les sauvegardes (IndexedDB) ne sont jamais touchées : seuls les caches de fichiers changent avec la version.
const VERSION = '1.0.0-rc.2';
const CACHE = `quizparty-${VERSION}`;
const SHELL = [
  './', './index.html', './manifest.webmanifest',
  './css/tokens.css', './css/base.css', './css/components.css', './css/screens.css', './css/print.css',
  './js/main.js', './js/app.js', './js/config.js',
  './js/core/rng.js', './js/core/text.js', './js/core/engine.js', './js/core/common.js', './js/core/game.js', './js/core/soiree.js',
  './js/modes/registry.js', './js/modes/apero.js', './js/modes/risque.js',
  './js/roster/people.js', './js/roster/teams.js',
  './js/questions/validator.js', './js/questions/bank.js', './js/questions/draw.js',
  './js/storage/db.js', './js/fx/audio.js',
  './js/ui/dom.js', './js/ui/screens/setup.js', './js/ui/screens/play.js', './js/ui/screens/misc.js', './js/ui/screens/shared.js', './js/ui/screens/gp.js', './js/ui/screens/live.js', './js/ui/screens/relais.js', './js/core/relais.js', './js/ui/screens/duel.js', './js/core/duel.js', './js/questions/duelThemes.js', './js/questions/csv.js', './js/ui/screens/editor.js', './js/ui/screens/cards.js', './js/core/options.js', './js/core/stats.js', './js/ui/screens/stats.js',
  './js/live/client.js', './js/live/session.js', './js/vendor/qrcode.js',
  './assets/fonts/unbounded-latin-700-normal.woff2', './assets/fonts/unbounded-latin-900-normal.woff2',
  './assets/fonts/atkinson-hyperlegible-next-latin-400-normal.woff2', './assets/fonts/atkinson-hyperlegible-next-latin-700-normal.woff2',
  './assets/icons/icon.svg', './assets/icons/icon-192.png', './assets/icons/icon-512.png', './assets/icons/icon-maskable-512.png',
  './js/questions/categories.js', './js/ui/screens/categories.js', './js/dev/banc.js', './js/dev/binom.js', './js/ui/screens/dev.js', './js/live/banc-engine.js',
  './data/questions/index.json', './data/questions/categories.json', './data/questions/echantillon-validation.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(SHELL);
    // Paquets de questions listés dans le manifeste.
    try {
      const idx = await (await fetch('./data/questions/index.json', { cache: 'no-cache' })).json();
      await cache.addAll((idx.paquets ?? []).map(p => new URL(p.fichier, new URL('./data/questions/', self.registration.scope)).href));
    } catch { /* hors ligne pendant l'installation : les paquets seront mis en cache au premier usage */ }
  })());
  // Pas de skipWaiting : la nouvelle version s'active au prochain lancement, jamais en pleine partie.
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('quizparty-') && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  const isData = new URL(req.url).pathname.includes('/data/');
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req, { ignoreSearch: true });
    if (isData) {
      // Données : réseau d'abord (questions à jour), cache sinon.
      try { const res = await fetch(req); if (res.ok) cache.put(req, res.clone()); return res; }
      catch { return cached ?? Response.error(); }
    }
    if (cached) return cached;
    try { const res = await fetch(req); if (res.ok) cache.put(req, res.clone()); return res; }
    catch { return (await cache.match('./index.html')) ?? Response.error(); }
  })());
});
