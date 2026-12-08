/* =========================================================
   TIPO PESSOAL OU PROFISSIONAL
   ========================================================= */

function selecionarTipoEventoHome(tipo){

  homeEventoTipoSelecionado =
    tipo === 'profissional'
      ? 'profissional'
      : 'pessoal';

  document
    .querySelectorAll(
      '[data-evento-tipo]'
    )
    .forEach(function(botao){

      botao.classList.toggle(
        'sel',
        botao.getAttribute(
          'data-evento-tipo'
        ) ===
        homeEventoTipoSelecionado
      );

    });
}

