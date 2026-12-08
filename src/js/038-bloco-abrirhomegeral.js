/* =========================================================
   ABRIR HOME GERAL
   ========================================================= */

function abrirHomeGeral(){

  var home =
    $('view-home');

  if (!home){
    return;
  }

  homeVisivel = true;

  [
    'hoje',
    'entrada',
    'projetos',
    'ia',
    'revisao',
    'espaco'
  ].forEach(function(nome){

    var tela =
      $('view-' + nome);

    if (tela){
      tela.classList.add('oculto');
    }

  });

  home.classList.remove('oculto');

  alternarNavegacaoHome(true);

  iniciarHome();
  atualizarCabecalhoHome();

  window.scrollTo(0, 0);
}

