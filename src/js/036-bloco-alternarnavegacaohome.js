/* =========================================================
   MOSTRAR OU ESCONDER A NAVEGAÇÃO DOS AMBIENTES
   ========================================================= */

function alternarNavegacaoHome(homeAberta){

  document.body.classList.toggle(
    'home-aberta',
    homeAberta
  );

  nfAvisarTela();

  var nav =
    document.querySelector('nav');

  if (nav){
    nav.classList.toggle(
      'oculto',
      homeAberta
    );
  }

  /*
    Esconde também seletores de ambiente que ficam
    fora da Home. A própria Home já tem os três botões.
  */
  document
    .querySelectorAll(
      '#seletorAmbiente, .amb-lateral, .btn-semproj'
    )
    .forEach(function(elemento){

      elemento.classList.toggle(
        'oculto-home',
        homeAberta
      );

    });
}

