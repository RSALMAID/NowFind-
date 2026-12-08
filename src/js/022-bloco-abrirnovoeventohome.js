/* =========================================================
   NOVO EVENTO
   ========================================================= */

function abrirNovoEventoHome(data){

  var base = data
    ? new Date(data)
    : new Date(
        homeDataSelecionada
      );

  base.setHours(
    9,
    0,
    0,
    0
  );

  var fim = new Date(base);

  fim.setHours(
    base.getHours() + 1
  );

  $('eventoHomeTituloJanela')
    .textContent =
    'Novo evento';

  $('eventoHomeId').value = '';

  $('eventoHomeNome').value = '';

  /*
    Se a pessoa estiver no ambiente Profissional,
    o novo evento já abre como Profissional.
    Nos demais casos, abre como Pessoal.
  */
  selecionarTipoEventoHome(
    typeof ambiente !== 'undefined' &&
    ambiente === 'profissional'
      ? 'profissional'
      : 'pessoal'
  );

  $('eventoHomeDiaInteiro')
    .checked = false;

  $('eventoHomeDataInicio')
    .value =
    homeDataParaCampo(base);

  $('eventoHomeHoraInicio')
    .value =
    homeHoraParaCampo(base);

  $('eventoHomeDataFim')
    .value =
    homeDataParaCampo(fim);

  $('eventoHomeHoraFim')
    .value =
    homeHoraParaCampo(fim);

  $('eventoHomeLocal')
    .value = '';

  $('eventoHomeDescricao')
    .value = '';

  $('eventoHomeLembrete')
    .value = '30';

  $('eventoHomeRepeticao')
    .value = 'nenhuma';

  $('eventoHomeLembreteNumero')
    .value = '45';

  $('eventoHomeLembreteUnidade')
    .value = '1';

  $('eventoHomeRepetirCada')
    .value = '1';

  $('eventoHomeRepetirUnidade')
    .value = 'semanas';

  $('eventoHomeRepetirAte')
    .value = '';

  atualizarCamposDiaInteiroHome();

  atualizarLembretePersonalizadoHome();

  atualizarRepeticaoPersonalizadaHome();

  esconder(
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

