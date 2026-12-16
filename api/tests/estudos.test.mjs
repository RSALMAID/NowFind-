import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Miniflare} from 'miniflare';
import worker from '../src/index.js';

test('Estudos: área pessoal e grupos ficam fora do app principal', async t => {
  const mf = new Miniflare({workers:[{config:{name:"isolated",compatibilityDate:"2026-10-23",manifest:{mainModule:"index.js",modules:{"index.js":{type:"esm",contents:"export default {fetch(){return new Response('isolated')}}"}}},env:{DB:{type:"d1",id:"synthetic-estudos"}}}}],telemetry:{enabled:false}});
  t.after(() => mf.dispose());
  const DB = await mf.getD1Database('DB');
  for (const sql of [
    "CREATE TABLE usuarios(id TEXT PRIMARY KEY,nome TEXT,email TEXT,plano TEXT,plano_ate TEXT)",
    "INSERT INTO usuarios VALUES('u','Ana','ana@example.invalid','gratis',NULL)",
    "INSERT INTO usuarios VALUES('v','Bia','bia@example.invalid','gratis',NULL)",
    "CREATE TABLE sessoes(token TEXT,usuario_id TEXT,expira_em TEXT)",
    "INSERT INTO sessoes VALUES('su','u','2099-01-01')",
    "INSERT INTO sessoes VALUES('sv','v','2099-01-01')",
    "CREATE TABLE espacos(id TEXT PRIMARY KEY,nome TEXT,dono_id TEXT,criado_em TEXT,tipo TEXT)",
    "CREATE TABLE membros(espaco_id TEXT,usuario_id TEXT,papel TEXT,criado_em TEXT)",
    "CREATE TABLE projetos_espaco(id TEXT,espaco_id TEXT,conteudo TEXT,versao INTEGER,atualizado_em TEXT,PRIMARY KEY(id,espaco_id))",
    "CREATE TABLE convites(id TEXT PRIMARY KEY,espaco_id TEXT,email TEXT,convidado_por TEXT,criado_em TEXT)",
    "INSERT INTO espacos VALUES('eX','Projeto da firma','u','2026-01-01','espaco')",
    "INSERT INTO membros VALUES('eX','u','dono','2026-01-01')"
  ]) await DB.prepare(sql).run();
  const env = {DB};
  const call = (path, body, token = 'su') => worker.fetch(new Request('https://test.invalid' + path, {
    method: body ? 'POST' : 'GET',
    headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + token},
    body: body ? JSON.stringify(body) : undefined
  }), env).then(async r => ({status: r.status, j: await r.json()}));

  const p1 = await call('/api/conta/espacos', {nome: 'Meus estudos', tipo: 'estudo_pessoal'});
  assert.equal(p1.j.ok, true);
  assert.equal(p1.j.espaco.tipo, 'estudo_pessoal');
  const p2 = await call('/api/conta/espacos', {nome: 'Outro', tipo: 'estudo_pessoal'});
  assert.equal(p2.j.espaco.id, p1.j.espaco.id, 'só uma área pessoal por pessoa');

  const g1 = await call('/api/conta/espacos', {nome: 'Turma ENEM', tipo: 'estudo'});
  assert.equal(g1.j.ok, true);
  assert.equal(g1.j.espaco.tipo, 'estudo');
  const g2 = await call('/api/conta/espacos', {nome: 'Segunda turma', tipo: 'estudo'});
  assert.equal(g2.status, 403, 'plano Grátis cria 1 grupo');

  const principal = await call('/api/conta/espacos');
  assert.deepEqual(principal.j.espacos.map(e => e.id), ['eX']);
  const estudos = await call('/api/conta/espacos?tipo=estudo');
  assert.deepEqual(estudos.j.espacos.map(e => e.tipo).sort(), ['estudo', 'estudo_pessoal']);

  const convPessoal = await call('/api/conta/espacos/convidar', {espaco_id: p1.j.espaco.id, email: 'bia@example.invalid'});
  assert.equal(convPessoal.status, 403);

  await DB.prepare("INSERT INTO convites VALUES('c1',?, 'bia@example.invalid','u','2026-01-02')").bind(g1.j.espaco.id).run();
  await DB.prepare("INSERT INTO convites VALUES('c2','eX','bia@example.invalid','u','2026-01-02')").run();
  const convPrincipal = await call('/api/conta/espacos/convites', null, 'sv');
  assert.deepEqual(convPrincipal.j.convites.map(c => c.id), ['c2']);
  const convEstudo = await call('/api/conta/espacos/convites?tipo=estudo', null, 'sv');
  assert.deepEqual(convEstudo.j.convites.map(c => c.id), ['c1']);

  const salvo = await call('/api/conta/espacos/projetos', {espaco_id: p1.j.espaco.id, projeto_id: 'meta', conteudo: '{"v":1}', versao: 0});
  assert.equal(salvo.j.ok, true);
  const k = await call('/api/conta/espacos/projetos', {espaco_id: p1.j.espaco.id, projeto_id: 'k_mat1', conteudo: '{"itens":[]}', versao: 0});
  assert.equal(k.j.ok, true, 'área pessoal guarda vários blocos');

  for (const plano of ['equipe','pro']){
    await DB.prepare("UPDATE usuarios SET plano=? WHERE id='u'").bind(plano).run();
    const extra=await call('/api/conta/espacos',{nome:'Turma '+plano,tipo:'estudo'});
    assert.equal(extra.j.ok,true);
  }
  await DB.prepare("UPDATE usuarios SET plano_ate='2020-01-01' WHERE id='u'").run();
  assert.equal((await call('/api/conta/espacos',{nome:'Outra',tipo:'estudo'})).status,403);
  assert.equal((await call('/api/conta/espacos?tipo=estudo')).j.espacos.length,4);
});
