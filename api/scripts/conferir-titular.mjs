// Somente GET. Cruza o cadastro anterior do Time com a conta real.
// Não exibe e-mail, ID, cliente, chave nem dados financeiros do titular.
import {scryptSync,createHash} from 'node:crypto';
function check(ok,message){if(!ok)throw Error(message)}
async function read(sandbox,path){
  const key=sandbox?process.env.STAGING_ASAAS_API_KEY:process.env.ASAAS_PRODUCTION_API_KEY;
  check(key?.startsWith(sandbox?'$aact_hmlg_':'$aact_prod_'),'Chave indisponível');
  const host=sandbox?'api-sandbox.asaas.com':'api.asaas.com';
  const res=await fetch('https://'+host+'/v3/'+path,{redirect:'error',signal:AbortSignal.timeout(15000),
    headers:{access_token:key,'User-Agent':'NowFind/1.0'}});
  check(res.ok,'Consulta recusada, HTTP '+res.status);
  return res.json();
}
async function main(){
  const fingerprint=process.env.MATCH;
  check(/^[a-f0-9]{96}$/.test(fingerprint),'Verificador inválido');
  const active=await read(true,'subscriptions?status=ACTIVE&limit=100');
  check(active.hasMore===false,'Lista de testes incompleta');
  const matches=new Set();
  for(const sub of active.data){
    if(sub.value!==15 || sub.cycle!=='MONTHLY' || !sub.externalReference?.endsWith(':equipe:mensal')) continue;
    const customer=await read(true,'customers/'+encodeURIComponent(sub.customer));
    const id=customer.externalReference;
    if(!id || !customer.email || sub.externalReference!==id+':equipe:mensal')continue;
    const email=customer.email.trim().toLowerCase();
    const proof=scryptSync(email,fingerprint.slice(0,32),32,{N:65536,maxmem:128*1024*1024}).toString('hex');
    if(proof!==fingerprint.slice(32))continue;
    const clients=await read(false,'customers?email='+encodeURIComponent(email)+'&limit=100');
    check(clients.hasMore===false,'Lista de clientes incompleta');
    for(const client of clients.data){
      const subs=await read(false,'subscriptions?customer='+encodeURIComponent(client.id)+'&limit=100');
      check(subs.hasMore===false && !subs.data.some(s=>s.status==='ACTIVE'),'Conferir renovação em produção');
    }
    const linked=await read(false,'customers?externalReference='+encodeURIComponent(id)+'&limit=100');
    check(linked.hasMore===false && linked.data.every(c=>clients.data.some(x=>x.id===c.id)),'Conferir cadastros de produção');
    matches.add(createHash('sha256').update(JSON.stringify([id,email])).digest('hex'));
  }
  check(matches.size===1,'Vínculo único não confirmado');
  console.log('Conta conferida e sem renovação ativa em produção. Identificador opaco', [...matches][0]);
}
main().catch(e=>{console.error(e.constructor===Error?e.message:'Falha de consulta');process.exitCode=1});
