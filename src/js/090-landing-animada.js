/* ===== PÁGINA DE VENDAS ANIMADA: palco com os 3 apps e revelação ao rolar ===== */
(function () {
  var palco = document.getElementById('lxPalco');
  if (!palco) return;
  var DUR = 7000;
  var cenas = palco.querySelectorAll('.lx-cena');
  var caps = palco.querySelectorAll('.lx-cap');
  var pausa = document.getElementById('lxPausa');
  var heroi = palco.closest('.lx-hero');
  var reduzido = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var atual = -1, inicio = 0, decorrido = 0, parado = reduzido, visivel = true, timers = [];

  function limpar() { timers.forEach(clearTimeout); timers = []; }
  function depois(ms, fn) { timers.push(setTimeout(fn, ms)); }
  function digitar(el) {
    var txt = el.getAttribute('data-txt') || '';
    el.textContent = '';
    for (var i = 1; i <= txt.length; i++) (function (n) { depois(700 + n * 75, function () { el.textContent = txt.slice(0, n); }); })(i);
  }
  function contar(el) {
    el.textContent = el.getAttribute('data-de');
    if (el.hasAttribute('data-sobe')) {
      var alvo = Number(el.getAttribute('data-sobe')), passos = 24;
      for (var k = 1; k <= passos; k++) (function (n) { depois(500 + n * 70, function () { el.textContent = Math.round(alvo * n / passos).toLocaleString('pt-BR'); }); })(k);
      return;
    }
    depois(4300, function () { el.textContent = el.getAttribute('data-para'); });
  }
  function mostrar(n) {
    limpar();
    atual = n; decorrido = 0; inicio = Date.now();
    palco.setAttribute('data-cap', String(n));
    if (heroi) heroi.setAttribute('data-cap', String(n));
    Array.prototype.forEach.call(cenas, function (c, i) {
      c.classList.remove('ativa');
      if (i === n) { void c.offsetWidth; c.classList.add('ativa'); }
    });
    var c = cenas[n];
    Array.prototype.forEach.call(c.querySelectorAll('.lx-digita'), function (el) { reduzido ? (el.textContent = el.getAttribute('data-txt')) : digitar(el); });
    Array.prototype.forEach.call(c.querySelectorAll('.lx-cont'), function (el) { reduzido ? (el.textContent = el.getAttribute('data-para')) : contar(el); });
  }
  function quadro() {
    if (!parado && visivel && document.visibilityState !== 'hidden') {
      decorrido = Date.now() - inicio;
      if (decorrido >= DUR) { mostrar((atual + 1) % cenas.length); decorrido = 0; }
    } else inicio = Date.now() - decorrido;
    Array.prototype.forEach.call(caps, function (b, i) {
      b.querySelector('b').style.width = (i < atual ? 100 : i === atual ? Math.min(100, decorrido / DUR * 100) : 0) + '%';
    });
    requestAnimationFrame(quadro);
  }
  function marcarPausa() {
    palco.classList.toggle('parado', parado);
    pausa.setAttribute('aria-label', parado ? 'Continuar animação' : 'Pausar animação');
    pausa.innerHTML = parado ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>';
  }
  Array.prototype.forEach.call(caps, function (b) {
    b.addEventListener('click', function () { mostrar(Number(b.getAttribute('data-ir'))); });
  });
  pausa.addEventListener('click', function () { parado = !parado; marcarPausa(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { visivel = es[0].isIntersecting; palco.classList.toggle('parado', parado || !visivel); }, {threshold: 0.15}).observe(palco);
    var obs = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('visto'); obs.unobserve(e.target); } });
    }, {threshold: 0.18});
    Array.prototype.forEach.call(document.querySelectorAll('#landing .lx-revela'), function (el) { obs.observe(el); });
  } else {
    Array.prototype.forEach.call(document.querySelectorAll('#landing .lx-revela'), function (el) { el.classList.add('visto'); });
  }
  var botaoTema = document.getElementById('lxTema');
  function marcarTema() {
    var dia = document.documentElement.classList.contains('lx-dia');
    if (botaoTema) botaoTema.setAttribute('aria-label', dia ? 'Mudar para o modo noite' : 'Mudar para o modo dia');
  }
  if (botaoTema) botaoTema.addEventListener('click', function () {
    var dia = document.documentElement.classList.toggle('lx-dia');
    try { localStorage.setItem('nowfind_land_tema', dia ? 'dia' : 'noite'); } catch (e) {}
    marcarTema();
  });
  marcarTema();
  marcarPausa();
  mostrar(0);
  requestAnimationFrame(quadro);
})();
/* ===== PÁGINA DE VENDAS ANIMADA - FIM ===== */
