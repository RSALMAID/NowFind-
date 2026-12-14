import {test} from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/staging.js';
import {sandboxCredentials,sandboxTopologyOK,STAGING_WEBHOOK,REQUIRED_EVENTS} from '../src/staging-payment.js';
const env = {NF_AMBIENTE:'staging',STAGING_ACCESS_KEY:'synthetic',STAGING_ASAAS_ENABLED:'true',STAGING_ASAAS_API_KEY:'test-only',STAGING_ASAAS_WEBHOOK_TOKEN:'w'.repeat(40)};
const hook={url:STAGING_WEBHOOK,enabled:true,interrupted:false,apiVersion:3,events:REQUIRED_EVENTS};
const page=(data,hasMore=false)=>Response.json({data,hasMore});
test('Sandbox requires distinct opt-in test credentials and fixed endpoint',()=>{
  for(const invalid of [{...env,STAGING_ASAAS_ENABLED:'false'},{...env,NF_AMBIENTE:'production'},{...env,STAGING_ASAAS_API_KEY:'',ASAAS_API_KEY:'production'},{...env,STAGING_ASAAS_WEBHOOK_TOKEN:'short'},{...env,STAGING_ACCESS_KEY:env.STAGING_ASAAS_WEBHOOK_TOKEN},{...env,STAGING_ASAAS_API_KEY:env.STAGING_ASAAS_WEBHOOK_TOKEN}])
    assert.equal(sandboxCredentials(invalid),null);
  assert.equal(sandboxCredentials({...env,ASAAS_URL:'https://api.asaas.com/v3'}).ASAAS_URL,'https://api-sandbox.asaas.com/v3');
});
test('Sandbox preflight accepts only one active exclusive staging webhook',async()=>{
  const c=sandboxCredentials(env);
  assert.equal(await sandboxTopologyOK(c,async(url,options)=>{
    assert.equal(url,'https://api-sandbox.asaas.com/v3/webhooks?limit=100');
    assert.equal(options.method,'GET');assert.equal(options.redirect,'error');
    return page([hook]);
  }),true);
  const invalid=[page([]),page([hook, {...hook,url:'https://nowfind.dev/api/conta/webhook-asaas'}]),page([hook,{...hook,enabled:false}]),page([hook],true),page([{...hook,interrupted:true}]),page([{...hook,events:[]}]),page([{...hook,apiVersion:2}]),page([{...hook,enabled:undefined}]),Response.json({data:[hook]}),new Response('',{status:403})];
  for(const r of invalid) assert.equal(await sandboxTopologyOK(c,async()=>r),false);
  assert.equal(await sandboxTopologyOK(c,async()=>{throw Error('offline')}),false);
});
test('Unknown webhook caller never reaches database or provider; unverified topology blocks valid caller',async(t)=>{
  const path='/api/conta/webhook-asaas';
  const req=(token)=>new Request('https://test.invalid'+path,{method:'POST',headers:{'asaas-access-token':token}});
  const db={prepare:()=>({all:async()=>({results:[]})})};
  let requests=0;t.mock.method(globalThis,'fetch',async()=>{requests++;return page([hook,{...hook,url:'https://nowfind.dev'}]);});
  assert.equal((await app.fetch(req('wrong'),{...env,DB:db})).status,404);
  assert.equal(requests,0);
  assert.equal((await app.fetch(req(env.STAGING_ASAAS_WEBHOOK_TOKEN),{...env,DB:db})).status,503);
  assert.equal(requests,1);
  assert.equal((await app.fetch(req(env.STAGING_ASAAS_WEBHOOK_TOKEN),{...env,DB:db,STAGING_ASAAS_ENABLED:'false'})).status,404);
  assert.equal(requests,1);
});

test('A fake bearer session cannot reach Asaas in the enabled staging mode',async(t)=>{
  const DB={prepare:()=>({all:async()=>({results:[]}),bind:()=>({first:async()=>null})})};
  t.mock.method(globalThis,'fetch',async()=>{assert.fail('external call');});
  const req=new Request('https://test.invalid/api/conta/assinar',{method:'POST',headers:{'X-Staging-Key':'synthetic',Authorization:'Bearer fake'}});
  assert.equal((await app.fetch(req,{...env,DB})).status,401);
});

import {checkoutValido} from '../src/checkout.js';
test('links de cobrança não atravessam ambientes',()=>{
  const sandbox={...env,ASAAS_AMBIENTE:'sandbox-isolado'};
  const prod={NF_AMBIENTE:'producao',ASAAS_AMBIENTE:'producao'};
  const real='https://www.asaas.com/i/test';
  const fake='https://sandbox.asaas.com/i/test';
  assert.ok(checkoutValido(prod,real));
  assert.ok(checkoutValido(sandbox,fake));
  assert.ok(!checkoutValido(prod,fake));
  assert.ok(!checkoutValido({...prod,NF_AMBIENTE:'staging'},real));
  for(const url of [real,'https://sandbox.asaas.com.example.invalid/i/test','http://sandbox.asaas.com/i/test',null,''])
    assert.ok(!checkoutValido(sandbox,url));
  assert.equal(sandboxCredentials({...env,STAGING_ASAAS_API_KEY:env.STAGING_ACCESS_KEY}),null);
});

import {sandboxDiagnostic} from '../src/staging-payment.js';
test('diagnóstico do Asaas só retorna motivos fixos e nomes de eventos esperados',async()=>{
  const check = response=>sandboxDiagnostic(sandboxCredentials(env),async()=>response);
  assert.deepEqual(await check(page([])),{code:'EMPTY'});
  assert.deepEqual(await check(page([{...hook,url:'https://nowfind-ia.raul-almeida-siqueira.workers.dev/api/conta/webhook-asaas'}])),{code:'DESTINATION'});
  assert.deepEqual(await check(page([hook,hook])),{code:'MULTIPLE'});
  assert.deepEqual(await check(page([{...hook,interrupted:true}])),{code:'QUEUE'});
  assert.deepEqual(await check(page([{...hook,apiVersion:2}])),{code:'VERSION'});
  assert.deepEqual(await check(page([{...hook,events:REQUIRED_EVENTS.slice(1)}])),{code:'EVENTS',missing:['PAYMENT_CONFIRMED']});
  assert.deepEqual(await check(Response.json({hasMore:false,totalCount:2,data:[hook]})),{code:'LIST'});
  assert.deepEqual(await check(new Response('private',{status:401})),{code:'ACCESS',status:401});
  assert.deepEqual(await check(page([hook])),{code:'OK'});
});
