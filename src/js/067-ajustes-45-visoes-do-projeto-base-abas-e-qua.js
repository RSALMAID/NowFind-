/* ===== AJUSTES 45 - VISÕES DO PROJETO: BASE, ABAS E QUADRO COM COLUNAS E LIMITE (WIP) ===== */
(function () {
  if (window.NFV || typeof STATUS_ESP === 'undefined' || typeof renderProjeto !== 'function' || !document.getElementById('abasProj')) return;

  var PADRAO = STATUS_ESP.map(function (s) { return [s[0], s[1], s[2]]; });
  var NFV = window.NFV = { versao: 1 };

  /* ---------- utilidades compartilhadas pelas visões ---------- */
  function h(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function data(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  }
  function soma(d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; }
  function dif(a, b) { return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000); }
  function hojeD() { var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function fmt(s) { var d = data(s); return d ? pad(d.getDate()) + '/' + pad(d.getMonth() + 1) : ''; }
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var DIAS_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  function svg(corpo) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + corpo + '</svg>';
  }
  var ICO = {
    quadro: svg('<rect x="3.5" y="4" width="5" height="16" rx="1.6"/><rect x="10.5" y="4" width="5" height="10" rx="1.6"/><rect x="17.5" y="4" width="3" height="13" rx="1.4"/>'),
    lista: svg('<path d="M8 6.5h12M8 12h12M8 17.5h12"/><path d="M4 6.5h.01M4 12h.01M4 17.5h.01" stroke-width="2.6"/>'),
    linha: svg('<rect x="3.5" y="5" width="9" height="3.6" rx="1.4"/><rect x="8" y="10.2" width="11" height="3.6" rx="1.4"/><rect x="5.5" y="15.4" width="7.5" height="3.6" rx="1.4"/>'),
    cal: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
    painel: svg('<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>'),
    detalhes: svg('<path d="M14 3H7.5A2.5 2.5 0 0 0 5 5.5v13A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>'),
    ref: svg('<path d="M20.2 11.3l-8.1 8.1a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4l7.9-7.9"/>'),
    colunas: svg('<path d="M4 7h16M4 12h16M4 17h10"/><circle cx="18" cy="17" r="2.2"/>'),
    x: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
    mais: svg('<path d="M12 5v14M5 12h14"/>'),
    esq: svg('<path d="M14.5 6l-6 6 6 6"/>'),
    dir: svg('<path d="M9.5 6l6 6-6 6"/>'),
    lixo: svg('<path d="M4 7h16"/><path d="M9 7V4.5h6V7"/><path d="M6.5 7l1 13h9l1-13"/><path d="M10 11v5M14 11v5"/>'),
    alca: svg('<circle cx="9" cy="6.5" r="1.1" fill="currentColor"/><circle cx="15" cy="6.5" r="1.1" fill="currentColor"/><circle cx="9" cy="12" r="1.1" fill="currentColor"/><circle cx="15" cy="12" r="1.1" fill="currentColor"/><circle cx="9" cy="17.5" r="1.1" fill="currentColor"/><circle cx="15" cy="17.5" r="1.1" fill="currentColor"/>'),
    elo: svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
    losango: svg('<path d="M12 3.5l8 8.5-8 8.5L4 12z"/>'),
    pessoas: svg('<circle cx="9" cy="8.5" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><circle cx="17" cy="9.5" r="2.4"/><path d="M16.5 14.6c2.6.1 4.5 1.9 4.5 4.4"/>'),
    filtro: svg('<path d="M4 5h16l-6 7.5V19l-4-2v-4.5z"/>'),
    ok: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    aviso: svg('<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17.5h.01"/>')
  };
  NFV.u = { h: h, pad: pad, ymd: ymd, data: data, soma: soma, dif: dif, hoje: hojeD, fmt: fmt, ICO: ICO, svg: svg, MESES: MESES, MESES_CURTOS: MESES_CURTOS, DIAS_CURTOS: DIAS_CURTOS };

  function ehLocal() { return typeof modoLocal === 'function' && modoLocal(); }
  NFV.ehLocal = ehLocal;
  function pidAberto() { return (typeof projEspAberto !== 'undefined') ? projEspAberto : null; }
  NFV.pid = pidAberto;
  function regDe(pid) { return typeof projEsp !== 'undefined' ? projEsp[pid] : null; }

  /* ---------- camada de dados: o mesmo código serve ao Pessoal, Profissional e Compartilhado ---------- */
  NFV.tarefas = function (pid) {
    var r = regDe(pid);
    return r ? r.dados.tarefas : [];
  };
  NFV.nomeProjeto = function (pid) {
    var r = regDe(pid);
    return r ? nomeProj(pid, r.dados) : '';
  };
  NFV.membros = function () {
    return (typeof espMembros !== 'undefined' && !ehLocal()) ? espMembros : [];
  };
  function itemLocal(id) { return acharItem(id); }
  function aplicarLocal(item, m) {
    if (m.texto !== undefined) item.texto = m.texto;
    if (m.status !== undefined) item.status = m.status;
    if (m.prazo !== undefined) item.prazo = m.prazo;
    if (m.prioridade !== undefined) { item.urgente = m.prioridade === 'urgente'; item.importante = m.prioridade === 'importante'; }
    if (m.inicio !== undefined) item.inicio = m.inicio;
    if (m.deps !== undefined) item.deps = m.deps;
    if (m.marco !== undefined) item.marco = !!m.marco;
    if (m.ordem !== undefined) item.ordem = m.ordem;
    item.atualizadoEm = new Date().toISOString();
  }
  function aplicarNuvem(t, m) {
    Object.keys(m).forEach(function (k) { t[k] = m[k]; });
    t.atualizadoEm = new Date().toISOString();
  }
  /* ids: lista de tarefas; mudanca: {campo: valor} ou função(tarefa) que devolve o objeto de mudanças */
  NFV.editar = function (pid, ids, mudanca, semRender) {
    ids = Array.isArray(ids) ? ids : [ids];
    var local = ehLocal();
    ids.forEach(function (id) {
      var t = achaTarefa(pid, id);
      if (!t) return;
      var m = typeof mudanca === 'function' ? mudanca(t) : mudanca;
      if (!m) return;
      if (local) { var it = itemLocal(id); if (it) aplicarLocal(it, m); }
      else aplicarNuvem(t, m);
    });
    NFV.salvar(pid, semRender);
  };
  NFV.salvar = function (pid, semRender) {
    if (ehLocal()) {
      salvarDados();
      reconstruirLocal();
      if (!semRender) renderEsp();
    } else {
      var r = regDe(pid);
      if (r) r.dados.atualizadoEm = new Date().toISOString();
      if (!semRender) renderEsp();
      gravarProjEsp(pid);
    }
  };
  NFV.criar = function (pid, extra) {
    var id;
    var agoraISO = new Date().toISOString();
    extra = extra || {};
    if (ehLocal()) {
      id = String(Date.now()) + Math.floor(Math.random() * 1000);
      var it = { id: id, texto: extra.texto || 'Nova tarefa', tipo: ambiente, projetoId: pid === 'avulsas' ? null : pid, origem: 'texto', status: 'afazer', urgente: false, importante: false, prazo: null, criadoEm: agoraISO, atualizadoEm: agoraISO };
      aplicarLocal(it, extra);
      it.atualizadoEm = agoraISO;
      dados.itens.unshift(it);
    } else {
      var reg = regDe(pid);
      if (!reg) return null;
      id = novoId('t');
      var t = { id: id, texto: extra.texto || 'Nova tarefa', descricao: '', status: 'afazer', prazo: null, prioridade: 'geral', responsaveis: (typeof soMinhas !== 'undefined' && soMinhas) ? [meuId()] : [], criadoPor: meuId(), criadoEm: agoraISO, atualizadoEm: agoraISO };
      Object.keys(extra).forEach(function (k) { t[k] = extra[k]; });
      reg.dados.tarefas.push(t);
    }
    NFV.salvar(pid);
    return id;
  };
  NFV.excluir = function (pid, ids) {
    ids = Array.isArray(ids) ? ids : [ids];
    var mapa = {};
    ids.forEach(function (i) { mapa[i] = true; });
    function limparDeps(lista, aplicar) {
      lista.forEach(function (t) {
        var d = Array.isArray(t.deps) ? t.deps : [];
        if (d.some(function (x) { return mapa[x]; })) aplicar(t, d.filter(function (x) { return !mapa[x]; }));
      });
    }
    if (ehLocal()) {
      limparDeps(dados.itens, function (t, d) { t.deps = d; t.atualizadoEm = new Date().toISOString(); });
      dados.itens = dados.itens.filter(function (i) { return !mapa[i.id]; });
    } else {
      var reg = regDe(pid);
      if (!reg) return;
      limparDeps(reg.dados.tarefas, function (t, d) { t.deps = d; t.atualizadoEm = new Date().toISOString(); });
      reg.dados.tarefas = reg.dados.tarefas.filter(function (t) { return !mapa[t.id]; });
      reg.dados.removidas = (reg.dados.removidas || []).concat(ids);
    }
    NFV.salvar(pid);
  };
  /* dependências: ligar "pred" antes de "id" cria um ciclo? (pred já depende, direta ou indiretamente, de id) */
  NFV.criaCiclo = function (pid, id, pred) {
    if (id === pred) return true;
    var mapa = {};
    NFV.tarefas(pid).forEach(function (t) { mapa[t.id] = t; });
    var visto = {};
    function visita(x) {
      if (x === id) return true;
      if (visto[x]) return false;
      visto[x] = true;
      var t = mapa[x];
      var d = t && Array.isArray(t.deps) ? t.deps : [];
      for (var i = 0; i < d.length; i++) if (visita(d[i])) return true;
      return false;
    }
    return visita(pred);
  };
  /* "Sem projeto" e "projeto" aparecem no mesmo mecanismo */
  NFV.prioridadeDe = function (t) { return t.prioridade === 'urgente' || t.prioridade === 'importante' ? t.prioridade : 'geral'; };
  NFV.statusInfo = function (id) { return infoStatus(id); };

  /* as tarefas locais passam a levar os campos novos para as visões */
  var paraTarefaLocalBase = paraTarefaLocal;
  paraTarefaLocal = function (i) {
    var t = paraTarefaLocalBase(i);
    t.inicio = prazoValido(i.inicio) ? i.inicio : null;
    t.deps = Array.isArray(i.deps) ? i.deps.slice() : [];
    t.marco = !!i.marco;
    t.ordem = typeof i.ordem === 'number' ? i.ordem : null;
    return t;
  };
  /* na nuvem, a mesclagem de conflitos precisa guardar também a configuração das colunas */
  var mesclarBase = mesclarProjEsp;
  mesclarProjEsp = function (a, b) {
    var r = mesclarBase(a, b);
    var maisNovo = ((a.atualizadoEm || '') >= (b.atualizadoEm || '')) ? a : b;
    if (maisNovo.colunas) r.colunas = maisNovo.colunas;
    else if (a.colunas || b.colunas) r.colunas = a.colunas || b.colunas;
    return r;
  };

  /* ---------- botão "Organizar com IA" não faz sentido ao abrir uma tarefa existente ---------- */
  var abrirCapturaBase = abrirCaptura;
  abrirCaptura = function (id, pid) {
    abrirCapturaBase.apply(this, arguments);
    var b = document.getElementById('btnOrganizarIA');
    if (b) b.classList.toggle('oculto', !!(typeof editandoId !== 'undefined' && editandoId));
  };

  /* ---------- estilo comum ---------- */
  var estilo = document.createElement('style');
  estilo.id = 'nfEstiloVisoes';
  estilo.textContent = [
    '#abasProj{overflow-x:auto;flex-wrap:nowrap;scrollbar-width:none}',
    '#abasProj::-webkit-scrollbar{display:none}',
    '#abasProj button{flex:none;white-space:nowrap;display:inline-flex;align-items:center;gap:7px}',
    '#abasProj button svg{width:17px;height:17px;flex:none}',
    '#abasProj button em{font-size:10px;opacity:.7}',
    '.nf-v-barra{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 12px}',
    '.nf-v-barra .nf-v-esp{flex:1}',
    '.nf-v-btn{display:inline-flex;align-items:center;gap:6px;padding:8px 13px;border-radius:12px;border:1px solid var(--borda,#DDDDE8);background:var(--card,#fff);color:var(--tx,#14172B);font:inherit;font-size:13px;font-weight:700;cursor:pointer}',
    '.nf-v-btn svg{width:16px;height:16px}',
    '.nf-v-btn.nf-v-prim{background:var(--grad-acento,var(--azul,#2F5BFF));color:var(--on-acento,#fff);border-color:transparent}',
    '.nf-v-btn.nf-v-perigo{color:#D93A3A;border-color:#D93A3A}',
    '.nf-v-btn:disabled{opacity:.45;cursor:default}',
    '.nf-v-seg{display:inline-flex;padding:3px;gap:2px;border-radius:12px;background:rgba(127,127,127,.15)}',
    '.nf-v-seg button{padding:6px 12px;border:none;border-radius:9px;background:transparent;color:inherit;font:inherit;font-size:12.5px;font-weight:700;opacity:.75;cursor:pointer}',
    '.nf-v-seg button.nf-sel{background:var(--card,#fff);opacity:1;box-shadow:0 1px 4px rgba(0,0,0,.18)}',
    '.nf-v-modal{position:fixed;inset:0;z-index:100050;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(5,8,20,.6)}',
    '.nf-v-folha{width:100%;max-width:560px;max-height:92vh;overflow:auto;padding:20px;border-radius:22px;background:var(--card,#fff);color:var(--tx,#14172B);border:1px solid var(--borda,#E2E5F0);box-shadow:0 30px 80px rgba(0,0,0,.45)}',
    '.nf-v-folha h3{margin:0 0 4px;font-size:19px}',
    '.nf-v-folha .nf-dica{margin:0 0 14px;font-size:13px;opacity:.75;line-height:1.4}',
    '.nf-v-col-linha{display:grid;grid-template-columns:44px minmax(0,1fr) 92px 70px;gap:8px;align-items:center;margin:0 0 8px}',
    '.nf-v-col-linha.nf-cab{font-size:11px;font-weight:800;letter-spacing:.6px;text-transform:uppercase;opacity:.65;margin-bottom:4px}',
    '.nf-v-col-linha input[type=text],.nf-v-col-linha input[type=number]{width:100%;padding:9px 10px;border-radius:11px;border:1px solid var(--borda,#DDDDE8);background:transparent;color:inherit;font:inherit;font-size:14px}',
    '.nf-v-col-linha input[type=color]{width:40px;height:36px;padding:2px;border-radius:10px;border:1px solid var(--borda,#DDDDE8);background:transparent;cursor:pointer}',
    '.nf-v-col-linha .nf-mostrar{display:flex;align-items:center;justify-content:center;gap:6px;font-size:12px}',
    '.nf-v-acoes{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;margin-top:14px}',
    /* quadro: contador e limite de trabalho em andamento */
    '#aba-quadro .col-n.nf-wip{padding:2px 8px;border-radius:999px;background:rgba(127,127,127,.2);font-weight:800}',
    '#aba-quadro .col-n.nf-wip-cheia{background:#FFB300;color:#2b2100}',
    '#aba-quadro .col-n.nf-wip-estourou{background:#E5202E;color:#fff}',
    '#aba-quadro .col-esp.nf-wip-estourou{box-shadow:inset 0 0 0 2px #E5202E}',
    '.nf-v-aviso-wip{margin:0 0 10px;padding:9px 12px;border-radius:12px;border-left:4px solid #E5202E;background:rgba(229,32,46,.1);font-size:13px}',
    '.nf-v-ocultas{margin:0 0 10px;font-size:12px;opacity:.75}'
  ].join('\n');
  document.head.appendChild(estilo);

  /* ---------- abas com ícones e as visões novas ---------- */
  var abas = document.getElementById('abasProj');
  function rotuloAba(botao, icone, texto) {
    botao.innerHTML = icone;
    botao.appendChild(document.createTextNode(texto));
  }
  var bQuadro = abas.querySelector('[data-aba="quadro"]');
  var bLista = abas.querySelector('[data-aba="lista"]');
  var bPainel = abas.querySelector('[data-aba="painel"]');
  var bDet = abas.querySelector('[data-aba="detalhes"]');
  if (bQuadro) rotuloAba(bQuadro, ICO.quadro, 'Quadro');
  if (bLista) rotuloAba(bLista, ICO.lista, 'Lista');
  if (bPainel) rotuloAba(bPainel, ICO.painel, 'Painel');
  if (bDet) rotuloAba(bDet, ICO.detalhes, 'Detalhes');
  abas.querySelectorAll('button[disabled]').forEach(function (b) {
    var em = b.querySelector('em');
    var txt = (b.textContent || '').replace(/em breve/, '').replace(/^[^\p{L}]+/u, '').trim();
    var ia = b.querySelector('.ico-ia');
    b.innerHTML = ia ? ia.outerHTML : ICO.ref;
    b.appendChild(document.createTextNode(txt + ' '));
    if (em) b.appendChild(em);
  });
  /* qualquer outro botão da barra que ainda use emoji (ex.: "Arquivos do projeto", criado depois) */
  function padronizarAbas() {
    abas.querySelectorAll('button').forEach(function (b) {
      if (b.querySelector('svg') || b.querySelector('.ico-ia')) return;
      var t = (b.textContent || '').trim();
      if (!t || /^[\p{L}\p{N}]/u.test(t)) return;
      b.innerHTML = ICO.ref;
      b.appendChild(document.createTextNode(t.replace(/^[^\p{L}\p{N}]+/u, '').trim()));
    });
  }
  padronizarAbas();
  /* outros blocos mudam o texto dos botões depois; volta ao padrão sempre que isso acontecer */
  new MutationObserver(function () { padronizarAbas(); }).observe(abas, { childList: true, subtree: true, characterData: true });
  function novaAba(chave, icone, texto, depoisDe) {
    var b = h('button');
    b.type = 'button';
    b.setAttribute('data-aba', chave);
    rotuloAba(b, icone, texto);
    b.addEventListener('click', function () { mostrarAba(chave); });
    if (depoisDe && depoisDe.nextSibling) abas.insertBefore(b, depoisDe.nextSibling);
    else abas.appendChild(b);
    return b;
  }
  var bLinha = novaAba('linha', ICO.linha, 'Linha do tempo', bLista);
  var bAgenda = novaAba('agenda', ICO.cal, 'Calendário', bLinha);
  var contLinha = h('div', 'oculto');
  contLinha.id = 'aba-linha';
  var contAgenda = h('div', 'oculto');
  contAgenda.id = 'aba-agenda';
  var refPainel = document.getElementById('aba-painel');
  refPainel.parentNode.insertBefore(contLinha, refPainel);
  refPainel.parentNode.insertBefore(contAgenda, refPainel);

  var mostrarAbaBase = mostrarAba;
  mostrarAba = function (a) {
    contLinha.classList.toggle('oculto', a !== 'linha');
    contAgenda.classList.toggle('oculto', a !== 'agenda');
    mostrarAbaBase(a);
  };

  /* ---------- colunas do quadro: nome, cor, limite e visibilidade, por projeto ---------- */
  function projetoLocal(pid) { return (dados.projetos || []).filter(function (p) { return p.id === pid; })[0] || null; }
  function cfgDe(pid) {
    if (!pid || pid === 'avulsas') return {};
    if (ehLocal()) { var p = projetoLocal(pid); return (p && p.colunas) || {}; }
    var r = regDe(pid);
    return (r && r.dados.colunas) || {};
  }
  NFV.config = cfgDe;
  function salvarCfg(pid, cfg) {
    if (ehLocal()) {
      var p = projetoLocal(pid);
      if (!p) return;
      p.colunas = cfg;
      p.atualizadoEm = new Date().toISOString();
      NFV.salvar(pid);
    } else {
      var r = regDe(pid);
      if (!r) return;
      r.dados.colunas = cfg;
      NFV.salvar(pid);
    }
  }
  function aplicarConfig(pid) {
    var cfg = cfgDe(pid);
    STATUS_ESP.forEach(function (s, i) {
      var c = cfg[s[0]] || {};
      s[1] = c.nome ? c.nome : PADRAO[i][1];
      s[2] = c.cor ? c.cor : PADRAO[i][2];
    });
  }
  function restaurarPadrao() {
    STATUS_ESP.forEach(function (s, i) { s[1] = PADRAO[i][1]; s[2] = PADRAO[i][2]; });
  }
  function contarStatus(pid, st) {
    return NFV.tarefas(pid).filter(function (t) { return t.status === st; }).length;
  }
  function limiteDe(pid, st) {
    var c = cfgDe(pid)[st];
    var n = c && Number(c.wip);
    return n > 0 ? Math.floor(n) : 0;
  }
  NFV.limite = limiteDe;

  var renderEspBase = renderEsp;
  renderEsp = function () {
    var aberto = pidAberto();
    if (!aberto || !regDe(aberto) || (typeof espNaHub !== 'undefined' && espNaHub && !ehLocal())) restaurarPadrao();
    renderEspBase.apply(this, arguments);
  };

  var renderProjetoBase = renderProjeto;
  renderProjeto = function () {
    var pid = pidAberto();
    aplicarConfig(pid);
    padronizarAbas();
    var quadro = abaProj === 'quadro';
    if (btnColunas) btnColunas.classList.toggle('oculto', !quadro || pid === 'avulsas');
    if (abaProj === 'linha' || abaProj === 'agenda') {
      var reg = regDe(pid);
      if (!reg) return;
      var esp = typeof espacoSelecionado === 'function' ? espacoSelecionado() : null;
      document.getElementById('projEspaco').textContent = esp ? (typeof ehAvulso === 'function' && ehAvulso() ? 'PROJETO AVULSO' : String(esp.nome).toUpperCase()) : 'ESPAÇO';
      document.getElementById('projTitulo').textContent = nomeProj(pid, reg.dados);
      var fn = abaProj === 'linha' ? NFV.renderLinha : NFV.renderAgenda;
      var caixa = abaProj === 'linha' ? contLinha : contAgenda;
      if (typeof fn === 'function') fn(caixa, pid);
      else caixa.textContent = 'Esta visão ainda não foi instalada.';
      return;
    }
    renderProjetoBase.apply(this, arguments);
  };

  /* quadro: contador com limite e coluna destacada quando estoura */
  var renderKanbanBase = renderKanban;
  renderKanban = function () {
    var pid = pidAberto();
    aplicarConfig(pid);
    renderKanbanBase.apply(this, arguments);
    var caixa = document.getElementById('aba-quadro');
    if (!caixa || !pid) return;
    var cfg = cfgDe(pid);
    var ocultas = 0;
    var estourou = [];
    caixa.querySelectorAll('.col-esp').forEach(function (col) {
      var area = col.querySelector('.cards-esp');
      var st = area && area.getAttribute('data-status');
      if (!st) return;
      var c = cfg[st] || {};
      if (c.oculta) { col.style.display = 'none'; ocultas++; return; }
      var lim = limiteDe(pid, st);
      var total = contarStatus(pid, st);
      var n = col.querySelector('.col-n');
      if (lim && n) {
        n.textContent = total + '/' + lim;
        n.classList.add('nf-wip');
        n.title = 'Limite de trabalho em andamento: ' + lim;
        if (total > lim) { n.classList.add('nf-wip-estourou'); col.classList.add('nf-wip-estourou'); estourou.push(infoStatus(st)[1] + ' (' + total + '/' + lim + ')'); }
        else if (total === lim) n.classList.add('nf-wip-cheia');
      }
    });
    var antes = caixa.parentNode.querySelector('.nf-v-avisos');
    if (antes) antes.remove();
    if (estourou.length || ocultas) {
      var av = h('div', 'nf-v-avisos');
      if (estourou.length) av.appendChild(h('div', 'nf-v-aviso-wip', 'Limite de trabalho em andamento ultrapassado em: ' + estourou.join(', ') + '. Termine algo antes de começar mais.'));
      if (ocultas) av.appendChild(h('div', 'nf-v-ocultas', ocultas + (ocultas === 1 ? ' coluna oculta' : ' colunas ocultas') + '. Use "Colunas" para mostrar de novo.'));
      caixa.parentNode.insertBefore(av, caixa);
    }
  };

  /* mover para uma coluna cheia pede confirmação (também usado pela lista e pela linha do tempo) */
  NFV.checarWip = function (pid, tid, status) {
    var t = achaTarefa(pid, tid);
    var lim = limiteDe(pid, status);
    if (t && lim && t.status !== status) {
      var total = contarStatus(pid, status);
      if (total >= lim) {
        var nome = infoStatus(status)[1];
        return confirm('A coluna "' + nome + '" já está no limite de trabalho em andamento (' + total + '/' + lim + ').\n\nMover mesmo assim?');
      }
    }
    return true;
  };
  var moverBase = moverTarefa;
  moverTarefa = function (tid, status) {
    var pid = pidAberto();
    if (!NFV.checarWip(pid, tid, status)) {
      renderEsp();
      return;
    }
    return moverBase.apply(this, arguments);
  };

  /* janela "Colunas" */
  var btnColunas = null;
  (function () {
    var acoes = document.querySelector('#espProjeto .pv-acoes');
    if (!acoes) return;
    btnColunas = h('button', 'nf-v-btn oculto');
    btnColunas.type = 'button';
    btnColunas.id = 'btnColunasQuadro';
    btnColunas.innerHTML = ICO.colunas + '<span>Colunas</span>';
    btnColunas.addEventListener('click', abrirColunas);
    acoes.insertBefore(btnColunas, acoes.firstChild);
  })();
  function abrirColunas() {
    var pid = pidAberto();
    if (!pid || pid === 'avulsas') return;
    var cfg = JSON.parse(JSON.stringify(cfgDe(pid)));
    var fundo = h('div', 'nf-v-modal');
    var folha = h('div', 'nf-v-folha');
    folha.setAttribute('role', 'dialog');
    folha.setAttribute('aria-label', 'Colunas do quadro');
    folha.appendChild(h('h3', null, 'Colunas do quadro'));
    folha.appendChild(h('p', 'nf-dica', 'Renomeie, escolha a cor, defina o limite de trabalho em andamento (WIP) ou oculte colunas. Vale só para este projeto. Limite 0 significa sem limite.'));
    var cab = h('div', 'nf-v-col-linha nf-cab');
    ['Cor', 'Nome', 'Limite', 'Mostrar'].forEach(function (t) { cab.appendChild(h('span', null, t)); });
    folha.appendChild(cab);
    var campos = {};
    PADRAO.forEach(function (p) {
      var c = cfg[p[0]] || {};
      var l = h('div', 'nf-v-col-linha');
      l.setAttribute('data-status', p[0]);
      var cor = document.createElement('input');
      cor.type = 'color';
      cor.value = c.cor || p[2];
      cor.setAttribute('aria-label', 'Cor da coluna ' + p[1]);
      var nome = document.createElement('input');
      nome.type = 'text';
      nome.maxLength = 30;
      nome.value = c.nome || p[1];
      nome.placeholder = p[1];
      nome.setAttribute('aria-label', 'Nome da coluna ' + p[1]);
      var wip = document.createElement('input');
      wip.type = 'number';
      wip.min = '0';
      wip.max = '99';
      wip.value = c.wip ? String(c.wip) : '0';
      wip.setAttribute('aria-label', 'Limite da coluna ' + p[1]);
      var m = h('label', 'nf-mostrar');
      var ck = document.createElement('input');
      ck.type = 'checkbox';
      ck.checked = !c.oculta;
      ck.setAttribute('aria-label', 'Mostrar a coluna ' + p[1]);
      m.appendChild(ck);
      l.appendChild(cor); l.appendChild(nome); l.appendChild(wip); l.appendChild(m);
      folha.appendChild(l);
      campos[p[0]] = { cor: cor, nome: nome, wip: wip, mostrar: ck };
    });
    var acoes = h('div', 'nf-v-acoes');
    var restaurar = h('button', 'nf-v-btn', 'Restaurar padrão');
    restaurar.type = 'button';
    var cancelar = h('button', 'nf-v-btn', 'Cancelar');
    cancelar.type = 'button';
    var salvar = h('button', 'nf-v-btn nf-v-prim', 'Salvar');
    salvar.type = 'button';
    acoes.appendChild(restaurar); acoes.appendChild(cancelar); acoes.appendChild(salvar);
    folha.appendChild(acoes);
    fundo.appendChild(folha);
    document.body.appendChild(fundo);
    function fechar() { fundo.remove(); document.removeEventListener('keydown', tecla, true); }
    function tecla(e) { if (e.key === 'Escape') { e.stopPropagation(); fechar(); } }
    document.addEventListener('keydown', tecla, true);
    fundo.addEventListener('click', function (e) { if (e.target === fundo) fechar(); });
    cancelar.addEventListener('click', fechar);
    restaurar.addEventListener('click', function () {
      PADRAO.forEach(function (p) {
        var f = campos[p[0]];
        f.cor.value = p[2]; f.nome.value = p[1]; f.wip.value = '0'; f.mostrar.checked = true;
      });
    });
    salvar.addEventListener('click', function () {
      var novo = {};
      PADRAO.forEach(function (p) {
        var f = campos[p[0]];
        var c = {};
        var nome = f.nome.value.trim();
        if (nome && nome !== p[1]) c.nome = nome.slice(0, 30);
        if (f.cor.value && f.cor.value.toLowerCase() !== String(p[2]).toLowerCase()) c.cor = f.cor.value;
        var w = Math.max(0, Math.min(99, Math.floor(Number(f.wip.value) || 0)));
        if (w) c.wip = w;
        if (!f.mostrar.checked) c.oculta = true;
        if (Object.keys(c).length) novo[p[0]] = c;
      });
      fechar();
      salvarCfg(pid, novo);
      if (typeof toast === 'function') toast('Colunas atualizadas.', false);
    });
    var primeiro = fundo.querySelector('input[type=text]');
    if (primeiro) primeiro.focus();
  }
  NFV.abrirColunas = abrirColunas;
})();
/* ===== AJUSTES 45 - FIM ===== */
