/* ===== AJUSTES 32 - CONTA, PRIVACIDADE E PROTEÇÃO DA IA ===== */
(function () {
  /* ---------- 1) a IA exige login: envia o token nas 3 rotas ---------- */
  var fetchOriginal = window.fetch.bind(window);
  var ROTAS_IA = ['/api/organizar', '/api/audio', '/api/arquivo'];
  var hostIA = '';
  try { hostIA = new URL(NOWFIND_IA_URL).host; } catch (e) {}
  window.fetch = function (entrada, opcoes) {
    try {
      var texto = typeof entrada === 'string' ? entrada : ((entrada && entrada.url) || '');
      var u = new URL(texto, location.href);
      if (u.host === hostIA && ROTAS_IA.indexOf(u.pathname) >= 0) {
        var t = tokenAtual();
        if (t) {
          var cab = new Headers((opcoes && opcoes.headers) || {});
          if (!cab.has('Authorization')) cab.set('Authorization', 'Bearer ' + t);
          opcoes = Object.assign({}, opcoes, { headers: cab });
        }
      }
    } catch (e) { /* segue sem alterar */ }
    return fetchOriginal(entrada, opcoes);
  };

  /* ---------- 2) Configurações › Privacidade e dados ---------- */
  $('btnExportar').addEventListener('click', async function () {
    var b = this;
    if (!tokenAtual() || b.disabled) return;
    b.disabled = true;
    try {
      var r = await fetch(URL_CONTA + '/exportar', { headers: { 'Authorization': 'Bearer ' + tokenAtual() } });
      var j = {};
      try { j = await r.json(); } catch (e) {}
      if (!r.ok || !j.ok) throw new Error(j.erro || 'Não foi possível exportar agora.');
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(j, null, 2)], { type: 'application/json' }));
      a.download = 'nowfind-meus-dados-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
      toast('Arquivo com os seus dados baixado.');
    } catch (e) {
      toast(e instanceof TypeError ? 'Sem conexão. Tente de novo.' : e.message, true);
    }
    b.disabled = false;
  });

  function limparTudoDoAparelho() {
    var apagar = [];
    for (var k = 0; k < localStorage.length; k++) {
      var chave = localStorage.key(k);
      if (chave && chave.indexOf('nowfind') === 0) apagar.push(chave);
    }
    apagar.forEach(function (c) { localStorage.removeItem(c); });
    try { indexedDB.deleteDatabase('nowfind'); } catch (e) {}
  }

  $('btnExcluirConta').addEventListener('click', function () {
    if (!tokenAtual()) return;
    var j = nfJanela('Excluir minha conta'), lista = el('ul', 'nf-excl-lista'), motivo = nfCamposMotivo();
    var campo = el('input'), rotulo = el('label', 'nf-campo'), erro = el('p', 'cfg-recado erro'), pe = el('div', 'nf-jan-pe');
    [
      'Suas tarefas, projetos, notas, eventos e referências são apagados.',
      'Espaços e projetos avulsos só seus são apagados, com as conversas.',
      'Espaços com outras pessoas passam para o participante mais antigo.',
      'Suas mensagens em conversas de grupo continuam, sem o seu nome.',
      'Você sai da conta em todos os aparelhos.'
    ].forEach(function (t) { lista.appendChild(el('li', null, t)); });
    campo.type = 'password'; campo.autocomplete = 'current-password';
    rotulo.append(el('span', null, 'Digite sua senha para confirmar'), campo);
    erro.setAttribute('role', 'alert'); erro.hidden = true;
    var ok = nfBotao('Excluir definitivamente', 'perigo', excluir);
    pe.append(ok, nfBotao('Cancelar', '', j.fechar));
    j.corpo.append(el('p', null, 'Isso é definitivo e não pode ser desfeito.'), lista, motivo, rotulo, erro, pe);
    if (window.verSenha) verSenha(campo);
    campo.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); excluir(); } });
    j.abrir();
    function falhou(t) { erro.textContent = t; erro.hidden = false; ok.disabled = false; ok.textContent = 'Excluir definitivamente'; }
    async function excluir() {
      if (!campo.value) return falhou('Digite a sua senha.');
      ok.disabled = true; ok.textContent = 'Excluindo…'; erro.hidden = true;
      try {
        var r = await fetch(URL_CONTA + '/excluir-conta', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tokenAtual() },
          body: JSON.stringify(Object.assign({ senha: campo.value }, motivo.valor()))
        });
        var x = {};
        try { x = await r.json(); } catch (e) {}
        if (!r.ok || !x.ok) throw new Error(x.erro || 'Não foi possível excluir agora.');
        limparTudoDoAparelho();
        location.reload();
      } catch (e) { falhou(e instanceof TypeError ? 'Sem conexão. Tente de novo.' : e.message); }
    }
  });
})();
/* ===== AJUSTES 32 - FIM ===== */
