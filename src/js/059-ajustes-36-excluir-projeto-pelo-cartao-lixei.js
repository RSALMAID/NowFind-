/* ===== AJUSTES 36 - EXCLUIR PROJETO PELO CARTÃO (LIXEIRA) ===== */
(function () {
  if (document.getElementById('nfEstiloLixeira')) return;
  var s = document.createElement('style');
  s.id = 'nfEstiloLixeira';
  s.textContent =
    '.nf-lixeira{flex:none;display:grid;place-items:center;width:34px;height:34px;margin:-6px -8px 0 0;border-radius:8px;color:var(--n-mut);cursor:pointer}' +
    '.nf-lixeira svg{width:18px;height:18px}' +
    '.nf-lixeira:hover,.nf-lixeira:focus-visible{color:#DC2626;background:color-mix(in srgb,#DC2626 12%,transparent);outline:none}' +
    '@media (hover:hover){.proj-card .nf-lixeira{opacity:0}.proj-card:is(:hover,:focus-visible,:focus-within) .nf-lixeira{opacity:1}}';
  document.head.appendChild(s);

  var renderHomeBase = renderHome;
  renderHome = function () {
    renderHomeBase();
    var podeExcluir = modoLocal() || (souDono() && !ehAvulso());
    if (!podeExcluir) return;
    var ids = idsOrdenados().filter(function (id) {
      var t = projEsp[id].dados.tarefas;
      return !(soMinhas && !t.filter(minha).length);
    });
    var cartoes = $('gradeProj').querySelectorAll('.proj-card:not(.nova)');
    if (cartoes.length !== ids.length) return;
    ids.forEach(function (id, i) {
      if (id === 'avulsas') return;
      var topo = cartoes[i].querySelector('.pc-topo');
      if (!topo) return;
      var l = document.createElement('span');
      l.className = 'nf-lixeira';
      l.setAttribute('role', 'button');
      l.setAttribute('tabindex', '0');
      l.setAttribute('title', 'Excluir projeto');
      l.setAttribute('aria-label', 'Excluir projeto');
      l.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10 11v5M14 11v5"/></svg>';
      function excluir(e) {
        e.stopPropagation();
        e.preventDefault();
        excluirProjEsp(id);
      }
      l.addEventListener('click', excluir);
      l.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') excluir(e);
      });
      topo.appendChild(l);
    });
  };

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
    