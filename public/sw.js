// Bulletproof Offline-First Service Worker for 肥猪美食街
// Designed for instant 0.1s launch even when GitHub Pages stalls on mainland China 5G!
const CACHE_NAME = 'fat-pig-food-street-v6';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './apple-touch-icon.png',
  './icon-192.png',
/*__PRECACHE_BUNDLES__*/
];

// Install ONLY succeeds after index.html + exact matching JS/CSS bundle are cached safely
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS))
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

function fetchWithTimeout(req, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    fetch(req)
      .then((res) => {
        clearTimeout(timer);
        resolve(res);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Always check version.json live (never block app launch)
  if (url.pathname.endsWith('version.json')) {
    return;
  }

  // HTML / Navigation: CACHE-FIRST for instant 0.1s open!
  // Updates happen cleanly via SW install + the green "立即更新" banner, never hanging on slow 5G.
  if (req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/')) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = (await cache.match('./index.html')) || (await cache.match(req));
        if (cached) {
          return cached;
        }
        // Very first launch before cache exists: fetch with timeout fallback
        try {
          const fresh = await fetchWithTimeout(req, 8000);
          if (fresh && fresh.ok) {
            cache.put('./index.html', fresh.clone());
          }
          return fresh;
        } catch {
          return caches.match('./index.html') || Response.error();
        }
      })
    );
    return;
  }

  // Static assets (JS, CSS, PNG, JPG): Cache-first, auto-cache on first fetch
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      });
    })
  );
});
