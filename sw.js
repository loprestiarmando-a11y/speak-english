// Fa funzionare l'app offline: con internet prende i file aggiornati e li salva,
// senza internet usa quelli salvati.
const CACHE = 'speak-english';
const FILES = ['./', 'index.html', 'app.js', 'lessons.js', 'words.js', 'readings.js', 'testbank.js', 'test.js', 'practice.js', 'manifest.json', 'icon-180.png', 'icon-512.png'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
