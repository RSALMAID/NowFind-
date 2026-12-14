import {test} from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/staging.js';
test('staging fails closed without access key, environment or permitted path',async()=>{
  const env={NF_AMBIENTE:'staging',STAGING_ACCESS_KEY:'synthetic'};
  const req=(path,key)=>new Request('https://test.invalid'+path,{headers:{'X-Staging-Key':key}});
  assert.equal((await app.fetch(req('/api/conta/eu','wrong'),env)).status,404);
  assert.equal((await app.fetch(req('/api/conta/eu','synthetic'),{})).status,404);
  assert.equal((await app.fetch(req('/api/conta/ia/chat','synthetic'),env)).status,404);
  assert.equal((await app.fetch(req('/api/conta/eu','synthetic'),env)).status,503);
  const DB={prepare:()=>({all:async()=>({results:[]})})};
  assert.equal((await app.fetch(req('/api/conta/eu','synthetic'),{...env,DB})).status,401);
});

test('Library sem migrações fica indisponível antes de consultar o provedor',async()=>{
  const DB={prepare(sql){
    if(sql.includes('library_pedidos')) throw Error('missing');
    return {all:async()=>({results:[]})};
  }};
  const req=new Request('https://test.invalid/api/conta/library',{headers:{'X-Staging-Key':'key'}});
  const response=await app.fetch(req,{NF_AMBIENTE:'staging',STAGING_ACCESS_KEY:'key',DB});
  assert.equal(response.status,503);
  assert.equal(await response.text(),'Library schema unavailable');
});
