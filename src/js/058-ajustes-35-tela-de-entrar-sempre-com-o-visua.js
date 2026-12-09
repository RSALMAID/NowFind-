/* ===== AJUSTES 35 - TELA DE ENTRAR SEMPRE COM O VISUAL PADRÃO ===== */
(function () {
  if (document.getElementById('nfEstiloAuth')) return;
  var s = document.createElement('style');
  s.id = 'nfEstiloAuth';
  s.textContent = [
    '#auth{--azul:#153A4C;--azul2:#00638E;--on-acento:#fff;',
    '--grad-acento:linear-gradient(135deg,#153A4C,#00638E);',
    '--tx:#153A4C;--texto:#494949;--card:#fff;--borda:#DDDDE8;--linha:#E7E7EE;color:#153A4C}',
    '#auth .cartao,#auth .cartao h2,#auth .cartao label{color:#153A4C}',
    '#auth .cartao p,#auth .cartao .troca{color:#494949}',
    '#auth .cartao input{background:#fff;color:#153A4C;border-color:#C9D0D5}',
    '#auth .cartao input::placeholder{color:#8A8FA8}'
  ].join('\n');
  document.head.appendChild(s);
})();
/* ===== AJUSTES 35 - FIM ===== */
    