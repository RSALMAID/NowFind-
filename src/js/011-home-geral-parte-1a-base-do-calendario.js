/* ===== HOME GERAL - PARTE 1A: BASE DO CALENDÁRIO ===== */

var URL_EVENTOS_HOME = URL_CONTA + '/eventos';

var homeDataAtual = new Date();

var homeMesExibido = new Date(
  homeDataAtual.getFullYear(),
  homeDataAtual.getMonth(),
  1
);

var homeDataSelecionada = new Date(
  homeDataAtual.getFullYear(),
  homeDataAtual.getMonth(),
  homeDataAtual.getDate()
);

var homeFiltroCalendario = 'todos';
var homeEventos = [];
var homeEventosCarregando = false;
var homeEventoTipoSelecionado = 'pessoal';
var homeIniciada = false;

var HOME_MESES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro'
];

var HOME_DIAS = [
  'domingo',
  'segunda-feira',
  'terça-feira',
  'quarta-feira',
  'quinta-feira',
  'sexta-feira',
  'sábado'
];

function homeDoisDigitos(valor){
  return String(valor).padStart(2, '0');
}

function homeDataLocalISO(data){
  return [
    data.getFullYear(),
    homeDoisDigitos(data.getMonth() + 1),
    homeDoisDigitos(data.getDate())
  ].join('-');
}

function homeInicioDoDia(data){
  return new Date(
    data.getFullYear(),
    data.getMonth(),
    data.getDate(),
    0,
    0,
    0,
    0
  );
}

function homeFimDoDia(data){
  return new Date(
    data.getFullYear(),
    data.getMonth(),
    data.getDate(),
    23,
    59,
    59,
    999
  );
}

function homeInicioMes(data){
  return new Date(
    data.getFullYear(),
    data.getMonth(),
    1,
    0,
    0,
    0,
    0
  );
}

function homeMesmaData(a, b){
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function homeInicioSemanaSegunda(data){
  var d = new Date(data);
  var dia = d.getDay();
  var diferenca = dia === 0 ? -6 : 1 - dia;

  d.setDate(d.getDate() + diferenca);
  d.setHours(0, 0, 0, 0);

  return d;
}

function homeFimSemanaDomingo(data){
  var d = new Date(
    homeInicioSemanaSegunda(data)
  );

  d.setDate(d.getDate() + 6);
  d.setHours(23, 59, 59, 999);

  return d;
}

function homeDataParaCampo(data){
  return homeDataLocalISO(data);
}

function homeHoraParaCampo(data){
  return (
    homeDoisDigitos(data.getHours()) +
    ':' +
    homeDoisDigitos(data.getMinutes())
  );
}

function homeDataHoraISO(
  dataCampo,
  horaCampo,
  diaInteiro,
  fim
){
  if (!dataCampo) return null;

  var partes = dataCampo.split('-');

  var ano = Number(partes[0]);
  var mes = Number(partes[1]) - 1;
  var dia = Number(partes[2]);

  var hora = 0;
  var minuto = 0;

  if (!diaInteiro && horaCampo){
    var horaPartes = horaCampo.split(':');

    hora = Number(horaPartes[0]);
    minuto = Number(horaPartes[1]);
  }

  if (diaInteiro && fim){
    hora = 23;
    minuto = 59;
  }

  var data = new Date(
    ano,
    mes,
    dia,
    hora,
    minuto,
    diaInteiro && fim ? 59 : 0,
    diaInteiro && fim ? 999 : 0
  );

  return data.toISOString();
}

function homeFormatarHora(valor){
  if (!valor) return '';

  var data = new Date(valor);

  if (Number.isNaN(data.getTime())){
    return '';
  }

  return (
    homeDoisDigitos(data.getHours()) +
    ':' +
    homeDoisDigitos(data.getMinutes())
  );
}

function homeFormatarDataCompleta(data){
  return (
    HOME_DIAS[data.getDay()] +
    ', ' +
    data.getDate() +
    ' de ' +
    HOME_MESES[data.getMonth()].toLowerCase() +
    ' de ' +
    data.getFullYear()
  );
}

function homePrimeiroNome(){
  if (
    typeof usuario === 'undefined' ||
    !usuario ||
    !usuario.nome
  ){
    return '';
  }

  return String(usuario.nome)
    .trim()
    .split(/\s+/)[0];
}

function atualizarCabecalhoHome(){
  var agora = new Date();
  var hora = agora.getHours();
  var saudacao = 'Boa noite';

  if (hora >= 5 && hora < 12){
    saudacao = 'Bom dia';
  } else if (hora >= 12 && hora < 18){
    saudacao = 'Boa tarde';
  }

  var primeiroNome = homePrimeiroNome();

  $('homeSaudacao').textContent =
    saudacao +
    (primeiroNome ? ', ' + primeiroNome : '');

  $('homeDataCompleta').textContent =
    homeFormatarDataCompleta(agora);
}

async function apiEventosHome(
  caminho,
  metodo,
  corpo
){
  var resposta = await fetch(
    URL_EVENTOS_HOME + caminho,
    {
      method: metodo || 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization':
          'Bearer ' + tokenAtual()
      },
      body: corpo
        ? JSON.stringify(corpo)
        : undefined
    }
  );

  var dadosResposta = {};

  try {
    dadosResposta =
      await resposta.json();
  } catch(e){}

  return {
    status: resposta.status,
    dados: dadosResposta
  };
}

/* ===== HOME GERAL - PARTE 1A - FIM ===== */
  