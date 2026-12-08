/* =========================================================
   EDITAR EVENTO
   ========================================================= */

function abrirEditarEventoHome(id){

  var evento =
    eventoHomePorId(id);

  if (!evento){
    return;
  }

  var inicio =
    new Date(evento.inicio);

  var fim =
    new Date(evento.fim);

  if (
    Number.isNaN(
      inicio.getTime()
    ) ||
    Number.isNaN(
      fim.getTime()
    )
  ){
    homeMostrarAvisoEvento(
      'As datas deste evento não são válidas.',
      true
    );

    return;
  }

  $('eventoHomeTituloJanela')
    .textContent =
    'Editar evento';

  $('eventoHomeId')
    .value =
    evento.id;

  $('eventoHomeNome')
    .value =
    evento.titulo || '';

  selecionarTipoEventoHome(
    evento.tipo
  );

  $('eventoHomeDiaInteiro')
    .checked =
    Boolean(
      Number(
        evento.dia_inteiro
      )
    );

  $('eventoHomeDataInicio')
    .value =
    homeDataParaCampo(inicio);

  $('eventoHomeHoraInicio')
    .value =
    homeHoraParaCampo(inicio);

  $('eventoHomeDataFim')
    .value =
    homeDataParaCampo(fim);

  $('eventoHomeHoraFim')
    .value =
    homeHoraParaCampo(fim);

  $('eventoHomeLocal')
    .value =
    evento.local || '';

  $('eventoHomeDescricao')
    .value =
    evento.descricao || '';

  $('eventoHomeLembrete')
    .value =
    evento.lembrete_minutos === null ||
    evento.lembrete_minutos === undefined
      ? ''
      : String(
          evento.lembrete_minutos
        );

  $('eventoHomeRepeticao')
    .value =
    evento.repeticao ||
    'nenhuma';

  /*
    Caso o valor não esteja entre as opções padrão,
    ele será considerado personalizado.
  */
  if (
    evento.lembrete_minutos !== null &&
    evento.lembrete_minutos !== undefined &&
    ![
      '0',
      '5',
      '10',
      '15',
      '30',
      '60',
      '120',
      '1440'
    ].includes(
      String(
        evento.lembrete_minutos
      )
    )
  ){
    $('eventoHomeLembrete')
      .value =
      'personalizado';

    $('eventoHomeLembreteNumero')
      .value =
      String(
        evento.lembrete_minutos
      );

    $('eventoHomeLembreteUnidade')
      .value = '1';
  }

  atualizarCamposDiaInteiroHome();

  atualizarLembretePersonalizadoHome();

  atualizarRepeticaoPersonalizadaHome();

  mostrar(
    'btnExcluirEventoHome'
  );

  homeLimparAvisoEvento();

  mostrar(
    'modalEventoHome'
  );

  setTimeout(
    function(){

      $('eventoHomeNome')
        .focus();

    },
    120
  );
}

