/* ===== HOME GERAL - PARTE 1D: SALVAR E EXCLUIR EVENTOS ===== */

/* =========================================================
   LEMBRETE DO EVENTO
   ========================================================= */

function obterLembreteMinutosHome(){

  var valor =
    $('eventoHomeLembrete').value;

  if (valor === ''){
    return null;
  }

  if (valor !== 'personalizado'){
    return Number(valor);
  }

  var numero = Number(
    $('eventoHomeLembreteNumero').value
  );

  var unidade = Number(
    $('eventoHomeLembreteUnidade').value
  );

  if (
    !Number.isInteger(numero) ||
    numero < 1
  ){
    throw new Error(
      'Informe uma antecedência válida.'
    );
  }

  var total = numero * unidade;

  if (total > 525600){
    throw new Error(
      'O lembrete pode ter no máximo 1 ano de antecedência.'
    );
  }

  return total;
}

