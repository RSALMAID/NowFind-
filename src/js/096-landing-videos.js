/* ===== PÁGINA DE VENDAS COM VÍDEOS REAIS ===== */
(function () {
  var landing = document.getElementById('landing');
  if (!landing) return;
  /* um visual só: remove o modo dia que existia antes */
  document.documentElement.classList.remove('lx-dia');
  try { localStorage.removeItem('nowfind_land_tema'); } catch (e) {}

  var reduzido = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* revelação ao rolar (o palco antigo fazia isso) */
  var revelar = landing.querySelectorAll('.lx-revela');
  if ('IntersectionObserver' in window && !reduzido) {
    var obsR = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('visto'); obsR.unobserve(e.target); } });
    }, { threshold: 0.12 });
    Array.prototype.forEach.call(revelar, function (el) { obsR.observe(el); });
  } else {
    Array.prototype.forEach.call(revelar, function (el) { el.classList.add('visto'); });
  }

  /* vídeos da abertura: só tocam quando aparecem; com movimento reduzido ficam parados no pôster */
  function tocar(v) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
  var heroi = landing.querySelectorAll('.vx-hero video, video.vx-auto');
  /* no celular, os três vídeos ficam um embaixo do outro: só toca o que está na tela */
  Array.prototype.forEach.call(heroi, function (v) {
    if (reduzido) { v.removeAttribute('autoplay'); v.pause(); }
  });
  if ('IntersectionObserver' in window) {
    var obsV = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting && !reduzido && !v.dataset.parado) tocar(v); else v.pause();
      });
    }, { threshold: 0.2 });
    Array.prototype.forEach.call(heroi, function (v) { obsV.observe(v); });
  }

  /* player com abas */
  var player = document.getElementById('vxPlayer');
  if (!player) return;
  var abas = player.querySelectorAll('.vx-aba');
  var tela = player.querySelector('.vx-tela');
  var video = document.getElementById('vxVideo');
  var videoCel = document.getElementById('vxVideoCel');
  var cel = player.querySelector('.vx-cel-tela');
  var endereco = document.getElementById('vxEndereco');
  var pausa = document.getElementById('vxPausa');
  var atual = -1, parado = reduzido, visivel = false;

  function ativo() { return abas[atual] && abas[atual].dataset.cel ? videoCel : video; }
  function marcarPausa() {
    pausa.classList.toggle('parado', parado);
    pausa.setAttribute('aria-label', parado ? 'Continuar vídeo' : 'Pausar vídeo');
  }
  function escolher(i, rolar) {
    if (i === atual) return;
    atual = (i + abas.length) % abas.length;
    var aba = abas[atual], nome = aba.dataset.v, ehCel = !!aba.dataset.cel;
    Array.prototype.forEach.call(abas, function (b, k) {
      b.setAttribute('aria-selected', String(k === atual));
      b.tabIndex = k === atual ? 0 : -1;
      b.style.setProperty('--c', b.dataset.cor);
      b.querySelector('em').style.width = '0%';
    });
    if (rolar && aba.scrollIntoView && window.innerWidth < 1100) aba.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduzido ? 'auto' : 'smooth' });
    tela.classList.toggle('vx-modo-cel', ehCel);
    cel.hidden = !ehCel;
    video.pause(); videoCel.pause();
    var v = ehCel ? videoCel : video;
    v.poster = '/assets/demo/' + nome + '.jpg';
    v.src = '/assets/demo/' + nome + '.mp4';
    v.setAttribute('aria-label', 'Gravação: ' + aba.querySelector('b').textContent + '. ' + aba.querySelector('span').textContent);
    endereco.textContent = nome.indexOf('library') === 0 ? 'nowfind.dev/library' : nome.indexOf('study') === 0 ? 'nowfind.dev/study' : 'nowfind.dev';
    if (visivel && !parado) tocar(v);
  }
  Array.prototype.forEach.call(abas, function (b, k) {
    b.addEventListener('click', function () { parado = false; marcarPausa(); escolher(k, true); var v = ativo(); if (v.paused) tocar(v); });
    b.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); escolher(atual + 1, true); abas[atual].focus(); }
      if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); escolher(atual - 1, true); abas[atual].focus(); }
    });
  });
  [video, videoCel].forEach(function (v) {
    v.addEventListener('timeupdate', function () {
      if (v !== ativo() || !v.duration) return;
      abas[atual].querySelector('em').style.width = Math.min(100, v.currentTime / v.duration * 100) + '%';
    });
    v.addEventListener('ended', function () { if (v === ativo() && !parado) escolher(atual + 1, true); });
  });
  pausa.addEventListener('click', function () {
    var v = ativo();
    parado = !parado; marcarPausa();
    if (parado) v.pause(); else tocar(v);
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      visivel = es[0].isIntersecting;
      var v = ativo();
      if (!v) return;
      if (visivel && !parado) tocar(v); else v.pause();
    }, { threshold: 0.3 }).observe(tela);
  } else { visivel = true; }

  /* links da faixa e do menu abrem a função certa */
  Array.prototype.forEach.call(landing.querySelectorAll('[data-vx-ir]'), function (a) {
    a.addEventListener('click', function () { parado = false; marcarPausa(); escolher(Number(a.dataset.vxIr), false); });
  });

  marcarPausa();
  escolher(0, false);
})();
/* ===== PÁGINA DE VENDAS COM VÍDEOS - FIM ===== */
