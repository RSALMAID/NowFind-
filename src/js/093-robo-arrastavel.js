/* ===== ROBÔ SOLTO E ARRASTÁVEL =====
   Arraste o robô para onde quiser; a posição fica guardada neste aparelho.
   Um toque sem arrastar continua abrindo o assistente. */
(function () {
  var fab = document.getElementById('nfFab');
  if (!fab) return;
  var CHAVE = 'nowfind_robo_posicao', MARGEM = 8;
  fab.style.touchAction = 'none';
  fab.setAttribute('title', 'Assistente (arraste para mudar de lugar)');
  function ler() { try { return JSON.parse(localStorage.getItem(CHAVE) || 'null'); } catch (e) { return null; } }
  function colocar(x, y) {
    var w = fab.offsetWidth || 52, h = fab.offsetHeight || 52;
    x = Math.max(MARGEM, Math.min(innerWidth - w - MARGEM, x));
    y = Math.max(MARGEM, Math.min(innerHeight - h - MARGEM, y));
    fab.style.setProperty('left', x + 'px', 'important');
    fab.style.setProperty('top', y + 'px', 'important');
    fab.style.setProperty('right', 'auto', 'important');
    fab.style.setProperty('bottom', 'auto', 'important');
    fab.style.setProperty('position', 'fixed', 'important');
    return { x: x, y: y };
  }
  function aplicar() {
    var p = ler(); if (!p) return;
    var x = p.fx * innerWidth;
    /* no celular o robô fica sempre encostado na borda mais próxima */
    if (window.matchMedia('(max-width: 899px)').matches) {
      var w = fab.offsetWidth || 68;
      x = (x + w / 2) < innerWidth / 2 ? MARGEM : innerWidth - w - MARGEM;
    }
    colocar(x, p.fy * innerHeight);
  }
  var ini = null, arrastou = false;
  fab.addEventListener('pointerdown', function (e) {
    if (e.button !== undefined && e.button !== 0) return;
    var r = fab.getBoundingClientRect();
    ini = { px: e.clientX, py: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, id: e.pointerId };
    arrastou = false;
  });
  window.addEventListener('pointermove', function (e) {
    if (!ini || e.pointerId !== ini.id) return;
    if (!arrastou && Math.hypot(e.clientX - ini.px, e.clientY - ini.py) < 6) return;
    if (!arrastou) { arrastou = true; fab.classList.add('nf-arrastando'); try { fab.setPointerCapture(e.pointerId); } catch (x) {} }
    colocar(e.clientX - ini.dx, e.clientY - ini.dy);
    e.preventDefault();
  }, { passive: false });
  function soltar(e) {
    if (!ini || (e && e.pointerId !== ini.id)) return;
    if (arrastou) {
      var r = fab.getBoundingClientRect();
      try { localStorage.setItem(CHAVE, JSON.stringify({ fx: r.left / innerWidth, fy: r.top / innerHeight })); } catch (x) {}
      fab.classList.remove('nf-arrastando');
    }
    ini = null;
  }
  window.addEventListener('pointerup', soltar);
  window.addEventListener('pointercancel', soltar);
  /* depois de arrastar, o clique que o navegador dispara não abre o assistente */
  fab.addEventListener('click', function (e) {
    if (arrastou) { e.stopImmediatePropagation(); e.preventDefault(); arrastou = false; }
  }, true);
  /* No celular o robô não pode ficar em cima de botões: depois de alguns segundos parado
     ele se recolhe na borda mais próxima e mostra só a metade. Um toque traz de volta. */
  var celular = window.matchMedia('(max-width: 899px)');
  var timerEspia = null;
  function lado() { var r = fab.getBoundingClientRect(); return (r.left + r.width / 2) < innerWidth / 2 ? 'esq' : 'dir'; }
  function espiar() {
    if (!celular.matches || ini) return;
    fab.classList.remove('nf-espia-esq', 'nf-espia-dir');
    fab.classList.add('nf-espia-' + lado());
  }
  function acordar(depois) {
    fab.classList.remove('nf-espia-esq', 'nf-espia-dir');
    clearTimeout(timerEspia);
    timerEspia = setTimeout(espiar, depois || 3500);
  }
  function encostar() {
    /* ao soltar no celular, gruda na borda mais próxima */
    if (!celular.matches) return;
    var r = fab.getBoundingClientRect();
    var x = lado() === 'esq' ? MARGEM : innerWidth - r.width - MARGEM;
    var p = colocar(x, r.top);
    try { localStorage.setItem(CHAVE, JSON.stringify({ fx: p.x / innerWidth, fy: p.y / innerHeight })); } catch (x2) {}
  }
  var estavaEspiando = false;
  fab.addEventListener('click', function (e) {
    if (estavaEspiando) {
      estavaEspiando = false;
      e.stopImmediatePropagation(); e.preventDefault(); acordar(5000);
    }
  }, true);
  var tocouRobo = false;
  fab.addEventListener('pointerdown', function () {
    tocouRobo = true; clearTimeout(timerEspia);
    estavaEspiando = fab.classList.contains('nf-espia-esq') || fab.classList.contains('nf-espia-dir');
  }, true);
  window.addEventListener('pointerup', function () {
    if (!tocouRobo) return;
    tocouRobo = false;
    if (celular.matches) { setTimeout(encostar, 0); if (!estavaEspiando) acordar(5000); }
  });
  window.addEventListener('scroll', function () { if (celular.matches && !ini) espiar(); }, { passive: true, capture: true });
  acordar(3500);
  window.addEventListener('resize', aplicar);
  new MutationObserver(aplicar).observe(fab, { attributes: true, attributeFilter: ['class'] });
  aplicar();
})();
/* ===== ROBÔ ARRASTÁVEL - FIM ===== */
