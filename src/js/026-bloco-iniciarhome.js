/* =========================================================
   INICIAR CALENDÁRIO
   ========================================================= */

function iniciarHome(){

  if (homeIniciada){
    atualizarCabecalhoHome();
    carregarEventosHome();
    return;
  }

  homeIniciada = true;

  atualizarCabecalhoHome();

  renderizarCalendarioHome();

  renderizarAgendaHome();

  carregarEventosHome();
}

