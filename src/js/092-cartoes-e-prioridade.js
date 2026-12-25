/* ===== CARTÕES DO QUADRO E PRIORIDADE EM 4 NÍVEIS =====
   Cartão limpo: prioridade escrita (não um ponto solto), prazo e, só nas equipes, responsáveis. */
(function () {
  if (typeof cardTarefa !== 'function') return;
  var PR = { urgente: ['Urgente', 'urg'], importante: ['Importante', 'imp'], geral: ['Normal', 'nor'], baixa: ['Baixa', 'bai'] };
  var local = function () { return typeof modoLocal === 'function' && modoLocal(); };
  var base = cardTarefa;
  cardTarefa = function (pid, t, mostrarStatus) {
    var c = base(pid, t, mostrarStatus), p = PR[t.prioridade] ? t.prioridade : 'geral';
    c.setAttribute('data-prio', p);
    if (p !== 'geral') {
      var s = document.createElement('span');
      s.className = 'ce-pri ce-pri-' + PR[p][1]; s.textContent = PR[p][0]; s.title = 'Prioridade: ' + PR[p][0];
      c.querySelector('.ce-rodape').prepend(s);
    }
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
