/* Botão de ver a senha (o olho) nos campos de senha do app, do Study, da Library e da tela Permitir.
   Os campos que já estão na página ganham o botão sozinhos; os criados depois chamam verSenha(campo).
   Quando o campo sai da tela (entrou, trocou de formulário, fechou a janela), a senha volta a ficar escondida. */
(function () {
  window.verSenha = function (campo) {
    if (campo.dataset.olho) return;
    campo.dataset.olho = '1';
    var caixa = document.createElement('span'), b = document.createElement('button'), rotulo = campo.closest('label');
    /* dentro de um rótulo, o nome do botão não pode se misturar ao nome do campo */
    if (rotulo && !campo.hasAttribute('aria-label')) campo.setAttribute('aria-label', rotulo.textContent.trim());
    /* visível, a senha vira texto comum: sem maiúscula automática nem corretor, que a enviaria para fora */
    campo.setAttribute('autocapitalize', 'none'); campo.setAttribute('autocorrect', 'off'); campo.spellcheck = false;
    caixa.style.cssText = 'display:grid;position:relative;margin:' + getComputedStyle(campo).margin;
    campo.style.margin = '0'; campo.style.paddingRight = '52px';
    b.type = 'button';
    b.style.cssText = 'position:absolute;top:0;right:2px;bottom:0;display:grid;place-items:center;width:48px;height:auto;min-height:0;margin:0;padding:0;border:0;border-radius:12px;background:none;box-shadow:none;color:inherit;opacity:.78;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent';
    b.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path d="M4 4l16 16"/></svg>';
    campo.parentNode.insertBefore(caixa, campo); caixa.appendChild(campo); caixa.appendChild(b);
    function mostrar(v) {
      var a = campo.selectionStart, z = campo.selectionEnd;
      campo.type = v ? 'text' : 'password';
      if (document.activeElement === campo) campo.setSelectionRange(a, z); /* alguns navegadores levam o cursor para o começo */
      b.title = v ? 'Ocultar a senha' : 'Mostrar a senha'; b.setAttribute('aria-label', b.title);
      b.querySelector('path:last-child').style.display = v ? '' : 'none';
    }
    b.addEventListener('mousedown', function (e) { e.preventDefault(); }); /* o campo continua ativo e o teclado, aberto */
    b.addEventListener('click', function () { mostrar(campo.type === 'password'); });
    if (window.IntersectionObserver) new IntersectionObserver(function (l) { if (campo.type === 'text' && !l[l.length - 1].isIntersecting) mostrar(false); }).observe(campo);
    mostrar(false);
  };
  /* o Edge já desenha um olho próprio: sem isto apareceriam dois. No campo que o navegador preenche sozinho,
     ele troca a cor do fundo, e o olho acompanha a cor do texto que ele usa */
  try { var f = new CSSStyleSheet(); f.replaceSync('input::-ms-reveal{display:none}[data-olho]:autofill+button{color:fieldtext!important}'); document.adoptedStyleSheets = document.adoptedStyleSheets.concat(f); } catch (e) {}
  document.querySelectorAll('input[type=password]').forEach(function (c) { window.verSenha(c); });
})();
