/* ===== MASCOTE DA PÁGINA DE ENTRADA ===== */
(function () {
  var robo = document.getElementById('vxRobo');
  if (!robo) return;
  var balao = document.getElementById('vxBalao');
  var img = robo.querySelector('.vx-robo-img');
  var reduzido = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var falas = [
    'Oi! Eu sou o robô do NowFind. Me toca!',
    'Os vídeos aqui embaixo são os apps de verdade.',
    'Uma conta só abre os três apps.',
    'Prefere dia ou noite? Lá dentro você escolhe.',
    'Dá para me levar no celular, na tela de início.',
    'Começar é grátis e não pede cartão.'
  ];
  var i = 0, timer = null;
  function falar(t) {
    balao.textContent = t;
    balao.style.animation = 'none'; void balao.offsetWidth; balao.style.animation = '';
  }
  function proxima() { i = (i + 1) % falas.length; falar(falas[i]); }
  function ciclo() { clearInterval(timer); if (!reduzido) timer = setInterval(proxima, 5200); }
  robo.addEventListener('click', function () {
    proxima(); ciclo();
    img.src = '/assets/brand/robo-encontrei.svg?v=3d';
    robo.classList.remove('pula'); void robo.offsetWidth; if (!reduzido) robo.classList.add('pula');
    setTimeout(function () { img.src = '/assets/brand/robo-parado.svg?v=3d'; }, 1600);
  });
  robo.addEventListener('animationend', function (e) { if (e.animationName === 'vxPula') robo.classList.remove('pula'); });
  /* inclina de leve na direção do mouse */
  if (!reduzido && window.matchMedia('(pointer:fine)').matches) {
    var pendente = false, ultimoX = 0;
    window.addEventListener('mousemove', function (e) {
      ultimoX = e.clientX;
      if (pendente) return; pendente = true;
      requestAnimationFrame(function () {
        pendente = false;
        var r = robo.getBoundingClientRect();
        var d = (ultimoX - (r.left + r.width / 2)) / window.innerWidth;
        robo.style.setProperty('--inclina', Math.max(-8, Math.min(8, d * 18)).toFixed(2) + 'deg');
      });
    }, { passive: true });
  }
  ciclo();

  /* companheiro: aparece quando o mascote sai da tela e comenta cada parte */
  var amigo = document.getElementById('vxAmigo');
  var amigoBalao = document.getElementById('vxAmigoBalao');
  var amigoRobo = document.getElementById('vxAmigoRobo');
  var fechar = document.getElementById('vxAmigoFechar');
  if (!amigo || !('IntersectionObserver' in window)) return;
  var escondido = false;
  try { escondido = sessionStorage.getItem('nf_amigo_off') === '1'; } catch (e) {}
  var partes = [
    ['.vx-temas', 'Dia ou noite? Você escolhe, com a sua cor.'],
    ['.vx-cel-sec', 'Me leva no bolso: adicione à tela de início.'],
    ['#vxDemo', 'Escolha uma função e veja funcionando.'],
    ['#lpPlanos', 'Comece grátis. Sem cartão.'],
    ['.vx-faq', 'Ficou alguma dúvida? Está tudo aqui.'],
    ['.lx-final', 'Bora? Crie sua conta grátis!']
  ].map(function (p) { return { el: document.querySelector(p[0]), fala: p[1] }; }).filter(function (p) { return p.el; });
  var atual = -1, heroiVisivel = true, apagar = null;
  function mostrar() { amigo.hidden = escondido || heroiVisivel; }
  new IntersectionObserver(function (es) { heroiVisivel = es[0].isIntersecting; mostrar(); }, { threshold: 0.1 }).observe(robo);
  var obs = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      var k = partes.findIndex(function (p) { return p.el === e.target; });
      if (k >= 0 && k !== atual) {
        atual = k; amigoBalao.textContent = partes[k].fala;
        amigoBalao.style.animation = 'none'; void amigoBalao.offsetWidth; amigoBalao.style.animation = '';
        clearTimeout(apagar);
        apagar = setTimeout(function () { amigoBalao.textContent = ''; }, window.innerWidth < 700 ? 4000 : 7000);
      }
    });
  }, { rootMargin: '-40% 0px -40% 0px' });
  partes.forEach(function (p) { obs.observe(p.el); });
  amigoRobo.addEventListener('click', function () {
    var prox = partes[Math.min(partes.length - 1, atual + 1)];
    if (prox) prox.el.scrollIntoView({ behavior: reduzido ? 'auto' : 'smooth', block: 'start' });
  });
  fechar.addEventListener('click', function () {
    escondido = true; mostrar();
    try { sessionStorage.setItem('nf_amigo_off', '1'); } catch (e) {}
  });
  mostrar();
})();
/* ===== MASCOTE - FIM ===== */
