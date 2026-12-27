/* ===== AJUSTES 35 - TELA DE ENTRAR SEMPRE COM O VISUAL PADRÃO ===== */
(function () {
  if (document.getElementById('nfEstiloAuth')) return;
  var s = document.createElement('style');
  s.id = 'nfEstiloAuth';
  s.textContent = [
    '#auth{--azul:#0E1529;--azul2:#4F5FFF;--on-acento:#06121F;',
    '--grad-acento:linear-gradient(135deg,#22D3EE,#22D3EE);',
    '--tx:#F2F5FF;--texto:#F2F5FF;--card:#0E1529;--borda:rgba(152,170,235,.32);--linha:rgba(152,170,235,.17);color:#F2F5FF}',
    '#auth .cartao,#auth .cartao h2{color:#F2F5FF}',
    '#auth .cartao label{color:#DCE3F8}',
    '#auth .cartao p:not(.auth-logo),#auth .cartao .troca{color:#A8B2D1}',
    '#auth .cartao input:not([type=checkbox]){background:#080D1C;color:#F2F5FF;border-color:rgba(152,170,235,.32)}',
    '#auth .cartao input::placeholder{color:#7F8CB3;opacity:1}'
  ].join('\n');
  document.head.appendChild(s);
})();
/* ===== AJUSTES 35 - FIM ===== */
    