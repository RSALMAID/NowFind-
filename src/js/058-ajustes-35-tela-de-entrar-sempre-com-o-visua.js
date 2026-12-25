/* ===== AJUSTES 35 - TELA DE ENTRAR SEMPRE COM O VISUAL PADRÃO ===== */
(function () {
  if (document.getElementById('nfEstiloAuth')) return;
  var s = document.createElement('style');
  s.id = 'nfEstiloAuth';
  s.textContent = [
    '#auth{--azul:#153A4C;--azul2:#00638E;--on-acento:#fff;',
    '--grad-acento:linear-gradient(135deg,#153A4C,#00638E);',
    '--tx:#153A4C;--texto:#494949;--card:#fff;--borda:#DDDDE8;--linha:#E7E7EE;color:#153A4C}',
    '#auth .cartao,#auth .cartao h2,#auth .cartao label{color:#0C1230}',
    '#auth .cartao p,#auth .cartao .troca{color:#48507A}',
    '#auth .cartao input{background:#fff;color:#0C1230;border-color:#CDD4F2}',
    '#auth .cartao input::placeholder{color:#6B7396;opacity:1}'
  ].join('\n');
  document.head.appendChild(s);
})();
/* ===== AJUSTES 35 - FIM ===== */
    