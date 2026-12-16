/* Mesma proporção em qualquer monitor: o miolo da tela inicial cresce junto com a largura
   da janela, para um monitor grande não mostrar tudo miúdo e um menor não ficar apertado.
   Referência: 80% numa janela de 1520px (notebook com escala de 125%). */
(function(){
  function ajustar(){
    var w = window.innerWidth || document.documentElement.clientWidth;
    var e = Math.min(1.1, Math.max(0.8, 0.8 * w / 1520));
    document.documentElement.style.setProperty('--nf-escala', e.toFixed(3));
  }
  ajustar();
  window.addEventListener('resize', ajustar);
})();
