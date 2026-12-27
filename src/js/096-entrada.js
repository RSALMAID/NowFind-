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
    var reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var estreito = window.matchMedia('(max-width: 759px)');
    function um(s, r) { return (r || raiz).querySelector(s); }
    function todos(s, r) { return Array.from((r || raiz).querySelectorAll(s)); }
    function cria(tag, classe, texto) { var e = document.createElement(tag); if (classe) e.className = classe; if (texto != null) e.textContent = texto; return e; }
    /* mesmo tamanho do texto original: troca letra por letra */
    function simples(s) { return Array.from(String(s)).map(function (c) { return c.normalize('NFD').charAt(0).toLowerCase(); }).join(''); }
    function maiuscula(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
    function aoVer(el, fn, op) {
      if (!('IntersectionObserver' in window)) { fn(true); return; }
      new IntersectionObserver(function (es) { fn(es[es.length - 1].isIntersecting); }, op || { threshold: 0.35 }).observe(el);
    }
    function umaVez(el, fn, op) { var foi = false; aoVer(el, function (v) { if (v && !foi) { foi = true; fn(); } }, op); }

    /* ---------- topo ---------- */
    var topo = um('.s-topo');
    function fio() { topo.classList.toggle('s-solto', window.scrollY > 8); }
    window.addEventListener('scroll', fio, { passive: true }); fio();
    /* visita ao site com a conta aberta (/?site): o topo só mostra "Abrir o NowFind" */
    try { if (html.classList.contains('nf-site') && localStorage.getItem('nowfind_token')) { um('.s-topo [data-lp=cadastro]').hidden = true; todos('.s-hero [data-lp=cadastro],.s-final [data-lp=cadastro]').forEach(function (b) { b.textContent = 'Abrir o NowFind'; }); } } catch (e) {}
    var links = todos('.s-menu a');
    links.forEach(function (l) { aoVer(um(l.getAttribute('href')), function (v) { if (v) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current'); }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 }); });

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
    var campo = um('#enTexto'), exemplos = todos('#enEx button'), robo = um('#enRobo'), fala = um('#enFala'), guardado = um('#enGuardado'), ultimo = null, volta;
    var LOGO = { nowfind: 'nowfind-app-icon', study: 'nowfind-study-logo', library: 'nowfind-library-logo' }, ROBO = '/assets/brand/robo-';
    function porNoLugar(texto) {
      var r = entender(texto); if (!r) { campo.focus(); return; }
      exemplos.forEach(function (b) { b.setAttribute('aria-pressed', String(b.textContent === texto)); });
      clearTimeout(volta);
      if (r.falta) { ultimo = null; guardado.hidden = true; robo.src = ROBO + 'parado.svg?v=3d'; fala.textContent = 'Faltou dizer o quê. Tente “dentista sexta 9:30”.'; return; }
      ultimo = r; robo.src = ROBO + 'encontrei.svg?v=3d'; fala.textContent = r.fala;
      volta = setTimeout(function () { robo.src = ROBO + 'parado.svg?v=3d'; }, 2600);
      um('#enOndeLogo').src = '/assets/brand/' + LOGO[r.app] + '.svg'; um('#enOndeTit').textContent = r.titulo; um('#enOndeSub').textContent = maiuscula(detalhe(r));
      guardado.hidden = true; void guardado.offsetWidth; guardado.hidden = false;
      if (guardado.getBoundingClientRect().bottom > window.innerHeight - 12) guardado.scrollIntoView({ block: 'end', behavior: reduzido ? 'auto' : 'smooth' });
    }
    um('#enPedido').addEventListener('submit', function (e) { e.preventDefault(); var t = campo.value || campo.placeholder; campo.value = t; campo.blur(); porNoLugar(t); });
    exemplos.forEach(function (b) { b.addEventListener('click', function () { campo.value = b.textContent; porNoLugar(b.textContent); }); });
    /* "Criar conta e guardar": o texto fica no aparelho até a pessoa entrar no app certo */
    guardado.addEventListener('click', function (e) {
      if (!e.target.closest('#enCta') || !ultimo) return;
      try { localStorage.setItem('nowfind_da_entrada', JSON.stringify({ app: ultimo.app, tipo: ultimo.tipo || '', texto: ultimo.texto, titulo: ultimo.titulo, dia: ultimo.dia ? ultimo.dia.getTime() : null, minutos: ultimo.minutos, situacao: ultimo.situacao || '', materia: ultimo.materia || '', em: Date.now() })); } catch (er) {}
      if (ultimo.app !== 'nowfind') { e.stopPropagation(); e.preventDefault(); location.href = '/' + ultimo.app + '/#criar-conta'; }
    }, true);

    /* ================= NOWFIND: telas em abas ================= */
    var abas = todos('#enAbas [role=tab]'), janela = um('#enTela picture'), foto = um('img', janela), fonte = um('source', janela), pedido = 0;
    function abrirAba(k, foco) {
      k = (k + abas.length) % abas.length; var a = abas[k], n = ++pedido, pc = '/assets/site/pc-' + a.dataset.t + '.webp', cel = '/assets/site/cel-' + a.dataset.t + '.webp', im = new Image();
      abas.forEach(function (b, i) { b.setAttribute('aria-selected', String(i === k)); b.tabIndex = i === k ? 0 : -1; });
      um('#enTela').setAttribute('aria-labelledby', a.id); um('#enLeg').textContent = a.dataset.leg; if (foco) a.focus();
      janela.classList.add('s-troca');
      im.onload = im.onerror = function () { if (n !== pedido) return; fonte.srcset = cel; foto.src = pc; foto.alt = a.dataset.alt; janela.classList.remove('s-troca'); };
      im.src = estreito.matches ? cel : pc;
    }
    abas.forEach(function (b, k) {
      b.addEventListener('click', function () { abrirAba(k); });
      b.addEventListener('keydown', function (e) { var d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); abrirAba(k + d, true); } });
    });

    /* ================= STUDY: um cartão de verdade ================= */
    var CARTOES = [['Biologia', 'Onde acontece a fase clara da fotossíntese?', 'Nas membranas dos tilacoides, dentro do cloroplasto. É lá que a luz vira energia.'],
      ['História', 'Quem assinou a Lei Áurea, e em que ano?', 'A princesa Isabel, em 1888.'],
      ['Física', 'O que diz a segunda lei de Newton?', 'A força resultante é igual à massa vezes a aceleração: F = m · a.']];
    var cartao = um('#enCartao'), qual = 0, seguidos = {};
    function botao(texto, classe, fn) { var b = cria('button', 's-bt ' + classe, texto); b.type = 'button'; b.addEventListener('click', fn); return b; }
    function pintarCartao(fase, foco) {
      var c = CARTOES[qual], q = cria('div', 's-cq'), bts = cria('div', 's-cb'); cartao.textContent = '';
      q.append(cria('span', '', c[0]), cria('span', '', (qual + 1) + ' de ' + CARTOES.length)); cartao.append(q, cria('p', 's-cp', c[1]));
      if (fase === 'pergunta') { cartao.append(cria('p', 's-cr', 'Pense na resposta antes de abrir.')); bts.append(botao('Ver resposta', 's-am', function () { pintarCartao('resposta', true); })); }
      else if (fase === 'resposta') { cartao.append(cria('p', 's-cr', c[2])); bts.append(botao('Errei', 's-bt-q', function () { responder(false); }), botao('Acertei', 's-am', function () { responder(true); })); }
      else { cartao.append(cria('p', 's-cr', fase)); bts.append(botao(qual === CARTOES.length - 1 ? 'Ver de novo' : 'Próximo cartão', 's-am', function () { qual = (qual + 1) % CARTOES.length; pintarCartao('pergunta', true); })); }
      cartao.append(bts); if (foco) bts.lastChild.focus({ preventScroll: true });
    }
    /* os mesmos dias do Study: 1, 3, 7, 14, 30 e 60 a cada acerto seguido */
    function responder(ok) {
      var n = ok ? (seguidos[qual] || 0) + 1 : 0, d = [1, 1, 3, 7, 14, 30, 60][Math.min(n, 6)]; seguidos[qual] = n;
      pintarCartao(!ok ? 'Tudo bem. Este cartão volta amanhã.' : d === 1 ? 'Boa. Ele volta amanhã. Se acertar de novo, só daqui a 3 dias, depois 7, 14 e 30.' : 'Boa. Este cartão só volta daqui a ' + d + ' dias.', true);
    }
    pintarCartao('pergunta');

    /* quem escolhe Study ou Library cria a conta já lá dentro; com a conta aberta, só abre o app */
    try { if (localStorage.getItem('nowfind_token')) todos('[data-app]').forEach(function (a) { a.href = '/' + a.dataset.app + '/'; a.textContent = 'Abrir o ' + maiuscula(a.dataset.app); }); } catch (e) {}

    /* ================= CORES: telas reais do NowFind ================= */
    /* [arquivo, nome, destaque, fundo de dia, fundo de noite] */
    var CORES = [['azul', 'Azul', '#4F5FFF', '#F4F5FA', '#0A0E1A'], ['indigo', 'Azul e índigo', '#4F5FFF', '#D5D9FB', '#2D2B55'], ['violeta', 'Violeta e lilás', '#7C3AED', '#E5DEEE', '#2B124C'], ['uva', 'Uva e rosé', '#7A4A85', '#DFB6B2', '#3A1C41'], ['rosa', 'Rosa e vinho', '#DB2777', '#EFCFE1', '#48141B'], ['vermelho', 'Vermelho e creme', '#DC2626', '#FBE4D8', '#190019'],
      ['laranja', 'Laranja e cinza', '#EA580C', '#D3D7DE', '#20212B'], ['ambar', 'Âmbar e areia', '#F4A62A', '#F0D9B5', '#503B1C'], ['argila', 'Argila e cacau', '#9E6752', '#F0D9B5', '#534145'], ['verde', 'Verde', '#16A34A', '#CAE6D9', '#0D3A26'], ['petroleo', 'Petróleo', '#0F766E', '#C7E3EC', '#0B2C30'], ['oceano', 'Turquesa e oceano', '#0891B2', '#C7E3EC', '#2D4354']];
    var tintas = um('#enTintas'), amostra = um('#enAmostra'), modos = todos('.s-cores [data-modo]'), cor = 0, modo = 'noite';
    function tela() {
      var im = new Image(); im.width = estreito.matches ? 780 : 1600; im.height = estreito.matches ? 1688 : 1000; im.alt = 'Tela inicial do NowFind no tema ' + modo + ', combinação ' + CORES[cor][1]; im.style.opacity = '0';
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
      todos('.s-passos').forEach(function (o) { o.hidden = o.dataset.so !== s; });
      nota.textContent = embutido ? 'Você está no navegador de dentro de outro app. Abra o menu dele, escolha abrir no ' + (s === 'ios' ? 'Safari' : 'Chrome') + ' e siga os passos.' : s === 'ios' ? 'Os lembretes no iPhone funcionam depois disso, com os avisos ativados no NowFind aberto pelo ícone novo. É preciso ter o iOS 16.4 ou mais novo.' : 'Nas versões antigas do Chrome, a opção se chama Adicionar à tela inicial. No navegador da Samsung: menu, Adicionar página a, Tela inicial.';
      instalar.hidden = !convite || s !== 'android' || !android;
    }
    todos('#enSo button').forEach(function (b) { b.addEventListener('click', function () { sistema(b.dataset.so); }); });
    sistema(android ? 'android' : 'ios');
  }
})();
/* ===== PÁGINA DE ENTRADA - FIM ===== */
