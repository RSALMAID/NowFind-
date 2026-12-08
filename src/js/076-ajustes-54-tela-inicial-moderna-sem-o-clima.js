/* ===== AJUSTES 54 - TELA INICIAL MODERNA (sem o clima) ===== */
(function () {
  if (window.NFHome || !document.getElementById('view-home')) return;
  window.NFHome = true;
  var estilo = document.createElement('style');
  estilo.id = 'nfEstiloHome';
  estilo.textContent = [
    '.home-clima{display:none!important}',
    '.home-coluna-lateral{display:flex;flex-direction:column;gap:16px}',
    /* faixa principal */
    '#view-home .home-cabecalho{position:relative;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:14px 22px;align-items:center;padding:26px 28px;margin:0 0 16px;border-radius:28px;color:var(--on-acento,#fff);background:var(--grad-acento,linear-gradient(135deg,#4F46E5,#2F5BFF));box-shadow:0 20px 48px rgba(0,0,0,.28);overflow:hidden}',
    '#view-home .home-cabecalho::before{content:"";position:absolute;right:-70px;top:-90px;width:300px;height:300px;border-radius:50%;background:rgba(255,255,255,.12);pointer-events:none}',
    '#view-home .home-cabecalho::after{content:"";position:absolute;right:120px;bottom:-120px;width:240px;height:240px;border-radius:50%;background:rgba(255,255,255,.08);pointer-events:none}',
    '#view-home .home-saudacao,#view-home .home-cab-acoes,#view-home .nf-hero-linha{position:relative;z-index:1}',
    '#view-home .home-saudacao small,#view-home .home-saudacao h1,#view-home .home-saudacao p{color:inherit}',
    '#view-home .home-saudacao small{opacity:.8;letter-spacing:1.5px}',
    '#view-home .home-saudacao p{opacity:.92}',
    '#view-home .home-cab-acoes{display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end}',
    '#view-home .home-cab-acoes button{display:inline-flex;align-items:center;gap:7px;padding:10px 16px;border-radius:14px;color:inherit;background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.38);font-weight:700;box-shadow:none;backdrop-filter:blur(6px)}',
    '#view-home .home-cab-acoes button.btn-prim{background:#fff;color:#14172B;border-color:#fff}',
    '#view-home .home-cab-acoes button svg{width:17px;height:17px;flex:none}',
    '.nf-hero-linha{grid-column:1/-1;display:flex;gap:10px;flex-wrap:wrap;align-items:stretch}',
    '.nf-hero-chip{display:inline-flex;align-items:center;gap:8px;padding:9px 15px;border-radius:999px;background:rgba(255,255,255,.2);border:1px solid rgba(255,255,255,.3);font-weight:700;font-size:13px}',
    '.nf-hero-chip b{font-size:17px}',
    '.nf-hero-chip.nf-alerta{background:rgba(229,32,46,.9);border-color:transparent}',
    /* atalhos para os ambientes */
    '#view-home .home-ambientes{grid-template-columns:repeat(auto-fit,minmax(190px,1fr))!important}',
    '#view-home .home-ambiente{padding:12px 14px;border-radius:20px;box-shadow:0 6px 18px rgba(0,0,0,.1)}',
    '#view-home .home-ambiente:hover{transform:translateY(-2px)}',
    '#view-home .home-amb-texto>span{display:none}',
    '#view-home .home-amb-seta{opacity:.45}',
    /* cartões */
    '#view-home .home-card{border-radius:26px;box-shadow:0 12px 34px rgba(0,0,0,.14)}',
    '#view-home .home-card-topo{background:transparent!important;border-bottom:1px solid var(--borda,rgba(127,127,127,.25))}',
    /* próximo compromisso */
    '.nf-prox{padding:20px 22px;position:relative;overflow:hidden}',
    '.nf-prox small{display:block;font-size:10.5px;font-weight:800;letter-spacing:1.4px;opacity:.65}',
    '.nf-prox h3{margin:6px 0 4px;font-size:20px;line-height:1.25}',
    '.nf-prox .nf-prox-qdo{font-size:14px;opacity:.85}',
    '.nf-prox .nf-prox-cont{display:inline-block;margin-top:10px;padding:5px 13px;border-radius:999px;font-weight:800;font-size:13px;background:var(--grad-acento,var(--azul,#2F5BFF));color:var(--on-acento,#fff)}',
    /* iPhone: o app já põe uma engrenagem no botão; aqui ficam só um ícone, sem duplicar e sem texto */
    '@media (max-width:760px){',
    '#view-home .home-cabecalho{grid-template-columns:1fr;padding:20px}',
    '#view-home .home-cab-acoes{justify-content:flex-start;flex-wrap:nowrap}',
    'body.home-aberta #view-home #btnConfigHome{width:44px!important;height:44px!important;padding:0!important;justify-content:center!important;border-radius:14px!important;font-size:0!important}',
    'body.home-aberta #view-home #btnConfigHome::before{content:none!important;display:none!important}',
    'body.home-aberta #view-home #btnConfigHome span{display:none!important}',
    'body.home-aberta #view-home #btnConfigHome svg{width:20px;height:20px}',
    '}'
  ].join('\n');
  document.head.appendChild(estilo);

  function svg(c) { return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + c + '</svg>'; }
  var ICO = {
    engrenagem: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.9l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.9-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.9.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.9 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.9l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.9.3h0a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.9-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.9v0a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>'),
    mais: svg('<path d="M12 5v14M5 12h14"/>')
  };
  var cab = document.querySelector('#view-home .home-cabecalho');
  var acoes = cab && cab.querySelector('.home-cab-acoes');
  if (!cab || !acoes) return;
  /* ícones no lugar dos emojis */
  var bCfg = document.getElementById('btnConfigHome');
  if (bCfg) bCfg.innerHTML = ICO.engrenagem + '<span>Configurações</span>';
  var bNovo = document.getElementById('btnNovoEventoHome');
  if (bNovo) bNovo.innerHTML = ICO.mais + '<span>Evento</span>';
  var linha = document.createElement('div'); linha.className = 'nf-hero-linha'; linha.id = 'nfHeroResumo';
  cab.appendChild(linha);
  var aside = document.querySelector('.home-coluna-lateral');
  var prox = null;
  if (aside) {
    prox = document.createElement('section'); prox.className = 'home-card nf-prox'; prox.id = 'nfProximo';
    aside.insertBefore(prox, aside.firstChild);
  }

  function fmtHora(d) { return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function mesmoDia(a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
  function cont(ms) {
    var m = Math.round(ms / 60000);
    if (m <= 0) return 'agora';
    if (m < 60) return 'em ' + m + ' min';
    var hh = Math.floor(m / 60), mm = m % 60;
    if (hh < 24) return 'em ' + hh + ' h' + (mm ? ' ' + mm + ' min' : '');
    return 'em ' + Math.round(hh / 24) + (Math.round(hh / 24) === 1 ? ' dia' : ' dias');
  }
  function tituloDe(ev) { return ev._proj && ev._proj.rotulo ? ev._proj.rotulo + ' · ' + ev.titulo : ev.titulo; }
  function contagens() {
    var hoje = new Date(), n = { eventos: 0, prazos: 0, atrasadas: 0 };
    (typeof homeEventos !== 'undefined' ? homeEventos : []).forEach(function (ev) {
      var i = new Date(ev.inicio), f = new Date(ev.fim);
      if (isNaN(i.getTime()) || isNaN(f.getTime())) return;
      var iniDia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()), fimDia = new Date(iniDia.getTime() + 86400000 - 1);
      if (i <= fimDia && f >= iniDia) n.eventos++;
    });
    var ymd = hoje.getFullYear() + '-' + ('0' + (hoje.getMonth() + 1)).slice(-2) + '-' + ('0' + hoje.getDate()).slice(-2);
    try {
      (dados.itens || []).forEach(function (i) {
        var p = String(i.prazo || '').slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(p) || i.status === 'validado' || i.status === 'realizado') return;
        if (p === ymd) n.prazos++; else if (p < ymd) n.atrasadas++;
      });
    } catch (e) {}
    return n;
  }
  function chip(html, cls) { var c = document.createElement('span'); c.className = 'nf-hero-chip' + (cls ? ' ' + cls : ''); c.innerHTML = html; return c; }
  function pintarHero() {
    var n = contagens();
    linha.textContent = '';
    linha.appendChild(chip('<b>' + n.eventos + '</b> ' + (n.eventos === 1 ? 'compromisso hoje' : 'compromissos hoje')));
    linha.appendChild(chip('<b>' + n.prazos + '</b> ' + (n.prazos === 1 ? 'prazo hoje' : 'prazos hoje')));
    if (n.atrasadas) linha.appendChild(chip('<b>' + n.atrasadas + '</b> ' + (n.atrasadas === 1 ? 'tarefa atrasada' : 'tarefas atrasadas'), 'nf-alerta'));
  }
  function pintarProximo() {
    if (!prox) return;
    var agora = new Date();
    var lista = (typeof homeEventos !== 'undefined' ? homeEventos : []).filter(function (ev) {
      return !Number(ev.dia_inteiro) && new Date(ev.fim) > agora && !isNaN(new Date(ev.inicio).getTime());
    }).sort(function (a, b) { return new Date(a.inicio) - new Date(b.inicio); });
    var ev = lista[0];
    prox.textContent = '';
    var peq = document.createElement('small'); peq.textContent = 'PRÓXIMO COMPROMISSO'; prox.appendChild(peq);
    var t = document.createElement('h3');
    if (!ev) {
      t.textContent = 'Nada marcado por enquanto'; prox.appendChild(t);
      var q0 = document.createElement('div'); q0.className = 'nf-prox-qdo'; q0.textContent = 'Use "+ Evento" para marcar o próximo compromisso.'; prox.appendChild(q0);
    } else {
      var ini = new Date(ev.inicio), fim = new Date(ev.fim), rolando = ini <= agora;
      t.textContent = tituloDe(ev); prox.appendChild(t);
      var q = document.createElement('div'); q.className = 'nf-prox-qdo';
      var dia = mesmoDia(ini, agora) ? 'hoje' : (mesmoDia(ini, new Date(agora.getTime() + 86400000)) ? 'amanhã' : ini.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }));
      q.textContent = dia + ', ' + fmtHora(ini) + ' às ' + fmtHora(fim) + (ev.local ? ' · ' + ev.local : ''); prox.appendChild(q);
      var c = document.createElement('span'); c.className = 'nf-prox-cont'; c.textContent = rolando ? 'Acontecendo agora' : cont(ini - agora); prox.appendChild(c);
    }
  }
  function pintar() { try { pintarHero(); pintarProximo(); } catch (e) {} }
  /* atualiza quando os eventos mudam e a cada minuto */
  if (typeof renderizarAgendaHome === 'function') { var rBase = renderizarAgendaHome; renderizarAgendaHome = function () { var r = rBase.apply(this, arguments); pintar(); return r; }; }
  window.NFHomeAtualizar = pintar;
  setInterval(pintar, 60000);
  pintar();
})();
/* ===== AJUSTES 54 - FIM ===== */
