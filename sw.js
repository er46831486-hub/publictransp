// Offline shell + last good timetable. Bump VERSION when shipping new code.
const VERSION = 'commute-v12';
const SHELL = ['./', 'index.html', 'css/app.css', 'css/tokens.css', 'css/zev-hei.css', 'assets/fonts/carlito-latin-400-normal.woff2', 'assets/fonts/carlito-latin-700-normal.woff2', 'js/app.js', 'js/planner.js', 'js/route.js', 'manifest.webmanifest', 'icons/icon-192.png?v=4', 'icons/apple-touch-icon.png?v=4'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // timetable and pages: network first, fall back to the cached copy
  if (url.pathname.endsWith('/timetable.json') || e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then((r) => {
      if (r.ok) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('index.html'))));
    return;
  }
  // everything else (code, fonts): cache first
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => {
    if (r.ok || r.type === 'opaque') { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
    return r;
  })));
});
