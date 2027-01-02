const CACHE_VERSION = 'tau-tactical-command-v11';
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
// A server that answers this late counts as down when an offline copy is at hand
const PAGE_TIMEOUT_MS = 4000;
const isHashedAsset = (url) => url.pathname.includes('/assets/');

// Stores index.html only after every hashed JS/CSS file it needs is cached, so an offline
// start never gets a page whose script is missing. Then drops files from older builds.
async function cacheAppShell(indexResponse) {
  // A redirected page is somebody else's (a Wi-Fi sign-in page, for example)
  if (!indexResponse.ok || indexResponse.type !== 'basic' || indexResponse.redirected) throw new Error('not our page');
  const cache = await caches.open(CACHE_VERSION);
  const html = await indexResponse.clone().text();
  const assets = [...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map(
    (m) => new URL(m[1], self.registration.scope).href
  );
  if (!assets.some((href) => href.endsWith('.js'))) throw new Error('not our page');
  await Promise.all(
    assets.map(async (href) => {
      if (!(await cache.match(href, MATCH))) await cache.add(href); // rejects on an error status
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

// The newest page when the server answers properly; the offline copy when it is unreachable,
// failing (5xx) or silent. A late answer still refreshes the offline copy for next time.
async function openPage(req, event) {
  const network = fetch(req);
  event.waitUntil(network.then((res) => cacheAppShell(res.clone())).catch(() => {}));
  const offline = await caches.match('./index.html', MATCH);
  if (!offline) return network;
  const late = new Promise((done) => setTimeout(() => done(null), PAGE_TIMEOUT_MS));
  const res = await Promise.race([network, late]).catch(() => null);
  return res && res.status < 500 ? res : offline;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // The page's own "is there a newer build?" check must see the server, not the cache
  if (req.mode !== 'navigate' && url.pathname.endsWith('/index.html')) return;

  // Navigation requests: network-first with offline index.html fallback
  if (req.mode === 'navigate') {
    event.respondWith(openPage(req, event));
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
