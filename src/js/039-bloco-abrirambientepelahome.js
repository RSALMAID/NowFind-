/* =========================================================
   ENTRAR EM UM AMBIENTE
   ========================================================= */

function abrirAmbientePelaHome(tipo){

  if (
    tipo !== 'pessoal' &&
    tipo !== 'profissional' &&
    tipo !== 'compartilhado'
  ){
    return;
  }

  esconderHomeGeral();

  if (
    typeof trocarAmbiente === 'function'
  ){
    trocarAmbiente(tipo);
    return;
  }

  ambiente = tipo;

  if (
    typeof renderizar === 'function'
  ){
    renderizar();
  }

  if (
    typeof trocarTela === 'function'
  ){
    trocarTela(
      tipo === 'compartilhado'
        ? 'espaco'
        : 'hoje'
    );
  }
}

