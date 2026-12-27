/* ===== PÁGINA DE ENTRADA: o que a pessoa escreve vai para o lugar =====
   Tudo aqui roda no navegador. Nada do que é digitado nas demonstrações é enviado. */
(function () {
  var raiz = document.getElementById('landing');
  if (!raiz) return;
  var html = document.documentElement, ligada = false;
  try { localStorage.removeItem('nowfind_land_tema'); } catch (e) {}
  /* só monta quando a página de entrada está na tela (quem já entrou não gasta nada com ela) */
  var metaCor = document.querySelector('meta[name="theme-color"]'), corDoApp = metaCor ? metaCor.content : '', corDoTopo = '#070B18', corDaConta = '#1B2668';
  /* barra do navegador no celular: acompanha a página de entrada e a tela de criar conta */
  var telaConta = document.getElementById('auth');
  function onde() { return html.classList.contains('nf-land') ? 'site' : telaConta && getComputedStyle(telaConta).display !== 'none' ? 'conta' : 'app'; }
  function pintarBarra() { if (metaCor) metaCor.content = { site: corDoTopo, conta: corDaConta, app: corDoApp }[onde()]; }
  function ligar() {
    var aqui = onde();
    if (aqui !== ligar.antes) { ligar.antes = aqui; pintarBarra(); }
    if (!ligada && aqui === 'site') { ligada = true; iniciar(); }
  }
  ligar.antes = 'app';
  [html, telaConta].forEach(function (e) { if (e) new MutationObserver(ligar).observe(e, { attributes: true, attributeFilter: ['class'] }); });
  ligar();

  function iniciar() {
    var reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches || !raiz.animate || !('IntersectionObserver' in window);
    var estreito = window.matchMedia('(max-width: 759px)'), rede = navigator.connection || {};
    var economia = !!rede.saveData || /2g/.test(rede.effectiveType || '');
    function um(s, r) { return (r || raiz).querySelector(s); }
    function todos(s, r) { return Array.from((r || raiz).querySelectorAll(s)); }
    function cria(tag, classe, texto) { var e = document.createElement(tag); if (classe) e.className = classe; if (texto != null) e.textContent = texto; return e; }
    /* mesmo tamanho do texto original: troca letra por letra */
    function simples(s) { return Array.from(String(s)).map(function (c) { return c.normalize('NFD').charAt(0).toLowerCase(); }).join(''); }
    function maiuscula(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
    function marcar(lista, i, attr) { lista.forEach(function (b, k) { b.setAttribute(attr || 'aria-pressed', String(k === i)); }); }
    function aoVer(el, fn, op) {
      if (!('IntersectionObserver' in window)) { fn(true); return; }
      new IntersectionObserver(function (es) { fn(es[es.length - 1].isIntersecting); }, op || { threshold: 0.35 }).observe(el);
    }
    function umaVez(el, fn, op) { var foi = false; aoVer(el, function (v) { if (v && !foi) { foi = true; fn(); } }, op); }

    /* ================= MOVIMENTO: um botão para tudo ================= */
    var parado = false, avisar = [], presas = [], pausa = um('#enPausa');
    if (!reduzido) raiz.classList.add('s-anima');
    function aoPausar(fn) { avisar.push(fn); }
    pausa.hidden = reduzido;
    pausa.addEventListener('click', function () {
      parado = !parado; raiz.classList.toggle('s-parou', parado); pausa.setAttribute('aria-pressed', String(parado)); um('span', pausa).textContent = parado ? 'Continuar as animações' : 'Pausar as animações';
      /* o que está no ar congela e depois segue do mesmo ponto */
      if (parado) presas = (raiz.getAnimations ? raiz.getAnimations({ subtree: true }) : []).filter(function (a) { return a.playState === 'running' && !a.animationName && !a.transitionProperty; });
      presas.forEach(function (a) { if (parado) a.pause(); else a.play(); }); if (!parado) presas = [];
      avisar.forEach(function (f) { f(parado); });
    });
    /* espera que só conta o tempo em que a cena está à vista e ninguém pausou; `vale` diz se ainda é a vez dela */
    function espera(ms, cena, vale) {
      return new Promise(function (ok) {
        var falta = ms, antes = performance.now();
        (function volta() {
          var t = performance.now(), d = Math.min(t - antes, 250); antes = t;
          if (vale && !vale()) { ok(false); return; }
          if (!parado && !document.hidden && (!cena || cena.nfVe)) falta -= d;
          if (falta <= 0) { ok(true); return; }
          setTimeout(volta, Math.max(16, Math.min(falta, 110)));
        })();
      });
    }
    function cenario(el, op) { el.nfVe = false; aoVer(el, function (v) { el.nfVe = v; }, op || { threshold: 0.2 }); return el; }
    function acabou(an) { return an.finished.catch(function () {}); }
    if (!reduzido) todos('.s-pousa').forEach(function (e) { umaVez(e, function () { e.classList.add('s-viu'); }, { threshold: 0, rootMargin: '0px 0px -12% 0px' }); });

    /* ---------- topo ---------- */
    var topo = um('.s-topo');
    function fio() { topo.classList.toggle('s-solto', window.scrollY > 8); }
    window.addEventListener('scroll', fio, { passive: true }); fio();
    /* visita ao site com a conta aberta (/?site): o topo só mostra "Abrir o NowFind" */
    try { if (html.classList.contains('nf-site') && localStorage.getItem('nowfind_token')) { um('.s-topo [data-lp=cadastro]').hidden = true; todos('.s-hero [data-lp=cadastro],.s-final [data-lp=cadastro]').forEach(function (b) { b.textContent = 'Abrir o NowFind'; }); } } catch (e) {}
    var links = todos('.s-menu a');
    links.forEach(function (l) { aoVer(um(l.getAttribute('href')), function (v) { if (v) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current'); }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 }); });

    /* ================= ABERTURA ================= */
    /* o título é feito de peças: o mouse ou o toque espalha, e cada letra volta para o lugar */
    var empurrar = function () {}, lema = um('#enLema');
    if (!reduzido) (function () {
      var linhas = [cria('b'), um('span', lema)]; linhas[0].style.font = 'inherit'; linhas[0].textContent = lema.firstChild.textContent.trim(); lema.setAttribute('aria-label', lema.textContent.trim()); lema.replaceChild(linhas[0], lema.firstChild); linhas[0].style.display = 'block';
      linhas.forEach(function (l) { l.setAttribute('aria-hidden', 'true'); l.nfTx = l.textContent; });
      function largura(l) { var g = document.createRange(); g.selectNodeContents(l); return g.getBoundingClientRect().width; }
      function partir() {
        linhas.forEach(function (l) {
          l.style.letterSpacing = ''; l.textContent = l.nfTx; var inteira = largura(l); l.textContent = '';
          l.nfTx.split('').forEach(function (c) { l.appendChild(c === ' ' ? document.createTextNode(' ') : cria('i', '', c)); });
          var cs = getComputedStyle(l), fs = parseFloat(cs.fontSize); l.style.letterSpacing = (parseFloat(cs.letterSpacing) / fs + (inteira - largura(l)) / l.nfTx.length / fs).toFixed(4) + 'em';
        });
        letras = todos('i', lema).map(function (e) { return { e: e, x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0 }; });
      }
      var letras = [], rodando = false, antes = 0, sobra = 0;
      partir(); if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(function () { if (!rodando) partir(); });
      function medir() { letras.forEach(function (p) { var b = p.e.getBoundingClientRect(); p.cx = b.left + b.width / 2; p.cy = b.top + b.height / 2 + window.scrollY; }); }
      function quadro(t) {
        sobra = Math.min(60, sobra + t - antes); antes = t;
        while (sobra >= 16) { sobra -= 16; letras.forEach(function (p) { ['x', 'y', 'r'].forEach(function (k) { p['v' + k] = (p['v' + k] - p[k] * 0.085) * 0.85; p[k] += p['v' + k]; }); }); }
        var vivo = false;
        letras.forEach(function (p) {
          if (Math.abs(p.x) + Math.abs(p.y) + Math.abs(p.r) + Math.abs(p.vx) + Math.abs(p.vy) > 0.15) { vivo = true; p.e.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px) rotate(' + p.r.toFixed(1) + 'deg)'; }
          else if (p.e.style.transform) { p.x = p.y = p.r = p.vx = p.vy = p.vr = 0; p.e.style.transform = ''; }
        });
        if (vivo) requestAnimationFrame(quadro); else rodando = false;
      }
      empurrar = function (x, y, forca, raio) {
        if (!rodando) { medir(); rodando = true; antes = performance.now(); sobra = 0; requestAnimationFrame(quadro); }
        letras.forEach(function (p) { var dx = p.cx - x, dy = p.cy - y - window.scrollY, d = Math.hypot(dx, dy) || 1; if (d > raio) return; var f = (1 - d / raio) * forca; p.vx += dx / d * f; p.vy += dy / d * f; p.vr += dx / d * f * 0.8; });
      };
      lema.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') empurrar(e.clientX, e.clientY, Math.min(7, Math.hypot(e.movementX, e.movementY) * 0.45), 120); });
      lema.addEventListener('pointerdown', function (e) { empurrar(e.clientX, e.clientY, 22, lema.offsetWidth * 0.6); });
    })();

    var hero = cenario(um('#enHero')), palco = um('#enPalco'), deck = um('#enDeck'), robo = um('#enRoboHero'), papeis = um('#enPapeis');
    var APPS = ['nowfind', 'study', 'library'], cartoes = todos('#enApps li'), janelas = APPS.map(function (a) { return um('.s-app[data-app=' + a + ']', deck); });
    /* o que está na cabeça, em cada app: [no computador, no celular] */
    var IDEIAS = { nowfind: [['alinhar o site hoje 11h', 'marceneiro amanhã 10h', 'apresentação quinta 15h'], ['alinhar o site 11h', 'almoço com a Júlia', 'pilates 18h']],
      study: [['estudar ciclo de Calvin', 'leis de Newton para a prova', 'revisar os cartões'], ['ciclo de Calvin', 'leis de Newton', 'revisar cartões']],
      library: [['ler O Mapa das Horas', '24 livros este ano', 'Mar de Dentro, página 80'], ['O Mapa das Horas', 'Mar de Dentro', 'A Última Estação']] };
    var CORES_PAPEL = ['#FFE27A', '#B3D8FF', '#FFB3CF', '#B5EBC4', '#FFCFA3', '#D9C6FF'], atual = 0, vez = 0;
    function pose(p, pula) { robo.dataset.pose = p; if (pula) { robo.classList.remove('s-pula'); void robo.offsetWidth; robo.classList.add('s-pula'); } }
    function posicionar() { janelas.forEach(function (j, k) { j.dataset.pos = (k - atual + 3) % 3; }); cartoes.forEach(function (c, k) { c.classList.toggle('s-on', k === atual); c.classList.remove('s-corre'); um('button', c).setAttribute('aria-pressed', String(k === atual)); }); }
    function trazer(k) {
      if (k === atual) return; var sai = janelas[atual]; atual = k;
      if (reduzido || estreito.matches) { posicionar(); return; }
      /* a janela da frente desce e volta por trás da pilha */
      sai.classList.add('s-sai'); posicionar(); sai.dataset.pos = 0;
      setTimeout(function () { sai.style.transition = 'none'; sai.classList.remove('s-sai'); sai.dataset.pos = (janelas.indexOf(sai) - atual + 3) % 3; sai.style.opacity = '0'; void sai.offsetWidth; sai.style.transition = ''; sai.style.opacity = ''; }, 380);
    }
    function lados() { return window.matchMedia('(min-width: 1180px)').matches; }
    function papel(texto, vaga, cor) {
      var p = cria('span', 's-papel', texto); p.dataset.vaga = vaga; p.style.setProperty('--papel', cor); papeis.appendChild(p);
      var a = p.getBoundingClientRect(), t = lema.getBoundingClientRect(), x = lados() ? t.left + t.width / 2 - a.left - a.width / 2 : 0, y = lados() ? t.top + t.height / 2 - a.top : -34;
      p.animate([{ transform: 'translate(' + x * 0.55 + 'px,' + y * 0.55 + 'px) scale(.25)', opacity: 0 }, { opacity: 1, offset: 0.35 }, { transform: 'none', opacity: 1 }], { duration: lados() ? 780 : 480, easing: 'cubic-bezier(.2,1.25,.35,1)' });
      if (lados()) empurrar(t.left + t.width / 2, t.bottom + 20, 5, t.width * 0.6);
      return p;
    }
    function voar(p, alvo) {
      var a = p.getBoundingClientRect(), b = alvo.getBoundingClientRect(), x = b.left + b.width / 2 - a.left - a.width / 2, y = b.top + b.height / 2 - a.top - a.height / 2, k = Math.max(0.45, Math.min(1, b.height / a.height));
      alvo.style.setProperty('--papel', p.style.getPropertyValue('--papel')); p.style.animationPlayState = 'paused';
      var an = p.animate([{ transform: 'none', rotate: getComputedStyle(p).rotate, offset: 0 }, { transform: 'translate(' + x * 0.4 + 'px,' + (y * 0.4 - (lados() ? 70 : 34)) + 'px) scale(1.08)', rotate: (x > 0 ? 9 : -9) + 'deg', offset: 0.42 }, { transform: 'translate(' + x + 'px,' + y + 'px) scale(' + k + ')', rotate: '0deg', offset: 1 }], { duration: lados() ? 900 : 640, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'forwards' });
      return acabou(an).then(function () { p.remove(); alvo.classList.remove('s-tapa', 's-chega'); void alvo.offsetWidth; alvo.classList.add('s-chega'); });
    }
    function tapar(k, sim) { todos('.s-alvo', janelas[k]).forEach(function (a) { a.classList.remove('s-chega'); a.classList.toggle('s-tapa', sim); }); }
    async function rodar(k) {
      var minha = ++vez, vale = function () { return minha === vez; }, cor = 0, nova = true;
      todos('.s-papel', papeis).forEach(function (p) { p.remove(); }); tapar(k, true); trazer(k); posicionar();
      while (vale()) {
        var app = APPS[atual], largo = !estreito.matches, frases = IDEIAS[app][largo ? 0 : 1], alvos = todos('.s-alvo', janelas[atual]), li = cartoes[atual], soltos = [];
        li.style.setProperty('--dura', (largo ? 7.6 : 7.2) + 's'); li.classList.remove('s-corre'); void li.offsetWidth; li.classList.add('s-corre');
        pose('pensando');
        if (lados()) { for (var i = 0; i < 3; i++) { soltos.push(papel(frases[i], (nova ? i : i + 3) % 6, CORES_PAPEL[cor++ % 6])); if (!await espera(150, hero, vale)) return; } nova = !nova; }
        if (!await espera(lados() ? 1300 : 250, hero, vale)) return;
        var fim = [];
        for (var n = 0; n < 3; n++) {
          var p = soltos[n]; if (!p) { p = papel(frases[n], n, CORES_PAPEL[cor++ % 6]); if (!await espera(620, hero, vale)) return; }
          fim.push(voar(p, alvos[n])); if (!await espera(lados() ? 380 : 420, hero, vale)) return;
        }
        await Promise.all(fim); if (!vale()) return;
        pose('encontrei', true); if (!await espera(2600, hero, vale)) return;
        pose('parado'); var antes = atual, prox = (atual + 1) % 3; tapar(prox, true); trazer(prox); posicionar();
        if (!await espera(900, hero, vale)) return; tapar(antes, false);
      }
    }
    var trocouParado = false;
    function mostrarApp(k) {
      if (reduzido) { atual = k; posicionar(); return; }
      if (!parado) { rodar(k); return; }
      /* com tudo pausado, a janela escolhida aparece inteira, sem papéis */
      vez++; trocouParado = true; todos('.s-papel', papeis).forEach(function (p) { p.remove(); }); janelas.forEach(function (j, n) { tapar(n, false); }); trazer(k); posicionar(); pose('parado');
    }
    aoPausar(function (p) { if (!p && trocouParado) { trocouParado = false; rodar(atual); } });
    todos('[data-ir]').forEach(function (b, k) { b.addEventListener('click', function () { mostrarApp(k); }); });
    todos('.s-tira').forEach(function (b, k) { b.addEventListener('click', function () { if (k !== atual) mostrarApp(k); }); });
    if (!reduzido) {
      tapar(0, true); setTimeout(function () { rodar(0); }, 500);
      /* a pilha acompanha o mouse e se endireita quando a página desce */
      var pede = false, mx = 0;
      var endireitar = function () { pede = false; if (estreito.matches || !hero.nfVe) return; var r = palco.getBoundingClientRect(), f = Math.max(0, Math.min(1, (window.innerHeight * 0.72 - r.top) / (window.innerHeight * 0.6))); deck.style.setProperty('--g', (9 - 9 * f).toFixed(2) + 'deg'); deck.style.setProperty('--gy', (parado ? 0 : mx * 2.4).toFixed(2) + 'deg'); };
      var pedir = function () { if (!pede) { pede = true; requestAnimationFrame(endireitar); } };
      window.addEventListener('scroll', pedir, { passive: true }); window.addEventListener('resize', pedir);
      if (window.matchMedia('(pointer: fine)').matches) hero.addEventListener('pointermove', function (e) { mx = e.clientX / window.innerWidth * 2 - 1; pedir(); });
      setTimeout(pedir, 300);
    } else posicionar();

    /* ================= EXPERIMENTE ================= */
    var MATERIAS = [['fisica', 'Física'], ['quimica', 'Química'], ['biologia', 'Biologia'], ['matematica', 'Matemática'], ['calculo', 'Cálculo'], ['algebra', 'Álgebra'], ['historia', 'História'], ['geografia', 'Geografia'], ['portugues', 'Português'], ['redacao', 'Redação'], ['ingles', 'Inglês'], ['espanhol', 'Espanhol'], ['filosofia', 'Filosofia'], ['sociologia', 'Sociologia'], ['anatomia', 'Anatomia'], ['direito', 'Direito'], ['economia', 'Economia'], ['estatistica', 'Estatística'], ['contabilidade', 'Contabilidade'], ['programacao', 'Programação']];
    var AUTORES = [['dom casmurro', 'Dom Casmurro', 'Machado de Assis'], ['quincas borba', 'Quincas Borba', 'Machado de Assis'], ['bras cubas', 'Memórias Póstumas de Brás Cubas', 'Machado de Assis'], ['o alienista', 'O Alienista', 'Machado de Assis'], ['o cortico', 'O Cortiço', 'Aluísio Azevedo'], ['iracema', 'Iracema', 'José de Alencar'], ['vidas secas', 'Vidas Secas', 'Graciliano Ramos'], ['capitaes da areia', 'Capitães da Areia', 'Jorge Amado'], ['a hora da estrela', 'A Hora da Estrela', 'Clarice Lispector'], ['grande sertao', 'Grande Sertão: Veredas', 'Guimarães Rosa'], ['torto arado', 'Torto Arado', 'Itamar Vieira Junior'], ['pequeno principe', 'O Pequeno Príncipe', 'Antoine de Saint-Exupéry'], ['o alquimista', 'O Alquimista', 'Paulo Coelho'], ['habitos atomicos', 'Hábitos Atômicos', 'James Clear'], ['sapiens', 'Sapiens', 'Yuval Noah Harari'], ['o hobbit', 'O Hobbit', 'J. R. R. Tolkien'], ['pai rico', 'Pai Rico, Pai Pobre', 'Robert Kiyosaki'], ['harry potter', '', 'J. K. Rowling']];

    function entender(bruto) {
      var texto = String(bruto || '').replace(/\s+/g, ' ').trim().slice(0, 80);
      if (!texto) return null;
      var n = simples(texto);
      /* mesma leitura de datas da agenda do NowFind */
      var lido = typeof window.__nfCalInterpretar === 'function' ? window.__nfCalInterpretar(texto) : null;
      if (!lido && typeof window.__nfCalInterpretar === 'function') return { falta: true };
      var r = { texto: texto, titulo: lido ? lido.titulo : maiuscula(texto), dia: lido && lido.temDia ? lido.dia : null, minutos: lido ? lido.minutos : null };
      var conhecido = AUTORES.find(function (a) { return n.indexOf(a[0]) >= 0; });
      var materia = MATERIAS.find(function (m) { return new RegExp('\\b' + m[0] + '\\b').test(n); });
      var documento = /\b(ler|reler|leitura)\b.*\b(e-?mails?|mensage\w*|contratos?|relatorios?|propostas?|edital|atas?|manual|documentos?|exames?)\b/.test(n);
      var dePapel = /\b(provas?|simulados?|enem|vestibular|concurso|seminario|tcc|trabalho|apresentac\w*)\b/.test(n);
      var estudoForte = /\b(provas?|simulados?|estudar|estudos?|enem|vestibular|concurso|tcc|vocabulario|exercicios?|seminario|materia|capitulo|resumir|resumo)\b/.test(n) || /\btrabalho (de|da|do) /.test(n) && !!materia;
      var livro = !documento && (!!conhecido || /\b(ler|reler|lendo|leitura|livros?|romance|gibi|manga|hq|isbn)\b/.test(n) || /\b97[89][\d-]{10,14}\b/.test(n));
      /* estudo com dia marcado e sem prova é tarefa na agenda, não material */
      var estudo = (estudoForte || (materia && !livro && r.minutos == null)) && (dePapel || !r.dia);
      if (estudo) {
        r.app = 'study';
        r.tipo = dePapel && !/\bestudar\b/.test(n) ? 'prova' : 'material';
        r.materia = materia ? materia[1] : '';
        var nome = /\bsimulados?\b/.test(n) ? 'Simulado' : /\btrabalho\b/.test(n) ? 'Trabalho' : /\b(seminario|tcc|apresentac\w*)\b/.test(n) ? 'Apresentação' : 'Prova';
        r.fala = r.tipo === 'material' ? 'Estudo. Vai para a matéria certa no Study.' : nome + (r.dia ? '. O Study conta os dias até lá.' : '. Coloque a data e o Study conta os dias.');
      } else if (livro) {
        r.app = 'library';
        var t = r.titulo.replace(/^(?:quero |preciso |vou )?(?:come[çc]ar a ler|terminar de ler|voltar a ler|terminar|reler|ler|lendo|comprar|leitura d[eoa])\s+(?=\S)/i, '').replace(/^(?:[Oo] |[Uu]m )?[Ll]ivro\s+(?=[A-ZÀ-Ú0-9])/, '');
        var isbn = /^[\d-]{10,17}$/.test(t);
        r.titulo = conhecido && conhecido[1] ? conhecido[1] : maiuscula(t);
        r.autor = conhecido ? conhecido[2] : '';
        r.situacao = /\bcomprar\b/.test(n) ? 'Quero comprar' : /\b(lendo|comecar|terminar|voltar)\b/.test(n) ? 'Lendo' : 'Na estante';
        r.fala = isbn ? 'Um ISBN. O Library acha o livro por ele.' : r.situacao === 'Quero comprar' ? 'Livro para comprar. O Library guarda essa lista.' : 'Livro. Vai para a sua estante no Library.';
      } else {
        r.app = 'nowfind';
        r.diaTodo = r.minutos == null && !!r.dia && /\b(aniversario|casamento|festa|show|viagem|ferias|feriado|consulta|medico|dentista|exame|reuniao|encontro|jantar|almoco|voo|formatura)\b/.test(n);
        r.tipo = r.minutos != null || r.diaTodo ? 'evento' : 'tarefa';
        r.fala = r.tipo === 'evento' ? 'Compromisso. Vai para a agenda do NowFind.' : r.dia ? 'Tarefa com prazo. Vai para o NowFind.' : 'Tarefa. No NowFind você põe prazo e prioridade.';
      }
      return r;
    }
    function meiaNoite(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
    function dias(d) { return Math.round((meiaNoite(d) - meiaNoite(new Date())) / 864e5); }
    function porExtenso(d) { var k = dias(d); return (k === 0 ? 'hoje, ' : k === 1 ? 'amanhã, ' : '') + d.toLocaleDateString('pt-BR', k === 0 || k === 1 ? { day: 'numeric', month: 'long' } : { weekday: 'long', day: 'numeric', month: 'long' }); }
    function hora(m) { return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
    /* a linha de baixo do cartão: o que o app entendeu */
    function detalhe(r) {
      if (r.app === 'library') return [r.autor, r.situacao].filter(Boolean).join(', ');
      if (r.app === 'study') return (r.materia ? r.materia + (r.dia ? ', ' : '') : '') + (r.dia ? porExtenso(r.dia) : r.tipo === 'prova' ? (r.materia ? ', ' : '') + 'falta marcar a data' : r.materia ? '' : 'Escolha a matéria');
      var quando = r.dia ? porExtenso(r.dia) : r.tipo === 'evento' ? 'hoje' : 'Sem prazo';
      return maiuscula(quando) + (r.minutos != null ? ', às ' + hora(r.minutos) : r.diaTodo ? ', dia todo' : '');
    }
    var cxExp = cenario(um('#enExp'), { threshold: 0.6 }), campo = um('#enTexto'), exemplos = todos('#enEx button'), roboEx = um('#enRobo'), fala = um('#enFala'), guardado = um('#enGuardado'), destinos = todos('#enDestinos li'), cta = um('#enCta'), ultimo = null, volta, vezEx = 0, sozinho = false;
    var ROBO = '/assets/brand/robo-';
    function roboDiz(desenho, texto) { roboEx.src = ROBO + desenho + '.svg?v=3d'; fala.textContent = texto; }
    async function porNoLugar(texto, demonstra) {
      var r = entender(texto), minha = ++vezEx; if (!r) { campo.focus(); return; }
      exemplos.forEach(function (b) { b.setAttribute('aria-pressed', String(b.textContent === texto)); });
      clearTimeout(volta); todos('.s-bilhete', cxExp).forEach(function (b) { b.remove(); }); destinos.forEach(function (d) { d.classList.remove('s-aqui'); }); guardado.hidden = true;
      if (r.falta) { ultimo = null; roboDiz('parado', 'Faltou dizer o quê. Tente “dentista sexta 9:30”.'); return; }
      ultimo = demonstra ? null : r; cta.textContent = demonstra ? 'Criar conta grátis' : 'Criar conta e guardar';
      var alvo = destinos.find(function (d) { return d.dataset.app === r.app; });
      if (!reduzido) {
        /* o que foi escrito vira um papel e vai para o app certo */
        roboDiz('pensando', 'Deixa eu ver...'); var b = cria('span', 's-bilhete', r.texto), cx = cxExp.getBoundingClientRect(), c = campo.getBoundingClientRect(), d = alvo.getBoundingClientRect(); cxExp.appendChild(b);
        var x0 = c.left - cx.left + 14, y0 = c.top - cx.top + 10, w = b.offsetWidth, h = b.offsetHeight, x1 = d.left - cx.left + d.width / 2 - w / 2, y1 = d.top - cx.top + d.height / 2 - h / 2;
        await acabou(b.animate([{ transform: 'translate(' + x0 + 'px,' + y0 + 'px) rotate(-2deg)', offset: 0 }, { transform: 'translate(' + ((x0 + x1) / 2 + 26) + 'px,' + (y0 + (y1 - y0) * 0.3) + 'px) rotate(6deg) scale(1.07)', offset: 0.45 }, { transform: 'translate(' + x1 + 'px,' + y1 + 'px) rotate(0deg) scale(.3)', opacity: 1, offset: 0.94 }, { transform: 'translate(' + x1 + 'px,' + y1 + 'px) scale(.2)', opacity: 0, offset: 1 }], { duration: 760, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'forwards' })); b.remove();
        if (minha !== vezEx) return;
      }
      alvo.classList.add('s-aqui'); roboDiz('encontrei', r.fala); volta = setTimeout(function () { roboEx.src = ROBO + 'parado.svg?v=3d'; }, 2600);
      um('#enOndeTit').textContent = r.titulo; um('#enOndeSub').textContent = maiuscula(detalhe(r)); void guardado.offsetWidth; guardado.hidden = false;
      if (!demonstra && guardado.getBoundingClientRect().bottom > window.innerHeight - 12) guardado.scrollIntoView({ block: 'end', behavior: reduzido ? 'auto' : 'smooth' });
    }
    /* os exemplos se escrevem sozinhos uma vez, até a pessoa mexer */
    function assumir() { fala.setAttribute('role', 'status'); if (!sozinho) return; sozinho = false; campo.value = ''; campo.readOnly = false; }
    async function demonstrar() {
      sozinho = true; var vale = function () { return sozinho; };
      for (var i = 1; i < 4 && sozinho; i++) {
        var t = exemplos[i % 3].textContent;
        for (var k = 1; k <= t.length; k++) { if (!await espera(42, cxExp, vale)) return; campo.value = t.slice(0, k); }
        if (!await espera(260, cxExp, vale)) return; porNoLugar(t, true); if (!await espera(3300, cxExp, vale)) return;
      }
      if (sozinho) { sozinho = false; campo.value = ''; }
    }
    um('#enPedido').addEventListener('submit', function (e) { e.preventDefault(); var t = campo.value || campo.placeholder; sozinho = false; campo.value = t; campo.blur(); porNoLugar(t); });
    campo.addEventListener('pointerdown', assumir); campo.addEventListener('focus', assumir);
    exemplos.forEach(function (b) { b.addEventListener('click', function () { sozinho = false; campo.value = b.textContent; porNoLugar(b.textContent); }); });
    if (!reduzido) umaVez(cxExp, function () { setTimeout(function () { if (document.activeElement !== campo && !vezEx && !campo.value) demonstrar(); }, 500); }, { threshold: 0.6 });
    /* "Criar conta e guardar": o texto fica no aparelho até a pessoa entrar no app certo */
    guardado.addEventListener('click', function (e) {
      if (!e.target.closest('#enCta') || !ultimo) return;
      try { localStorage.setItem('nowfind_da_entrada', JSON.stringify({ app: ultimo.app, tipo: ultimo.tipo || '', texto: ultimo.texto, titulo: ultimo.titulo, dia: ultimo.dia ? ultimo.dia.getTime() : null, minutos: ultimo.minutos, situacao: ultimo.situacao || '', materia: ultimo.materia || '', em: Date.now() })); } catch (er) {}
      if (ultimo.app !== 'nowfind') { e.stopPropagation(); e.preventDefault(); location.href = '/' + ultimo.app + '/#criar-conta'; }
    }, true);

    /* ================= GRAVAÇÕES: o app de verdade em uso ================= */
    var PASTA = '/assets/filmes/';
    function filme(v, nome, op) {
      var b = um('.s-play', v.parentNode), f = { v: v, quer: !(reduzido || economia), ve: false };
      v.muted = true; op = op || {};
      function pintar(p) { b.classList.toggle('s-parado', p); b.setAttribute('aria-label', p ? 'Tocar a gravação' : 'Pausar a gravação'); }
      function carregar() { var n = nome(); if (v.dataset.nome === n) return; v.dataset.nome = n; v.poster = PASTA + n + '.webp'; v.src = PASTA + n + '.mp4'; }
      f.tocar = function () {
        carregar(); if (!f.quer || !f.ve || parado) return; pintar(false);
        var p = v.play(); if (p && p.catch) p.catch(function (e) { if (e && e.name === 'NotAllowedError') { f.quer = false; pintar(true); } });
      };
      f.trocar = function () { v.pause(); carregar(); v.currentTime = 0; f.tocar(); };
      pintar(!f.quer);
      umaVez(v, carregar, { rootMargin: '700px 0px', threshold: 0 });
      aoVer(v, function (s) { f.ve = s; if (s) f.tocar(); else v.pause(); }, { threshold: 0.3 });
      b.addEventListener('click', function () { if (f.quer && !v.paused) { f.quer = false; v.pause(); pintar(true); } else { f.quer = true; if (parado) pausa.click(); f.tocar(); } });
      aoPausar(function (p) { if (p) { v.pause(); pintar(true); } else { pintar(!f.quer); f.tocar(); } });
      v.addEventListener('timeupdate', function () { if (v.duration && op.anda) op.anda(v.currentTime / v.duration); });
      v.addEventListener('ended', function () { if (op.fim) op.fim(); });
      return f;
    }
    /* abas: cada uma toca a sua gravação e, no fim, passa para a próxima */
    function comAbas(lista, v, leg, prefixo, quem) {
      var bs = todos('[role=tab]', lista), k = 0, f;
      function nome(i) { return prefixo() + bs[i == null ? k : i].dataset.v; }
      function abrir(i, foco) {
        k = (i + bs.length) % bs.length; var b = bs[k];
        bs.forEach(function (o, n) { o.setAttribute('aria-selected', String(n === k)); o.tabIndex = n === k ? 0 : -1; o.style.setProperty('--t', '0'); });
        v.parentNode.setAttribute('aria-labelledby', b.id); v.setAttribute('aria-label', 'Gravação do ' + quem + ': ' + um('b', b).textContent); leg.textContent = um('span', b).textContent; if (foco) b.focus();
        f.trocar(); if (f.quer) new Image().src = PASTA + nome((k + 1) % bs.length) + '.webp';
      }
      f = filme(v, function () { return nome(); }, { anda: function (t) { bs[k].style.setProperty('--t', Math.min(1, t + 0.03).toFixed(3)); }, fim: function () { abrir(k + 1); } });
      bs.forEach(function (b, i) {
        b.addEventListener('click', function () { if (!f.quer && !reduzido && !economia) f.quer = true; abrir(i); });
        b.addEventListener('keydown', function (e) { var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); abrir(i + d, true); } });
      });
      if (estreito.addEventListener) estreito.addEventListener('change', function () { if (v.dataset.nome) f.trocar(); });
      return f;
    }
    comAbas(um('#enNfAbas'), um('#enNfV'), um('#enNfLeg'), function () { return estreito.matches ? 'cel-' : 'pc-'; }, 'NowFind');
    comAbas(um('#enStAbas'), um('#enStV'), um('#enStLeg'), function () { return 'st-'; }, 'Study');

    /* ================= STUDY: aviso de prova e um cartão para testar ================= */
    var push = um('#enPush');
    if (!reduzido) umaVez(um('.s-est-fone'), async function () { var c = cenario(um('.s-est-fone')); await espera(1100, c); push.classList.add('s-viu'); await espera(5200, c); push.classList.remove('s-viu'); }, { threshold: 0.45 });
    var CARTOES = [['Biologia', 'Onde acontece a fase clara da fotossíntese?', 'Nas membranas dos tilacoides, dentro do cloroplasto. É lá que a luz vira energia.'],
      ['História', 'Quem assinou a Lei Áurea, e em que ano?', 'A princesa Isabel, em 1888.'],
      ['Física', 'O que diz a segunda lei de Newton?', 'A força resultante é igual à massa vezes a aceleração: F = m · a.']];
    var cartao = um('#enCartao'), qual = 0, seguidos = {};
    function botao(texto, classe, fn) { var b = cria('button', 's-bt ' + classe, texto); b.type = 'button'; b.addEventListener('click', fn); return b; }
    /* o cartão vira de verdade: gira até sumir, troca o lado e termina de girar */
    function virar(fase) {
      if (reduzido) { pintarCartao(fase, true); return; }
      acabou(cartao.animate([{ transform: 'none' }, { transform: 'rotateY(88deg) scale(.97)' }], { duration: 170, easing: 'ease-in' })).then(function () { pintarCartao(fase, true); cartao.animate([{ transform: 'rotateY(-88deg) scale(.97)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,1.2,.35,1)' }); });
    }
    function pintarCartao(fase, foco) {
      var c = CARTOES[qual], q = cria('div', 's-cq'), bts = cria('div', 's-cb'); cartao.textContent = '';
      q.append(cria('span', '', c[0]), cria('span', '', (qual + 1) + ' de ' + CARTOES.length)); cartao.append(q, cria('p', 's-cp', c[1]));
      if (fase === 'pergunta') { cartao.append(cria('p', 's-cr', 'Pense na resposta antes de abrir.')); bts.append(botao('Ver resposta', 's-am', function () { virar('resposta'); })); }
      else if (fase === 'resposta') { cartao.append(cria('p', 's-cr', c[2])); bts.append(botao('Errei', 's-bt-q', function () { responder(false); }), botao('Acertei', 's-am', function () { responder(true); })); }
      else { cartao.append(cria('p', 's-cr', fase)); bts.append(botao(qual === CARTOES.length - 1 ? 'Ver de novo' : 'Próximo cartão', 's-am', function () { qual = (qual + 1) % CARTOES.length; virar('pergunta'); })); }
      cartao.append(bts); if (foco) bts.lastChild.focus({ preventScroll: true });
    }
    /* os mesmos dias do Study: 1, 3, 7, 14, 30 e 60 a cada acerto seguido */
    function responder(ok) {
      var n = ok ? (seguidos[qual] || 0) + 1 : 0, d = [1, 1, 3, 7, 14, 30, 60][Math.min(n, 6)]; seguidos[qual] = n;
      pintarCartao(!ok ? 'Tudo bem. Este cartão volta amanhã.' : d === 1 ? 'Boa. Ele volta amanhã. Se acertar de novo, só daqui a 3 dias, depois 7, 14 e 30.' : 'Boa. Este cartão só volta daqui a ' + d + ' dias.', true);
    }
    pintarCartao('pergunta');

    /* ================= LIBRARY: escaneia no celular, aparece no computador ================= */
    var dupla = cenario(um('#enDupla')), liV = um('#enLiV'), vaga = um('#enVaga');
    var li = filme(liV, function () { return liV.dataset.v; }, { fim: async function () {
      if (reduzido || estreito.matches) { await espera(1500, dupla); li.trocar(); return; }
      var d = dupla.getBoundingClientRect(), a = liV.getBoundingClientRect(), b = vaga.getBoundingClientRect(), c = cria('i', 's-capa'), w = b.width * 118 / 122, h = w * 1.5, w0 = a.width * 0.29, x0 = a.left - d.left + a.width * 0.045, y0 = a.top - d.top + a.height * 0.36, x1 = b.left - d.left + b.width * 2 / 122, y1 = b.top - d.top + b.width * 2 / 122;
      c.style.width = w + 'px'; c.style.height = h + 'px'; c.style.backgroundImage = 'url(' + PASTA + 'capa.webp)'; c.style.transformOrigin = '0 0'; dupla.appendChild(c);
      await acabou(c.animate([{ transform: 'translate(' + x0 + 'px,' + y0 + 'px) scale(' + w0 / w + ')' }, { transform: 'translate(' + (x0 + x1) / 2 + 'px,' + (Math.min(y0, y1) - 90) + 'px) scale(1.5) rotate(-9deg)', offset: 0.5 }, { transform: 'translate(' + x1 + 'px,' + y1 + 'px) scale(1)' }], { duration: 1050, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'forwards' }));
      vaga.style.setProperty('--papel', 'transparent'); vaga.classList.remove('s-tapa'); vaga.classList.add('s-chega'); c.remove();
      await espera(3600, dupla); vaga.classList.remove('s-chega'); vaga.classList.add('s-tapa'); li.trocar();
    } });
    if (li.quer) vaga.classList.add('s-tapa');
    aoPausar(function (p) { if (p) vaga.classList.remove('s-tapa'); });

    /* ================= CONVERSA: as mensagens chegam uma a uma ================= */
    var chat = cenario(um('#enChat')), fios = todos('.s-fio', chat), quem = todos('#enQuem button'), vezChat = 0;
    async function conversar(k, segue) {
      var minha = ++vezChat, vale = function () { return minha === vezChat; }, fio = fios[k], falas = Array.from(fio.children).filter(function (e) { return !e.classList.contains('s-pensa'); });
      todos('.s-pensa', chat).forEach(function (e) { e.remove(); }); marcar(quem, k); fios.forEach(function (f, i) { f.hidden = i !== k; });
      if (reduzido) return; if (parado) { inteira(); return; } falas.forEach(function (f) { f.classList.add('s-falta'); });
      for (var i = 0; i < falas.length; i++) {
        if (falas[i].classList.contains('s-ele')) { var p = cria('div', 's-pensa'); p.append(cria('i'), cria('i'), cria('i')); fio.insertBefore(p, falas[i]); falas[i].style.display = 'none'; var ok = await espera(850, chat, vale); p.remove(); falas[i].style.display = ''; if (!ok) return; void falas[i].offsetWidth; }
        else if (!await espera(i ? 1500 : 250, chat, vale)) return;
        falas[i].classList.remove('s-falta');
      }
      if (segue && await espera(4600, chat, vale)) conversar(k + 1);
    }
    /* a caixa já nasce do tamanho da conversa maior: o que está embaixo não sai do lugar */
    function firmar() {
      var m = 0, cs = getComputedStyle(chat); chat.style.minHeight = '';
      fios.forEach(function (f) {
        var some = f.hidden, filhos = Array.from(f.children), antes = filhos.map(function (e) { return e.style.display; });
        filhos.forEach(function (e) { e.style.display = e.classList.contains('s-pensa') ? 'none' : ''; }); f.hidden = false; m = Math.max(m, f.offsetHeight);
        f.hidden = some; filhos.forEach(function (e, i) { e.style.display = antes[i]; });
      });
      chat.style.minHeight = Math.ceil(m + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth)) + 'px';
    }
    firmar(); window.addEventListener('resize', firmar); if (document.fonts && document.fonts.ready) document.fonts.ready.then(firmar);
    /* pausada, a conversa aparece inteira */
    function inteira() { vezChat++; todos('.s-pensa', chat).forEach(function (e) { e.remove(); }); todos('.s-fio>*', chat).forEach(function (e) { e.classList.remove('s-falta'); e.style.display = ''; }); }
    aoPausar(function (p) { if (p) inteira(); });
    quem.forEach(function (b, k) { b.addEventListener('click', function () { conversar(k); }); });
    if (!reduzido) { fios[0].querySelectorAll(':scope>*').forEach(function (e) { e.classList.add('s-falta'); }); umaVez(chat, function () { conversar(0, true); }, { threshold: 0.35 }); }

    /* quem escolhe Study ou Library cria a conta já lá dentro; com a conta aberta, só abre o app */
    try { if (localStorage.getItem('nowfind_token')) todos('a[data-app]').forEach(function (a) { a.href = '/' + a.dataset.app + '/'; a.textContent = 'Abrir o ' + maiuscula(a.dataset.app); }); } catch (e) {}

    /* ================= CORES: telas reais do NowFind ================= */
    /* [arquivo, nome, destaque, fundo de dia, fundo de noite] */
    var CORES = [['azul', 'Azul', '#4F5FFF', '#F4F5FA', '#0A0E1A'], ['indigo', 'Azul e índigo', '#4F5FFF', '#D5D9FB', '#2D2B55'], ['violeta', 'Violeta e lilás', '#7C3AED', '#E5DEEE', '#2B124C'], ['uva', 'Uva e rosé', '#7A4A85', '#DFB6B2', '#3A1C41'], ['rosa', 'Rosa e vinho', '#DB2777', '#EFCFE1', '#48141B'], ['vermelho', 'Vermelho e creme', '#DC2626', '#FBE4D8', '#190019'],
      ['laranja', 'Laranja e cinza', '#EA580C', '#D3D7DE', '#20212B'], ['ambar', 'Âmbar e areia', '#F4A62A', '#F0D9B5', '#503B1C'], ['argila', 'Argila e cacau', '#9E6752', '#F0D9B5', '#534145'], ['verde', 'Verde', '#16A34A', '#CAE6D9', '#0D3A26'], ['petroleo', 'Petróleo', '#0F766E', '#C7E3EC', '#0B2C30'], ['oceano', 'Turquesa e oceano', '#0891B2', '#C7E3EC', '#2D4354']];
    var tintas = um('#enTintas'), amostra = um('#enAmostra'), modos = todos('.s-cores [data-modo]'), cor = 0, modo = 'noite', mexeuCor = false, cenaCor = cenario(um('#cores'));
    /* a cor nova toma a tela a partir do ponto em que foi escolhida */
    function tela(de) {
      var im = new Image(); im.width = estreito.matches ? 780 : 1600; im.height = estreito.matches ? 1688 : 1000; im.alt = 'Tela inicial do NowFind no tema ' + modo + ', combinação ' + CORES[cor][1];
      var pedido = im.dataset.p = cor + modo;
      im.onload = function () {
        if (pedido !== cor + modo) return; var limpar = function () { todos('img', amostra).forEach(function (o) { if (o !== im) o.remove(); }); }, primeira = !um('img', amostra); amostra.appendChild(im);
        if (primeira || reduzido) { limpar(); return; }
        var r = amostra.getBoundingClientRect(), b = de && de.getBoundingClientRect(), x = b ? Math.max(0, Math.min(r.width, b.left + b.width / 2 - r.left)) : 0, y = b ? Math.max(0, Math.min(r.height, b.top + b.height / 2 - r.top)) : 0, raio = Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y));
        acabou(im.animate([{ clipPath: 'circle(0px at ' + x + 'px ' + y + 'px)' }, { clipPath: 'circle(' + raio + 'px at ' + x + 'px ' + y + 'px)' }], { duration: 780, easing: 'cubic-bezier(.45,0,.2,1)' })).then(function () { if (im.isConnected && pedido === cor + modo) limpar(); });
      };
      im.src = '/assets/temas/' + (estreito.matches ? 'cel' : 'pc') + '-' + CORES[cor][0] + '-' + modo + '.webp';
      Array.from(tintas.children).forEach(function (b, k) { b.setAttribute('aria-pressed', String(k === cor)); b.style.setProperty('--f', CORES[k][modo === 'dia' ? 3 : 4]); });
      modos.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.modo === modo)); });
    }
    CORES.forEach(function (c, k) { var b = cria('button'); b.type = 'button'; b.style.setProperty('--c', c[2]); b.style.setProperty('--f', c[4]); b.setAttribute('aria-label', c[1]); b.title = c[1]; b.setAttribute('aria-pressed', String(!k)); b.addEventListener('click', function () { mexeuCor = true; cor = k; tela(b); }); tintas.appendChild(b); });
    modos.forEach(function (b) { b.addEventListener('click', function () { mexeuCor = true; modo = b.dataset.modo; tela(b); }); });
    umaVez(amostra, function () { tela(); }, { rootMargin: '600px 0px', threshold: 0 });
    /* passeio pelas cores até a pessoa escolher uma */
    if (!reduzido && !economia) umaVez(amostra, async function () {
      var vale = function () { return !mexeuCor; }, L = [[9, 'noite'], [2, 'dia'], [4, 'noite'], [7, 'dia'], [11, 'noite'], [1, 'dia'], [0, 'noite']];
      for (var i = 0; i < L.length; i++) { if (!await espera(i ? 2300 : 1500, cenaCor, vale)) return; cor = L[i][0]; modo = L[i][1]; tela(tintas.children[cor]); }
    }, { threshold: 0.4 });

    /* ================= NO CELULAR ================= */
    var ua = navigator.userAgent || '', android = /android/i.test(ua), nota = um('#enSoNota');
    var embutido = /Instagram|FBAN|FBAV|Line\/|TikTok|musical_ly/i.test(ua);
    /* quando o próprio navegador oferece a instalação, o botão faz tudo; sem isso, ficam só os passos */
    var instalar = um('#enInstalar'), convite = null, soAtual = '';
    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); convite = e; sistema(soAtual); });
    window.addEventListener('appinstalled', function () { convite = null; sistema(soAtual); nota.textContent = 'Instalado. Procure o ícone do NowFind na tela do celular.'; });
    instalar.addEventListener('click', function () { if (!convite) return; convite.prompt(); convite = null; instalar.hidden = true; });
    function sistema(s) {
      soAtual = s;
      todos('#enSo button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.so === s)); });
      todos('.s-passos').forEach(function (o) { o.hidden = o.dataset.so !== s; });
      nota.textContent = embutido ? 'Você está no navegador de dentro de outro app. Abra o menu dele, escolha abrir no ' + (s === 'ios' ? 'Safari' : 'Chrome') + ' e siga os passos.' : s === 'ios' ? 'Os lembretes no iPhone funcionam depois disso, com os avisos ativados no NowFind aberto pelo ícone novo. É preciso ter o iOS 16.4 ou mais novo.' : 'Nas versões antigas do Chrome, a opção se chama Adicionar à tela inicial. No navegador da Samsung: menu, Adicionar página a, Tela inicial.';
      instalar.hidden = !convite || s !== 'android' || !android;
    }
    todos('#enSo button').forEach(function (b) { b.addEventListener('click', function () { sistema(b.dataset.so); }); });
    sistema(android ? 'android' : 'ios');
    /* os ícones caem na tela de início e o app abre */
    var tel = um('#enTel');
    if (!reduzido) { var caiu = false; cenario(tel); aoPausar(function (p) { tel.classList.toggle('s-roda', !p && caiu); }); umaVez(tel, async function () { for (var i = 0; i < 3; i++) { await espera(1, tel); caiu = true; tel.classList.remove('s-roda'); void tel.offsetWidth; tel.classList.add('s-roda'); if (!await espera(6400, tel)) return; } }, { threshold: 0.4 }); }

    /* ================= TUDO, POR PLANO ================= */
    var tudo = um('#enTudo'), grupos = todos('.s-grupo', tudo), linhas = todos('li', tudo), bPlano = todos('#enPlano button'), conta = um('#enConta'), relogio = 0;
    function acender(p, anima) {
      tudo.dataset.p = p; marcar(bPlano, p); var tem = 0, novo = 0;
      linhas.forEach(function (l) { var fora = +(l.dataset.m || 0) > p; if (!fora) tem++; if (anima && l.classList.contains('s-fora') !== fora) l.style.setProperty('--i', novo++); l.classList.toggle('s-fora', fora); });
      grupos.forEach(function (g) { var l = todos('li', g), n = l.filter(function (x) { return !x.classList.contains('s-fora'); }).length, e = um('.s-n', g); e.textContent = n + ' de ' + l.length; e.classList.toggle('s-todos', n === l.length); });
      /* no celular os grupos ficam fechados: abre os que mais acenderam */
      if (anima && estreito.matches) { var abre = [[0], [3, 7], [2]][p]; grupos.forEach(function (g, k) { g.open = abre.indexOf(k) >= 0; }); }
      var b = um('b', conta), de = +b.textContent || 0, t0 = performance.now(); conta.lastChild.textContent = ' de ' + linhas.length + ' recursos no ' + bPlano[p].textContent; cancelAnimationFrame(relogio);
      if (!anima || reduzido) { b.textContent = tem; return; }
      (function sobe(t) { var k = Math.max(0, Math.min(1, (t - t0) / 600)); b.textContent = Math.round(de + (tem - de) * k); if (k < 1) relogio = requestAnimationFrame(sobe); })(t0);
    }
    bPlano.forEach(function (b, k) { b.addEventListener('click', function () { acender(k, true); }); });
    todos('[data-ver]').forEach(function (a) { a.addEventListener('click', function () { acender(+a.dataset.ver, true); }); });
    acender(0);
    if (estreito.matches) grupos.forEach(function (g, k) { g.open = !k; });
    grupos.forEach(function (g) { umaVez(g, function () { g.classList.add('s-viu'); }, { threshold: 0.1, rootMargin: '0px 0px -8% 0px' }); });
  }
})();
/* ===== PÁGINA DE ENTRADA - FIM ===== */
