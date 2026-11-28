// v6: network-first for the app, cache only as offline fallback
const C = 'pc-v7';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((k) => Promise.all(k.filter((x) => x !== C).map((x) => caches.delete(x)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then((r) => {
      if (r.ok) {
        const x = r.clone();
        caches.open(C).then((c) => c.put(e.request, x));
      }
      return r;
    }).catch(() => caches.match(e.request).then((r) => r || caches.match('./')))
  );
});
