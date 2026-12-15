import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stagingConfig} from '../scripts/staging-config.mjs';
const production='321f5678-bd96-42b2-ab81-fe7c030718b9';
test('staging rejeita banco de produção, ID sintético e entrada inválida',()=>{
  for(const id of [production,production.toUpperCase(),'00000000-0000-4000-8000-000000000001','',undefined]) assert.throws(()=>stagingConfig(id,production));
});
test('staging não herda cron, IA, pagamento ou segredos de produção',()=>{
  const c=stagingConfig('12345678-1234-4234-8234-123456789abc',production);
  assert.equal(c.name,'nowfind-ia-staging');
  assert.equal(c.d1_databases[0].database_name,'nowfind-db-staging');
  assert.equal(c.main,'src/staging.js');
  assert.deepEqual(c.vars,{NF_AMBIENTE:'staging',STAGING_ASAAS_ENABLED:'false'});
  assert.equal(c.preview_urls,false);
  for(const key of ['ai','triggers','routes','secrets']) assert.equal(c[key],undefined);
});

test('workerd aceita a política de redirecionamentos do Asaas sem requisitar a rede',async t=>{
  const {Miniflare}=await import('miniflare');
  const c=stagingConfig('12345678-1234-4234-8234-123456789abc',production);
  const contents=`export default {fetch(){
    return new Response(new Request('https://api-sandbox.asaas.com/v3/webhooks',{cache:'no-store',redirect:'error'}).redirect);
  }}`;
  const mf=new Miniflare({workers:[{config:{name:'compat',compatibilityDate:c.compatibility_date,
    compatibilityFlags:c.compatibility_flags,manifest:{mainModule:'index.js',modules:{'index.js':{type:'esm',contents}}},env:{}}}],telemetry:{enabled:false}});
  t.after(()=>mf.dispose());
  assert.equal(await (await mf.dispatchFetch('http://localhost/')).text(),'error');
});
