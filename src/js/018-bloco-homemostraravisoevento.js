/* =========================================================
   AVISO DA JANELA DO EVENTO
   ========================================================= */

function homeMostrarAvisoEvento(
  texto,
  erro
){

  var aviso =
    $('eventoHomeMsg');

  if (!aviso){

    if (
      typeof toast === 'function'
    ){
      toast(texto, erro);
    }

    return;
  }

  aviso.textContent = texto;

  aviso.classList.remove(
    'oculto'
  );

  aviso.style.borderLeftColor =
    erro
      ? '#E5202E'
      : '#22B573';
}

function homeLimparAvisoEvento(){

  var aviso =
    $('eventoHomeMsg');

  if (!aviso) return;

  aviso.textContent = '';

  aviso.classList.add(
    'oculto'
  );
}

