// Bump CACHE on every deploy so phones pick up the new files.
const CACHE = 'plantao-v4';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'logic.js', 'store.js',
  'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));
self.addEventListener('fetch', e => e.respondWith(
  caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))));
