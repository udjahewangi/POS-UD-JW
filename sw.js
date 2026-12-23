/* Increment VERSION when publishing changed assets. Owner data is in localStorage, not this cache. */
const VERSION = 'pos-bolangcorp-shell-4.2.3-1';
const ROOT = new URL('./', self.location).href;
const CACHE = VERSION + ':' + ROOT;
const FILES = ['./','./index.html','./pwa.js','./purchase-payments.js','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./icons/icon-maskable-512.png','./icons/apple-touch-icon.png'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES.map(p => new URL(p, ROOT).href))));
  // No forced skipWaiting: let current forms finish before replacing the shell.
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('pos-bolangcorp-shell-') && k.endsWith(':' + ROOT) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(ROOT)) return;
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).catch(() => caches.open(CACHE).then(cache => cache.match(new URL('./index.html', ROOT).href))));
    return;
  }
  event.respondWith(caches.match(event.request).then(hit => hit || fetch(event.request)));
});
