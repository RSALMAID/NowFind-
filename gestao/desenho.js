'use strict';
/* Desenho do painel. Cada bloco é uma conta de somar: as linhas sempre dão o total. */
window.NFGestao=(()=>{
  const MES=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
  const nome=m=>MES[+m.slice(5)-1], curto=m=>nome(m).slice(0,3), cheio=m=>nome(m)+' de '+m.slice(0,4);
  const real=c=>(c/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
  const num=n=>n.toLocaleString('pt-BR');
  const usd=n=>'US$ '+n.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:n<.1?4:2});
  const conta=(n,um,muitos)=>num(n)+' '+(n===1?um:muitos);
  const dataBR=d=>new Date(d+'T12:00:00').toLocaleDateString('pt-BR',{day:'numeric',month:'long'});
  const ler=k=>{try{return localStorage.getItem(k)||''}catch{return ''}}, gravar=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
  /* h('div.classe',{attr},filhos): só textContent, nada vira HTML */
  function h(q,a,...f){
    const [t,...c]=q.split('.'), e=document.createElement(t); if(c.length)e.className=c.join(' ');
    if(a&&(typeof a!=='object'||a.nodeType||Array.isArray(a))){f.unshift(a);a=null}
    for(const [k,v] of Object.entries(a||{}))k.startsWith('on')?e[k]=v:v===true?e.setAttribute(k,''):v!==false&&v!=null&&e.setAttribute(k,v);
    e.append(...f.flat(2).filter(x=>x!=null&&x!==false).map(x=>x.nodeType?x:String(x)));
    return e;
  }
  function s(t,a,...f){const e=document.createElementNS('http://www.w3.org/2000/svg',t);for(const k in a)e.setAttribute(k,a[k]);e.append(...f);return e}

  let d,v,i,recarregar;
  const raiz=h('div.painel');

  function tema(){document.documentElement.classList.toggle('claro',ler('nf_gestao_tema')==='claro')}
  tema();

  function mostrar(dados,novo){
    const antes=v&&v.meses[i];
    d=dados; v=d.visao; recarregar=novo;
    i=v.meses.indexOf(antes); if(i<0)i=v.meses.length-1;
    desenhar();
    if(raiz.parentNode!==document.body)document.body.replaceChildren(raiz);
  }
  function irPara(n,foco){
    if(n<0||n>=v.meses.length)return;
    const y=scrollY; i=n; const novo=blocoMes(); raiz.querySelector('.mes').replaceWith(novo); scrollTo(0,y);
    if(foco)novo.querySelector(foco)?.focus();
  }
  function desenhar(){raiz.replaceChildren(topo(),h('main',atencao(),blocoMes(),conferir(),mesAMes(),rotina()))}

  /* ---------- hoje ---------- */
  function topo(){
    const c=v.contas.agora,p=v.planos,pag=p.pagando.equipe+p.pagando.pro,cort=p.cortesia.equipe+p.cortesia.pro,m=v.dinheiro;
    const claro=document.documentElement.classList.contains('claro');
    const partes=[['Pagando',pag,'pag',pag?[p.pagando.equipe&&num(p.pagando.equipe)+' Time',p.pagando.pro&&num(p.pagando.pro)+' Pro'].filter(Boolean).join(' e '):'Ninguém pagou um plano ainda'],
      ['Plano liberado sem pagar',cort,'cort','Contas de teste e cortesias'],['Grátis',p.gratis,'gra','Sem plano pago']];
    let frase;
    if(!m)frase='O Asaas não respondeu agora, então vendas e recebimentos ficam de fora.';
    else if(m.aCair.n)frase=real(m.aCair.v)+' ainda '+(m.aCair.datas.length>1?'vão cair':'vai cair')+' na sua conta Asaas, '+(m.aCair.datas.length>1?'a partir de ':'em ')+dataBR(m.aCair.datas[0].dia)+'.';
    else frase=m.total.vendido?'Tudo o que foi vendido já caiu na sua conta Asaas.':'Nenhuma venda registrada no Asaas até agora.';
    const barra=h('div.divisao',{'aria-hidden':'true'},partes.filter(x=>x[1]).map(x=>{const e=h('i.'+x[2]);e.style.flexGrow=x[1];return e}));
    const a=v.apps;
    return h('header.hoje',
      h('nav',h('img',{src:'/assets/brand/nowfind-logo.svg',width:36,height:36,alt:''}),h('b','Gestão'),
        h('button.fino',{onclick:()=>recarregar(),title:'Buscar os números de novo'},'Atualizar'),
        h('button.fino',{onclick:()=>{gravar('nf_gestao_tema',claro?'escuro':'claro');tema();desenhar()}},claro?'Modo noite':'Modo dia'),
        h('a.fino',{href:'/'},'NowFind')),
      h('div.frase',h('h1',conta(c,'conta','contas')+', ',conta(pag,'pagando','pagando')+'.'),h('p',frase)),
      h('div.quem',barra,h('dl',partes.map(x=>h('div',h('dt',h('i.'+x[2]),x[0]),h('dd',num(x[1])),h('small',x[3]))))),
      h('dl.agora',
        m&&m.saldo!=null&&h('div',h('dt','Saldo no Asaas'),h('dd',real(m.saldo))),
        m&&h('div',h('dt','A cair'),h('dd',real(m.aCair.v))),
        h('div',h('dt','Entra por mês se todos renovarem'),h('dd',real(p.porMes))),
        a.abertas!=null&&h('div',h('dt','Com a conta aberta em algum aparelho'),h('dd',num(a.abertas)+' de '+num(c))),
        a.salvaram!=null&&h('div',h('dt','Salvaram algo no NowFind em 7 dias'),h('dd',num(a.salvaram)))),
      h('p.nota','Atualizado às '+new Date(v.em).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+'. A sua conta não entra em nenhuma contagem de pessoas ou planos.'));
  }

  /* ---------- o que pede ação ---------- */
  function avisos(){
    const l=[],c=v.conferencia,m=v.dinheiro,p=v.planos,x=v.ia.at(-1);
    if(c?.pagouSemPlano)l.push(['grave',conta(c.pagouSemPlano,'pessoa pagou e está','pessoas pagaram e estão')+' sem o plano liberado','Confira no Asaas em Integrações, Logs de Webhooks.']);
    if(c?.semRegistro)l.push(['grave',conta(c.semRegistro,'pagamento do Asaas não chegou','pagamentos do Asaas não chegaram')+' ao app','O aviso automático falhou. Reenvie o evento nos Logs de Webhooks do Asaas.']);
    if(!m)l.push(['atencao','O Asaas não respondeu','Contas e IA estão certas. Vendas, assinaturas e conferência aparecem quando ele voltar.']);
    if(m?.vencidas.n)l.push(['atencao',conta(m.vencidas.n,'cobrança vencida','cobranças vencidas')+', '+real(m.vencidas.v),'O Asaas continua cobrando por e-mail. Sem pagamento, o plano termina no fim do período.']);
    if(c?.planoSemCobranca)l.push(['atencao',conta(c.planoSemCobranca,'plano vale','planos valem')+' além do que foi pago','Acontece quando a validade foi mudada à mão no banco.']);
    if(p.semConcluir)l.push(['info',conta(p.semConcluir,'pessoa abriu o pagamento e não concluiu','pessoas abriram o pagamento e não concluíram'),'A cobrança continua aberta no Asaas.']);
    if(x.falhas)l.push(['info',conta(x.falhas,'chamada de IA falhou','chamadas de IA falharam')+' em '+nome(v.atual),'De '+num(x.chamadas)+' no mês.']);
    return l;
  }
  function atencao(){
    const l=avisos(); if(!l.length)return null;
    const sinal={grave:'!',atencao:'!',info:'i'};
    return h('section.avisos',{'aria-label':'Precisa da sua atenção'},l.map(a=>h('div.'+a[0],h('i',{'aria-hidden':'true'},sinal[a[0]]),h('p',h('b',a[1]),h('span',a[2])))));
  }

  /* ---------- mês ---------- */
  const linha=(r,x,sinal,extra)=>h('div'+(extra||''),h('dt',r),h('dd',(sinal&&x!==0?sinal+' ':'')+(typeof x==='number'?num(x):x)));
  function somar(titulo,linhas,total,valor,...resto){return h('article',h('h3',titulo),h('dl.soma',linhas,h('div.total',h('dt',total),h('dd',valor))),...resto)}
  function blocoMes(){
    const m=v.meses[i],hoje=m===v.atual,fim=hoje?'Agora':'No fim de '+nome(m),c=v.contas,a=v.assinaturas,g=v.dinheiro?.meses[i];
    const sel=h('select',{'aria-label':'Mês',onchange:e=>irPara(+e.target.value,'select')},v.meses.map((x,k)=>h('option',{value:k,selected:k===i},cheio(x))).reverse());
    const passo=(n,t,r)=>h('button.passo',{'aria-label':r,disabled:i+n<0||i+n>=v.meses.length,onclick:()=>irPara(i+n,n<0?'.passo':'.passo:last-of-type')},t);
    const vazio=t=>h('article',h('h3',t),h('p','Aparece quando o Asaas responder.'));
    const tipos=g&&[['Assinaturas novas',g.novas],['Renovações',g.renovacoes],['Trocas de plano',g.trocas],['Library sem limite',g.library]];
    return h('section.mes',
      h('div.titulo',h('h2',cheio(m).replace(/^./,x=>x.toUpperCase()),hoje&&h('small',' até hoje')),h('div.escolha',passo(-1,'‹','Mês anterior'),sel,passo(1,'›','Próximo mês'))),
      h('div.contas',
        somar('Contas',[linha('No início do mês',c.inicio[i]),linha('Chegaram',c.chegaram[i],'+'),linha('Foram excluídas',c.excluidas[i],'−')],fim,num(c.fim[i])),
        a?somar('Assinaturas pagas',[linha('No início do mês',a.inicio[i]),linha('Entraram',a.entraram[i],'+'),linha('Saíram',a.sairam[i],'−')],fim,num(a.fim[i]),
          a.sairam[i]?h('p',[[a.porque[i].venceu,'não renovou','não renovaram'],[a.porque[i].devolvido,'pediu o dinheiro de volta','pediram o dinheiro de volta'],[a.porque[i].excluiu,'excluiu a conta','excluíram a conta']].filter(x=>x[0]).map(x=>conta(...x)).join(', ')+'.'):null,
          hoje&&a.fim[i]?h('p',[[v.planos.renovam,'renova sozinha','renovam sozinhas'],[v.planos.cancelaram,'já cancelou e vale até o fim do período','já cancelaram e valem até o fim do período'],[v.planos.atrasadas,'está com pagamento atrasado','estão com pagamento atrasado']].filter(x=>x[0]).map(x=>conta(...x)).join(', ')+'.'):null):vazio('Assinaturas pagas'),
        g?somar('Vendas',[tipos.filter(t=>t[1].n).map(t=>linha(t[0]+' ('+t[1].n+')',real(t[1].v))),!g.vendido.n&&linha('Nenhuma venda',real(0)),
            g.devolvido.n?linha('Devolvido ('+g.devolvido.n+')',real(g.devolvido.v),'−'):null,g.vendido.n?linha('Taxa do Asaas',real(g.taxas),'−'):null],'Sobra para você',real(g.liquido),
          h('p',(g.caiu.n?real(g.caiu.v)+(g.caiu.n===1?' caiu':' caíram'):'Nada caiu')+' na conta Asaas em '+nome(m)+'. No cartão, o Asaas só credita cerca de 32 dias depois da venda.'),
          g.fora.n?h('p',conta(g.fora.n,'cobrança','cobranças')+' de fora do NowFind no mesmo Asaas, '+real(g.fora.v)+', não '+(g.fora.n===1?'entra':'entram')+' aqui.'):null):vazio('Vendas')),
      h('div.graficos',graficoEvolucao(),graficoMudancas(),v.dinheiro&&graficoVendas()),
      h('div.dupla',saidas(),ia(),fechamento()));
  }

  /* ---------- gráficos: tocar em um mês escolhe o mês ---------- */
  const L=360,A=190,ESQ=34,TOPO=16,BASE=156; let DIR=4;
  function quadro(titulo,legenda,pintar,resumo){
    const n=Math.min(12,v.meses.length),de=v.meses.length-n,larg=(L-ESQ-DIR)/n,x=k=>ESQ+larg*(k+.5);
    const g=s('svg',{viewBox:`0 0 ${L} ${A}`,role:'group','aria-label':titulo}),dica=h('div.dica',{role:'status'});
    if(i>=de)g.append(s('rect',{x:ESQ+larg*(i-de),y:TOPO-8,width:larg,height:A-TOPO+2,rx:7,class:'escolhido'}));
    pintar(g,x,n,de,larg);
    for(let k=0;k<n;k++){
      if(n<=6||k%2===(n-1)%2)g.append(s('text',{x:x(k),y:A-12,'text-anchor':'middle',class:'eixo'},curto(v.meses[de+k])));
      const txt=cheio(v.meses[de+k])+': '+resumo(de+k),alvo=s('rect',{x:ESQ+larg*k,y:0,width:larg,height:A,class:'alvo',tabindex:0,role:'button','aria-label':txt});
      const ver=()=>{dica.textContent=txt};
      alvo.onpointerenter=alvo.onfocus=ver; alvo.onpointerleave=alvo.onblur=()=>{dica.textContent=''};
      alvo.onclick=()=>irPara(de+k); alvo.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();irPara(de+k)}};
      g.append(alvo);
    }
    return h('figure',h('figcaption',h('b',titulo),legenda.length>1&&h('span.legenda',legenda.map(l=>h('span',h('i.'+l[1]),l[0])))),g,dica);
  }
  function redondo(m){if(m<=4)return Math.max(2,Math.ceil(m/2)*2);const p=10**Math.floor(Math.log10(m));return [1,2,4,5,10].map(k=>k*p).concat(2.5*p).filter(k=>k>=m&&(k%2===0||k>=10)).sort((a,b)=>a-b)[0]||m}
  function grade(g,max,fmt,y){for(const t of [0,max/2,max]){g.append(s('line',{x1:ESQ,x2:L-DIR,y1:y(t),y2:y(t),class:t?'grade':'chao'}),s('text',{x:ESQ-6,y:y(t)+4,'text-anchor':'end',class:'eixo'},fmt(t)))}}
  function graficoEvolucao(){
    DIR=30; try{return evolucao()}finally{DIR=4}
  }
  function evolucao(){
    const ser=[['Contas','c1',v.contas.fim]]; if(v.assinaturas)ser.push(['Pagando','c2',v.assinaturas.fim]);
    return quadro('Evolução',ser,(g,x,n,de)=>{
      const max=redondo(Math.max(...ser.flatMap(l=>l[2].slice(de)))),y=t=>BASE-(BASE-TOPO)*t/max; grade(g,max,num,y);
      for(const [,c,val] of ser){const p=val.slice(de).map((t,k)=>[x(k),y(t),t]);
        g.append(s('polyline',{points:p.map(q=>q[0]+','+q[1]).join(' '),class:'linha '+c}));
        const u=p.at(-1); g.append(s('circle',{cx:u[0],cy:u[1],r:4.5,class:'ponto '+c}),s('text',{x:u[0]+10,y:u[1]+4.5,class:'valor'},num(u[2])))}
    },k=>conta(v.contas.fim[k],'conta','contas')+(v.assinaturas?', '+num(v.assinaturas.fim[k])+' pagando':''));
  }
  function graficoMudancas(){
    const a=v.assinaturas,ent=v.contas.chegaram,sai=v.contas.excluidas;
    const ae=a?a.entraram:ent.map(()=>0),as=a?a.sairam:ent.map(()=>0);
    return quadro('Entradas e saídas',[['Contas','c1'],['Pagando','c2']],(g,x,n,de,larg)=>{
      const cima=Math.max(1,...ent.slice(de),...ae.slice(de)),baixo=Math.max(0,...sai.slice(de),...as.slice(de));
      const esc=(BASE-TOPO-14)/(cima+baixo),zero=TOPO+14+cima*esc,w=Math.min(14,larg/2-3);
      g.append(s('line',{x1:ESQ,x2:L-DIR,y1:zero,y2:zero,class:'chao'}),s('text',{x:ESQ-6,y:TOPO+18,'text-anchor':'end',class:'eixo'},'+'+cima));
      if(baixo)g.append(s('text',{x:ESQ-6,y:BASE+2,'text-anchor':'end',class:'eixo'},'−'+baixo));
      for(let k=0;k<n;k++)[[ent,sai,'c1',-w-1],[ae,as,'c2',1]].forEach(([e,t,c,dx])=>{
        if(e[de+k])g.append(barra(x(k)+dx,zero,w,-e[de+k]*esc,c));
        if(t[de+k])g.append(barra(x(k)+dx,zero,w,t[de+k]*esc,c+' vazada'));
      });
    },k=>conta(ent[k],'conta chegou','contas chegaram')+', '+conta(sai[k],'excluída','excluídas')+(a?'; '+conta(ae[k],'assinatura entrou','assinaturas entraram')+', '+conta(as[k],'saiu','saíram'):''));
  }
  function barra(x,y,w,alt,c){const r=Math.min(4,Math.abs(alt)),q=alt<0?-1:1,f=y+alt;return s('path',{d:`M${x} ${y}V${f-q*r}Q${x} ${f} ${x+r} ${f}H${x+w-r}Q${x+w} ${f} ${x+w} ${f-q*r}V${y}Z`,class:'barra '+c})}
  function graficoVendas(){
    const val=v.dinheiro.meses.map(m=>m.vendido.v/100);
    return quadro('Vendido por mês',[['Vendido','c3']],(g,x,n,de,larg)=>{
      const max=redondo(Math.max(10,...val.slice(de))),y=t=>BASE-(BASE-TOPO)*t/max; grade(g,max,t=>t>=1000?num(t/1000)+' mil':num(t),y);
      const w=Math.min(24,larg-6); val.slice(de).forEach((t,k)=>{if(t)g.append(barra(x(k)-w/2,BASE,w,y(t)-BASE,'c3'))});
      const u=val.at(-1); if(u)g.append(s('text',{x:x(n-1),y:y(u)-6,'text-anchor':'middle',class:'valor'},num(u)));
    },k=>real(v.dinheiro.meses[k].vendido.v)+' em '+conta(v.dinheiro.meses[k].vendido.n,'venda','vendas'));
  }

  function saidas(){
    const x=v.saidas[i],t=x.motivos.reduce((a,m)=>a+m.n,0),itens=[[x.cancelou,'cancelou a renovação','cancelaram a renovação'],[x.desistiu+x.library,'desistiu em 7 dias','desistiram em 7 dias'],[x.contestou,'contestou no cartão','contestaram no cartão'],[x.excluiu,'excluiu a conta','excluíram a conta']].filter(k=>k[0]);
    return h('article',h('h3','Quem saiu e por quê'),
      h('p',itens.length?itens.map(k=>conta(...k)).join(', ')+'.':'Ninguém cancelou, desistiu ou excluiu a conta em '+nome(v.meses[i])+'.'),
      t?h('dl.motivos',x.motivos.map(m=>{const b=h('i');b.style.width=m.n/t*100+'%';return h('div',h('dt',m.rotulo),h('dd',num(m.n)),h('span',b))})):null,
      x.comentarios.map(c=>h('blockquote',h('p',c.texto),h('small',c.rotulo+', '+new Date(c.em).toLocaleDateString('pt-BR')))),
      v.meses[i]<='2026-12'?h('p.nota','Os motivos começaram a ser registrados em 17 de dezembro de 2026.'):null);
  }
  function ia(){
    const x=v.ia[i],m=v.meses[i],custo=x.nanos/1e9,dias=m===v.atual?+new Date(Date.now()-10800000).toISOString().slice(8,10):new Date(+m.slice(0,4),+m.slice(5),0).getDate();
    const neur=custo/.011*1000/dias;
    if(!x.chamadas)return h('article',h('h3','IA'),h('p',x.pedidos?conta(x.pedidos,'pedido','pedidos')+' no mês, antes de o custo começar a ser medido.':'Ninguém usou a IA em '+nome(m)+'.'));
    const meta=h('input',{type:'number',min:.01,step:.01,inputmode:'decimal',id:'metaIA',value:ler('nf_meta_usd'),placeholder:'Sem meta'}),res=h('p',{'aria-live':'polite'});
    const calc=()=>{const n=meta.valueAsNumber;gravar('nf_meta_usd',meta.value);res.textContent=n>0?(custo>=n?'Passou da meta: ':custo>=n*.8?'Perto da meta: ':'Dentro da meta: ')+Math.round(custo/n*100)+'% usados.':''};
    meta.oninput=calc; calc();
    return h('article',h('h3','IA'),h('dl.soma',linha('Clientes',usd((x.nanos-x.dono)/1e9)),linha('Você',usd(x.dono/1e9)),h('div.total',h('dt','Custo de tabela'),h('dd',usd(custo)))),
      h('p',neur<10000?'Média de '+num(Math.round(neur))+' Neurons por dia. A Cloudflare dá 10.000 por dia de graça, então o custo real tende a zero.':'Média de '+num(Math.round(neur))+' Neurons por dia, acima dos 10.000 grátis da Cloudflare. O que passa é cobrado.'),
      h('p',conta(x.pedidos,'pedido virou','pedidos viraram')+' '+conta(x.chamadas,'chamada','chamadas')+' aos modelos'+(x.falhas?', '+num(x.falhas)+' com falha':'')+(x.lacunas>x.falhas?'. '+num(x.lacunas-x.falhas)+' sem custo medido':'')+'. '+x.modelos.map(k=>k.modelo+' '+num(k.chamadas)).join(', ')+'.'),
      h('label',{for:'metaIA'},'Meta por mês em US$',meta),res);
  }
  function fechamento(){
    const g=v.dinheiro?.meses[i],m=v.meses[i]; if(!g)return null;
    const campo=h('input',{type:'number',min:0,step:.01,inputmode:'decimal',id:'desp',value:ler('nf_despesas_'+m),placeholder:'0,00'}),saida=h('dd'),l=h('div.total',h('dt','Resultado de '+nome(m)),saida);
    const calc=()=>{const n=campo.valueAsNumber;saida.textContent=real(g.liquido-Math.round((n>0?n:0)*100))};
    campo.oninput=()=>{gravar('nf_despesas_'+m,campo.value);calc()}; calc();
    return h('article.fecha',h('h3','Fechamento'),h('dl.soma',linha('Sobra das vendas',real(g.liquido)),h('div',h('dt',h('label',{for:'desp'},'Suas despesas em R$')),h('dd',campo)),l),
      h('p','Some hospedagem, fatura da IA, e-mail e impostos. O valor fica guardado só neste navegador.'));
  }

  /* ---------- conferência ---------- */
  function conferir(){
    const p=v.planos,pag=p.pagando.equipe+p.pagando.pro,cort=p.cortesia.equipe+p.cortesia.pro,c=v.conferencia,m=v.dinheiro,n=v.meses.length-1,a=v.assinaturas,l=[];
    l.push([p.gratis+cort+pag===v.contas.agora,'Contas por plano',`${num(pag)} pagando + ${num(cort)} liberadas + ${num(p.gratis)} grátis = ${num(v.contas.agora)}`]);
    if(m){
      l.push([a.fim[n]===pag&&!c.pagouSemPlano&&!c.planoSemCobranca,'Quem paga, no Asaas e no app',`${num(a.fim[n])} pelas cobranças, ${num(pag)} com plano liberado no app`]);
      l.push([!c.semRegistro,'Pagamentos que chegaram ao app',c.semRegistro?conta(c.semRegistro,'pagamento ficou','pagamentos ficaram')+' de fora':'Todos os pagamentos do Asaas estão registrados']);
      const t=m.total; l.push([t.vendido-t.devolvido-t.taxas===t.caiu+m.aCair.v,'Dinheiro, desde o início',`${real(t.vendido)} vendidos − ${real(t.devolvido)} devolvidos − ${real(t.taxas)} de taxa = ${real(t.caiu)} já creditados + ${real(m.aCair.v)} a cair`]);
    }
    const ok=l.every(x=>x[0]);
    return h('section.confere',h('h2',!ok?'Algo não fecha':m?'Os números fecham':'Conferência parcial, sem o Asaas'),h('ul',l.map(x=>h('li.'+(x[0]?'ok':'nao'),h('i',{'aria-hidden':'true'},x[0]?s('svg',{viewBox:'0 0 24 24',width:16,height:16},s('path',{d:'M5 12.5l4.5 4.5L19 7.5',fill:'none',stroke:'currentColor','stroke-width':3.5,'stroke-linecap':'round','stroke-linejoin':'round'})):'!'),h('div',h('b',x[1]),h('span',x[2]))))),
      m&&m.saldo!=null?h('p.nota','O saldo do Asaas pode ser menor que o total creditado se você já sacou, ou se alguma devolução cobrou tarifa.'):null);
  }

  /* ---------- tabela completa ---------- */
  function linhasTabela(){
    const g=v.dinheiro?.meses,a=v.assinaturas,l=[['Contas no início',v.contas.inicio],['Contas que chegaram',v.contas.chegaram],['Contas excluídas',v.contas.excluidas],['Contas no fim',v.contas.fim,1]];
    if(a)l.push(['Pagando no início',a.inicio],['Assinaturas que entraram',a.entraram],['Assinaturas que saíram',a.sairam],['Pagando no fim',a.fim,1]);
    if(g)l.push(['Assinaturas novas (R$)',g.map(m=>m.novas.v),0,1],['Renovações (R$)',g.map(m=>m.renovacoes.v),0,1],['Trocas de plano (R$)',g.map(m=>m.trocas.v),0,1],['Library (R$)',g.map(m=>m.library.v),0,1],['Devolvido (R$)',g.map(m=>-m.devolvido.v||0),0,1],['Taxa do Asaas (R$)',g.map(m=>-m.taxas||0),0,1],['Sobra das vendas (R$)',g.map(m=>m.liquido),1,1],['Caiu na conta no mês (R$)',g.map(m=>m.caiu.v),0,1]);
    l.push(['Pedidos de IA',v.ia.map(x=>x.pedidos)],['Custo de tabela da IA (US$)',v.ia.map(x=>x.nanos/1e9),0,2]);
    return l;
  }
  const celula=(n,t)=>t===1?(n/100).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}):t===2?n.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:4}):num(n);
  function mesAMes(){
    const l=linhasTabela();
    const baixar=()=>{
      const csv='\uFEFF'+[['Item',...v.meses],...l.map(x=>[x[0],...x[1].map(n=>x[3]===1?(n/100).toFixed(2).replace('.',','):x[3]===2?n.toFixed(6).replace('.',','):n)])].map(r=>r.join(';')).join('\r\n');
      const a=h('a',{href:URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),download:'NowFind-mes-a-mes.csv'}); a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    };
    const det=h('details.tabela',h('summary','Todos os meses em uma tabela'),h('div.rola',{tabindex:0},h('table',h('thead',h('tr',h('th','Item'),v.meses.map(m=>h('th',curto(m)+' '+m.slice(2,4))))),h('tbody',l.map(x=>h('tr'+(x[2]?'.soma':''),h('th',{scope:'row'},x[0]),x[1].map(n=>h('td',celula(n,x[3])))))))),h('button',{onclick:baixar},'Baixar planilha (CSV)'));
    det.ontoggle=()=>{const r=det.querySelector('.rola');r.scrollLeft=r.scrollWidth};
    return det;
  }
  function rotina(){
    const a=v.apps,fora=(t,u)=>h('a',{href:u,target:'_blank',rel:'noopener noreferrer'},t);
    return h('section.fim',h('div',h('h2','Uso dos apps, hoje'),h('dl.soma',a.library!=null&&linha('Library: contas com livros',num(a.library)+' ('+conta(a.livros,'livro','livros')+')'),a.study!=null&&linha('Study: contas com área de estudo',a.study),a.grupos!=null&&linha('Study: grupos',a.grupos),a.espacos!=null&&linha('NowFind: espaços compartilhados',a.espacos))),
      h('div',h('h2','Rotina'),(d.rotina||[]).map(r=>h('details',h('summary',r[0]),h('p',r[1])))),
      h('div',h('h2','Atalhos'),h('div.links',fora('Asaas','https://www.asaas.com/'),fora('Cloudflare','https://dash.cloudflare.com/'),fora('Resend','https://resend.com/emails'),fora('Library','/library/'),fora('Study','/study/'),fora('Página de entrada','/?site'))));
  }
  return {mostrar};
})();
