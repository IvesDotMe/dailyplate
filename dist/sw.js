const CACHE = 'dailyplate-shell-v7';
const FILES = [
  './',
  './index.html',
  './style.css?v=7',
  './appearance.js',
  './icons.js',
  './core.js?v=7',
  './barcode.js?v=6',
  './scanner.js?v=7',
  './foods.js?v=7',
  './food-fields.js?v=7',
  './foods.json',
  './app.js?v=7',
  './journal.js?v=7',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './egg.svg',
  './breakfast.webp',
  './keto.webp',
  './breakfast.svg?v=5',
  './lunch.svg?v=5',
  './dinner.svg?v=5',
  './snacks.svg?v=5',
  './vendor/geist.woff2',
  './vendor/fraunces.woff2',
];
const optional = ['./plate.js?v=5', './vendor/three.module.min.js'];
const urls = (paths) =>
  new Set(paths.map((path) => new URL(path, self.location.href).href));
const shell = urls(FILES),
  graphics = urls(optional);
self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(
        FILES.map((path) => new Request(path, { cache: 'reload' })),
      );
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.startsWith('dailyplate-shell-') && k !== CACHE)
          .map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope))
    return;
  if (req.mode === 'navigate') {
    event.respondWith(
      caches
        .open(CACHE)
        .then((cache) => cache.match('./index.html'))
        .then((page) => page || fetch(req)),
    );
    return;
  }
  if (!shell.has(req.url) && !graphics.has(req.url)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok && graphics.has(req.url))
        await cache.put(req, res.clone()).catch(() => {});
      return res;
    })(),
  );
});
