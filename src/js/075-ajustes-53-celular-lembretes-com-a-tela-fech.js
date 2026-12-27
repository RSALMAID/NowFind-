/* ===== AVISOS COM O APP FECHADO E A AGENDA EM OUTRO CALENDÁRIO =====
   Desenha Configurações › Notificações e a primeira parte de Configurações › Agendas. */
(function () {
  if (window.NowFindCelular || typeof URL_CONTA === 'undefined') return;
  var C = NFConfig;
  var URL_PUSH = URL_CONTA + '/push', URL_FEED = URL_CONTA + '/agenda/feed';
  async function api(base, caminho, metodo, corpo) {
    var r = await fetch(base + caminho, { method: metodo || 'GET', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tokenAtual() }, body: corpo ? JSON.stringify(corpo) : undefined });
    var j = {};
    try { j = await r.json(); } catch (e) {}
    return { status: r.status, j: j };
  }
  /* no computador os textos falam de computador; no celular, de celular */
  var MOVEL = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) || !!(window.matchMedia && window.matchMedia('(max-width:760px)').matches);
  var T = MOVEL
    ? { tit: 'Avisos neste celular', desc: 'Lembretes dos seus eventos, mesmo com o app fechado e a tela apagada', onde: 'neste celular',
        semNav: 'Este navegador não permite avisos com a tela fechada. Use o Chrome no Android, ou o NowFind instalado na tela de início no iPhone.', dica: 'Bloqueie a tela e espere alguns segundos.' }
    : { tit: 'Avisos neste computador', desc: 'Lembretes dos seus eventos, mesmo com a aba fechada. O navegador precisa estar aberto', onde: 'neste computador',
        semNav: 'Este navegador não permite avisos. Use o Chrome, o Edge ou o Firefox atualizados.', dica: 'Troque de aba e espere alguns segundos.' };
  function ehIOS() { return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function instalado() { return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true; }
  /* o aparelho consegue receber avisos com a tela fechada? */
  function suporte() {
    if (!('serviceWorker' in navigator) || (!('PushManager' in window) && !(window.ServiceWorkerRegistration && 'pushManager' in window.ServiceWorkerRegistration.prototype)) || !('Notification' in window)) {
      return { ok: false, motivo: ehIOS() && !instalado() ? 'ios' : 'navegador' };
    }
    if (ehIOS() && !instalado()) return { ok: false, motivo: 'ios' };
    return { ok: true };
  }
  function chaveParaBytes(b64) {
    var pad = '='.repeat((4 - b64.length % 4) % 4), base = (b64 + pad).replace(/-/g, '+').replace(/_/g, '/'), raw = atob(base), out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }
  async function registro() {
    var r = await navigator.serviceWorker.getRegistration();
    if (!r) r = await navigator.serviceWorker.register('/sw.js');
    // Não segurar a inscrição enquanto o navegador verifica atualizações.
    return await navigator.serviceWorker.ready;
  }
  var Audio = window.AudioContext || window.webkitAudioContext;
  var som, habilitado = false;
  try { habilitado = localStorage.getItem('nf_som_agenda') === '1'; } catch(e){}
  function prepararSom() {
    if (!habilitado || !Audio) return;
    try {
      if (!som) som = new Audio();
      if (som.state === 'suspended' || som.state === 'interrupted') som.resume().catch(function(){});
    } catch(e){}
  }
  document.addEventListener('click', prepararSom, true);
  document.addEventListener('keydown', prepararSom, true);
  function tocar() {
    if (!habilitado || !som || document.visibilityState !== 'visible') return;
    [660, 880, 990].forEach(function(hz, i){
      var nota = som.createOscillator(), ganho = som.createGain();
      var t = som.currentTime + i * 0.22;
      nota.frequency.value = hz;
      ganho.gain.setValueAtTime(0, t);
      ganho.gain.linearRampToValueAtTime(0.12, t + 0.015);
      ganho.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      nota.connect(ganho);
      ganho.connect(som.destination);
      nota.start(t);
      nota.stop(t + 0.34);
    });
  }
  var estado = { ativo: false, permissao: 'default' };
  NowFindEstado();
  /* só troca o que já se sabe quando a resposta chega: no meio da consulta nada fica "desligado" por engano */
  async function NowFindEstado() {
    var novo = { ativo: false, eventos: false, verificado: false, permissao: 'default' };
    try {
      if (suporte().ok && tokenAtual()) {
        var reg = await navigator.serviceWorker.getRegistration();
        var sub = reg ? await reg.pushManager.getSubscription() : null, r = null;
        novo.permissao = Notification.permission;
        if (sub && novo.permissao === 'granted') {
          r = await api(URL_PUSH, '/estado?endpoint=' + encodeURIComponent(sub.endpoint), 'GET');
          novo.ativo = !!r.j.este_aparelho;
          novo.eventos = !!(r.j.prefs && Number(r.j.prefs.eventos));
          novo.cron = Date.parse(r.j.cron_ultima);
        }
        novo.verificado = !r || !!r.j.ok;
      }
    } catch (e) {}
    Object.assign(estado, novo);
    mostrarValor();
    return estado;
  }
  function mostrarValor() { C.valor('avisos', !suporte().ok || !estado.verificado ? '' : estado.ativo ? 'Ligadas' : 'Desligadas'); }

  var aviso = document.getElementById('avisosEvento');
  var modal = document.getElementById('modalEventoHome');
  async function atualizarAgenda() {
    var ocultar = modal.classList.contains('oculto') || !tokenAtual() ||
      !document.getElementById('eventoHomeLembrete').value ||
      document.getElementById('eventoHomeDiaInteiro').checked;
    aviso.classList.toggle('oculto', ocultar);
    if (ocultar) return;
    aviso.textContent = 'Configurar avisos com a tela bloqueada';
    if (!suporte().ok) return;
    var e = await NowFindEstado();
    aviso.textContent = !e.verificado ? 'Verificar conexão dos avisos' :
      e.permissao === 'denied' ? 'Avisos bloqueados · Ver como liberar' :
      !e.ativo ? 'Ativar avisos com a tela bloqueada' :
      !e.eventos ? 'Ativar avisos de eventos' :
      !(Date.now() - e.cron < 180000) ? 'Verificar atraso nos avisos' :
      'Avisos ativos · Testar som e notificação';
  }
  if (modal && aviso) {
    aviso.addEventListener('click', abrir);
    new MutationObserver(atualizarAgenda).observe(modal, {attributes:true,attributeFilter:['class']});
    ['eventoHomeDiaInteiro','eventoHomeLembrete'].forEach(function(id){
      document.getElementById(id).addEventListener('change', atualizarAgenda);
    });
  }
  function abrir() { C.abrir('avisos'); }

  /* ---------- página Notificações ---------- */
  var pagina = document.getElementById('cfgAvisos'), ligar = null, testes, renovar, falas, oQue, diagBox;
  var prefs = null, campos = null, inscricao = null, ocupado = false;
  function dizer(tipo, texto) { falas.replaceChildren(); if (texto) falas.appendChild(C.recado(tipo, texto)); }
  function montarPagina() {
    if (ligar) return;
    var b = C.bloco(pagina), ajuda = el('div');
    ligar = C.chave(T.tit, T.desc, estado.ativo, function (v) { if (v) ativar(); else desativar(); });
    testes = el('div', 'cfg-junto');
    testes.append(C.acao('Enviar um teste agora', null, testar), C.acao(MOVEL ? 'Testar com a tela bloqueada' : 'Testar com a aba fechada', 'O aviso chega em até 2 minutos', testarDepois));
    testes.hidden = true;
    b.append(ligar, testes);
    falas = el('div'); oQue = el('div'); diagBox = el('div');
    pagina.append(falas, oQue);
    montarCampos();
    if (Audio) C.bloco(pagina, 'Com o app aberto').appendChild(C.chave('Som do lembrete', 'Toca neste aparelho quando um lembrete aparece na tela', habilitado, function (v) {
      habilitado = v;
      try { localStorage.setItem('nf_som_agenda', v ? '1' : '0'); } catch (e) {}
      prepararSom();
      tocar();
    }));
    renovar = C.acao('Renovar os avisos', 'Refaz o registro deste aparelho', function () { ativar(true); });
    C.bloco(pagina, 'Não está chegando?').append(C.acao('Verificar os avisos', 'Confere cada etapa e mostra o que falta', diagnosticar), renovar);
    pagina.appendChild(diagBox);
    ajuda.innerHTML = MOVEL
      ? '<p><b>iPhone:</b> em Ajustes › Notificações › NowFind, ligue Sons, Banners e Tela Bloqueada, com entrega imediata. Desligue o modo Foco. O NowFind precisa estar instalado na tela de início e o iPhone, no iOS 16.4 ou mais novo.</p><p><b>Android:</b> em Configurações › Apps › Chrome (ou NowFind) › Notificações, escolha Alertar e ligue som, pop-up e tela de bloqueio. Em Bateria, deixe o app sem restrições.</p><p>Com o celular no silencioso, o aviso aparece sem som.</p>'
      : '<p>O navegador precisa estar aberto, mesmo que em segundo plano.</p><p>Confira se este site tem permissão de notificações no navegador e se o modo Não Perturbe do computador está desligado.</p>';
    pagina.appendChild(C.dobra('Ajustes do ' + (MOVEL ? 'celular' : 'computador') + ' que bloqueiam avisos', ajuda));
  }
  function bloqueado() {
    return ehIOS() ? 'As notificações estão bloqueadas. No iPhone, abra Ajustes › Notificações › NowFind e permita.'
      : 'As notificações estão bloqueadas para este site. Toque no ícone ao lado do endereço, abra as permissões e permita as notificações.';
  }
  function mostrarEstado(ativo) {
    ligar.campo.checked = ativo;
    testes.hidden = renovar.hidden = !ativo;
    mostrarValor();
    if (window.NFHomeAtualizar) window.NFHomeAtualizar();
  }
  async function atualizarPagina() {
    montarPagina();
    var sup = suporte(), falou = !!falas.firstChild;
    ligar.campo.disabled = !sup.ok || ocupado;
    if (!sup.ok) {
      mostrarEstado(false);
      dizer('nota', sup.motivo === 'ios' ? 'No iPhone e no iPad, os avisos funcionam com o NowFind na tela de início. Abra o NowFind no Safari, toque em Compartilhar, depois em Adicionar à Tela de Início, e volte aqui por esse ícone.' : T.semNav);
    } else {
      try { inscricao = await (await registro()).pushManager.getSubscription(); }
      catch (er) { dizer('erro', 'Não consegui preparar os avisos neste aparelho. Atualize a página e tente de novo.'); return; }
    }
    var e;
    try { e = await api(URL_PUSH, '/estado' + (inscricao ? '?endpoint=' + encodeURIComponent(inscricao.endpoint) : ''), 'GET'); }
    catch (er) { dizer('erro', 'Sem conexão. Não consegui conferir os avisos.'); return; }
    if (!e.j.ok) return;
    prefs = e.j.prefs; preencher(Number(e.j.aparelhos) || 0);
    if (!sup.ok) return;
    estado.ativo = !!(inscricao && e.j.este_aparelho && Notification.permission === 'granted');
    estado.eventos = !!(prefs && Number(prefs.eventos)); estado.cron = Date.parse(e.j.cron_ultima); estado.permissao = Notification.permission; estado.verificado = true;
    mostrarEstado(estado.ativo);
    if (Notification.permission === 'denied') dizer('erro', bloqueado());
    else if (estado.ativo && !falou && !(Date.now() - estado.cron < 180000)) dizer('nota', 'O servidor de avisos está atrasado agora. Os lembretes podem demorar alguns minutos.');
  }
  async function trabalhar(fazer) {
    if (ocupado) return;
    ocupado = true; ligar.campo.disabled = true;
    try { await fazer(); } finally { ocupado = false; await atualizarPagina(); }
  }
  function ativar(refazer) {
    return trabalhar(async function () {
      dizer('', '');
      try {
        var perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
        if (perm !== 'granted') return dizer('erro', perm === 'denied' ? bloqueado() : 'Para ligar, permita as notificações quando o aparelho perguntar.');
        localStorage.removeItem('nf_push_desligado');
        if (refazer === true) dizer('nota', 'Renovando o registro deste aparelho…');
        await registrarAparelho(refazer === true);
        dizer('certo', 'Avisos ligados ' + T.onde + '. Envie um teste para conferir.');
      } catch (e) { dizer('erro', 'Não consegui ligar os avisos. ' + e.message); }
    });
  }
  function desativar() {
    return trabalhar(async function () {
      localStorage.setItem('nf_push_desligado', '1');
      try {
        if (emCurso) await emCurso.catch(function () {});
        var s = await (await registro()).pushManager.getSubscription();
        if (s) { await s.unsubscribe(); await api(URL_PUSH, '/cancelar', 'POST', { endpoint: s.endpoint }); }
        dizer('nota', 'Avisos desligados ' + T.onde + '.');
      } catch (e) { dizer('erro', 'Não consegui confirmar. Confira a conexão e tente de novo.'); }
    });
  }
  async function pedir(corpo) {
    try { return (await api(URL_PUSH, '/testar', 'POST', corpo)).j; } catch (e) { return { erro: 'Sem conexão. Tente de novo.' }; }
  }
  async function testar() {
    if (!inscricao) return;
    dizer('nota', 'Enviando…');
    var r = await pedir({ endpoint: inscricao.endpoint }), det = r.detalhes || [];
    if (!r.ok) return dizer('erro', r.erro || 'Não consegui enviar o teste.');
    var ruim = det.map(explicar).filter(function (x) { return !x.ok; })[0];
    if (ruim || (!det.length && !r.enviados)) dizer('erro', ruim ? ruim.texto : 'O aparelho não aceitou o aviso agora. Toque em Renovar os avisos.');
    else dizer('certo', 'Teste enviado. ' + T.dica);
  }
  async function testarDepois() {
    var r = await pedir({ em_minutos: 1 });
    if (!r.ok) dizer('erro', r.erro || 'Não consegui agendar o teste.');
    else dizer('certo', MOVEL ? 'Agendado. Bloqueie o celular e espere até 2 minutos.' : 'Agendado. Feche ou troque de aba e espere até 2 minutos.');
  }

  /* o que avisar: vale para a conta, em todos os aparelhos. Nasce apagado e acende quando a resposta chega. */
  function montarCampos() {
    var ant = [['', 'Não avisar'], ['0', 'Na hora'], ['5', '5 min antes'], ['10', '10 min antes'], ['15', '15 min antes'], ['30', '30 min antes'], ['60', '1 h antes']];
    var horas = [['', 'Desligado']]; for (var i = 6; i <= 11; i++) horas.push([('0' + i).slice(-2) + ':00', ('0' + i).slice(-2) + ':00']);
    campos = {
      eventos: C.chave('Meus eventos', 'Na antecedência que você escolhe em cada evento', false, function (v) { salvar({ eventos: v }); }),
      padrao: C.escolha('Eventos sem lembrete', 'Quando o evento não tem antecedência própria', ant, '', function (v) { salvar({ padrao_min: v }); }),
      espaco: C.escolha('Eventos das equipes', 'Só os de que você participa', [['0', 'Não avisar']].concat(ant.slice(2)), '0', function (v) { salvar({ espaco_min: v }); }),
      resumo: C.escolha('Resumo do dia', 'Compromissos, prazos de hoje e atrasadas', horas, '', function (v) { salvar({ resumo_hora: v || null, tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo' }); })
    };
    C.bloco(oQue, 'O que avisar').append(campos.eventos, campos.padrao, campos.espaco, campos.resumo);
    campos.nota = el('p', 'cfg-nota', 'Vale para todos os seus aparelhos.'); oQue.appendChild(campos.nota);
    apagar(true);
  }
  function apagar(v) { ['eventos', 'padrao', 'espaco', 'resumo'].forEach(function (k) { campos[k].campo.disabled = v; }); }
  function preencher(aparelhos) {
    if (!prefs) return;
    apagar(false);
    if (aparelhos !== undefined) campos.nota.textContent = 'Vale para todos os seus aparelhos.' + (aparelhos ? ' ' + aparelhos + (aparelhos === 1 ? ' está com os avisos ligados.' : ' estão com os avisos ligados.') : '');
    function por(campo, v) { campo.campo.value = v == null ? '' : String(v); }
    campos.eventos.campo.checked = !!Number(prefs.eventos);
    campos.padrao.campo.disabled = !Number(prefs.eventos);
    por(campos.padrao, prefs.padrao_min); por(campos.espaco, prefs.espaco_min || 0); por(campos.resumo, prefs.resumo_hora);
  }
  async function salvar(corpo) {
    var r = {};
    try { r = (await api(URL_PUSH, '/prefs', 'POST', corpo)).j; } catch (e) {}
    if (r.ok) { prefs = r.prefs; estado.eventos = !!Number(prefs.eventos); }
    else toast(r.erro || 'Não consegui salvar. Tente de novo.', true);
    preencher();
  }

  /* passo a passo: em que ponto o aviso para */
  function hora(iso) { var d = new Date(iso); return isNaN(d.getTime()) ? '' : ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function explicar(d) {
    var st = Number(d.status), host = String(d.host || ''), nome = /apple/.test(host) ? 'A Apple' : /google|fcm/.test(host) ? 'O Google' : /mozilla/.test(host) ? 'O Firefox' : /windows|microsoft|notify/.test(host) ? 'A Microsoft' : 'O serviço de avisos';
    if (st >= 200 && st < 300) return { ok: true, texto: nome + ' recebeu o aviso. Se ele não apareceu, confira as notificações nos ajustes do aparelho.' };
    if (st === 404 || st === 410 || st === 401 || st === 403) return { ok: false, texto: 'O registro deste aparelho venceu. Toque em Renovar os avisos.' };
    if (st === 429) return { ok: false, texto: 'Muitos envios seguidos. Espere alguns minutos.' };
    return { ok: false, texto: nome + ' não recebeu o aviso agora' + (st ? ' (erro ' + st + ')' : '') + '. Tente de novo em alguns minutos.' };
  }
  async function diagnosticar() {
    diagBox.replaceChildren();
    var lista = C.bloco(diagBox, 'Resultado');
    function item(ok, titulo, detalhe) {
      var l = C.linha(titulo, detalhe), m = el('i', 'cfg-sinal ' + (ok ? 'ok' : 'falta'), ok ? '✓' : '!');
      m.setAttribute('role', 'img'); m.setAttribute('aria-label', ok ? 'Certo' : 'Precisa de atenção');
      l.insertBefore(m, l.firstChild); lista.appendChild(l);
    }
    var sup = suporte();
    if (ehIOS()) item(instalado(), 'Aberto pela tela de início', instalado() ? 'Sim.' : 'Não. No Safari, toque em Compartilhar, depois em Adicionar à Tela de Início, e abra por esse ícone.');
    if (!sup.ok) { if (sup.motivo !== 'ios') item(false, 'Navegador', T.semNav); return lista.scrollIntoView({ block: 'nearest' }); }
    var perm = Notification.permission, reg = null, s = null, ej = {};
    item(perm === 'granted', 'Permissão do aparelho', perm === 'granted' ? 'Concedida.' : perm === 'denied' ? bloqueado() : 'Ainda não pedida. Ligue os avisos no topo desta página.');
    try { reg = await navigator.serviceWorker.getRegistration(); s = reg && await reg.pushManager.getSubscription(); } catch (e) {}
    item(!!(reg && reg.active && !reg.waiting), 'NowFind em segundo plano', reg && reg.active && !reg.waiting ? 'Pronto.' : 'Falta atualizar. Feche o NowFind por completo e abra de novo.');
    try { ej = (await api(URL_PUSH, '/estado' + (s ? '?endpoint=' + encodeURIComponent(s.endpoint) : ''), 'GET')).j || {}; } catch (e) {}
    if (!ej.ok) item(false, 'Conexão com o servidor', 'Sem resposta agora. Confira a internet e tente de novo.');
    else {
      item(!!(s && ej.este_aparelho), 'Registro deste aparelho', s && ej.este_aparelho ? 'Registrado.' : estado.ativo ? 'Venceu. Toque em Renovar os avisos.' : 'Faltando. Ligue os avisos no topo desta página.');
      var idade = ej.cron_ultima ? (Date.now() - new Date(ej.cron_ultima).getTime()) / 60000 : null;
      item(idade !== null && idade < 3, 'Servidor de avisos', idade === null ? 'Sem resposta agora. Os avisos podem atrasar.' : idade < 3 ? 'Funcionando.' : 'Atrasado há ' + Math.round(idade) + ' minutos.');
      (ej.ultimos || []).slice(0, 2).forEach(function (x) { var ex = explicar(x); item(ex.ok, 'Aviso das ' + hora(x.quando), ex.texto); });
    }
    lista.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  C.quando('avisos', atualizarPagina);
  C.quando('', mostrarValor);
  document.getElementById('modalConfig').addEventListener('close', function () { if (falas) dizer('', ''); if (diagBox) diagBox.replaceChildren(); if (aviso && modal) atualizarAgenda(); });

  /* ---------- página Agendas: a agenda do NowFind em outro calendário ---------- */
  var cxFeed = document.getElementById('cfgAgNossa');
  function mudarFeed(acao, pergunta) {
    return async function () {
      if (pergunta && !confirm(pergunta)) return;
      this.disabled = true;
      var r = {};
      try { r = (await api(URL_FEED, '', 'POST', { acao: acao })).j; } catch (e) {}
      if (!r.ok) { this.disabled = false; return toast(r.erro || 'Não consegui agora. Tente de novo.', true); }
      pintarFeed(r);
    };
  }
  function pintarFeed(dados) {
    cxFeed.replaceChildren();
    var b = C.bloco(cxFeed, 'NowFind no seu calendário', 'Seus eventos, os das equipes e os prazos das tarefas no Google Agenda, no Calendário da Apple ou no Outlook. Só leitura: o que você mudar lá não volta para cá.');
    if (!dados.existe) { b.appendChild(C.acao('Criar o link da minha agenda', null, mudarFeed('gerar'))); return; }
    var u = dados.url, web = u.replace(/^https:/, 'webcal:'), passos = el('div');
    var apple = C.acao(MOVEL ? 'Adicionar no iPhone' : 'Adicionar no Calendário da Apple', null, web); apple.removeAttribute('target');
    b.append(apple, C.acao('Adicionar no Google Agenda', null, 'https://calendar.google.com/calendar/u/0/r?cid=' + encodeURIComponent(web)),
      C.acao('Copiar o link', 'Para o Outlook e outros aplicativos', function () { copiar(u); }),
      C.acao('Trocar o link', 'O atual para de funcionar', mudarFeed('gerar', 'O link atual para de funcionar e quem já usa precisa adicionar o novo. Continuar?')),
      C.acao('Desativar o link', null, mudarFeed('revogar', 'Desativar o link? O outro calendário deixa de receber os seus eventos.'), 'cfg-perigo'));
    passos.innerHTML = MOVEL
      ? '<p><b>iPhone:</b> toque em Adicionar no iPhone e confirme a assinatura do calendário.</p><p><b>Android:</b> toque em Adicionar no Google Agenda e confirme com a sua conta. Se não aparecer, abra o Google Agenda no computador e use Outras agendas › De um URL.</p><p>O outro aplicativo pode levar algumas horas para atualizar. O link é secreto: quem tiver vê a sua agenda.</p>'
      : '<p><b>Google Agenda:</b> clique em Adicionar no Google Agenda e confirme. O calendário aparece em Outras agendas.</p><p><b>Apple:</b> clique em Adicionar no Calendário da Apple e confirme a assinatura.</p><p><b>Outlook:</b> copie o link e use Adicionar calendário › Assinar da Web.</p><p>O outro aplicativo pode levar algumas horas para atualizar. O link é secreto: quem tiver vê a sua agenda.</p>';
    cxFeed.appendChild(C.dobra('Como adicionar', passos));
  }
  function copiar(texto) {
    function manual() { prompt('Copie o link:', texto); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texto).then(function () { toast('Link copiado.'); }, manual); else manual();
  }
  C.quando('agendas', function () {
    api(URL_FEED, '', 'GET').then(function (r) { pintarFeed(r.j && r.j.ok ? r.j : { existe: false }); })
      .catch(function () { cxFeed.replaceChildren(C.recado('erro', 'Sem conexão. Não consegui carregar as agendas.')); });
  });

  window.NowFindCelular = { movel: MOVEL, abrir: abrir, tocar: tocar, estado: function () { return estado; }, atualizarEstado: NowFindEstado, suporte: suporte };

  /* Mantém a inscrição dos avisos viva sozinha: ao abrir o app (inclusive pelo ícone da
     tela de início), se a permissão já foi dada, recria a inscrição que o aparelho perdeu
     e reenvia ao servidor. Sem isso, reinstalar o app na tela de início deixava os avisos mudos. */
  var ultimaSinc=0, emCurso=null, ultimoToken='';
  async function registrarAparelho(renovar) {
    if(emCurso){
      if(!renovar) return emCurso;
      try{ await emCurso; }catch(e){}
    }
    var token=tokenAtual();
    emCurso=(async function(){
      var reg=await registro();
      var s=await reg.pushManager.getSubscription();
      var k=await api(URL_PUSH,'/chave','GET');
      if(!k.j.ok) throw new Error('Confira sua conexão e tente de novo.');
      var chave=chaveParaBytes(k.j.chave);
      var antiga=s && s.options && s.options.applicationServerKey;
      var diferente=antiga && (antiga.byteLength!==chave.length || new Uint8Array(antiga).some(function(v,i){return v!==chave[i];}));
      if(token!==tokenAtual() || localStorage.getItem('nf_push_desligado')) return false;
      if(s && (renovar || diferente || (s.expirationTime && s.expirationTime<=Date.now()))){
        var anterior=s.endpoint;
        await s.unsubscribe();
        await api(URL_PUSH,'/cancelar','POST',{endpoint:anterior}).catch(function(){});
        s=null;
      }
      if(!s) s=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:chave});
      if(token!==tokenAtual() || localStorage.getItem('nf_push_desligado')) return false;
      var js=s.toJSON();
      var r=await api(URL_PUSH,'/inscrever','POST',{endpoint:js.endpoint,keys:js.keys,agente:navigator.userAgent.slice(0,150),tz:Intl.DateTimeFormat().resolvedOptions().timeZone||'America/Sao_Paulo'});
      if(!r.j.ok) throw new Error(r.j.erro||'Registro não confirmado pelo servidor.');
      ultimaSinc=Date.now(); ultimoToken=token;
      await NowFindEstado();
      if(window.NFHomeAtualizar) window.NFHomeAtualizar();
      return true;
    })();
    try{return await emCurso;}finally{emCurso=null;}
  }
  async function sincronizarAvisos(forcar){
    try{
      if(!tokenAtual() || !suporte().ok || Notification.permission!=='granted' || localStorage.getItem('nf_push_desligado'))return false;
      if(!forcar && ultimoToken===tokenAtual() && Date.now()-ultimaSinc<60000)return true;
      return await registrarAparelho(false);
    }catch(e){ultimaSinc=0;return false;}
  }
  window.NowFindCelular.conferirEvento=async function(){
    try{
      if(!tokenAtual() || localStorage.getItem('nf_push_desligado')) return;
      if(suporte().ok && Notification.permission==='granted' && await sincronizarAvisos(true) && estado.ativo && estado.eventos)return;
      if(!MOVEL || C.aberta())return;
      if(sessionStorage.getItem('nf_convite_evento')) return;
      sessionStorage.setItem('nf_convite_evento','1');
      nfAviso('Ligue os avisos para receber este lembrete com o app fechado.',[['Ligar',abrir],['Agora não',function(){}]],15000);
    }catch(e){}
  };
  window.addEventListener('online',function(){sincronizarAvisos(true);});
  window.NowFindCelular.sincronizar = sincronizarAvisos;
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', function (e) {
    if (e.data && e.data.tipo === 'nf-inscricao-mudou') sincronizarAvisos(true);
  });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') sincronizarAvisos(false); });
  setTimeout(function () { sincronizarAvisos(true); }, 2500);

  /* App aberto pela tela de início e avisos nunca ativados ali: convida a ativar.
     (No iPhone a permissão só pode ser pedida com um toque, por isso o botão.) */
  setTimeout(function () {
    try {
      if (!tokenAtual() || !instalado() || !suporte().ok || Notification.permission !== 'default') return;
      if (localStorage.getItem('nowfind_convite_avisos') === 'fechado') return;
      nfAviso('Ligue os avisos para receber os lembretes com o app fechado.', [['Ligar', async function () {
        try { if (await Notification.requestPermission() === 'granted') { localStorage.removeItem('nf_push_desligado'); await sincronizarAvisos(true); } } catch (e) {}
        abrir();
      }], ['Agora não', function () { try { localStorage.setItem('nowfind_convite_avisos', 'fechado'); } catch (e) {} }]], 0);
    } catch (e) {}
  }, 4000);

})();
/* ===== AVISOS - FIM ===== */

