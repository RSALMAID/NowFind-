import {prepararBanco,conferirBanco} from '../src/schema.js';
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
  await prepararBanco(DB);
  await prepararBanco(DB);
  await conferirBanco(DB);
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

test('Library D1: migração, sincronização grande, recuperação e conflito',async t=>{
  const mf=new Miniflare({workers:[{config:{name:"isolated",compatibilityDate:"2026-10-23",manifest:{mainModule:"index.js",modules:{"index.js":{type:"esm",contents:"export default {fetch(){return new Response('isolated')}}"}}},env:{DB:{type:"d1",id:"synthetic-p0"}}}}],telemetry:{enabled:false}});
  t.after(()=>mf.dispose());
  const DB=await mf.getD1Database('DB');
  for(const sql of [
    'CREATE TABLE usuarios(id TEXT PRIMARY KEY,nome,email)',
    "INSERT INTO usuarios VALUES('u','Teste','u@example.invalid')",
    'CREATE TABLE sessoes(token,usuario_id,expira_em)',
    "INSERT INTO sessoes VALUES('s','u','2099-01-01')",
    'CREATE TABLE dados_usuario(usuario_id TEXT PRIMARY KEY,conteudo TEXT,atualizado_em TEXT)'
  ]) await DB.prepare(sql).run();
  for(const file of ['0007_library.sql','0008_library_acervo.sql']){
    const sql=readFileSync(new URL('../migrations/'+file,import.meta.url),'utf8');
    for(const q of sql.split(';').filter(s=>s.trim())) await DB.prepare(q).run();
  }
  const livros=Array.from({length:10000},(_,i)=>({id:'livro'+i,titulo:'Literatura '+i+' 📚',obs:'Observação. '.repeat(41)}));
  await DB.prepare("INSERT INTO dados_usuario VALUES('u',?,'v1')").bind(JSON.stringify({itens:[1],library:{livros:livros.slice(0,50)}})).run();
  const call=(body)=>worker.fetch(new Request('https://test.invalid/api/conta/library/acervo',{
    method:body?'POST':'GET',headers:{Authorization:'Bearer s'},body:body&&JSON.stringify(body)
  }),{DB});
  const ler=async()=> (await call()).json();
  const original=await ler();
  assert.equal(JSON.parse(original.conteudo).library.livros.length,50);
  const conteudo=JSON.stringify({library:{livros}});
  assert.ok(conteudo.length>5300000);
  const compra={conteudo,base:original.atualizado_em};
  assert.equal((await call(compra)).status,403);
  await DB.prepare("INSERT INTO library_pedidos(id,usuario_id,pacote,valor,vagas,estado,criado_em) VALUES('p','u','ilimitado',9000,-1,'pago','2026-12-13')").run();
  const salvo=await call(compra);
  assert.equal(salvo.status,200,await salvo.text());
  const copia=await ler();
  assert.equal(copia.conteudo===conteudo,true);
  assert.deepEqual(JSON.parse((await DB.prepare('SELECT conteudo FROM dados_usuario').first()).conteudo),{itens:[1]});
  assert.equal((await call(compra)).status,409);
  await DB.prepare("CREATE TRIGGER interromper BEFORE INSERT ON library_blocos WHEN NEW.numero=2 BEGIN SELECT RAISE(ABORT,'teste'); END").run();
  const atual={conteudo,base:copia.atualizado_em};
  assert.equal((await call(atual)).status,500);
  assert.equal((await ler()).atualizado_em,copia.atualizado_em);
  await DB.prepare('DROP TRIGGER interromper').run();
  const dois=await Promise.all([call(atual),call(atual)]);
  assert.deepEqual(dois.map(r=>r.status).sort(),[200,409]);
  assert.equal((await ler()).conteudo===conteudo,true);
  assert.equal((await DB.prepare("SELECT count(DISTINCT versao) n FROM library_blocos").first()).n,1);
});

test('D1 local: painel do proprietário abre e conta Time e Pro sem o titular',async t=>{
  const mf=new Miniflare({workers:[{config:{name:"isolated",compatibilityDate:"2026-10-23",manifest:{mainModule:"index.js",modules:{"index.js":{type:"esm",contents:"export default {fetch(){return new Response('isolated')}}"}}},env:{DB:{type:"d1",id:"dashboard"}}}}],telemetry:{enabled:false}});
  t.after(()=>mf.dispose());
  const DB=await mf.getD1Database('DB');
  for(const sql of [
    "CREATE TABLE usuarios(id TEXT PRIMARY KEY,nome,email,plano,plano_ate,criado_em)",
    "INSERT INTO usuarios VALUES ('u','Teste','test@example.invalid','pro',NULL,'2026-12-10'),('v','B','b@example.invalid','pro',NULL,'2026-12-11'),('w','C','c@example.invalid','equipe',NULL,'2026-12-12')",
    'CREATE TABLE sessoes(token,usuario_id,expira_em)',
    "INSERT INTO sessoes VALUES('s','u','2099-01-01'),('outro','v','2099-01-01')",
    'CREATE TABLE uso_ia(usuario_id,dia,usos)',
    'CREATE TABLE assinaturas(usuario_id TEXT PRIMARY KEY,assinatura_asaas,plano,ciclo,cliente_asaas,status,atualizado_em)',
    'CREATE TABLE pagamentos_asaas(id TEXT PRIMARY KEY,usuario_id,evento,recebido_em,assinatura_asaas,vencimento)',
    'CREATE TABLE espacos(dono_id,tipo)',
    'CREATE TABLE library_acervos(usuario_id,quantidade)',
    ...readFileSync(new URL('../migrations/0006_consumo_ia.sql',import.meta.url),'utf8').split(';').filter(q=>q.trim())
  ])await DB.prepare(sql).run();
  const env={DB,NF_AMBIENTE:'producao',NF_OWNER_SHA256:createHash('sha256').update(JSON.stringify(['u','test@example.invalid'])).digest('hex')};
  const get=token=>worker.fetch(new Request('https://test.invalid/api/conta/gestao',{headers:{Authorization:'Bearer '+token}}),env);
  assert.equal((await get('outro')).status,404);
  const res=await get('s');
  assert.equal(res.status,200);
  const {visao}=await res.json();
  assert.equal(visao.contas.agora,2);
  assert.deepEqual(visao.planos.cortesia,{equipe:1,pro:1});
  assert.deepEqual(visao.planos.pagando,{equipe:0,pro:0});
  assert.equal(visao.dinheiro,null);
});
