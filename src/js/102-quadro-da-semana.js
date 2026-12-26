/* ===== QUADRO: HOJE, AMANHÃ E ESTA SEMANA =====
   Despeje o que está na cabeça, toque em Arrumar e cada coisa ganha um dia.
   Tarefas ficam nos dados da conta; o que tem hora vira compromisso na agenda. */
var NFQuadro = (function () {
  var CHEIO = 5; /* acima disso o dia deixa de receber tarefas ao arrumar */
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function dia(n, base) { var d = new Date(base || new Date()); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; }
  function prioridade(t) { return t.urgente || t.prioridade === 'urgente' ? 'urgente' : t.importante || t.prioridade === 'importante' || t.prioridade === 'alta' ? 'importante' : t.prioridade === 'baixa' ? 'baixa' : 'geral'; }

  /* Uma linha escrita: título, dia, hora e prioridade */
  function ler(linha, interpretar, agora) {
    var txt = String(linha || '').replace(/^\s*(?:[-*•–]|\d+[.)])\s+/, '').replace(/\s+/g, ' ').trim().slice(0, 200), prio = 'geral';
    var semPrio = txt.replace(/(^|\s)[!(\[]*(urgente|importante)[)\]!:,]*(?=\s|$)/i, function (_, a, p) { prio = p.toLowerCase(); return a; }).replace(/\s+/g, ' ').trim();
    if (!semPrio) { semPrio = txt; prio = 'geral'; }
    if (!semPrio) return null;
    var r = interpretar ? interpretar(semPrio, agora || new Date()) : null;
    if (!r) return { titulo: semPrio, dia: null, minutos: null, prioridade: prio };
    var d = r.temDia ? r.dia : null;
    if (r.minutos != null && !d) { var a = agora || new Date(); d = dia(r.minutos <= a.getHours() * 60 + a.getMinutes() ? 1 : 0, a); }
    return { titulo: r.titulo, dia: d ? iso(d) : null, minutos: r.minutos, prioridade: prio };
  }

  /* Urgente vai para hoje, importante para hoje ou amanhã, o resto para o dia mais leve da semana.
     Prioridade baixa e o que não couber continuam soltos. carga[0] é hoje. */
  function arrumar(soltas, carga, base) {
    var c = carga.slice(), destino = {}, ordem = { urgente: 0, importante: 1, geral: 2 };
    soltas.filter(function (t) { return prioridade(t) !== 'baixa'; })
      .sort(function (a, b) { return ordem[prioridade(a)] - ordem[prioridade(b)]; })
      .forEach(function (t) {
        var p = prioridade(t), dias = p === 'urgente' ? [0] : p === 'importante' ? [0, 1] : [0, 1, 2, 3, 4, 5, 6];
        if (p === 'geral' && t.tipo === 'profissional') dias = dias.filter(function (n) { var s = dia(n, base).getDay(); return s > 0 && s < 6; });
        var melhor = -1;
        dias.forEach(function (n) { if ((p === 'urgente' || c[n] < CHEIO) && (melhor < 0 || c[n] < c[melhor])) melhor = n; });
        if (melhor < 0) return;
        destino[t.id] = iso(dia(melhor, base)); c[melhor]++;
      });
    return destino;
  }
  return { ler: ler, arrumar: arrumar, iso: iso, dia: dia, prioridade: prioridade };
})();

(function () {
  var caixa = typeof document !== 'undefined' && document.getElementById('nfQuadro');
  if (!caixa) return;
  var Q = NFQuadro, ROTULO = { urgente: 'Urgente', importante: 'Importante' };
  function mk(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function botao(cls, txt, fn) { var b = mk('button', cls, txt); b.type = 'button'; b.onclick = fn; return b; }
  function quantos(n, um, muitos) { return n + ' ' + (n === 1 ? um : muitos); }

  var cab = mk('div', 'nfq-cab'), titulo = mk('h2', null, 'O que é para hoje?'); titulo.id = 'nfqTitulo';
  cab.appendChild(titulo);
  var form = mk('form', 'nfq-form'), campo = mk('textarea'), tipo = mk('select'), por = mk('button', 'nfq-por', 'Adicionar');
  campo.rows = 1; campo.maxLength = 4000; campo.id = 'nfqTexto'; campo.placeholder = 'O que está na sua cabeça?'; campo.setAttribute('aria-label', 'O que está na sua cabeça? Uma coisa por linha');
  tipo.setAttribute('aria-label', 'Guardar em'); tipo.add(new Option('Pessoal', 'pessoal')); tipo.add(new Option('Profissional', 'profissional'));
  try { tipo.value = localStorage.getItem('nfq_tipo') === 'profissional' ? 'profissional' : 'pessoal'; } catch (e) {}
  tipo.onchange = function () { try { localStorage.setItem('nfq_tipo', tipo.value); } catch (e) {} };
  por.type = 'submit'; form.append(campo, tipo, por);
  var dica = mk('p', 'nfq-dica', 'Uma por linha. Com dia ou hora, já cai no lugar: “dentista sexta 9:30”.');
  var pilha = mk('div', 'nfq-pilha'), quadro = mk('div', 'nfq-quadro'), pe = mk('p', 'nfq-pe');
  caixa.append(cab, form, dica, pilha, quadro, pe);

  function crescer() { campo.style.height = 'auto'; campo.style.height = Math.min(220, campo.scrollHeight + 2) + 'px'; }
  campo.addEventListener('input', crescer);
  campo.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });

  /* ---------- dados ---------- */
  function abertas() { return nfSoAtivas(dados.itens || []).filter(function (t) { return t.status !== 'realizado' && t.status !== 'validado'; }); }
  var proprios = null, chaveBusca = '';
  function eventos() {
    /* a grade do mês já traz a semana quase sempre; na virada do mês busca só os 7 dias */
    var ini = Q.dia(0); ini.setHours(0, 0, 0, 0); var fim = Q.dia(7); fim.setHours(0, 0, 0, 0);
    var g = homeIntervaloGrade(homeMesExibido);
    if (homeFiltroCalendario === 'todos' && g.inicio <= ini && g.fim >= fim) { chaveBusca = ''; return homeEventos; }
    var chave = Q.iso(ini);
    if (chaveBusca !== chave) {
      chaveBusca = chave; proprios = null;
      apiEventosHome('?inicio=' + encodeURIComponent(ini.toISOString()) + '&fim=' + encodeURIComponent(fim.toISOString()), 'GET')
        .then(function (r) { if (r.dados.ok) { proprios = r.dados.eventos || []; desenhar(); } }).catch(function () { chaveBusca = ''; });
    }
    return proprios || homeEventos;
  }
  function doDia(lista, n) { var d = Q.dia(n); return lista.filter(function (e) { return eventoHomeNoDia(e, d); }).sort(function (a, b) { return new Date(a.inicio) - new Date(b.inicio); }); }
  function gravar(id, prazo) { var t = acharItem(id); if (!t) return; nfGuardarPrazo(t, prazo); t.prazo = prazo; if (prazo && t.inicio && t.inicio > prazo) t.inicio = prazo; t.atualizadoEm = agora(); }

  /* ---------- adicionar ---------- */
  form.onsubmit = async function (e) {
    e.preventDefault();
    var linhas = campo.value.split(/\n|;/).map(function (l) { return Q.ler(l, window.__nfCalInterpretar); }).filter(Boolean).slice(0, 40);
    if (!linhas.length || por.disabled) { campo.focus(); return; }
    por.disabled = true;
    var falhou = [], marcados = 0;
    for (var i = 0; i < linhas.length; i++) {
      var l = linhas[i];
      if (l.minutos != null) {
        var ini = new Date(l.dia + 'T00:00:00'); ini.setMinutes(l.minutos);
        try {
          var r = await apiEventosHome('/salvar', 'POST', { id: null, titulo: l.titulo, tipo: tipo.value, inicio: ini.toISOString(), fim: new Date(ini.getTime() + 36e5).toISOString(), dia_inteiro: false, local: '', descricao: '', lembrete_minutos: null, repeticao: 'nenhuma', repeticao_config: null });
          if (!r.dados.ok) throw 0; marcados++;
        } catch (x) { falhou.push(l.titulo + ' ' + l.dia.split('-').reverse().slice(0, 2).join('/') + ' ' + String(Math.floor(l.minutos / 60)).padStart(2, '0') + ':' + String(l.minutos % 60).padStart(2, '0')); }
      } else dados.itens.unshift({ id: novoId('t'), texto: l.titulo, tipo: tipo.value, projetoId: null, origem: 'texto', status: 'afazer', prioridade: l.prioridade, urgente: l.prioridade === 'urgente', importante: l.prioridade !== 'geral', prazo: l.dia, criadoEm: agora() });
    }
    por.disabled = false; campo.value = falhou.join('\n'); crescer(); campo.focus();
    desfazer = null;
    salvarDados(); renderizar();
    if (marcados) { chaveBusca = ''; carregarEventosHome(); }
    if (falhou.length) toast('A agenda não respondeu. O que tem hora ficou no campo para tentar de novo.', true);
  };

  /* ---------- arrumar ---------- */
  var desfazer = null;
  function arrumarTudo() {
    var ab = abertas(), ev = eventos(), soltas = ab.filter(function (t) { return !t.prazo; }), carga = [];
    for (var n = 0; n < 7; n++) { var d = Q.iso(Q.dia(n)); carga.push(ab.filter(function (t) { return n ? t.prazo === d : t.prazo && t.prazo <= d; }).length + doDia(ev, n).length); }
    var destino = Q.arrumar(soltas, carga), ids = Object.keys(destino);
    if (!ids.length) { toast('A semana já está cheia. O resto continua solto.', false); return; }
    var antes = medir();
    ids.forEach(function (id) { gravar(id, destino[id]); });
    desfazer = { ids: ids, sobra: soltas.length - ids.length };
    salvarDados(); renderizar(); animar(antes);
  }
  function voltar() {
    if (!desfazer) return;
    var antes = medir(); desfazer.ids.forEach(function (id) { gravar(id, null); }); desfazer = null;
    salvarDados(); renderizar(); animar(antes);
  }
  /* cada papel desliza de onde estava para onde foi */
  function medir() { var m = {}; caixa.querySelectorAll('[data-id]').forEach(function (e) { m[e.dataset.id] = e.getBoundingClientRect(); }); return m; }
  function animar(antes) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var k = 0;
    caixa.querySelectorAll('[data-id]').forEach(function (e) {
      var a = antes[e.dataset.id], b = e.getBoundingClientRect(); if (!a || !e.animate) return;
      var x = a.left - b.left, y = a.top - b.top; if (Math.abs(x) + Math.abs(y) < 4) return;
      e.animate([{ transform: 'translate(' + x + 'px,' + y + 'px) rotate(-5deg)', zIndex: 5 }, { transform: 'none', zIndex: 5 }], { duration: 620, delay: 45 * k++, easing: 'cubic-bezier(.3,1.2,.4,1)', fill: 'backwards' });
    });
  }

  /* ---------- desenho ---------- */
  function nomeDia(n) { var d = Q.dia(n); return n === 0 ? 'Hoje' : n === 1 ? 'Amanhã' : d.toLocaleDateString('pt-BR', { weekday: 'long' }).replace('-feira', '').replace(/^./, function (c) { return c.toUpperCase(); }) + ', ' + d.getDate(); }
  function mudarDia(t) {
    var s = mk('select', 'nfq-mudar'); s.setAttribute('aria-label', 'Mudar o dia de ' + t.texto); s.title = 'Mudar o dia';
    s.add(new Option('Mudar para…', '-'));
    for (var n = 0; n < 7; n++) { var d = Q.iso(Q.dia(n)); if (d !== t.prazo) s.add(new Option(nomeDia(n), d)); }
    if (t.prazo) s.add(new Option('Sem dia', ''));
    s.onchange = function () { mudar(t.id, s.value || null); };
    return s;
  }
  async function mudar(id, prazo) {
    var t = acharItem(id), de = t && NFDatas.par(t), para = de && [prazo && de[0] > prazo ? prazo : de[0], prazo], motivo; if (!t) return;
    if (NFDatas.precisa(de, para)) { motivo = await NFDatas.pedir([{ texto: t.texto, de: de, para: para }]); if (motivo == null) { desenhar(); return; } }
    var antes = medir(), datas = NFJunto.item(acharItem(id)); gravar(id, prazo); if (motivo) NFDatas.registrar(acharItem(id), de, motivo); desfazer = null; salvarDados(); renderizar(); animar(antes); NFJunto.conferir(datas);
  }
  function cartao(t, solto) {
    var li = mk('li', 'nfq-item'); li.dataset.id = t.id; li.draggable = true;
    li.ondragstart = function (e) { e.dataTransfer.setData('text/plain', t.id); e.dataTransfer.effectAllowed = 'move'; caixa.classList.add('nfq-levando'); };
    li.ondragend = function () { caixa.classList.remove('nfq-levando'); };
    var ok = botao('nfq-ok', '', function () { desfazer = null; mover(t.id, 'realizado'); }); ok.setAttribute('aria-label', 'Concluir: ' + t.texto);
    var tx = botao('nfq-texto', t.texto || 'Tarefa sem título', function () { abrirCaptura(t.id); });
    var p = Q.prioridade(t), corpo = mk('div', 'nfq-corpo'), selos = mk('span', 'nfq-selos'), hj = Q.iso(new Date());
    corpo.appendChild(tx);
    if (ROTULO[p]) selos.appendChild(comIcone('em', 'nfq-' + p, 'prioridade', ROTULO[p]));
    if (!solto && t.prazo < hj) selos.appendChild(comIcone('em', 'nfq-atrasada', 'dia', diaFalado(NFCalculo.num(t.prazo))));
    else if (!solto && t.prazo > Q.iso(Q.dia(1))) selos.appendChild(comIcone('em', '', 'dia', nomeDia(Math.round((new Date(t.prazo + 'T12:00:00') - Q.dia(0)) / 864e5))));
    if (NFCalculo.nomeRepete(t.repete)) selos.appendChild(comIcone('em', '', 'repete', NFCalculo.nomeRepete(t.repete)));
    if (selos.children.length) corpo.appendChild(selos);
    li.append(ok, corpo, mudarDia(t));
    return li;
  }
  function compromisso(e, n) {
    var li = mk('li', 'nfq-item nfq-evento'), i = new Date(e.inicio), fim = new Date(e.fim), corpo = mk('div', 'nfq-corpo');
    var h = Number(e.dia_inteiro) ? 'Dia todo' : String(i.getHours()).padStart(2, '0') + ':' + String(i.getMinutes()).padStart(2, '0');
    corpo.appendChild(botao('nfq-texto', e.titulo, function () { if (!eventoHomePorId(e.id)) homeEventos.push(e); abrirEditarEventoHome(e.id); }));
    if (n > 1) { var s = mk('span', 'nfq-selos'); s.appendChild(mk('em', null, nomeDia(n))); corpo.appendChild(s); }
    if (!Number(e.dia_inteiro) && fim < new Date()) li.classList.add('nfq-passou');
    li.append(mk('time', null, h), corpo);
    return li;
  }
  /* conferência de eficácia que a pessoa marcou para hoje (ou antes) */
  function conferir(t) {
    var li = mk('li', 'nfq-item nfq-conferir'), corpo = mk('div', 'nfq-corpo'), selos = mk('span', 'nfq-selos');
    corpo.appendChild(botao('nfq-texto', t.texto, function () { NFEficacia.abrirDaHome(t); }));
    selos.appendChild(comIcone('em', 'nfq-efi', 'lupa', 'Verificar eficácia')); corpo.appendChild(selos); li.appendChild(corpo); return li;
  }
  function coluna(nome, sub, itens, prazo, vazio) {
    var c = mk('div', 'nfq-col'), h = mk('h3', null, nome), ul = mk('ul'); if (sub) h.appendChild(mk('small', null, sub));
    itens.forEach(function (i) { ul.appendChild(i); });
    if (!itens.length) ul.appendChild(mk('li', 'nfq-vazio', vazio));
    c.append(h, ul);
    c.ondragover = function (e) { e.preventDefault(); c.classList.add('nfq-alvo'); };
    c.ondragleave = function (e) { if (!c.contains(e.relatedTarget)) c.classList.remove('nfq-alvo'); };
    c.ondrop = function (e) { e.preventDefault(); c.classList.remove('nfq-alvo'); var id = e.dataTransfer.getData('text/plain'), t = acharItem(id); if (t && t.prazo !== prazo) mudar(id, prazo); };
    return c;
  }
  function robo(fala) { var d = mk('div', 'nfq-robo'), i = mk('img'); i.src = '/assets/brand/robo-parado.svg?v=3d'; i.alt = ''; i.width = i.height = 64; d.append(i, mk('p', null, fala)); return d; }

  function desenhar() {
    if (!usuario || !document.body.classList.contains('home-aberta')) return;
    var ab = abertas(), ev = eventos(), hj = Q.iso(Q.dia(0)), am = Q.iso(Q.dia(1)), ate = Q.iso(Q.dia(6)), ordem = { urgente: 0, importante: 1, geral: 2, baixa: 3 };
    ab.sort(function (a, b) { return String(a.prazo || '').localeCompare(String(b.prazo || '')) || ordem[Q.prioridade(a)] - ordem[Q.prioridade(b)]; });
    var soltas = ab.filter(function (t) { return !t.prazo; });
    function c(t) { return cartao(t); }
    var semana = [];
    for (var n = 2; n < 7; n++) (function (n) { var d = Q.iso(Q.dia(n)); doDia(ev, n).forEach(function (e) { semana.push(compromisso(e, n)); }); ab.filter(function (t) { return t.prazo === d; }).forEach(function (t) { semana.push(cartao(t)); }); })(n);
    var porPrio = function (a, b) { return ordem[Q.prioridade(a)] - ordem[Q.prioridade(b)] || String(a.prazo).localeCompare(String(b.prazo)); };
    quadro.replaceChildren(
      coluna('Hoje', null, doDia(ev, 0).map(function (e) { return compromisso(e, 0); }).concat(ab.filter(function (t) { return t.prazo && t.prazo <= hj; }).sort(porPrio).map(c), NFEficacia.vencidas().map(conferir)), hj, 'Nada marcado para hoje.'),
      coluna('Amanhã', null, doDia(ev, 1).map(function (e) { return compromisso(e, 1); }).concat(ab.filter(function (t) { return t.prazo === am; }).sort(porPrio).map(c)), am, 'Livre.'),
      coluna('Esta semana', 'até ' + nomeDia(6).toLowerCase(), semana, Q.iso(Q.dia(2)), 'Livre.'));
    pilha.replaceChildren(); pilha.hidden = !soltas.length && !desfazer;
    if (desfazer) {
      var r = robo(desfazer.sobra ? 'Pronto. ' + quantos(desfazer.sobra, 'coisa ficou solta', 'coisas ficaram soltas') + ' porque a semana encheu ou a prioridade é baixa.' : 'Pronto. Comece por cima.');
      r.appendChild(botao('nfq-sec', 'Desfazer', voltar)); pilha.appendChild(r);
    } else if (soltas.length) {
      var q = robo(quantos(soltas.length, 'coisa solta', 'coisas soltas') + ', sem dia. Posso arrumar?');
      q.appendChild(botao('nfq-arrumar', 'Arrumar', arrumarTudo)); pilha.appendChild(q);
    }
    if (soltas.length) {
      var ul = mk('ul', 'nfq-soltas'); soltas.slice(0, 12).forEach(function (t) { ul.appendChild(cartao(t, true)); }); pilha.appendChild(ul);
      if (soltas.length > 12) pilha.appendChild(mk('p', 'nfq-dica', 'E mais ' + (soltas.length - 12) + '.'));
    }
    var depois = ab.filter(function (t) { return t.prazo > ate; }).length;
    pe.hidden = !depois; pe.textContent = depois ? quantos(depois, 'tarefa tem', 'tarefas têm') + ' prazo depois desta semana.' : '';
  }

  var antesR = renderizar; renderizar = function () { var r = antesR.apply(this, arguments); desenhar(); return r; };
  var antesA = renderizarAgendaHome; renderizarAgendaHome = function () { var r = antesA.apply(this, arguments); desenhar(); return r; };
  document.addEventListener('nf:tela', desenhar);
  var ultimo = Q.iso(new Date()); setInterval(function () { var h = Q.iso(new Date()); if (h !== ultimo && document.visibilityState === 'visible') { ultimo = h; desfazer = null; desenhar(); } }, 60000);
  desenhar();
})();
/* ===== QUADRO - FIM ===== */
