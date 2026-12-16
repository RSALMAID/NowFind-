// Chamado pelo workflow manual de produção. Não cria clientes nem cobranças.
import {randomBytes} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {REQUIRED_EVENTS,STAGING_WEBHOOK} from '../src/staging-payment.js';
const api='https://api.asaas.com/v3';
const base='https://nowfind-ia.raul-almeida-siqueira.workers.dev/api/conta/';
const url=base+'webhook-asaas';
const key=process.env.ASAAS_PRODUCTION_API_KEY;
const file=process.env.SESSION_FILE;
function check(ok,message){if(!ok)throw new Error(message)}
async function call(target,headers={},data){
  const res=await fetch(target,{method:data?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(15000),
    headers:{'Content-Type':'application/json','User-Agent':'NowFind/1.0',...headers},
    body:data?JSON.stringify(data):undefined});
  check(res.ok,'HTTP '+res.status+' em '+new URL(target).pathname);
  return res.json();
}
const provider=(path,data)=>call(api+path,{access_token:key},data);
const list=async()=>{
  const hooks=await provider('/webhooks?limit=100');
  check(hooks.hasMore===false && Array.isArray(hooks.data),'Lista incompleta');
  check(!hooks.data.some(h=>h.url===STAGING_WEBHOOK),'Webhook de testes na conta real');
  return hooks.data.filter(h=>h.url===url || h.name==='NowFind');
};
const valid=h=>h?.url===url && h.name==='NowFind' && h.apiVersion===3 && h.enabled===true &&
  h.interrupted===false && h.hasAuthToken===true && REQUIRED_EVENTS.every(e=>h.events.includes(e));
async function main(){
  const mode=process.argv[2];
  if(mode==='verify'){
    const token=JSON.parse(readFileSync(file)).ASAAS_WEBHOOK_TOKEN;
    for(let i=0;i<12;i++){
      await new Promise(resolve=>setTimeout(resolve,4000));
      const state=await call(base+'disponibilidade');
      if(!state.pagamentos || !state.library)continue;
      check((await call(url,{'asaas-access-token':token},{})).ok,'Autenticação do webhook');
      console.log('Assinaturas, Library e autenticação disponíveis. Nenhuma cobrança enviada.');
      return;
    }
    throw Error('Ativação não confirmada');
  }
  check(mode==='check'||mode==='activate','Modo inválido');
  check(key?.startsWith('$aact_prod_') && key===key.trim(),'Configure ASAAS_PRODUCTION_API_KEY de produção no GitHub');
  const state=await call(base+'disponibilidade');
  check(state.ok && state.pagamentos===false && state.library===false,'Verifique o banco e o estado das vendas');
  check((await provider('/myAccount/status/')).general==='APPROVED','Aprovação cadastral pendente');
  const found=await list();
  check(!found.length,'Webhook existente preservado. Confira antes de ativar.');
  console.log('Conta aprovada, banco pronto e destino disponível.');
  if(mode==='check')return;
  const token=randomBytes(32).toString('hex');
  writeFileSync(file,JSON.stringify({ASAAS_API_KEY:key,ASAAS_WEBHOOK_TOKEN:token}),{mode:0o600,flag:'wx'});
  const created=await provider('/webhooks',{name:'NowFind',url,email:'contato@nowfind.dev',authToken:token,
    events:REQUIRED_EVENTS,apiVersion:3,sendType:'SEQUENTIALLY',enabled:true,interrupted:false});
  const active=await list();
  check(active.length===1 && active[0].id===created.id && valid(active[0]),'Confira o webhook criado antes de prosseguir');
}
main().catch(e=>{console.error(e.constructor===Error ? e.message : 'Falha de rede ou de formato');process.exitCode=1;});
