/* Sem caixa de entrada: tudo que é capturado vira tarefa direto.
   O que ainda estiver parado na entrada passa para "A fazer", para nada sumir. */
(function(){
  function migrar(){
    if (typeof dados === 'undefined' || !dados || !Array.isArray(dados.itens)) return false;
    var mudou = false;
    dados.itens.forEach(function(i){
      if (i && i.status === 'entrada'){ i.status = 'afazer'; i.atualizadoEm = (typeof agora === 'function') ? agora() : i.atualizadoEm; mudou = true; }
    });
    return mudou;
  }
  if (typeof renderizarTudo === 'function'){
    var base = renderizarTudo;
    renderizarTudo = function(){
      if (migrar() && typeof salvarDados === 'function') salvarDados();
      return base.apply(this, arguments);
    };
  }
  if (typeof escolher === 'function'){
    var esc = escolher;
    escolher = function(el, nome){ return esc.call(this, el, nome === 'entrada' ? 'hoje' : nome); };
  }
})();
