/* =========================================================
   AGENDA DO DIA
   ========================================================= */

function renderizarAgendaHome(){
  var lista =
    $('homeAgendaLista');

  if (!lista) return;

  lista.innerHTML = '';

  var titulo =
    $('homeAgendaData');

  if (titulo){
    titulo.textContent =
      homeFormatarDataCompleta(
        homeDataSelecionada
      );
  }

  var eventos =
    eventosHomeDoDia(
      homeDataSelecionada
    );

  if (!eventos.length){
    var vazio =
      document.createElement('div');

    vazio.className =
      'home-vazio';

    vazio.textContent =
      'Nenhum evento para este dia.';

    lista.appendChild(vazio);
    return;
  }

  eventos.forEach(function(evento){
    lista.appendChild(
      criarItemAgendaHome(evento)
    );
  });
}

function criarItemAgendaHome(evento){
  var botao =
    document.createElement('button');

  botao.type = 'button';

  botao.className =
    'agenda-evento ' +
    evento.tipo;

  var hora =
    document.createElement('span');

  hora.className =
    'agenda-evento-hora';

  hora.textContent =
    Number(evento.dia_inteiro)
      ? 'Dia todo'
      : homeFormatarHora(
          evento.inicio
        );

  var barra =
    document.createElement('span');

  barra.className =
    'agenda-evento-barra';

  var info =
    document.createElement('span');

  info.className =
    'agenda-evento-info';

  var titulo =
    document.createElement('strong');

  titulo.textContent =
    evento.titulo || 'Evento';

  var detalhe =
    document.createElement('small');

  var partes = [];

  partes.push(
    evento.tipo === 'profissional'
      ? 'Profissional'
      : 'Pessoal'
  );

  if (evento.local){
    partes.push(evento.local);
  }

  detalhe.textContent =
    partes.join(' · ');

  info.appendChild(titulo);
  info.appendChild(detalhe);

  botao.appendChild(hora);
  botao.appendChild(barra);
  botao.appendChild(info);

  botao.addEventListener(
    'click',
    function(){

      if (
        typeof abrirEditarEventoHome ===
        'function'
      ){
        abrirEditarEventoHome(
          evento.id
        );
      }
    }
  );

  return botao;
}

/* ===== HOME GERAL - PARTE 1B - FIM ===== */
