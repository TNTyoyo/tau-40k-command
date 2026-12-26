const CACHE_VERSION = 'tau-tactical-command-v10';
const PRECACHE_URLS = [
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
];
// Some hosts send "Vary: Origin", which would make cached module scripts never match.
// Only ever read our own version: a leftover cache could hold an index.html from an older build
const MATCH = { ignoreVary: true, cacheName: CACHE_VERSION };
const isHashedAsset = (url) => url.pathname.includes('/assets/');

// Stores index.html only after every hashed JS/CSS file it needs is cached, so an offline
// start never gets a page whose script is missing. Then drops files from older builds.
async function cacheAppShell(indexResponse) {
  const cache = await caches.open(CACHE_VERSION);
  const html = await indexResponse.clone().text();
  const assets = [...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map(
    (m) => new URL(m[1], self.registration.scope).href
  );
  await Promise.all(
    assets.map(async (href) => {
      if (!(await cache.match(href, MATCH))) await cache.add(href);
    })
  );
  await cache.put('./index.html', indexResponse);
  const stale = (await cache.keys()).filter(
    (req) => isHashedAsset(new URL(req.url)) && !assets.includes(req.url)
  );
  await Promise.all(stale.map((req) => cache.delete(req)));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_VERSION);
      await cache.addAll(PRECACHE_URLS);
      const index = await fetch('./index.html', { cache: 'no-cache' });
      if (!index.ok) throw new Error('index.html unavailable');
      await cacheAppShell(index);
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // The page's own "is there a newer build?" check must see the server, not the cache
  if (req.mode !== 'navigate' && url.pathname.endsWith('/index.html')) return;

  // Navigation requests: network-first with offline index.html fallback
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && res.type === 'basic') {
            event.waitUntil(cacheAppShell(res.clone()).catch(() => {}));
          }
          return res;
        })
        .catch(() => caches.match('./index.html', MATCH))
    );
    return;
  }

  // Static assets: cache-first; hashed build files never change, others refresh in the background
  event.respondWith(
    caches.match(req, MATCH).then((cached) => {
      if (cached && isHashedAsset(url)) return cached;
      const networkFetch = fetch(req)
        .then((res) => {
          if (res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached || Response.error());
      return cached || networkFetch;
    })
  );
});
