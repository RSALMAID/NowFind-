/* ===== HOME GERAL - PARTE 1C: NAVEGAÇÃO E JANELA DO EVENTO ===== */

/* =========================================================
   FILTROS DO CALENDÁRIO
   ========================================================= */

function aplicarFiltroCalendarioHome(filtro){

  if (
    filtro !== 'todos' &&
    filtro !== 'pessoal' &&
    filtro !== 'profissional'
  ){
    filtro = 'todos';
  }

  homeFiltroCalendario = filtro;

  document
    .querySelectorAll('[data-cal-filtro]')
    .forEach(function(botao){

      botao.classList.toggle(
        'sel',
        botao.getAttribute(
          'data-cal-filtro'
        ) === filtro
      );

    });

  carregarEventosHome();
}

