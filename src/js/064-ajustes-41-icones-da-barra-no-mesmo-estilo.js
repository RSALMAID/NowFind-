/* ===== AJUSTES 41 - ÍCONES DA BARRA NO MESMO ESTILO ===== */
(function () {
  if (document.getElementById('nfEstiloIcones')) return;
  var s = document.createElement('style');
  s.id = 'nfEstiloIcones';
  s.textContent =
    '.nf-ico-svg{display:inline-grid;place-items:center;line-height:0}' +
    '.nf-ico-svg svg{width:23px;height:23px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}' +
    '.semproj-topo .nf-ico-svg svg{width:18px;height:18px;vertical-align:-3px;margin-right:2px}';
  document.head.appendChild(s);

  var SVG = {
    tarefas: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="4" width="14" height="17" rx="2.6"/><path d="M9 4h6v3H9z"/><path d="M9 14l2 2 4-4"/></svg>',
    config: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    pessoal: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v9a1 1 0 0 0 1 1h4v-5h4v5h4a1 1 0 0 0 1-1v-9"/></svg>',
    profissional: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7"/><path d="M3 13h18"/></svg>',
    compartilhado: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8.5" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><circle cx="17" cy="9.5" r="2.4"/><path d="M16.5 14.6c2.6.1 4.5 1.9 4.5 4.4"/></svg>'
  };

  function trocar(el, svg) {
    if (!el || el.getAttribute('data-nf-svg') === '1') return;
    el.innerHTML = svg;
    el.classList.add('nf-ico-svg');
    el.setAttribute('data-nf-svg', '1');
  }
  function aplicar() {
    var nav = document.querySelector('nav');
    if (nav) {
      trocar(nav.querySelector('.btn-semproj .nf-emo'), SVG.tarefas);
      trocar(nav.querySelector('#btnConfigLateral .nf-emo'), SVG.config);
      nav.querySelectorAll('.amb-lateral button[data-amb]').forEach(function (b) {
        trocar(b.querySelector('.nf-emo'), SVG[b.getAttribute('data-amb')] || '');
      });
    }
    /* celular: o "Tarefas sem projeto" do topo */
    document.querySelectorAll('.btn-semproj.semproj-topo .sp-rot').forEach(function (r) {
      if (r.getAttribute('data-nf-svg') === '1') return;
      var t = r.textContent.replace(/^\S+\s+/, '');
      r.textContent = '';
      var ico = document.createElement('span');
      ico.className = 'nf-ico-svg';
      ico.innerHTML = SVG.tarefas;
      r.appendChild(ico);
      r.appendChild(document.createTextNode(' ' + t));
      r.setAttribute('data-nf-svg', '1');
    });
  }
  aplicar();
  var ocupado = false;
  new MutationObserver(function () {
    if (ocupado) return;
    ocupado = true;
    setTimeout(function () { aplicar(); ocupado = false; }, 80);
  }).observe(document.querySelector('nav'), { childList: true, subtree: true });
})();
/* ===== AJUSTES 41 - FIM ===== */
