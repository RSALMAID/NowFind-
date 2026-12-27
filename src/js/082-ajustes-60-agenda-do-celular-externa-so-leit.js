/* ===== OUTRAS AGENDAS (SÓ LEITURA) NO CALENDÁRIO ===== */
(function () {
  if (window.NFAgExt || typeof URL_CONTA === 'undefined' || typeof carregarEventosHome !== 'function') return;
  window.NFAgExt = true;
  var MOVEL = !!(window.NowFindCelular && window.NowFindCelular.movel);
  var NOME = MOVEL ? 'Agenda do celular' : 'Agenda externa';
  var URL_AX = URL_CONTA + '/agenda-externa';
  var cache = null;
  var geracao = 0;
  function invalidarCache() { cache = null; geracao++; }

  async function api(caminho, metodo, corpo, sessao) {
    var r = await fetch(URL_AX + caminho, { method: metodo || 'GET', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + (sessao || tokenAtual()) }, body: corpo ? JSON.stringify(corpo) : undefined });
    var j = {}; try { j = await r.json(); } catch (e) {}
    return { status: r.status, j: j };
  }

  /* traz os eventos de fora junto com os do NowFind, sempre marcados como somente leitura */
  var base = carregarEventosHome;
  carregarEventosHome = async function () {
    var r = await base.apply(this, arguments);
    try { await juntar(); } catch (e) {}
    return r;
  };
  async function juntar() {
    var sessao = tokenAtual();
    if (!sessao) { invalidarCache(); return; }
    var mes = homeMesExibido.getTime();
    var consulta = geracao;
    var periodo = homeIntervaloGrade(homeMesExibido);
    var lista;
    if (cache && cache.sessao === sessao && cache.mes === mes && Date.now() - cache.quando < 120000) lista = cache.eventos;
    else {
      var x = await api('/eventos?inicio=' + encodeURIComponent(periodo.inicio.toISOString()) +
        '&fim=' + encodeURIComponent(periodo.fim.toISOString()), 'GET', null, sessao);
      if (consulta !== geracao || tokenAtual() !== sessao || homeMesExibido.getTime() !== mes || !x.j.ok) return;
      lista = x.j.eventos || [];
      cache = { sessao: sessao, mes: mes, quando: Date.now(), eventos: lista };
      if ((x.j.erros || []).length && typeof toast === 'function') toast('Não consegui ler: ' + x.j.erros.join(', ') + '.', true);
    }
    if (!lista.length) return;
    var tem = {}; homeEventos.forEach(function (e) { tem[e.id] = 1; });
    var novos = lista.filter(function (e) { return !tem[e.id]; }).map(function (e) {
      var c = Object.assign({}, e); c.editavel = false; c.somenteLeitura = true; c.descricao = 'Vem da sua ' + NOME.toLowerCase() + ' (' + (e.fonte || '') + '). Só leitura aqui: para mudar, edite no aplicativo de origem.'; return c;
    });
    if (!novos.length) return;
    homeEventos = homeEventos.concat(novos);
    if (typeof renderizarCalendarioHome === 'function') renderizarCalendarioHome();
    if (typeof renderizarAgendaHome === 'function') renderizarAgendaHome();
    if (window.NFHomeAtualizar) window.NFHomeAtualizar();
  }

  /* ---------- Configurações › Agendas: compromissos de outro calendário aqui ---------- */
  var C = NFConfig, caixa = document.getElementById('cfgAgFora'), lista = null, falas;
  function dizer(tipo, texto) { falas.replaceChildren(); if (texto) falas.appendChild(C.recado(tipo, texto)); }
  function montar() {
    if (lista) return;
    lista = C.bloco(caixa, 'Outras agendas no NowFind'); lista.hidden = true;
    var f = el('form', 'cfg-bloco cfg-form'), passos = el('div');
    var nome = campo('Nome', 'Ex.: Família', 40), link = campo('Link da agenda', 'webcal:// ou https://'); link.inputMode = 'url';
    var ok = C.botao('Conectar agenda', function () {}, 'prim'); ok.type = 'submit';
    function campo(rotulo, dica, max) {
      var l = el('label', 'cfg-campo', rotulo), i = el('input'); i.type = 'text'; i.placeholder = dica; i.autocomplete = 'off'; if (max) i.maxLength = max;
      l.appendChild(i); f.appendChild(l); return i;
    }
    f.appendChild(ok);
    falas = el('div');
    caixa.append(f, falas, el('p', 'cfg-nota', 'Só leitura: os compromissos aparecem no seu calendário e continuam sendo editados no aplicativo de origem.'));
    passos.innerHTML = '<p><b>iPhone, no app Calendário:</b> toque em Calendários, no (i) ao lado do calendário, ligue Calendário Público, toque em Compartilhar Link e copie.</p><p><b>Google Agenda, no computador:</b> em Configurações do calendário, copie o Endereço secreto no formato iCal.</p><p>Prefira um calendário só para isso: quem tiver o link consegue ler os eventos dele.</p>';
    caixa.appendChild(C.dobra('Onde encontro o link?', passos));
    f.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (!link.value.trim()) { dizer('erro', 'Cole o link da agenda.'); return link.focus(); }
      ok.disabled = true; dizer('nota', 'Lendo a agenda…');
      var x = {};
      try { x = (await api('/adicionar', 'POST', { nome: nome.value, url: link.value })).j; } catch (er) {}
      ok.disabled = false;
      if (!x.ok) return dizer('erro', x.erro || 'Não consegui conectar. Confira o link e a internet.');
      var n = Number(x.proximos60dias) || 0;
      dizer('certo', 'Agenda conectada. ' + (n === 1 ? '1 compromisso' : n + ' compromissos') + ' nos próximos 60 dias.');
      link.value = ''; nome.value = ''; invalidarCache();
      await pintar(); await recarregar();
    });
  }
  async function pintar() {
    var x = {};
    try { x = (await api('/lista', 'GET')).j; } catch (e) {}
    var agendas = x.agendas || [];
    lista.replaceChildren(); lista.hidden = !agendas.length;
    agendas.forEach(function (a) {
      var l = C.linha(a.nome, a.ultimo_erro ? 'Não consegui ler: ' + a.ultimo_erro : a.ultimo_ok_em ? 'Funcionando' : 'Aguardando a primeira leitura', C.botao('Remover', async function () {
        if (!confirm('Remover "' + a.nome + '" do NowFind? A agenda original não muda.')) return;
        var r = {};
        try { r = (await api('/remover', 'POST', { id: a.id })).j; } catch (e) {}
        if (!r.ok) return dizer('erro', r.erro || 'Não consegui remover a agenda.');
        dizer('nota', 'Agenda removida.'); invalidarCache();
        await pintar(); await recarregar();
      }));
      l.classList.toggle('com-erro', !!a.ultimo_erro); lista.appendChild(l);
    });
  }
  async function recarregar() { try { await carregarEventosHome(); } catch (e) {} }
  C.quando('agendas', function () { montar(); dizer('', ''); pintar(); });
})();
/* ===== OUTRAS AGENDAS - FIM ===== */


restaurarSessao();

