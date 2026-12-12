import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import worker from '../src/index.js';
import {limparDocumentos} from '../src/documentos.mjs';

const rota = '/api/conta/espacos/documentos';
const pdf = '%PDF-1.7\nTeste fictício';
const bytes = new TextEncoder().encode(pdf).length;
const migration = readFileSync(new URL('../migrations/0006_documentos_equipes.sql', import.meta.url), 'utf8');

function ambiente(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(`CREATE TABLE usuarios (id TEXT PRIMARY KEY, nome TEXT, email TEXT);
    CREATE TABLE sessoes (token TEXT PRIMARY KEY, usuario_id TEXT, expira_em TEXT);
    CREATE TABLE espacos (id TEXT PRIMARY KEY, tipo TEXT);
    CREATE TABLE membros (espaco_id TEXT, usuario_id TEXT, papel TEXT, PRIMARY KEY(espaco_id, usuario_id));
    INSERT INTO usuarios VALUES ('a','Ana','a@example.invalid'), ('b','Bia','b@example.invalid'), ('c','Caio','c@example.invalid');
    INSERT INTO sessoes SELECT id, id, '2999-01-01T00:00:00Z' FROM usuarios;
    INSERT INTO espacos VALUES ('e1','espaco'),('e2','espaco'),('p1','projeto');
    INSERT INTO membros VALUES ('e1','a','dono'),('e1','b','membro'),('e2','c','dono'),('p1','a','dono');
    ${migration}`);
  const bucket = new Map();
  const chamadas = {put: 0, get: 0, delete: 0};
  const env = {
    NF_DOCUMENTOS: 'ativo',
    DB: {prepare(query) {
      const stmt = db.prepare(query);
      function envolver(params) {
        return {
          bind: (...values) => envolver(values),
          first: async () => stmt.get(...params),
          all: async () => ({results: stmt.all(...params)}),
          run: async () => ({meta: stmt.run(...params)})
        };
      }
      return envolver([]);
    }},
    DOCUMENTOS: {
      async put(key, data, options) {
        assert.equal(options.storageClass, 'Standard');
        chamadas.put++;
        bucket.set(key, data.slice());
      },
      async get(key) {
        chamadas.get++;
        return bucket.has(key) ? {body: new Response(bucket.get(key)).body} : null;
      },
      async delete(keys) {
        chamadas.delete++;
        for (const key of keys) bucket.delete(key);
      }
    }
  };
  function request(conta, espaco, sufixo = '', extra = {}) {
    const url = new URL('https://worker.example.invalid' + rota + sufixo);
    url.searchParams.set('espaco', espaco);
    if (extra.doc) url.searchParams.set('documento', extra.doc);
    if (extra.tamanho != null) url.searchParams.set('bytes', extra.tamanho);
    const headers = new Headers();
    if (conta) headers.set('Authorization', 'Bearer ' + conta);
    if (extra.nome) headers.set('X-NowFind-Nome', encodeURIComponent(extra.nome));
    const req = new Request(url, {method: extra.post ? 'POST' : 'GET', headers, body: extra.body});
    return worker.fetch(req, env);
  }
  function enviar(conta = 'a', espaco = 'e1', nome = 'Plano São João.pdf', body = pdf, tamanho = bytes) {
    return request(conta, espaco, '/enviar', {post: true, nome, body, tamanho});
  }
  return {db, bucket, chamadas, env, request, enviar};
}

test('sessão, escopo de equipe, permissões e download privado', async t => {
  const {request, enviar, chamadas, env} = ambiente(t);
  assert.equal((await request(null, 'e1')).status, 401);
  assert.equal((await request('a', 'p1')).status, 403);
  const envio = await enviar();
  assert.equal(envio.status, 201);
  const {documento: {id: doc}} = await envio.json();
  const lista = await (await request('b', 'e1')).json();
  assert.deepEqual(lista.documentos.map(d => [d.nome, d.pode_excluir]), [['Plano São João.pdf', 0]]);
  assert.equal((await request('c', 'e1', '/baixar', {doc})).status, 403);
  assert.equal((await request('c', 'e2', '/baixar', {doc})).status, 404);
  assert.equal((await request('b', 'e1', '/excluir', {doc, post:true})).status, 404);
  assert.equal(chamadas.get, 0);
  const arquivo = await request('b', 'e1', '/baixar', {doc});
  assert.equal(arquivo.headers.get('cache-control'), 'private, no-store');
  assert.match(arquivo.headers.get('content-disposition'), /attachment.*S%C3%A3o/);
  assert.equal(arquivo.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(await arquivo.text(), pdf);
  assert.equal((await request('a', 'e1', '/excluir', {doc, post:true})).status, 202);
  assert.equal((await request('b', 'e1', '/baixar', {doc})).status, 404);
  await limparDocumentos(env);
  assert.deepEqual(chamadas, {put:1,get:1,delete:1});
});

test('valida formato, nomes, corpo e a chave de desativação no servidor', async t => {
  const {enviar, chamadas, env} = ambiente(t);
  assert.equal((await enviar('b', 'e1', 'arquivo.html')).status, 415);
  assert.equal((await enviar('b', 'e1', '../proibido.pdf')).status, 400);
  assert.equal((await enviar('b', 'e1', 'arquivo.pdf', pdf, 5242881)).status, 413);
  assert.equal((await enviar('b', 'e1', 'arquivo.pdf', pdf, bytes - 1)).status, 400);
  assert.equal((await enviar('b', 'e1', 'arquivo.pdf', pdf, bytes + 1)).status, 400);
  assert.equal((await enviar('b', 'e1', 'arquivo.pdf', 'plain text', 10)).status, 415);
  env.NF_DOCUMENTOS = 'pausado';
  assert.equal((await enviar()).status, 503);
  assert.equal(chamadas.put, 0);
});

test('cotas diárias são globais e atômicas, com falha fechada', async t => {
  const {request, enviar, chamadas, db} = ambiente(t);
  db.exec("INSERT INTO documentos_orcamento VALUES ('envio',date('now'),99),('download',date('now'),499)");
  const lote = await Promise.all([enviar(), enviar('c', 'e2')]);
  assert.deepEqual(lote.map(r => r.status).sort(), [201,429]);
  const {documento:{id:doc}} = await lote.find(r => r.status === 201).json();
  const equipe = db.prepare('SELECT espaco_id FROM documentos_equipe WHERE id = ?').get(doc).espaco_id;
  const conta = equipe === 'e1' ? 'a' : 'c';
  const downloads = await Promise.all(Array.from({length: 2}, () => request(conta, equipe, '/baixar', {doc})));
  assert.deepEqual(downloads.map(r => r.status).sort(), [200,429]);
  db.exec("UPDATE documentos_orcamento SET dia = date('now','-1 day')");
  assert.equal((await enviar('c', 'e2')).status, 201);
  db.exec('DROP TABLE documentos_orcamento');
  assert.equal((await enviar()).status, 503);
  assert.equal(chamadas.put, 2);
  assert.equal(chamadas.get, 1);
});

test('cotas de armazenamento preservam reservas e não liberam antes da exclusão no R2', async t => {
  const {db, enviar, env, chamadas} = ambiente(t);
  const inserir = db.prepare(`INSERT INTO documentos_equipe
    VALUES (?, ?, NULL, NULL, 'application/pdf', 5242880, '2026-12-12', ?)`);
  for (let i = 0; i < 10; i++) inserir.run('reserva-' + i, 'e1', i ? 'reservado' : 'excluir');
  assert.equal((await enviar()).status, 409);
  const excluir = env.DOCUMENTOS.delete;
  env.DOCUMENTOS.delete = async () => { throw new Error('R2 indisponível'); };
  await assert.rejects(limparDocumentos(env));
  assert.equal((await enviar()).status, 409);
  env.DOCUMENTOS.delete = excluir;
  await limparDocumentos(env);
  assert.equal((await enviar()).status, 201);
  for (let i = 0; i < 93; i++) inserir.run('global-' + i, 'equipe-' + i, 'reservado');
  db.prepare("INSERT INTO documentos_equipe VALUES ('ajuste', 'equipe-extra', NULL, NULL, 'application/pdf', ?, '2026-12-12', 'reservado')")
    .run(2097152 - bytes);
  assert.equal((await enviar('c', 'e2')).status, 409);
  assert.equal(chamadas.put, 1);
});

test('remoção da conta anonimiza o envio e exclusão da equipe retira o acesso', async t => {
  const {db, enviar, request, env, bucket} = ambiente(t);
  const {documento: {id: doc}} = await (await enviar('b')).json();
  db.exec("DELETE FROM usuarios WHERE id = 'b'");
  assert.equal(db.prepare('SELECT autor_id FROM documentos_equipe WHERE id = ?').get(doc).autor_id, null);
  db.exec("DELETE FROM espacos WHERE id = 'e1'");
  assert.equal((await request('a', 'e1', '/baixar', {doc})).status, 403);
  assert.equal(db.prepare('SELECT nome FROM documentos_equipe WHERE id = ?').get(doc).nome, null);
  await limparDocumentos(env);
  assert.equal(bucket.size, 0);
});

test('revogação durante PUT bloqueia publicação e falha ambígua mantém a reserva', async t => {
  const {db, enviar, env, bucket} = ambiente(t);
  const put = env.DOCUMENTOS.put;
  env.DOCUMENTOS.put = async (...args) => {
    await put(...args);
    db.exec("DELETE FROM membros WHERE espaco_id='e1' AND usuario_id='b'");
  };
  assert.equal((await enviar('b')).status, 403);
  await limparDocumentos(env);
  assert.equal(bucket.size, 0);
  env.DOCUMENTOS.put = async (...args) => {
    await put(...args);
    throw new Error('Resultado indeterminado');
  };
  assert.equal((await enviar()).status, 503);
  assert.equal(db.prepare('SELECT estado, nome, autor_id FROM documentos_equipe').get().estado, 'reservado');
  await limparDocumentos(env);
  assert.equal(bucket.size, 1);
});
