// Executado apenas pelo despacho manual do staging. Nunca registrar respostas, URLs privadas nem credenciais.
import {readFileSync,writeFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {STAGING_WEBHOOK,REQUIRED_EVENTS} from '../src/staging-payment.js';
const api='https://api-sandbox.asaas.com/v3';
const base=new URL(STAGING_WEBHOOK).origin+'/api/conta/';
const key=process.env.STAGING_ASAAS_API_KEY;
const file=process.env.SESSION_FILE;
const random=()=>randomBytes(32).toString('hex');
const wait=ms=>new Promise(done=>setTimeout(done,ms));
class SafeError extends Error {}
function requireOK(ok,step){if(!ok)throw new SafeError(step);}
async function request(url,headers,method,body,step,expected=200){
  const res=await fetch(url,{method,headers:{'Content-Type':'application/json',...headers},
    redirect:'error',signal:AbortSignal.timeout(url.endsWith('/payWithCreditCard')?65000:20000),body:body?JSON.stringify(body):undefined});
  if(res.status!==expected){
    const errors=(await res.json().catch(()=>null))?.errors;
    const desc=String(errors?.[0]?.description||'').toLowerCase();
    for (const term of ['saldo','cep','telefone','titular','endereço','autorização','boleto','pix','cartão','cpf','e-mail','permissão','forma de pagamento','estorno','prazo']){
      if(desc.includes(term)){console.log('Verificado tipo de erro',term);break;}
    }
    throw new SafeError(step+' HTTP '+res.status);
  }
  return res.json();
}
const asaas=(path,method='GET',body)=>request(api+path,{access_token:key,'User-Agent':'NowFind-Staging/1.0'},method,body,'Sandbox '+method+' '+path.split('/')[1]);
async function webhook(){
  const list=await asaas('/webhooks?limit=100');
  requireOK(list.hasMore===false && list.data?.length===1 && (list.totalCount??1)===1,'Lista de webhooks');
  const h=list.data[0];
  requireOK(h.url===STAGING_WEBHOOK && h.name==='NowFind' && /^[a-zA-Z0-9_-]+$/.test(h.id),'Destino');
  requireOK(h.enabled===true && typeof h.interrupted==='boolean' && h.apiVersion===3,'Versão ou estado');
  requireOK(h.penalizedRequestsCount===0,'Fila penalizada ou sem contagem');
  requireOK(h.events?.length===REQUIRED_EVENTS.length && REQUIRED_EVENTS.every(e=>h.events.includes(e)),'Eventos');
  return h;
}
async function checkProd(){
  for(const route of ['assinar','cancelar-assinatura','webhook-asaas']){
    const r=await request('https://nowfind-ia.raul-almeida-siqueira.workers.dev/api/conta/'+route,{},'POST',{},'Produção',503);
    requireOK(r.codigo==='PAGAMENTOS_PAUSADOS','Produção sem bloqueio');
  }
}
async function main(){
  requireOK(key?.startsWith('$aact_hmlg_') && key.trim()===key,'Chave de teste');
  await checkProd();
  const h=await webhook();
  const mode=process.argv[2];
  if(mode==='prepare'){

    const config='wrangler.staging.generated.json';
    const c=JSON.parse(readFileSync(config));
    requireOK(c.name==='nowfind-ia-staging' && c.main==='src/staging.js' && c.vars.NF_AMBIENTE==='staging' &&
      c.d1_databases.length===1 && c.d1_databases[0].database_id==='fdc43af1-873b-4973-8ec6-0bda10c07c24','D1 incorreto');
    c.vars.STAGING_ASAAS_ENABLED='true';
    writeFileSync(config,JSON.stringify(c));
    writeFileSync(file,JSON.stringify({STAGING_ACCESS_KEY:random(),STAGING_ASAAS_WEBHOOK_TOKEN:random(),STAGING_ASAAS_API_KEY:key}),{mode:0o600,flag:'wx'});
    if(!h.interrupted){
      requireOK(h.hasAuthToken,'Webhook sem autenticação');
      await asaas('/webhooks/'+h.id,'PUT',{interrupted:true});
      const paused=await webhook();
      requireOK(paused.id===h.id && paused.interrupted,'Não foi possível pausar a fila');
    }
    console.log('Produção bloqueada, fila pausada, sete eventos e D1 verificados.');
    return;
  }
  const {STAGING_ACCESS_KEY:access,STAGING_ASAAS_WEBHOOK_TOKEN:token}=JSON.parse(readFileSync(file));
  const ping=()=>fetch(STAGING_WEBHOOK,{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
    headers:{'X-Staging-Key':access,'asaas-access-token':token,'Content-Type':'application/json'},body:'{}'});
  if(mode==='connect'){
    requireOK(h.interrupted,'Fila não pausada');
    let ready=false;
    for(let i=0;i<12 && !ready;i++){
      const res=await ping();
      const reason=res.headers.get('X-Check')||'';
      if(/^[A-Z]+-[0-9]{1,3}$/.test(reason)){
        console.log('Verificado diagnóstico remoto',reason);
        requireOK(reason==='QUEUE-0','Diagnóstico do provedor');
      }
      ready=res.status===503 && reason==='QUEUE-0' && await res.text()==='Sandbox isolation unverified';
      if(!ready)await wait(4000);
    }
    requireOK(ready,'Autenticação do Worker');
    console.log('Worker reconheceu o novo token com fila pausada.');
    const path='/webhooks/'+h.id;
    await asaas(path,'PUT',{authToken:token,interrupted:true});
    const updated=await webhook();
    requireOK(updated.id===h.id && updated.interrupted && updated.hasAuthToken,'Token não confirmado');
    await asaas(path,'PUT',{authToken:token,interrupted:false});
    try{
      let accepted=false;
      for(let i=0;i<6 && !accepted;i++){
        await wait(3000);
        const active=await webhook();
        requireOK(active.id===h.id && active.hasAuthToken,'Identidade ou autenticação divergente');
        if(active.interrupted){console.log('Fila ainda pausada');continue;}
        const check=await ping();
        console.log('Verificado estado do receptor HTTP',check.status);
        const reason=check.headers.get('X-Check')||'';
        if(/^[A-Z]+-[0-9]{1,3}$/.test(reason))console.log('Verificado motivo',reason);
        accepted=check.status===200 && (await check.json()).ok===true;
      }
      requireOK(accepted,'Fila ou entrega autenticada');
      console.log('Fila reativada e teste de autenticação aceito.');
    }catch(e){await asaas(path,'PUT',{interrupted:true});throw e;}
    return;
  }
  requireOK(mode==='test' && !h.interrupted && h.hasAuthToken,'Fila indisponível');
  const {run}=await import('./sandbox-purchase.mjs');
  await run({asaas,base,access,wait,requireOK,request,random});
}
main().catch(e=>{
  console.error('Interrompido:',e.constructor===SafeError && !e.code ? e.message.split('\n')[0].replace(/[^a-zA-Z0-9À-ÿ .]/g,'').slice(0,80):'Falha de rede ou formato');
  process.exitCode=1;
});
