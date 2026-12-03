const CACHE = 'botin-de-goleo-v3';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const keep = (request, res) => {
  if (res.ok) {
    const copy = res.clone();
    caches.open(CACHE).then((c) => c.put(request, copy));
  }
  return res;
};

// Los archivos de /assets llevan su versión en el nombre: de la copia, al instante.
// Lo demás, de la red primero, y la copia guardada si no hay conexión.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  const fixed = new URL(e.request.url).pathname.includes('/assets/');
  const network = () => fetch(e.request).then((res) => keep(e.request, res));
  e.respondWith(fixed ? caches.match(e.request).then((hit) => hit || network()) : network().catch(() => caches.match(e.request)));
});
