/* ===== ROBÔ SOLTO E ARRASTÁVEL =====
   Fica exatamente onde a pessoa soltar, neste aparelho. O que se guarda é a distância até as bordas mais
   próximas: girar a tela ou mudar a janela não tira o robô do lugar. Um toque sem arrastar abre o assistente. */
(function () {
  var fab = document.getElementById('nfFab');
  if (!fab) return;
  var CHAVE = 'nowfind_robo_lugar', MARGEM = 8, pega = null, arrastou = false;
  fab.style.touchAction = 'none';
  fab.title = 'Assistente (arraste para mudar de lugar)';
  function por(lado, valor) { fab.style.setProperty(lado, valor, 'important'); }
  /* o mínimo embaixo (--nf-chao) deixa livre a barra do celular; o min() segura o robô dentro de uma tela menor */
  function pousar(l) {
    por(l.h === 'left' ? 'right' : 'left', 'auto'); por(l.v === 'top' ? 'bottom' : 'top', 'auto');
    por(l.h, 'min(' + l.x + 'px, calc(100vw - ' + (fab.offsetWidth + MARGEM) + 'px))');
    por(l.v, 'min(max(' + l.y + 'px, ' + (l.v === 'bottom' ? 'var(--nf-chao, 8px)' : 'calc(8px + env(safe-area-inset-top, 0px))') + '), calc(100dvh - ' + (fab.offsetHeight + MARGEM) + 'px))');
  }
  function guardar() {
    var r = fab.getBoundingClientRect(), W = document.documentElement.clientWidth, dir = W - r.right, baixo = innerHeight - r.bottom;
    var l = { h: r.left <= dir ? 'left' : 'right', x: Math.max(MARGEM, Math.round(Math.min(r.left, dir))), v: r.top <= baixo ? 'top' : 'bottom', y: Math.max(MARGEM, Math.round(Math.min(r.top, baixo))) };
    try { localStorage.setItem(CHAVE, JSON.stringify(l)); localStorage.removeItem('nowfind_robo_posicao'); } catch (e) {}
    pousar(l);
  }
  fab.addEventListener('pointerdown', function (e) {
    if (e.button) return;
    var r = fab.getBoundingClientRect();
    pega = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top }; arrastou = false;
  });
  window.addEventListener('pointermove', function (e) {
    if (!pega || e.pointerId !== pega.id) return;
    if (!arrastou) {
      if (Math.hypot(e.clientX - pega.x, e.clientY - pega.y) < 8) return;
      arrastou = true; fab.classList.add('nf-arrastando');
      try { fab.setPointerCapture(e.pointerId); } catch (x) {}
    }
    por('right', 'auto'); por('bottom', 'auto');
    por('left', Math.max(MARGEM, Math.min(document.documentElement.clientWidth - fab.offsetWidth - MARGEM, e.clientX - pega.dx)) + 'px');
    por('top', Math.max(MARGEM, Math.min(innerHeight - fab.offsetHeight - MARGEM, e.clientY - pega.dy)) + 'px');
    e.preventDefault();
  }, { passive: false });
  function soltar(e) {
    if (!pega || e.pointerId !== pega.id) return;
    pega = null;
    if (arrastou) { fab.classList.remove('nf-arrastando'); guardar(); }
  }
  window.addEventListener('pointerup', soltar);
  window.addEventListener('pointercancel', soltar);
  /* o clique que o navegador dispara depois de arrastar não abre o assistente */
  fab.addEventListener('click', function (e) { if (arrastou) { e.stopImmediatePropagation(); e.preventDefault(); arrastou = false; } }, true);
  try { var l = JSON.parse(localStorage.getItem(CHAVE)); if (l && l.x >= 0 && l.y >= 0) pousar(l); } catch (e) {}
})();
/* ===== ROBÔ ARRASTÁVEL - FIM ===== */
