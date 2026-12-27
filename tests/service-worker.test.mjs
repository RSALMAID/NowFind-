import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';

const source = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

function executar(janelas = []) {
  const eventos = new Map();
  const avisos = [];
  const abertos = [];
  const self = {
    location: {origin: 'https://nowfind.dev'},
    addEventListener(nome, fn) {
      assert.ok(!eventos.has(nome), nome + ' duplicado');
      eventos.set(nome, fn);
    },
    registration: {showNotification: async (titulo, opcoes) => avisos.push([titulo, opcoes])},
    clients: {matchAll: async () => janelas, openWindow: async alvo => abertos.push(alvo)}
  };
  runInNewContext(source, {self, URL});
  async function sinal(nome, evento) {
    let promessa;
    eventos.get(nome)({...evento, waitUntil: p => { promessa = p; }});
    await promessa;
  }
  return {avisos, abertos, sinal};
}

test('o push dispara um aviso e o toque abre a tela inicial mesmo com payload legado', async () => {
  const {sinal, avisos, abertos} = executar();
  await sinal('push', {data: {json: () => ({titulo:'Agenda', corpo:'Reunião', tag:'agenda', url:'/app'})}});
  assert.equal(avisos.length, 1);
  assert.equal(avisos[0][0], 'Agenda');
  assert.equal(avisos[0][1].body, 'Reunião');
  assert.equal(avisos[0][1].tag, 'agenda');
  assert.equal(avisos[0][1].silent,false);
  assert.equal(avisos[0][1].requireInteraction,true);
  assert.equal(avisos[0][1].renotify,true);
  assert.ok(avisos[0][1].vibrate.length > 1);
  let fechado = false;
  await sinal('notificationclick', {notification:{data:{url:'/app'}, close:() => { fechado = true; }}});
  assert.equal(fechado, true);
  assert.deepEqual(abertos, ['/']);
});

test('aviso de prova abre a agenda do Study ou leva até ela a janela já aberta', async () => {
  const fechado = executar([{url:'https://nowfind.dev/', focus: async () => assert.fail('não é o Study')}]), clique = {notification:{data:{url:'/study/#provas'}, close() {}}};
  await fechado.sinal('notificationclick', clique);
  assert.deepEqual(fechado.abertos, ['/study/#provas']);
  const recebido = []; let focada = false;
  const aberto = executar([{url:'https://nowfind.dev/study/#painel', focus: async () => { focada = true; }, postMessage: m => recebido.push({...m})}]);
  await aberto.sinal('notificationclick', clique);
  assert.ok(focada); assert.deepEqual(aberto.abertos, []); assert.deepEqual(recebido, [{tipo:'nf-ir', url:'/study/#provas'}]);
});

test('payload vazio usa texto neutro e o toque foca a janela existente do app', async () => {
  let focada = false;
  const {sinal, avisos, abertos} = executar([
    {url:'https://nowfind.dev/privacidade.html'},
    {url:'https://nowfind.dev/', focus: async () => { focada = true; }}
  ]);
  await sinal('push', {});
  assert.equal(avisos[0][1].body, 'Você tem um lembrete.');
  await sinal('notificationclick', {notification:{close() {}}});
  assert.ok(focada);
  assert.deepEqual(abertos, []);
});

test('primeira instalação guarda a interface completa e preserva a versão anterior em falha', async () => {
  const eventos = new Map();
  const arquivos = new Map();
  const cache = {
    match: async url => arquivos.get(url),
    add: async url => {
      if (url.endsWith('v=incompleta')) throw Error('Arquivo indisponível');
      arquivos.set(url, true);
    },
    put: async (url, response) => arquivos.set(url, response)
  };
  const pagina = readFileSync(new URL('../index.html', import.meta.url),'utf8');
  const ctx = {
    self: {addEventListener:(nome,fn)=>eventos.set(nome,fn), skipWaiting:async()=>{}},
    caches:{open:async()=>cache},
    fetch:async()=>new Response(pagina)
  };
  runInNewContext(source,ctx);
  let instalacao;
  eventos.get('install')({waitUntil:p=>{instalacao=p;}});
  await instalacao;
  for(const path of ['app.js','app.css']){
    const url = pagina.match(new RegExp('/'+path+'[?]v=[a-z0-9]+'))[0];
    assert.ok(arquivos.has(url),url);
  }
  const anterior = arquivos.get('/index.html');
  assert.equal(await anterior.clone().text(),pagina);
  await assert.rejects(ctx.guardarPagina(cache,new Response(pagina.replace(/v=[a-z0-9]+(?=")/g,'v=incompleta'))));
  assert.equal(arquivos.get('/index.html'), anterior);
});
