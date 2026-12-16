'use strict';
const el=id=>document.getElementById(id);
const set=(id,s)=>el(id).textContent=s;
const real=n=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const usd=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'USD',minimumFractionDigits:4,maximumFractionDigits:6});
const mesAtual=new Date(Date.now()-10800000).toISOString().slice(0,7);
el('mes').value=el('mes').max=mesAtual;
function row(id,k,v){
  const div=document.createElement('div'), b=document.createElement('b');
  div.className='line';
  b.textContent=v;
  div.append(k,b);
  el(id).append(div);
}
function render({contas:c,acervos:a,estudos:e,caixa:f,ia,uso,mes}){
  for(const id of ['apps','vendas','modelos','saldo'])el(id).replaceChildren();
  set('total',c.total);
  set('novas',c.novas+' cadastros do mês na base');
  row('apps','NowFind · Time',c.time);
  row('apps','NowFind · Pro',c.pro);
  row('apps','Library · Acervos sincronizados',a?a.total+' / '+a.livros+' livros':'Indisponível');
  row('apps','Study · Contas com área pessoal',e?.pessoas??'Indisponível');
  set('net',f?real(f.liquido):'—');
  set('gross',f?real(f.nowfind+f.library):'—');
  set('creditos',f?f.quantidade+' cobranças creditadas':'Asaas indisponível');
  if(f){
    row('vendas','NowFind + Study',real(f.nowfind));
    row('vendas','Library',real(f.library));
    row('vendas','Diferença entre bruto e líquido',real(f.nowfind+f.library-f.liquido));
  }else set('vendas','Consulta incompleta. Confira o extrato no Asaas.');
  const sum=k=>ia.reduce((s,r)=>s+r[k],0);
  const custo=sum('nanos')/1e9;
  set('custo',ia.length?usd(custo):'—');
  set('calls',ia.length?sum('chamadas')+' chamadas registradas':'Sem registros no mês');
  for(const m of ia)row('modelos',m.modelo.split('/').pop(),m.chamadas+' ×  ·  '+usd(m.nanos/1e9));
  set('uso',uso.pessoas+' contas usaram a cota de IA em '+uso.pedidos+' pedidos. Tokens de entrada e saída somam '+(sum('entrada')+sum('saida')).toLocaleString('pt-BR')+'.');
  set('falhas',sum('falhas')+' falhas e '+sum('lacunas')+' chamadas sem medição de custo, incluindo falhas.');
  const meta=el('meta'),despesas=el('despesas');
  meta.value=localStorage.getItem('nf_meta_usd')||'';
  despesas.value=localStorage.getItem('nf_despesas_'+mes)||'';
  function calc(){
    const pct=meta.valueAsNumber>0?custo/meta.valueAsNumber*100:0;
    el('bar').value=Math.min(100,pct);
    el('bar').classList.toggle('warn',pct>=80);
    set('alerta',!ia.length?'Sem medição no período.':meta.valueAsNumber>0?(pct>=100?'Meta atingida. ':pct>=80?'Atenção. ':'')+pct.toFixed(1)+'% da meta mensal.':'Defina uma meta para ver o aviso a partir de 80%.');
    el('saldo').replaceChildren();
    if(f&&despesas.value!==''&&despesas.validity.valid)row('saldo','Líquido menos despesas',real(f.liquido-Math.round(despesas.valueAsNumber*100)));
  }
  meta.oninput=()=>{localStorage.setItem('nf_meta_usd',meta.value);calc()};
  despesas.oninput=()=>{localStorage.setItem('nf_despesas_'+mes,despesas.value);calc()};
  calc();
}
function clear(){
  el('dados').hidden=true;
  el('login').hidden=true;
}
async function load(){
  clear();
  const token=localStorage.getItem('nowfind_token');
  if(!token){set('status','Entre no NowFind com a conta de proprietário e volte a Gestão.');el('login').hidden=false;return}
  if(!/^20\d\d-(0[1-9]|1[0-2])$/.test(el('mes').value)||el('mes').value>mesAtual){set('status','Selecione um mês até o atual.');return}
  el('mes').disabled=el('reload').disabled=true;
  set('status','Atualizando indicadores…');
  try{
    const res=await fetch('https://nowfind-ia.raul-almeida-siqueira.workers.dev/api/conta/gestao?mes='+el('mes').value,{headers:{Authorization:'Bearer '+token},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(30000)});
    if(res.status===401||res.status===403){
      set('status',res.status===401?'Sessão expirada. Entre novamente.':'Gestão disponível apenas para o proprietário.');
      el('login').hidden=false;return;
    }
    const data=await res.json();
    if(!res.ok||!data.ok)throw Error();
    if(token!==localStorage.getItem('nowfind_token'))return;
    render(data);
    set('status','Atualizado em '+new Date().toLocaleString('pt-BR')+' · Valores mensais em horário de Brasília');
    el('dados').hidden=false;
  }catch{set('status','Não foi possível atualizar os indicadores. Tente novamente.')}
  finally{el('mes').disabled=el('reload').disabled=false}
}
el('mes').onchange=el('reload').onclick=load;
addEventListener('storage',e=>{if(!e.key||e.key==='nowfind_token')location.reload()});
addEventListener('pagehide',clear);
addEventListener('pageshow',()=>load());
