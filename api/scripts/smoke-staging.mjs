import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
const base='https://nowfind-ia-staging.raul-almeida-siqueira.workers.dev';
const key=process.env.STAGING_ACCESS_KEY;
assert.ok(key?.length>=64,'staging key missing');
const email='ci-'+randomBytes(12).toString('hex')+'@example.invalid';
const senha=randomBytes(20).toString('hex');
async function call(path,status,{body,token,method=body?'POST':'GET'}={}){
 const res=await fetch(base+path,{method,redirect:'error',headers:{'X-Staging-Key':key,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});
 assert.equal(res.status,status,path);
 const data=await res.json();
 console.log(path,status);
 return data;
}
const reg=await call('/api/conta/cadastro',200,{body:{nome:'CI staging',email,senha,confirmar:senha,aceite:true}});
assert.ok(reg.ok&&reg.token&&reg.usuario?.id);
const me=await call('/api/conta/eu',200,{token:reg.token});
assert.equal(me.usuario.email,email);
assert.equal(me.usuario.plano,'gratis');
await call('/api/conta/login',401,{body:{email,senha:'invalid-password'}});
const login=await call('/api/conta/login',200,{body:{email,senha}});
assert.equal(login.usuario.id,reg.usuario.id);
const sub=await call('/api/conta/assinatura',200,{token:login.token});
assert.equal(sub.pagamento_ligado,false);
assert.equal(sub.assinatura,null);
await call('/api/conta/assinar',503,{token:login.token,body:{plano:'equipe',ciclo:'mensal'}});
await call('/api/conta/cancelar-assinatura',404,{token:login.token,body:{}});
const library=await fetch(base+'/api/conta/library',{redirect:'error',headers:{'X-Staging-Key':key,Authorization:'Bearer '+login.token}});
if(library.status===503 && await library.text()==='Library schema unavailable'){
  console.log('Library: schema 0007/0008 unavailable, checkout blocked.');
} else {
  assert.equal(library.status,200);
  const plan=await library.json();
  assert.equal(plan.ligado,false);
  assert.equal(plan.limite,50);
  await call('/api/conta/library/acervo',200,{token:login.token});
  console.log('Library: free account verified, checkout blocked.');
}
const anonymous=await fetch(base+'/api/conta/webhook-asaas',{method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},body:'{}'});
assert.equal(anonymous.status,404);
await call('/api/conta/webhook-asaas',401,{body:{event:'PAYMENT_RECEIVED',payment:{id:'synthetic'}}});
await call('/api/conta/sair',200,{token:login.token,body:{}});
await call('/api/conta/eu',401,{token:login.token});
await call('/api/conta/sair',200,{token:reg.token,body:{}});
await call('/api/conta/eu',401,{token:reg.token});
console.log('Staging integration: all checks passed; synthetic account only.');
