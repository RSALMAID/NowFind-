/* ===== AJUSTES 36 - RÓTULO DO EXCLUIR E BOTÃO DO CHAT ===== */
(function () {
  var preencherDetalhesBase = preencherDetalhes;
  preencherDetalhes = function () {
    preencherDetalhesBase();
    var b = $('btnExcluirProjEsp');
    if (b) b.textContent = modoLocal() ? 'Excluir projeto' : 'Excluir projeto (só o dono)';
  };

  var renderEspChatBase = renderEsp;
  renderEsp = function () {
    renderEspChatBase.apply(this, arguments);
    var c = $('btnChatEsp');
    if (c) c.classList.toggle('oculto', modoLocal());
  };
})();
/* ===== AJUSTES 36 - FIM ===== */
    