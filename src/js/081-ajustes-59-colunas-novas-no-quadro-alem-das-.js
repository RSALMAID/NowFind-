/* ===== AJUSTES 59 - COLUNAS NOVAS NO QUADRO (além das 5 padrão) ===== */
(function () {
  if (window.NFColExtra || !window.NFV || typeof STATUS_ESP === 'undefined' || typeof renderProjeto !== 'function') return;
  window.NFColExtra = true;
  var U = NFV.u, h = U.h;
  var BASE = STATUS_ESP.length;           /* as colunas padrão (5) */
  var MAX_EXTRAS = 6;

  /* ---------- onde ficam as colunas novas de cada projeto ---------- */
  function regLocal(pid) { return (dados.projetos || []).filter(function (p) { return p.id === pid; })[0] || null; }
  function dono(pid) {
    if (!pid || pid === 'avulsas') return null;
    if (NFV.ehLocal()) return regLocal(pid);
    return (typeof projEsp !== 'undefined' && projEsp[pid]) ? projEsp[pid].dados : null;
  }
  function extrasDe(pid) { var d = dono(pid); return (d && Array.isArray(d.colunasExtras)) ? d.colunasExtras : []; }
  function gravarExtras(pid, lista) {
    var d = dono(pid); if (!d) return;
    d.colunasExtras = lista;
    if (NFV.ehLocal()) d.atualizadoEm = new Date().toISOString();
    sincronizar(pid);
    NFV.salvar(pid);
  }
  function todosExtras() {
    var mapa = {};
    (dados.projetos || []).forEach(function (p) { (p.colunasExtras || []).forEach(function (e) { mapa[e.id] = e; }); });
    if (typeof projEsp !== 'undefined') Object.keys(projEsp).forEach(function (k) { ((projEsp[k].dados || {}).colunasExtras || []).forEach(function (e) { mapa[e.id] = e; }); });
    return Object.keys(mapa).map(function (k) { return mapa[k]; });
  }

  /* ---------- a lista de status do app acompanha o projeto aberto ---------- */
  function tirarExtras() { while (STATUS_ESP.length > BASE) STATUS_ESP.pop(); }
  function colocar(lista) { lista.forEach(function (e) { STATUS_ESP.push([e.id, e.nome, e.cor, true]); }); }
  function sincronizar(pid) {
    tirarExtras();
    var lista = extrasDe(pid);
    colocar(lista);
    /* o código das colunas padrão lê nome, cor, limite e visibilidade daqui */
    var d = dono(pid);
    if (d && lista.length) {
      if (!d.colunas || typeof d.colunas !== 'object') d.colunas = {};
      lista.forEach(function (e) {
        d.colunas[e.id] = { nome: e.nome, cor: e.cor };
        if (e.wip) d.colunas[e.id].wip = e.wip;
        if (e.oculta) d.colunas[e.id].oculta = true;
      });
    }
  }
  function ordemFluxo() {
    var ex = STATUS_ESP.slice(BASE).map(function (s) { return s[0]; });
    return ['afazer', 'andamento', 'aguardando'].concat(ex, ['realizado', 'validado']);
  }

  var renderEspBase = renderEsp;
  renderEsp = function () {
    var pid = NFV.pid();
    var semProjeto = !pid || typeof projEsp === 'undefined' || !projEsp[pid] || (typeof espNaHub !== 'undefined' && espNaHub && !NFV.ehLocal());
    if (semProjeto) tirarExtras();
    return renderEspBase.apply(this, arguments);
  };
  var renderProjetoBase = renderProjeto;
  renderProjeto = function () {
    sincronizar(NFV.pid());
    return renderProjetoBase.apply(this, arguments);
  };
  if (typeof reconstruirLocal === 'function') {
    var recBase = reconstruirLocal;
    reconstruirLocal = function () {
      tirarExtras(); colocar(todosExtras());     /* para nenhuma tarefa sumir ao reconstruir */
      return recBase.apply(this, arguments);
    };
  }
  if (typeof proximoStatus === 'function') {
    proximoStatus = function (s) {
      var o = ordemFluxo(), i = o.indexOf(s);
      return (i >= 0 && i < o.length - 1) ? infoStatus(o[i + 1]) : null;
    };
  }
  /* a janela de editar tarefa tem a lista de status fixa no HTML */
  if (typeof abrirTarefaEsp === 'function') {
    var abrirBase = abrirTarefaEsp;
    abrirTarefaEsp = function () {
      var sel = document.getElementById('teStatus');
      if (sel) {
        sel.textContent = '';
        ordemFluxo().forEach(function (id) { var inf = infoStatus(id); var o = document.createElement('option'); o.value = id; o.textContent = inf[1]; sel.appendChild(o); });
      }
      return abrirBase.apply(this, arguments);
    };
  }
  /* na nuvem, a mesclagem de conflitos guarda também as colunas novas */
  if (typeof mesclarProjEsp === 'function') {
    var mesBase = mesclarProjEsp;
    mesclarProjEsp = function (a, b) {
      var r = mesBase(a, b);
      var novo = ((a.atualizadoEm || '') >= (b.atualizadoEm || '')) ? a : b;
      var ex = novo.colunasExtras || a.colunasExtras || b.colunasExtras;
      if (ex) r.colunasExtras = ex;
      return r;
    };
  }
  /* quadro: as colunas novas ficam entre "Aguardando" e "Realizado" */
  var kanbanBase = renderKanban;
  renderKanban = function () {
    sincronizar(NFV.pid());
    var r = kanbanBase.apply(this, arguments);
    if (r === false) return false;
    try {
      var caixa = document.getElementById('aba-quadro');
      if (caixa && STATUS_ESP.length > BASE) {
        var cols = {};
        caixa.querySelectorAll('.col-esp').forEach(function (c) { var a = c.querySelector('.cards-esp'); if (a) cols[a.getAttribute('data-status')] = c; });
        var alvo = cols.realizado;
        STATUS_ESP.slice(BASE).forEach(function (s) { if (cols[s[0]] && alvo) caixa.insertBefore(cols[s[0]], alvo); });
      }
    } catch (e) {}
    return r;
  };

  /* ---------- botão e janela ---------- */
  var acoes = document.querySelector('#espProjeto .pv-acoes');
  if (!acoes) return;
  var btn = h('button', 'nf-v-btn oculto'); btn.type = 'button'; btn.id = 'btnColunaNova';
  btn.innerHTML = U.ICO.mais + '<span>Nova coluna</span>';
  var ref = document.getElementById('btnColunasQuadro');
  if (ref && ref.parentNode === acoes) acoes.insertBefore(btn, ref.nextSibling); else acoes.insertBefore(btn, acoes.firstChild);
  btn.addEventListener('click', abrir);
  function mostrarBotao() {
    var pid = NFV.pid();
    var quadro = (typeof abaProj !== 'undefined' && abaProj === 'quadro');
    btn.classList.toggle('oculto', !quadro || !pid || pid === 'avulsas' || !dono(pid));
  }
  var rpBase = renderProjeto;
  renderProjeto = function () { var r = rpBase.apply(this, arguments); mostrarBotao(); return r; };

  var PALETA = ['#8E44AD', '#E67E22', '#16A085', '#C0392B', '#2980B9', '#7F8C8D'];
  function abrir() {
    var pid = NFV.pid(); if (!pid || !dono(pid)) return;
    var lista = JSON.parse(JSON.stringify(extrasDe(pid)));
    var fundo = h('div', 'nf-v-modal'), folha = h('div', 'nf-v-folha');
    folha.setAttribute('role', 'dialog'); folha.setAttribute('aria-label', 'Colunas novas');
    folha.appendChild(h('h3', null, 'Colunas novas do quadro'));
    folha.appendChild(h('p', 'nf-dica', 'Crie etapas além das padrão, como "Em revisão" ou "Bloqueado". Elas ficam entre "Aguardando" e "Realizado" e valem só para este projeto. Ao remover uma coluna, as tarefas dela voltam para "A fazer".'));
    var caixa = h('div'); folha.appendChild(caixa);
    var msg = h('div', 'nf-dica'); folha.appendChild(msg);
    var ac = h('div', 'nf-v-acoes');
    var add = h('button', 'nf-v-btn', '+ Adicionar coluna'); add.type = 'button';
    var cancelar = h('button', 'nf-v-btn', 'Cancelar'); cancelar.type = 'button';
    var salvar = h('button', 'nf-v-btn nf-v-prim', 'Salvar'); salvar.type = 'button';
    ac.appendChild(add); ac.appendChild(cancelar); ac.appendChild(salvar); folha.appendChild(ac);
    fundo.appendChild(folha); document.body.appendChild(fundo);
    function fechar() { fundo.remove(); }
    fundo.addEventListener('click', function (e) { if (e.target === fundo) fechar(); });
    cancelar.onclick = fechar;
    function pintar() {
      caixa.textContent = '';
      if (!lista.length) caixa.appendChild(h('div', 'nf-dica', 'Nenhuma coluna nova ainda.'));
      lista.forEach(function (e, i) {
        var l = h('div', 'nf-v-col-linha'); l.style.gridTemplateColumns = '44px minmax(0,1fr) 70px 38px';
        var cor = document.createElement('input'); cor.type = 'color'; cor.value = e.cor; cor.setAttribute('aria-label', 'Cor');
        cor.oninput = function () { e.cor = cor.value; };
        var nome = document.createElement('input'); nome.type = 'text'; nome.maxLength = 30; nome.value = e.nome; nome.setAttribute('aria-label', 'Nome da coluna');
        nome.oninput = function () { e.nome = nome.value; };
        var wip = document.createElement('input'); wip.type = 'number'; wip.min = '0'; wip.max = '99'; wip.value = e.wip || 0; wip.title = 'Limite de trabalho em andamento (0 = sem limite)';
        wip.oninput = function () { e.wip = Math.max(0, Math.min(99, Math.floor(Number(wip.value) || 0))); };
        var rm = h('button', 'nf-v-btn', '×'); rm.type = 'button'; rm.setAttribute('aria-label', 'Remover coluna');
        rm.onclick = function () { lista.splice(i, 1); e._remover = true; removidas.push(e); pintar(); };
        l.appendChild(cor); l.appendChild(nome); l.appendChild(wip); l.appendChild(rm); caixa.appendChild(l);
      });
    }
    var removidas = [];
    add.onclick = function () {
      if (lista.length >= MAX_EXTRAS) { msg.textContent = 'No máximo ' + MAX_EXTRAS + ' colunas novas.'; return; }
      lista.push({ id: 'x_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), nome: 'Nova coluna', cor: PALETA[lista.length % PALETA.length], wip: 0 });
      pintar();
    };
    salvar.onclick = function () {
      var vistos = {};
      for (var k = 0; k < lista.length; k++) {
        var n = String(lista[k].nome || '').trim();
        if (!n) { msg.textContent = 'Dê um nome a todas as colunas.'; return; }
        if (vistos[n.toLowerCase()]) { msg.textContent = 'Há duas colunas com o nome "' + n + '".'; return; }
        vistos[n.toLowerCase()] = 1; lista[k].nome = n.slice(0, 30);
      }
      /* tarefas das colunas removidas voltam para "A fazer" */
      var ids = removidas.map(function (r) { return r.id; });
      var afetadas = NFV.tarefas(pid).filter(function (t) { return ids.indexOf(t.status) >= 0; }).map(function (t) { return t.id; });
      if (afetadas.length) NFV.editar(pid, afetadas, { status: 'afazer' }, true);
      var d = dono(pid);
      if (d && d.colunas) ids.forEach(function (id) { delete d.colunas[id]; });
      fechar();
      gravarExtras(pid, lista.map(function (e) { var o = { id: e.id, nome: e.nome, cor: e.cor }; if (e.wip) o.wip = e.wip; if (e.oculta) o.oculta = true; return o; }));
      if (typeof toast === 'function') toast('Colunas atualizadas.', false);
    };
    pintar();
  }
  window.NFColExtraAbrir = abrir;
  mostrarBotao();
})();
/* ===== AJUSTES 59 - FIM ===== */
