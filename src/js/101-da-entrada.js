/* ===== O QUE FOI ESCRITO NA PÁGINA DE ENTRADA já abre pronto para salvar =====
   O texto fica só neste aparelho e é apagado assim que o app abre. A pessoa confere e salva. */
(function () {
  var CHAVE = 'nowfind_da_entrada';
  function pegar() {
    try {
      var g = JSON.parse(localStorage.getItem(CHAVE) || 'null');
      if (!g || g.app !== 'nowfind') return null;
      localStorage.removeItem(CHAVE);
      return Date.now() - Number(g.em) < 864e5 && typeof g.titulo === 'string' && g.titulo.trim() ? g : null;
    } catch (e) { return null; }
  }
  function entregar() {
    if (!usuario) return;
    var g = pegar();
    if (!g) return;
    var dia = Number(g.dia) ? new Date(Number(g.dia)) : null, titulo = g.titulo.trim().slice(0, 200);
    if (g.tipo === 'evento' && typeof NFV !== 'undefined' && NFV.abrirModalEvento) {
      NFV.abrirModalEvento({
        dia: dia || new Date(), minutos: g.minutos == null ? null : Number(g.minutos), titulo: titulo, destinoId: 'principal',
        destinos: [{ id: 'principal', rotulo: 'Calendário principal', kind: 'pessoal', tipo: 'pessoal', projetoId: '', ambiente: 'pessoal' }],
        aoSalvar: function () { if (typeof carregarEventosHome === 'function') carregarEventosHome(); }
      });
      return;
    }
    abrirCaptura();
    $('txtCaptura').value = titulo;
    if (dia) $('capPrazo').value = dia.getFullYear() + '-' + String(dia.getMonth() + 1).padStart(2, '0') + '-' + String(dia.getDate()).padStart(2, '0');
  }
  /* na tela de entrar, o robô diz o que está segurando para a pessoa */
  function falar() {
    var f = $('authFala'), g = null;
    if (!f) return;
    try { g = JSON.parse(localStorage.getItem(CHAVE) || 'null'); } catch (e) {}
    var t = g && g.app === 'nowfind' && Date.now() - Number(g.em) < 864e5 && typeof g.titulo === 'string' ? g.titulo.trim() : '';
    if (t.length > 40) t = t.slice(0, 38).replace(/\s+\S*$/, '') + '…';
    f.textContent = t ? 'Estou segurando “' + t + '”. ' + (modoCadastro ? 'Crie a conta e eu guardo.' : 'Entre e eu guardo.') : modoCadastro ? 'Crie a conta e já começamos a arrumar.' : 'Que bom ver você de volta.';
  }
  var trocarAntes = trocarModo;
  trocarModo = function () { trocarAntes.apply(this, arguments); falar(); };
  new MutationObserver(falar).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  falar();
  var abrirAntes = abrirApp;
  abrirApp = function () { abrirAntes.apply(this, arguments); setTimeout(entregar, 900); };
  if (usuario) setTimeout(entregar, 1500);
})();
