/* AJUSTES 66 - tema NowFind Noite: menu lateral, próximos eventos e cartões de números na tela inicial */
(function(){
  var SVG = 'http://www.w3.org/2000/svg';
  var ICONES = {
    cal: '<rect x="3" y="4.5" width="18" height="16" rx="3"/><path d="M8 3v3M16 3v3M3 10h18"/>',
    tar: '<rect x="4" y="3.5" width="16" height="17" rx="3"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
    proj: '<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM8 13h8M8 16h5"/>',
    esp: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2M16 5a3 3 0 0 1 0 6m2 3a4 4 0 0 1 3 4v2"/>',
    conhecimento: '<path d="M4 5v15m4-15v15m4-14 4 14m1-15 3 14"/>',
    entrada: '<path d="M3 13l3-7h12l3 7v6H3zm0 0h5l2 3h4l2-3h5"/>',
    relogio: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>',
    cfg: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    nota: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    dia: '<path d="m3 11 9-8 9 8v9H3zM10 20v-6h4v6"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    alvo: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>'
  };
  function ico(k){
    var s = document.createElementNS(SVG, 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = ICONES[k];
    return s;
  }
  function mk(tag, cls, txt){ var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }

  var menu = null;

  function entrar(tipo, tela){
    try { abrirAmbientePelaHome(tipo); } catch (e) { return; }
    if (tela && tela !== 'hoje') trocarTela(tela);
  }

  function fecharEscolha(){ var o = document.getElementById('nnEscolha'); if (o) o.remove(); }
  function escolher(botao, tela){
    var aberto = document.getElementById('nnEscolha');
    fecharEscolha();
    if (aberto && aberto.getAttribute('data-tela') === tela) return;
    var box = mk('div', null); box.id = 'nnEscolha'; box.setAttribute('data-tela', tela);
    box.appendChild(mk('small', null, 'Em qual ambiente?'));
    [['pessoal', 'Pessoal', '#8B5CF6'], ['profissional', 'Profissional', '#2F7DF6']].forEach(function(a){
      var b = mk('button', null); b.type = 'button';
      var d = mk('i'); d.style.background = a[2]; b.appendChild(d); b.appendChild(document.createTextNode(a[1]));
      b.addEventListener('click', function(){ fecharEscolha(); entrar(a[0], tela); });
      box.appendChild(b);
    });
    var r = botao.getBoundingClientRect();
    document.body.appendChild(box);
    var lado = Math.min(r.right + 8, window.innerWidth - box.offsetWidth - 8);
    var topo = Math.min(r.top, window.innerHeight - box.offsetHeight - 8);
    box.style.left = Math.max(8, Math.round(lado)) + 'px';
    box.style.top = Math.max(8, Math.round(topo)) + 'px';
    setTimeout(function(){ document.addEventListener('click', function f(ev){ if (!box.contains(ev.target)){ fecharEscolha(); document.removeEventListener('click', f); } }); }, 0);
  }

  function montarMenu(){
    if (menu) return;
    menu = mk('div', null); menu.id = 'nnMenu'; menu.setAttribute('role', 'navigation'); menu.setAttribute('aria-label', 'Menu principal');
    var logo = mk('div', 'nn-logo');
    var im = document.createElement('img'); im.src = '/assets/brand/nowfind-logo.svg'; im.alt = ''; logo.appendChild(im);
    var marca = mk('b',null,'Now');
    marca.appendChild(mk('span','nn-find','Find'));
    logo.appendChild(marca);
    menu.appendChild(logo);
    var itens = [
      ['dia', 'Visão geral', function(){ window.scrollTo({top:0}); }, true],
      ['dia', 'Meu dia', function(){ document.querySelector('.home-agenda').scrollIntoView({block:'start'}); }],
      ['cal', 'Agenda', function(){
        if (window.NowFindCalendario) window.NowFindCalendario.abrir('dia');
      }],
      ['tar', 'Tarefas', function(e){ escolher(e.currentTarget, 'hoje'); }],
      ['proj', 'Projetos', function(e){ escolher(e.currentTarget, 'projetos'); }],
      ['nota', 'Bloco de notas', function(){
        var notas = document.querySelector('#view-home .home-notas');
        if (notas) notas.scrollIntoView({block:'start'});
      }],
      ['conhecimento', 'Conhecimento', function(){ document.getElementById('btnAdicionarReferencia').click(); }],
      ['entrada', 'Caixa de entrada', function(e){ escolher(e.currentTarget, 'entrada'); }],
      ['esp', 'Equipes', function(){ entrar('compartilhado'); }],
      ['cfg', 'Configurações', function(){ var b = document.getElementById('btnConfigHome'); if (b) b.click(); }]
    ];
    itens.forEach(function(it){
      var b = mk('button', 'nn-item' + (it[3] ? ' on' : '')); b.type = 'button';
      if (it[3] || it[0] === 'cfg') b.setAttribute('data-desktop', '');
      b.dataset.nav = it[0];
      if (it[3]) b.setAttribute('aria-current','page');
      b.appendChild(ico(it[0])); b.appendChild(mk('span', null, it[1]));
      b.addEventListener('click', it[2]);
      menu.appendChild(b);
    });
    var tituloEspacos = mk('div','nn-esp-rot','Espaços de trabalho');
    var equipes = menu.querySelector('[data-nav="esp"]');
    menu.insertBefore(tituloEspacos,equipes);
    [['Pessoal','pessoal'],['Profissional','profissional']].forEach(function(par){
      var item = mk('button','nn-item',null);
      item.type = 'button';
      item.setAttribute('data-desktop','');
      item.appendChild(ico(par[1] === 'pessoal' ? 'dia' : 'proj'));
      item.appendChild(mk('span',null,par[0]));
      item.addEventListener('click',function(){ entrar(par[1],'hoje'); });
      menu.insertBefore(item,equipes);
    });
    var u = mk('div', 'nn-user'); u.id = 'nnUser';
    u.appendChild(mk('span', 'nn-av', 'R'));
    var tx = mk('div'); tx.appendChild(mk('b', null, 'Você')); tx.appendChild(mk('small', null, 'nowfind.dev'));
    u.appendChild(tx);
    menu.appendChild(u);
    var inicio = document.getElementById('view-home');
    inicio.insertBefore(menu, inicio.querySelector('.home-grade-principal'));
  }

  function montarLinhaTarefa(t, tag) {
    var linha = mk(tag, 'nf-home-prioridade');
    var titulo = t.texto || 'Tarefa sem título';
    var concluir = mk('button', 'nf-home-concluir');
    concluir.type = 'button';
    concluir.setAttribute('aria-label', 'Concluir: ' + titulo);
    concluir.addEventListener('click', function(){ mover(t.id, 'realizado'); });
    var editar = mk('button', 'nf-home-editar', titulo);
    editar.type = 'button';
    editar.addEventListener('click', function(){ abrirCaptura(t.id); });
    linha.append(concluir, editar);
    return linha;
  }

  function resumirOutrasTarefas(abertas, prioridades) {
    var lista = document.getElementById('nfHomeAbertas');
    var vazio = document.getElementById('nfHomeAbertasVazio');
    var idsPrioritarios = new Set(prioridades.map(function(t){ return t.id; }));
    var outras = abertas.filter(function(t){ return !idsPrioritarios.has(t.id); });
    outras.sort(function(a,b){
      return String(a.prazo || '9999').localeCompare(String(b.prazo || '9999'))
        || Number(b.status === 'andamento') - Number(a.status === 'andamento');
    });
    vazio.hidden = outras.length > 0;
    lista.replaceChildren();
    outras.slice(0, 3).forEach(function(t){
      var linha = montarLinhaTarefa(t, 'li');
      var estado = t.status === 'andamento' ? 'Em andamento'
        : t.status === 'aguardando' ? 'Aguardando' : 'Pendente';
      linha.appendChild(mk('small', null, estado));
      lista.appendChild(linha);
    });
  }

  function resumo() {
    var bloco = document.getElementById('nfHomeIndicadores');
    var lista = document.getElementById('nfHomePrioridades');
    if (!bloco || !lista) return;
    var itens = dados.itens || [];
    var hoje = new Date();
    var dia = hoje.getFullYear() + '-' + String(hoje.getMonth()+1).padStart(2,'0') + '-' + String(hoje.getDate()).padStart(2,'0');
    var abertas = itens.filter(function(t){ return t.status !== 'realizado' && t.status !== 'validado'; });
    var emCurso = abertas.filter(function(t){ return t.status === 'andamento'; }).length;
    var foco = abertas.filter(function(t){ return t.urgente || t.importante || (t.prazo && t.prazo <= dia); });
    foco.sort(function(a,b){
      return Number(!!b.urgente)-Number(!!a.urgente) || String(a.prazo || '9999').localeCompare(String(b.prazo || '9999'));
    });
    var indicadores = [['entrada','Tarefas pendentes',abertas.length-emCurso],['relogio','Em andamento',emCurso],['check','Concluídas',itens.length-abertas.length]];
    bloco.replaceChildren();
    indicadores.forEach(function(reg){
      var card = mk('div','nf-home-kpi');
      card.appendChild(ico(reg[0]));
      var texto = mk('div');
      texto.appendChild(mk('span',null,reg[1]));
      texto.appendChild(mk('strong',null,String(reg[2])));
      card.appendChild(texto);
      bloco.appendChild(card);
    });
    lista.replaceChildren();
    if (!foco.length) lista.appendChild(mk('p','nf-home-sem-prioridade','Nenhuma tarefa prioritária ou com prazo até hoje.'));
    var prioridades = foco.slice(0,4);
    prioridades.forEach(function(t){
      var linha = montarLinhaTarefa(t, 'div');
      if (t.prazo && t.prazo <= dia) linha.appendChild(mk('small','nf-home-prazo',t.prazo === dia ? 'Hoje' : 'Atrasada'));
      if (t.urgente || t.importante) linha.appendChild(mk('small','nf-home-alta','Alta'));
      lista.appendChild(linha);
    });
    resumirOutrasTarefas(abertas, prioridades);
  }

  function pintar(){
    if (!document.body.classList.contains('home-aberta')) return;
    var novo = !menu;
    montarMenu();
    if (novo) resumo();
    var nome = homePrimeiroNome();
    var us = document.getElementById('nnUser');
    if (us && nome && us.getAttribute('data-n') !== nome){
      us.setAttribute('data-n',nome);
      us.querySelector('b').textContent = nome;
      us.querySelector('.nn-av').textContent = nome.charAt(0).toUpperCase();
    }
  }
  var renderizarHomeBase = renderizar;
  renderizar = function(){
    var resultado = renderizarHomeBase.apply(this,arguments);
    if (document.body.classList.contains('home-aberta')) { montarMenu(); resumo(); }
    return resultado;
  };
  document.getElementById('nfNovaTarefaHome').addEventListener('click',function(){ abrirCaptura(); });
  document.getElementById('nfMesCompleto').addEventListener('click',function(){
    if (window.NowFindCalendario) window.NowFindCalendario.abrir({modo:'mes',ref:homeMesExibido});
  });
  document.getElementById('nfSugestoesHome').addEventListener('click',function(){
    if (window.NFAssistenteFlutuante) window.NFAssistenteFlutuante.abrir(true);
  });
  pintar();
  document.addEventListener('nf:tela', pintar);
})();
