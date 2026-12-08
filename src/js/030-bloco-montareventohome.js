/* =========================================================
   MONTAR E VALIDAR EVENTO
   ========================================================= */

function montarEventoHome(){

  var titulo =
    $('eventoHomeNome')
      .value
      .trim();

  var diaInteiro =
    $('eventoHomeDiaInteiro')
      .checked;

  var dataInicio =
    $('eventoHomeDataInicio')
      .value;

  var horaInicio =
    $('eventoHomeHoraInicio')
      .value;

  var dataFim =
    $('eventoHomeDataFim')
      .value;

  var horaFim =
    $('eventoHomeHoraFim')
      .value;

  if (!titulo){
    throw new Error(
      'Digite o título do evento.'
    );
  }

  if (
    titulo.length > 200
  ){
    throw new Error(
      'O título pode ter no máximo 200 caracteres.'
    );
  }

  if (
    homeEventoTipoSelecionado !== 'pessoal' &&
    homeEventoTipoSelecionado !== 'profissional'
  ){
    throw new Error(
      'Escolha se o evento é Pessoal ou Profissional.'
    );
  }

  if (
    !dataInicio ||
    !dataFim
  ){
    throw new Error(
      'Informe as datas de início e término.'
    );
  }

  if (
    !diaInteiro &&
    (
      !horaInicio ||
      !horaFim
    )
  ){
    throw new Error(
      'Informe os horários de início e término.'
    );
  }

  var inicio =
    homeDataHoraISO(
      dataInicio,
      horaInicio,
      diaInteiro,
      false
    );

  var fim =
    homeDataHoraISO(
      dataFim,
      horaFim,
      diaInteiro,
      true
    );

  if (
    !inicio ||
    !fim
  ){
    throw new Error(
      'Não foi possível interpretar a data do evento.'
    );
  }

  if (
    new Date(fim).getTime() <=
    new Date(inicio).getTime()
  ){
    throw new Error(
      'O término precisa ser posterior ao início.'
    );
  }

  var local =
    $('eventoHomeLocal')
      .value
      .trim();

  var descricao =
    $('eventoHomeDescricao')
      .value
      .trim();

  if (
    local.length > 300
  ){
    throw new Error(
      'O local pode ter no máximo 300 caracteres.'
    );
  }

  if (
    descricao.length > 20000
  ){
    throw new Error(
      'A descrição ficou grande demais.'
    );
  }

  return {
    id:
      $('eventoHomeId').value ||
      null,

    titulo: titulo,

    tipo:
      homeEventoTipoSelecionado,

    inicio: inicio,

    fim: fim,

    dia_inteiro:
      diaInteiro,

    local: local,

    descricao: descricao,

    lembrete_minutos:
      obterLembreteMinutosHome(),

    repeticao:
      $('eventoHomeRepeticao')
        .value,

    repeticao_config:
      obterRepeticaoConfigHome()
  };
}

