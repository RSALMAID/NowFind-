/* ===== AVISO DE MUDANÇA NOS TERMOS E NA PRIVACIDADE =====
   A política promete avisar no app quando algo importante muda. Aparece uma vez neste aparelho. */
(function(){
  var VERSAO = '2026-12-27-study', K = 'nowfind_politica';
  function lida(v){ try { if (v) localStorage.setItem(K, v); return localStorage.getItem(K) || ''; } catch(e){ return VERSAO; } }
  if (lida() >= VERSAO) return;
  /* quem está criando a conta aceita o texto que já está no ar */
  $('btnAuth').addEventListener('click', function(){ var b = $('blocoAceite'), c = $('inAceite'); if (b && c && !b.classList.contains('oculto') && c.checked) lida(VERSAO); }, true);
  var t = setInterval(function(){
    if (lida() >= VERSAO){ clearInterval(t); return; }
    if (!tokenAtual() || !document.body.classList.contains('home-aberta') || document.querySelector('dialog[open],.modal:not(.oculto)')) return;
    clearInterval(t); lida(VERSAO);
    nfAviso('Atualizamos a Política de Privacidade: entraram os arquivos anexados em espaços compartilhados, o link de acompanhamento, as rodadas com a equipe e a conexão opcional com o Muse, que pode ver também o seu Study.', [['Ler', function(){ window.open('/privacidade.html#arquivos', '_blank', 'noopener'); }], ['Entendi', function(){}]]);
    clearTimeout(nfAvisoTempo); nfAvisoTempo = setTimeout(function(){ $('nfAviso').hidden = true; }, 25000);
  }, 6000);
})();
/* ===== AVISO DE MUDANÇA - FIM ===== */
