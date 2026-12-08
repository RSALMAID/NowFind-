/* =========================================================
   EXCLUIR EVENTO
   ========================================================= */

async function excluirEventoHome(){

  var eventoId =
    $('eventoHomeId').value;

  if (!eventoId){
    return;
  }

  var evento =
    eventoHomePorId(
      eventoId
    );

  var nomeEvento =
    evento &&
    evento.titulo
      ? evento.titulo
      : 'este evento';

  if (
    !confirm(
      'Excluir o evento "' +
      nomeEvento +
      '"?'
    )
  ){
    return;
  }

  var botao =
    $('btnExcluirEventoHome');

  botao.disabled = true;

  botao.textContent =
    'Excluindo...';

  try {

    var resposta =
      await apiEventosHome(
        '/excluir',
        'POST',
        {
          id: eventoId
        }
      );

    if (!resposta.dados.ok){

      throw new Error(
        resposta.dados.erro ||
        'Não foi possível excluir o evento.'
      );
    }

    fecharEventoHome();

    await carregarEventosHome();

    if (
      typeof toast === 'function'
    ){

      toast(
        'Evento excluído.',
        false
      );
    }

  } catch(e){

    homeMostrarAvisoEvento(
      e.message,
      true
    );

  } finally {

    botao.disabled = false;

    botao.textContent =
      'Excluir evento';
  }
}

