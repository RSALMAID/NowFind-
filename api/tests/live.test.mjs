import {test} from 'node:test';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';

function simulate(t,mode,scenario,key='$aact_prod_example'){
  const dir=mkdtempSync(join(tmpdir(),'nowfind-sim-'));
  t.after(()=>rmSync(dir,{force:true,recursive:true}));
  const file=join(dir,'temp.json');
  const source=`
    import assert from 'node:assert/strict';
    let created;
    global.fetch=async(url,options)=>{
      if(url.endsWith('/disponibilidade')) {
        assert.ok(!options.headers.access_token);
        return Response.json({ok:true,pagamentos:false,library:false});
      }
      assert.equal(new URL(url).origin,'https://api.asaas.com');
      assert.equal(options.redirect,'error');
      if(url.endsWith('/myAccount/status/'))return Response.json({general:'APPROVED'});
      if(url.endsWith('/webhooks?limit=100'))return Response.json({hasMore:false,data:created?[created]:process.env.SCENARIO==='existing'?[{name:'NowFind'}]:[]});
      assert.ok(url.endsWith('/webhooks') && options.method==='POST');
      assert.equal(process.env.SCENARIO,'create');
      const body=JSON.parse(options.body);
      assert.ok(body.authToken.length>=32 && body.events.includes('PAYMENT_REFUNDED'));
      created={...body,id:'test',hasAuthToken:true};
      return Response.json(created);
    };
    process.argv[2]=process.env.MODE;
    await import('./scripts/asaas-live.mjs');
  `;
  const child=spawnSync(process.execPath,['--input-type=module','-e',source],{cwd:new URL('../',import.meta.url),encoding:'utf8',
    env:{ASAAS_PRODUCTION_API_KEY:key,SESSION_FILE:file,MODE:mode,SCENARIO:scenario}});
  assert.ok(!child.stdout.includes(key)&&!child.stderr.includes(key));
  return {child,file};
}
test('ativação recusa chave de teste ou integração existente',t=>{
  assert.equal(simulate(t,'activate','existing').child.status,1);
  assert.equal(simulate(t,'activate','create','$aact_hmlg_example').child.status,1);
});
test('consulta sem escrita e ativação com webhook e token exclusivos',t=>{
  assert.equal(simulate(t,'check','check').child.status,0);
  const {child,file}=simulate(t,'activate','create');
  assert.equal(child.status,0);
  const secrets=JSON.parse(readFileSync(file));
  assert.equal(secrets.ASAAS_WEBHOOK_TOKEN.length,64);
  assert.ok(!child.stdout.includes(secrets.ASAAS_WEBHOOK_TOKEN));
});
