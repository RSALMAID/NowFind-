/* AJUSTES 66 - tema NowFind Noite: menu lateral, próximos eventos e cartões de números na tela inicial */
(function(){
  var SVG = 'http://www.w3.org/2000/svg';
  var ICONES = {
    cal: '<rect x="3" y="4.5" width="18" height="16" rx="3"/><path d="M8 3v3M16 3v3M3 10h18"/>',
    tar: '<rect x="4" y="3.5" width="16" height="17" rx="3"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
    proj: '<rect x="3.5" y="4" width="17" height="16" rx="3"/><path d="M9 4v16M15 4v9"/>',
    esp: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
    busca: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    cfg: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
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
  var CORES = ['#4F5FFF', '#8B5CF6', '#22C55E', '#8B5CF6', '#06B6D4'];

  var menu = null, proximos = null, stats = null;

  function entrar(tipo, tela){
    try { abrirAmbientePelaHome(tipo); } catch (e) { return; }
    if (tela) setTimeout(function(){ try { trocarTela(tela); } catch (e) {} }, 250);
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
    box.style.top = Math.round(r.top) + 'px'; box.style.left = Math.round(r.right + 8) + 'px';
    document.body.appendChild(box);
    setTimeout(function(){ document.addEventListener('click', function f(ev){ if (!box.contains(ev.target)){ fecharEscolha(); document.removeEventListener('click', f); } }); }, 0);
  }

  function montarMenu(){
    if (menu) return;
    menu = mk('div', null); menu.id = 'nnMenu'; menu.setAttribute('role', 'navigation'); menu.setAttribute('aria-label', 'Menu principal');
    var logo = mk('div', 'nn-logo');
    var im = document.createElement('img'); im.src = '/assets/brand/nowfind-wordmark.svg'; im.alt = 'NowFind'; logo.appendChild(im);
    menu.appendChild(logo);
    var itens = [
      ['cal', 'Calendário', function(){ var c = document.querySelector('.home-calendario-card'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, true],
      ['tar', 'Tarefas', function(e){ escolher(e.currentTarget, 'hoje'); }],
      ['proj', 'Projetos', function(e){ escolher(e.currentTarget, 'projetos'); }],
      ['esp', 'Espaços', function(){ entrar('compartilhado'); }],
      ['busca', 'Busca', function(){ var i = document.querySelector('.nf-busca input'); if (i) i.focus(); }],
      ['cfg', 'Configurações', function(){ var b = document.getElementById('btnConfigHome'); if (b) b.click(); }]
    ];
    itens.forEach(function(it){
      var b = mk('button', 'nn-item' + (it[3] ? ' on' : '')); b.type = 'button';
      b.appendChild(ico(it[0])); b.appendChild(mk('span', null, it[1]));
      b.addEventListener('click', it[2]);
      menu.appendChild(b);
    });
    var promo = mk('div', 'nn-promo');
    promo.appendChild(mk('b', null, 'Seu foco, nossa missão.'));
    promo.appendChild(mk('span', null, 'Encontre. Organize. Conquiste mais.'));
    var pb = mk('button', null, 'Saiba mais →'); pb.type = 'button';
    pb.addEventListener('click', function(){ var b = document.getElementById('btnConfigHome'); if (b) b.click(); });
    promo.appendChild(pb);
    menu.appendChild(promo);
    var u = mk('div', 'nn-user'); u.id = 'nnUser';
    u.appendChild(mk('span', 'nn-av', 'R'));
    var tx = mk('div'); tx.appendChild(mk('b', null, 'Você')); tx.appendChild(mk('small', null, 'nowfind.dev'));
    u.appendChild(tx);
    menu.appendChild(u);
    document.body.appendChild(menu);
  }

  function nomeUsuario(){
    try { var n = (typeof homePrimeiroNome === 'function') ? homePrimeiroNome() : ''; return n || ''; } catch (e) { return ''; }
  }

  function montarCards(){
    var lateral = document.querySelector('#view-home .home-coluna-lateral');
    if (lateral && !proximos){
      proximos = mk('section', 'home-card'); proximos.id = 'nnProximos';
      var agenda = lateral.querySelector('.home-agenda');
      if (agenda) lateral.insertBefore(proximos, agenda); else lateral.appendChild(proximos);
    }
    var grade = document.querySelector('#view-home .home-grade-principal');
    if (grade && !stats){
      stats = mk('div', null); stats.id = 'nnStats';
      grade.parentNode.insertBefore(stats, grade.nextSibling);
    }
  }

  function dataCurta(d){
    var s = d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', '').replace(',', '');
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function pintar(){
    var familia = document.body.classList.contains('tema-noite') || document.body.classList.contains('tema-nowfind');
    if (!familia) return;
    montarMenu(); montarCards();
    var nome = nomeUsuario();
    var us = document.getElementById('nnUser');
    if (us && nome && us.getAttribute('data-n') !== nome){ us.setAttribute('data-n', nome); us.querySelector('b').textContent = nome; us.querySelector('.nn-av').textContent = nome.charAt(0).toUpperCase(); }

    var evs = (typeof homeEventos !== 'undefined' ? homeEventos : []).filter(function(e){ return !isNaN(new Date(e.inicio).getTime()); });
    var zero = new Date(); zero.setHours(0, 0, 0, 0);
    if (proximos){
      var lista = evs.filter(function(e){ return new Date(e.fim || e.inicio) >= new Date() || new Date(e.inicio) >= zero; })
        .sort(function(a, b){ return new Date(a.inicio) - new Date(b.inicio); }).slice(0, 3);
      var chave = lista.map(function(e){ return (e.id || '') + e.inicio + (e.titulo || ''); }).join('|');
      if (proximos.getAttribute('data-k') !== chave){
        proximos.setAttribute('data-k', chave);
        proximos.textContent = '';
        proximos.appendChild(mk('h2', null, 'Próximos Eventos'));
        if (!lista.length) proximos.appendChild(mk('div', 'nn-vazio', 'Nenhum evento à vista. Use "+ Evento" para marcar.'));
        lista.forEach(function(e, k){
          var d = new Date(e.inicio), linha = mk('div', 'nn-ev');
          var cor = mk('i', 'nn-cor'); cor.style.setProperty('--c', CORES[k % CORES.length]); linha.appendChild(cor);
          var tx = mk('div');
          var quando = Number(e.dia_inteiro) ? 'Dia todo' : d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
          tx.appendChild(mk('small', null, dataCurta(d) + ' • ' + quando));
          tx.appendChild(mk('b', null, e.titulo || e.title || 'Evento'));
          linha.appendChild(tx);
          proximos.appendChild(linha);
        });
      }
    }
    if (stats){
      var itens = (typeof dados !== 'undefined' && dados.itens) ? dados.itens.length : 0;
      var projs = (typeof dados !== 'undefined' && dados.projetos) ? dados.projetos.filter(function(p){ return !p.arquivado; }).length : 0;
      var mes = new Date();
      var doMes = evs.filter(function(e){ var d = new Date(e.inicio); return d.getMonth() === mes.getMonth() && d.getFullYear() === mes.getFullYear(); }).length;
      var k = [itens, doMes, projs].join(',');
      if (stats.getAttribute('data-k') !== k){
        stats.setAttribute('data-k', k);
        stats.textContent = '';
        [['check', '#6C5CE7', itens, 'Tarefas no total'], ['cal', '#2563EB', doMes, 'Eventos este mês'], ['alvo', '#10B981', projs, 'Projetos ativos']].forEach(function(c){
          var card = mk('div', 'nn-st');
          var ic = mk('span', 'nn-ic'); ic.style.setProperty('--c', c[1]); ic.appendChild(ico(c[0])); card.appendChild(ic);
          var tx = mk('div'); tx.appendChild(mk('strong', null, String(c[2]))); tx.appendChild(mk('span', null, c[3]));
          card.appendChild(tx);
          stats.appendChild(card);
        });
      }
    }
  }
  setInterval(function(){ try { pintar(); } catch (e) {} }, 700);
})();
