/* ===== PÁGINA DE ENTRADA: o que a pessoa escreve vai para o lugar =====
   Tudo aqui roda no navegador. Nada do que é digitado nas demonstrações é enviado. */
(function () {
  var raiz = document.getElementById('landing');
  if (!raiz) return;
  var html = document.documentElement, ligada = false;
  try { localStorage.removeItem('nowfind_land_tema'); } catch (e) {}
  /* só monta quando a página de entrada está na tela (quem já entrou não gasta nada com ela) */
  var metaCor = document.querySelector('meta[name="theme-color"]'), corDoApp = metaCor ? metaCor.content : '', corDoTopo = '#2636E8';
  if (corDoApp.toUpperCase() === corDoTopo) corDoApp = '#090E1C';
  /* barra do navegador no celular: acompanha a página de entrada e a tela de criar conta */
  var telaConta = document.getElementById('auth');
  function onde() { return html.classList.contains('nf-land') ? 'site' : telaConta && getComputedStyle(telaConta).display !== 'none' ? 'conta' : 'app'; }
  function pintarBarra() { if (metaCor) metaCor.content = { site: corDoTopo, conta: '#2636E8', app: corDoApp }[onde()]; }
  function ligar() {
    var aqui = onde();
    if (aqui !== ligar.antes) { ligar.antes = aqui; pintarBarra(); }
    if (!ligada && aqui === 'site') { ligada = true; iniciar(); }
  }
  ligar.antes = 'app';
  [html, telaConta].forEach(function (e) { if (e) new MutationObserver(ligar).observe(e, { attributes: true, attributeFilter: ['class'] }); });
  ligar();

  function iniciar() {
    var reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var estreito = window.matchMedia('(max-width: 759px)');
    var economia = !!(navigator.connection && navigator.connection.saveData);
    function um(s, r) { return (r || raiz).querySelector(s); }
    function todos(s, r) { return Array.from((r || raiz).querySelectorAll(s)); }
    function cria(tag, classe, texto) { var e = document.createElement(tag); if (classe) e.className = classe; if (texto != null) e.textContent = texto; return e; }
    function espera(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
    /* mesmo tamanho do texto original: troca letra por letra */
    function simples(s) { return Array.from(String(s)).map(function (c) { return c.normalize('NFD').charAt(0).toLowerCase(); }).join(''); }
    function maiuscula(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
    function aoVer(el, fn, op) {
      if (!('IntersectionObserver' in window)) { fn(true); return; }
      new IntersectionObserver(function (es) { fn(es[es.length - 1].isIntersecting); }, op || { threshold: 0.35 }).observe(el);
    }
    function umaVez(el, fn, op) { var foi = false; aoVer(el, function (v) { if (v && !foi) { foi = true; fn(); } }, op); }

    /* ---------- topo muda de cor ao sair da abertura ---------- */
    var hero = um('#enHero'), topo = um('.en-topo');
    /* visita ao site com a conta aberta (/?site): o topo só mostra "Abrir o NowFind" */
    try { if (html.classList.contains('nf-site') && localStorage.getItem('nowfind_token')) um('.en-topo [data-lp=cadastro]').hidden = true; } catch (e) {}
    aoVer(hero, function (v) { topo.classList.toggle('en-solto', !v); corDoTopo = v ? '#2636E8' : '#0A1033'; if (html.classList.contains('nf-land')) pintarBarra(); }, { rootMargin: '-90px 0px 0px 0px', threshold: 0 });

    /* ================= ABERTURA ================= */
    var campo = um('#enTexto'), forma = um('#enPedido'), exemplos = todos('#enEx button:not(.en-pausa)'), pausa = um('#enPausa');
    var palco = um('#enPalco'), fone = um('#enFone'), robo = um('#enRobo'), fala = um('#enFalaTx'), cta = um('#enCta');
    var vez = 0, ultimo = null, automatico = false, digitado = false, relogioPose = null;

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

    /* ---------- telinhas ---------- */
    function meiaNoite(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
    function dias(d) { return Math.round((meiaNoite(d) - meiaNoite(new Date())) / 864e5); }
    function porExtenso(d) { var k = dias(d), s = d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }); return k === 0 ? 'hoje, ' + d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }) : k === 1 ? 'amanhã, ' + d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }) : s; }
    function falta(d) { var k = dias(d); return k === 0 ? 'Hoje' : k === 1 ? 'Amanhã' : k < 0 ? 'Já passou' : 'Em ' + k + ' dias'; }
    function hora(m) { return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
    var DIA = [[420, 'Academia', 'Pessoal'], [660, 'Reunião com a Aurora', 'Profissional'], [840, 'Alinhamento do site', 'Profissional'], [1140, 'Jantar com a Júlia', 'Pessoal']];
    function linhaDia(l) {
      var li = cria('li', l.novo ? 'en-novo' : ''), t = cria('time', '', l[0] < 0 ? 'dia todo' : hora(l[0])), s = cria('span');
      s.appendChild(cria('b', '', l[1])); s.appendChild(cria('small', '', l[2])); li.appendChild(t); li.appendChild(s); return li;
    }
    function telaNowfind(r) {
      var ul = um('#enNfLista'); ul.textContent = '';
      if (r.tipo === 'evento') {
        var quando = r.dia || new Date();
        um('#enNfTit').textContent = 'Linha do dia'; um('#enNfData').textContent = porExtenso(quando);
        var lista = DIA.filter(function (l) { return r.diaTodo || Math.abs(l[0] - r.minutos) >= 60; }), novo = [r.diaTodo ? -1 : r.minutos, r.titulo, 'Novo compromisso']; novo.novo = true;
        lista = lista.concat([novo]).sort(function (a, b) { return a[0] - b[0]; });
        lista.slice(Math.max(0, lista.indexOf(novo) - 1)).forEach(function (l) { ul.appendChild(linhaDia(l)); });
        return;
      }
      um('#enNfTit').textContent = 'Tarefas'; um('#enNfData').textContent = r.dia ? 'por prazo' : 'com e sem prazo';
      function tarefa(t, sub, nova) { var li = cria('li', 'en-tarefa' + (nova ? ' en-novo' : '')); li.appendChild(cria('i')); var s = cria('span'); s.appendChild(cria('b', '', t)); if (sub) s.appendChild(cria('small', '', sub)); li.appendChild(s); return li; }
      var k = r.dia ? dias(r.dia) : null;
      ul.appendChild(cria('li', 'en-sep', 'Hoje'));
      if (k !== null && k <= 0) ul.appendChild(tarefa(r.titulo, 'Prazo: hoje', true));
      ul.appendChild(tarefa('Pagar a conta de luz'));
      if (k !== null && k > 0) { ul.appendChild(cria('li', 'en-sep', maiuscula(porExtenso(r.dia)))); ul.appendChild(tarefa(r.titulo, 'Prazo: ' + falta(r.dia).toLowerCase(), true)); if (k === 1) ul.appendChild(tarefa('Aprovar as cores do ícone')); }
      if (k === null) { ul.appendChild(cria('li', 'en-sep', 'Sem prazo')); ul.appendChild(tarefa(r.titulo, 'Tarefa avulsa', true)); }
      else { ul.appendChild(cria('li', 'en-sep', 'Sem prazo')); ul.appendChild(tarefa('Trocar o filtro da cozinha')); }
    }
    var CAPAS = [['O Mapa das Horas', '#1E3B8B', 'Lendo'], ['Cidades de Vidro', '#7D2D12', 'Lido'], ['A Última Estação', '#064D3B', 'Lido'], ['Pequenas Revoluções', '#571C86', 'Na estante'], ['Mar de Dentro', '#0C4B6E', 'Lendo'], ['Atlas do Silêncio', '#3F4045', 'Lido']];
    function telaLibrary(r) {
      var g = um('#enLibCapas'); g.textContent = '';
      function capa(t, cor, sit, nova) { var d = cria('div', nova ? 'en-novo' : ''); d.style.setProperty('--c', cor); d.appendChild(cria('b', '', t)); d.appendChild(cria('em', '', sit)); g.appendChild(d); }
      if (r) capa(r.titulo, '#15532E', r.situacao, true);
      CAPAS.slice(0, r ? 5 : 6).forEach(function (c) { capa(c[0], c[1], c[2]); });
      um('#enLibNum').textContent = (r ? 7 : 6) + ' livros';
    }
    function telaStudy(r) {
      var ul = um('#enStLista'); ul.textContent = '';
      function item(d, marca, t, sub, nova) {
        var li = cria('li', nova ? 'en-novo' : ''), q = cria('time');
        if (d) { q.appendChild(document.createTextNode(d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''))); q.appendChild(cria('b', '', d.getDate())); } else q.appendChild(cria('b', '', marca || '?'));
        var s = cria('span'); s.appendChild(cria('b', '', t)); s.appendChild(cria('small', '', sub)); li.appendChild(q); li.appendChild(s); return li;
      }
      function daqui(k) { var d = new Date(); d.setDate(d.getDate() + k); return d; }
      if (r && r.tipo === 'material') {
        um('#enStTit').textContent = 'Meu material';
        ul.appendChild(item(null, (r.materia || r.titulo).charAt(0), r.titulo, r.materia || 'Escolha a matéria', true));
        ul.appendChild(item(null, 'F', 'Leis de Newton', 'Física')); ul.appendChild(item(null, 'B', 'Divisão celular', 'Biologia')); ul.appendChild(item(null, 'M', 'Função do 2º grau', 'Matemática'));
        return;
      }
      um('#enStTit').textContent = 'Agenda de provas';
      var l = [[daqui(5), 'Lista de funções', 'Matemática'], [daqui(12), 'P1 de Biologia', 'Biologia'], [daqui(33), 'Simulado', 'Todas as matérias']].map(function (x) { return { d: x[0], el: item(x[0], '', x[1], x[2] + ', ' + falta(x[0]).toLowerCase()) }; });
      if (r) l.push({ d: r.dia || daqui(-1), el: item(r.dia, '?', r.titulo, r.dia ? falta(r.dia) : 'Falta marcar a data', true) });
      l.sort(function (a, b) { return a.d - b.d; });
      var onde = l.findIndex(function (x) { return x.el.classList.contains('en-novo'); });
      l.slice(Math.max(0, onde - 1)).forEach(function (x) { ul.appendChild(x.el); });
    }
    function montar(r) { if (r.app === 'nowfind') telaNowfind(r); else if (r.app === 'library') telaLibrary(r); else telaStudy(r); fone.dataset.app = r.app; return um('.en-tela[data-app="' + r.app + '"] .en-novo'); }
    um('#enNfData').textContent = porExtenso(new Date()); telaLibrary(null); telaStudy(null);

    /* ---------- robô: só troca entre os três desenhos oficiais ---------- */
    function pose(p, volta) { clearTimeout(relogioPose); robo.dataset.pose = p; if (volta) relogioPose = setTimeout(function () { robo.dataset.pose = 'parado'; }, volta); }
    function falar(t) { if (fala.textContent === t) return; fala.textContent = t; fala.classList.remove('en-troca'); void fala.offsetWidth; fala.classList.add('en-troca'); }
    if (!reduzido && window.matchMedia('(pointer: fine)').matches) {
      var pendente = false, mx = 0;
      window.addEventListener('mousemove', function (e) {
        mx = e.clientX; if (pendente) return; pendente = true;
        requestAnimationFrame(function () { pendente = false; var c = robo.getBoundingClientRect(); if (c.bottom < 0) return; robo.style.setProperty('--inclina', Math.max(-7, Math.min(7, (mx - c.left - c.width / 2) / window.innerWidth * 16)).toFixed(2) + 'deg'); });
      }, { passive: true });
    }

    function ponto(el, fx, fy) { var a = el.getBoundingClientRect(), h = hero.getBoundingClientRect(); return { x: a.left - h.left + a.width * fx, y: a.top - h.top + a.height * fy }; }
    function voa(el, de, ate, o) {
      function q(p, s, g) { return 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px) translate(-50%,-50%) scale(' + s + ') rotate(' + g + 'deg)'; }
      var meio = { x: (de.x + ate.x) / 2, y: Math.min(de.y, ate.y) - o.alto };
      var an = el.animate([{ transform: q(de, o.s0, o.g0), offset: 0 }, { transform: q(meio, (o.s0 + o.s1) / 2 + 0.1, (o.g0 + o.g1) / 2 - 4), offset: 0.5 }, { transform: q(ate, o.s1, o.g1), offset: 1 }], { duration: o.ms, easing: 'cubic-bezier(.45,.05,.35,1)', fill: 'forwards' });
      return an.finished.catch(function () {});
    }
    async function porNoLugar(texto, sozinho) {
      var r = entender(texto);
      if (!r) { campo.focus(); return; }
      if (r.falta) { vez++; ultimo = null; falar('Faltou dizer o quê. Tente “dentista sexta 9:30”.'); return; }
      var minha = ++vez; ultimo = sozinho ? null : r;
      todos('.en-bilhete').forEach(function (b) { b.remove(); });
      exemplos.forEach(function (b) { b.setAttribute('aria-pressed', String(b.textContent === texto)); });
      if (!sozinho) { var q = palco.getBoundingClientRect(); if (q.top < 60 || q.top > window.innerHeight * 0.45) window.scrollBy({ top: q.top - 76, behavior: reduzido ? 'auto' : 'smooth' }); }
      var novo;
      if (reduzido || !hero.animate) { novo = montar(r); } else {
        pose('pensando');
        var b = cria('div', 'en-bilhete', r.texto); hero.appendChild(b);
        await voa(b, ponto(campo, 0.36, 0.5), ponto(robo, 0.473, 0.65), { ms: 620, alto: 40, s0: 1, s1: 0.1, g0: -2, g1: 14 });
        if (minha !== vez) { b.remove(); return; }
        b.style.opacity = '0'; robo.classList.remove('en-engole'); void robo.offsetWidth; robo.classList.add('en-engole');
        await espera(520); if (minha !== vez) { b.remove(); return; }
        novo = montar(r); novo.style.visibility = 'hidden';
        await espera(240); if (minha !== vez) { b.remove(); return; }
        b.style.opacity = '';
        await voa(b, ponto(robo, 0.473, 0.65), ponto(novo, 0.5, 0.5), { ms: 520, alto: 60, s0: 0.1, s1: 0.8, g0: 10, g1: -2 });
        b.remove(); if (minha !== vez) return;
        novo.style.visibility = ''; novo.classList.remove('en-novo'); void novo.offsetWidth; novo.classList.add('en-novo');
      }
      pose('encontrei', 2700); falar(r.fala);
      cta.firstChild.textContent = sozinho ? 'Criar conta grátis' : 'Criar conta e guardar';
    }

    /* exemplos tocam sozinhos uma vez, até a pessoa mexer em alguma coisa */
    function parar() { automatico = false; pausa.hidden = true; if (digitado) { campo.value = ''; digitado = false; } }
    function assumir() { parar(); fala.setAttribute('role', 'status'); }
    async function sozinho() {
      automatico = true; pausa.hidden = false;
      for (var i = 0; i < exemplos.length && automatico; i++) {
        var t = exemplos[i].textContent; digitado = true;
        for (var k = 1; k <= t.length && automatico; k++) { campo.value = t.slice(0, k); await espera(46); }
        if (!automatico) break;
        await espera(260); if (!automatico) break;
        await porNoLugar(t, true);
        for (var w = 0; w < 34 && automatico; w++) await espera(100);
        while (automatico && (document.hidden || !heroVisivel)) await espera(400);
      }
      if (automatico) parar();
    }
    var heroVisivel = true; aoVer(palco, function (v) { heroVisivel = v; }, { threshold: 0.15 });
    forma.addEventListener('submit', function (e) { e.preventDefault(); var t = campo.value || campo.placeholder; assumir(); campo.value = t; campo.blur(); porNoLugar(t, false); });
    campo.addEventListener('focus', assumir);
    campo.addEventListener('input', function () { if (campo.value.trim()) pose('pensando', 1300); });
    exemplos.forEach(function (b) { b.addEventListener('click', function () { assumir(); campo.value = b.textContent; porNoLugar(b.textContent, false); }); });
    pausa.addEventListener('click', assumir);
    var vezRobo = 0;
    robo.addEventListener('click', function () { assumir(); var t = exemplos[vezRobo++ % exemplos.length].textContent; campo.value = t; porNoLugar(t, false); });
    if (!reduzido) setTimeout(function () { if (document.activeElement !== campo && !ultimo && vez === 0) sozinho(); }, 1500);

    /* "Criar conta e guardar": o texto fica no aparelho até a pessoa entrar no app certo */
    um('.en-ac').addEventListener('click', function (e) {
      if (!e.target.closest('#enCta') || !ultimo) return;
      try { localStorage.setItem('nowfind_da_entrada', JSON.stringify({ app: ultimo.app, tipo: ultimo.tipo || '', texto: ultimo.texto, titulo: ultimo.titulo, dia: ultimo.dia ? ultimo.dia.getTime() : null, minutos: ultimo.minutos, situacao: ultimo.situacao || '', materia: ultimo.materia || '', em: Date.now() })); } catch (er) {}
      if (ultimo.app !== 'nowfind') { e.stopPropagation(); e.preventDefault(); location.href = '/' + ultimo.app + '/#criar-conta'; }
    }, true);

    /* ================= NOWFIND: a bagunça vira lista ================= */
    var mesa = um('#enMesa'), papeis = todos('li', mesa), arruma = um('#enArruma'), falaMesa = um('#enMesaFala');
    /* mesmas cores das notas rápidas do app */
    var TINTA = ['#FFE27A', '#B3D8FF', '#FFB3CF', '#B5EBC4', '#FFCFA3', '#D9C6FF'];
    var SOLTOS_CEL = [[0.30, 0.10, -8], [0.70, 0.22, 7], [0.36, 0.36, 5], [0.66, 0.47, -9], [0.30, 0.58, 10], [0.72, 0.70, -6], [0.34, 0.82, -7], [0.66, 0.92, 6]];
    var SOLTOS_PC = [[0.24, 0.17, -9], [0.60, 0.12, 6], [0.83, 0.26, -7], [0.45, 0.35, 10], [0.18, 0.45, 7], [0.72, 0.52, -11], [0.42, 0.64, -6], [0.84, 0.76, 8], [0.17, 0.77, -12], [0.61, 0.86, 5], [0.36, 0.93, 9]];
    var solta = false;
    function espalhar() {
      var W = mesa.clientWidth, H = mesa.clientHeight, vistos = papeis.filter(function (p) { return p.offsetHeight; }), onde = W > 620 ? SOLTOS_PC : SOLTOS_CEL;
      vistos.forEach(function (p, i) {
        var s = onde[i % onde.length], larg = p.offsetWidth, alt = p.offsetHeight, pai = p.offsetParent === mesa ? { x: 0, y: 0 } : { x: p.offsetParent.offsetLeft, y: p.offsetParent.offsetTop };
        var x = pai.x + p.offsetLeft, y = pai.y + p.offsetTop;
        var ax = Math.max(6, Math.min(W - larg - 6, s[0] * W - larg / 2)), ay = Math.max(8, Math.min(H - alt - 8, s[1] * H - alt / 2));
        p.style.setProperty('--mx', (ax - x).toFixed(0) + 'px'); p.style.setProperty('--my', (ay - y).toFixed(0) + 'px');
        p.style.setProperty('--mr', s[2] + 'deg'); p.style.setProperty('--p', TINTA[i % 6]); p.style.setProperty('--z', String(1 + (i * 5) % 11)); p.style.setProperty('--i', String(i));
      });
      mesa.classList.add('en-solta'); solta = true;
    }
    function arrumar() {
      papeis.forEach(function (p) { p.style.removeProperty('--mx'); p.style.removeProperty('--my'); p.style.removeProperty('--mr'); });
      mesa.classList.remove('en-solta'); solta = false;
    }
    function trocarMesa(s) {
      if (s) { espalhar(); falaMesa.textContent = 'Que bagunça. Posso arrumar?'; arruma.textContent = 'Arrumar'; }
      else { arrumar(); falaMesa.textContent = 'Pronto. Comece por cima.'; arruma.textContent = 'Bagunçar de novo'; }
      arruma.setAttribute('aria-pressed', String(!s));
    }
    arruma.addEventListener('click', function () { mexeuMesa = true; trocarMesa(!solta); });
    var mexeuMesa = false;
    if (reduzido) trocarMesa(false); else {
      trocarMesa(true);
      window.addEventListener('resize', function () { if (solta) espalhar(); });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (solta) espalhar(); });
      umaVez(mesa, function () { setTimeout(function () { if (!mexeuMesa) trocarMesa(false); }, 1100); }, { threshold: 0.55 });
    }

    /* ================= VÍDEOS ================= */
    var PASTA = '/assets/demo/';
    function botao(v) { return v.closest('.en-fone,.en-rec-tela').querySelector('.en-play'); }
    function marcar(v, parado) { var b = botao(v); if (!b) return; b.classList.toggle('en-parado', parado); b.setAttribute('aria-label', parado ? 'Tocar a gravação' : 'Pausar a gravação'); }
    function tocar(v) { if (v.dataset.parado) return; marcar(v, false); var p = v.play(); if (p && p.catch) p.catch(function (e) { if (e && e.name === 'NotAllowedError') { v.dataset.parado = '1'; marcar(v, true); } }); }
    function carregar(v, nome) { if (v.dataset.nome === nome) return; v.dataset.nome = nome; v.poster = PASTA + nome + '.webp'; v.src = PASTA + nome + '.mp4'; }
    function cuidar(v, nome) {
      if (reduzido || economia) { v.dataset.parado = '1'; marcar(v, true); }
      umaVez(v, function () { carregar(v, nome()); }, { rootMargin: '500px 0px', threshold: 0 });
      aoVer(v, function (s) { v.dataset.naTela = s ? '1' : ''; if (s) { carregar(v, nome()); tocar(v); } else v.pause(); }, { threshold: 0.35 });
      botao(v).addEventListener('click', function () {
        if (v.dataset.parado || v.paused) { delete v.dataset.parado; carregar(v, nome()); tocar(v); } else { v.dataset.parado = '1'; v.pause(); marcar(v, true); }
      });
    }
    todos('video[data-cel]').forEach(function (v) { cuidar(v, function () { return v.dataset.cel; }); });

    /* gravações do NowFind, com abas */
    var rec = um('#enRec'), abas = todos('[role=tab]', rec), recV = um('#enRecVideo'), aba = 0;
    function nomeRec() { return (estreito.matches ? 'cel-' : 'pc-') + abas[aba].dataset.v; }
    function abrirAba(i, foco) {
      aba = (i + abas.length) % abas.length;
      abas.forEach(function (b, k) { b.setAttribute('aria-selected', String(k === aba)); b.tabIndex = k === aba ? 0 : -1; b.style.setProperty('--t', '0'); });
      um('#enRecTela').setAttribute('aria-labelledby', abas[aba].id);
      recV.setAttribute('aria-label', 'Gravação do NowFind: ' + abas[aba].querySelector('span').textContent);
      if (foco) abas[aba].focus();
      if (recV.dataset.nome) { carregar(recV, nomeRec()); if (recV.dataset.naTela) tocar(recV); }
    }
    abas.forEach(function (b, k) {
      b.addEventListener('click', function () { delete recV.dataset.parado; abrirAba(k); });
      b.addEventListener('keydown', function (e) { var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); abrirAba(aba + d, true); } });
    });
    recV.addEventListener('timeupdate', function () { if (recV.duration) abas[aba].style.setProperty('--t', String(Math.min(100, recV.currentTime / recV.duration * 100).toFixed(1))); });
    recV.addEventListener('ended', function () { abrirAba(aba + 1); });
    cuidar(recV, nomeRec); abrirAba(0);
    if (estreito.addEventListener) estreito.addEventListener('change', function () { if (recV.dataset.nome) { carregar(recV, nomeRec()); if (recV.dataset.naTela) tocar(recV); } });

    /* ================= LIBRARY: estante ================= */
    var LIVROS = [['O Mapa das Horas', 'Clara Montes', '#1E3B8B', 'Lendo, página 132 de 396', 228, 46], ['Cidades de Vidro', 'Rui Albuquerque', '#7D2D12', 'Lido', 204, 38], ['A Última Estação', 'Helena Prado', '#064D3B', 'Lido', 238, 42], ['Pequenas Revoluções', 'Tomás Viana', '#571C86', 'Na estante', 222, 48], ['Mar de Dentro', 'Inês Carvalho', '#0C4B6E', 'Lendo, página 80 de 240', 194, 36], ['Atlas do Silêncio', 'Bruno Leal', '#3F4045', 'Lido', 232, 52], ['Noites de Abril', 'Marta Sales', '#831842', 'Na estante', 212, 37], ['Ciência do Tempo', 'Paulo Reis', '#153A4C', 'Na estante', 226, 45], ['A Casa das Marés', 'Joana Duarte', '#134E4A', 'Lido', 200, 40], ['Hábitos que Ficam', 'Lucas Ferraz', '#1E293B', 'Na estante', 218, 42]];
    var NOVO = ['O Jardim Invisível', 'Sofia Antunes', '#166534', 'Na estante', 216, 44];
    var prateleira = um('#enLivros'), etiqueta = um('#enEtiqueta'), livroNovo = null, mexeuLivro = 0;
    function lombada(l) {
      var b = cria('button'); b.type = 'button'; b.style.setProperty('--c', l[2]); b.style.setProperty('--h', l[4] + 'px'); b.style.setProperty('--w', l[5] + 'px');
      b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-label', l[0] + ', de ' + l[1]); b.appendChild(cria('b', '', l[0]));
      b.addEventListener('click', function () {
        var puxado = b.getAttribute('aria-pressed') === 'true'; mexeuLivro = Date.now();
        todos('button', prateleira).forEach(function (o) { o.setAttribute('aria-pressed', 'false'); });
        if (!puxado) { b.setAttribute('aria-pressed', 'true'); etiqueta.textContent = l[0] + ', de ' + l[1] + '. ' + l[3] + '.'; } else etiqueta.textContent = 'De volta para a estante.';
      });
      return b;
    }
    LIVROS.forEach(function (l, k) { var b = lombada(l); if (k > 4) b.classList.add('en-b1'); if (k > 6) b.classList.add('en-b2'); prateleira.appendChild(b); });
    function avisar(t) { if (Date.now() - mexeuLivro > 6000 && etiqueta.textContent !== t) etiqueta.textContent = t; }
    function guardarNovo(anima) { if (livroNovo) return; livroNovo = lombada(NOVO); if (anima) livroNovo.classList.add('en-chega'); prateleira.insertBefore(livroNovo, prateleira.children[3]); }
    /* a estante acompanha a gravação: 6 s = guardou, 11,9 s = escaneou de novo */
    var libV = um('video[data-cel=cel-library]'), avisou = false;
    if (reduzido) guardarNovo(false);
    libV.addEventListener('timeupdate', function () {
      var t = libV.currentTime;
      if (t < 6) { if (livroNovo && livroNovo.getAttribute('aria-pressed') !== 'true') { livroNovo.remove(); livroNovo = null; } avisou = false; return; }
      guardarNovo(!reduzido);
      if (t < 11.8) avisar('O Jardim Invisível entrou na estante.');
      else if (!avisou) { avisou = true; livroNovo.classList.remove('en-chega', 'en-avisa'); void livroNovo.offsetWidth; livroNovo.classList.add('en-avisa'); avisar('Esse você já tem.'); }
    });

    /* ================= STUDY: pesquisa no caderno ================= */
    var folhas = todos('#enFolhas article').map(function (a) { return { el: a, materia: a.dataset.m, partes: todos('h3,p', a).map(function (p) { return { el: p, txt: p.textContent }; }) }; });
    var busca = um('#enBuscaTx'), conta = um('#enConta'), buscaEx = todos('#enBuscaEx button');
    function grifar(el, txt, termos, cont) {
      var base = simples(txt), marcas = [];
      termos.forEach(function (t) { var i = -1; while ((i = base.indexOf(t, i + 1)) >= 0) if (i === 0 || !/[a-z0-9]/.test(base[i - 1])) marcas.push([i, i + t.length]); });
      marcas.sort(function (a, b) { return a[0] - b[0]; });
      el.textContent = ''; var p = 0;
      marcas.forEach(function (m) { if (m[0] < p) return; el.appendChild(document.createTextNode(txt.slice(p, m[0]))); var k = cria('mark', '', txt.slice(m[0], m[1])); k.style.setProperty('--g', String(cont.n++)); el.appendChild(k); p = m[1]; });
      el.appendChild(document.createTextNode(txt.slice(p)));
      return marcas.length;
    }
    function pesquisar(q) {
      var termos = simples(q).split(/[^a-z0-9]+/).filter(function (t) { return t.length > 2; }), cont = { n: 0 }, achou = [];
      buscaEx.forEach(function (b) { b.setAttribute('aria-pressed', String(b.textContent === q)); });
      folhas.forEach(function (f) {
        var todas = simples(f.partes.map(function (p) { return p.txt; }).join(' '));
        var bate = termos.length > 0 && termos.every(function (t) { return new RegExp('(^|[^a-z0-9])' + t).test(todas); });
        f.partes.forEach(function (p) { grifar(p.el, p.txt, bate ? termos : [], cont); });
        f.el.classList.toggle('en-fora', termos.length > 0 && !bate); f.el.style.order = termos.length && !bate ? '1' : '0';
        if (bate) achou.push(f);
      });
      if (!termos.length) { conta.textContent = ''; return; }
      var ms = achou.map(function (f) { return f.materia; }).filter(function (m, i, l) { return l.indexOf(m) === i; });
      conta.textContent = achou.length ? achou.length + (achou.length === 1 ? ' anotação em ' : ' anotações em ') + ms.join(' e ') : 'Nada sobre isso neste caderno de exemplo.';
    }
    um('#enBusca').addEventListener('submit', function (e) { e.preventDefault(); mexeuBusca = true; pesquisar(busca.value || busca.placeholder); busca.blur(); });
    busca.addEventListener('input', function () { mexeuBusca = true; pesquisar(busca.value); });
    buscaEx.forEach(function (b) { b.addEventListener('click', function () { mexeuBusca = true; busca.value = b.textContent; pesquisar(b.textContent); }); });
    var mexeuBusca = false;
    if (estreito.matches || reduzido) pesquisar('segunda lei');
    umaVez(um('#enFolhas'), function () { if (!mexeuBusca) pesquisar('segunda lei'); }, { threshold: 0.3 });

    /* ================= CORES: telas reais do NowFind ================= */
    /* [arquivo, nome, destaque, fundo de dia, fundo de noite] */
    var CORES = [['azul', 'Azul', '#4F5FFF', '#F4F5FA', '#0A0E1A'], ['indigo', 'Azul e índigo', '#4F5FFF', '#D5D9FB', '#2D2B55'], ['violeta', 'Violeta e lilás', '#7C3AED', '#E5DEEE', '#2B124C'], ['uva', 'Uva e rosé', '#7A4A85', '#DFB6B2', '#3A1C41'], ['rosa', 'Rosa e vinho', '#DB2777', '#EFCFE1', '#48141B'], ['vermelho', 'Vermelho e creme', '#DC2626', '#FBE4D8', '#190019'],
      ['laranja', 'Laranja e cinza', '#EA580C', '#D3D7DE', '#20212B'], ['ambar', 'Âmbar e areia', '#F4A62A', '#F0D9B5', '#503B1C'], ['argila', 'Argila e cacau', '#9E6752', '#F0D9B5', '#534145'], ['verde', 'Verde', '#16A34A', '#CAE6D9', '#0D3A26'], ['petroleo', 'Petróleo', '#0F766E', '#C7E3EC', '#0B2C30'], ['oceano', 'Turquesa e oceano', '#0891B2', '#C7E3EC', '#2D4354']];
    var tintas = um('#enTintas'), amostra = um('#enAmostra'), modos = todos('.en-cores [data-modo]'), cor = 0, modo = 'dia';
    function tela() {
      var im = new Image(); im.width = estreito.matches ? 624 : 1360; im.height = estreito.matches ? 1350 : 850; im.alt = 'Tela inicial do NowFind no tema ' + modo + ', combinação ' + CORES[cor][1]; im.style.opacity = '0';
      var pedido = im.dataset.p = cor + modo;
      im.onload = function () { if (pedido !== cor + modo) return; amostra.appendChild(im); void im.offsetWidth; im.style.opacity = '1'; setTimeout(function () { todos('img', amostra).forEach(function (o) { if (o !== im && o.dataset.p !== cor + modo) o.remove(); }); }, 420); };
      im.src = '/assets/temas/' + (estreito.matches ? 'cel' : 'pc') + '-' + CORES[cor][0] + '-' + modo + '.webp';
      Array.from(tintas.children).forEach(function (b, k) { b.setAttribute('aria-pressed', String(k === cor)); b.style.setProperty('--f', CORES[k][modo === 'dia' ? 3 : 4]); });
      modos.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.modo === modo)); });
    }
    CORES.forEach(function (c, k) { var b = cria('button'); b.type = 'button'; b.style.setProperty('--c', c[2]); b.style.setProperty('--f', c[3]); b.setAttribute('aria-label', c[1]); b.title = c[1]; b.setAttribute('aria-pressed', String(!k)); b.addEventListener('click', function () { cor = k; tela(); }); tintas.appendChild(b); });
    modos.forEach(function (b) { b.addEventListener('click', function () { modo = b.dataset.modo; tela(); }); });
    umaVez(amostra, tela, { rootMargin: '500px 0px', threshold: 0 });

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
      todos('.en-passos').forEach(function (o) { o.hidden = o.dataset.so !== s; });
      nota.textContent = embutido ? 'Você está no navegador de dentro de outro app. Abra o menu dele, escolha abrir no ' + (s === 'ios' ? 'Safari' : 'Chrome') + ' e siga os passos.' : s === 'ios' ? 'Os lembretes no iPhone funcionam depois disso, com os avisos ativados no NowFind aberto pelo ícone novo. É preciso ter o iOS 16.4 ou mais novo.' : 'Nas versões antigas do Chrome, a opção se chama Adicionar à tela inicial. No navegador da Samsung: menu, Adicionar página a, Tela inicial.';
      instalar.hidden = !convite || s !== 'android' || !android;
    }
    todos('#enSo button').forEach(function (b) { b.addEventListener('click', function () { sistema(b.dataset.so); }); });
    sistema(android ? 'android' : 'ios');
    /* o ícone cai na tela de início e abre o app: a gravação real toca dentro do celular */
    var inst = um('.en-fone-inst'), instV = um('#enInstV'), instVisivel = false, instFila = null;
    function abrirInst() { if (!instVisivel) return; carregar(instV, 'cel-agenda'); inst.classList.add('en-aberto'); var p = instV.play(); if (p && p.catch) p.catch(function () { inst.classList.remove('en-aberto'); }); }
    function agendarInst(ms) { clearTimeout(instFila); instFila = setTimeout(abrirInst, ms); }
    instV.addEventListener('ended', function () { inst.classList.remove('en-aberto'); instV.currentTime = 0; agendarInst(2200); });
    aoVer(inst, function (v) {
      instVisivel = v;
      if (!v) { clearTimeout(instFila); instV.pause(); return; }
      um('#celular').classList.add('en-viu');
      if (reduzido || economia) return;
      if (inst.classList.contains('en-aberto')) instV.play().catch(function () {}); else agendarInst(1900);
    }, { threshold: 0.5 });
  }
})();
/* ===== PÁGINA DE ENTRADA - FIM ===== */
