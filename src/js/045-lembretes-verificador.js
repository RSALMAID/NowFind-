/* ===== LEMBRETES - VERIFICADOR ===== */
  (function(){
    var CHAVE_VISTOS = 'nowfind_lembretes_vistos';
    var cacheEventos = [];
    var vistos = {};
    var adiados = {};
    var timer;
    try {
      vistos = JSON.parse(localStorage.getItem(CHAVE_VISTOS) || '{}') || {};
    } catch(e){
      vistos = {};
    }

    function salvarVistos(){
      var limite = Date.now() - 3 * 86400000;
      Object.keys(vistos).forEach(function(k){
        if (vistos[k] < limite) delete vistos[k];
      });
      try {
        localStorage.setItem(CHAVE_VISTOS, JSON.stringify(vistos));
      } catch(e){}
    }

    function textoFaltam(min){
      if (min < 60) return min + ' min';
      if (min < 1440){
        var h = Math.floor(min / 60);
        var m = min % 60;
        return h + ' h' + (m ? ' ' + m + ' min' : '');
      }
      var d = Math.round(min / 1440);
      return d + (d === 1 ? ' dia' : ' dias');
    }

    function listaEventos(){
      var mapa = {};
      var fontes = [cacheEventos];
      if (typeof homeEventos !== 'undefined' && homeEventos){
        fontes.push(homeEventos);
      }
      fontes.forEach(function(lista){
        lista.forEach(function(ev){
          if (ev && ev.id){
            mapa[ev.id + '|' + ev.inicio] = ev;
          }
        });
      });
      return Object.keys(mapa).map(function(k){
        return mapa[k];
      });
    }

    /* abre qualquer evento do mesmo jeito que a agenda, seja meu, da equipe ou de fora */
    function abrirEvento(ev){
      if (!eventoHomePorId(ev.id)) homeEventos.push(ev);
      criarItemAgendaHome(ev).click();
    }
    function area(){
      var a = $('homeLembretes'), onde = nfOndeAvisar();
      if (a.parentNode !== onde) onde.appendChild(a); /* com uma janela aberta, o lembrete aparece por cima dela */
      return a;
    }
    /* um na tela do celular e dois na do computador bastam: os outros aparecem conforme esses saem.
       Sem resposta em 30 segundos, o lembrete sai da frente dos botões e passa a contar no sino. */
    var perdidos = {};
    function recolher(card){
      if (!card.isConnected) return;
      if (document.visibilityState !== 'visible') return setTimeout(recolher, 30000, card);
      perdidos[card.dataset.evento] = 1; card.remove(); contarFila();
      if (window.nfPintarSino) nfPintarSino();
    }
    function contarFila(){
      var a = $('homeLembretes'), cabem = window.matchMedia('(min-width:700px)').matches ? 2 : 1, cards = a.querySelectorAll('.home-lembrete'), n = cards.length - cabem;
      cards.forEach(function(c, i){ if (i < cabem && !c.dataset.contando){ c.dataset.contando = '1'; setTimeout(recolher, 30000, c); } });
      var mais = a.querySelector('.home-lembrete-mais');
      if (n < 1){ if (mais) mais.remove(); return; }
      if (!mais){ mais = el('p', 'home-lembrete-mais'); }
      mais.textContent = n === 1 ? 'Mais 1 lembrete' : 'Mais ' + n + ' lembretes'; a.appendChild(mais);
    }

    function mostrarLembrete(ev, chave){
      var lugar = area();
      if (lugar.querySelector('[data-chave="' + CSS.escape(chave) + '"]')) return;

      vistos[chave] = Date.now();
      salvarVistos();

      var inicio = new Date(ev.inicio);
      var minutos = Math.round((inicio.getTime() - Date.now()) / 60000);
      var hora = homeFormatarHora(ev.inicio);
      var quando = Number(ev.dia_inteiro) ? 'Dia inteiro' : minutos > 0 ? hora + ', em ' + textoFaltam(minutos) : minutos === 0 ? 'Agora' : 'Começou às ' + hora;
      if (ev.local) quando += ', ' + ev.local;

      var card = el('div', 'home-lembrete ' + (ev.tipo === 'profissional' ? 'profissional' : 'pessoal'));
      card.setAttribute('role', 'alert');
      card.setAttribute('data-chave', chave);
      card.dataset.evento = ev.id + '|' + ev.inicio;
      function sair(){ card.remove(); contarFila(); }
      function botao(texto, fazer, classe, nome){
        var b = el('button', classe || '', texto); b.type = 'button'; if (nome) b.setAttribute('aria-label', nome);
        b.addEventListener('click', function(){ sair(); if (fazer) fazer(); }); return b;
      }
      var tx = el('div', 'home-lembrete-tx'), acoes = el('div', 'home-lembrete-acoes'), x = botao('', null, 'home-lembrete-x', 'Fechar lembrete');
      x.appendChild(NFConfig.icone('fechar'));
      tx.append(el('b', null, ev.titulo || 'Evento'), el('span', null, quando));
      acoes.append(
        botao('Lembrar em 5 min', function(){ adiados[chave] = Date.now() + 5 * 60000; verificar(); }),
        botao('Abrir', function(){ document.querySelectorAll('dialog[open]').forEach(function(d){ d.close(); }); abrirEvento(ev); }));
      card.append(tx, x, acoes);
      /* arrastar para o lado dispensa, como nos avisos do aparelho */
      var de = null;
      card.addEventListener('pointerdown', function(e){ if (e.target.closest('button')) return; de = e.clientX; try { card.setPointerCapture(e.pointerId); } catch(x2){} });
      card.addEventListener('pointermove', function(e){ if (de === null) return; card.style.transform = 'translateX(' + (e.clientX - de) + 'px)'; card.style.opacity = String(Math.max(0.3, 1 - Math.abs(e.clientX - de) / 320)); });
      ['pointerup', 'pointercancel'].forEach(function(t){ card.addEventListener(t, function(e){
        if (de === null) return;
        var foi = t === 'pointerup' && Math.abs(e.clientX - de) > 90; de = null;
        if (foi) sair(); else card.style.transform = card.style.opacity = '';
      }); });
      lugar.insertBefore(card, lugar.querySelector('.home-lembrete-mais'));
      contarFila();

      try {
        if (window.NowFindCelular) window.NowFindCelular.tocar();
        if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
      } catch(e){}
      try {
        if (
          !(window.NowFindCelular && window.NowFindCelular.estado().ativo && window.NowFindCelular.estado().eventos) &&
          'Notification' in window &&
          Notification.permission === 'granted'
        ){
          /* no celular (app na tela de início) "new Notification" não existe: o aviso sai pelo service worker */
          var opcoes = { body: quando, icon: '/icon-192.png', badge: '/icon-192.png', tag: 'lembrete-' + chave, vibrate: [200, 100, 200] };
          if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) {
            navigator.serviceWorker.getRegistration().then(function (reg) {
              if (reg && reg.showNotification) return reg.showNotification(ev.titulo || 'Lembrete', opcoes);
              try { new Notification(ev.titulo || 'Lembrete', opcoes); } catch (e2) {}
            }).catch(function () {});
          } else {
            new Notification(ev.titulo || 'Lembrete', opcoes);
          }
        }
      } catch(e){}
    }

    function verificar(){
      clearTimeout(timer);
      if (!tokenAtual() || !usuario || document.visibilityState !== 'visible') return;
      var agora = Date.now();
      var proximo = agora + 60000;
      listaEventos().forEach(function(ev){
        if (
          ev.lembrete_minutos === null ||
          ev.lembrete_minutos === undefined ||
          ev.lembrete_minutos === ''
        ){
          return;
        }
        var inicio = new Date(ev.inicio).getTime();
        var fim = new Date(ev.fim).getTime();
        var antes = Number(ev.lembrete_minutos);
        if (isNaN(inicio) || isNaN(antes)) return;
        if (isNaN(fim) || fim < inicio) fim = inicio;
        var chave = ev.id + '|' + ev.inicio + '|' + antes;
        var disparo = inicio - antes * 60000;

        if (adiados[chave]){
          if (adiados[chave] > agora) proximo = Math.min(proximo, adiados[chave]);
          if (agora >= adiados[chave] && agora < fim){
            delete adiados[chave];
            mostrarLembrete(ev, chave);
          }
          return;
        }
        if (vistos[chave]) return;
        if (disparo > agora) proximo = Math.min(proximo, disparo);
        if (agora >= disparo && agora < fim){
          mostrarLembrete(ev, chave);
        }
      });
      timer = setTimeout(verificar, Math.max(1, proximo - Date.now()));
    }

    async function carregar(){
      if (
        !tokenAtual() ||
        typeof usuario === 'undefined' ||
        !usuario
      ){
        return;
      }
      var de = new Date(Date.now() - 12 * 3600000);
      var ate = new Date(Date.now() + 35 * 86400000);
      try {
        var r = await apiEventosHome(
          '?inicio=' + encodeURIComponent(de.toISOString()) +
          '&fim=' + encodeURIComponent(ate.toISOString()),
          'GET'
        );
        if (r.dados && r.dados.ok){
          cacheEventos = r.dados.eventos || [];
        }
      } catch(e){}
      verificar();
    }

    /* os compromissos de hoje e da semana também aparecem na central do sino */
    nfFontesDeAviso.push({ itens: function(){
      var agora = Date.now(), hoje = homeDataLocalISO(new Date());
      return listaEventos().filter(function(ev){
        return new Date(ev.fim || ev.inicio).getTime() > agora && new Date(ev.inicio).getTime() < agora + 7 * 86400000;
      }).map(function(ev){
        var ini = new Date(ev.inicio), dia = homeDataLocalISO(ini), eHoje = dia <= hoje, todo = Number(ev.dia_inteiro);
        var quando = eHoje ? '' : nfDiaCurto(ini) + ', ';
        quando += todo ? 'dia inteiro' : eHoje && ini.getTime() <= agora ? 'Agora, até ' + homeFormatarHora(ev.fim) : homeFormatarHora(ev.inicio) + ' às ' + homeFormatarHora(ev.fim);
        return { grupo: eHoje ? 'Hoje' : 'Próximos dias', chave: 'evento|' + ev.id + '|' + ev.inicio, conta: !!perdidos[ev.id + '|' + ev.inicio], ordem: ini.getTime(), icone: 'agendas',
          titulo: ev.titulo || 'Evento', sub: quando.charAt(0).toUpperCase() + quando.slice(1) + (ev.local ? ', ' + ev.local : ''), abrir: function(){ abrirEvento(ev); } };
      });
    } });

    /* depois de salvar ou carregar eventos na Início, verifica na hora */
    var carregarEventosHomeBase = carregarEventosHome;
    carregarEventosHome = async function(){
      await carregarEventosHomeBase.apply(this, arguments);
      verificar();
    };

    document.addEventListener('visibilitychange', verificar);
    window.addEventListener('pageshow', verificar);
    nfAgendarConsulta(carregar, 600000, function(){ return !!usuario; });
  })();
  /* ===== LEMBRETES - FIM ===== */
    