/* Notas privadas da conta. O destino é escolhido ao criar uma tarefa avulsa. */
(function(){
  const cores=['#FFE27A','#FFB3CF','#B5EBC4','#B3D8FF','#D9C6FF','#FFCFA3'];
  const nomes=['Amarelo','Rosa','Verde','Azul','Lilás','Laranja'];
  const desenhos={
    nota:'M4 4h16v10l-6 6H4z M14 20v-6h6 M8 9h8M8 13h4',
    olho:'M2 12Q12 -3 22 12Q12 27 2 12Z M15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0',
    cor:'M12 3a9 9 0 1 0 0 18c4 0-2-6 3-6h2a5 5 0 0 0 4-5c0-4-5-7-9-7Z M7 11h.1 M11 7h.1 M16 9h.1',
    fechar:'M6 6l12 12M18 6 6 18'
  };
  function acao(nome,icone,fn){
    const b=el('button'); b.type='button';b.title=nome;b.setAttribute('aria-label',nome);
    if(icone)b.innerHTML='<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="'+desenhos[icone]+'"/></svg>';
    else b.textContent=nome;
    b.onclick=fn;
    return b;
  }
  const camada=el('div');camada.id='nfAdesivos';
  const barra=el('div');barra.id='nfAtalhosNotas';
  const olho=acao('Ocultar notas','olho',()=>{ocultar(!camada.hidden);});
  const nova=acao('Nova nota','nota',criar);
  nova.append(el('span',null,'Nova nota'));
  barra.append(olho,nova);
  $('app').append(camada,barra);
  const notas=()=>dados.adesivos||(dados.adesivos=[]);
  const atual=id=>notas().find(n=>n.id===id);
  function ocultar(sim){
    camada.hidden=sim;
    localStorage.setItem(chaveDados()+'_notasOcultas',sim?'1':'0');
    olho.title=sim?'Mostrar notas':'Ocultar notas';
    olho.setAttribute('aria-label',olho.title);
    olho.setAttribute('aria-expanded',String(!sim));
  }
  function criar(){
    if(!usuario)return;
    const n=notas().length;
    const item={id:novoId('adesivo'),texto:'',cor:n%cores.length,x:.82-(n%4)*.09,y:.22+(n%5)*.11,criadoEm:agora()};
    notas().push(item);
    salvarDados();ocultar(false);desenhar();
    camada.lastElementChild.querySelector('textarea').focus();
  }
  function posicionar(card,n){
    const w=Math.max(0,innerWidth-card.offsetWidth-20),h=Math.max(0,innerHeight-card.offsetHeight-20);
    card.style.left=10+Math.round(w*n.x)+'px';
    card.style.top=10+Math.round(h*n.y)+'px';
  }
  let z=0;
  function montar(id){
    const card=el('section','nf-adesivo');
    card.dataset.id=id;
    const cab=el('div','nf-adesivo-cab'), paleta=el('div','nf-adesivo-cores');
    const texto=el('textarea');
    texto.placeholder='Anote uma ideia…';texto.maxLength=4000;
    texto.setAttribute('aria-label','Texto da nota');
    texto.oninput=()=>{
      const n=atual(id);if(!n)return;
      n.texto=texto.value;n.atualizadoEm=agora();salvarDados();
    };
    paleta.hidden=true;
    cores.forEach((cor,i)=>{
      const b=acao(nomes[i],null,()=>{
        atual(id).cor=i;salvarDados();paleta.hidden=true;desenhar();
      });
      b.style.background=cor;b.textContent='';paleta.append(b);
    });
    function remover(){
      dados.adesivos=notas().filter(n=>n.id!==id);
      salvarDados();desenhar();
    }
    cab.append(el('span',null,'⠿  Nota'),acao('Cor da nota','cor',()=>{paleta.hidden=!paleta.hidden;posicionar(card,atual(id));}),
      acao('Excluir nota','fechar',()=>{if(!texto.value.trim()||confirm('Excluir esta nota?'))remover();}));
    const rodape=el('div','nf-adesivo-rodape');
    const destino=el('select');destino.setAttribute('aria-label','Destino da nota');
    destino.add(new Option('Pessoal','pessoal'));destino.add(new Option('Profissional','profissional'));
    destino.value=ambiente==='profissional'?'profissional':'pessoal';
    rodape.append(destino,acao('Criar tarefa',null,()=>{
      if(!texto.value.trim()){texto.focus();return;}
      incluir(texto.value,destino.value);
      remover();
      renderizar();
      toast('Tarefa criada em '+destino.selectedOptions[0].text+' › Avulsas.',false);
    }));
    card.append(cab,paleta,texto,rodape);
    card.onfocusin=card.onpointerdown=()=>{card.style.zIndex=String(++z);};
    cab.onpointerdown=e=>{
      if(e.target.closest('button')||e.button!==0)return;
      const dx=e.clientX-card.offsetLeft,dy=e.clientY-card.offsetTop;
      cab.setPointerCapture(e.pointerId);
      cab.onpointermove=m=>{
        if(m.pointerId!==e.pointerId)return;
        const n=atual(id);if(!n)return;
        const frac=(px,livre)=>Math.max(0,Math.min(1,(px-10)/Math.max(1,livre-20)));
        n.x=frac(m.clientX-dx,innerWidth-card.offsetWidth);
        n.y=frac(m.clientY-dy,innerHeight-card.offsetHeight);
        posicionar(card,n);
      };
      cab.onlostpointercapture=()=>{cab.onpointermove=null;salvarDados();};
    };
    return card;
  }
  function desenhar(){
    if(!usuario)return;
    const itens=notas();
    olho.hidden=!itens.length;
    const mapa=new Map(Array.from(camada.children,c=>[c.dataset.id,c]));
    itens.forEach(n=>{
      const card=mapa.get(n.id)||montar(n.id);
      mapa.delete(n.id);
      if(!card.parentNode)camada.append(card);
      card.style.background=cores[n.cor]||cores[0];
      const txt=card.querySelector('textarea');
      if(document.activeElement!==txt)txt.value=n.texto;
      if(!camada.hidden)posicionar(card,n);
    });
    mapa.forEach(c=>c.remove());
  }
  olho.addEventListener('click',desenhar);
  window.addEventListener('resize',desenhar);
  function incluir(texto,tipo){
    dados.itens.unshift({id:novoId('t'),texto:texto.trim(),tipo,projetoId:null,origem:'texto',status:'afazer',prioridade:'geral',urgente:false,importante:false,prazo:null,criadoEm:agora()});
  }
  function atualizar(){
    if(!usuario)return;
    ocultar(localStorage.getItem(chaveDados()+'_notasOcultas')==='1');
    desenhar();
  }
  const antes=renderizar;
  renderizar=function(){antes.apply(this,arguments);atualizar();};
  atualizar();
})();
