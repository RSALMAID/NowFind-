/* =========================================================
   TECLADO DA JANELA DE EVENTO
   ========================================================= */

document.addEventListener(
  'keydown',
  function(e){

    var janela =
      $('modalEventoHome');

    if (
      !janela ||
      janela.classList.contains(
        'oculto'
      )
    ){
      return;
    }

    if (e.key === 'Escape'){

      fecharEventoHome();

      return;
    }

    if (
      e.key === 'Enter' &&
      (
        e.ctrlKey ||
        e.metaKey
      )
    ){

      e.preventDefault();

      salvarEventoHome();
    }
  }
);

/* ===== HOME GERAL - PARTE 1D - FIM ===== */
