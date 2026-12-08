/* =========================================================
   LIGAÇÕES DE NAVEGAÇÃO
   ========================================================= */

$('btnMesAnterior')
  .addEventListener(
    'click',
    mesAnteriorHome
  );

$('btnMesSeguinte')
  .addEventListener(
    'click',
    mesSeguinteHome
  );

$('btnMesAtual')
  .addEventListener(
    'click',
    voltarHojeHome
  );

$('btnConfigHome')
  .addEventListener(
    'click',
    function(){

      if ($('btnConfig')){
        $('btnConfig').click();
        return;
      }

      if ($('modalConfig')){
        aplicarConfig();
        mostrar('modalConfig');
      }

    }
  );

$('btnNovoEventoHome')
  .addEventListener(
    'click',
    function(){

      abrirNovoEventoHome(
        homeDataSelecionada
      );

    }
  );

$('btnEventoAgenda')
  .addEventListener(
    'click',
    function(){

      abrirNovoEventoHome(
        homeDataSelecionada
      );

    }
  );

document
  .querySelectorAll(
    '[data-cal-filtro]'
  )
  .forEach(function(botao){

    botao.addEventListener(
      'click',
      function(){

        aplicarFiltroCalendarioHome(
          botao.getAttribute(
            'data-cal-filtro'
          )
        );

      }
    );

  });

document
  .querySelectorAll(
    '[data-evento-tipo]'
  )
  .forEach(function(botao){

    botao.addEventListener(
      'click',
      function(){

        selecionarTipoEventoHome(
          botao.getAttribute(
            'data-evento-tipo'
          )
        );

      }
    );

  });

document
  .querySelectorAll(
    '[data-home-ambiente]'
  )
  .forEach(function(botao){

    botao.addEventListener(
      'click',
      function(){

        abrirAmbientePelaHome(
          botao.getAttribute(
            'data-home-ambiente'
          )
        );

      }
    );

  });

$('eventoHomeDiaInteiro')
  .addEventListener(
    'change',
    atualizarCamposDiaInteiroHome
  );

$('eventoHomeLembrete')
  .addEventListener(
    'change',
    atualizarLembretePersonalizadoHome
  );

$('eventoHomeRepeticao')
  .addEventListener(
    'change',
    atualizarRepeticaoPersonalizadaHome
  );

$('btnFecharEventoHome')
  .addEventListener(
    'click',
    fecharEventoHome
  );

$('modalEventoHome')
  .addEventListener(
    'click',
    function(e){

      if (
        e.target ===
        $('modalEventoHome')
      ){
        fecharEventoHome();
      }

    }
  );

/* ===== HOME GERAL - PARTE 1C - FIM ===== */  
  