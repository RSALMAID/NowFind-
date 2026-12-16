/* ===== VISÃO GERAL NOVA: saudação, semana em destaque, linha do dia e assistente ===== */
(function () {
  var home = document.getElementById('view-home');
  if (!home) return;
  var cartaoCal = home.querySelector('.home-calendario-card');
  var grade = document.getElementById('homeCalendario');
  var agenda = home.querySelector('.home-agenda');
  var lateral = home.querySelector('.home-coluna-lateral');
  if (!cartaoCal || !grade) return;

  var NOMES_MES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
  function mk(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function semanaDe(d) { var i = new Date(d.getFullYear(), d.getMonth(), d.getDate()); i.setDate(i.getDate() - i.getDay()); return i; }
  function selecionada() { return (typeof homeDataSelecionada !== 'undefined' && homeDataSelecionada) ? homeDataSelecionada : new Date(); }
  function eventosDe(d) { try { return typeof eventosHomeDoDia === 'function' ? eventosHomeDoDia(d) : []; } catch (e) { return []; } }

  /* modo semana: só a semana da data escolhida aparece; as setas andam de 7 em 7 dias */
  cartaoCal.classList.add('nf-semana');
  function andar(dias) {
    var s = new Date(selecionada()); s.setDate(s.getDate() + dias);
    homeDataSelecionada = s;
    homeMesExibido = new Date(s.getFullYear(), s.getMonth(), 1);
    if (typeof carregarEventosHome === 'function') carregarEventosHome();
  }
  [['btnMesAnterior', -7, 'Semana anterior'], ['btnMesSeguinte', 7, 'Próxima semana']].forEach(function (par) {
    var b = document.getElementById(par[0]); if (!b) return;
    b.setAttribute('aria-label', par[2]);
    b.addEventListener('click', function (e) {
      if (!cartaoCal.classList.contains('nf-semana')) return;
      e.stopImmediatePropagation(); andar(par[1]);
    }, true);
  });

  function marcarSemana() {
    var celulas = grade.querySelectorAll('.cal-dia');
    if (!celulas.length) return;
    var ref = semanaDe(selecionada()), fim = new Date(ref); fim.setDate(fim.getDate() + 6);
    var chaveIni = homeDataLocalISO(ref), chaveFim = homeDataLocalISO(fim), achou = false;
    celulas.forEach(function (c) {
      var d = c.getAttribute('data-data') || '';
      var dentro = d >= chaveIni && d <= chaveFim;
      c.classList.toggle('nf-na-semana', dentro);
      if (dentro) achou = true;
      var n = eventosDe(new Date(d + 'T12:00:00')).length;
      c.setAttribute('data-n', n > 3 ? '3' : String(n));
    });
    if (!achou) for (var i = 0; i < 7 && i < celulas.length; i++) celulas[i].classList.add('nf-na-semana');
    var t = document.getElementById('homeMesTitulo');
    if (t) {
      var txt = ref.getMonth() === fim.getMonth()
        ? ref.getDate() + ' a ' + fim.getDate() + ' de ' + NOMES_MES[fim.getMonth()]
        : ref.getDate() + ' de ' + NOMES_MES[ref.getMonth()].slice(0, 3) + ' a ' + fim.getDate() + ' de ' + NOMES_MES[fim.getMonth()].slice(0, 3);
      var hojeRef = semanaDe(new Date());
      var rot = homeDataLocalISO(hojeRef) === chaveIni ? 'Esta semana' : 'Semana';
      t.innerHTML = '';
      t.appendChild(document.createTextNode(rot));
      t.appendChild(mk('small', 'nf-sem-intervalo', txt + ' de ' + fim.getFullYear()));
    }
  }

  /* saudação com o nome */
  function saudar() {
    var h1 = document.getElementById('homeSaudacao'); if (!h1) return;
    var hr = new Date().getHours();
    var oi = hr < 5 ? 'Boa noite' : hr < 12 ? 'Bom dia' : hr < 18 ? 'Boa tarde' : 'Boa noite';
    var nome = typeof homePrimeiroNome === 'function' ? homePrimeiroNome() : '';
    var txt = oi + (nome ? ', ' + nome : '');
    if (h1.textContent !== txt) h1.textContent = txt;
  }

  /* 4º número: compromissos de hoje */
  var SVG_CAL = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4.5" width="18" height="16" rx="3"/><path d="M8 3v3M16 3v3M3 10h18"/></svg>';
  function numeros() {
    var b = document.getElementById('nfHomeIndicadores'); if (!b || !b.children.length) return;
    var n = eventosDe(new Date()).length, c = b.querySelector('.nf-home-kpi-compromissos');
    if (!c) {
      c = mk('div', 'nf-home-kpi nf-home-kpi-compromissos');
      c.innerHTML = SVG_CAL;
      var tx = mk('div'); tx.appendChild(mk('span', null, 'Compromissos hoje')); tx.appendChild(mk('strong', null, '0'));
      c.appendChild(tx); b.appendChild(c);
    }
    var s = c.querySelector('strong'); if (s.textContent !== String(n)) s.textContent = String(n);
  }

  /* linha do dia: a agenda vai para baixo da semana e marca o que está acontecendo agora */
  function linhaDoDia() {
    if (!agenda) return;
    if (agenda.parentNode !== cartaoCal.parentNode || agenda.previousElementSibling !== cartaoCal) cartaoCal.parentNode.insertBefore(agenda, cartaoCal.nextSibling);
    agenda.classList.add('nf-linha-dia');
    var rot = agenda.querySelector('.home-card-topo small'); if (rot && rot.textContent !== 'Linha do dia') rot.textContent = 'Linha do dia';
    var itens = agenda.querySelectorAll('#homeAgendaLista .agenda-evento');
    var evs = eventosDe(selecionada()), agora = Date.now();
    itens.forEach(function (it, i) {
      var ev = evs[i]; if (!ev) return;
      var ini = new Date(ev.inicio).getTime(), fim = new Date(ev.fim).getTime();
      var ag = !Number(ev.dia_inteiro) && ini <= agora && agora < fim;
      it.classList.toggle('nf-agora', ag);
      it.classList.toggle('nf-passou', !Number(ev.dia_inteiro) && fim <= agora);
      var selo = it.querySelector('.nf-selo-agora');
      if (ag && !selo) it.appendChild(mk('span', 'nf-selo-agora', 'Agora'));
      if (!ag && selo) selo.remove();
    });
  }

  /* progresso nas prioridades e cartão do assistente */
  function lateralExtra() {
    var foco = home.querySelector('.nf-home-foco');
    var b = document.getElementById('nfHomeIndicadores');
    if (foco && b) {
      var nums = Array.prototype.map.call(b.querySelectorAll('.nf-home-kpi:not(.nf-home-kpi-compromissos) strong'), function (s) { return Number(s.textContent) || 0; });
      var total = nums.reduce(function (a, x) { return a + x; }, 0), feitas = nums[2] || 0;
      var p = foco.querySelector('.nf-prog');
      if (!p) { p = mk('div', 'nf-prog'); p.appendChild(mk('small')); var t = mk('span', 'nf-prog-t'); t.appendChild(mk('i')); p.appendChild(t); foco.appendChild(p); }
      var pct = total ? Math.round(feitas / total * 100) : 0;
      var rotulo = total ? feitas + ' de ' + total + ' tarefas concluídas' : 'Nenhuma tarefa ainda';
      if (p.querySelector('small').textContent !== rotulo) p.querySelector('small').textContent = rotulo;
      p.querySelector('i').style.width = pct + '%';
    }
    if (lateral && !document.getElementById('nfAssistCard')) {
      var c = mk('button', 'home-card nf-assist-card'); c.type = 'button'; c.id = 'nfAssistCard';
      c.appendChild(mk('span', 'nf-robo nf-robo-parado'));
      var tx = mk('span', 'nf-assist-tx'); tx.appendChild(mk('b', null, 'Assistente')); tx.appendChild(mk('small', 'nf-assist-msg', ''));
      c.appendChild(tx);
      c.addEventListener('click', function () { var f = document.getElementById('nfFab'); if (f) f.click(); });
      lateral.appendChild(c);
    }
    var msg = document.querySelector('#nfAssistCard .nf-assist-msg');
    if (msg) {
      var n = eventosDe(new Date()).length;
      var t2 = n ? 'Você tem ' + n + (n === 1 ? ' compromisso' : ' compromissos') + ' hoje. Quer ajuda para organizar o dia?' : 'Dia livre na agenda. Quer ajuda para planejar a semana?';
      if (msg.textContent !== t2) msg.textContent = t2;
    }
  }

  var pendente = false, observador;
  function aplicar() {
    pendente = false;
    observador.disconnect();
    try { saudar(); marcarSemana(); numeros(); linhaDoDia(); lateralExtra(); } catch (e) {}
    observador.observe(home, { childList: true, subtree: true });
  }
  observador = new MutationObserver(function () { if (!pendente) { pendente = true; requestAnimationFrame(aplicar); } });
  observador.observe(home, { childList: true, subtree: true });
  setInterval(function () { if (document.visibilityState === 'visible' && document.body.classList.contains('home-aberta')) aplicar(); }, 60000);
  aplicar();
})();
/* ===== VISÃO GERAL NOVA - FIM ===== */
