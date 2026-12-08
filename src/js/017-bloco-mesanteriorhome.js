/* =========================================================
   MUDAR O MÊS
   ========================================================= */

function mesAnteriorHome(){

  homeMesExibido = new Date(
    homeMesExibido.getFullYear(),
    homeMesExibido.getMonth() - 1,
    1
  );

  homeDataSelecionada = new Date(
    homeMesExibido.getFullYear(),
    homeMesExibido.getMonth(),
    1
  );

  carregarEventosHome();
}

function mesSeguinteHome(){

  homeMesExibido = new Date(
    homeMesExibido.getFullYear(),
    homeMesExibido.getMonth() + 1,
    1
  );

  homeDataSelecionada = new Date(
    homeMesExibido.getFullYear(),
    homeMesExibido.getMonth(),
    1
  );

  carregarEventosHome();
}

function voltarHojeHome(){

  var hoje = new Date();

  homeMesExibido = new Date(
    hoje.getFullYear(),
    hoje.getMonth(),
    1
  );

  homeDataSelecionada = new Date(
    hoje.getFullYear(),
    hoje.getMonth(),
    hoje.getDate()
  );

  carregarEventosHome();
}

