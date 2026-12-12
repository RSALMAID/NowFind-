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
  let fechado = false;
  await sinal('notificationclick', {notification:{data:{url:'/app'}, close:() => { fechado = true; }}});
  assert.equal(fechado, true);
  assert.deepEqual(abertos, ['/']);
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
