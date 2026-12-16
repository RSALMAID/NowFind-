/* ===== AJUSTES 53 - CELULAR: LEMBRETES COM A TELA FECHADA E AGENDA NO CELULAR ===== */
(function () {
  if (window.NowFindCelular || typeof URL_CONTA === 'undefined' || !window.NFV) return;
  var U = NFV.u, h = U.h;
  var estilo = document.createElement('style');
  estilo.id = 'nfEstiloCelular';
  estilo.textContent = [
    '.nf-cel-folha{width:min(720px,96vw);max-width:96vw;max-height:92vh;overflow:auto}',
    '.nf-cel-sec{margin:0 0 16px;padding:16px;border:1px solid var(--borda,#E2E5F0);border-radius:18px;background:var(--card,#fff)}',
    '.nf-cel-sec h4{margin:0 0 4px;font-size:15px}',
    '.nf-cel-sec p{margin:0 0 10px;font-size:13px;opacity:.8;line-height:1.5}',
    '.nf-cel-folha small{color:inherit}',
    '.nf-cel-linha{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:8px 0}',
    '.nf-cel-linha>label{flex:1;min-width:180px;font-size:13px;font-weight:700;margin:0;width:auto}',
    '.nf-cel-linha select,.nf-cel-linha input[type=text]{padding:8px 10px;border-radius:10px;border:1px solid var(--borda,#DDDDE8);background:transparent;color:inherit;font:inherit;font-size:13px;min-width:150px}',
    '.nf-cel-linha select option{color:#14172B;background:#fff}',
    '.nf-cel-url{flex:1;min-width:220px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:11.5px}',
    '.nf-cel-botao{display:inline-flex;align-items:center;gap:6px;padding:9px 15px;border-radius:12px;border:1px solid var(--borda,#DDDDE8);background:transparent;color:inherit;font:inherit;font-weight:700;font-size:13px;cursor:pointer;text-decoration:none}',
    '.nf-cel-botao.nf-prim{border:none;background:var(--grad-acento,var(--azul,#2F5BFF));color:var(--on-acento,#fff)}',
    '.nf-cel-botao.nf-perigo{color:#E5202E;border-color:rgba(229,32,46,.5)}',
    '.nf-cel-botao:disabled{opacity:.5;cursor:default}',
    '.nf-cel-chip{display:inline-flex;align-items:center;gap:6px;padding:4px 11px;border-radius:999px;font-size:12px;font-weight:800;background:rgba(127,127,127,.18)}',
    '.nf-cel-chip.nf-on{background:#1B8F5A;color:#fff}.nf-cel-chip.nf-off{background:#E0A800;color:#1B1F3A}',
    '.nf-cel-aviso{margin:8px 0;padding:10px 12px;border-radius:12px;border-left:4px solid #FFB300;background:rgba(255,179,0,.14);font-size:13px;line-height:1.5}',
    '.nf-cel-erro{margin:8px 0;padding:10px 12px;border-radius:12px;border-left:4px solid #E5202E;background:rgba(229,32,46,.12);font-size:13px}',
    '.nf-cel-info{margin:8px 0;padding:10px 12px;border-radius:12px;border-left:4px solid var(--azul,#2F5BFF);background:rgba(47,91,255,.1);font-size:13px;line-height:1.5}',
    '.nf-cel-folha ol,.nf-cel-folha ul{margin:6px 0 0;padding-left:20px;font-size:13px;line-height:1.55}'
  ].join('\n');
  document.head.appendChild(estilo);

  var URL_PUSH = URL_CONTA + '/push', URL_FEED = URL_CONTA + '/agenda/feed';
  async function api(base, caminho, metodo, corpo) {
    var r = await fetch(base + caminho, { method: metodo || 'GET', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tokenAtual() }, body: corpo ? JSON.stringify(corpo) : undefined });
    var j = {};
    try { j = await r.json(); } catch (e) {}
    return { status: r.status, j: j };
  }
  /* no computador os textos falam de "computador" e "outros aplicativos"; só no celular aparece "celular" */
  var MOVEL = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) || !!(window.matchMedia && window.matchMedia('(max-width:760px)').matches);
  var T = MOVEL
    ? { secao: 'Celular', item: 'Lembretes e agenda no celular', itemSub: 'Avisos com a tela fechada e a agenda no aplicativo de calendário', titulo: 'Lembretes e agenda no celular',
        avisosTit: 'Lembretes com a tela fechada', avisosDesc: 'O NowFind avisa no celular na hora dos seus eventos, mesmo com o aplicativo fechado e a tela apagada.',
        onde: 'neste aparelho', statusAtivo: 'Avisos com a tela fechada: ativos neste aparelho', statusOff: 'Avisos com a tela fechada: desligados neste aparelho',
        agendaTit: 'Agenda no celular', agendaDesc: 'Mostra os seus eventos, os dos espaços de que você participa e os prazos das tarefas direto no aplicativo de calendário do celular, com os alarmes. O celular passa a avisar sozinho, mesmo sem o NowFind.',
        semNav: 'Este navegador não permite avisos com a tela fechada. Use o Chrome (Android) ou o Safari com o app instalado na tela de início (iPhone).', dicaTeste: 'Dica: bloqueie a tela e espere.', tipoLeitura: 'o celular' }
    : { secao: 'Lembretes e agenda', item: 'Lembretes e agenda externa', itemSub: 'Avisos do NowFind neste computador e a agenda no Google Agenda, Apple ou Outlook', titulo: 'Lembretes e agenda externa',
        avisosTit: 'Lembretes neste computador', avisosDesc: 'O NowFind avisa neste computador na hora dos seus eventos, mesmo com a aba fechada (o navegador precisa estar aberto).',
        onde: 'neste computador', statusAtivo: 'Avisos neste computador: ativos', statusOff: 'Avisos neste computador: desligados',
        agendaTit: 'Agenda em outros aplicativos', agendaDesc: 'Mostra os seus eventos, os dos espaços de que você participa e os prazos das tarefas no Google Agenda, no Calendário da Apple ou no Outlook, com os alarmes.',
        semNav: 'Este navegador não permite avisos fora do aplicativo. Use o Chrome, o Edge ou o Firefox atualizados.', dicaTeste: 'Dica: troque de aba e espere.', tipoLeitura: 'o aplicativo de calendário' };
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
  async function NowFindEstado() {
    estado.ativo = false;
    estado.eventos = false;
    estado.verificado = false;
    try {
      if (!suporte().ok || !tokenAtual()) return estado;
      var reg = await navigator.serviceWorker.getRegistration();
      var sub = reg ? await reg.pushManager.getSubscription() : null;
      estado.permissao = Notification.permission;
      if (sub && estado.permissao === 'granted') {
        var r = await api(URL_PUSH, '/estado?endpoint=' + encodeURIComponent(sub.endpoint), 'GET');
        if (!r.j.ok) return estado;
        estado.ativo = !!r.j.este_aparelho;
        estado.eventos = !!(r.j.prefs && Number(r.j.prefs.eventos));
        estado.cron = Date.parse(r.j.cron_ultima);
      }
      estado.verificado = true;
    } catch (e) {}
    return estado;
  }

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
  function abrir() {
    if (typeof tokenAtual !== 'function' || !tokenAtual()) return;
    var fundo = h('div', 'nf-v-modal'), folha = h('div', 'nf-v-folha nf-cel-folha');
    folha.setAttribute('role', 'dialog'); folha.setAttribute('aria-label', T.titulo);
    fundo.appendChild(folha); document.body.appendChild(fundo);
    fundo.style.zIndex = '100070';
    function fechar() { fundo.remove(); if (aviso && modal) atualizarAgenda(); document.removeEventListener('keydown', tecla, true); }
    function tecla(e) { if (e.key === 'Escape') { e.stopPropagation(); fechar(); } }
    document.addEventListener('keydown', tecla, true);
    fundo.addEventListener('click', function (e) { if (e.target === fundo) fechar(); });
    folha.appendChild(h('h3', null, T.titulo));

    /* ---------- 1. lembretes com a tela fechada ---------- */
    var s1 = h('div', 'nf-cel-sec'); s1.setAttribute('data-sec', 'avisos');
    s1.appendChild(h('h4', null, T.avisosTit));
    s1.appendChild(h('p', null, T.avisosDesc));
    if (MOVEL) s1.appendChild(h('p', 'nf-cel-info', ehIOS()
      ? 'Em Ajustes › Notificações › NowFind, habilite Sons, Banners e Tela Bloqueada. Use entrega imediata.'
      : 'Nas notificações do NowFind ou do Chrome, escolha Alertar e habilite som, pop-up e tela de bloqueio.'));
    var status = h('div', 'nf-cel-linha'); s1.appendChild(status);
    var msg = h('div'); s1.appendChild(msg);
    var diagBox = h('div'); diagBox.setAttribute('data-sec', 'diagnostico'); s1.appendChild(diagBox);
    var prefsBox = h('div'); s1.appendChild(prefsBox);
    folha.appendChild(s1);
    function mostrar(tipo, texto) { msg.textContent = ''; if (texto) { var d = h('div', tipo === 'erro' ? 'nf-cel-erro' : (tipo === 'ok' ? 'nf-cel-info' : 'nf-cel-aviso'), texto); msg.appendChild(d); } }
    function botao(txt, cls, fn) { var b = h('button', 'nf-cel-botao ' + (cls || ''), txt); b.type = 'button'; b.addEventListener('click', fn); return b; }
    var sup = suporte();
    var sub = null, prefs = null;
    async function atualizarEstado() {
      status.textContent = '';
      if (!sup.ok) {
        var av = sup.motivo === 'ios'
          ? 'No iPhone e no iPad os avisos só funcionam com o NowFind instalado na tela de início. Abra o NowFind no Safari, toque em Compartilhar e depois em "Adicionar à Tela de Início". Abra o NowFind por esse ícone e volte aqui.'
          : T.semNav;
        status.appendChild(h('span', 'nf-cel-chip nf-off', 'Indisponível neste aparelho'));
        mostrar('aviso', av); prefsBox.textContent = ''; return;
      }
      var reg = null;
      try { reg = await registro(); sub = await reg.pushManager.getSubscription(); }
      catch (er) {
        status.appendChild(h('span', 'nf-cel-chip nf-off', 'Não foi possível preparar os avisos'));
        mostrar('erro', 'Não consegui preparar o serviço de avisos neste aparelho. Atualize a página e tente de novo. Se continuar, confira se o arquivo sw.js do NowFind está no ar.');
        prefsBox.textContent = ''; return;
      }
      var e = await api(URL_PUSH, '/estado' + (sub ? '?endpoint=' + encodeURIComponent(sub.endpoint) : ''), 'GET');
      prefs = e.j && e.j.prefs;
      var ativo = !!(sub && e.j && e.j.este_aparelho && Notification.permission === 'granted');
      estado.eventos = !!(prefs && Number(prefs.eventos));
      if (ativo && !estado.eventos) {
        status.appendChild(h('span','nf-cel-aviso','Os avisos dos eventos pessoais e profissionais estão desligados.'));
        status.appendChild(botao('Ativar avisos de eventos','nf-prim',async function(){
          await salvarPref({eventos:true});
          await atualizarEstado();
        }));
      }
      if (ativo && !(Date.now() - Date.parse(e.j.cron_ultima) < 180000))
        status.appendChild(h('span','nf-cel-aviso','O servidor não confirmou a verificação nos últimos 3 minutos. Os avisos podem atrasar.'));
      estado.ativo = ativo; if (window.NFHomeAtualizar) window.NFHomeAtualizar();
      var chip = h('span', 'nf-cel-chip ' + (ativo ? 'nf-on' : 'nf-off'), ativo ? 'Ativo ' + T.onde : 'Desligado ' + T.onde); chip.setAttribute('data-estado', ativo ? 'ativo' : 'desligado'); status.appendChild(chip);
      if (e.j && e.j.aparelhos > 0) status.appendChild(h('span', null, e.j.aparelhos + (e.j.aparelhos === 1 ? ' aparelho com avisos' : ' aparelhos com avisos')));
      if (Notification.permission === 'denied') mostrar('erro', 'As notificações estão bloqueadas para este site. Libere nas configurações do navegador e tente de novo.');
      var acoes = h('div', 'nf-cel-linha');
      if (!ativo) { var b1 = botao('Ativar ' + T.onde, 'nf-prim', ativar); b1.setAttribute('data-acao', 'ativar-avisos'); acoes.appendChild(b1); }
      else {
        var b2 = botao('Enviar um teste agora', '', testar); b2.setAttribute('data-acao', 'testar-avisos'); acoes.appendChild(b2);
        var b4 = botao(MOVEL ? 'Testar com a tela bloqueada (em 1 minuto)' : 'Enviar teste em 1 minuto', 'nf-prim', testarDepois); b4.setAttribute('data-acao', 'testar-bloqueado'); acoes.appendChild(b4);
        var reparar = botao('Renovar avisos neste aparelho', '', function(){ ativar(true); });
        reparar.setAttribute('data-acao','renovar-avisos'); acoes.appendChild(reparar);
        var b3 = botao('Desativar ' + T.onde, 'nf-perigo', desativar); b3.setAttribute('data-acao', 'desativar-avisos'); acoes.appendChild(b3);
      }
      var bvf = botao('Verificar avisos', '', diagnosticar); bvf.setAttribute('data-acao', 'verificar-avisos'); acoes.appendChild(bvf);
      status.appendChild(acoes);
      if (ativo) {
        var det = document.createElement('details'); det.setAttribute('data-sec', 'ajuda-bloqueio'); det.style.margin = '6px 0 0';
        var sm = h('summary', null, MOVEL ? 'Não apareceu com a tela bloqueada?' : 'Não apareceu o aviso?'); sm.style.cssText = 'cursor:pointer;font-weight:700;font-size:13px'; det.appendChild(sm);
        var ajuda = h('div');
        ajuda.innerHTML = MOVEL
          ? '<ul><li><b>iPhone:</b> em Ajustes &gt; Notificações &gt; NowFind (o ícone da tela de início), ative "Tela Bloqueada" e "Alertas". Desligue o modo Foco ou Não Perturbe. O NowFind precisa estar instalado na tela de início e o iPhone com iOS 16.4 ou mais novo.</li><li><b>Android:</b> em Configurações &gt; Apps &gt; Chrome (ou NowFind) &gt; Notificações, permita e ative "Mostrar na tela de bloqueio". Em Bateria, deixe o app "Sem restrições" e desligue a economia de bateria agressiva.</li><li>Com o celular no silencioso, o aviso aparece, mas sem som.</li></ul>'
          : '<ul><li>O navegador precisa estar aberto (pode estar em segundo plano).</li><li>Confira se este site tem permissão de notificações no navegador e se o modo Não Perturbe do sistema está desligado.</li></ul>';
        det.appendChild(ajuda); status.appendChild(det);
      }
      desenharPrefs();
    }
    async function ativar(renovar) {
      mostrar('', '');
      try {
        var perm = Notification.permission==='granted'?'granted':await Notification.requestPermission();
        if (perm !== 'granted') { mostrar('erro','Permita notificações para receber os avisos.'); return atualizarEstado(); }
        localStorage.removeItem('nf_push_desligado');
        if (renovar===true) mostrar('aviso','Renovando o registro deste aparelho…');
        await registrarAparelho(renovar===true);
        mostrar('ok','Aparelho registrado. Use o teste com a tela bloqueada para conferir.');
      } catch(e) { mostrar('erro','Não foi possível ativar os avisos. '+e.message); }
      await atualizarEstado();
    }
    async function desativar() {
      localStorage.setItem('nf_push_desligado','1');
      try {
        if(emCurso) await emCurso.catch(function(){});
        var reg=await registro(), s=await reg.pushManager.getSubscription();
        if(s){
          await s.unsubscribe();
          await api(URL_PUSH,'/cancelar','POST',{endpoint:s.endpoint});
        }
        mostrar('ok','Avisos desativados '+T.onde+'.');
      } catch(e){mostrar('erro','Não foi possível confirmar a desativação. Confira as permissões do aparelho.');}
      await atualizarEstado();
    }
    async function testar() {
      var r = await api(URL_PUSH, '/testar', 'POST', {endpoint:sub.endpoint});
      if (!r.j.ok) { mostrar('erro', r.j.erro || 'Não foi possível enviar o teste.'); return; }
      var det = r.j.detalhes || [];
      if (!det.length) { mostrar('ok', r.j.enviados ? 'Teste enviado. Em alguns segundos deve aparecer uma notificação. ' + T.dicaTeste : 'O serviço de avisos do aparelho não aceitou o envio agora. Tente ativar de novo.'); return; }
      msg.textContent = '';
      det.forEach(function (d) { var e = explicar(d); msg.appendChild(h('div', e.ok ? 'nf-cel-info' : 'nf-cel-erro', e.texto + (e.ok ? ' ' + T.dicaTeste : ''))); });
      diagnosticar();
    }
    function hora(iso) { var d = new Date(iso); return isNaN(d.getTime()) ? '' : ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
    function nomeServico(host) { host = String(host || ''); if (/apple/.test(host)) return 'A Apple'; if (/google|fcm/.test(host)) return 'O Google'; if (/mozilla/.test(host)) return 'O Firefox'; if (/windows|microsoft|notify/.test(host)) return 'A Microsoft'; return host ? 'O serviço ' + host : 'O serviço de avisos'; }
    /* traduz a resposta do serviço de avisos (Apple, Google...) para uma frase clara */
    function explicar(d) {
      var nome = nomeServico(d.host), st = Number(d.status), mot = d.motivo ? ' (' + String(d.motivo).replace(/[{}"]/g, '').slice(0, 120) + ')' : '';
      if (st >= 200 && st < 300) return { ok: true, texto: nome + ' aceitou o aviso (código ' + st + '). Se não apareceu, confira as permissões e toque em Renovar avisos neste aparelho.' };
      if (st === 404 || st === 410) return { ok: false, texto: nome + ' diz que esta inscrição não existe mais (código ' + st + '). Desative e ative os avisos de novo neste aparelho.' };
      if (st === 401 || st === 403) return { ok: false, texto: nome + ' recusou a assinatura de segurança do NowFind (código ' + st + mot + '). Desative e ative os avisos de novo; se continuar, me mande este texto.' };
      if (st === 413) return { ok: false, texto: 'O aviso ficou grande demais para o serviço (código 413).' };
      if (st === 429) return { ok: false, texto: nome + ' limitou os envios por enquanto (código 429). Espere alguns minutos.' };
      if (st === 0) return { ok: false, texto: 'O servidor do NowFind não conseguiu falar com ' + nome.toLowerCase() + mot + '.' };
      return { ok: false, texto: nome + ' respondeu com o código ' + st + mot + '.' };
    }
    /* passo a passo: onde a cadeia dos avisos quebra */
    async function diagnosticar() {
      diagBox.textContent = '';
      var lista = h('div', 'nf-cel-sec'); lista.style.margin = '10px 0'; lista.appendChild(h('h4', null, 'Verificação dos avisos'));
      function item(ok, titulo, detalhe) {
        var d = h('div', 'nf-cel-linha'); d.style.alignItems = 'flex-start'; d.setAttribute('data-diag', ok === true ? 'ok' : (ok === false ? 'atencao' : 'info'));
        var m = h('span', 'nf-cel-chip ' + (ok === true ? 'nf-on' : (ok === false ? 'nf-off' : '')), ok === true ? 'OK' : (ok === false ? 'Atenção' : 'Info')); m.style.flex = 'none'; d.appendChild(m);
        var t = h('div'); t.style.flex = '1'; t.appendChild(h('b', null, titulo));
        if (detalhe) { var x = h('div', null, detalhe); x.style.cssText = 'font-size:12.5px;opacity:.85;line-height:1.45'; t.appendChild(x); }
        d.appendChild(t); lista.appendChild(d);
      }
      diagBox.appendChild(lista);
      var inst = instalado();
      if (ehIOS()) item(inst, 'NowFind aberto pelo ícone da tela de início', inst ? 'Sim.' : 'Não. No iPhone os avisos só funcionam com o NowFind aberto pelo ícone da tela de início (Safari > Compartilhar > Adicionar à Tela de Início).');
      var perm = Notification.permission;
      item(perm === 'granted', 'Permissão de notificações', perm === 'granted' ? 'Concedida.' : (perm === 'denied' ? 'Negada. No iPhone: Ajustes > Notificações > NowFind. No computador: configurações do site no navegador.' : 'Ainda não concedida. Toque em "Ativar".'));
      var reg = null; try { reg = await navigator.serviceWorker.getRegistration(); } catch (e) {}
      if (!reg) item(false, 'Serviço de avisos (sw.js)', 'Não está registrado neste aparelho. Recarregue o NowFind.');
      else {
        item(!!reg.active, 'Serviço de avisos (sw.js) ativo', reg.active ? 'Ativo.' : 'Ainda instalando. Espere um pouco e verifique de novo.');
        if (reg.waiting) item(false, 'Existe uma atualização do sw.js esperando', 'Feche o NowFind por completo (no iPhone, deslize para cima e solte) e abra de novo pelo ícone. Depois verifique outra vez.');
      }
      try {
        var rr = await fetch('/sw.js?v=' + Date.now(), { cache: 'no-store' });
        var tx = rr.ok ? await rr.text() : '';
        var tem = /showNotification/.test(tx) && /addEventListener\(\s*['"]push['"]/.test(tx);
        item(rr.ok ? tem : false, 'O arquivo sw.js publicado tem o bloco de avisos', !rr.ok ? 'Não consegui ler o arquivo /sw.js.' : (tem ? 'Sim.' : 'Não. Cole o bloco de avisos no final do sw.js (passo 3 do pacote) e salve (commit).'));
      } catch (e) { item(null, 'O arquivo sw.js publicado tem o bloco de avisos', 'Não consegui conferir agora.'); }
      var sub = null; try { sub = reg ? await reg.pushManager.getSubscription() : null; } catch (e) {}
      var hostSub = ''; try { hostSub = sub ? new URL(sub.endpoint).host : ''; } catch (e) {}
      item(!!sub, 'Inscrição de avisos neste aparelho', sub ? 'Sim, pelo serviço ' + nomeServico(hostSub).toLowerCase().replace(/^(a|o) /, '') + '.' : 'Não. Toque em "Ativar".');
      var e = await api(URL_PUSH, '/estado' + (sub ? '?endpoint=' + encodeURIComponent(sub.endpoint) : ''), 'GET'); var ej = e.j || {};
      item(!!ej.este_aparelho, 'Este aparelho está registrado no servidor', ej.este_aparelho ? 'Sim.' : 'Não. Desative e ative os avisos de novo.');
      var idade = ej.cron_ultima ? (Date.now() - new Date(ej.cron_ultima).getTime()) / 60000 : null;
      item(idade !== null && idade < 3, 'Verificador de cada minuto (gatilho da Cloudflare)', idade === null ? 'Nunca rodou. Falta criar o gatilho: Cloudflare > nowfind-ia > Settings > Triggers > Cron Triggers > Add > * * * * *' : (idade < 3 ? 'Rodando (última vez há ' + Math.max(0, Math.round(idade)) + ' min).' : 'Parou há ' + Math.round(idade) + ' min. Confira o gatilho * * * * * na Cloudflare.'));
      var ult = ej.ultimos || [];
      if (!ult.length) item(null, 'Últimos envios do servidor', 'Ainda nenhum. Toque em "Enviar um teste agora".');
      else ult.slice(0, 3).forEach(function (x) { var ex = explicar({ host: x.host, status: x.status, motivo: x.motivo }); item(ex.ok, 'Envio (' + (x.origem || 'aviso') + ') às ' + hora(x.quando), ex.texto); });
    }
    async function testarDepois() {
      var r = await api(URL_PUSH, '/testar', 'POST', { em_minutos: 1 });
      if (!r.j.ok) mostrar('erro', r.j.erro || 'Não foi possível agendar o teste.');
      else mostrar('ok', MOVEL ? 'Agendado! Agora bloqueie o celular e espere até 2 minutos. O aviso deve aparecer na tela de bloqueio.' : 'Agendado! Troque de aba ou minimize o navegador e espere até 2 minutos.');
    }
    function linhaPref(rotulo, controle, dica) { var l = h('div', 'nf-cel-linha'); var lb = h('label', null, rotulo); if (dica) { var s = h('small', null, dica); s.style.cssText = 'display:block;font-weight:500;opacity:.7'; lb.appendChild(s); } l.appendChild(lb); l.appendChild(controle); return l; }
    function sel(opcoes, valor, aoMudar, rotulo) { var s = document.createElement('select'); s.setAttribute('aria-label', rotulo); opcoes.forEach(function (o) { var x = h('option', null, o[1]); x.value = o[0]; s.appendChild(x); }); s.value = valor == null ? '' : String(valor); s.addEventListener('change', function () { aoMudar(s.value); }); return s; }
    function salvarPref(corpo) { return api(URL_PUSH, '/prefs', 'POST', corpo).then(function (r) { if (!r.j.ok) mostrar('erro', r.j.erro || 'Não foi possível salvar.'); else { prefs = r.j.prefs; mostrar('', ''); } }); }
    function desenharPrefs() {
      prefsBox.textContent = ''; if (!prefs) return;
      var tit = h('h4', null, 'Quando avisar'); tit.style.marginTop = '14px'; prefsBox.appendChild(tit);
      var ant = [['', 'Não avisar'], ['0', 'Na hora'], ['5', '5 minutos antes'], ['10', '10 minutos antes'], ['15', '15 minutos antes'], ['30', '30 minutos antes'], ['60', '1 hora antes']];
      var ck = document.createElement('input'); ck.type = 'checkbox'; ck.checked = !!prefs.eventos; ck.setAttribute('aria-label', 'Avisar dos meus eventos'); ck.addEventListener('change', function () { salvarPref({ eventos: ck.checked }); });
      prefsBox.appendChild(linhaPref('Meus eventos (usa o lembrete de cada evento)', ck));
      prefsBox.appendChild(linhaPref('Evento sem lembrete próprio', sel(ant, prefs.padrao_min, function (v) { salvarPref({ padrao_min: v }); }, 'Evento sem lembrete'), 'Avisar mesmo assim, com esta antecedência'));
      prefsBox.appendChild(linhaPref('Eventos dos Espaços', sel(ant.map(function (a) { return a[0] === '' ? ['0', 'Não avisar'] : a; }).filter(function (a, i) { return !(a[0] === '0' && a[1] === 'Na hora'); }), prefs.espaco_min, function (v) { salvarPref({ espaco_min: v }); }, 'Eventos dos espaços'), 'Só os que você participa'));
      var horas = [['', 'Desligado']]; for (var i = 6; i <= 11; i++) horas.push([('0' + i).slice(-2) + ':00', ('0' + i).slice(-2) + ':00']);
      prefsBox.appendChild(linhaPref('Resumo do dia', sel(horas, prefs.resumo_hora, function (v) { salvarPref({ resumo_hora: v || null, tz: (Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo') }); }, 'Resumo do dia'), 'Compromissos, prazos de hoje e atrasadas'));
    }
    if (Audio) {
      var tom = document.createElement('input');
      tom.type = 'checkbox';
      tom.checked = habilitado;
      tom.setAttribute('aria-label','Som com o app aberto');
      tom.addEventListener('change', function(){
        habilitado = tom.checked;
        try { localStorage.setItem('nf_som_agenda', habilitado ? '1' : '0'); } catch(e){}
        prepararSom();
        tocar();
      });
      s1.insertBefore(linhaPref('Som com o app aberto', tom, 'Ative para ouvir o toque de lembrete neste aparelho.'), status);
    }
    atualizarEstado().catch(function(){ mostrar('erro','Não foi possível consultar os avisos. Verifique a conexão.'); });

    /* ---------- 2. agenda no celular ---------- */
    var s2 = h('div', 'nf-cel-sec'); s2.setAttribute('data-sec', 'agenda');
    s2.appendChild(h('h4', null, T.agendaTit));
    s2.appendChild(h('p', null, T.agendaDesc));
    var feedBox = h('div'); s2.appendChild(feedBox); folha.appendChild(s2);
    async function pintarFeed(dados) {
      feedBox.textContent = '';
      if (!dados.existe) {
        var g = botao('Criar o link da minha agenda', 'nf-prim', async function () { var r = await api(URL_FEED, '', 'POST', { acao: 'gerar' }); if (r.j.ok) pintarFeed(r.j); }); g.setAttribute('data-acao', 'gerar-link'); feedBox.appendChild(g); return;
      }
      var u = dados.url, web = u.replace(/^https:/, 'webcal:');
      var l = h('div', 'nf-cel-linha'); var inp = document.createElement('input'); inp.type = 'text'; inp.readOnly = true; inp.value = u; inp.className = 'nf-cel-url'; inp.setAttribute('aria-label', 'Link da agenda'); inp.id = 'nfCelUrl'; l.appendChild(inp);
      var cp = botao('Copiar link', '', function () { try { navigator.clipboard.writeText(u); cp.textContent = 'Copiado!'; setTimeout(function () { cp.textContent = 'Copiar link'; }, 1800); } catch (e) { inp.select(); } }); cp.setAttribute('data-acao', 'copiar-link'); l.appendChild(cp); feedBox.appendChild(l);
      var l2 = h('div', 'nf-cel-linha');
      var a1 = h('a', 'nf-cel-botao nf-prim', MOVEL ? 'Adicionar no iPhone (Calendário)' : 'Adicionar no Calendário da Apple'); a1.href = web; a1.setAttribute('data-acao', 'webcal'); l2.appendChild(a1);
      var a2 = h('a', 'nf-cel-botao', 'Adicionar no Google Agenda'); a2.href = 'https://calendar.google.com/calendar/u/0/r?cid=' + encodeURIComponent(web); a2.target = '_blank'; a2.rel = 'noopener'; a2.setAttribute('data-acao', 'google'); l2.appendChild(a2); feedBox.appendChild(l2);
      var det = document.createElement('details'); det.style.margin = '8px 0';
      var sm = h('summary', null, 'Como adicionar passo a passo'); sm.style.cssText = 'cursor:pointer;font-weight:700;font-size:13px'; det.appendChild(sm);
      var ol = h('div');
      ol.innerHTML = MOVEL
        ? '<p><b>iPhone:</b> toque em "Adicionar no iPhone". O Calendário abre e pergunta se você quer assinar: confirme.</p><p><b>Android / Google Agenda:</b> toque em "Adicionar no Google Agenda" (abre no navegador, entre com a sua conta do Google e confirme). Depois o calendário "NowFind" aparece no aplicativo Google Agenda. Se não aparecer, abra o Google Agenda no computador, vá em Outras agendas, "De um URL", e cole o link.</p>'
        : '<p><b>Google Agenda:</b> clique em "Adicionar no Google Agenda" e confirme com a sua conta. O calendário "NowFind" aparece em Outras agendas.</p><p><b>Calendário da Apple (Mac):</b> clique em "Adicionar no Calendário da Apple" e confirme a assinatura.</p><p><b>Outlook e outros:</b> copie o link e use a opção "Assinar calendário da Internet" ou "Adicionar por URL".</p>';
      det.appendChild(ol); feedBox.appendChild(det);
      feedBox.appendChild(h('div', 'nf-cel-info', 'Atenção: o link é secreto, quem tiver o link vê a sua agenda. A agenda no outro aplicativo é só de leitura (eventos criados lá não voltam para o NowFind) e pode demorar de alguns minutos até algumas horas para atualizar, conforme o aplicativo de calendário.'));
      var l3 = h('div', 'nf-cel-linha');
      l3.appendChild(botao('Gerar um novo link', '', async function () { if (!confirm('O link atual para de funcionar. Quem assinou precisa adicionar o novo. Continuar?')) return; var r = await api(URL_FEED, '', 'POST', { acao: 'gerar' }); if (r.j.ok) pintarFeed(r.j); }));
      var bd = botao('Desativar o link', 'nf-perigo', async function () { if (!confirm('Desativar o link da agenda? A agenda deixa de receber os eventos.')) return; var r = await api(URL_FEED, '', 'POST', { acao: 'revogar' }); if (r.j.ok) pintarFeed(r.j); }); bd.setAttribute('data-acao', 'desativar-link'); l3.appendChild(bd);
      feedBox.appendChild(l3);
    }
    api(URL_FEED, '', 'GET').then(function (r) { pintarFeed(r.j && r.j.ok ? r.j : { existe: false }); }).catch(function(){ feedBox.textContent = 'Agenda externa indisponível.'; });

    var ac = h('div', 'nf-v-acoes'); var bf = h('button', 'nf-v-btn nf-v-prim', 'Fechar'); bf.type = 'button'; bf.addEventListener('click', fechar); ac.appendChild(bf); folha.appendChild(ac);
  }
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
      if(!MOVEL || document.querySelector('.nf-cel-folha'))return;
      if(document.getElementById('nfConviteAvisos') || document.getElementById('nfAtivarAgenda'))return;
      var nota=h('div'); nota.id='nfAtivarAgenda';
      nota.style.cssText='position:fixed;z-index:9501;bottom:calc(82px + env(safe-area-inset-bottom));left:12px;right:12px;margin:auto;max-width:460px;background:#14213c;color:white;padding:14px;border-radius:14px;display:flex;align-items:center;gap:10px;font-size:14px';
      nota.appendChild(h('span',null,'Confira os avisos para receber lembretes com o app fechado.'));
      var btn=h('button','nf-cel-botao nf-prim','Configurar'); btn.type='button';
      btn.onclick=function(){nota.remove();abrir();};nota.appendChild(btn);
      var x=h('button',null,'×');x.type='button';x.setAttribute('aria-label','Fechar');x.style.cssText='background:transparent;border:0;color:white;font-size:24px';
      x.onclick=function(){nota.remove();};nota.appendChild(x);document.body.appendChild(nota);
      setTimeout(function(){nota.remove();},15000);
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
      if (document.getElementById('nfConviteAvisos') || document.getElementById('nfAtivarAgenda')) return;
      var bar = h('div'); bar.id = 'nfConviteAvisos'; bar.setAttribute('role', 'status');
      bar.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(84px + env(safe-area-inset-bottom));z-index:9500;display:flex;align-items:center;gap:10px;padding:12px 14px;border-radius:16px;background:var(--n-card,#141D30);color:var(--n-tx,#fff);border:1px solid rgba(59,130,246,.5);box-shadow:0 12px 40px rgba(0,0,0,.45);font-size:13.5px;max-width:560px;margin:0 auto';
      var t = h('span', null, 'Ative os avisos para receber os lembretes com o app fechado.'); t.style.flex = '1';
      var ok = h('button', null, 'Ativar'); ok.type = 'button';
      ok.style.cssText = 'border:0;border-radius:10px;padding:8px 14px;background:#3B82F6;color:#fff;font:inherit;font-weight:800;cursor:pointer';
      var x = h('button', null, '×'); x.type = 'button'; x.setAttribute('aria-label', 'Fechar');
      x.style.cssText = 'border:0;background:transparent;color:inherit;font-size:20px;cursor:pointer;opacity:.7';
      ok.addEventListener('click', async function () {
        bar.remove();
        try {
          var perm = await Notification.requestPermission();
          if (perm === 'granted') { localStorage.removeItem('nf_push_desligado'); await sincronizarAvisos(true); abrir(); }
        } catch (e) { abrir(); }
      });
      x.addEventListener('click', function () { bar.remove(); try { localStorage.setItem('nowfind_convite_avisos', 'fechado'); } catch (e) {} });
      bar.appendChild(t); bar.appendChild(ok); bar.appendChild(x); document.body.appendChild(bar);
    } catch (e) {}
  }, 4000);

  /* seção "Celular" dentro das Configurações */
  (function () {
    var f = document.querySelector('#modalConfig .folha');
    if (!f || document.getElementById('cfgCelularSec')) return;
    var sec = document.createElement('div'); sec.id = 'cfgCelularSec';
    var rot = document.createElement('label'); rot.textContent = T.secao; sec.appendChild(rot);
    var b = document.createElement('button'); b.type = 'button'; b.id = 'btnCelularCfg';
    b.style.cssText = 'display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:12px 14px;border-radius:14px;border:1px solid var(--borda,#DDDDE8);background:transparent;color:inherit;font:inherit;cursor:pointer';
    var t = document.createElement('span'); t.style.cssText = 'flex:1;min-width:0';
    var t1 = document.createElement('b'); t1.style.display = 'block'; t1.textContent = T.item;
    var t2 = document.createElement('small'); t2.id = 'cfgCelularStatus'; t2.style.cssText = 'display:block;color:inherit;opacity:.75;margin-top:2px;font-size:12.5px'; t2.textContent = T.itemSub;
    t.appendChild(t1); t.appendChild(t2); b.appendChild(t);
    var seta = document.createElement('span'); seta.textContent = '›'; seta.style.cssText = 'font-size:22px;opacity:.5'; b.appendChild(seta);
    b.addEventListener('click', function () { var x = document.getElementById('modalConfig'); if (x) x.classList.add('oculto'); abrir(); });
    sec.appendChild(b);
    var ref = f.querySelector('p.dica');
    if (ref) f.insertBefore(sec, ref); else f.appendChild(sec);
    function status() {
      var el = document.getElementById('cfgCelularStatus'); if (!el) return;
      NowFindEstado().then(function (e) { el.textContent = suporte().ok ? (e.ativo ? T.statusAtivo : T.statusOff) : T.itemSub; });
    }
    ['btnConfigHome', 'btnConfigLateral', 'btnConfig'].forEach(function (id) { var x = document.getElementById(id); if (x) x.addEventListener('click', function () { setTimeout(status, 50); }); });
    status();
  })();
})();
/* ===== AJUSTES 53 - FIM ===== */

