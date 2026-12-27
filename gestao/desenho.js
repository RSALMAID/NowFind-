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
    e.append(...f.flat(9).filter(x=>x!=null&&x!==false).map(x=>x.nodeType?x:String(x)));
    return e;
  }
  function s(t,a,...f){const e=document.createElementNS('http://www.w3.org/2000/svg',t);for(const k in a)e.setAttribute(k,a[k]);e.append(...f);return e}

  let d,v,i,recarregar,buscarDonos,lista=null;
  const raiz=h('div.painel');

  function tema(){document.documentElement.classList.toggle('claro',ler('nf_gestao_tema')==='claro')}
  tema();

  function mostrar(dados,novo,donos){
    const antes=v&&v.meses[i];
    d=dados; v=d.visao; recarregar=novo; buscarDonos=donos; lista=null;
    i=v.meses.indexOf(antes); if(i<0)i=v.meses.length-1;
    desenhar();
    if(raiz.parentNode!==document.body)document.body.replaceChildren(raiz);
  }
  function irPara(n,foco){
    if(n<0||n>=v.meses.length)return;
    const y=scrollY; i=n; const novo=blocoMes(); raiz.querySelector('.mes').replaceWith(novo); scrollTo(0,y);
    if(foco)novo.querySelector(foco)?.focus();
  }
  function desenhar(){raiz.replaceChildren(topo(),h('main',blocoMes()))}

  /* ---------- topo e os quatro números ---------- */
  function topo(){
    const claro=document.documentElement.classList.contains('claro');
    return h('header',h('nav',h('img',{src:'/assets/brand/nowfind-logo.svg',width:36,height:36,alt:''}),h('h1','Gestão'),
      h('small','Atualizado às '+new Date(v.em).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})),
      h('button.fino',{onclick:()=>recarregar()},'Atualizar'),
      h('button.fino',{onclick:()=>{gravar('nf_gestao_tema',claro?'escuro':'claro');tema();desenhar()}},claro?'Modo noite':'Modo dia'),
      h('a.fino',{href:'/'},'Abrir app')));
  }
  function numeros(){
    const n=v.meses.length-1,hoje=i===n,mes=nome(v.meses[i]),c=v.contas,a=v.assinaturas,g=v.dinheiro?.meses[i],p=v.planos,m=v.dinheiro;
    const dif=c.fim[i]-c.inicio[i],pag=hoje?p.pagando.equipe+p.pagando.pro:a?a.fim[i]:null;
    const bloco=(rotulo,valor,sub,cor)=>h('article.numero.'+cor,h('h3',rotulo),h('strong',valor),h('p',sub));
    return h('div.numeros',
      bloco('Contas',num(c.fim[i]),dif?(dif>0?'+':'−')+num(Math.abs(dif))+' em '+mes:'Igual ao começo de '+mes,'k1'),
      bloco('Pagando',pag==null?'—':num(pag),hoje?(pag?[p.pagando.equipe&&num(p.pagando.equipe)+' no Time',p.pagando.pro&&num(p.pagando.pro)+' no Pro'].filter(Boolean).join(' e '):'Ninguém ainda'):'No fim de '+mes,'k2'),
      bloco('Vendido em '+mes,g?real(g.vendido.v):'—',g?(g.vendido.n?conta(g.vendido.n,'venda','vendas'):'Nenhuma venda'):'O Asaas não respondeu','k3'),
      m?bloco('Vai cair na conta',real(m.aCair.v),m.aCair.n?(m.aCair.datas.length>1?'A partir de ':'Em ')+dataBR(m.aCair.datas[0].dia):'Nada pendente no Asaas','k4'):bloco('Vai cair na conta','—','O Asaas não respondeu','k4'));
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
  function somar(titulo,linhas,total,valor,...resto){return h('article.cartao',h('h3',titulo),h('dl.soma',linhas,h('div.total',h('dt',total),h('dd',valor))),...resto)}
  /* detalhe recolhido: o título já traz o resumo à direita */
  const abertos=new Set();
  function dobra(id,titulo,resumo,...f){
    const e=h('details.cartao',{open:abertos.has(id)},h('summary',h('b',titulo),h('span',resumo)),h('div.dentro',f));
    e.addEventListener('toggle',()=>{e.open?abertos.add(id):abertos.delete(id)}); return e;
  }
  function blocoMes(){
    const m=v.meses[i],hoje=m===v.atual,fim=hoje?'Agora':'No fim de '+nome(m),c=v.contas,a=v.assinaturas,g=v.dinheiro?.meses[i],p=v.planos;
    const sel=h('select',{'aria-label':'Mês',onchange:e=>irPara(+e.target.value,'select')},v.meses.map((x,k)=>h('option',{value:k,selected:k===i},cheio(x))).reverse());
    const passo=(n,t,r)=>h('button.passo',{'aria-label':r,disabled:i+n<0||i+n>=v.meses.length,onclick:()=>irPara(i+n,n<0?'.passo':'.passo:last-of-type')},t);
    const vazio=t=>h('article.cartao',h('h3',t),h('p','Aparece quando o Asaas responder.'));
    const tipos=g&&[['Assinaturas novas',g.novas],['Renovações',g.renovacoes],['Trocas de plano',g.trocas],['Library sem limite',g.library]];
    const cort=p.cortesia.equipe+p.cortesia.pro,pag=p.pagando.equipe+p.pagando.pro;
    return h('section.mes',
      h('div.escolha',passo(-1,'‹','Mês anterior'),sel,passo(1,'›','Próximo mês')),
      numeros(),hoje?atencao():null,
      h('div.contas',
        somar('Contas',[linha('No começo do mês',c.inicio[i]),linha('Chegaram',c.chegaram[i],'+'),linha('Foram excluídas',c.excluidas[i],'−')],fim,num(c.fim[i])),
        a?somar('Assinaturas pagas',[linha('No começo do mês',a.inicio[i]),linha('Entraram',a.entraram[i],'+'),linha('Saíram',a.sairam[i],'−')],fim,num(a.fim[i])):vazio('Assinaturas pagas'),
        g?somar('Vendas',[tipos.filter(t=>t[1].n).map(t=>linha(t[0]+' ('+t[1].n+')',real(t[1].v))),!g.vendido.n&&linha('Nenhuma venda',real(0)),
            g.devolvido.n?linha('Devolvido ('+g.devolvido.n+')',real(g.devolvido.v),'−'):null,g.vendido.n?linha('Taxa do Asaas',real(g.taxas),'−'):null],'Sobra',real(g.liquido)):vazio('Vendas'),
        hoje?somar('Contas por plano',[linha('Pagando',pag),linha('Teste, com plano liberado',cort),linha('Grátis',p.gratis)],'Total',num(c.agora)):null),
      h('div.contas',graficoEvolucao(),graficoMudancas(),v.dinheiro&&graficoVendas()),
      h('div.dobras',pessoas(),conferir(),saidas(),ia(),fechamento(),mesAMes(),uso(),rotina()));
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
    return h('figure.cartao',h('figcaption',h('b',titulo),legenda.length>1&&h('span.legenda',legenda.map(l=>h('span',h('i.'+l[1]),l[0])))),g,dica);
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
    const x=v.saidas[i],t=x.motivos.reduce((a,m)=>a+m.n,0),itens=[[x.cancelou,'Cancelaram a renovação'],[x.desistiu+x.library,'Desistiram em 7 dias'],[x.contestou,'Contestaram no cartão'],[x.excluiu,'Excluíram a conta']].filter(k=>k[0]);
    return dobra('saidas','Quem saiu e por quê',t?conta(t,'saída','saídas')+' em '+nome(v.meses[i]):'Ninguém em '+nome(v.meses[i]),
      itens.length?h('dl.soma',itens.map(k=>linha(k[1],k[0]))):h('p','Ninguém cancelou, desistiu ou excluiu a conta neste mês.'),
      t?[h('h4','Motivos'),h('dl.soma',x.motivos.map(m=>linha(m.rotulo,m.n)))]:null,
      x.comentarios.length?[h('h4','Comentários'),x.comentarios.map(c=>h('blockquote',h('p',c.texto),h('small',c.rotulo+', '+new Date(c.em).toLocaleDateString('pt-BR'))))]:null);
  }
  function ia(){
    const x=v.ia[i],m=v.meses[i],custo=x.nanos/1e9,dias=m===v.atual?+new Date(Date.now()-10800000).toISOString().slice(8,10):new Date(+m.slice(0,4),+m.slice(5),0).getDate();
    const neur=custo/.011*1000/dias;
    if(!x.chamadas)return dobra('ia','Inteligência artificial',x.pedidos?conta(x.pedidos,'pedido','pedidos'):'Sem uso em '+nome(m),h('p',x.pedidos?'O custo ainda não era medido neste mês.':'Ninguém usou a IA neste mês.'));
    const meta=h('input',{type:'number',min:.01,step:.01,inputmode:'decimal',id:'metaIA',value:ler('nf_meta_usd'),placeholder:'Sem meta'}),res=h('p',{'aria-live':'polite'});
    const calc=()=>{const n=meta.valueAsNumber;gravar('nf_meta_usd',meta.value);res.textContent=n>0?(custo>=n?'Passou da meta: ':custo>=n*.8?'Perto da meta: ':'Dentro da meta: ')+Math.round(custo/n*100)+'% usados.':''};
    meta.oninput=calc; calc();
    return dobra('ia','Inteligência artificial',usd(custo)+(neur<10000?', dentro da franquia grátis':''),
      h('dl.soma',linha('Usado pelos clientes',usd((x.nanos-x.dono)/1e9)),linha('Usado por você',usd(x.dono/1e9)),h('div.total',h('dt','Custo de tabela'),h('dd',usd(custo)))),
      h('p',neur<10000?'A Cloudflare dá 10.000 unidades (Neurons) grátis por dia. A média foi de '+num(Math.round(neur))+', então a conta tende a zero.':'A média foi de '+num(Math.round(neur))+' unidades (Neurons) por dia. O que passa de 10.000 é cobrado pela Cloudflare.'),
      h('dl.soma',linha('Pedidos',x.pedidos),linha('Chamadas aos modelos',x.chamadas),x.falhas?linha('Com falha',x.falhas):null),
      h('label',{for:'metaIA'},'Meta por mês em US$',meta),res);
  }
  function fechamento(){
    const g=v.dinheiro?.meses[i],m=v.meses[i]; if(!g)return null;
    const campo=h('input',{type:'number',min:0,step:.01,inputmode:'decimal',id:'desp',value:ler('nf_despesas_'+m),placeholder:'0,00'}),saida=h('dd');
    const e=dobra('fecha','Fechamento do mês','',h('dl.soma',linha('Sobra das vendas',real(g.liquido)),linha('Creditado no Asaas em '+nome(m),real(g.caiu.v)),h('div',h('dt',h('label',{for:'desp'},'Suas despesas em R$')),h('dd',campo)),h('div.total',h('dt','Resultado de '+nome(m)),saida)),
      h('p','Resultado é a sobra das vendas menos as despesas (hospedagem, IA, e-mail, impostos). O valor digitado fica só neste navegador.'));
    const calc=()=>{const n=campo.valueAsNumber,r=real(g.liquido-Math.round((n>0?n:0)*100));saida.textContent=r;e.querySelector('summary span').textContent=r};
    campo.oninput=()=>{gravar('nf_despesas_'+m,campo.value);calc()}; calc();
    return e;
  }

  /* ---------- conferência ---------- */
  function conferir(){
    const p=v.planos,pag=p.pagando.equipe+p.pagando.pro,cort=p.cortesia.equipe+p.cortesia.pro,c=v.conferencia,m=v.dinheiro,n=v.meses.length-1,a=v.assinaturas,l=[];
    l.push([p.gratis+cort+pag===v.contas.agora,'Contas por plano',`${num(pag)} pagando + ${num(cort)} de teste + ${num(p.gratis)} grátis = ${num(v.contas.agora)}`]);
    if(m){
      l.push([a.fim[n]===pag&&!c.pagouSemPlano&&!c.planoSemCobranca,'Quem paga no Asaas tem o plano no app',`${num(a.fim[n])} no Asaas, ${num(pag)} no app`]);
      l.push([!c.semRegistro,'Pagamentos que chegaram ao app',c.semRegistro?conta(c.semRegistro,'pagamento ficou','pagamentos ficaram')+' de fora':'Todos']);
      const t=m.total; l.push([t.vendido-t.devolvido-t.taxas===t.caiu+m.aCair.v,'Dinheiro desde o início',null,h('dl.soma',linha('Vendido',real(t.vendido)),linha('Devolvido',real(t.devolvido),'−'),linha('Taxas',real(t.taxas),'−'),linha('Já creditado no Asaas',real(t.caiu)),linha('Ainda vai cair',real(m.aCair.v)),m.saldo!=null?linha('Saldo no Asaas agora',real(m.saldo)):null)]);
    }
    const ok=l.every(x=>x[0]);
    return dobra('confere','Conferência',ok?(m?'Tudo certo':'Parcial, sem o Asaas'):'Algo não fecha',h('ul.confere',l.map(x=>h('li.'+(x[0]?'ok':'nao'),h('i',{'aria-hidden':'true'},x[0]?'✓':'!'),h('div',h('b',x[1]),x[2]&&h('span',x[2]),x[3])))),
      h('p','A sua conta de proprietário não entra em nenhuma contagem.'));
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
    return dobra('tabela','Todos os meses em uma tabela',conta(v.meses.length,'mês','meses'),h('div.rola',{tabindex:0},h('table',h('thead',h('tr',h('th','Item'),v.meses.map(m=>h('th',curto(m)+' '+m.slice(2,4))).reverse())),h('tbody',l.map(x=>h('tr'+(x[2]?'.soma':''),h('th',{scope:'row'},x[0]),x[1].map(n=>h('td',celula(n,x[3]))).reverse()))))),h('button',{onclick:baixar},'Baixar planilha (CSV)'));
  }
  /* nome e e-mail só são pedidos ao servidor quando a lista é aberta */
  function pessoas(){
    const SIT={pagando:'Pagando',teste:'Teste liberado',gratis:'Grátis'},PL={equipe:'Time',pro:'Pro'},corpo=h('div',{'aria-live':'polite'});
    const e=dobra('pessoas','Donos das contas',conta(v.contas.agora,'conta','contas'),corpo);
    function desenha(){
      const busca=h('input.busca',{type:'search',placeholder:'Buscar nome ou e-mail','aria-label':'Buscar nome ou e-mail'}),ul=h('ul.pessoas');
      const limpo=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
      const apps={nowfind:'NowFind',library:'Library',study:'Study',sem:'Origem não registrada'};
      const origem=p=>Object.hasOwn(apps,p.origem)?p.origem:'sem';
      const filtro=h('select.busca',{'aria-label':'Aplicativo de cadastro'},
        h('option',{value:''},'Todos os aplicativos'),
        Object.entries(apps).map(([id,nome])=>h('option',{value:id},nome+' ('+lista.filter(p=>origem(p)===id).length+')')));
      const pinta=()=>{
        const q=limpo(busca.value);
        const r=lista.filter(p=>(!filtro.value||origem(p)===filtro.value)&&limpo(p.nome+' '+p.email).includes(q));
        ul.replaceChildren(...(r.length?r.map(p=>h('li',h('div',h('b',p.nome||'Sem nome'),h('span',p.email),h('span',origem(p)==='sem'?apps.sem:'Cadastro pelo '+apps[origem(p)])),h('em.'+p.situacao,SIT[p.situacao]+(PL[p.plano]?', '+PL[p.plano]:'')))):[h('li',h('span','Nenhuma conta encontrada com esses filtros.'))]))};
      busca.oninput=pinta; filtro.onchange=pinta; pinta(); corpo.replaceChildren(...(v.contas.agora>lista.length?[h('p','Filtro e contagens referentes às '+num(lista.length)+' contas mais recentes.')]:[]),filtro,...(lista.length>8?[busca]:[]),ul,h('p','Aparecem só os dados do cadastro. O que cada pessoa guarda no app continua privado.'));
    }
    async function abre(){
      if(lista)return desenha();
      corpo.replaceChildren(h('p','Carregando…'));
      try{lista=await buscarDonos();desenha()}catch{corpo.replaceChildren(h('p','Não foi possível carregar a lista agora.'),h('button',{onclick:abre},'Tentar de novo'))}
    }
    e.addEventListener('toggle',()=>{if(e.open)abre()}); if(e.open)abre();
    return e;
  }
  function uso(){
    const a=v.apps;
    return dobra('uso','Uso dos apps',a.abertas!=null?num(a.abertas)+' de '+num(v.contas.agora)+' com a conta aberta':'',h('dl.soma',
      a.abertas!=null&&linha('Com a conta aberta em algum aparelho',a.abertas),a.salvaram!=null&&linha('Salvaram algo no NowFind em 7 dias',a.salvaram),a.espacos!=null&&linha('Espaços compartilhados',a.espacos),
      a.library!=null&&linha('Usam o Library',num(a.library)+' ('+conta(a.livros,'livro','livros')+')'),a.study!=null&&linha('Usam o Study',a.study),a.grupos!=null&&linha('Grupos de estudo',a.grupos)));
  }
  function rotina(){
    const fora=(t,u)=>h('a',{href:u,target:'_blank',rel:'noopener noreferrer'},t);
    return dobra('rotina','Rotina e atalhos','',h('div.links',fora('Asaas','https://www.asaas.com/'),fora('Cloudflare','https://dash.cloudflare.com/'),fora('Resend','https://resend.com/emails'),fora('Library','/library/'),fora('Study','/study/'),fora('Página de entrada','/?site')),
      (d.rotina||[]).map(r=>[h('h4',r[0]),h('p',r[1])]));
  }
  return {mostrar};
})();
