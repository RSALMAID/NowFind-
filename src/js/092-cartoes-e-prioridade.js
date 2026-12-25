/* ===== CARTÕES DO QUADRO E PRIORIDADE EM 4 NÍVEIS =====
   Cartão limpo: prioridade escrita (não um ponto solto), prazo e, só nas equipes, responsáveis. */
(function () {
  if (typeof cardTarefa !== 'function') return;
  var PR = { urgente: ['Urgente', 'urg'], importante: ['Importante', 'imp'], geral: ['Normal', 'nor'], baixa: ['Baixa', 'bai'] };
  var local = function () { return typeof modoLocal === 'function' && modoLocal(); };
  var base = cardTarefa;
  cardTarefa = function (pid, t, mostrarStatus) {
    var c = base(pid, t, mostrarStatus);
    c.querySelectorAll('.ce-prio').forEach(function (p) { p.remove(); });
    var p = PR[t.prioridade] ? t.prioridade : 'geral';
    c.setAttribute('data-prio', p);
    var topo = c.querySelector('.ce-topo');
    if (topo && p !== 'geral') {
      var s = document.createElement('span');
      s.className = 'ce-pri ce-pri-' + PR[p][1];
      s.textContent = PR[p][0];
      s.title = 'Prioridade: ' + PR[p][0];
      topo.insertBefore(s, topo.querySelector('.ce-avancar'));
    }
    var av = c.querySelector('.ce-avancar'); if (av) c.appendChild(av);
    if (local()) c.querySelectorAll('.ce-rodape .pilha').forEach(function (a) { a.remove(); });
    var prazo = c.querySelector('.chip-prazo');
    if (prazo) prazo.textContent = prazo.textContent.replace(/^📅\s*/, '');
    var nota = c.querySelector('.chip-nota');
    if (nota) { nota.textContent = ''; nota.classList.add('ce-tem-nota'); }
    return c;
  };
  if (typeof abrirTarefaEsp === 'function') {
    var abrirBase = abrirTarefaEsp;
    abrirTarefaEsp = function () {
      var r = abrirBase.apply(this, arguments);
      var esconder = local();
      ['teRespRot', 'teResp'].forEach(function (id) { var e = document.getElementById(id); if (e) e.hidden = esconder; });
      return r;
    };
  }
})();
/* ===== CARTÕES E PRIORIDADE - FIM ===== */
