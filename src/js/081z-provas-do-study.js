/* ===== PROVAS DO STUDY NA AGENDA (SÓ LEITURA) =====
   Aparecem no calendário da tela inicial e na página Calendário. Quem muda a prova é o Study. */
(function () {
  if (typeof URL_CONTA === 'undefined' || typeof carregarEventosHome !== 'function') return;
  var guardadas = {};
  async function provas(ini, fim) {
    var sessao = tokenAtual(); if (!sessao) return [];
    var qs = '?inicio=' + homeDataLocalISO(ini) + '&fim=' + homeDataLocalISO(fim), g = guardadas[sessao + qs];
    if (!g || Date.now() - g.quando > 120000) {
      var r = await fetch(URL_CONTA + '/estudo/provas' + qs, { headers: { 'Authorization': 'Bearer ' + sessao } }), j = await r.json();
      if (!j.ok || tokenAtual() !== sessao) return [];
      g = { quando: Date.now(), lista: j.provas || [] };
      if (Object.keys(guardadas).length > 12) guardadas = {};
      guardadas[sessao + qs] = g;
    }
    return g.lista.map(function (p) {
      var i = new Date(p.data + 'T' + (p.hora || '00:00') + ':00');
      return { id: 'prova:' + p.id, titulo: p.nome, tipo: 'pessoal', inicio: i.toISOString(), fim: new Date(i.getTime() + (p.hora ? 3600000 : 86399000)).toISOString(), dia_inteiro: p.hora ? 0 : 1, local: p.local,
        descricao: 'Vem da agenda de provas do Study' + (p.grupo ? ', do grupo ' + p.grupo : '') + '.', lembrete_minutos: null, repeticao: 'nenhuma', repeticao_config: null, somenteLeitura: true, link: '/study/#provas' };
    });
  }
  window.NFStudy = { provas: provas };

  var base = carregarEventosHome;
  carregarEventosHome = async function () {
    var r = await base.apply(this, arguments);
    try {
      var mes = homeMesExibido.getTime(), sessao = tokenAtual(), periodo = homeIntervaloGrade(homeMesExibido), tem = {};
      if (homeFiltroCalendario === 'profissional') return r;
      var lista = await provas(periodo.inicio, periodo.fim);
      if (tokenAtual() !== sessao || homeMesExibido.getTime() !== mes) return r;
      homeEventos.forEach(function (e) { tem[e.id] = 1; });
      lista = lista.filter(function (e) { return !tem[e.id]; });
      if (!lista.length) return r;
      homeEventos = homeEventos.concat(lista);
      renderizarCalendarioHome();
      renderizarAgendaHome();
      if (window.NFHomeAtualizar) window.NFHomeAtualizar();
    } catch (e) {}
    return r;
  };

  /* o que vem de fora abre só para ler, com o caminho para mudar na origem */
  var editar = abrirEditarEventoHome;
  abrirEditarEventoHome = function (id, evento) {
    var ev = evento || eventoHomePorId(id);
    if (!ev || !ev.somenteLeitura) return editar.apply(this, arguments);
    var j = nfJanela(ev.titulo || 'Evento'), i = new Date(ev.inicio), pe = el('div', 'nf-jan-pe');
    j.corpo.append(el('p', null, i.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }) + (Number(ev.dia_inteiro) ? '' : ', às ' + homeFormatarHora(ev.inicio)) + (ev.local ? ' · ' + ev.local : '')), el('p', null, ev.descricao || ''));
    if (ev.link) pe.appendChild(nfBotao('Abrir no Study', 'prim', function () { location.href = ev.link; }));
    pe.appendChild(nfBotao('Fechar', '', j.fechar));
    j.corpo.appendChild(pe); j.abrir();
  };
})();
/* ===== PROVAS DO STUDY - FIM ===== */
