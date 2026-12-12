import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {getPlatformProxy} from 'wrangler';
import worker from '../src/index.js';
import {limparDocumentos} from '../src/documentos.mjs';

const platform = await getPlatformProxy({
  configPath: fileURLToPath(new URL('../wrangler.local.jsonc', import.meta.url)),
  persist: false,
  remoteBindings: false
});

try {
  const {env} = platform;
  const schema = [
    'CREATE TABLE usuarios (id TEXT PRIMARY KEY, nome TEXT, email TEXT)',
    'CREATE TABLE sessoes (token TEXT PRIMARY KEY, usuario_id TEXT, expira_em TEXT)',
    'CREATE TABLE espacos (id TEXT PRIMARY KEY, tipo TEXT)',
    'CREATE TABLE membros (espaco_id TEXT, usuario_id TEXT, papel TEXT, PRIMARY KEY (espaco_id, usuario_id))',
    "INSERT INTO usuarios VALUES ('local','Pessoa fictícia','local@example.invalid')",
    "INSERT INTO sessoes VALUES ('sessao-local','local','2999-01-01T00:00:00Z')",
    "INSERT INTO espacos VALUES ('equipe-local','espaco')",
    "INSERT INTO membros VALUES ('equipe-local','local','dono')"
  ];
  const mig = readFileSync(new URL('../migrations/0006_documentos_equipes.sql', import.meta.url), 'utf8');
  const sql = mig.replace(/^--.*$/gm, '').trim().split(/;\n+(?=CREATE )/);
  await env.DB.batch([...schema, ...sql].map(stmt => env.DB.prepare(stmt)));

  const base = 'https://worker.example.invalid/api/conta/espacos/documentos';
  const arquivo = 'Arquivo fictício';
  const headers = {Authorization: 'Bearer sessao-local', 'X-NowFind-Nome': 'local.txt'};
  const query = '?espaco=equipe-local';
  const envio = await worker.fetch(new Request(base + '/enviar' + query + '&bytes=' + Buffer.byteLength(arquivo), {
    method: 'POST', headers, body: arquivo
  }), env);
  assert.equal(envio.status, 201);
  const {documento:{id}} = await envio.json();
  const download = await worker.fetch(new Request(base + '/baixar' + query + '&documento=' + id, {headers}), env);
  assert.equal(await download.text(), arquivo);
  await env.DB.prepare("DELETE FROM espacos WHERE id = 'equipe-local'").run();
  await limparDocumentos(env);
  assert.equal(await env.DOCUMENTOS.head('documentos/v1/' + id), null);
  assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM documentos_equipe').first()).n, 0);
  console.log('Documentos: envio, download e exclusão confirmados em D1 e R2 locais.');
} finally {
  await platform.dispose();
}
