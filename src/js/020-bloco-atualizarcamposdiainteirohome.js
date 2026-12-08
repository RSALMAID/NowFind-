/* =========================================================
   DIA INTEIRO
   ========================================================= */

function atualizarCamposDiaInteiroHome(){

  var diaInteiro =
    $('eventoHomeDiaInteiro')
      .checked;

  document
    .querySelectorAll(
      '.evento-campo-hora'
    )
    .forEach(function(campo){

      campo.classList.toggle(
        'oculto',
        diaInteiro
      );

    });
}

