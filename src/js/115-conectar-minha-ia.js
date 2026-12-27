/* ===== CONECTAR MINHA IA (Muse e outros clientes MCP) =====
   Em Configurações > Conta. Só no Pro. Gera uma chave pessoal que o Muse usa para ver e criar
   tarefas e projetos nesta conta. A chave aparece uma vez só e pode ser revogada a qualquer momento. */
(function(){
  if (typeof URL_CONTA === 'undefined') return;
  var menu = document.getElementById('cfgMenu');
  if (!menu) return;
  var folha = menu.parentElement, caixa = null, ocupado = false;

  function api(caminho, corpo){
    return fetch(URL_CONTA + '/conexoes-ia' + caminho, {
      method: corpo ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tokenAtual() },
      body: corpo ? JSON.stringify(corpo) : undefined
    }).then(function(r){ return r.json().catch(function(){ return { ok: false, erro: 'Sem resposta do servidor.' }; }); });
  }
  function quando(iso){ return iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'nunca'; }
  function copiar(texto, botao){
    var feito = function(){ var t = botao.textContent; botao.textContent = 'Copiado ✓'; setTimeout(function(){ botao.textContent = t; }, 1800); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texto).then(feito, function(){ prompt('Copie:', texto); });
    else prompt('Copie:', texto);
  }
  function linha(rotulo, valor){
    var d = el('div', 'nf-ia-campo');
    d.appendChild(el('small', null, rotulo));
    var c = el('code', null, valor); d.appendChild(c);
    var b = el('button', 'nf-ia-btn2', 'Copiar'); b.type = 'button';
    b.addEventListener('click', function(){ copiar(valor, b); });
    d.appendChild(b);
    return d;
  }
  function instrucoes(endereco, token){
    return 'Crie um conector personalizado para o meu NowFind.\n' +
      '- Tipo: servidor MCP remoto (streamable HTTP)\n' +
      '- Endereço: ' + endereco + '\n' +
      '- Autenticação: bearer token ' + token + '\n' +
      'Guarde a chave com segurança. Depois liste as ferramentas do NowFind e me mostre minhas tarefas abertas.';
  }

  function montar(){
    if (caixa) return;
    caixa = el('section', 'nf-ia');
    folha.appendChild(caixa);
  }

  function desenhar(estado, novo){
    caixa.innerHTML = '';
    caixa.appendChild(el('h3', null, 'Conectar minha IA'));
    caixa.appendChild(el('p', 'nf-ia-txt', 'Deixe o Muse, ou outra IA que aceite conectores MCP, ver e criar tarefas e projetos na sua conta. A IA é a sua: o NowFind não cobra nada a mais por isso.'));
    if (!estado || !estado.ok){
      caixa.appendChild(el('p', 'nf-ia-msg erro', (estado && estado.erro) || 'Não consegui carregar. Tente de novo.'));
      return;
    }
    if (!estado.liberado){
      caixa.appendChild(el('p', 'nf-ia-msg', 'Disponível no plano Pro.'));
      var vp = el('button', 'nf-ia-btn', 'Ver o plano Pro'); vp.type = 'button';
      vp.addEventListener('click', function(){ var b = menu.querySelector('[data-painel="plano"]'); if (b) b.click(); });
      caixa.appendChild(vp);
      return;
    }

    if (novo){
      var box = el('div', 'nf-ia-novo');
      box.appendChild(el('b', null, 'Acesso criado. Copie agora: a chave não aparece de novo.'));
      var ci = el('button', 'nf-ia-btn', 'Copiar instruções para o Muse'); ci.type = 'button';
      ci.addEventListener('click', function(){ copiar(instrucoes(novo.endereco, novo.token), ci); });
      box.appendChild(ci);
      box.appendChild(el('p', 'nf-ia-txt', 'Abra o Muse, cole as instruções no chat e envie. Ele cria o conector e pede a sua aprovação.'));
      box.appendChild(linha('Endereço', novo.endereco));
      box.appendChild(linha('Chave', novo.token));
      box.appendChild(el('p', 'nf-ia-aviso', 'Quem tiver esta chave mexe nas suas tarefas. Não compartilhe. A Meta não revisa conectores personalizados: se algo parecer estranho, revogue o acesso aqui.'));
      caixa.appendChild(box);
    }

    var lista = estado.conexoes || [];
    if (lista.length){
      caixa.appendChild(el('small', 'nf-ia-rot', 'Acessos ativos'));
      lista.forEach(function(c){
        var l = el('div', 'nf-ia-item');
        var t = el('div');
        t.appendChild(el('b', null, c.nome));
        t.appendChild(el('span', null, 'Criado em ' + quando(c.criado_em) + ' · último uso: ' + quando(c.ultimo_uso)));
        l.appendChild(t);
        var r = el('button', 'nf-ia-btn2 perigo', 'Revogar'); r.type = 'button';
        r.addEventListener('click', function(){
          if (!confirm('Revogar o acesso "' + c.nome + '"? A IA deixa de ver e mexer no seu NowFind.')) return;
          r.disabled = true;
          api('/revogar', { id: c.id }).then(function(j){ if (!j.ok) alert(j.erro || 'Não consegui revogar.'); carregar(); });
        });
        l.appendChild(r);
        caixa.appendChild(l);
      });
    }

    var g = el('button', 'nf-ia-btn', lista.length ? 'Gerar outro acesso' : 'Gerar acesso para o Muse'); g.type = 'button';
    g.addEventListener('click', function(){
      if (ocupado) return;
      ocupado = true; g.disabled = true; g.textContent = 'Gerando...';
      api('/criar', { nome: 'Muse' }).then(function(j){
        ocupado = false;
        if (!j.ok){ g.disabled = false; g.textContent = 'Gerar acesso para o Muse'; alert(j.erro || 'Não consegui gerar.'); return; }
        api('').then(function(e){ desenhar(e, j); });
      });
    });
    caixa.appendChild(g);

    var log = estado.log || [];
    if (log.length){
      var det = el('details', 'nf-ia-log');
      det.appendChild(el('summary', null, 'O que a IA fez recentemente'));
      log.slice(0, 10).forEach(function(a){ det.appendChild(el('p', null, quando(a.criado_em) + ' · ' + (a.detalhe || a.acao))); });
      caixa.appendChild(det);
    }
  }

  function carregar(){
    if (!tokenAtual()) return;
    montar();
    api('').then(function(e){ desenhar(e); });
  }

  menu.addEventListener('click', function(e){
    var b = e.target.closest('button');
    if (b && b.dataset.painel === 'conta') carregar();
  });
})();
