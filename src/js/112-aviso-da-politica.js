/* ===== AVISO DE MUDANÇA NOS TERMOS E NA PRIVACIDADE =====
   A política promete avisar no app quando algo importante muda. O aviso curto aparece uma vez neste aparelho;
   na central do sino, a mudança fica até a pessoa abrir. */
(function(){
  var VERSAO = '2026-12-27-aprender', LIDA = 'nowfind_politica', AVISADA = 'nowfind_politica_avisada';
  function valor(k, v){ try { if (v) localStorage.setItem(k, v); return localStorage.getItem(k) || ''; } catch(e){ return VERSAO; } }
  if (valor(LIDA) >= VERSAO) return;
  function ler(){ valor(LIDA, VERSAO); window.open('/privacidade.html#arquivos', '_blank', 'noopener'); if (window.nfPintarSino) nfPintarSino(); }
  /* quem está criando a conta aceita o texto que já está no ar */
  $('btnAuth').addEventListener('click', function(){ var b = $('blocoAceite'), c = $('inAceite'); if (b && c && !b.classList.contains('oculto') && c.checked) valor(LIDA, VERSAO); }, true);
  nfFontesDeAviso.push({ itens: function(){
    return valor(LIDA) >= VERSAO ? [] : [{ grupo: 'NowFind', chave: 'politica|' + VERSAO, conta: true, icone: 'dados', titulo: 'A Política de Privacidade mudou',
      sub: 'Entraram os arquivos das equipes, o link de acompanhamento, as rodadas com a equipe e a conexão opcional com o Muse, que pode ver também o seu Study', abrir: ler }];
  } });
  var t = setInterval(function(){
    if (valor(LIDA) >= VERSAO || valor(AVISADA) >= VERSAO){ clearInterval(t); return; }
    if (!tokenAtual() || !document.body.classList.contains('home-aberta') || document.querySelector('dialog[open],.modal:not(.oculto)')) return;
    clearInterval(t); valor(AVISADA, VERSAO);
    nfAviso('Atualizamos a Política de Privacidade.', [['Ler', ler]], 12000);
  }, 6000);
})();
/* ===== AVISO DE MUDANÇA - FIM ===== */
