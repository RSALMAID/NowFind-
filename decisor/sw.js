/* NowFind Decisor - service worker: abre o app mesmo sem internet.
   Sempre tenta a versão mais nova; sem internet, usa a guardada. */
var CACHE = 'nowfind-decisor-v1';
var CASCA = [
  '/decisor/', '/decisor/estilo.css', '/decisor/motor.js', '/decisor/modelos.js', '/decisor/app.js',
  '/decisor/manifest.webmanifest', '/assets/brand/nowfind-decisor-logo.svg',
  '/decisor/icon-192.png', '/decisor/icon-512.png', '/decisor/apple-touch-icon.png',
  '/assets/fonts/inter-regular.woff', '/assets/fonts/inter-bold.woff'
];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(CASCA.map(function (u) { return c.add(u).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('nowfind-decisor-') === 0 && k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  var chave = req.mode === 'navigate' ? '/decisor/' : url.pathname;
  if (req.mode !== 'navigate' && CASCA.indexOf(url.pathname) < 0) return;
  if (req.mode === 'navigate' && url.pathname.indexOf('/decisor') !== 0) return;
  e.respondWith(fetch(req).then(function (res) {
    if (res && res.ok) { var copia = res.clone(); caches.open(CACHE).then(function (c) { c.put(chave, copia); }); }
    return res;
  }).catch(function () { return caches.match(chave); }));
});
