import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import worker, {nfConciliarAssinaturas} from '../src/index.js';

function fixture() {
  const sql = new DatabaseSync(':memory:');
  sql.exec(`CREATE TABLE usuarios(id TEXT PRIMARY KEY,nome TEXT,email TEXT,plano TEXT,plano_ate TEXT,senha_hash TEXT,senha_salt TEXT);
    CREATE TABLE sessoes(token TEXT PRIMARY KEY,usuario_id TEXT,expira_em TEXT);
    CREATE TABLE uso_ia(usuario_id TEXT,dia TEXT,usos INTEGER,PRIMARY KEY(usuario_id,dia));
    CREATE TABLE tentativas_login(chave TEXT PRIMARY KEY,falhas INTEGER,desde TEXT);
    CREATE TABLE redefinicoes_senha(token_hash TEXT PRIMARY KEY,usuario_id TEXT,expira_em TEXT);
    CREATE TABLE assinaturas(usuario_id TEXT PRIMARY KEY,assinatura_asaas TEXT,plano TEXT,ciclo TEXT,cliente_asaas TEXT,status TEXT,atualizado_em TEXT);
    CREATE TABLE operacoes_financeiras(usuario_id TEXT PRIMARY KEY,iniciado_em TEXT);
    CREATE TABLE pagamentos_asaas(id TEXT PRIMARY KEY,usuario_id TEXT,evento TEXT,recebido_em TEXT,assinatura_asaas TEXT,vencimento TEXT);
    INSERT INTO usuarios VALUES('u','Teste','test@example.invalid','equipe',NULL,'old','old');
    INSERT INTO sessoes VALUES('session','u','2099-01-01');
    INSERT INTO assinaturas VALUES('u','sub','equipe','mensal','cus','aguardando',NULL);`);
  const DB = {
    prepare(query) {
      const bind = (...params) => ({
        first: async () => sql.prepare(query).get(...params) ?? null,
        all: async () => ({results:sql.prepare(query).all(...params)}),
        run: async () => ({meta: {changes: Number(sql.prepare(query).run(...params).changes)}}),
      });
      return {...bind(),bind};
    },
    async batch(statements) {
      sql.exec('BEGIN');
      try {
        const result = [];
        for (const st of statements) result.push(await st.run());
        sql.exec('COMMIT'); return result;
      } catch (err) { sql.exec('ROLLBACK'); throw err; }
    }
  };
  const env = {DB,ASAAS_API_KEY:'synthetic',ASAAS_WEBHOOK_TOKEN:'synthetic',ASAAS_URL:'https://api-sandbox.asaas.com/v3',ASAAS_AMBIENTE:'sandbox-isolado',NF_AMBIENTE:'staging'};
  const call = (path, body, extra={}) => worker.fetch(new Request('https://test.invalid'+path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer session','asaas-access-token':'synthetic',...extra},body:JSON.stringify(body)}),env);
  return {sql,env,call};
}
test('cota indisponível e plano inválido não chegam à IA',async()=>{
  const {sql,call}=fixture();
  sql.exec('DROP TABLE uso_ia');
  assert.equal((await call('/api/organizar',{})).status,429);
  sql.exec("UPDATE usuarios SET plano='invalido'");
  assert.equal((await call('/api/organizar',{})).status,429);
});
test('webhook bloqueado sem ambiente explícito',async()=>{
  const {env,call}=fixture(); delete env.NF_AMBIENTE;
  assert.equal((await call('/api/conta/webhook-asaas',{})).status,503);
});
test('valor inválido não libera plano; confirmação repetida não estende validade',async(t)=>{
  const {sql,call}=fixture();
  let value=1;
  t.mock.method(globalThis,'fetch',async()=>Response.json({id:'pay',subscription:'sub',customer:'cus',value,status:'RECEIVED',dueDate:'2026-12-09'}));
  const event={event:'PAYMENT_RECEIVED',payment:{id:'pay',subscription:'sub'}};
  assert.equal((await call('/api/conta/webhook-asaas',event)).status,409);
  value=15;
  assert.equal((await call('/api/conta/webhook-asaas',event)).status,200);
  const date=sql.prepare('SELECT plano_ate FROM usuarios').get().plano_ate;
  assert.ok(date);
  assert.equal((await call('/api/conta/webhook-asaas',event)).status,200);
  assert.equal(sql.prepare('SELECT plano_ate FROM usuarios').get().plano_ate,date);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM pagamentos_asaas').get().n,1);
});
test('token de redefinição só pode ser usado uma vez',async()=>{
  const {sql,call}=fixture(),token='a'.repeat(64);
  sql.prepare('INSERT INTO redefinicoes_senha VALUES(?,?,?)').run(createHash('sha256').update(token).digest('hex'),'u','2099-01-01');
  const body={token,senha:'sintetica123',confirmar:'sintetica123'};
  assert.equal((await call('/api/conta/redefinir',body)).status,200);
  assert.equal((await call('/api/conta/redefinir',body)).status,400);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM sessoes').get().n,0);
});
test('evento de atraso superado não altera assinatura',async(t)=>{
  const {sql,call}=fixture();
  sql.exec("UPDATE assinaturas SET status='ativa'");
  t.mock.method(globalThis,'fetch',async()=>Response.json({id:'pay',subscription:'sub',customer:'cus',status:'RECEIVED',dueDate:'2026-12-09'}));
  assert.equal((await call('/api/conta/webhook-asaas',{event:'PAYMENT_OVERDUE',payment:{id:'pay',subscription:'sub'}})).status,200);
  assert.equal(sql.prepare('SELECT status FROM assinaturas').get().status,'ativa');
});
test('cancelamento recusado não marca assinatura cancelada',async(t)=>{
  const {sql,call}=fixture();
  t.mock.method(globalThis,'fetch',async()=>Response.json({error:'test'},{status:403}));
  assert.equal((await call('/api/conta/cancelar-assinatura',{})).status,502);
  assert.equal(sql.prepare('SELECT status FROM assinaturas').get().status,'aguardando');
});
test('cancelamento confirmado atualiza assinatura',async(t)=>{
  const {sql,call}=fixture();
  t.mock.method(globalThis,'fetch',async()=>Response.json({id:'sub',deleted:true}));
  assert.equal((await call('/api/conta/cancelar-assinatura',{})).status,200);
  assert.equal(sql.prepare('SELECT status FROM assinaturas').get().status,'cancelada');
});
test('exclusão preserva conta se cancelamento falhar',async(t)=>{
  const {sql,call}=fixture();
  const {pbkdf2Sync}=await import('node:crypto');
  const hash=pbkdf2Sync('sintetica123','old',100000,32,'sha256').toString('hex');
  sql.prepare('UPDATE usuarios SET senha_hash=?').run(hash);
  t.mock.method(globalThis,'fetch',async()=>Response.json({error:'test'},{status:503}));
  assert.equal((await call('/api/conta/excluir-conta',{senha:'sintetica123'})).status,502);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM usuarios').get().n,1);
});

test('conciliação é opt-in, apenas leitura e reporta divergência',async(t)=>{
  const {sql,env}=fixture();
  let chamadas=0;
  t.mock.method(globalThis,'fetch',async()=>{chamadas++;return Response.json({id:'sub',customer:'cus',value:99,cycle:'MONTHLY',status:'ACTIVE'});});
  assert.equal(await nfConciliarAssinaturas(env),null);
  assert.equal(chamadas,0);
  env.ASAAS_CONCILIACAO='diagnostico';
  assert.deepEqual(await nfConciliarAssinaturas(env),{total:1,verificados:1,divergencias:1,indisponiveis:0,coberturaCompleta:true});
  assert.equal(sql.prepare('SELECT status FROM assinaturas').get().status,'aguardando');
  assert.equal(sql.prepare('SELECT plano_ate FROM usuarios').get().plano_ate,null);
});

test('ciclo financeiro simulado: assinatura, confirmação, renovação e cancelamento',async(t)=>{
  const {sql,call}=fixture();
  sql.exec("DELETE FROM assinaturas; UPDATE usuarios SET plano='gratis'");
  const seen=[];
  const payments=new Map();
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    const path=new URL(url).pathname;
    assert.equal(new URL(url).hostname,'api-sandbox.asaas.com');
    seen.push([opts.method,path]);
    if(path==='/v3/customers'&&opts.method==='POST')return Response.json({id:'cus'});
    if(path==='/v3/subscriptions'&&opts.method==='POST'){
      const body=JSON.parse(opts.body);
      assert.equal(body.value,15);
      assert.equal(body.cycle,'MONTHLY');
      assert.equal(body.customer,'cus');
      return Response.json({id:'sub'});
    }
    if(path==='/v3/subscriptions/sub/payments')return Response.json({data:[{invoiceUrl:'https://example.invalid/invoice'}]});
    if(path.startsWith('/v3/payments/'))return Response.json(payments.get(path.split('/').at(-1)));
    if(path==='/v3/subscriptions/sub'&&opts.method==='DELETE')return Response.json({id:'sub',deleted:true});
    throw Error('unexpected simulated request');
  });
  const created=await call('/api/conta/assinar',{plano:'equipe',ciclo:'mensal',cpf:'52998224725'});
  assert.equal(created.status,200);
  assert.equal((await created.json()).url,'https://example.invalid/invoice');
  assert.equal(sql.prepare('SELECT status FROM assinaturas').get().status,'aguardando');
  assert.equal(sql.prepare('SELECT plano FROM usuarios').get().plano,'gratis');
  const event=async(id,type='PAYMENT_RECEIVED')=>call('/api/conta/webhook-asaas',{event:type,payment:{id,subscription:'sub'}});
  for(const id of ['pay1','pay2'])payments.set(id,{id,subscription:'sub',customer:'cus',value:15,status:'RECEIVED',dueDate:'2026-12-09'});
  assert.equal((await event('pay1','PAYMENT_CONFIRMED')).status,200);
  const first=sql.prepare('SELECT plano_ate FROM usuarios').get().plano_ate;
  assert.equal((await event('pay1')).status,200);
  assert.equal(sql.prepare('SELECT plano_ate FROM usuarios').get().plano_ate,first);
  assert.equal((await event('pay2')).status,200);
  const renewed=sql.prepare('SELECT plano_ate FROM usuarios').get().plano_ate;
  assert.equal(Date.parse(renewed)-Date.parse(first),34*86400000);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM pagamentos_asaas').get().n,2);
  assert.equal((await call('/api/conta/cancelar-assinatura',{})).status,200);
  assert.equal(sql.prepare('SELECT status FROM assinaturas').get().status,'cancelada');
  assert.equal(sql.prepare('SELECT plano_ate FROM usuarios').get().plano_ate,renewed);
  assert.ok(seen.length>=6);
});

test('webhook de estorno validado revoga a validade e rejeita cliente divergente',async(t)=>{
  const {sql,call}=fixture();
  sql.exec("UPDATE usuarios SET plano_ate='2099-01-01'; UPDATE assinaturas SET status='ativa'");
  let customer='other';
  t.mock.method(globalThis,'fetch',async()=>Response.json({id:'pay',subscription:'sub',customer,status:'REFUNDED',dueDate:'2026-12-09'}));
  const event={event:'PAYMENT_REFUNDED',payment:{id:'pay',subscription:'sub'}};
  assert.equal((await call('/api/conta/webhook-asaas',event)).status,409);
  assert.equal(sql.prepare('SELECT plano_ate FROM usuarios').get().plano_ate,'2099-01-01');
  customer='cus';
  assert.equal((await call('/api/conta/webhook-asaas',event)).status,200);
  assert.equal(sql.prepare('SELECT status FROM assinaturas').get().status,'estornada');
  assert.ok(Date.parse(sql.prepare('SELECT plano_ate FROM usuarios').get().plano_ate)<=Date.now());
});

test('estorno ou atraso de período anterior preserva renovação mais recente',async(t)=>{
  const {sql,call}=fixture();
  sql.exec("UPDATE usuarios SET plano_ate='2099-01-01'; UPDATE assinaturas SET status='ativa'; INSERT INTO pagamentos_asaas VALUES('new','u','PAYMENT_RECEIVED','2026-12-10','sub','2027-01-09')");
  let status='REFUNDED';
  t.mock.method(globalThis,'fetch',async()=>Response.json({id:'old',subscription:'sub',customer:'cus',status,dueDate:'2026-12-09'}));
  for(const event of ['PAYMENT_REFUNDED','PAYMENT_OVERDUE']){
    status=event==='PAYMENT_REFUNDED'?'REFUNDED':'OVERDUE';
    assert.equal((await call('/api/conta/webhook-asaas',{event,payment:{id:'old',subscription:'sub'}})).status,200);
    assert.equal(sql.prepare('SELECT plano_ate FROM usuarios').get().plano_ate,'2099-01-01');
    assert.equal(sql.prepare('SELECT status FROM assinaturas').get().status,'ativa');
  }
});

test('criação concorrente e repetição reutilizam cobrança sem segundo POST',async(t)=>{
  const {sql,call}=fixture();
  sql.exec('DELETE FROM assinaturas');
  let posts=0, release, started;
  const wait=new Promise(r=>release=r), ready=new Promise(r=>started=r);
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    const path=new URL(url).pathname;
    if(path==='/v3/customers'){started();await wait;return Response.json({id:'cus'});}
    if(path==='/v3/subscriptions'){posts++;return Response.json({id:'sub'});}
    if(path==='/v3/subscriptions/sub/payments')return Response.json({data:[{status:'PENDING',invoiceUrl:'https://example.invalid/invoice'}]});
    throw Error('unexpected');
  });
  const body={plano:'equipe',ciclo:'mensal',cpf:'52998224725'};
  const first=call('/api/conta/assinar',body);await ready;
  assert.equal((await call('/api/conta/assinar',body)).status,409);
  assert.equal((await call('/api/conta/cancelar-assinatura',{})).status,409);
  release();assert.equal((await first).status,200);
  assert.equal((await call('/api/conta/assinar',body)).status,200);
  assert.equal(posts,1);
});

test('falha ambígua mantém bloqueio persistente e impede nova cobrança',async(t)=>{
  const {sql,call}=fixture();
  sql.exec('DELETE FROM assinaturas');
  let posts=0;
  t.mock.method(globalThis,'fetch',async()=>{posts++;throw Error('network');});
  const body={plano:'equipe',ciclo:'mensal',cpf:'52998224725'};
  assert.equal((await call('/api/conta/assinar',body)).status,502);
  assert.equal((await call('/api/conta/assinar',body)).status,409);
  assert.equal(posts,1);
  assert.equal(sql.prepare('SELECT count(*) n FROM operacoes_financeiras').get().n,1);
});

test('cotas de IA por plano, validade, virada do dia e concorrência no limite', async () => {
  for (const [plano, limite, ate] of [['gratis',0,null],['equipe',30,null],['pro',100,null],['pro',0,'2020-01-01']]) {
    const {sql,call,env}=fixture();
    let chamadas=0;
    env.AI={run:async()=>{chamadas++; return {response:'{}'};}};
    sql.prepare('UPDATE usuarios SET plano=?, plano_ate=?').run(plano,ate);
    const dia=new Date(Date.now()-10800000).toISOString().slice(0,10);
    sql.prepare("INSERT INTO uso_ia VALUES('u','2000-01-01',100)").run();
    if (limite) sql.prepare("INSERT INTO uso_ia VALUES('u',?,?)").run(dia,limite-1);
    const respostas=await Promise.all([1,2,3].map(()=>call('/api/organizar',{texto:'Revisar entrega amanhã'})));
    assert.equal(respostas.filter(r=>r.status===429).length,limite?2:3);
    assert.equal(sql.prepare('SELECT usos FROM uso_ia WHERE dia=?').get(dia)?.usos||0,limite);
    assert.equal(chamadas>0,limite>0);
    sql.close();
  }
});

test('recuperação gera link por e-mail para a conta de teste e push exige dispositivo',async t=>{
  const {sql,env,call}=fixture();
  sql.exec('ALTER TABLE redefinicoes_senha ADD COLUMN criado_em TEXT; CREATE TABLE push_inscricoes(usuario_id TEXT); CREATE TABLE push_testes(id TEXT, usuario_id TEXT, enviar_em TEXT)');
  env.RESEND_API_KEY='simulado';
  const entregas=[];
  t.mock.method(globalThis,'fetch',async (url,init)=>{
    assert.equal(url,'https://api.resend.com/emails');
    entregas.push(JSON.parse(init.body));
    return Response.json({id:'demo'});
  });
  const resposta=await call('/api/conta/esqueci',{email:'test@example.invalid'});
  assert.equal(resposta.status,200);
  assert.equal(entregas.length,1);
  assert.deepEqual(entregas[0].to,['test@example.invalid']);
  const token=entregas[0].text.match(/redefinir=([a-f0-9]{64})/)[1];
  assert.equal(sql.prepare('SELECT token_hash FROM redefinicoes_senha').get().token_hash,createHash('sha256').update(token).digest('hex'));
  assert.equal((await call('/api/conta/push/testar',{})).status,400);
  sql.exec("INSERT INTO push_inscricoes VALUES('u')");
  assert.equal((await (await call('/api/conta/push/testar',{em_minutos:1})).json()).agendado,true);
  assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM push_testes').get().n,1);
  sql.close();
});

test('ensaio isolado de backup e restauração do esquema financeiro sintético',async t=>{
  const {backup}=await import('node:sqlite');
  const {mkdtemp,rm}=await import('node:fs/promises');
  const {join}=await import('node:path');
  const {tmpdir}=await import('node:os');
  const dir=await mkdtemp(join(tmpdir(),'nowfind-dados-ficticios-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const {sql}=fixture();
  sql.exec("INSERT INTO pagamentos_asaas VALUES('p1','u','PAYMENT_RECEIVED','2026-12-10','sub','2026-12-10'); INSERT INTO uso_ia VALUES('u','2026-12-10',3)");
  const tabelas=sql.prepare("SELECT name FROM sqlite_schema WHERE type='table' ORDER BY name").all();
  const conteudo=db=>tabelas.map(({name})=>db.prepare('SELECT * FROM "'+name+'" ORDER BY rowid').all());
  const esperado=conteudo(sql);
  await backup(sql,join(dir,'snapshot.sqlite'));
  sql.exec("UPDATE usuarios SET plano='gratis'");
  sql.close();
  const snapshot=new DatabaseSync(join(dir,'snapshot.sqlite'),{readOnly:true});
  await backup(snapshot,join(dir,'restaurado.sqlite'));
  snapshot.close();
  const copia=new DatabaseSync(join(dir,'restaurado.sqlite'),{readOnly:true});
  try {
    assert.deepEqual(conteudo(copia),esperado);
    assert.equal(copia.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
    assert.deepEqual(copia.prepare('PRAGMA foreign_key_check').all(),[]);
  } finally { copia.close(); }
});
