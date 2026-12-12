/* ===== AJUSTES 22 - BARRA SUPERIOR ===== */
  (function(){
    if (!document.getElementById('barraApp')){
      var barra = document.createElement('div');
      barra.id = 'barraApp';
      barra.innerHTML =
        '<span class="barra-logo">N</span>' +
        '<span class="barra-nome">NowFind</span>' +
        '<span class="barra-frase">Tire da cabeça. Coloque em movimento.</span>';
      document.body.appendChild(barra);
    }

    function ajustarTopo(){
      var home = document.getElementById('view-home');
      var naHome = Boolean(home && home.offsetParent !== null);
      if (document.body.classList.contains('na-home') !== naHome) document.body.classList.toggle('na-home', naHome);

      var botoes = Array.prototype.slice.call(
        document.querySelectorAll('header button')
      ).filter(function(b){
        return !b.classList.contains('avatar') &&
          b.id !== 'btnVoltarHomeTopo' &&
          !b.closest('.marca');
      });

      var achou = false;
      botoes.forEach(function(b){
        var rotulo = (b.textContent || '') + ' ' +
          (b.title || '') + ' ' +
          (b.getAttribute('aria-label') || '');
        if (rotulo.indexOf('⚙') > -1 || /config/i.test(rotulo)){
          if (!b.classList.contains('btn-cfg-topo')) b.classList.add('btn-cfg-topo');
          achou = true;
        }
      });
      if (!achou){
        botoes.forEach(function(b){
          if (!b.classList.contains('btn-cfg-topo')) b.classList.add('btn-cfg-topo');
        });
      }
    }

    ajustarTopo();
    document.addEventListener('nf:tela', ajustarTopo);
  })();
  /* ===== AJUSTES 22 - FIM ===== */
      