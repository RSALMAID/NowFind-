/* ===== HOME GERAL - PARTE 1F: NAVEGAÇÃO LIMPA ===== */
  function limparBotoesAntigosHome(){
    var botaoHome = $('navHomeGeral');
    if (botaoHome){
      botaoHome.remove();
    }
    var botaoInicio = $('navInicioComp');
    if (botaoInicio){
      botaoInicio.remove();
    }
    document
      .querySelectorAll('nav button[data-view="home"]')
      .forEach(function(botao){
        botao.remove();
      });
  }

  function instalarRetornoPeloLogo(){
    var logo = document.querySelector('.lateral-logo');
    if (
      !logo ||
      logo.getAttribute('data-home-ligada') === '1'
    ){
      return;
    }
    logo.setAttribute('data-home-ligada', '1');
    logo.setAttribute('role', 'button');
    logo.setAttribute('tabindex', '0');
    logo.title = 'Voltar à Home';
    logo.addEventListener('click', abrirHomeGeral);
    logo.addEventListener('keydown', function(e){
      if (e.key === 'Enter' || e.key === ' '){
        e.preventDefault();
        abrirHomeGeral();
      }
    });
  }

  function criarBotoesVoltarHome(){
    if ($('btnVoltarHome')){
      return;
    }
    /* barra lateral (computador) */
    var logo = document.querySelector('.lateral-logo');
    if (logo){
      var botaoLateral = document.createElement('button');
      botaoLateral.id = 'btnVoltarHome';
      botaoLateral.type = 'button';
      botaoLateral.title = 'Voltar à Home';
      botaoLateral.innerHTML = '<span aria-hidden="true">‹</span> Voltar para a Home';
      botaoLateral.addEventListener('click', abrirHomeGeral);
      logo.insertAdjacentElement('afterend', botaoLateral);
    }
    /* cabeçalho (celular) */
    var marca = document.querySelector('header .marca');
    if (marca){
      var botaoTopo = document.createElement('button');
      botaoTopo.id = 'btnVoltarHomeTopo';
      botaoTopo.type = 'button';
      botaoTopo.className = 'btn-voltar-home-topo';
      botaoTopo.title = 'Voltar à Home';
      botaoTopo.textContent = '‹ Home';
      botaoTopo.addEventListener('click', abrirHomeGeral);
      marca.insertBefore(botaoTopo, marca.firstChild);
    }
  }

  limparBotoesAntigosHome();
  instalarRetornoPeloLogo();
  criarBotoesVoltarHome();
  /* ===== HOME GERAL - PARTE 1F - FIM ===== */
 