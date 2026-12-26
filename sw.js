/* TONE Offline-First PWA Service Worker (tone-pwa-2a7cdc3031) */
const CACHE_NAME = "tone-pwa-2a7cdc3031";
const PRECACHE_URLS = [
  "./",
  "./apple-touch-icon.png",
  "./art/aura_berries.webp",
  "./art/aura_citrus.webp",
  "./art/aura_dessert.webp",
  "./art/aura_drinks.webp",
  "./art/aura_fruits.webp",
  "./art/aura_herbs_tea.webp",
  "./art/aura_tropical.webp",
  "./assets/catalog-uQXil97-.js",
  "./assets/font-1-C627f1f8.woff2",
  "./assets/font-2-D5afBTBx.woff2",
  "./assets/font-7-DayYxulF.woff2",
  "./assets/font-8-Dun_Rd-l.woff2",
  "./assets/index-CS_8TQka.js",
  "./assets/index-Ddzf1kks.css",
  "./assets/vendor-OvykDt2j.js",
  "./icon-192.png",
  "./icon-512-maskable.png",
  "./icon-512.png",
  "./icon.svg",
  "./index.html",
  "./manifest.json"
];

function toAbsoluteUrl(rel) {
  return new URL(rel, self.registration.scope).href;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.all(
          PRECACHE_URLS.map((rel) => {
            const url = toAbsoluteUrl(rel);
            return fetch(new Request(url, { cache: 'reload' }))
              .then((res) => {
                if (res && res.ok) {
                  return cache.put(url, res);
                }
                return undefined;
              })
              .catch(() => undefined);
          }),
        ),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('tone-pwa-') && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (!url.href.startsWith(self.registration.scope)) return;
  if (url.pathname.endsWith('/sw.js')) return;

  // Navigation to HTML / SPA routes: instant cache-first app shell (no hang on slow/blocked mobile LTE),
  // with silent background refresh when online. Never hijack direct file URLs (.json, .png, .js, etc.).
  const isAssetPath = /\.[a-z0-9]+$/i.test(url.pathname) && !url.pathname.endsWith('.html');
  if (request.mode === 'navigate' && !isAssetPath) {
    const shellUrl = toAbsoluteUrl('./index.html');
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = (await cache.match(shellUrl)) || (await cache.match(toAbsoluteUrl('./')));
        const networkUpdate = fetch(new Request(shellUrl, { cache: 'no-cache' }))
          .then((res) => {
            if (res && res.ok) {
              cache.put(shellUrl, res.clone());
            }
            return res;
          })
          .catch(() => undefined);

        if (cached) {
          event.waitUntil(networkUpdate);
          return cached;
        }
        return (await networkUpdate) || new Response('Offline', { status: 503 });
      }),
    );
    return;
  }

  // Static assets: cache-first with network fallback + cache fill.
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request, { ignoreSearch: true });
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          cache.put(request, response.clone());
        }
        return response;
      } catch {
        return new Response('', { status: 504 });
      }
    }),
  );
});
