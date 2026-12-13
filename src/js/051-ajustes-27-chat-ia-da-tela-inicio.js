/* ===== AJUSTES 27 - CHAT IA DA TELA INÍCIO ===== */
  (function(){
    var lista = document.getElementById('homeChatMensagens');
    if (
      !lista ||
      !document.getElementById('homeChatEntrada') ||
      !document.getElementById('btnEnviarChatHome')
    ){
      return;
    }

    /* remove ouvintes antigos, clonando os elementos */
    ['homeChatEntrada', 'btnEnviarChatHome', 'btnLimparChatHome']
      .forEach(function(id){
        var antigo = document.getElementById(id);
        if (antigo && antigo.parentNode){
          antigo.parentNode.replaceChild(antigo.cloneNode(true), antigo);
        }
      });
    var campo = document.getElementById('homeChatEntrada');
    var botao = document.getElementById('btnEnviarChatHome');
    var limpar = document.getElementById('btnLimparChatHome');

    var historico = [];
    var ocupado = false;

    function urlIA(){
      var base = String(
        typeof URL_EVENTOS_HOME !== 'undefined' ? URL_EVENTOS_HOME : ''
      );
      var i = base.indexOf('/api/conta');
      base = i >= 0 ? base.substring(0, i) : base.replace(/\/+$/, '');
      return base + '/api/conta/ia';
    }

    function nomeModelo(m){
      m = String(m || '').toLowerCase();
      if (m.indexOf('kimi') > -1) return 'KIMI K2.6';
      if (m.indexOf('gpt-oss') > -1) return 'GPT-OSS 120B';
      if (m.indexOf('gemma') > -1) return 'GEMMA 4';
      if (m.indexOf('llama') > -1) return 'LLAMA 3.3';
      return m.toUpperCase();
    }

function escreverTexto(alvo, texto){
  alvo.textContent = '';

  function adicionarComLinks(destino, conteudo, negrito){
    var partes = String(conteudo || '').split(
      /(https?:\/\/[^\s<>"']+)/g
    );

    partes.forEach(function(parte){
      if (!parte) return;

      if (/^https?:\/\//i.test(parte)){
        var url = parte.replace(/[.,;!?]+$/, '');

        try {
          var link = document.createElement('a');
          link.href = new URL(url).href;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          link.textContent = url;
          link.style.color = '#60a5fa';
          link.style.textDecoration = 'underline';
          link.style.overflowWrap = 'anywhere';

          destino.appendChild(link);

          if (url.length < parte.length){
            destino.appendChild(
              document.createTextNode(parte.slice(url.length))
            );
          }
        } catch(e){
          destino.appendChild(
            document.createTextNode(parte)
          );
        }
      } else if (negrito){
        var forte = document.createElement('strong');
        forte.textContent = parte;
        destino.appendChild(forte);
      } else {
        destino.appendChild(
          document.createTextNode(parte)
        );
      }
    });
  }

  String(texto || '').split('\n').forEach(function(linha){
    var l = linha.trim();
    var bloco = document.createElement('div');

    if (!l){
      bloco.className = 'chat-esp';
      alvo.appendChild(bloco);
      return;
    }

    var titulo = /^#{1,4}\s+/.test(l);
    l = l.replace(/^#{1,4}\s+/, '');

    if (/^[-•*]\s+/.test(l)){
      l = l.replace(/^[-•*]\s+/, '');
      bloco.className = 'chat-item';
    }

    l.split(/\*\*(.+?)\*\*/).forEach(function(parte, i){
      if (!parte) return;
      adicionarComLinks(bloco, parte, i % 2 === 1 || titulo);
    });

    alvo.appendChild(bloco);
  });
}
    function adicionar(papel, texto, modelo, erro){
      var msg = document.createElement('div');
      msg.className = 'chat-msg ' + (papel === 'usuario' ? 'usuario' : 'ia');
      var avatar = document.createElement('span');
      avatar.className = 'chat-avatar';
      avatar.textContent = papel === 'usuario'
        ? String(
            (typeof usuario !== 'undefined' && usuario && usuario.nome) || 'U'
          ).charAt(0).toUpperCase()
        : '';
      if (papel !== 'usuario') { avatar.classList.add('nf-robo', erro ? 'nf-robo-parado' : 'nf-robo-encontrei'); avatar.setAttribute('aria-hidden','true'); }
      var balao = document.createElement('div');
      balao.className = 'chat-balao' + (erro ? ' chat-erro' : '');
      escreverTexto(balao, texto);
      if (modelo){
        var rotulo = document.createElement('div');
        rotulo.className = 'chat-modelo';
        rotulo.textContent = nomeModelo(modelo);
        balao.appendChild(rotulo);
      }
      msg.appendChild(avatar);
      msg.appendChild(balao);
      lista.appendChild(msg);
      lista.scrollTop = lista.scrollHeight;
      return msg;
    }

    function adicionarPensando(){
      var msg = document.createElement('div');
      msg.className = 'chat-msg ia';
      var avatar = document.createElement('span');
      avatar.className = 'chat-avatar';
      avatar.classList.add('nf-robo','nf-robo-pensando');
      avatar.setAttribute('aria-hidden','true');
      var balao = document.createElement('div');
      balao.className = 'chat-balao chat-pensando';
      balao.innerHTML = '<span></span><span></span><span></span>';
      msg.appendChild(avatar);
      msg.appendChild(balao);
      lista.appendChild(msg);
      lista.scrollTop = lista.scrollHeight;
      return msg;
    }

    async function enviar(texto){
      texto = String(texto || '').trim();
      if (!texto || ocupado) return;
      if (typeof tokenAtual !== 'function' || !tokenAtual()){
        adicionar('ia', 'Entre na sua conta para usar a IA.', null, true);
        return;
      }
      ocupado = true;
      botao.disabled = true;
      campo.value = '';
      var anteriores = historico.slice(-10);
      adicionar('usuario', texto);
      historico.push({ papel: 'usuario', texto: texto });
      var pensando = adicionarPensando();
      try {
        var r = await fetch(urlIA() + '/chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + tokenAtual()
          },
          body: JSON.stringify({ mensagem: texto, historico: anteriores })
        });
        var d = {};
        try { d = await r.json(); } catch(e){}
        pensando.remove();
        if (!d.ok){
          adicionar(
            'ia',
            (d.erro || ('A IA não respondeu (código ' + r.status + ').')) +
              (d.detalhe ? '\n' + d.detalhe : ''),
            null,
            true
          );
        } else {
          adicionar('ia', d.resposta, d.modelo);
          historico.push({ papel: 'ia', texto: d.resposta });
        }
      } catch(e){
        pensando.remove();
        adicionar(
          'ia',
          'Não consegui falar com a IA. Verifique a internet e tente de novo.',
          null,
          true
        );
      } finally {
        ocupado = false;
        botao.disabled = false;
        campo.focus();
      }
    }

    botao.addEventListener('click', function(){
      enviar(campo.value);
    });

    campo.addEventListener('keydown', function(e){
      var computador = window.matchMedia('(pointer:fine)').matches;
      if (e.key === 'Enter' && !e.shiftKey && computador){
        e.preventDefault();
        enviar(campo.value);
      }
    });

    document.querySelectorAll('[data-home-prompt]').forEach(function(b){
      var novo = b.cloneNode(true);
      b.parentNode.replaceChild(novo, b);
      novo.addEventListener('click', function(){
        enviar(novo.getAttribute('data-home-prompt'));
      });
    });

    if (limpar){
      limpar.addEventListener('click', function(){
        historico = [];
        lista.textContent = '';
        adicionar('ia', 'Como posso ajudar a organizar seu dia?');
      });
    }
  })();
  /* ===== AJUSTES 27 - FIM ===== */
