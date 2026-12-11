import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Miniflare} from 'miniflare';
import worker from '../src/index.js';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

test('D1 local: pagamentos concorrentes e token de recuperação',async(t)=>{
  const mf=new Miniflare({workers:[{config:{name:"isolated",compatibilityDate:"2026-10-23",manifest:{mainModule:"index.js",modules:{"index.js":{type:"esm",contents:"export default {fetch(){return new Response('isolated')}}"}}},env:{DB:{type:"d1",id:"synthetic-p0"}}}}],telemetry:{enabled:false}});
  t.after(()=>mf.dispose());
  const DB=await mf.getD1Database('DB');
  for(const statement of [
    "CREATE TABLE usuarios(id TEXT PRIMARY KEY,nome TEXT,email TEXT,plano TEXT,plano_ate TEXT,senha_hash TEXT,senha_salt TEXT)",
    "CREATE TABLE sessoes(token TEXT PRIMARY KEY,usuario_id TEXT,expira_em TEXT)",
    "CREATE TABLE tentativas_login(chave TEXT PRIMARY KEY,falhas INTEGER,desde TEXT)",
    "CREATE TABLE redefinicoes_senha(token_hash TEXT PRIMARY KEY,usuario_id TEXT,expira_em TEXT)",
    "CREATE TABLE assinaturas(usuario_id TEXT PRIMARY KEY,assinatura_asaas TEXT,plano TEXT,ciclo TEXT,cliente_asaas TEXT,status TEXT,atualizado_em TEXT)",
    "CREATE TABLE pagamentos_asaas(id TEXT PRIMARY KEY,usuario_id TEXT,evento TEXT,recebido_em TEXT)",
    "INSERT INTO usuarios VALUES('u','Teste','test@example.invalid','equipe',NULL,'old','old')",
    "INSERT INTO sessoes VALUES('session','u','2099-01-01')",
    "INSERT INTO assinaturas VALUES('u','sub','equipe','mensal','cus','aguardando',NULL)"
  ]) await DB.prepare(statement).run();
  for(const file of ['0004_pagamentos_periodo.sql','0005_operacoes_financeiras.sql']) {
    const sql=readFileSync(new URL('../migrations/'+file,import.meta.url),'utf8').replace(/^--.*$/gm,'');
    for(const statement of sql.split(';').map(s=>s.trim()).filter(Boolean)) await DB.prepare(statement).run();
  }
  const locks=await Promise.all(Array.from({length:5},()=>DB.prepare("INSERT OR IGNORE INTO operacoes_financeiras(usuario_id,iniciado_em) SELECT id, ? FROM usuarios WHERE id = ?").bind('2026-12-11','u').run()));
  assert.equal(locks.reduce((n,r)=>n+r.meta.changes,0),1);
  await DB.prepare("DELETE FROM operacoes_financeiras WHERE usuario_id = ?").bind('u').run();
  const env={DB,ASAAS_API_KEY:'synthetic',ASAAS_WEBHOOK_TOKEN:'synthetic',ASAAS_URL:'https://api-sandbox.asaas.com/v3',ASAAS_AMBIENTE:'sandbox-isolado',NF_AMBIENTE:'staging'};
  const call=(path,body)=>worker.fetch(new Request('https://test.invalid'+path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer session','asaas-access-token':'synthetic'},body:JSON.stringify(body)}),env);
  t.mock.method(globalThis,'fetch',async()=>Response.json({id:'pay',subscription:'sub',customer:'cus',value:15,status:'RECEIVED',dueDate:'2026-12-09'}));
  const results=await Promise.all(Array.from({length:5},()=>call('/api/conta/webhook-asaas',{event:'PAYMENT_RECEIVED',payment:{id:'pay',subscription:'sub'}})));
  assert.deepEqual(results.map(r=>r.status),[200,200,200,200,200]);
  assert.equal((await DB.prepare('SELECT count(*) AS n FROM pagamentos_asaas').first()).n,1);
  const expiration=Date.parse((await DB.prepare('SELECT plano_ate FROM usuarios').first()).plano_ate);
  assert.ok(Math.abs(expiration-Date.now()-34*86400000)<60000);
  const token='a'.repeat(64);
  await DB.prepare('INSERT INTO redefinicoes_senha VALUES(?,?,?)').bind(createHash('sha256').update(token).digest('hex'),'u','2099-01-01').run();
  const body={token,senha:'sintetica123',confirmar:'sintetica123'};
  const resets=await Promise.all([call('/api/conta/redefinir',body),call('/api/conta/redefinir',body)]);
  assert.deepEqual(resets.map(r=>r.status).sort(),[200,400]);
  assert.equal((await DB.prepare('SELECT count(*) AS n FROM sessoes').first()).n,0);
});
