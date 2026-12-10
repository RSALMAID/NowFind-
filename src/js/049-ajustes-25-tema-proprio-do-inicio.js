/* ===== AJUSTES 25 - TEMA PRÓPRIO DO INÍCIO ===== */
  (function(){
    var telaHome = document.getElementById('view-home');
    if (!telaHome) return;

    function inicioAberto(){
      return !telaHome.classList.contains('oculto');
    }

    /* o Início passa a ter uma configuração própria, chamada "home" */
    var ambienteAtualBase = ambienteAtual;
    ambienteAtual = function(){
      return inicioAberto() ? 'home' : ambienteAtualBase();
    };

    var aplicarConfigBase = aplicarConfig;
    aplicarConfig = function(){
      var noInicio = inicioAberto();
      if (noInicio){
        dados.configs = dados.configs || {};
        if (!dados.configs.home){
          dados.configs.home = {
            acento: 'noite',
            tema: 'noite',
            estilo: 'cartao',
            acabamento: 'liso',
            fonte: 'padrao'
          };
        }
      }
      aplicarConfigBase();
      /* aplicarConfig reescreve body.className: devolve a marca do Início */
      if (document.body.classList.contains('home-aberta') !== noInicio) document.body.classList.toggle('home-aberta', noInicio);
      if (document.body.classList.contains('na-home') !== noInicio) document.body.classList.toggle('na-home', noInicio);
      /* barra do app instalado continua preta */
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', '#153A4C');
    };

    /* ao entrar ou sair do Início, aplica o tema certo */
    var ultimo = inicioAberto();
    new MutationObserver(function(){
      var agora = inicioAberto();
      if (agora === ultimo) return;
      ultimo = agora;
      aplicarConfig();
    }).observe(telaHome, { attributes: true, attributeFilter: ['class'] });
  })();
  /* ===== AJUSTES 25 - FIM ===== */
      