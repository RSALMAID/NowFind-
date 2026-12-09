/* ===== AJUSTES 24 - BARRA PRETA FOSCA ===== */
  (function(){
    var barra = document.getElementById('barraApp');
    if (!barra) return;
    barra.innerHTML =
      '<span class="barra-logo">N</span>' +
      '<span class="barra-nome">NowFind</span>' +
      '<span class="barra-sep"></span>' +
      '<button type="button" class="barra-inicio" id="barraInicio" title="Voltar ao Início" aria-label="Início">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true">' +
          '<path d="M3 11.5 12 4l9 7.5"></path>' +
          '<path d="M5 10v9a1 1 0 0 0 1 1h4v-5h4v5h4a1 1 0 0 0 1-1v-9"></path>' +
        '</svg>' +
        '<span>Início</span>' +
      '</button>' +
      '<span class="barra-frase">Tire da cabeça. Coloque em movimento.</span>';
    var botao = document.getElementById('barraInicio');
    if (botao){
      botao.addEventListener('click', function(){
        if (typeof abrirHomeGeral === 'function') abrirHomeGeral();
      });
    }
    var meta = document.querySelector('meta[name="theme-color"]');
    if (!meta){
      meta = document.createElement('meta');
      meta.setAttribute('name', 'theme-color');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', '#153A4C');
  })();
  /* ===== AJUSTES 24 - FIM ===== */
      