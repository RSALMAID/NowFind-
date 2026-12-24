import assert from 'node:assert/strict';
import test from 'node:test';
import {buscarAgendaExterna} from '../src/agenda-externa.mjs';

const agenda = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR\r\n';
const google = 'https://calendar.google.com/calendar/exemplo.ics';

test('carrega provedores habilitados e valida cada redirecionamento', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async url => {
    if (url.hostname === 'calendar.google.com') {
      return new Response(null, {status: 302, headers: {Location: 'https://p26-caldav.icloud.com/exemplo.ics'}});
    }
    return new Response(agenda);
  });
  assert.equal(await buscarAgendaExterna(google), agenda);
  assert.equal(fetch.mock.callCount(), 2);
  assert.equal(fetch.mock.calls[0].arguments[1].redirect, 'manual');
  assert.equal(fetch.mock.calls[1].arguments[1].cache, 'no-store');
});

test('rejeita provedor desconhecido sem consulta e destino desautorizado antes de seguir', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    new Response(null, {status:302, headers:{Location:'https://fora.example.invalid/agenda.ics'}}));
  await assert.rejects(buscarAgendaExterna('https://fora.example.invalid/agenda.ics'), /não está habilitado/);
  assert.equal(fetch.mock.callCount(), 0);
  await assert.rejects(buscarAgendaExterna(google), /não está habilitado/);
  assert.equal(fetch.mock.callCount(), 1);
});

test('provedor adicional precisa ser habilitado pelo hostname completo', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(agenda));
  const hosts = 'calendario.example.invalid';
  assert.equal(await buscarAgendaExterna('https://' + hosts + '/agenda.ics', hosts), agenda);
  await assert.rejects(buscarAgendaExterna('https://outro.' + hosts + '/agenda.ics', hosts), /não está habilitado/);
  assert.equal(fetch.mock.callCount(), 1);
});

test('interrompe uma resposta grande antes de consumir o restante', async t => {
  let cancelado = false;
  const stream = new ReadableStream({
    start: controller => controller.enqueue(new Uint8Array(4_000_001)),
    cancel: () => { cancelado = true; }
  });
  t.mock.method(globalThis, 'fetch', async () => new Response(stream));
  await assert.rejects(buscarAgendaExterna(google), /agenda é grande demais/);
  assert.ok(cancelado);
});

test('recusa conteúdo sem calendário e limita a cadeia de redirecionamentos', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response('Página HTML'));
  await assert.rejects(buscarAgendaExterna(google), /não é uma agenda/);
  fetch.mock.mockImplementation(async () => new Response(null, {status:302, headers:{Location:'/proxima.ics'}}));
  await assert.rejects(buscarAgendaExterna(google), /redirecionamentos demais/);
  assert.equal(fetch.mock.callCount(), 5);
});
