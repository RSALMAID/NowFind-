/* ===== AJUSTES 33 - CADASTRO POR CONVITE ===== */
(function () {
  var blocoNome = document.getElementById('blocoNome');
  var blocoConfirmar = document.getElementById('blocoConfirmar');
  if (!blocoNome || !blocoConfirmar || document.getElementById('blocoCodigo')) return;

  var bloco = document.createElement('div');
  bloco.id = 'blocoCodigo';
  bloco.className = 'oculto';
  var rotulo = document.createElement('label');
  rotulo.textContent = 'Código de convite (opcional)';
  rotulo.setAttribute('for', 'inCodigoConvite');
  var campo = document.createElement('input');
  campo.id = 'inCodigoConvite';
  campo.type = 'text';
  campo.placeholder = 'Deixe em branco se não tiver um código';
  campo.setAttribute('autocapitalize', 'off');
  campo.setAttribute('autocomplete', 'off');
  bloco.appendChild(rotulo);
  bloco.appendChild(campo);
  blocoConfirmar.parentNode.insertBefore(bloco, blocoConfirmar.nextSibling);

  function sincronizar() {
    bloco.classList.toggle('oculto', blocoNome.classList.contains('oculto'));
  }
  new MutationObserver(sincronizar).observe(blocoNome, { attributes: true, attributeFilter: ['class'] });
  sincronizar();

})();
/* ===== AJUSTES 33 - FIM ===== */
    