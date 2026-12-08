/* =========================================================
   OPÇÕES PERSONALIZADAS
   ========================================================= */

function atualizarLembretePersonalizadoHome(){

  var personalizado =
    $('eventoHomeLembrete')
      .value ===
    'personalizado';

  $('eventoLembretePersonalizado')
    .classList.toggle(
      'oculto',
      !personalizado
    );
}

function atualizarRepeticaoPersonalizadaHome(){

  var personalizada =
    $('eventoHomeRepeticao')
      .value ===
    'personalizada';

  $('eventoRepeticaoPersonalizada')
    .classList.toggle(
      'oculto',
      !personalizada
    );
}

