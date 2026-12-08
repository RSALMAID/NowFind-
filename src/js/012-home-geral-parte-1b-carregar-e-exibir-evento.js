/* ===== HOME GERAL - PARTE 1B: CARREGAR E EXIBIR EVENTOS ===== */

async function carregarEventosHome(){
  if (homeEventosCarregando) return;

  homeEventosCarregando = true;

  var primeiroDia = homeInicioMes(
    homeMesExibido
  );

  var inicioConsulta =
    homeInicioSemanaSegunda(
      primeiroDia
    );

  var ultimoDia = new Date(
    homeMesExibido.getFullYear(),
    homeMesExibido.getMonth() + 1,
    0
  );

  var fimConsulta =
    homeFimSemanaDomingo(
      ultimoDia
    );

  /*
    A API trabalha com período de fim exclusivo.
    Portanto, avançamos para o começo do dia seguinte.
  */
  fimConsulta.setDate(
    fimConsulta.getDate() + 1
  );

  fimConsulta.setHours(
    0,
    0,
    0,
    0
  );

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

