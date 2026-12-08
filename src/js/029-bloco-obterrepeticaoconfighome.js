/* =========================================================
   REPETIÇÃO DO EVENTO
   ========================================================= */

function obterRepeticaoConfigHome(){

  var repeticao =
    $('eventoHomeRepeticao').value;

  if (repeticao !== 'personalizada'){
    return null;
  }

  var intervalo = Number(
    $('eventoHomeRepetirCada').value
  );

  var unidade =
    $('eventoHomeRepetirUnidade').value;

  var ate =
    $('eventoHomeRepetirAte').value;

  if (
    !Number.isInteger(intervalo) ||
    intervalo < 1
  ){
    throw new Error(
      'Informe um intervalo válido para a repetição.'
    );
  }

  return {
    intervalo: intervalo,
    unidade: unidade,
    ate: ate || null
  };
}

