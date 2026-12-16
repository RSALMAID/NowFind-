/* NowFind Library - service worker: abre o app mesmo sem internet. */
var CACHE = 'nowfind-library-v27';
var CASCA = [
  '/library/',
  '/library/manifest.webmanifest',
  '/assets/brand/nowfind-library-logo.svg',
  '/library/icon-192.png',
  '/library/icon-512.png',
  '/library/apple-touch-icon.png',
  '/assets/fonts/inter-regular.woff',
  '/assets/fonts/inter-bold.woff',
  '/icon-192.png',
  '/icon-512.png'
];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(CASCA.map(function (u) { return c.add(u).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('nowfind-library-') === 0 && k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  /* a página: sempre tenta a versão mais nova; sem internet, usa a guardada */
  if (req.mode === 'navigate' && url.pathname.indexOf('/library') === 0) {
    e.respondWith(fetch(req).then(function (res) {
      if (res && res.ok) { var copia = res.clone(); caches.open(CACHE).then(function (c) { c.put('/library/', copia); }); }
      return res;
    }).catch(function () { return caches.match('/library/'); }));
    return;
  }
  if (CASCA.indexOf(url.pathname) >= 0) {
    e.respondWith(caches.match(req).then(function (emCache) {
      var rede = fetch(req).then(function (res) {
        if (res && res.ok) { var copia = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copia); }); }
        return res;
      }).catch(function () { return emCache; });
      return emCache || rede;
    }));
  }
});
