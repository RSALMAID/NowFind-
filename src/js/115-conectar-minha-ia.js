/* ===== CONECTAR O MUSE =====
   Configurações › Muse, nos planos Time e Pro. A pessoa leva um pedido pronto para o Muse, ele abre a tela "Permitir"
   (nowfind.dev/conectar) e pronto: não há chave nem senha para copiar. Aqui ela vê o que o Muse fez e desliga. */
(function(){
  if (typeof URL_CONTA === 'undefined') return;
  var C = NFConfig, caixa = document.getElementById('cfgMuse'), estado = null;

  function api(caminho, corpo){
    return fetch(URL_CONTA + '/conexoes-ia' + caminho, {
      method: corpo ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tokenAtual() },
      body: corpo ? JSON.stringify(corpo) : undefined
    }).then(function(r){ return r.json(); }).catch(function(){ return { ok: false, erro: 'Sem conexão. Tente de novo.' }; });
  }
  function quando(iso){ return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(', ', ' às '); }
  function copiar(){
    var t = estado.pedido;
    function manual(){ prompt('Copie o pedido:', t); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function(){ toast('Copiado. Agora cole no chat do Muse.'); }, manual); else manual();
  }
  function passo(n, texto, sub, controle){ var l = C.linha(texto, sub, controle); l.insertBefore(el('i', 'cfg-passo', String(n)), l.firstChild); return l; }

  function desenhar(){
    caixa.replaceChildren();
    if (!estado) return caixa.appendChild(el('p', 'cfg-nota', 'Carregando…'));
    if (!estado.ok || !estado.pedido) return caixa.appendChild(C.recado('erro', estado.erro || 'Não consegui carregar. Tente de novo.'));
    var ja = estado.conexoes[0];
    caixa.appendChild(el('p', 'cfg-texto', 'O Muse, a IA da Meta, passa a ver e criar suas tarefas, seus projetos e as provas e anotações do seu Study. Ele não apaga nada e não vê sua senha.'));

    /* desconectar fica sempre à mão, mesmo depois que o plano acaba */
    if (ja) C.bloco(caixa).append(
      C.linha('Conectado', !ja.study && estado.liberado ? 'Ainda não vê o Study. Desconecte e conecte de novo para incluir' : ja.ultimo_uso ? 'Usou em ' + quando(ja.ultimo_uso) : 'Ainda não usou', el('i', 'cfg-ponto')),
      C.acao('Desconectar', null, function(){
        var b = this;
        if (!confirm('Desconectar o Muse? Ele deixa de ver e mexer no seu NowFind.')) return;
        b.disabled = true;
        api('/revogar', { id: ja.id }).then(function(j){ toast(j.ok ? 'Muse desconectado.' : j.erro || 'Não consegui desconectar.', !j.ok); carregar(); });
      }, 'cfg-perigo'));

    if (!estado.liberado) {
      C.bloco(caixa, null, 'A conexão faz parte dos planos Time e Pro.').appendChild(C.acao('Ver os planos', null, function(){ C.ir('plano'); }));
    } else if (!ja) {
      var abrir = el('a', 'cfg-bt', 'Abrir'); abrir.href = 'https://muse.ai'; abrir.target = '_blank'; abrir.rel = 'noopener'; abrir.setAttribute('aria-label', 'Abrir muse.ai');
      C.bloco(caixa, 'Como conectar').append(
        passo(1, 'Copie o pedido', null, C.botao('Copiar', copiar, 'prim')),
        passo(2, 'Cole no chat do Muse e envie', null, abrir),
        passo(3, 'Toque em Permitir', 'O NowFind abre sozinho nessa tela'));
    } else {
      C.bloco(caixa, 'Experimente pedir ao Muse').append(C.linha('“O que está atrasado no meu NowFind?”'), C.linha('“Cria o projeto Reforma com as tarefas medir, orçar e pintar”'), C.linha('“Marca a P2 de Física para 10/02 às 8h30”'));
    }

    if (estado.log.length){
      var b = C.bloco(caixa, 'O que o Muse fez');
      estado.log.slice(0, 10).forEach(function(a){ b.appendChild(C.linha(a.detalhe || a.acao, quando(a.criado_em))); });
    }
  }
  function carregar(){
    return api('').then(function(j){
      if (!j.conexoes) j.ok = false;
      if (j.ok || !estado || !estado.ok) estado = j;
      if (j.ok) C.valor('muse', j.conexoes.length ? 'Conectado' : '');
      if (C.aberta('muse')) desenhar();
    });
  }
  C.quando('muse', function(){ desenhar(); carregar(); });
  C.quando('', function(){ if (!estado) carregar(); });
  /* voltou do Muse com a página aberta: mostra a conexão nova */
  document.addEventListener('visibilitychange', function(){ if (document.visibilityState === 'visible' && C.aberta('muse')) carregar(); });
})();
