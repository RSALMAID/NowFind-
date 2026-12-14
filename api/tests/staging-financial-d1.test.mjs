import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Miniflare} from 'miniflare';
import {readFileSync} from 'node:fs';
import worker from '../src/staging.js';
import {STAGING_WEBHOOK,REQUIRED_EVENTS} from '../src/staging-payment.js';

test('D1 local + wrapper + Asaas contract mock: purchase, duplicated delivery, renewal and cancellation',async(t)=>{
  const mf=new Miniflare({workers:[{config:{name:"isolated",compatibilityDate:"2026-10-23",manifest:{mainModule:"index.js",modules:{"index.js":{type:"esm",contents:"export default {fetch(){return new Response('isolated')}}"}}},env:{DB:{type:"d1",id:"synthetic-staging-financial"}}}}],telemetry:{enabled:false}});
  t.after(()=>mf.dispose());
  const DB=await mf.getD1Database('DB');
  for(const statement of [
    "CREATE TABLE usuarios(id TEXT PRIMARY KEY,nome TEXT,email TEXT,plano TEXT,plano_ate TEXT,senha_hash TEXT,senha_salt TEXT)",
    "CREATE TABLE sessoes(token TEXT PRIMARY KEY,usuario_id TEXT,expira_em TEXT)",
    "CREATE TABLE tentativas_login(chave TEXT PRIMARY KEY,falhas INTEGER,desde TEXT)",
    "CREATE TABLE assinaturas(usuario_id TEXT PRIMARY KEY,assinatura_asaas TEXT,plano TEXT,ciclo TEXT,cliente_asaas TEXT,status TEXT,atualizado_em TEXT)",
    "CREATE TABLE pagamentos_asaas(id TEXT PRIMARY KEY,usuario_id TEXT,evento TEXT,recebido_em TEXT)",
    "INSERT INTO usuarios VALUES('u','Teste','test@example.invalid','gratis',NULL,'old','old')",
    "INSERT INTO sessoes VALUES('session','u','2099-01-01')"
  ]) await DB.prepare(statement).run();
  for(const file of ['0004_pagamentos_periodo.sql','0005_operacoes_financeiras.sql','0007_library.sql','0008_library_acervo.sql']){
    const sql=readFileSync(new URL('../migrations/'+file,import.meta.url),'utf8').replace(/^--.*$/gm,'');
    for(const statement of sql.split(';').map(s=>s.trim()).filter(Boolean)) await DB.prepare(statement).run();
  }
  const token='w'.repeat(40);
  const env={DB,NF_AMBIENTE:'staging',STAGING_ACCESS_KEY:'test-key',STAGING_ASAAS_ENABLED:'true',STAGING_ASAAS_API_KEY:'test-only',STAGING_ASAAS_WEBHOOK_TOKEN:token,ASAAS_API_KEY:'must-never-forward'};
  const pay=new Map(), calls=[];
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    const u=new URL(url), path=u.pathname;
    assert.equal(u.origin,'https://api-sandbox.asaas.com');
    assert.equal(opts.headers.access_token,'test-only');
    assert.equal(opts.redirect,'error');
    calls.push([opts.method,path]);
    if(path==='/v3/webhooks')return Response.json({hasMore:false,data:[{url:STAGING_WEBHOOK,enabled:true,interrupted:false,apiVersion:3,events:REQUIRED_EVENTS}]});
    if(path==='/v3/customers'&&opts.method==='POST'){
      assert.equal(JSON.parse(opts.body).notificationDisabled,true);
      return Response.json({id:'cus_test'});
    }
    if(path==='/v3/payments'&&opts.method==='POST'){
      const payment=JSON.parse(opts.body);
      assert.equal(payment.value,90);
      pay.set('book',{...payment,id:'book',invoiceUrl:'https://sandbox.asaas.com/i/book',status:'PENDING'});
      return Response.json(pay.get('book'));
    }
    if(path==='/v3/subscriptions'&&opts.method==='POST'){
      const data=JSON.parse(opts.body);
      assert.equal(data.customer,'cus_test');assert.equal(data.value,15);assert.equal(data.cycle,'MONTHLY');
      return Response.json({id:'sub_test'});
    }
    if(path==='/v3/subscriptions/sub_test/payments')return Response.json({data:[{status:'PENDING',invoiceUrl:'https://sandbox.asaas.com/i/invoice'}]});
    if(path.startsWith('/v3/payments/'))return Response.json(pay.get(path.split('/').at(-1)));
    if(path==='/v3/subscriptions/sub_test'&&opts.method==='DELETE')return Response.json({id:'sub_test',deleted:true});
    throw Error('Unexpected simulated network request');
  });
  const call=(path,body,webhook=false)=>worker.fetch(new Request('https://test.invalid'+path,{method:'POST',headers:{'Content-Type':'application/json',...(webhook?{'asaas-access-token':token}:{'X-Staging-Key':'test-key',Authorization:'Bearer session'})},body:JSON.stringify(body)}),env);
  const buy=()=>call('/api/conta/library',{pacote:'ilimitado',cpf:'52998224725'});
  assert.equal((await buy()).status,200);
  assert.equal((await buy()).status,409);
  const book=pay.get('book');
  const notify=event=>call('/api/conta/webhook-asaas',{event,payment:book},true);
  const state=async()=> (await DB.prepare('SELECT estado FROM library_pedidos').first()).estado;
  assert.equal(await state(),'pendente');
  book.status='RECEIVED';
  for (let i=0;i<2;i++) assert.equal((await notify('PAYMENT_RECEIVED')).status,200);
  assert.equal(await state(),'pago');
  book.status='REFUNDED';
  assert.equal((await notify('PAYMENT_REFUNDED')).status,200);
  assert.equal(await state(),'revogado');
  assert.equal(calls.filter(([m,p])=>m==='POST'&&p==='/v3/payments').length,1);
  const purchase={plano:'equipe',ciclo:'mensal',cpf:'52998224725'};
  const first=await call('/api/conta/assinar',purchase);
  assert.equal(first.status,200);assert.equal((await first.json()).url,'https://sandbox.asaas.com/i/invoice');
  assert.equal((await call('/api/conta/assinar',purchase)).status,200);
  assert.equal(calls.filter(([m,p])=>m==='POST'&&p==='/v3/subscriptions').length,1);
  assert.equal((await DB.prepare('SELECT plano FROM usuarios').first()).plano,'gratis');
  const event=(id,event='PAYMENT_RECEIVED')=>call('/api/conta/webhook-asaas',{event,payment:{id,subscription:'sub_test'}},true);
  pay.set('pay1',{id:'pay1',subscription:'sub_test',customer:'cus_test',value:15,status:'RECEIVED',dueDate:'2026-12-11'});
  pay.set('pay2',{id:'pay2',subscription:'sub_test',customer:'cus_test',value:15,status:'RECEIVED',dueDate:'2027-01-11'});
  const res=await Promise.all(Array.from({length:3},()=>event('pay1')));
  assert.ok(res.every(r=>r.status===200));
  const firstDate=(await DB.prepare('SELECT plano_ate FROM usuarios').first()).plano_ate;
  assert.ok(firstDate);
  assert.equal((await event('pay2')).status,200);
  const renewed=(await DB.prepare('SELECT plano_ate FROM usuarios').first()).plano_ate;
  assert.equal(Date.parse(renewed)-Date.parse(firstDate),34*86400000);
  assert.equal((await DB.prepare('SELECT COUNT(*) AS n FROM pagamentos_asaas').first()).n,2);
  assert.equal((await call('/api/conta/cancelar-assinatura',{})).status,200);
  assert.equal((await DB.prepare('SELECT status FROM assinaturas').first()).status,'cancelada');
  assert.equal((await DB.prepare('SELECT plano_ate FROM usuarios').first()).plano_ate,renewed);
  assert.equal((await DB.prepare('SELECT COUNT(*) AS n FROM operacoes_financeiras').first()).n,0);
});
