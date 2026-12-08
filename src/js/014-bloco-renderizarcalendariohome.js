/* =========================================================
   CALENDÁRIO MENSAL
   ========================================================= */

function renderizarCalendarioHome(){
  var grade =
    $('homeCalendario');

  if (!grade) return;

  grade.innerHTML = '';

  var tituloMes =
    $('homeMesTitulo');

  if (tituloMes){
    tituloMes.textContent =
      HOME_MESES[
        homeMesExibido.getMonth()
      ] +
      ' ' +
      homeMesExibido.getFullYear();
  }

  var primeiroDiaMes =
    new Date(
      homeMesExibido.getFullYear(),
      homeMesExibido.getMonth(),
      1
    );

  var inicioGrade =
    homeInicioSemanaSegunda(
      primeiroDiaMes
    );

  /*
    Exibimos sempre seis semanas,
    totalizando 42 dias.
  */
  for (var i = 0; i < 42; i++){
    var data =
      new Date(inicioGrade);

    data.setDate(
      inicioGrade.getDate() + i
    );

    grade.appendChild(
      criarDiaCalendarioHome(data)
    );
  }
}

function criarDiaCalendarioHome(data){
  var eventos =
    eventosHomeDoDia(data);

  var hoje =
    new Date();

  var botao =
    document.createElement('button');

  botao.type = 'button';
  botao.className = 'cal-dia';

  if (
    data.getMonth() !==
    homeMesExibido.getMonth()
  ){
    botao.classList.add('fora');
  }

  if (
    homeMesmaData(
      data,
      hoje
    )
  ){
    botao.classList.add('hoje');
  }

  if (
    homeMesmaData(
      data,
      homeDataSelecionada
    )
  ){
    botao.classList.add(
      'selecionado'
    );
  }

  botao.setAttribute(
    'data-data',
    homeDataLocalISO(data)
  );

  botao.setAttribute(
    'aria-label',
    homeFormatarDataCompleta(data) +
    '. ' +
    eventos.length +
    ' evento(s).'
  );

  var numero =
    document.createElement('span');

  numero.className =
    'cal-dia-numero';

  numero.textContent =
    data.getDate();

  botao.appendChild(numero);

  var lista =
    document.createElement('span');

  lista.className =
    'cal-dia-eventos';

  eventos
    .slice(0, 3)
    .forEach(function(evento){

      var linha =
        document.createElement('span');

      linha.className =
        'cal-evento ' +
        evento.tipo;

      var hora =
        document.createElement('span');

      hora.className =
        'cal-evento-hora';

      hora.textContent =
        Number(evento.dia_inteiro)
          ? ''
          : homeFormatarHora(
              evento.inicio
            );

      var titulo =
        document.createElement('span');

      titulo.className =
        'cal-evento-titulo';

      titulo.textContent =
        evento.titulo || 'Evento';

      linha.appendChild(hora);
      linha.appendChild(titulo);
      lista.appendChild(linha);
    });

  if (eventos.length > 3){
    var mais =
      document.createElement('span');

    mais.className =
      'cal-evento-mais';

    mais.textContent =
      '+' +
      (eventos.length - 3) +
      ' evento(s)';

    lista.appendChild(mais);
  }

  botao.appendChild(lista);

  botao.addEventListener(
    'click',
    function(){

      homeDataSelecionada =
        new Date(
          data.getFullYear(),
          data.getMonth(),
          data.getDate()
        );

      renderizarCalendarioHome();
      renderizarAgendaHome();
    }
  );

  /*
    Dois cliques no dia abrirão a janela
    de evento depois que instalarmos a Parte 1C.
  */
  botao.addEventListener(
    'dblclick',
    function(){

      if (
        typeof abrirNovoEventoHome ===
        'function'
      ){
        abrirNovoEventoHome(data);
      }
    }
  );

  return botao;
}

