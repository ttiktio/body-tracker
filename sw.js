const CACHE = 'body-tracker-v9-exercises';
const ASSETS = [
  './', './index.html', './style.css?v=9', './app.js?v=7', './units.js?v=9',
  './studio.js?v=8', './tape.js?v=6', './assets/anatomy-reference.jpg', './manifest.json',
  './exercises.html', './exercises.css?v=1', './exercises.js?v=1', './exercises-data.js', './exercise-stage.js', './figure3d.js', './assets/figure.glb',
  './body3d.js', './vendor/three.module.js', './vendor/OrbitControls.js', './assets/mannequin.glb',
  './icon-192.svg', './icon-512.svg'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('body-tracker-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  if (event.request.mode === 'navigate') {
    // Each page keeps its own offline copy; unknown paths open the tracker.
    const page = url.pathname.endsWith('/exercises.html') ? './exercises.html' : './index.html';
    event.respondWith(fetch(event.request).then(response => {
      if (response.ok) {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE).then(cache => cache.put(page, copy)));
      }
      return response;
    }).catch(() => caches.match(page)));
    return;
  }
  event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request).then(response => {
    if (response.ok) {
      const copy = response.clone();
      event.waitUntil(caches.open(CACHE).then(cache => cache.put(event.request, copy)));
    }
    return response;
  })));
});
