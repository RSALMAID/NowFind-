/* =========================================================
   LOCALIZAR EVENTOS
   ========================================================= */

function eventoHomeNoDia(
  evento,
  data
){
  if (!evento) return false;

  var inicio =
    new Date(evento.inicio);

  var fim =
    new Date(evento.fim);

  if (
    Number.isNaN(inicio.getTime()) ||
    Number.isNaN(fim.getTime())
  ){
    return false;
  }

  var inicioDia =
    homeInicioDoDia(data);

  var fimDia =
    homeFimDoDia(data);

  return (
    inicio <= fimDia &&
    fim >= inicioDia
  );
}

function eventosHomeDoDia(data){
  return homeEventos
    .filter(function(evento){

      if (
        homeFiltroCalendario !== 'todos' &&
        evento.tipo !==
          homeFiltroCalendario
      ){
        return false;
      }

      return eventoHomeNoDia(
        evento,
        data
      );
    })
    .sort(function(a, b){
      return (
        new Date(a.inicio) -
        new Date(b.inicio)
      );
    });
}

function eventoHomePorId(id){
  for (
    var i = 0;
    i < homeEventos.length;
    i++
  ){
    if (
      homeEventos[i].id === id
    ){
      return homeEventos[i];
    }
  }

  return null;
}

