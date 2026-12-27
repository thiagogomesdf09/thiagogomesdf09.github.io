const CACHE_NAME = 'aprendejunto-pwa-v1';
const CORE_ASSETS = [
  './',
  './index.html',
  './app.html',
  './onboarding.html',
  './manifest.webmanifest',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

async function cacheCleanResponse(cache, req, res) {
  if (!res || res.status !== 200 || res.type !== 'basic') return;
  if (res.redirected) {
    const body = await res.arrayBuffer();
    const clean = new Response(body, {
      status: 200,
      statusText: 'OK',
      headers: new Headers(res.headers),
    });
    await cache.put(req, clean);
    return;
  }
  await cache.put(req, res.clone());
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        CORE_ASSETS.map(async (assetUrl) => {
          try {
            const res = await fetch(assetUrl, { cache: 'reload' });
            await cacheCleanResponse(cache, assetUrl, res);
          } catch {
            // Ignora falha pontual de cache durante instalacao
          }
        })
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Network-first para garantir sempre a versao mais recente apos deploy na Vercel
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cacheCleanResponse(cache, req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(async () => {
        const cached = await caches.match(req);
        if (cached) return cached;
        if (req.mode === 'navigate') {
          return (await caches.match('./app.html')) || (await caches.match('./index.html'));
        }
        return Response.error();
      })
  );
});
