// Service Worker: Cache-First para que la app abra al instante y sin cobertura.
// El nombre de la caché sale de js/version.js: al subir la versión se descarga
// todo de nuevo y la app ofrece "Actualizar".
importScripts('./js/version.js');

const CACHE = `letrero-led-v${self.APP_VERSION}`;
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './LICENSE',
  './css/styles.css',
  './css/fonts.css',
  './js/version.js',
  './js/app.js',
  './js/led-engine.js',
  './js/light-modes.js',
  './js/storage.js',
  './js/fonts.js',
  './js/i18n.js',
  './assets/qr-app.svg',
  './assets/fonts/OFL-LICENSES.txt',
  './assets/fonts/anton.woff2',
  './assets/fonts/bebas.woff2',
  './assets/fonts/bungee.woff2',
  './assets/fonts/fredoka.woff2',
  './assets/fonts/monoton.woff2',
  './assets/fonts/orbitron.woff2',
  './assets/fonts/pacifico.woff2',
  './assets/fonts/pressstart2p.woff2',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/maskable-512.png',
  './assets/icons/apple-touch-icon.png',
  './assets/icons/favicon-32.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('letrero-led-') && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // Navegaciones: siempre el index.html cacheado (la app es una SPA).
    if (req.mode === 'navigate') {
      return (await cache.match('./index.html')) || fetch(req);
    }
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res.ok && res.type === 'basic') cache.put(req, res.clone());
      return res;
    } catch {
      return new Response('', { status: 504, statusText: 'Sin conexión' });
    }
  })());
});
