// HK POP! — Offline-First MTR Tunnel Service Worker ($0 PWA)
const CACHE_NAME = 'hkpop-v30';
const CORE_ASSETS = [
  './',
  './index.html',
  './styles.css?v=30',
  './app.js?v=30',
  './zine.js?v=30',
  './showdown.js?v=30',
  './manifest.json',
  './data/events.json',
  './data/new-spots.json',
  './data/briefing.json',
  './data/snacks.json',
  './data/meta.json',
  './assets/icon-192.png',
  './assets/icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(CORE_ASSETS).catch(() => {}))
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Network-first for fresh data/HTML, instant cache fallback underground on the MTR
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request)
      .then(res => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
