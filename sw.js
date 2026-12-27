/* NowFind - service worker
   Abre o app mesmo sem internet (guarda a "casca" do app) e mantém os lembretes. */
var CACHE = 'nowfind-shell-v31';
var CASCA = [
  '/contato.js',
  '/manifest.webmanifest',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png',
  '/logo-icone.png',
  '/logo-moldura.png',
  '/assets/brand/nowfind-logo.svg',
  '/assets/fonts/inter-regular.woff',
  '/assets/fonts/inter-bold.woff',
  '/assets/brand/nowfind-wordmark.svg',
  '/assets/brand/robo-parado.svg?v=3d',
  '/assets/brand/robo-parado-estatico.svg?v=3d',
  '/assets/brand/robo-pensando.svg?v=3d',
  '/assets/brand/robo-pensando-estatico.svg?v=3d',
  '/assets/brand/robo-encontrei.svg?v=3d',
  '/assets/brand/robo-encontrei-estatico.svg?v=3d'
];
 
// Só substitui a página offline quando os dois arquivos da sua versão estão disponíveis.
async function guardarPagina(cache, resposta) {
  if (!resposta.ok) throw new Error('Página indisponível');
  const html = await resposta.clone().text();
  const js = html.match(/src="(\/app\.js\?v=[a-z0-9]+)"/i);
  const css = html.match(/href="(\/app\.css\?v=[a-z0-9]+)"/i);
  if (!js || !css) throw new Error('Versão do aplicativo incompleta');
  await Promise.all([js[1],css[1]].map(async url => {
    if (!(await cache.match(url))) await cache.add(url);
  }));
  await cache.put('/index.html', resposta);
}

self.addEventListener('install', function(event){
  event.waitUntil((async function(){
    const cache = await caches.open(CACHE);
    const pagina = await fetch('/index.html', {cache:'reload'});
    await guardarPagina(cache, pagina);
    await Promise.all(CASCA.map(url => cache.add(url).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', function(event){
  event.waitUntil(
    caches.keys()
      .then(function(chaves){
        return Promise.all(chaves
          .filter(function(c){ return c.indexOf('nowfind-shell-') === 0 && c !== CACHE; })
          .map(function(c){ return caches.delete(c); }));
      })
      .then(function(){ return self.clients.claim(); })
  );
});
 
self.addEventListener('fetch', function(event){
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
 
  /* o app em si: sempre tenta a versão mais nova na internet;
     só usa a cópia guardada quando estiver sem conexão */
  if (req.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html')) {
    const rede = fetch(req).then(res => {
      if (!res.ok) throw new Error('Página indisponível');
      return {res, copia:res.clone()};
    });
    event.waitUntil(rede.then(async ({copia}) => {
      await guardarPagina(await caches.open(CACHE), copia);
    }).catch(() => {}));
    event.respondWith(rede.then(({res}) => res).catch(async () => {
      const cache = await caches.open(CACHE);
      return (await cache.match('/index.html')) || Response.error();
    }));
    return;
  }
 
  /* app.js e app.css: o endereço leva a versão (?v=...), então cada versão é imutável:
     usa a cópia guardada se existir e, senão, baixa e guarda (assim o app abre sem internet) */
  if (url.pathname === '/app.js' || url.pathname === '/app.css') {
    event.respondWith(
      caches.match(req).then(function(emCache){
        if (emCache) return emCache;
        return fetch(req).then(function(res){
          if (res && res.ok) {
            var copia = res.clone();
            caches.open(CACHE).then(function(c){ c.put(req, copia); });
          }
          return res;
        });
      })
    );
    return;
  }
 
  /* ícones e manifest: usa o que está guardado e atualiza em segundo plano */
  if (CASCA.indexOf(url.pathname) >= 0) {
    event.respondWith(
      caches.match(req).then(function(emCache){
        var rede = fetch(req)
          .then(function(res){
            if (res && res.ok) {
              var copia = res.clone();
              caches.open(CACHE).then(function(c){ c.put(req, copia); });
            }
            return res;
          })
          .catch(function(){ return emCache; });
        return emCache || rede;
      })
    );
  }
});
 
/* Um push produz um só aviso, inclusive quando não há payload ou ele vem quebrado.
   (No iPhone, um push sem aviso visível faz o sistema cancelar a inscrição.) */
self.addEventListener('push', function(event){
  var aviso = {};
  try {
    aviso = (event.data && event.data.json()) || {};
  } catch (e) {
    try { aviso = { corpo: event.data ? event.data.text() : '' }; } catch (e2) { aviso = {}; }
  }
  var opcoes = {
    body: aviso.corpo || 'Você tem um lembrete.',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: aviso.tag || 'nowfind-lembrete',
    renotify: true,
    silent: false,
    vibrate: [350, 160, 350, 160, 500],
    requireInteraction: true,
    timestamp: aviso.quando ? Date.parse(aviso.quando) || Date.now() : Date.now(),
    data: { url: aviso.url || '/' }
  };
  event.waitUntil(
    self.registration.showNotification(aviso.titulo || 'NowFind', opcoes)
      .catch(function(){ return self.registration.showNotification(aviso.titulo || 'NowFind', { body: opcoes.body, icon: opcoes.icon, tag: opcoes.tag }); })
  );
});

/* O navegador trocou a inscrição dos avisos: cria a nova e pede ao app aberto
   que a registre no servidor (o service worker não tem a sessão do usuário). */
self.addEventListener('pushsubscriptionchange', function(event){
  event.waitUntil((async function(){
    try {
      var chave = event.oldSubscription && event.oldSubscription.options && event.oldSubscription.options.applicationServerKey;
      if (!event.newSubscription && chave) await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave });
    } catch (e) {}
    var lista = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    lista.forEach(function(c){ c.postMessage({ tipo: 'nf-inscricao-mudou' }); });
  })());
});

self.addEventListener('notificationclick', function(event){
  event.notification.close();
  /* aviso de prova abre o Study; os outros, o NowFind */
  var alvo = String((event.notification.data && event.notification.data.url) || ''), estudo = alvo.indexOf('/study/') === 0;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then(function(lista){
        var app = lista.find(function(cliente){
          var url = new URL(cliente.url);
          return url.origin === self.location.origin &&
            (estudo ? url.pathname.indexOf('/study/') === 0 : url.pathname === '/' || url.pathname === '/index.html');
        });
        if (app && estudo) app.postMessage({ tipo: 'nf-ir', url: alvo });
        return app ? app.focus() : self.clients.openWindow(estudo ? alvo : '/');
      })
  );
});
