/* =========================================================
   ESCONDER HOME
   ========================================================= */

function esconderHomeGeral(){

  homeVisivel = false;

  var home =
    $('view-home');

  if (home){
    home.classList.add('oculto');
  }

  alternarNavegacaoHome(false);
}

