/* ===== AJUSTES 60 - AGENDA DO CELULAR / EXTERNA (SÓ LEITURA) NO CALENDÁRIO ===== */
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
  function h(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }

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

  /* ---------- janela para conectar ---------- */
  function abrir() {
    var fundo = h('div', 'nf-v-modal'), folha = h('div', 'nf-v-folha');
    folha.setAttribute('role', 'dialog'); folha.setAttribute('aria-label', NOME);
    folha.appendChild(h('h3', null, NOME + ' (só leitura)'));
    folha.appendChild(h('p', 'nf-dica', 'Mostra no calendário do NowFind os compromissos que você já tem em ' + (MOVEL ? 'outro aplicativo do celular' : 'outra agenda') + ' (Apple, Google, Outlook). Eles não podem ser editados aqui. Nada é enviado de volta.'));
    var lista = h('div'); folha.appendChild(lista);
    var passos = h('div', 'nf-dica');
    passos.innerHTML = '<b>No iPhone (app Calendário):</b> toque em "Calendários", no (i) ao lado do calendário, ative <b>Calendário Público</b>, toque em <b>Compartilhar Link</b> e copie.<br><b>No Google Agenda (computador):</b> Configurações do calendário &gt; <b>Endereço secreto no formato iCal</b>.<br><b>Dica:</b> use um calendário só para isso. Quem tiver o link consegue ler os eventos dele.';
    folha.appendChild(passos);
    var nome = document.createElement('input'); nome.type = 'text'; nome.maxLength = 40; nome.placeholder = 'Nome (ex.: Família)';
    var link = document.createElement('input'); link.type = 'text'; link.placeholder = 'Cole o link (webcal://... ou https://...)';
    [nome, link].forEach(function (i) { i.style.cssText = 'width:100%;margin:0 0 8px;padding:11px 12px;border-radius:12px;border:1px solid var(--borda,#DDDDE8);background:transparent;color:inherit;font:inherit;font-size:14px'; folha.appendChild(i); });
    var msg = h('div', 'nf-dica'); folha.appendChild(msg);
    var ac = h('div', 'nf-v-acoes');
    var fe = h('button', 'nf-v-btn', 'Fechar'); fe.type = 'button';
    var ad = h('button', 'nf-v-btn nf-v-prim', 'Conectar'); ad.type = 'button';
    ac.appendChild(fe); ac.appendChild(ad); folha.appendChild(ac);
    fundo.appendChild(folha); document.body.appendChild(fundo);
    function fechar() { fundo.remove(); }
    fe.onclick = fechar; fundo.addEventListener('click', function (e) { if (e.target === fundo) fechar(); });
    async function pintar() {
      lista.textContent = '';
      var x = await api('/lista', 'GET');
      (x.j.agendas || []).forEach(function (a) {
        var l = h('div'); l.style.cssText = 'display:flex;align-items:center;gap:10px;padding:9px 12px;margin:0 0 8px;border-radius:12px;border:1px solid var(--borda,#DDDDE8)';
        var t = h('div'); t.style.cssText = 'flex:1;min-width:0';
        var b1 = h('b', null, a.nome); b1.style.display = 'block';
        var b2 = h('small', null, a.ultimo_erro ? 'Erro: ' + a.ultimo_erro : (a.ultimo_ok_em ? 'Lida com sucesso' : 'Aguardando')); b2.style.cssText = 'opacity:.7;' + (a.ultimo_erro ? 'color:#E5202E;opacity:1' : '');
        t.appendChild(b1); t.appendChild(b2);
        var rm = h('button', 'nf-v-btn', 'Remover'); rm.type = 'button';
        rm.onclick = async function () {
          if (!confirm('Remover "' + a.nome + '" do NowFind? A agenda original não é afetada.')) return;
          var removida = await api('/remover', 'POST', { id: a.id });
          if (!removida.j.ok) { msg.textContent = removida.j.erro || 'Não consegui remover a agenda.'; return; }
          invalidarCache();
          await pintar();
          await recarregar();
        };
        l.appendChild(t); l.appendChild(rm); lista.appendChild(l);
      });
      if (!(x.j.agendas || []).length) lista.appendChild(h('div', 'nf-dica', 'Nenhuma agenda conectada ainda.'));
    }
    ad.onclick = async function () {
      if (!link.value.trim()) { msg.textContent = 'Cole o link da agenda.'; return; }
      ad.disabled = true; msg.textContent = 'Lendo a agenda...';
      var x = await api('/adicionar', 'POST', { nome: nome.value, url: link.value });
      ad.disabled = false;
      if (!x.j.ok) { msg.textContent = x.j.erro || 'Não consegui conectar.'; return; }
      msg.textContent = 'Conectada. ' + x.j.proximos60dias + ' compromisso(s) nos próximos 60 dias.';
      link.value = ''; nome.value = ''; invalidarCache();
      await pintar(); await recarregar();
    };
    pintar();
  }
  async function recarregar() { try { await carregarEventosHome(); } catch (e) {} }

  /* ---------- item nas Configurações ---------- */
  (function () {
    var f = document.querySelector('#modalConfig .folha');
    if (!f || document.getElementById('cfgAgExtSec')) return;
    var sec = document.createElement('div'); sec.id = 'cfgAgExtSec';
    var rot = document.createElement('label'); rot.textContent = NOME; sec.appendChild(rot);
    var b = document.createElement('button'); b.type = 'button';
    b.style.cssText = 'display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:12px 14px;border-radius:14px;border:1px solid var(--borda,#DDDDE8);background:transparent;color:inherit;font:inherit;cursor:pointer';
    var t = document.createElement('span'); t.style.cssText = 'flex:1;min-width:0';
    var t1 = document.createElement('b'); t1.style.display = 'block'; t1.textContent = 'Ver compromissos de outra agenda aqui';
    var t2 = document.createElement('small'); t2.style.cssText = 'display:block;opacity:.75;margin-top:2px;font-size:12.5px'; t2.textContent = 'Só leitura: Apple, Google ou Outlook por link';
    t.appendChild(t1); t.appendChild(t2); b.appendChild(t);
    var seta = document.createElement('span'); seta.textContent = '›'; seta.style.cssText = 'font-size:22px;opacity:.5'; b.appendChild(seta);
    b.addEventListener('click', function () { var x = document.getElementById('modalConfig'); if (x) x.classList.add('oculto'); abrir(); });
    sec.appendChild(b);
    var ref = document.getElementById('cfgCelularSec');
    if (ref && ref.nextSibling) f.insertBefore(sec, ref.nextSibling);
    else { var d = f.querySelector('p.dica'); if (d) f.insertBefore(sec, d); else f.appendChild(sec); }
  })();
  window.NFAgExtAbrir = abrir;
  setTimeout(recarregar, 1500);
})();
/* ===== AJUSTES 60 - FIM ===== */


carregarSortable();
restaurarSessao();

