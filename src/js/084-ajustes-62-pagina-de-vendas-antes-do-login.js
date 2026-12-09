/* ===== AJUSTES 62 - PÁGINA DE VENDAS ANTES DO LOGIN ===== */
(function () {
  var corpo = document.documentElement;
  function ir(modo) {
    corpo.classList.remove('nf-land');
    window.scrollTo(0, 0);
    var t = document.getElementById('authTitulo');
    var emEntrar = !!t && t.textContent.trim() === 'Entrar';
    var troca = document.getElementById('btnTroca');
    if (troca && ((modo === 'cadastro' && emEntrar) || (modo === 'entrar' && !emEntrar))) troca.click();
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-lp]'), function (b) {
    b.addEventListener('click', function () { ir(b.getAttribute('data-lp')); });
  });
  var voltar = document.getElementById('lpVoltar');
  if (voltar) voltar.addEventListener('click', function () {
    corpo.classList.add('nf-land');
    window.scrollTo(0, 0);
  });
  /* identificação de quem mantém o serviço (rodapé), vinda de contato.js */
  var c = window.NOWFIND_CONTATO, r = document.getElementById('lpResp');
  if (c && r && c.responsavel && c.responsavel.indexOf('COLOQUE') < 0) {
    r.textContent = 'NowFind é mantido por ' + c.responsavel + (c.cidade && c.cidade.indexOf('COLOQUE') < 0 ? ', ' + c.cidade : '') +
      (c.email && c.email.indexOf('COLOQUE') < 0 ? ' · ' + c.email : '') + '.';
  }
})();
/* ===== AJUSTES 62 - FIM ===== */
