/* =========================================================
   TIPO PESSOAL OU PROFISSIONAL
   ========================================================= */

function selecionarTipoEventoHome(tipo){

  homeEventoTipoSelecionado =
    tipo === 'profissional'
      ? 'profissional'
      : 'pessoal';

  var modal = $('modalEventoHome');
  var selecionado = homeEventoTipoSelecionado;
  modal.style.setProperty('--azul', 'var(--evento-' + selecionado + ')');
  modal.style.setProperty('--sobre-destaque', 'var(--texto-evento-' + selecionado + ')');
  modal.querySelectorAll('[data-evento-tipo]').forEach(function(botao){
    var ativo = botao.dataset.eventoTipo === selecionado;
    botao.classList.toggle('sel', ativo);
    botao.setAttribute('aria-pressed', String(ativo));
  });
}
