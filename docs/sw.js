// Only cache this app's public files, including its public Firebase web identifiers.
const CACHE_PREFIX = 'happy-meal-shell-';
const CACHE = 'happy-meal-shell-v4';
const FILES = [
  './',
  './index.html',
  './styles.css',
  './core.js',
  './app.js',
  './catalog.json',
  './site.webmanifest',
  './icon.svg',
  './icon-maskable.svg',
  './firebase-config.json',
  './firebase-sync.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './fonts/BeVietnamPro-Regular.woff2',
  './fonts/BeVietnamPro-Medium.woff2',
  './fonts/BeVietnamPro-SemiBold.woff2',
  './fonts/BeVietnamPro-Bold.woff2'
];
const scopeUrl = new URL(self.registration.scope);
const allowed = new Set(FILES.map(path => new URL(path, self.registration.scope).href));
const venuePrefix = new URL('./venues/', self.registration.scope).href;
const shellIndexKey = new URL('./index.html', self.registration.scope).href;

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

async function fromNetworkOrCache(request, key) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) {
      try {
        await cache.put(key, response.clone());
      } catch {
        /* The network response can still be used with a full cache. */
      }
    } else if (response.status >= 500) {
      return (await cache.match(key)) || response;
    }
    return response;
  } catch {
    return (await cache.match(key)) || Response.error();
  }
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (request.mode === 'navigate') {
    if (url.origin !== scopeUrl.origin || !url.href.startsWith(scopeUrl.href)) return;
    event.respondWith(fromNetworkOrCache(request, shellIndexKey));
    return;
  }
  url.search = '';
  url.hash = '';
  if (!allowed.has(url.href) && !url.href.startsWith(venuePrefix)) return;
  event.respondWith(fromNetworkOrCache(request, url.href));
});
