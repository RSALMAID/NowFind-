/* ===== HOME GERAL - PARTE 1B: CARREGAR E EXIBIR EVENTOS ===== */

async function carregarEventosHome(){
  if (homeEventosCarregando) return;

  homeEventosCarregando = true;

  var periodo = homeIntervaloGrade(homeMesExibido);
  var inicioConsulta = periodo.inicio;
  var fimConsulta = periodo.fim;

  var caminho =
    '?inicio=' +
    encodeURIComponent(
      inicioConsulta.toISOString()
    ) +
    '&fim=' +
    encodeURIComponent(
      fimConsulta.toISOString()
    );

  if (
    homeFiltroCalendario === 'pessoal' ||
    homeFiltroCalendario === 'profissional'
  ){
    caminho +=
      '&tipo=' +
      encodeURIComponent(
        homeFiltroCalendario
      );
  }

  try {
    var resposta =
      await apiEventosHome(
        caminho,
        'GET'
      );

    if (!resposta.dados.ok){
      throw new Error(
        resposta.dados.erro ||
        'Não foi possível carregar os eventos.'
      );
    }

    homeEventos =
      resposta.dados.eventos || [];

  } catch(e){
    homeEventos = [];

    if (
      typeof toast === 'function'
    ){
      toast(
        e.message,
        true
      );
    }

  } finally {
    homeEventosCarregando = false;

    renderizarCalendarioHome();
    renderizarAgendaHome();
  }
}

