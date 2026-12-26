/* ===== AJUSTES 46 - LISTA TIPO PLANILHA (agrupar, filtrar, editar em massa e arrastar) ===== */
(function () {
  if (!window.NFV || NFV.tabela || typeof renderListaProj !== 'function') return;
  NFV.tabela = true;
  var U = NFV.u, h = U.h, ICO = U.ICO;

  var est = {
    pid: null, agrupar: 'status', ordem: 'manual', desc: false, busca: '', fStatus: '', fPrio: '', fResp: '',
    soAtrasadas: false, marcadas: {}, colapsados: {}
  };
  var PRIOS = [['urgente', 'Urgente', '#E5202E'], ['importante', 'Importante', '#F59E0B'], ['geral', 'Normal', '#8E96B5'], ['baixa', 'Baixa', '#B8BFD3']];
  var ORDEM_PRIO = { urgente: 0, importante: 1, geral: 2, baixa: 3 };

  var estilo = document.createElement('style');
  estilo.id = 'nfEstiloTabela';
  estilo.textContent = [
    '.nf-tb{display:block}',
    '.nf-tb-barra{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 12px}',
    '.nf-tb-barra input[type=search],.nf-tb-barra select{padding:8px 11px;border-radius:11px;border:1px solid var(--borda,#DDDDE8);background:var(--card,#fff);color:var(--tx,#14172B);font:inherit;font-size:13px}',
    '.nf-tb-barra input[type=search]{min-width:170px;flex:1 1 170px;max-width:280px;width:auto}',
    '.nf-tb-barra select{width:auto;flex:none;max-width:220px;margin:0}',
    '.nf-tb-linha input[type=checkbox],.nf-tb-cab input[type=checkbox],.nf-tb-barra input[type=checkbox]{accent-color:var(--azul,#2F5BFF)}',
    '.nf-tb-barra label{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:700;opacity:.85}',
    '.nf-tb-info{font-size:12px;opacity:.7;margin-left:auto}',
    '.nf-tb-rolagem{overflow-x:auto;border:1px solid var(--borda,#E2E5F0);border-radius:16px;background:var(--card,#fff)}',
    '.nf-tb-tabela{min-width:1060px}',
    '.nf-tb-tabela.nf-sem-resp{min-width:900px}',
    '.nf-tb-linha,.nf-tb-cab{display:grid;grid-template-columns:30px 30px minmax(230px,1fr) 138px 112px 116px 118px 118px 112px 44px 64px;align-items:center;gap:6px;padding:5px 10px}',
    '.nf-sem-resp .nf-tb-linha,.nf-sem-resp .nf-tb-cab{grid-template-columns:30px 30px minmax(230px,1fr) 138px 112px 118px 118px 112px 44px 64px}',
    '.nf-tb-cab{position:sticky;top:0;z-index:3;padding-top:9px;padding-bottom:9px;border-bottom:1px solid var(--borda,#E2E5F0);background:var(--card,#fff);font-size:11px;font-weight:800;letter-spacing:.5px;text-transform:uppercase;opacity:.9}',
    '.nf-tb-cab button{border:none;background:transparent;color:inherit;font:inherit;font-size:11px;font-weight:800;letter-spacing:.5px;text-transform:uppercase;text-align:left;cursor:pointer;padding:0;display:inline-flex;align-items:center;gap:4px}',
    '.nf-tb-cab .nf-seta{opacity:.9;font-size:10px}',
    '.nf-tb-grupo-cab{display:flex;align-items:center;gap:9px;padding:9px 12px;background:color-mix(in srgb,var(--c,#8E96B5) 10%,var(--card,#fff));border-top:1px solid var(--borda,#E2E5F0);border-left:4px solid var(--c,#8E96B5);cursor:pointer;user-select:none}',
    '.nf-tb-grupo-cab b{font-size:13px}',
    '.nf-tb-grupo-cab .nf-n{padding:1px 8px;border-radius:999px;background:rgba(127,127,127,.2);font-size:11px;font-weight:800}',
    '.nf-tb-grupo-cab .nf-wip{padding:1px 8px;border-radius:999px;background:#E5202E;color:#fff;font-size:11px;font-weight:800}',
    '.nf-tb-grupo-cab svg{width:15px;height:15px;transition:transform .15s}',
    '.nf-tb-grupo.nf-fechado .nf-tb-grupo-cab svg{transform:rotate(-90deg)}',
    '.nf-tb-grupo.nf-fechado .nf-tb-grupo-corpo,.nf-tb-grupo.nf-fechado .nf-tb-rodape{display:none}',
    '.nf-tb-linha{border-top:1px solid var(--borda,#E2E5F0);min-height:46px;background:var(--card,#fff)}',
    '.nf-tb-linha:hover{background:color-mix(in srgb,var(--azul,#2F5BFF) 5%,var(--card,#fff))}',
    '.nf-tb-linha.nf-marcada{background:color-mix(in srgb,var(--azul,#2F5BFF) 12%,var(--card,#fff))}',
    '.nf-tb-linha.nf-arrastando{opacity:.35}',
    '.nf-tb-linha.nf-alvo-acima{box-shadow:0 -3px 0 0 var(--azul,#2F5BFF)}',
    '.nf-tb-linha.nf-alvo-abaixo{box-shadow:0 3px 0 0 var(--azul,#2F5BFF)}',
    '.nf-tb-grupo-corpo.nf-alvo-vazio{box-shadow:inset 0 0 0 2px var(--azul,#2F5BFF)}',
    '.nf-tb-fantasma{position:fixed;z-index:100060;pointer-events:none;border-radius:12px;box-shadow:0 12px 30px rgba(0,0,0,.35);opacity:.95;border:1px solid var(--azul,#2F5BFF)}',
    '.nf-tb-alca{width:26px;height:30px;display:grid;place-items:center;border:none;border-radius:8px;background:transparent;color:inherit;opacity:.45;cursor:grab;touch-action:none;padding:0}',
    '.nf-tb-alca:hover,.nf-tb-alca:focus-visible{opacity:1;background:rgba(127,127,127,.18);outline:none}',
    '.nf-tb-alca svg{width:16px;height:16px}',
    '.nf-tb-linha input[type=checkbox]{width:17px;height:17px;margin:0 auto;display:block}',
    '.nf-tb-linha input[type=text],.nf-tb-linha input[type=date],.nf-tb-linha select{width:100%;min-width:0;padding:7px 8px;border-radius:9px;border:1px solid transparent;background:transparent;color:inherit;font:inherit;font-size:13px;outline:none}',
    '.nf-tb-linha input[type=text]{font-weight:700;font-size:14px}',
    '.nf-tb-linha input:hover,.nf-tb-linha select:hover{border-color:var(--borda,#DDDDE8)}',
    '.nf-tb-linha input:focus,.nf-tb-linha select:focus{border-color:var(--azul,#2F5BFF);background:var(--card,#fff)}',
    '.nf-tb-linha select option{color:#14172B;background:#fff}',
    '.nf-tb-linha input[type=date].nf-atrasada{color:#E5202E;font-weight:700}',
    '.nf-tb-st{display:flex;align-items:center;gap:6px}',
    '.nf-tb-st i{flex:none;width:9px;height:9px;border-radius:50%;background:var(--c)}',
    '.nf-tb-chip{display:inline-flex;align-items:center;gap:6px;max-width:100%;padding:6px 9px;border-radius:9px;border:1px solid var(--borda,#DDDDE8);background:transparent;color:inherit;font:inherit;font-size:12.5px;cursor:pointer}',
    '.nf-tb-chip svg{width:14px;height:14px;flex:none}',
    '.nf-tb-chip.nf-vazio{opacity:.55;border-style:dashed}',
    '.nf-tb-linha .nf-tb-marco{display:grid;place-items:center}',
    '.nf-tb-marco label{position:relative;display:grid;place-items:center;width:30px;height:30px;border-radius:9px;cursor:pointer}',
    '.nf-tb-marco input{position:absolute;opacity:0;width:0;height:0}',
    '.nf-tb-marco svg{width:18px;height:18px;opacity:.35}',
    '.nf-tb-marco input:checked + svg{opacity:1;color:#FFB300;fill:currentColor}',
    '.nf-tb-acoes{display:flex;gap:2px;justify-content:flex-end}',
    '.nf-tb-icone{width:28px;height:28px;display:grid;place-items:center;border:none;border-radius:8px;background:transparent;color:inherit;opacity:.55;cursor:pointer;padding:0}',
    '.nf-tb-icone:hover{opacity:1;background:rgba(127,127,127,.18)}',
    '.nf-tb-icone svg{width:16px;height:16px}',
    '.nf-tb-rodape{padding:6px 10px 8px 52px;border-top:1px solid var(--borda,#E2E5F0)}',
    '.nf-tb-novo{display:flex;gap:8px}',
    '.nf-tb-novo input{flex:1;max-width:420px;padding:7px 10px;border-radius:10px;border:1px solid var(--azul,#2F5BFF);background:var(--card,#fff);color:inherit;font:inherit;font-size:13px}',
    '.nf-tb-fantasmabtn{border:none;background:transparent;color:inherit;opacity:.6;font:inherit;font-size:13px;font-weight:700;cursor:pointer;padding:5px 2px}',
    '.nf-tb-fantasmabtn:hover{opacity:1}',
    '.nf-tb-vazio{padding:18px;text-align:center;font-size:13px;opacity:.6}',
    '.nf-tb-massa{position:sticky;bottom:12px;z-index:5;display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:12px 0 0;padding:10px 14px;border-radius:16px;background:var(--grad-acento,var(--azul,#2F5BFF));color:var(--on-acento,#fff);box-shadow:0 10px 30px rgba(0,0,0,.3)}',
    '.nf-tb-massa b{margin-right:4px}',
    '.nf-tb-massa select,.nf-tb-massa input[type=date]{width:auto;flex:none;margin:0;padding:7px 10px;border-radius:10px;border:none;background:rgba(255,255,255,.95);color:#14172B;font:inherit;font-size:13px}',
    '.nf-tb-massa button{padding:7px 12px;border:none;border-radius:10px;background:rgba(255,255,255,.22);color:inherit;font:inherit;font-size:13px;font-weight:700;cursor:pointer}',
    '.nf-tb-massa button.nf-perigo{background:#E5202E;color:#fff}',
    '.nf-tb-pop{position:fixed;z-index:100055;min-width:230px;max-width:320px;max-height:320px;overflow:auto;padding:8px;border-radius:14px;border:1px solid var(--borda,#E2E5F0);background:var(--card,#fff);color:var(--tx,#14172B);box-shadow:0 16px 40px rgba(0,0,0,.35)}',
    '.nf-tb-pop input[type=search]{width:100%;margin:0 0 6px;padding:7px 10px;border-radius:9px;border:1px solid var(--borda,#DDDDE8);background:transparent;color:inherit;font:inherit;font-size:13px}',
    '.nf-tb-pop label{display:flex;align-items:center;gap:9px;padding:7px 8px;border-radius:9px;font-size:13px;cursor:pointer}',
    '.nf-tb-pop label:hover{background:rgba(127,127,127,.15)}',
    '.nf-tb-pop label.nf-bloq{opacity:.4;cursor:not-allowed}',
    '.nf-tb-pop .nf-tit{padding:4px 8px 6px;font-size:11px;font-weight:800;letter-spacing:.5px;text-transform:uppercase;opacity:.65}',
    '.nf-tb-pop .nf-av{flex:none;width:22px;height:22px;border-radius:50%;display:grid;place-items:center;color:#fff;font-size:11px;font-weight:800}'
  ].join('\n');
  document.head.appendChild(estilo);

  /* ---------- utilidades ---------- */
  function valida(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''; }
  function atrasada(t) {
    return !!(valida(t.prazo) && t.status !== 'validado' && t.status !== 'realizado' && U.data(t.prazo) < U.hoje());
  }
  function nomeMembro(id) {
    var m = NFV.membros().filter(function (x) { return x.id === id; })[0];
    return m ? m.nome : 'Ex-participante';
  }
  function sigla(id) { var n = nomeMembro(id).trim(); return n ? n.charAt(0).toUpperCase() : '?'; }
  function corMembro(id) { return typeof corDe === 'function' ? corDe(id) : '#4F46E5'; }
  var popAberto = null;
  function fecharPop() {
    if (popAberto) { popAberto.remove(); popAberto = null; document.removeEventListener('mousedown', foraPop, true); document.removeEventListener('keydown', teclaPop, true); }
  }
  function foraPop(e) { if (popAberto && !popAberto.contains(e.target)) fecharPop(); }
  function teclaPop(e) { if (e.key === 'Escape') { e.stopPropagation(); fecharPop(); } }
  function abrirPop(ancora, montar) {
    fecharPop();
    var p = h('div', 'nf-tb-pop');
    montar(p);
    document.body.appendChild(p);
    var r = ancora.getBoundingClientRect();
    var l = Math.min(r.left, window.innerWidth - p.offsetWidth - 8);
    var t = r.bottom + 4;
    if (t + p.offsetHeight > window.innerHeight - 8) t = Math.max(8, r.top - p.offsetHeight - 4);
    p.style.left = Math.max(8, l) + 'px';
    p.style.top = t + 'px';
    popAberto = p;
    setTimeout(function () {
      document.addEventListener('mousedown', foraPop, true);
      document.addEventListener('keydown', teclaPop, true);
    }, 0);
    return p;
  }

  /* ---------- filtros, grupos e ordem ---------- */
  function visiveis(pid) {
    var q = est.busca.trim().toLowerCase();
    return NFV.tarefas(pid).filter(function (t) {
      if (q && String(t.texto || '').toLowerCase().indexOf(q) < 0) return false;
      if (est.fStatus && t.status !== est.fStatus) return false;
      if (est.fPrio && NFV.prioridadeDe(t) !== est.fPrio) return false;
      if (est.fResp === '__nenhum' && (t.responsaveis || []).length) return false;
      if (est.fResp && est.fResp !== '__nenhum' && (t.responsaveis || []).indexOf(est.fResp) < 0) return false;
      if (est.soAtrasadas && !atrasada(t)) return false;
      return true;
    });
  }
  function comparar(a, b) {
    var r = 0;
    var o = est.ordem;
    if (o === 'prazo') r = cmpData(a.prazo, b.prazo);
    else if (o === 'inicio') r = cmpData(a.inicio, b.inicio);
    else if (o === 'nome') r = String(a.texto || '').localeCompare(String(b.texto || ''), 'pt-BR');
    else if (o === 'status') r = ordemStatus(a.status) - ordemStatus(b.status);
    else if (o === 'prioridade') r = ORDEM_PRIO[NFV.prioridadeDe(a)] - ORDEM_PRIO[NFV.prioridadeDe(b)];
    else {
      var oa = typeof a.ordem === 'number' ? a.ordem : Infinity;
      var ob = typeof b.ordem === 'number' ? b.ordem : Infinity;
      r = oa === ob ? 0 : (oa < ob ? -1 : 1);
    }
    if (est.desc && o !== 'manual') r = -r;
    return r || String(a.criadoEm || '').localeCompare(String(b.criadoEm || ''));
  }
  function cmpData(a, b) {
    var va = valida(a), vb = valida(b);
    if (!va && !vb) return 0;
    if (!va) return 1;
    if (!vb) return -1;
    return va < vb ? -1 : (va > vb ? 1 : 0);
  }
  function grupos(pid, lista) {
    var g = [];
    function g1(chave, nome, cor, extra) { var x = { chave: chave, nome: nome, cor: cor || '#8E96B5', tarefas: [], extra: extra || {} }; g.push(x); return x; }
    var mapa = {};
    if (est.agrupar === 'status') {
      STATUS_ESP.forEach(function (s) { mapa[s[0]] = g1(s[0], s[1], s[2], { status: s[0] }); });
      lista.forEach(function (t) { (mapa[t.status] || mapa.afazer).tarefas.push(t); });
    } else if (est.agrupar === 'prioridade') {
      PRIOS.forEach(function (p) { mapa[p[0]] = g1(p[0], p[1], p[2], { prioridade: p[0] }); });
      lista.forEach(function (t) { mapa[NFV.prioridadeDe(t)].tarefas.push(t); });
    } else if (est.agrupar === 'prazo') {
      var hj = U.hoje();
      var fimSemana = U.soma(hj, 7 - ((hj.getDay() + 6) % 7) - 1);
      [['atrasadas', 'Atrasadas', '#E5202E'], ['hoje', 'Hoje', '#FFB300'], ['semana', 'Esta semana', '#2F5BFF'], ['depois', 'Depois', '#8E96B5'], ['sem', 'Sem prazo', '#8E96B5']].forEach(function (x) { mapa[x[0]] = g1(x[0], x[1], x[2]); });
      lista.forEach(function (t) {
        var d = valida(t.prazo) ? U.data(t.prazo) : null;
        var k = !d ? 'sem' : (atrasada(t) ? 'atrasadas' : (U.dif(hj, d) === 0 ? 'hoje' : (d <= fimSemana ? 'semana' : 'depois')));
        mapa[k].tarefas.push(t);
      });
      g = g.filter(function (x) { return x.tarefas.length; });
    } else if (est.agrupar === 'resp') {
      NFV.membros().forEach(function (m) { mapa[m.id] = g1(m.id, m.nome, corMembro(m.id), { responsavel: m.id }); });
      mapa.__nenhum = g1('__nenhum', 'Sem responsável', '#8E96B5', {});
      lista.forEach(function (t) {
        var r = (t.responsaveis || []);
        if (!r.length) mapa.__nenhum.tarefas.push(t);
        r.forEach(function (id) { (mapa[id] || (mapa[id] = g1(id, 'Ex-participante', '#8E96B5', {}))).tarefas.push(t); });
      });
      g = g.filter(function (x) { return x.tarefas.length || x.chave !== '__nenhum'; });
    } else {
      g1('todas', 'Todas as tarefas', 'var(--azul,#2F5BFF)', {}).tarefas = lista.slice();
    }
    g.forEach(function (x) { x.tarefas.sort(comparar); });
    return g;
  }

  /* ---------- desenho ---------- */
  var caixa = null;
  var focoPendente = null;
  function selecionarOpcao(sel, opcoes, atual) {
    opcoes.forEach(function (o) {
      var op = h('option', null, o[1]);
      op.value = o[0];
      if (o[0] === atual) op.selected = true;
      sel.appendChild(op);
    });
    return sel;
  }
  function renderLista() {
    var pid = NFV.pid();
    var reg = pid && projEsp[pid];
    caixa = document.getElementById('aba-lista');
    if (!caixa || !reg) return;
    if (est.pid !== pid) { est.pid = pid; est.marcadas = {}; est.colapsados = {}; est.busca = ''; est.fStatus = ''; est.fPrio = ''; est.fResp = ''; est.soAtrasadas = false; }
    fecharPop();
    var nuvem = !NFV.ehLocal();
    if (!nuvem && est.agrupar === 'resp') est.agrupar = 'status';
    var todas = NFV.tarefas(pid);
    var lista = visiveis(pid);
    Object.keys(est.marcadas).forEach(function (id) { if (!todas.some(function (t) { return t.id === id; })) delete est.marcadas[id]; });
    caixa.textContent = '';
    caixa.className = 'nf-tb';

    /* barra de filtros */
    var barra = h('div', 'nf-tb-barra');
    var busca = document.createElement('input');
    busca.type = 'search';
    busca.placeholder = 'Buscar tarefa...';
    busca.value = est.busca;
    busca.setAttribute('aria-label', 'Buscar tarefa');
    busca.addEventListener('input', function () { est.busca = busca.value; clearTimeout(busca.__t); busca.__t = setTimeout(function () { focoPendente = { busca: true }; desenhar(); }, 220); });
    barra.appendChild(busca);
    var selAgr = document.createElement('select');
    selAgr.setAttribute('aria-label', 'Agrupar por');
    selecionarOpcao(selAgr, [['status', 'Agrupar: Status'], ['prioridade', 'Agrupar: Prioridade'], ['prazo', 'Agrupar: Prazo']].concat(nuvem ? [['resp', 'Agrupar: Responsável']] : []).concat([['nenhum', 'Sem agrupamento']]), est.agrupar);
    selAgr.addEventListener('change', function () { est.agrupar = selAgr.value; desenhar(); });
    barra.appendChild(selAgr);
    var selOrd = document.createElement('select');
    selOrd.setAttribute('aria-label', 'Ordenar por');
    selecionarOpcao(selOrd, [['manual', 'Ordem: manual (arrastar)'], ['prazo', 'Ordem: prazo'], ['inicio', 'Ordem: início'], ['nome', 'Ordem: nome'], ['status', 'Ordem: status'], ['prioridade', 'Ordem: prioridade']], est.ordem);
    selOrd.addEventListener('change', function () { est.ordem = selOrd.value; est.desc = false; desenhar(); });
    barra.appendChild(selOrd);
    var selSt = document.createElement('select');
    selSt.setAttribute('aria-label', 'Filtrar por status');
    selecionarOpcao(selSt, [['', 'Todos os status']].concat(STATUS_ESP.map(function (s) { return [s[0], s[1]]; })), est.fStatus);
    selSt.addEventListener('change', function () { est.fStatus = selSt.value; desenhar(); });
    barra.appendChild(selSt);
    var selPr = document.createElement('select');
    selPr.setAttribute('aria-label', 'Filtrar por prioridade');
    selecionarOpcao(selPr, [['', 'Todas as prioridades']].concat(PRIOS.map(function (p) { return [p[0], p[1]]; })), est.fPrio);
    selPr.addEventListener('change', function () { est.fPrio = selPr.value; desenhar(); });
    barra.appendChild(selPr);
    if (nuvem) {
      var selRe = document.createElement('select');
      selRe.setAttribute('aria-label', 'Filtrar por responsável');
      selecionarOpcao(selRe, [['', 'Todos os responsáveis'], ['__nenhum', 'Sem responsável']].concat(NFV.membros().map(function (m) { return [m.id, m.nome]; })), est.fResp);
      selRe.addEventListener('change', function () { est.fResp = selRe.value; desenhar(); });
      barra.appendChild(selRe);
    }
    var lab = h('label');
    var ckA = document.createElement('input');
    ckA.type = 'checkbox';
    ckA.checked = est.soAtrasadas;
    ckA.addEventListener('change', function () { est.soAtrasadas = ckA.checked; desenhar(); });
    lab.appendChild(ckA);
    lab.appendChild(document.createTextNode('Atrasadas'));
    barra.appendChild(lab);
    barra.appendChild(h('span', 'nf-tb-info', lista.length + (lista.length === todas.length ? '' : ' de ' + todas.length) + (lista.length === 1 ? ' tarefa' : ' tarefas')));
    caixa.appendChild(barra);

    /* tabela */
    var rolagem = h('div', 'nf-tb-rolagem');
    var tabela = h('div', 'nf-tb-tabela' + (nuvem ? '' : ' nf-sem-resp'));
    var cab = h('div', 'nf-tb-cab');
    cab.appendChild(h('span'));
    var tudo = document.createElement('input');
    tudo.type = 'checkbox';
    tudo.setAttribute('aria-label', 'Selecionar todas as tarefas visíveis');
    tudo.checked = lista.length > 0 && lista.every(function (t) { return est.marcadas[t.id]; });
    tudo.addEventListener('change', function () { lista.forEach(function (t) { if (tudo.checked) est.marcadas[t.id] = true; else delete est.marcadas[t.id]; }); desenhar(); });
    cab.appendChild(tudo);
    function cabBotao(rotulo, chave) {
      var b = h('button');
      b.type = 'button';
      b.appendChild(document.createTextNode(rotulo));
      if (chave && est.ordem === chave) b.appendChild(h('span', 'nf-seta', est.desc ? '▼' : '▲'));
      if (chave) b.addEventListener('click', function () {
        if (est.ordem === chave) est.desc = !est.desc; else { est.ordem = chave; est.desc = false; }
        desenhar();
      });
      return b;
    }
    var cols = [['Tarefa', 'nome'], ['Status', 'status'], ['Prioridade', 'prioridade']].concat(nuvem ? [['Responsável', null]] : []).concat([['Início', 'inicio'], ['Prazo', 'prazo'], ['Depende de', null], ['Marco', null], ['', null]]);
    cols.forEach(function (c) { var s = h('span'); if (c[0]) s.appendChild(cabBotao(c[0], c[1])); cab.appendChild(s); });
    tabela.appendChild(cab);

    var gs = grupos(pid, lista);
    gs.forEach(function (g) { tabela.appendChild(desenharGrupo(pid, g, nuvem)); });
    if (!lista.length) tabela.appendChild(h('div', 'nf-tb-vazio', todas.length ? 'Nenhuma tarefa com esses filtros.' : 'Nenhuma tarefa ainda. Use "+ Adicionar" no grupo abaixo.'));
    rolagem.appendChild(tabela);
    caixa.appendChild(rolagem);
    ativarArraste(tabela, pid);

    /* barra de edição em massa */
    var ids = Object.keys(est.marcadas);
    if (ids.length) caixa.appendChild(barraMassa(pid, ids, nuvem));

    if (focoPendente) {
      var f = focoPendente;
      focoPendente = null;
      if (f.busca) { var b2 = caixa.querySelector('input[type=search]'); if (b2) { b2.focus(); b2.setSelectionRange(b2.value.length, b2.value.length); } }
      else if (f.id) { var el = caixa.querySelector('[data-id="' + f.id + '"] [data-campo="' + f.campo + '"]'); if (el) el.focus(); }
      else if (f.novo) { var n = caixa.querySelector('[data-grupo="' + f.novo + '"] .nf-tb-novo input'); if (n) n.focus(); }
    }
  }
  function desenhar() { renderLista(); }

  function desenharGrupo(pid, g, nuvem) {
    var raiz = h('div', 'nf-tb-grupo' + (est.colapsados[g.chave] ? ' nf-fechado' : ''));
    raiz.setAttribute('data-grupo', g.chave);
    var cab = h('div', 'nf-tb-grupo-cab');
    cab.style.setProperty('--c', g.cor);
    var seta = document.createElement('span');
    seta.innerHTML = ICO.esq.replace('M14.5 6l-6 6 6 6', 'M6 9.5l6 6 6-6');
    cab.appendChild(seta.firstChild);
    cab.appendChild(h('b', null, g.nome));
    cab.appendChild(h('span', 'nf-n', String(g.tarefas.length)));
    if (est.agrupar === 'status') {
      var lim = NFV.limite(pid, g.chave);
      if (lim) {
        var total = NFV.tarefas(pid).filter(function (t) { return t.status === g.chave; }).length;
        if (total > lim) cab.appendChild(h('span', 'nf-wip', 'limite ' + total + '/' + lim));
      }
    }
    cab.addEventListener('click', function () { est.colapsados[g.chave] = !est.colapsados[g.chave]; raiz.classList.toggle('nf-fechado'); });
    raiz.appendChild(cab);
    var corpo = h('div', 'nf-tb-grupo-corpo');
    g.tarefas.forEach(function (t) { corpo.appendChild(desenharLinha(pid, t, nuvem)); });
    raiz.appendChild(corpo);
    var rodape = h('div', 'nf-tb-rodape');
    var ghost = h('button', 'nf-tb-fantasmabtn', '+ Adicionar');
    ghost.type = 'button';
    ghost.addEventListener('click', function () {
      rodape.textContent = '';
      var f = h('div', 'nf-tb-novo');
      var inp = document.createElement('input');
      inp.type = 'text';
      inp.placeholder = 'Título da tarefa e Enter';
      inp.maxLength = 200;
      inp.setAttribute('aria-label', 'Título da nova tarefa em ' + g.nome);
      f.appendChild(inp);
      rodape.appendChild(f);
      inp.focus();
      var enviado = false;
      inp.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { desenhar(); return; }
        if (e.key !== 'Enter' || enviado) return;
        e.preventDefault();
        var t = inp.value.trim();
        if (!t) { desenhar(); return; }
        enviado = true;
        var extra = { texto: t };
        if (g.extra.status) extra.status = g.extra.status;
        if (g.extra.prioridade) extra.prioridade = g.extra.prioridade;
        if (g.extra.responsavel && !NFV.ehLocal()) extra.responsaveis = [g.extra.responsavel];
        focoPendente = { novo: g.chave };
        NFV.criar(pid, extra);
      });
    });
    rodape.appendChild(ghost);
    raiz.appendChild(rodape);
    return raiz;
  }

  function campo(el, nome) { el.setAttribute('data-campo', nome); return el; }
  function desenharLinha(pid, t, nuvem) {
    var l = h('div', 'nf-tb-linha' + (est.marcadas[t.id] ? ' nf-marcada' : ''));
    l.setAttribute('data-id', t.id);
    var alca = h('button', 'nf-tb-alca');
    alca.type = 'button';
    alca.innerHTML = ICO.alca;
    alca.title = 'Arraste para reordenar (ou use as setas ↑ ↓ com o botão em foco)';
    alca.setAttribute('aria-label', 'Reordenar: ' + t.texto);
    campo(alca, 'alca');
    l.appendChild(alca);
    var ck = document.createElement('input');
    ck.type = 'checkbox';
    ck.checked = !!est.marcadas[t.id];
    ck.setAttribute('aria-label', 'Selecionar: ' + t.texto);
    ck.addEventListener('change', function () { if (ck.checked) est.marcadas[t.id] = true; else delete est.marcadas[t.id]; l.classList.toggle('nf-marcada', ck.checked); atualizarMassa(pid, nuvem); });
    l.appendChild(ck);
    var txt = document.createElement('input');
    txt.type = 'text';
    txt.value = t.texto || '';
    txt.maxLength = 200;
    txt.setAttribute('aria-label', 'Título da tarefa');
    campo(txt, 'texto');
    txt.addEventListener('change', function () {
      var v = txt.value.trim();
      if (!v) { txt.value = t.texto; return; }
      t.texto = v;
      NFV.editar(pid, t.id, { texto: v }, true);
    });
    txt.addEventListener('keydown', function (e) { if (e.key === 'Enter') txt.blur(); });
    l.appendChild(txt);
    /* status */
    var cs = h('div', 'nf-tb-st');
    var info = infoStatus(t.status);
    cs.style.setProperty('--c', info[2]);
    cs.appendChild(document.createElement('i'));
    var ss = document.createElement('select');
    ss.setAttribute('aria-label', 'Status');
    selecionarOpcao(ss, STATUS_ESP.map(function (s) { return [s[0], s[1]]; }), t.status);
    campo(ss, 'status');
    ss.addEventListener('change', function () { focoPendente = { id: t.id, campo: 'status' }; moverTarefa(t.id, ss.value); });
    cs.appendChild(ss);
    l.appendChild(cs);
    /* prioridade */
    var sp = document.createElement('select');
    sp.setAttribute('aria-label', 'Prioridade');
    selecionarOpcao(sp, PRIOS.map(function (p) { return [p[0], p[1]]; }), NFV.prioridadeDe(t));
    campo(sp, 'prioridade');
    sp.addEventListener('change', function () { t.prioridade = sp.value; NFV.editar(pid, t.id, { prioridade: sp.value }, true); });
    l.appendChild(sp);
    /* responsáveis (só nos espaços compartilhados) */
    if (nuvem) {
      var rb = h('button', 'nf-tb-chip' + ((t.responsaveis || []).length ? '' : ' nf-vazio'));
      rb.type = 'button';
      campo(rb, 'resp');
      rb.setAttribute('aria-label', 'Responsáveis');
      var rs = t.responsaveis || [];
      rb.innerHTML = ICO.pessoas;
      rb.appendChild(document.createTextNode(rs.length ? (rs.length === 1 ? nomeMembro(rs[0]).split(' ')[0] : rs.length + ' pessoas') : 'Atribuir'));
      rb.addEventListener('click', function () { escolherResponsaveis(pid, t, rb); });
      l.appendChild(rb);
    }
    /* datas */
    var di = document.createElement('input');
    di.type = 'date';
    di.value = valida(t.inicio);
    di.setAttribute('aria-label', 'Início');
    campo(di, 'inicio');
    var dp = document.createElement('input');
    dp.type = 'date';
    dp.value = valida(t.prazo);
    dp.setAttribute('aria-label', 'Prazo');
    campo(dp, 'prazo');
    if (atrasada(t)) dp.classList.add('nf-atrasada');
    /* sem motivo, a data volta para o que era */
    function mudarData(m) {
      NFV.editar(pid, t.id, m, true).then(function (ok) { if (ok) Object.assign(t, m); di.value = valida(t.inicio); dp.value = valida(t.prazo); dp.classList.toggle('nf-atrasada', atrasada(t)); });
    }
    di.addEventListener('change', function () {
      var m = { inicio: di.value || null };
      if (di.value && dp.value && dp.value < di.value) { m.prazo = di.value; dp.value = di.value; }
      mudarData(m);
    });
    dp.addEventListener('change', function () {
      var m = { prazo: dp.value || null };
      if (dp.value && di.value && dp.value < di.value) { m.inicio = dp.value; di.value = dp.value; }
      mudarData(m);
    });
    l.appendChild(di);
    l.appendChild(dp);
    /* dependências */
    var deps = Array.isArray(t.deps) ? t.deps : [];
    var db = h('button', 'nf-tb-chip' + (deps.length ? '' : ' nf-vazio'));
    db.type = 'button';
    campo(db, 'deps');
    db.setAttribute('aria-label', 'Depende de');
    db.innerHTML = ICO.elo;
    db.appendChild(document.createTextNode(deps.length ? deps.length + (deps.length === 1 ? ' tarefa' : ' tarefas') : 'Nenhuma'));
    db.addEventListener('click', function () { escolherDeps(pid, t, db); });
    l.appendChild(db);
    /* marco */
    var mc = h('div', 'nf-tb-marco');
    var ml = h('label');
    ml.title = 'Marco (milestone)';
    var mk = document.createElement('input');
    mk.type = 'checkbox';
    mk.checked = !!t.marco;
    mk.setAttribute('aria-label', 'Marco');
    campo(mk, 'marco');
    mk.addEventListener('change', function () { t.marco = mk.checked; NFV.editar(pid, t.id, { marco: mk.checked }, true); });
    ml.appendChild(mk);
    var sv = document.createElement('span');
    sv.innerHTML = ICO.losango;
    ml.appendChild(sv.firstChild);
    mc.appendChild(ml);
    l.appendChild(mc);
    /* ações */
    var ac = h('div', 'nf-tb-acoes');
    var abrir = h('button', 'nf-tb-icone');
    abrir.type = 'button';
    abrir.title = 'Abrir a tarefa';
    abrir.setAttribute('aria-label', 'Abrir: ' + t.texto);
    abrir.innerHTML = ICO.detalhes;
    abrir.addEventListener('click', function () { abrirTarefaEsp(t.id, pid); });
    var del = h('button', 'nf-tb-icone');
    del.type = 'button';
    del.title = 'Excluir a tarefa';
    del.setAttribute('aria-label', 'Excluir: ' + t.texto);
    del.innerHTML = ICO.lixo;
    del.addEventListener('click', function () {
      if (!confirm('Excluir a tarefa "' + t.texto + '"?')) return;
      NFV.excluir(pid, [t.id]);
    });
    ac.appendChild(abrir);
    ac.appendChild(del);
    l.appendChild(ac);
    return l;
  }

  /* ---------- seletores em balão: responsáveis e dependências ---------- */
  function escolherResponsaveis(pid, t, ancora) {
    abrirPop(ancora, function (p) {
      p.appendChild(h('div', 'nf-tit', 'Responsáveis'));
      var membros = NFV.membros();
      if (!membros.length) p.appendChild(h('div', 'nf-tit', 'Nenhum participante neste espaço.'));
      membros.forEach(function (m) {
        var lab = h('label');
        var ck = document.createElement('input');
        ck.type = 'checkbox';
        ck.checked = (t.responsaveis || []).indexOf(m.id) >= 0;
        ck.addEventListener('change', function () {
          var atual = (t.responsaveis || []).slice();
          var i = atual.indexOf(m.id);
          if (ck.checked && i < 0) atual.push(m.id);
          if (!ck.checked && i >= 0) atual.splice(i, 1);
          t.responsaveis = atual;
          NFV.editar(pid, t.id, { responsaveis: atual }, true);
          ancora.textContent = '';
          ancora.innerHTML = ICO.pessoas;
          ancora.appendChild(document.createTextNode(atual.length ? (atual.length === 1 ? nomeMembro(atual[0]).split(' ')[0] : atual.length + ' pessoas') : 'Atribuir'));
          ancora.classList.toggle('nf-vazio', !atual.length);
        });
        var av = h('span', 'nf-av', sigla(m.id));
        av.style.background = corMembro(m.id);
        lab.appendChild(ck);
        lab.appendChild(av);
        lab.appendChild(document.createTextNode(m.nome + (m.id === meuId() ? ' (eu)' : '')));
        p.appendChild(lab);
      });
    });
  }
  function escolherDeps(pid, t, ancora) {
    abrirPop(ancora, function (p) {
      p.appendChild(h('div', 'nf-tit', 'Esta tarefa só começa depois de...'));
      var busca = document.createElement('input');
      busca.type = 'search';
      busca.placeholder = 'Buscar tarefa';
      p.appendChild(busca);
      var lista = h('div');
      p.appendChild(lista);
      function atual() { return Array.isArray(t.deps) ? t.deps.slice() : []; }
      function desenharLista() {
        lista.textContent = '';
        var q = busca.value.trim().toLowerCase();
        var outras = NFV.tarefas(pid).filter(function (o) { return o.id !== t.id && (!q || String(o.texto).toLowerCase().indexOf(q) >= 0); });
        if (!outras.length) lista.appendChild(h('div', 'nf-tit', 'Nenhuma outra tarefa.'));
        outras.forEach(function (o) {
          var ja = atual().indexOf(o.id) >= 0;
          var ciclo = !ja && NFV.criaCiclo(pid, t.id, o.id);
          var lab = h('label', ciclo ? 'nf-bloq' : '');
          if (ciclo) lab.title = 'Ligar essa tarefa criaria um ciclo (ela já depende desta).';
          var ck = document.createElement('input');
          ck.type = 'checkbox';
          ck.checked = ja;
          ck.disabled = ciclo;
          ck.setAttribute('data-dep', o.id);
          ck.addEventListener('change', function () {
            var d = atual();
            var i = d.indexOf(o.id);
            if (ck.checked && i < 0) d.push(o.id);
            if (!ck.checked && i >= 0) d.splice(i, 1);
            t.deps = d;
            NFV.editar(pid, t.id, { deps: d }, true);
            ancora.textContent = '';
            ancora.innerHTML = ICO.elo;
            ancora.appendChild(document.createTextNode(d.length ? d.length + (d.length === 1 ? ' tarefa' : ' tarefas') : 'Nenhuma'));
            ancora.classList.toggle('nf-vazio', !d.length);
            desenharLista();
          });
          lab.appendChild(ck);
          lab.appendChild(document.createTextNode(o.texto));
          lista.appendChild(lab);
        });
      }
      busca.addEventListener('input', desenharLista);
      desenharLista();
    });
  }

  /* ---------- edição em massa ---------- */
  function barraMassa(pid, ids, nuvem) {
    var b = h('div', 'nf-tb-massa');
    b.appendChild(h('b', null, ids.length + (ids.length === 1 ? ' selecionada' : ' selecionadas')));
    var ss = document.createElement('select');
    ss.setAttribute('aria-label', 'Mudar status das selecionadas');
    selecionarOpcao(ss, [['', 'Mudar status...']].concat(STATUS_ESP.map(function (s) { return [s[0], s[1]]; })), '');
    ss.addEventListener('change', function () {
      if (!ss.value) return;
      var st = ss.value;
      var lim = NFV.limite(pid, st);
      var jaNaColuna = NFV.tarefas(pid).filter(function (t) { return t.status === st; }).length;
      var entram = ids.filter(function (id) { var t = achaTarefa(pid, id); return t && t.status !== st; }).length;
      if (lim && jaNaColuna + entram > lim && !confirm('Isso deixa a coluna "' + infoStatus(st)[1] + '" acima do limite (' + (jaNaColuna + entram) + '/' + lim + ').\n\nMover mesmo assim?')) { ss.value = ''; return; }
      NFV.editar(pid, ids, { status: st });
    });
    b.appendChild(ss);
    var sp = document.createElement('select');
    sp.setAttribute('aria-label', 'Mudar prioridade das selecionadas');
    selecionarOpcao(sp, [['', 'Prioridade...']].concat(PRIOS.map(function (p) { return [p[0], p[1]]; })), '');
    sp.addEventListener('change', function () { if (sp.value) NFV.editar(pid, ids, { prioridade: sp.value }); });
    b.appendChild(sp);
    var dp = document.createElement('input');
    dp.type = 'date';
    dp.setAttribute('aria-label', 'Definir prazo das selecionadas');
    dp.addEventListener('change', function () {
      if (!dp.value) return;
      var v = dp.value;
      NFV.editar(pid, ids, function (t) { var m = { prazo: v }; if (valida(t.inicio) && t.inicio > v) m.inicio = v; return m; });
    });
    b.appendChild(dp);
    if (nuvem) {
      var sr = document.createElement('select');
      sr.setAttribute('aria-label', 'Atribuir as selecionadas a');
      selecionarOpcao(sr, [['', 'Atribuir a...']].concat(NFV.membros().map(function (m) { return [m.id, m.nome]; })), '');
      sr.addEventListener('change', function () {
        if (!sr.value) return;
        var quem = sr.value;
        NFV.editar(pid, ids, function (t) { var r = (t.responsaveis || []).slice(); if (r.indexOf(quem) < 0) r.push(quem); return { responsaveis: r }; });
      });
      b.appendChild(sr);
    }
    var ex = h('button', 'nf-perigo', 'Excluir');
    ex.type = 'button';
    ex.addEventListener('click', function () {
      if (!confirm('Excluir ' + ids.length + (ids.length === 1 ? ' tarefa' : ' tarefas') + '? Isso não pode ser desfeito.')) return;
      est.marcadas = {};
      NFV.excluir(pid, ids);
    });
    b.appendChild(ex);
    var lp = h('button', null, 'Limpar seleção');
    lp.type = 'button';
    lp.addEventListener('click', function () { est.marcadas = {}; desenhar(); });
    b.appendChild(lp);
    return b;
  }
  function atualizarMassa(pid, nuvem) {
    var antiga = caixa.querySelector('.nf-tb-massa');
    if (antiga) antiga.remove();
    var ids = Object.keys(est.marcadas);
    if (ids.length) caixa.appendChild(barraMassa(pid, ids, nuvem));
    var tudo = caixa.querySelector('.nf-tb-cab input[type=checkbox]');
    if (tudo) { var vis = caixa.querySelectorAll('.nf-tb-linha'); tudo.checked = vis.length > 0 && Array.prototype.every.call(vis, function (x) { return est.marcadas[x.getAttribute('data-id')]; }); }
  }

  /* ---------- arrastar para reordenar (mouse, caneta e toque) ---------- */
  function idsDoGrupo(grupoEl) {
    return Array.prototype.map.call(grupoEl.querySelectorAll('.nf-tb-linha'), function (x) { return x.getAttribute('data-id'); });
  }
  function soltarNoGrupo(pid, id, chaveDestino, indice) {
    var grupo = caixa.querySelector('.nf-tb-grupo[data-grupo="' + chaveDestino + '"]');
    if (!grupo) return;
    var linhaOrigem = caixa.querySelector('.nf-tb-linha[data-id="' + id + '"]');
    var chaveOrigem = linhaOrigem ? linhaOrigem.closest('.nf-tb-grupo').getAttribute('data-grupo') : chaveDestino;
    var ids = idsDoGrupo(grupo).filter(function (x) { return x !== id; });
    ids.splice(Math.max(0, Math.min(indice, ids.length)), 0, id);
    var extra = {};
    if (chaveOrigem !== chaveDestino) {
      if (est.agrupar === 'status') extra.status = chaveDestino;
      else if (est.agrupar === 'prioridade') extra.prioridade = chaveDestino;
      else { if (typeof toast === 'function') toast('Para mudar de grupo, edite o campo da tarefa.', true); desenhar(); return; }
      if (extra.status && !NFV.checarWip(pid, id, extra.status)) { desenhar(); return; }
    }
    est.ordem = 'manual';
    est.desc = false;
    var posicao = {};
    ids.forEach(function (x, i) { posicao[x] = (i + 1) * 1000; });
    NFV.editar(pid, ids, function (t) {
      var m = { ordem: posicao[t.id] };
      if (t.id === id) Object.keys(extra).forEach(function (k) { m[k] = extra[k]; });
      return m;
    });
  }
  function ativarArraste(tabela, pid) {
    tabela.addEventListener('pointerdown', function (e) {
      var alca = e.target.closest && e.target.closest('.nf-tb-alca');
      if (!alca || (e.pointerType === 'mouse' && e.button !== 0)) return;
      var linha = alca.closest('.nf-tb-linha');
      var id = linha.getAttribute('data-id');
      e.preventDefault();
      var rect = linha.getBoundingClientRect();
      var desloc = e.clientY - rect.top;
      var fantasma = linha.cloneNode(true);
      fantasma.classList.add('nf-tb-fantasma');
      fantasma.style.width = rect.width + 'px';
      fantasma.style.left = rect.left + 'px';
      fantasma.style.top = rect.top + 'px';
      document.body.appendChild(fantasma);
      linha.classList.add('nf-arrastando');
      var alvo = null;
      function limparMarcas() {
        tabela.querySelectorAll('.nf-alvo-acima,.nf-alvo-abaixo,.nf-alvo-vazio').forEach(function (x) { x.classList.remove('nf-alvo-acima', 'nf-alvo-abaixo', 'nf-alvo-vazio'); });
      }
      function mover(ev) {
        fantasma.style.top = (ev.clientY - desloc) + 'px';
        if (ev.clientY < 90) window.scrollBy(0, -14);
        else if (ev.clientY > window.innerHeight - 90) window.scrollBy(0, 14);
        fantasma.style.display = 'none';
        var sob = document.elementFromPoint(ev.clientX, ev.clientY);
        fantasma.style.display = '';
        limparMarcas();
        alvo = null;
        if (!sob) return;
        var l2 = sob.closest('.nf-tb-linha');
        if (l2 && l2 !== linha) {
          var r = l2.getBoundingClientRect();
          var antes = ev.clientY < r.top + r.height / 2;
          l2.classList.add(antes ? 'nf-alvo-acima' : 'nf-alvo-abaixo');
          var g = l2.closest('.nf-tb-grupo');
          var irmaos = idsDoGrupo(g).filter(function (x) { return x !== id; });
          var pos = irmaos.indexOf(l2.getAttribute('data-id')) + (antes ? 0 : 1);
          alvo = { chave: g.getAttribute('data-grupo'), indice: pos };
          return;
        }
        var gr = sob.closest('.nf-tb-grupo');
        if (gr && !gr.classList.contains('nf-fechado')) {
          var corpo = gr.querySelector('.nf-tb-grupo-corpo');
          var rc = corpo.getBoundingClientRect();
          var ultimas = idsDoGrupo(gr).filter(function (x) { return x !== id; });
          if (!ultimas.length || ev.clientY >= rc.bottom - 4 || sob.closest('.nf-tb-rodape')) {
            corpo.classList.add('nf-alvo-vazio');
            alvo = { chave: gr.getAttribute('data-grupo'), indice: ultimas.length };
          }
        }
      }
      function soltar() {
        document.removeEventListener('pointermove', mover, true);
        document.removeEventListener('pointerup', soltar, true);
        document.removeEventListener('pointercancel', soltar, true);
        fantasma.remove();
        linha.classList.remove('nf-arrastando');
        limparMarcas();
        if (alvo) soltarNoGrupo(pid, id, alvo.chave, alvo.indice);
      }
      document.addEventListener('pointermove', mover, true);
      document.addEventListener('pointerup', soltar, true);
      document.addEventListener('pointercancel', soltar, true);
      mover(e);
    });
    /* teclado: com o botão de arrastar em foco, as setas sobem e descem a tarefa */
    tabela.addEventListener('keydown', function (e) {
      var alca = e.target.closest && e.target.closest('.nf-tb-alca');
      if (!alca || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
      e.preventDefault();
      var linha = alca.closest('.nf-tb-linha');
      var id = linha.getAttribute('data-id');
      var g = linha.closest('.nf-tb-grupo');
      var ids = idsDoGrupo(g);
      var i = ids.indexOf(id);
      var j = e.key === 'ArrowUp' ? i - 1 : i + 1;
      if (j < 0 || j >= ids.length) return;
      focoPendente = { id: id, campo: 'alca' };
      soltarNoGrupo(pid, id, g.getAttribute('data-grupo'), j);
    });
  }

  /* troca a lista antiga por esta */
  renderListaProj = function () { renderLista(); };
  NFV.renderLista = renderLista;
})();
/* ===== AJUSTES 46 - FIM ===== */
