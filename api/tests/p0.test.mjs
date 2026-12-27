import {readFileSync} from "node:fs";
import {GEMMA,GPT,LLAMA,WHISPER,modeloConversa,executarIA} from "../src/ia.js";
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
  sql.exec(readFileSync(new URL("../migrations/0006_consumo_ia.sql",import.meta.url),"utf8"));
  const DB = {
    prepare(query) {
      const bind = (...params) => ({
        first: async () => sql.prepare(query).get(...params) ?? null,
        all: async () => ({results:sql.prepare(query).all(...params)}),
        run: async () => (/^SELECT/i.test(query) ? {results:sql.prepare(query).all(...params)} : {meta: {changes: Number(sql.prepare(query).run(...params).changes)}}),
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
    if(path==='/v3/subscriptions/sub/payments')return Response.json({data:[{invoiceUrl:'https://sandbox.asaas.com/i/invoice'}]});
    if(path.startsWith('/v3/payments/'))return Response.json(payments.get(path.split('/').at(-1)));
    if(path==='/v3/subscriptions/sub'&&opts.method==='DELETE')return Response.json({id:'sub',deleted:true});
    throw Error('unexpected simulated request');
  });
  const created=await call('/api/conta/assinar',{plano:'equipe',ciclo:'mensal',cpf:'52998224725'});
  assert.equal(created.status,200);
  assert.equal((await created.json()).url,'https://sandbox.asaas.com/i/invoice');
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
    if(path==='/v3/subscriptions/sub/payments')return Response.json({data:[{status:'PENDING',invoiceUrl:'https://sandbox.asaas.com/i/invoice'}]});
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

test('revisão em português usa Gemma e reserva Llama sem cobrar duas cotas',async()=>{
  const {sql,env,call}=fixture();
  const modelos=[];
  env.AI={run:async(modelo,pedido)=>{
    modelos.push(modelo);
    assert.match(pedido.messages[0].content,/português do Brasil/);
    if(modelo===GEMMA) throw Error('indisponível');
    return {response:'["As tarefas estão prontas."]',usage:{prompt_tokens:2000,completion_tokens:500}};
  }};
  const r=await call('/api/conta/ia/corrigir',{blocos:['As tarefas está prontas.']});
  assert.deepEqual((await r.json()).blocos,['As tarefas estão prontas.']);
  assert.deepEqual(modelos,[GEMMA,LLAMA]);
  assert.equal(sql.prepare('SELECT usos FROM uso_ia').get().usos,1);
  const resumo=sql.prepare('SELECT SUM(chamadas) n,SUM(falhas) f,SUM(sem_medicao) s,SUM(nanos_usd) c FROM consumo_ia').get();
  assert.deepEqual({...resumo},{n:2,f:1,s:1,c:1712500});
  sql.close();
});

test('chat e etapas usam GPT, tarefa simples usa Gemma, JSON inválido aciona Llama', async()=>{
  const {sql,env,call}=fixture();
  const modelos=[];
  env.AI={run:async(modelo,pedido)=>{
    modelos.push([modelo,pedido.max_tokens]);
    return {response:['Vamos começar.','{"etapas":[{"titulo":"Conferir dados"}]}','inválido','{"passos":[{"passo":"Ler o relatório"}]}'][modelos.length-1],
      usage:{prompt_tokens:2000,completion_tokens:500}};
  }};
  for(const [rota,body] of [['chat',{mensagem:'Como estruturar uma reunião?'}],['etapas',{nome:'Relatório mensal'}],['como-fazer',{titulo:'Revisar relatório'}]]){
    const r=await call('/api/conta/ia/'+rota,body);
    assert.equal(r.status,200,await r.text());
  }
  assert.deepEqual(modelos,[[GPT,2000],[GPT,1600],[GEMMA,1400],[LLAMA,1400]]);
  assert.equal(sql.prepare('SELECT SUM(nanos_usd) c FROM consumo_ia').get().c,4212500);
  sql.close();
});

test('alerta mensal só ao cruzar o orçamento e áudio contabilizado por duração',async t=>{
  const {sql,env}=fixture();
  const log=t.mock.method(console,'warn',()=>{});
  env.AI={run:async modelo=>modelo===WHISPER?{duration:60}:{usage:{prompt_tokens:1500000,completion_tokens:0}}};
  for(const modelo of [GEMMA,GEMMA,GEMMA,GEMMA,WHISPER]) await executarIA(env,{id:'u',plano:'equipe'},modelo,{});
  assert.equal(log.mock.callCount(),1);
  assert.equal(log.mock.calls[0].arguments[0],'ia_orcamento_mensal');
  assert.equal(sql.prepare('SELECT SUM(nanos_usd) c FROM consumo_ia').get().c,600500000);
  sql.close();
});

test('intenções em português separam rotina de análise de riscos',()=>{
  for (const pedido of ['Planeje meu dia','Priorize as tarefas','Resuma as anotações','Organize a agenda'])
    assert.equal(modeloConversa(pedido),GEMMA);
  for (const pedido of ['Resuma os riscos do projeto','Explique o cronograma','Analise dependências'])
    assert.equal(modeloConversa(pedido),GPT);
});

test('cron entrega mesmo com falha da agenda de espaços e repete apenas a falha transitória',async t=>{
  const {sql,env,call}=fixture();
  sql.exec(`CREATE TABLE push_chaves(id INTEGER PRIMARY KEY,publica,privada,criado_em);
    CREATE TABLE push_prefs(usuario_id,espaco_min);
    INSERT INTO push_prefs VALUES('u',15);
    CREATE TABLE push_enviados(chave TEXT PRIMARY KEY,enviado_em);
    CREATE TABLE push_inscricoes(id,usuario_id,endpoint,p256dh,auth,ultimo_ok_em,falhas);
    CREATE TABLE eventos(id,usuario_id,titulo,inicio,fim,dia_inteiro,local,lembrete_minutos,repeticao,repeticao_config);`);
  const agora=Date.now();
  sql.prepare("INSERT INTO eventos VALUES('e','u','Agenda',?,?,0,'',5,'nenhuma',NULL)")
    .run(new Date(agora+240000).toISOString(),new Date(agora+3600000).toISOString());
  const par=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
  const publica=Buffer.from(await crypto.subtle.exportKey('raw',par.publicKey)).toString('base64url');
  for(const id of ['a','b']) sql.prepare("INSERT INTO push_inscricoes VALUES(?,'u',?,?,?,NULL,0)")
    .run(id,'https://example.invalid/'+id,publica,Buffer.alloc(16).toString('base64url'));
  const enviados=[];
  t.mock.method(globalThis,'fetch',async(url,op)=>{
    enviados.push([url.slice(-1),op.headers.Urgency]);
    return new Response('',{status:url.endsWith('/b') && enviados.length===2?503:201});
  });
  for(let i=0;i<3;i++){
    const tarefas=[];
    await worker.scheduled({scheduledTime:agora},env,{waitUntil:p=>tarefas.push(p)});
    await Promise.all(tarefas);
  }
  assert.deepEqual(enviados,[['a','high'],['b','high'],['b','high']]);
  const teste=await call('/api/conta/push/testar',{endpoint:'https://example.invalid/a'});
  assert.equal((await teste.json()).enviados,1);
  assert.deepEqual(enviados.slice(3),[['a','high']]);
  sql.close();
});

function biblioteca(t) {
  const f=fixture(), {env,sql}=f;
  sql.exec(readFileSync(new URL('../migrations/0007_library.sql',import.meta.url),'utf8'));
  sql.exec(readFileSync(new URL('../migrations/0008_library_acervo.sql',import.meta.url),'utf8'));
  sql.exec('CREATE TABLE dados_usuario(usuario_id TEXT PRIMARY KEY,conteudo TEXT,atualizado_em TEXT)');
  env.LIBRARY_PAGAMENTOS='true';
  const pagos=[];
  t.mock.method(globalThis,'fetch',async(url,op)=>{
    assert.ok(url.startsWith('https://api-sandbox.asaas.com/v3/'));
    if(url.endsWith('/customers')) return Response.json({id:'cus_test'});
    if(url.endsWith('/payments')){
      const id='pay_'+pagos.length;
      const p={...JSON.parse(op.body),id,status:'PENDING',invoiceUrl:'https://sandbox.asaas.com/i/'+id};
      pagos.push(p);
      return Response.json(p);
    }
    return Response.json(pagos.find(p=>url.endsWith('/'+p.id)));
  });
  const comprar=pacote=>f.call('/api/conta/library',{pacote,cpf:'52998224725',valor:1,vagas:-1});
  const plano=async()=> (await worker.fetch(new Request('https://test.invalid/api/conta/library',{headers:{Authorization:'Bearer session'}}),env)).json();
  const notificar=p=>f.call('/api/conta/webhook-asaas',{event:'PAYMENT_RECEIVED',payment:{id:p.id,externalReference:p.externalReference}});
  const salvar=n=>f.call('/api/conta/dados',{base:sql.prepare('SELECT atualizado_em FROM dados_usuario').get()?.atualizado_em||'',conteudo:JSON.stringify({library:{livros:Array.from({length:n},(_,id)=>({id}))}})});
  t.after(()=>sql.close());
  return {...f,pagos,comprar,notificar,plano,salvar};
}

test('Library bloqueia o livro 51, soma pacotes sem duplicar e preserva acervo no estorno',async t=>{
  const {plano,comprar,notificar,salvar,pagos,sql}=biblioteca(t);
  assert.equal((await plano()).limite,50);
  assert.equal((await salvar(50)).status,200);
  assert.equal((await salvar(51)).status,403);
  const compras=await Promise.all([comprar('dez'),comprar('dez')]);
  assert.deepEqual(compras.map(r=>r.status).sort(),[200,409]);
  assert.equal(pagos.length,1);
  assert.equal(pagos[0].value,5);
  assert.equal((await plano()).pendente.link,pagos[0].invoiceUrl);
  await notificar(pagos[0]);
  assert.equal((await plano()).limite,50);
  for(const [i,pacote,valor,limite] of [[0,'dez',5,60],[1,'trinta',10,90],[2,'ilimitado',90,null]]){
    if(i) assert.equal((await comprar(pacote)).status,200);
    const p=pagos[i];
    assert.equal(p.value,valor);
    p.status='RECEIVED';
    await Promise.all([notificar(p),notificar(p)]);
    assert.equal((await plano()).limite,limite);
  }
  assert.equal((await comprar('dez')).status,409);
  assert.equal((await salvar(110)).status,200);
  pagos[2].status='REFUNDED';
  await notificar(pagos[2]);
  assert.equal((await plano()).limite,90);
  assert.equal((await salvar(111)).status,403);
  assert.equal(JSON.parse(sql.prepare('SELECT conteudo FROM dados_usuario').get().conteudo).library.livros.length,110);
  assert.equal((await salvar(109)).status,200);
});

test('Library recusa adulteração, cliente divergente e cobranças sem habilitação',async t=>{
  const {plano,comprar,notificar,pagos,env}=biblioteca(t);
  env.LIBRARY_PAGAMENTOS='false';
  assert.equal((await comprar('ilimitado')).status,503);
  env.LIBRARY_PAGAMENTOS='true';
  assert.equal((await comprar('fake')).status,400);
  assert.equal((await comprar('ilimitado')).status,200);
  const p=pagos[0];
  p.status='CONFIRMED'; p.value=1;
  assert.equal((await notificar(p)).status,409);
  p.value=90; p.customer='outro';
  assert.equal((await notificar(p)).status,409);
  assert.equal((await plano()).limite,50);
});

test('Library em produção oferece só a opção confirmada e bloqueia os pacotes de teste',async t=>{
  const {plano,comprar,pagos,env}=biblioteca(t);
  env.NF_AMBIENTE='producao';
  env.ASAAS_AMBIENTE='producao';
  env.ASAAS_URL='https://api.asaas.com/v3';
  env.ASAAS_API_KEY='$aact_hmlg_synthetic';
  assert.equal((await plano()).ligado,false);
  env.ASAAS_API_KEY='$aact_prod_synthetic';
  const {ofertas}=await plano();
  assert.deepEqual(ofertas,{ilimitado:{valor:9000,vagas:-1}});
  assert.equal((await comprar('dez')).status,400);
  assert.equal((await comprar('trinta')).status,400);
  assert.equal(pagos.length,0);
});

test('Library preserva livros em atualização do NowFind e rejeita uma base antiga',async t=>{
  const {salvar,sql,call}=biblioteca(t);
  await salvar(50);
  const atual=sql.prepare('SELECT atualizado_em FROM dados_usuario').get();
  assert.equal((await call('/api/conta/dados',{conteudo:'{"itens":[]}',base:atual.atualizado_em})).status,200);
  assert.equal((await call('/api/conta/dados',{conteudo:'{"library":{"livros":[]}}',base:'antiga'})).status,409);
  assert.equal(JSON.parse(sql.prepare('SELECT conteudo FROM dados_usuario').get().conteudo).library.livros.length,50);
});

test('produção com destino Sandbox não cancela nem reserva a assinatura',async t=>{
  const {sql,call,env}=fixture();
  env.NF_AMBIENTE='producao';
  env.ASAAS_AMBIENTE='producao';
  let requests=0;
  t.mock.method(globalThis,'fetch',async()=>{requests++;return Response.json({deleted:true});});
  assert.equal((await call('/api/conta/cancelar-assinatura',{})).status,503);
  assert.equal(requests,0);
  assert.equal(sql.prepare('SELECT status FROM assinaturas').get().status,'aguardando');
  assert.equal(sql.prepare('SELECT count(*) AS n FROM operacoes_financeiras').get().n,0);
});

test('exclusão trata e-mail longo, % e _ como texto literal no D1',()=>{
  const {sql}=fixture();
  const source=readFileSync(new URL('../src/index.js',import.meta.url),'utf8');
  const query=source.match(/"(DELETE FROM tentativas_login WHERE instr[^"]+)"/)[1];
  const email='a_%'+'x'.repeat(55)+'@example.invalid';
  const outra=email.replace('_%','bc')+'|127.0.0.1';
  for(const key of [email+'|127.0.0.1','esqueci-email|'+email,outra]){
    sql.prepare('INSERT INTO tentativas_login(chave) VALUES(?)').run(key);
  }
  sql.prepare(query).run(email+'|','esqueci-email|'+email);
  assert.deepEqual(sql.prepare('SELECT chave FROM tentativas_login').all().map(r=>r.chave),[outra]);
  sql.close();
});

test('Proprietário: identidade vinculada, Pro sem prazo, sem compras e sem transferência por e-mail',async t=>{
  const {sql,env,call}=fixture();
  env.NF_AMBIENTE='producao';
  env.ASAAS_AMBIENTE='producao';
  env.ASAAS_URL='https://api.asaas.com/v3';
  env.ASAAS_API_KEY='$aact_prod_synthetic';
  env.NF_OWNER_SHA256=createHash('sha256').update(JSON.stringify(['u','test@example.invalid'])).digest('hex');
  sql.exec("UPDATE usuarios SET plano_ate='2000-01-01'");
  const get=async path=>(await worker.fetch(new Request('https://test.invalid/api/conta/'+path,{headers:{Authorization:'Bearer session'}}),env)).json();
  t.mock.method(globalThis,'fetch',async()=>assert.fail('Não deve acessar o Asaas'));
  assert.equal((await get('eu')).usuario.plano,'pro');
  const plan=await get('assinatura');
  assert.ok(plan.proprietario && !plan.pagamento_ligado && !plan.assinatura && plan.valido_ate===null);
  assert.equal((await get('library')).limite,null);
  for(const route of ['assinar','cancelar-assinatura','library']){
    assert.equal((await call('/api/conta/'+route,{})).status,409);
  }
  sql.exec("UPDATE usuarios SET id='novo'; UPDATE sessoes SET usuario_id='novo'");
  assert.equal((await get('eu')).usuario.plano,'gratis');
  assert.equal((await get('assinatura')).proprietario,undefined);
});

test('gestão só abre para o titular e não vaza identificação',async t=>{
  const {sql,env}=fixture();
  const get=async (token='session')=>worker.fetch(new Request('https://test.invalid/api/conta/gestao',{headers:{Authorization:'Bearer '+token}}),env);
  for(const token of ['invalido','session']){
    const bloqueado=await get(token);
    assert.equal(bloqueado.status,404);
    assert.deepEqual(await bloqueado.json(),{ok:false});
  }
  Object.assign(env,{NF_AMBIENTE:'producao',ASAAS_AMBIENTE:'producao',ASAAS_URL:'https://api.asaas.com/v3',ASAAS_API_KEY:'$aact_prod_synthetic',NF_OWNER_SHA256:createHash('sha256').update(JSON.stringify(['u','test@example.invalid'])).digest('hex')});
  sql.exec("ALTER TABLE usuarios ADD COLUMN criado_em TEXT DEFAULT '2026-12-10'; INSERT INTO usuarios VALUES('uabcdef','B','b@example.invalid','pro','2099-01-01','x','x','2026-12-11')");
  const hoje=new Date(Date.now()-10800000).toISOString().slice(0,10);
  const p={id:'pay',subscription:'sub_x',externalReference:'uabcdef:pro:mensal',status:'CONFIRMED',value:40,netValue:38,confirmedDate:hoje,estimatedCreditDate:'2099-01-01'};
  let ok=true;
  t.mock.method(globalThis,'fetch',async url=>String(url).includes('/finance/balance')?Response.json({balance:12.5}):ok?Response.json({data:[p,p],hasMore:false}):new Response('',{status:500}));
  const r=await get(), texto=await r.text(), {visao,rotina}=JSON.parse(texto);
  assert.equal(r.headers.get('Cache-Control'),'private, no-store');
  assert.ok(!/example\.invalid|uabcdef|sub_x|"pay"/.test(texto));
  const mes=visao.dinheiro.meses.at(-1);
  assert.deepEqual(mes.novas,{n:1,v:4000}); assert.equal(mes.caiu.v,0); assert.equal(visao.dinheiro.aCair.v,3800); assert.equal(visao.dinheiro.saldo,1250);
  assert.deepEqual(visao.conferencia,{pagouSemPlano:1,planoSemCobranca:0,semRegistro:1});
  assert.equal(visao.contas.agora,1); assert.equal(rotina.length,3);
  const donos=await worker.fetch(new Request('https://test.invalid/api/conta/gestao/donos',{headers:{Authorization:'Bearer session'}}),env);
  assert.equal(donos.headers.get('Cache-Control'),'private, no-store');
  assert.deepEqual((await donos.json()).contas,[{nome:'B',email:'b@example.invalid',origem:null,plano:'pro',situacao:'teste'}]);
  sql.exec("INSERT INTO sessoes VALUES('cliente','uabcdef','2099-01-01')");
  for(const token of ['cliente','invalido'])assert.equal((await worker.fetch(new Request('https://test.invalid/api/conta/gestao/donos',{headers:{Authorization:'Bearer '+token}}),env)).status,404);
  ok=false;
  const sem=(await (await get()).json()).visao;
  assert.equal(sem.dinheiro,null); assert.equal(sem.contas.agora,1);
});
test('Library: 50 livros no Grátis e no Time, 100 no Pro vigente, sem limite para quem comprou',async()=>{
  const {sql,env}=fixture(); const {capacidade}=await import('../src/library.js');
  sql.exec(readFileSync(new URL('../migrations/0007_library.sql',import.meta.url),'utf8'));
  assert.equal(await capacidade(env.DB,'u'),50);
  sql.exec("UPDATE usuarios SET plano='pro',plano_ate='2099-01-01'"); assert.equal(await capacidade(env.DB,'u'),100);
  sql.exec("UPDATE usuarios SET plano_ate='2020-01-01'"); assert.equal(await capacidade(env.DB,'u'),50);
  sql.exec("INSERT INTO library_pedidos(id,usuario_id,pacote,valor,vagas,estado,criado_em) VALUES('p','u','ilimitado',9000,-1,'pago','2026-12-13')");
  assert.equal(await capacidade(env.DB,'u'),null);
});
test('desistência em 7 dias cancela, estorna e encerra o plano',async(t)=>{
  const {sql,call}=fixture();
  const agora=new Date().toISOString();
  sql.exec(`UPDATE assinaturas SET status='ativa'; UPDATE usuarios SET plano_ate='2099-01-01'`);
  sql.prepare('INSERT INTO pagamentos_asaas VALUES(?,?,?,?,?,?)').run('pay','u','PAYMENT_RECEIVED',agora,'sub','2026-12-09');
  const chamadas=[];
  t.mock.method(globalThis,'fetch',async(url,op)=>{
    const u=String(url); chamadas.push((op?.method||'GET')+' '+u.split('/v3')[1]);
    if (u.endsWith('/subscriptions/sub')) return Response.json({id:'sub',deleted:true});
    if (u.endsWith('/payments/pay/refund')) return Response.json({id:'pay',status:'REFUNDED'});
    return Response.json({id:'pay',customer:'cus',subscription:'sub',status:'RECEIVED'});
  });
  assert.equal((await call('/api/conta/desistir',{})).status,200);
  assert.ok(chamadas.includes('POST /payments/pay/refund'));
  assert.equal(sql.prepare('SELECT status FROM assinaturas').get().status,'estornada');
  assert.ok(Date.parse(sql.prepare('SELECT plano_ate FROM usuarios').get().plano_ate) <= Date.now());
  assert.equal(sql.prepare('SELECT count(*) n FROM operacoes_financeiras').get().n,0);
});
test('desistência fora do prazo é recusada sem tocar no Asaas',async(t)=>{
  const {sql,call}=fixture();
  sql.prepare('INSERT INTO pagamentos_asaas VALUES(?,?,?,?,?,?)').run('pay','u','PAYMENT_RECEIVED','2020-01-01T00:00:00Z','sub','2020-01-01');
  const f=t.mock.method(globalThis,'fetch',async()=>Response.json({}));
  assert.equal((await call('/api/conta/desistir',{})).status,409);
  assert.equal(f.mock.callCount(),0);
});
test('estorno recusado não encerra o plano',async(t)=>{
  const {sql,call}=fixture();
  sql.exec(`UPDATE assinaturas SET status='ativa'; UPDATE usuarios SET plano_ate='2099-01-01'`);
  sql.prepare('INSERT INTO pagamentos_asaas VALUES(?,?,?,?,?,?)').run('pay','u','PAYMENT_RECEIVED',new Date().toISOString(),'sub','2026-12-09');
  t.mock.method(globalThis,'fetch',async(url)=>{
    const u=String(url);
    if (u.endsWith('/subscriptions/sub')) return Response.json({id:'sub',deleted:true});
    if (u.endsWith('/refund')) return Response.json({error:'x'},{status:400});
    return Response.json({id:'pay',customer:'cus',status:'RECEIVED'});
  });
  assert.equal((await call('/api/conta/desistir',{})).status,502);
  assert.equal(sql.prepare('SELECT plano_ate FROM usuarios').get().plano_ate,'2099-01-01');
});
test('cancelamento guarda motivo anônimo e limpa contato do comentário',async(t)=>{
  const {sql,call}=fixture();
  t.mock.method(globalThis,'fetch',async()=>Response.json({id:'sub',deleted:true}));
  assert.equal((await call('/api/conta/cancelar-assinatura',{motivo:'preco',comentario:'caro demais, me liga 21 99999-8888 ou a@b.com'})).status,200);
  const m=sql.prepare('SELECT * FROM movimentos').get();
  assert.equal(m.tipo,'cancelou'); assert.equal(m.motivo,'preco'); assert.equal(m.plano,'equipe:mensal');
  assert.ok(!/9999|a@b/.test(m.comentario)); assert.equal(Object.hasOwn(m,'usuario_id'),false);
});
test('motivo inválido vira sem resposta e a exclusão guarda só o mês de criação',async()=>{
  const {sql,env}=fixture();
  const {registrarMovimento,lerMotivo}=await import('../src/movimentos.js');
  sql.exec("CREATE TABLE movimentos(id INTEGER PRIMARY KEY AUTOINCREMENT,tipo TEXT NOT NULL,plano TEXT,motivo TEXT,comentario TEXT,criado_em TEXT NOT NULL)");
  await registrarMovimento(env.DB,'desistiu','pro:mensal',lerMotivo({motivo:'<script>'}));
  await registrarMovimento(env.DB,'excluiu_conta','gratis',{...lerMotivo({motivo:'nao_uso'}),desde:'2026-11'});
  const l=sql.prepare('SELECT * FROM movimentos ORDER BY id').all();
  assert.equal(l[0].motivo,null); assert.equal(l[1].desde,'2026-11'); assert.equal(l[1].motivo,'nao_uso');
});

test('origem do cadastro é única, aceita clientes antigos e acompanha a exclusão da conta', async()=>{
  const {sql,env,call}=fixture();
  const {donos}=await import('../src/gestao.js');
  sql.exec('ALTER TABLE usuarios ADD COLUMN criado_em TEXT; ALTER TABLE sessoes ADD COLUMN criado_em TEXT;');
  env.CADASTRO_PUBLICO='sim';
  for (const origem of ['nowfind','library','study',undefined,'desconhecido']) {
    const email=String(origem)+'@example.invalid';
    const resposta=await call('/api/conta/cadastro',{nome:'Teste',email,origem,senha:'apenasTeste123',confirmar:'apenasTeste123',aceite:true});
    assert.equal(resposta.status,200);
    const contas=await donos(env,'u');
    assert.equal(contas.find(c=>c.email===email).origem, ['nowfind','library','study'].includes(origem)?origem:null);
  }
  await call('/api/conta/login',{email:'library@example.invalid',senha:'apenasTeste123',origem:'study'});
  assert.equal((await donos(env,'u')).find(c=>c.email==='library@example.invalid').origem,'library');
  sql.exec("DELETE FROM usuarios WHERE email='library@example.invalid'");
  assert.equal(sql.prepare("SELECT COUNT(*) n FROM origens_cadastro WHERE app='library'").get().n,0);
});
