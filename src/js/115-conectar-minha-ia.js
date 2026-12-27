/* ===== CONECTAR O MUSE =====
   Em Configurações > Conta, só no Pro. A pessoa leva um pedido pronto para o Muse, ele abre a tela "Permitir"
   (nowfind.dev/conectar) e pronto: não há chave nem senha para copiar. Aqui ela vê o que o Muse fez e desliga. */
(function(){
  if (typeof URL_CONTA === 'undefined') return;
  var menu = document.getElementById('cfgMenu');
  if (!menu) return;
  var folha = menu.parentElement, caixa = null;

  function api(caminho, corpo){
    return fetch(URL_CONTA + '/conexoes-ia' + caminho, {
      method: corpo ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tokenAtual() },
      body: corpo ? JSON.stringify(corpo) : undefined
    }).then(function(r){ return r.json(); }).catch(function(){ return { ok: false, erro: 'Sem conexão com o servidor. Tente de novo.' }; });
  }
  function quando(iso){ return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(', ', ' às '); }
  function pedido(endereco){
    return 'Crie um conector personalizado (Custom Connector):\n' +
      'Nome: NowFind\n' +
      'Transporte: remote streamable HTTP (servidor MCP)\n' +
      'URL: ' + endereco + '\n' +
      'Auth: OAuth\n' +
      'Não precisa de chave: abra a tela do NowFind para eu permitir. Depois, liste meus projetos do NowFind para testar.';
  }
  function copiar(texto, botao){
    var antes = botao.textContent;
    function feito(){ botao.textContent = 'Copiado. Agora cole no Muse'; setTimeout(function(){ botao.textContent = antes; }, 4000); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texto).then(feito, function(){ prompt('Copie o pedido:', texto); });
    else prompt('Copie o pedido:', texto);
  }

  function convite(estado){
    var ja = estado.conexoes.length > 0, passos = el('ol', 'nf-ia-passos');
    var b = el('button', ja ? 'nf-ia-btn2 largo' : 'nf-ia-btn', ja ? 'Copiar pedido para conectar de novo' : 'Copiar pedido para o Muse'); b.type = 'button';
    b.addEventListener('click', function(){ copiar(pedido(estado.endereco), b); });
    caixa.appendChild(b);
    if (ja) return;
    var li = el('li', null, 'Cole no chat do Muse e envie. '), abrir = el('a', null, 'Abrir muse.ai');
    abrir.href = 'https://muse.ai'; abrir.target = '_blank'; abrir.rel = 'noopener'; li.appendChild(abrir);
    passos.append(li, el('li', null, 'Quando o NowFind abrir, toque em Permitir.'));
    caixa.appendChild(passos);
  }

  function desenhar(estado){
    caixa.innerHTML = '';
    caixa.appendChild(el('h3', null, 'Conectar o Muse'));
    caixa.appendChild(el('p', 'nf-ia-txt', 'O Muse, a IA da Meta, passa a ver e criar suas tarefas e projetos. Sem senha e sem chave: você só toca em Permitir.'));
    if (!estado.ok){ caixa.appendChild(el('p', 'nf-ia-msg erro', estado.erro || 'Não consegui carregar. Tente de novo.')); return; }
    /* desconectar fica sempre à mão, mesmo sem o Pro */
    estado.conexoes.forEach(function(c){
      var l = el('div', 'nf-ia-item'), t = el('div'), r = el('button', 'nf-ia-btn2 perigo', 'Desconectar'); r.type = 'button';
      t.append(el('b', null, c.nome + ' conectado'), el('span', null, c.ultimo_uso ? 'Usou em ' + quando(c.ultimo_uso) : 'Ainda não usou'));
      if (c.chave && estado.liberado) t.appendChild(el('span', null, 'Usa a chave antiga. Conecte de novo para trocar pela permissão.'));
      r.addEventListener('click', function(){
        if (!confirm('Desconectar o ' + c.nome + '? Ele deixa de ver e mexer no seu NowFind.')) return;
        r.disabled = true;
        api('/revogar', { id: c.id }).then(function(j){ if (!j.ok) alert(j.erro || 'Não consegui desconectar.'); carregar(); });
      });
      l.append(t, r); caixa.appendChild(l);
    });

    if (estado.liberado) convite(estado); else {
      var vp = el('button', 'nf-ia-btn', 'Ver o plano Pro'); vp.type = 'button';
      vp.addEventListener('click', function(){ menu.querySelector('[data-painel="plano"]').click(); });
      caixa.append(el('p', 'nf-ia-msg', 'Disponível no plano Pro.'), vp);
    }

    var log = estado.log;
    if (log.length){
      var det = el('details', 'nf-ia-log');
      det.appendChild(el('summary', null, 'O que o Muse fez'));
      log.slice(0, 10).forEach(function(a){ det.appendChild(el('p', null, quando(a.criado_em) + ' · ' + (a.detalhe || a.acao))); });
      caixa.appendChild(det);
    }
  }

  function carregar(){
    if (!tokenAtual()) return;
    if (!caixa){ caixa = el('section', 'nf-ia'); folha.appendChild(caixa); }
    api('').then(desenhar);
  }
  menu.addEventListener('click', function(e){
    var b = e.target.closest('button');
    if (b && b.dataset.painel === 'conta') carregar();
  });
  /* voltou do Muse com o cartão aberto: mostra a conexão nova */
  document.addEventListener('visibilitychange', function(){ if (document.visibilityState === 'visible' && caixa && caixa.offsetParent) carregar(); });
})();
