/* =========================================================
   ABRIR HOME APÓS LOGIN
   ========================================================= */

if (
  typeof abrirApp === 'function'
){

  var abrirAppAntesHome =
    abrirApp;

  abrirApp = function(
    usuarioLogado
  ){

    abrirAppAntesHome(
      usuarioLogado
    );

    setTimeout(
      abrirHomeGeral,
      0
    );
  };
}

/* ===== HOME GERAL - PARTE 1E - FIM ===== */
  