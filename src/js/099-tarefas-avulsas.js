/* ===== TAREFAS AVULSAS =====
   Tarefa sem projeto é normal: vira um item do menu do ambiente ("Avulsas") e um cartão
   na lista de projetos, no lugar da faixa colorida que parecia um alerta. */
(function () {
  var ROTULO = 'Tarefas avulsas';

  nomeProj = (function (antes) {
    return function (id, d) { return id === 'avulsas' ? ROTULO : antes.apply(this, arguments); };
  })(nomeProj);

  function noAmbienteLocal() { return typeof ambiente !== 'undefined' && ambiente !== 'compartilhado'; }
  function avulsasAberta() {
    var v = document.getElementById('view-espaco');
    return noAmbienteLocal() && v && !v.classList.contains('oculto') && projEspAberto === 'avulsas';
  }

  /* item no menu do ambiente (barra de baixo no celular, lateral no computador) */
  function itemMenu() {
    var nav = document.querySelector('nav');
    if (!nav) return null;
    var b = document.getElementById('navAvulsas');
    if (b) return b;
    b = document.createElement('button');
    b.type = 'button'; b.id = 'navAvulsas'; b.className = 'nav-item nf-nav-avulsas';
    b.setAttribute('data-tip', ROTULO);
    b.setAttribute('aria-label', ROTULO);
    b.innerHTML = '<span class="nav-ico nf-ico-svg"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11"/><path d="m3.5 6 1.2 1.2L7 5M3.5 12l1.2 1.2L7 11M3.5 18l1.2 1.2L7 17"/></svg></span><span class="nav-rot">Avulsas</span>';
    b.addEventListener('click', function () { abrirSemProjeto(); });
    var ref = nav.querySelector('button[data-view="projetos"]');
    if (ref) nav.insertBefore(b, ref); else nav.appendChild(b);
    return b;
  }

  var atualizarAntes = atualizarSemProjeto;
  atualizarSemProjeto = function () {
    atualizarAntes.apply(this, arguments);
    var b = itemMenu();
    if (!b) return;
    b.hidden = !noAmbienteLocal();
    var aberto = !!avulsasAberta();
    b.classList.toggle('ativo', aberto);
    if (aberto) {
      document.querySelectorAll('nav button.nav-item[data-view]').forEach(function (x) { x.classList.remove('ativo'); });
    }
  };

  /* cartão neutro "Tarefas avulsas" no começo da lista de projetos, só quando há alguma: vazio, o menu já basta */
  var renderHomeAntes = renderHome;
  renderHome = function () {
    renderHomeAntes.apply(this, arguments);
    var g = document.getElementById('gradeProj');
    if (!g || !noAmbienteLocal()) return;
    var vazio = g.querySelector('.vazio');
    var n = contarSemProjeto();
    if (vazio) vazio.textContent = 'Nenhum projeto ainda. Use o botão ＋ Projeto quando quiser agrupar tarefas.';
    if (!n) return;
    var c = el('button', 'proj-card nf-card-avulsas');
    c.type = 'button';
    var topo = el('div', 'pc-topo');
    var av = el('span', 'pc-av nf-av-avulsas', '✓');
    topo.appendChild(av);
    topo.appendChild(el('span', 'pc-nome', ROTULO));
    topo.appendChild(el('span', 'pc-selo', n === 1 ? '1 tarefa' : n + ' tarefas'));
    c.appendChild(topo);
    c.appendChild(el('div', 'dica', 'Tarefas soltas, que não pertencem a nenhum projeto'));
    c.addEventListener('click', abrirSemProjeto);
    g.insertBefore(c, g.firstChild);
  };

  itemMenu();
  try { atualizarSemProjeto(); } catch (e) {}
})();
/* ===== TAREFAS AVULSAS - FIM ===== */
