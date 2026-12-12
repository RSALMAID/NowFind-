(function () {
  var painel = $('nfDocumentos');
  var atalho = $('btnDocumentosEsp');
  var lista = $('nfDocsLista');
  var formulario = $('nfDocsEnvio');
  var arquivo = $('nfDocsArquivo');
  var status = $('nfDocsStatus');
  var sessao = null;

  function escopo() {
    if (ambiente !== 'compartilhado' || espNaHub || projEspAberto) return null;
    var equipe = espacoSelecionado();
    return equipe && equipe.tipo === 'espaco' ? equipe : null;
  }

  function atual(s) {
    return s === sessao && painel.open && escopo()?.id === s.id && tokenAtual() === s.token;
  }

  function fechar() {
    sessao?.controle.abort();
    sessao = null;
    lista.replaceChildren();
    formulario.reset();
    formulario.hidden = true;
    status.textContent = '';
    $('nfDocsEquipe').textContent = '';
    if (painel.open) painel.close();
  }

  async function pedir(s, rota, doc, envio) {
    var query = new URLSearchParams({espaco: s.id});
    var headers = {Authorization: 'Bearer ' + s.token};
    if (doc) query.set('documento', doc);
    if (envio) {
      query.set('bytes', envio.size);
      headers['Content-Type'] = 'application/octet-stream';
      headers['X-NowFind-Nome'] = encodeURIComponent(envio.name);
    }
    var resposta = await fetch(URL_ESP + '/documentos' + rota + '?' + query, {
      method: envio || rota === '/excluir' ? 'POST' : 'GET',
      headers: headers,
      body: envio || undefined,
      signal: s.controle.signal,
      cache: 'no-store'
    });
    if (resposta.ok && rota === '/baixar') return resposta.blob();
    var dados = await resposta.json().catch(function () { return {}; });
    if (!resposta.ok || !dados.ok) throw new Error(dados.erro || 'Não foi possível acessar os documentos.');
    return dados;
  }

  function botao(texto, nome, acao) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip-filtro';
    b.textContent = texto;
    b.setAttribute('aria-label', texto + ' ' + nome);
    b.addEventListener('click', function () { acao(b); });
    return b;
  }

  async function operar(s, b, acao) {
    if (!atual(s) || s.ocupado) return;
    s.ocupado = true;
    b.disabled = true;
    status.textContent = '';
    try { await acao(); }
    catch (e) { if (atual(s)) status.textContent = e.message; }
    finally {
      s.ocupado = false;
      b.disabled = false;
    }
  }

  function item(s, d) {
    var li = document.createElement('li');
    var info = document.createElement('div');
    var nome = document.createElement('strong');
    nome.textContent = d.nome;
    var meta = document.createElement('small');
    meta.textContent = new Intl.NumberFormat('pt-BR', {maximumFractionDigits: 1}).format(d.bytes / 1024) +
      ' KiB · ' + new Date(d.criado_em).toLocaleDateString('pt-BR');
    info.append(nome, meta);
    var acoes = document.createElement('div');
    acoes.className = 'nf-doc-acoes';
    acoes.append(botao('Baixar', d.nome, function (b) {
      operar(s, b, async function () {
        var blob = await pedir(s, '/baixar', d.id);
        if (!atual(s)) return;
        var link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = d.nome;
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(function () { URL.revokeObjectURL(link.href); }, 1000);
      });
    }));
    if (d.pode_excluir) {
      acoes.append(botao('Excluir', d.nome, function (b) {
        if (s.ocupado || !confirm('Excluir "' + d.nome + '" dos documentos desta equipe?')) return;
        operar(s, b, async function () {
          await pedir(s, '/excluir', d.id);
          await carregar(s, 'Documento removido. A exclusão do arquivo será concluída em segundo plano.');
        });
      }));
    }
    li.append(info, acoes);
    return li;
  }

  async function carregar(s, mensagem) {
    var r = await pedir(s, '');
    if (!atual(s)) return;
    lista.replaceChildren(...r.documentos.map(function (d) { return item(s, d); }));
    formulario.hidden = false;
    status.textContent = mensagem || (r.documentos.length ? '' : 'Esta equipe ainda não tem documentos.');
  }

  atalho.addEventListener('click', function () {
    var equipe = escopo();
    var token = tokenAtual();
    if (!equipe || !token || painel.open) return;
    var s = {id: equipe.id, token: token, controle: new AbortController(), ocupado: false};
    sessao = s;
    $('nfDocsEquipe').textContent = equipe.nome;
    painel.showModal();
    status.textContent = 'Carregando documentos…';
    carregar(s).catch(function (e) { if (atual(s)) status.textContent = e.message; });
  });
  $('nfDocsFechar').addEventListener('click', fechar);
  painel.addEventListener('close', function () { if (!painel.open) fechar(); });
  formulario.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var s = sessao;
    var ficheiro = arquivo.files[0];
    if (!s || !ficheiro) return;
    if (!ficheiro.size || ficheiro.size > 5 * 1024 * 1024) {
      status.textContent = 'Envie um arquivo de até 5 MiB.';
      return;
    }
    operar(s, $('nfDocsEnviar'), async function () {
      status.textContent = 'Enviando arquivo…';
      await pedir(s, '/enviar', null, ficheiro);
      if (!atual(s)) return;
      formulario.reset();
      await carregar(s, 'Arquivo enviado.');
    });
  });

  window.NFDocumentos = {
    fechar: fechar,
    atualizar: function () {
      atalho.hidden = !escopo();
      if (sessao && !atual(sessao)) fechar();
    }
  };
})();
