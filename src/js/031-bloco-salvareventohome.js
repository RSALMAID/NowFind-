/* =========================================================
   SALVAR EVENTO
   ========================================================= */

async function salvarEventoHome(){

  homeLimparAvisoEvento();

  var evento;

  try {

    evento =
      montarEventoHome();

  } catch(e){

    homeMostrarAvisoEvento(
      e.message,
      true
    );

    return;
  }

  var botao =
    $('btnSalvarEventoHome');

  botao.disabled = true;
  botao.textContent =
    'Salvando...';

  try {

    var resposta =
      await apiEventosHome(
        '/salvar',
        'POST',
        evento
      );

    if (!resposta.dados.ok){

      throw new Error(
        resposta.dados.erro ||
        'Não foi possível salvar o evento.'
      );
    }

    var eventoSalvo =
      resposta.dados.evento;

    fecharEventoHome();
    if (window.NowFindCelular && evento.lembrete_minutos != null && !evento.dia_inteiro) {
      window.NowFindCelular.conferirEvento();
    }

    if (eventoSalvo){

      var dataEvento =
        new Date(
          eventoSalvo.inicio
        );

      if (
        !Number.isNaN(
          dataEvento.getTime()
        )
      ){

        homeDataSelecionada =
          new Date(
            dataEvento.getFullYear(),
            dataEvento.getMonth(),
            dataEvento.getDate()
          );

        homeMesExibido =
          new Date(
            dataEvento.getFullYear(),
            dataEvento.getMonth(),
            1
          );
      }
    }

    await carregarEventosHome();

    if (
      typeof toast === 'function'
    ){

      toast(
        resposta.dados.criado
          ? 'Evento criado.'
          : 'Evento atualizado.',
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
      'Salvar evento';
  }
}

