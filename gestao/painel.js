'use strict';
/* Acesso ao painel: só carrega os números depois que o servidor confirma o titular. */
(()=>{
  const API='https://nowfind-ia.raul-almeida-siqueira.workers.dev/api/conta/gestao';
  const aviso=document.getElementById('aviso'), token=()=>localStorage.getItem('nowfind_token');
  let tarefa=null, relogio=null, aberto=false;
  function limpar(texto='Página não encontrada',tentar=false){
    tarefa?.abort(); tarefa=null; aberto=false;
    document.title='NowFind';
    aviso.querySelector('button')?.remove();
    aviso.querySelector('h1').textContent=texto;
    const a=aviso.querySelector('a');a.textContent='Voltar ao NowFind';a.href='/';
    if(tentar){const b=document.createElement('button');b.textContent='Tentar novamente';b.onclick=carregar;aviso.querySelector('h1').after(b)}
    document.body.replaceChildren(aviso); aviso.hidden=false;
  }
  /* sem conta aberta neste navegador, sessão vencida ou outra conta: diz o que fazer */
  function pedirConta(){
    limpar('Entre com a sua conta para abrir esta página');
    const a=aviso.querySelector('a');a.textContent='Entrar no NowFind';a.href='/#entrar';
  }
  async function carregar(){
    const chave=token();
    if(!chave){pedirConta();return}
    tarefa?.abort();
    const c=tarefa=new AbortController(), prazo=setTimeout(()=>c.abort('tempo'),30000);
    if(aberto)document.body.classList.add('atualizando'); else {aviso.querySelector('button')?.remove();aviso.querySelector('h1').textContent='Carregando…';aviso.hidden=false}
    let erro='Não foi possível conectar ao servidor.';
    try{
      const r=await fetch(API,{headers:{Authorization:'Bearer '+chave},cache:'no-store',redirect:'error',signal:c.signal});
      if([401,403,404].includes(r.status)){pedirConta();return}
      erro=r.status===400?'O servidor está sendo atualizado. Tente em um minuto.':'O servidor não conseguiu carregar os números.';
      if(!r.ok)throw Error();
      const d=await r.json();
      if(c.signal.aborted||chave!==token())return;
      if(!d.ok)throw Error();
      if(!d.visao){erro='O servidor está sendo atualizado. Tente em um minuto.';throw Error()}
      erro='Não foi possível mostrar os números.';
      window.NFGestao.mostrar(d,carregar,donos);
      aberto=true; document.title='Gestão · NowFind';
    }catch(e){
      if(c!==tarefa)return;
      limpar(c.signal.aborted?'A resposta demorou demais.':erro,true);
    }finally{clearTimeout(prazo);document.body.classList.remove('atualizando')}
  }
  async function donos(){
    const r=await fetch(API+'/donos',{headers:{Authorization:'Bearer '+token()},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000)});
    const j=await r.json(); if(!r.ok||!j.ok)throw Error(); return j.contas;
  }
  addEventListener('storage',e=>{if(!e.key||e.key==='nowfind_token'){limpar();location.reload()}});
  addEventListener('pagehide',()=>limpar());
  addEventListener('pageshow',()=>{if(!document.hidden&&!aberto&&!tarefa)carregar()});
  // Dá para conferir outra aba e voltar: os números só saem da tela depois de cinco minutos.
  document.addEventListener('visibilitychange',()=>{
    clearTimeout(relogio);
    if(document.hidden)relogio=setTimeout(()=>limpar(),300000);
    else if(!aberto)carregar();
  });
})();
