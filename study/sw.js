/* NowFind Study - service worker: abre o app mesmo sem internet. */
var CACHE = 'nowfind-study-v6';
var CASCA = [
  '/study/',
  '/study/calculos.js?v=1',
  '/study/manifest.webmanifest',
  '/assets/brand/nowfind-study-logo.svg',
  '/study/icon-192.png',
  '/study/icon-512.png',
  '/study/apple-touch-icon.png',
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
    return Promise.all(ks.filter(function (k) { return k.indexOf('nowfind-study-') === 0 && k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  /* a página: sempre tenta a versão mais nova; sem internet, usa a guardada */
  if (req.mode === 'navigate' && url.pathname.indexOf('/study') === 0) {
    e.respondWith(fetch(req).then(function (res) {
      if (res && res.ok) { var copia = res.clone(); caches.open(CACHE).then(function (c) { c.put('/study/', copia); }); }
      return res;
    }).catch(function () { return caches.match('/study/'); }));
    return;
  }
  if (CASCA.indexOf(url.pathname + url.search) >= 0) {
    e.respondWith(caches.match(req).then(function (emCache) {
      var rede = fetch(req).then(function (res) {
        if (res && res.ok) { var copia = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copia); }); }
        return res;
      }).catch(function () { return emCache; });
      return emCache || rede;
    }));
  }
});
