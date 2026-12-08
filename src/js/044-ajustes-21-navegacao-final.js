/* ===== AJUSTES 21 - NAVEGAÇÃO FINAL ===== */
  (function(){
    /* remove versões anteriores e o botão de configuração flutuante */
    ['btnVoltarHome','btnVoltarHomeTopo','btnConfigGlobal'].forEach(function(id){
      var antigo = $(id);
      if (antigo) antigo.remove();
    });
    /* logo da barra continua voltando ao Início */
    var logo = document.querySelector('nav .lateral-logo');
    if (logo){
      logo.title = 'Voltar ao Início';
      var botaoLateral = document.createElement('button');
      botaoLateral.id = 'btnVoltarHome';
      botaoLateral.type = 'button';
      botaoLateral.title = 'Voltar ao Início';
      botaoLateral.innerHTML =
        '<span class="voltar-ico">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true">' +
            '<path d="M19 12H5M11 6l-6 6 6 6"></path>' +
          '</svg>' +
        '</span>' +
        '<span class="voltar-rot">Voltar ao Início</span>';
      botaoLateral.addEventListener('click', abrirHomeGeral);
      logo.insertAdjacentElement('afterend', botaoLateral);
      /* ordem da barra: logo, Voltar ao Início, menu, Tarefas sem projeto */
      logo.style.order = '-2';
      botaoLateral.style.order = '-1';
    }
    var semProjeto = document.querySelector('nav .btn-semproj.semproj-lat');
    if (semProjeto){
      semProjeto.style.order = '0';
    }
    /* celular: botão no cabeçalho */
    var marca = document.querySelector('header .marca');
    if (marca){
      var botaoTopo = document.createElement('button');
      botaoTopo.id = 'btnVoltarHomeTopo';
      botaoTopo.type = 'button';
      botaoTopo.className = 'btn-voltar-home-topo';
      botaoTopo.title = 'Voltar ao Início';
      botaoTopo.textContent = '‹ Início';
      botaoTopo.addEventListener('click', abrirHomeGeral);
      marca.insertBefore(botaoTopo, marca.firstChild);
    }
  })();
  /* ===== AJUSTES 21 - FIM ===== */
    