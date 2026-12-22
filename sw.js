'use strict';
// Macht nur die App-Dateien offline verfügbar. Notizen, Fotos und Links liegen in IndexedDB und werden hier nie berührt.
const PREFIX = 'ablage-', CACHE = PREFIX + 'v2';
const FILES = ['./', 'manifest.webmanifest', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png'];
const HOME = new URL('./', self.location).href;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Seite: neueste Version aus dem Netz, nach 3 Sekunden oder ohne Netz die gespeicherte
async function page(e) {
  const cache = await caches.open(CACHE), saved = await cache.match('./');
  const net = fetch(HOME, { cache: 'no-cache' }).then(async r => {
    if (!r.ok || r.redirected) throw new Error('Antwort unbrauchbar');
    await cache.put('./', r.clone());
    return r;
  });
  if (!saved) return net;
  e.waitUntil(net.catch(() => {}));
  return Promise.race([net.catch(() => saved), new Promise(r => setTimeout(r, 3000, saved))]).then(r => r.clone());
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;
  const path = u.origin + u.pathname;
  if (e.request.mode === 'navigate') {
    if (path === HOME || path === HOME + 'index.html') e.respondWith(page(e));
  } else if (FILES.some(f => f !== './' && path === new URL(f, HOME).href)) {
    e.respondWith(caches.open(CACHE).then(c => c.match(path)).then(r => r || fetch(e.request)));
  }
});
