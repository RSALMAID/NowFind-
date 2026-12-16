'use strict';
const el=id=>document.getElementById(id);
const set=(id,s)=>el(id).textContent=s;
const real=n=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const usd=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'USD',minimumFractionDigits:4,maximumFractionDigits:6});
const mesAtual=new Date(Date.now()-10800000).toISOString().slice(0,7);
let mes=mesAtual;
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
const aviso=el('aviso');
let tarefa;
function limpar(){
  tarefa?.abort();
  tarefa=null;
  document.title='NowFind';
  document.body.replaceChildren(aviso);
  aviso.querySelector('h1').textContent='Página não encontrada';
  aviso.hidden=false;
}
async function load(){
  const token=localStorage.getItem('nowfind_token');
  if(!token){limpar();return}
  tarefa?.abort();
  tarefa=null;
  const controller=tarefa=new AbortController();
  const timer=setTimeout(()=>controller.abort('timeout'),30000);
  if(el('mes')){
    el('mes').disabled=el('reload').disabled=true;
    set('status','Atualizando indicadores…');
  }else aviso.hidden=true;
  try{
    const res=await fetch('https://nowfind-ia.raul-almeida-siqueira.workers.dev/api/conta/gestao?mes='+encodeURIComponent(mes),{headers:{Authorization:'Bearer '+token},cache:'no-store',redirect:'error',signal:controller.signal});
    if(controller.signal.aborted)return;
    if([401,403,404].includes(res.status)){limpar();return}
    const data=await res.json();
    if(controller.signal.aborted||token!==localStorage.getItem('nowfind_token'))return;
    if(!res.ok||!data.ok||!data.painel)throw Error();
    if(!el('mes')){
      // Só o modelo fixo autorizado. Valores dinâmicos usam textContent.
      const template=document.createElement('template');
      template.innerHTML=data.painel;
      document.body.replaceChildren(template.content);
      document.title='Gestão · NowFind';
      el('mes').max=mesAtual;
      el('mes').value=mes;
      el('mes').onchange=()=>{
        if(!el('mes').value||el('mes').value>mesAtual||!el('mes').validity.valid){el('mes').value=mes;return}
        mes=el('mes').value;
        load();
      };
      el('reload').onclick=load;
    }
    render(data);
    set('status','Atualizado em '+new Date().toLocaleString('pt-BR')+' · Valores mensais em horário de Brasília');
    el('dados').hidden=false;
    el('mes').disabled=el('reload').disabled=false;
  }catch{
    if(controller!==tarefa)return;
    limpar();
    aviso.querySelector('h1').textContent='Conexão indisponível. Recarregue a página.';
  }finally{clearTimeout(timer)}
}
addEventListener('storage',e=>{if(!e.key||e.key==='nowfind_token'){limpar();location.reload()}});
addEventListener('pagehide',limpar);
addEventListener('pageshow',()=>{if(!document.hidden&&!el('mes')&&!tarefa)load()});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)limpar();
  else load();
});
