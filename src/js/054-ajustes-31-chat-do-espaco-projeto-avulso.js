/* ===== AJUSTES 31 - CHAT DO ESPAÇO / PROJETO AVULSO ===== */
(function () {
  var barraDireita = document.querySelector('#espPainel .esp-direita');
  var botaoPessoas = document.getElementById('btnPessoas');
  if (!barraDireita || !botaoPessoas || document.getElementById('btnChatEsp')) return;

  var naoLidas = {};
  var porCanal = {}; /* 'espaco|projeto': mensagens não lidas */
  var resumoCarregado = false;
  var chat = null;
  var INTERVALO_CHAT = 4000;

  var LIMITE_ARQUIVO = 1000000;   /* 1 MB */
  var LIMITE_IMAGEM = 900000;     /* a foto é reduzida até caber aqui */
  var TIPOS_IMAGEM = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
  var cacheAnexos = {};

  function token() { return typeof tokenAtual === 'function' ? tokenAtual() : ''; }
  async function api(caminho, metodo, corpo) {
    var r = await fetch(URL_ESP + '/chat' + caminho, {
      method: metodo || 'GET',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() },
      body: corpo ? JSON.stringify(corpo) : undefined
    });
    var j = {};
    try { j = await r.json(); } catch (e) {}
    return { status: r.status, j: j };
  }

  /* ---------- ícones (mesmo estilo do resto do app) ---------- */
  function svg(corpo) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + corpo + '</svg>';
  }
  var ICO = {
    chat: svg('<path d="M21 11.5a8.5 8.5 0 0 1-12.3 7.6L3.5 20.5l1.5-4.6A8.5 8.5 0 1 1 21 11.5z"/><path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01" stroke-width="2.4"/>'),
    smile: svg('<circle cx="12" cy="12" r="9"/><path d="M8 14.2c1 1.5 2.4 2.3 4 2.3s3-.8 4-2.3"/><path d="M9 9.6h.01M15 9.6h.01" stroke-width="2.6"/>'),
    clip: svg('<path d="M20.2 11.3l-8.1 8.1a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4l7.9-7.9"/>'),
    send: svg('<path d="M21.5 3.5L10.2 14.8"/><path d="M21.5 3.5l-7 17-4.3-7.7L2.5 9z"/>'),
    img: svg('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.7"/><path d="M21 16.5l-5-5L7 20"/>'),
    file: svg('<path d="M14 3H7.5A2.5 2.5 0 0 0 5 5.5v13A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V8z"/><path d="M14 3v5h5"/>'),
    down: svg('<path d="M12 4v11"/><path d="M7.5 11 12 15.5 16.5 11"/><path d="M5 20h14"/>'),
    x: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
    tela: svg('<rect x="3" y="4" width="18" height="13" rx="2.5"/><path d="M8 21h8M12 17v4M12 13.5v-6M9.3 10 12 7.3 14.7 10"/>'),
    msg: svg('<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5z"/>')
  };

  /* ---------- emojis ---------- */
  var EMOJIS = [
    ['Rostos', '😀 😃 😄 😁 😆 😅 😂 🤣 😊 🙂 😉 😍 🥰 😘 😋 😎 🤩 🥳 😏 😌 😴 🤔 🤨 😐 🙄 😬 😮 😲 😳 🥺 😢 😭 😤 😠 😡 🤯 😱 😰 😓 🤗 😇 🤭 🫠'.split(' ')],
    ['Gestos', '👍 👎 👏 🙌 🙏 💪 👌 ✌️ 🤞 🤟 👋 ✋ 🤝 🫶 👀 🧠 ❤️ 🧡 💛 💚 💙 💜 🖤 🤍 💔 💯 🔥 ✨ 🎉'.split(' ')],
    ['Trabalho', '✅ ❌ ⚠️ 📌 📎 📅 ⏰ ⌛ 💡 🎯 🚀 📈 📉 📊 📝 📁 📧 📞 💻 📱 🔧 🛠️ 🔒 🔑 📢 🔔 🏗️ 🦺 ⛑️ 🏭'.split(' ')],
    ['Dia a dia', '☕ 🍕 🍔 🍺 🍰 🎂 🎁 🏆 ⭐ 🌟 🌈 ☀️ 🌙 🌧️ 🚗 ✈️ 🏠 🎵 ⚽ 🐶 🐱 🌱 🍀'.split(' ')],
    ['Símbolos', '➡️ ⬅️ ⬆️ ⬇️ 🔁 ➕ ➖ ✔️ ❓ ❗ 💬 🙈 🆗 🆕 🔜 🔝'.split(' ')]
  ];
  function lerRecentes() {
    try { return JSON.parse(localStorage.getItem('nowfind_emojis_recentes') || '[]'); } catch (e) { return []; }
  }
  function guardarRecente(e) {
    var l = lerRecentes().filter(function (x) { return x !== e; });
    l.unshift(e);
    try { localStorage.setItem('nowfind_emojis_recentes', JSON.stringify(l.slice(0, 16))); } catch (er) {}
  }
  var SO_EMOJI = /^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\u200d|\ufe0f|\s)+$/u;
  function soEmoji(texto) {
    var t = String(texto || '').trim();
    if (!t || !SO_EMOJI.test(t)) return false;
    var n;
    try {
      n = Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(t.replace(/\s/g, ''))).length;
    } catch (e) {
      n = Array.from(t.replace(/\s/g, '')).length;
    }
    return n >= 1 && n <= 3;
  }

  /* ---------- aparência ---------- */
  var estilo = document.createElement('style');
  estilo.textContent = [
    '.nf-chat-btn{display:inline-flex;align-items:center;gap:8px;padding:8px 14px 8px 11px}',
    '.nf-chat-btn .nf-chat-ico{display:inline-grid;place-items:center;width:22px;height:22px}',
    '.nf-chat-btn .nf-chat-ico svg{width:22px;height:22px}',
    '.nf-chat-overlay{position:fixed;inset:0;z-index:99998;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(5,8,20,.6);backdrop-filter:blur(8px)}',
    '.nf-chat-janela{position:relative;width:100%;max-width:640px;height:min(88vh,760px);display:flex;flex-direction:column;overflow:hidden;border-radius:24px;',
    '  background:var(--card,#fff);color:var(--tx,#111);border:1px solid var(--borda,#E7E7EE);box-shadow:0 30px 80px rgba(0,0,0,.4)}',
    '@media (max-width:640px){.nf-chat-overlay{padding:0}.nf-chat-janela{height:100%;max-width:none;border-radius:0;border:none}}',
    '.nf-chat-topo{display:flex;align-items:center;gap:12px;padding:calc(14px + env(safe-area-inset-top,0px)) 16px 14px;',
    '  background:var(--grad-acento,var(--azul,#2F5BFF));color:var(--on-acento,#fff)}',
    '.nf-chat-av{flex:none;width:42px;height:42px;border-radius:14px;display:grid;place-items:center;font-weight:800;font-size:18px;color:#fff;box-shadow:0 0 0 2px rgba(255,255,255,.55)}',
    '.nf-chat-tit{flex:1;min-width:0}',
    '.nf-chat-topo small{display:block;font-size:10px;font-weight:700;letter-spacing:1px;opacity:.85;text-transform:uppercase;color:inherit}',
    '.nf-chat-topo b{display:block;font-size:17px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.nf-chat-fechar{flex:none;width:36px;height:36px;display:grid;place-items:center;border:none;border-radius:12px;background:rgba(255,255,255,.2);color:inherit;cursor:pointer}',
    '.nf-chat-fechar:hover{background:rgba(255,255,255,.32)}',
    '.nf-chat-fechar svg{width:18px;height:18px}',
    '.nf-chat-lista{flex:1;overflow-y:auto;padding:14px 14px 10px;display:flex;flex-direction:column;gap:2px;-webkit-overflow-scrolling:touch;',
    '  background:color-mix(in srgb,var(--azul,#2F5BFF) 5%,var(--card,#fff))}',
    '.nf-chat-antigas{align-self:center;margin:4px 0 12px;border:none;border-radius:14px;padding:7px 14px;background:rgba(127,127,127,.2);color:inherit;font-size:12px;font-weight:700;cursor:pointer}',
    '.nf-chat-vazio{margin:auto;text-align:center;padding:26px;opacity:.7;font-size:14px;line-height:1.5;max-width:300px}',
    '.nf-chat-vazio .nf-vazio-ico{width:64px;height:64px;margin:0 auto 12px;border-radius:22px;display:grid;place-items:center;background:rgba(127,127,127,.16)}',
    '.nf-chat-vazio .nf-vazio-ico svg{width:32px;height:32px}',
    '.nf-chat-dia{align-self:center;margin:12px 0 6px;padding:4px 12px;border-radius:12px;background:rgba(127,127,127,.2);font-size:11px;font-weight:700;opacity:.85}',
    '.nf-msg{display:flex;flex-direction:column;max-width:82%;margin-top:7px}',
    '.nf-msg.agrupada{margin-top:2px}',
    '.nf-msg.minha{align-self:flex-end;align-items:flex-end}',
    '.nf-msg.outra{align-self:flex-start;align-items:flex-start}',
    '.nf-msg-autor{font-size:11px;font-weight:700;margin:0 6px 3px}',
    '.nf-msg-balao{position:relative;padding:8px 12px 6px;border-radius:18px;font-size:14.5px;line-height:1.42;white-space:pre-wrap;word-break:break-word;overflow-wrap:anywhere;box-shadow:0 1px 2px rgba(0,0,0,.12)}',
    '.nf-msg.minha .nf-msg-balao{background:var(--grad-acento,var(--azul,#2F5BFF));color:var(--on-acento,#fff);border-bottom-right-radius:5px}',
    '.nf-msg.outra .nf-msg-balao{background:var(--card,#fff);border:1px solid var(--borda,#E7E7EE);border-bottom-left-radius:5px}',
    '.nf-msg-balao a{color:inherit;text-decoration:underline}',
    '.nf-msg-balao.so-emoji{background:transparent !important;border:none !important;box-shadow:none;padding:2px 4px 0;font-size:40px;line-height:1.15}',
    '.nf-msg-balao.so-emoji .nf-msg-hora{color:var(--tx,#111);opacity:.5}',
    '.nf-msg-hora{display:block;margin-top:3px;font-size:10px;text-align:right;opacity:.7}',
    '.nf-msg-img{display:block;margin:-2px -6px 6px;border-radius:14px;overflow:hidden;cursor:zoom-in;background:rgba(127,127,127,.18);min-width:140px;min-height:100px;line-height:0}',
    '.nf-msg-img img{display:block;max-width:100%;max-height:300px;width:auto;height:auto;object-fit:cover}',
    '.nf-msg-img.erro{cursor:default;display:grid;place-items:center;padding:24px 14px;line-height:1.3;font-size:12px;opacity:.8}',
    '.nf-msg-arq{display:flex;align-items:center;gap:10px;margin:-2px -4px 6px;padding:9px 10px;border-radius:14px;background:rgba(127,127,127,.16);min-width:210px;max-width:290px}',
    '.nf-msg-arq .nf-arq-ico{flex:none;width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:rgba(127,127,127,.22);font-size:9px;font-weight:800;letter-spacing:.4px}',
    '.nf-msg-arq .nf-arq-ico svg{display:none}',
    '.nf-msg-arq .nf-arq-info{flex:1;min-width:0;line-height:1.25}',
    '.nf-msg-arq b{display:block;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.nf-msg-arq small{font-size:11px;opacity:.7}',
    '.nf-msg-arq button{flex:none;width:34px;height:34px;display:grid;place-items:center;border:none;border-radius:50%;background:rgba(127,127,127,.28);color:inherit;cursor:pointer}',
    '.nf-msg-arq button svg{width:17px;height:17px}',
    '.nf-chat-novas{position:absolute;left:50%;transform:translateX(-50%);bottom:96px;border:none;border-radius:16px;padding:8px 14px;background:var(--grad-acento,var(--azul,#2F5BFF));color:var(--on-acento,#fff);font-size:12px;font-weight:700;box-shadow:0 6px 18px rgba(0,0,0,.35);cursor:pointer;z-index:3}',
    '.nf-chat-erro{margin:0 14px 8px;padding:8px 10px;border-radius:10px;border-left:4px solid #E5202E;background:rgba(229,32,46,.12);font-size:12px}',
    '.nf-chat-previa{display:flex;align-items:center;gap:10px;margin:0 12px 8px;padding:8px 10px;border-radius:14px;border:1px solid var(--borda,#E7E7EE);background:rgba(127,127,127,.1)}',
    '.nf-chat-previa .nf-previa-miniatura{flex:none;width:46px;height:46px;border-radius:10px;overflow:hidden;display:grid;place-items:center;background:rgba(127,127,127,.2)}',
    '.nf-chat-previa .nf-previa-miniatura img{width:100%;height:100%;object-fit:cover}',
    '.nf-chat-previa .nf-previa-miniatura svg{width:24px;height:24px}',
    '.nf-chat-previa .nf-previa-info{flex:1;min-width:0;line-height:1.25}',
    '.nf-chat-previa b{display:block;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.nf-chat-previa small{font-size:11px;opacity:.7}',
    '.nf-chat-previa button{flex:none;width:30px;height:30px;display:grid;place-items:center;border:none;border-radius:50%;background:rgba(127,127,127,.25);color:inherit;cursor:pointer}',
    '.nf-chat-previa button svg{width:15px;height:15px}',
    '.nf-chat-compor{position:relative;display:flex;align-items:flex-end;gap:6px;padding:10px 12px calc(10px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--borda,#E7E7EE);background:var(--card,#fff)}',
    '.nf-chat-compor textarea{flex:1;min-height:44px;max-height:120px;resize:none;border:1px solid var(--borda,#DDDDE8);border-radius:22px;padding:11px 16px;font:inherit;font-size:15px;line-height:1.35;background:transparent;color:inherit;outline:none}',
    '.nf-chat-compor textarea:focus{border-color:var(--azul,#2F5BFF)}',
    '.nf-chat-icone{flex:none;width:42px;height:44px;display:grid;place-items:center;border:none;border-radius:50%;background:transparent;color:inherit;opacity:.75;cursor:pointer}',
    '.nf-chat-icone:hover,.nf-chat-icone.aberto{opacity:1;background:rgba(127,127,127,.16)}',
    '.nf-chat-icone svg{width:23px;height:23px}',
    '.nf-chat-enviar{flex:none;width:44px;height:44px;display:grid;place-items:center;border:none;border-radius:50%;background:var(--grad-acento,var(--azul,#2F5BFF));color:var(--on-acento,#fff);cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,.25)}',
    '.nf-chat-enviar svg{width:20px;height:20px;margin:1px 2px 0 0}',
    '.nf-chat-enviar:disabled{opacity:.4;cursor:default;box-shadow:none}',
    '.nf-chat-pop{position:absolute;left:10px;bottom:calc(100% - 4px);z-index:5;border-radius:16px;border:1px solid var(--borda,#E7E7EE);background:var(--card,#fff);color:var(--tx,#111);box-shadow:0 12px 36px rgba(0,0,0,.35)}',
    '.nf-chat-emojis{width:min(340px,calc(100% - 20px))}',
    '.nf-emoji-abas{display:flex;gap:2px;padding:6px 8px 0;border-bottom:1px solid var(--borda,#E7E7EE);overflow-x:auto}',
    '.nf-emoji-abas button{flex:none;padding:7px 10px;border:none;border-bottom:2px solid transparent;background:transparent;color:inherit;font-size:11px;font-weight:700;opacity:.65;cursor:pointer}',
    '.nf-emoji-abas button.sel{opacity:1;border-bottom-color:var(--azul,#2F5BFF)}',
    '.nf-emoji-grade{display:grid;grid-template-columns:repeat(8,1fr);gap:2px;padding:8px;max-height:210px;overflow-y:auto}',
    '.nf-emoji-grade button{aspect-ratio:1;border:none;border-radius:10px;background:transparent;font-size:23px;line-height:1;cursor:pointer;padding:0}',
    '.nf-emoji-grade button:hover{background:rgba(127,127,127,.2)}',
    '.nf-emoji-vazio{grid-column:1/-1;padding:16px;text-align:center;font-size:12px;opacity:.65}',
    '.nf-chat-menu{min-width:190px;padding:6px}',
    '.nf-chat-menu button{display:flex;align-items:center;gap:12px;width:100%;padding:10px 12px;border:none;border-radius:12px;background:transparent;color:inherit;font:inherit;font-size:14px;font-weight:600;text-align:left;cursor:pointer}',
    '.nf-chat-menu button:hover{background:rgba(127,127,127,.18)}',
    '.nf-chat-menu button svg{width:20px;height:20px}',
    '.nf-chat-solte{position:absolute;inset:0;z-index:9;display:none;place-items:center;border-radius:inherit;background:color-mix(in srgb,var(--azul,#2F5BFF) 78%,transparent);color:var(--on-acento,#fff);font-size:18px;font-weight:800;text-align:center;padding:20px}',
    '.nf-chat-solte.ativo{display:grid}',
    '.nf-chat-solte svg{display:block;width:44px;height:44px;margin:0 auto 10px}',
    '.nf-lightbox{position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.88);padding:20px}',
    '.nf-lightbox img{max-width:100%;max-height:100%;border-radius:10px;box-shadow:0 10px 40px rgba(0,0,0,.6)}',
    '.nf-lightbox button{position:absolute;top:calc(14px + env(safe-area-inset-top,0px));right:14px;width:44px;height:44px;display:grid;place-items:center;border:none;border-radius:50%;background:rgba(255,255,255,.18);color:#fff;cursor:pointer}',
    '.nf-lightbox button svg{width:22px;height:22px}',
    '.nf-chat-n{display:inline-block;min-width:18px;padding:1px 6px;border-radius:9px;background:#E5202E;color:#fff;font-size:11px;font-weight:700;text-align:center}',
    '.nf-chat-bolha{display:inline-flex;align-items:center;gap:5px;margin-left:auto;padding:3px 9px;border-radius:11px;background:#E5202E;color:#fff;font-size:11px;font-weight:700;white-space:nowrap}',
    '.nf-chat-bolha svg{width:13px;height:13px}',
    '.nf-tem-chat::after{content:"";display:inline-block;width:8px;height:8px;margin-left:6px;border-radius:50%;background:#E5202E;vertical-align:middle}'
  ].join('\n');
  document.head.appendChild(estilo);

  /* ---------- botão "Chat" na barra do espaço ---------- */
  var botaoChat = document.createElement('button');
  botaoChat.id = 'btnChatEsp';
  botaoChat.type = 'button';
  botaoChat.className = 'chip-filtro nf-chat-btn';
  var icoBtn = document.createElement('span');
  icoBtn.className = 'nf-chat-ico';
  icoBtn.innerHTML = ICO.chat;
  botaoChat.appendChild(icoBtn);
  botaoChat.appendChild(document.createTextNode('Chat'));
  var contador = document.createElement('span');
  contador.className = 'nf-chat-n oculto';
  botaoChat.appendChild(contador);
  barraDireita.insertBefore(botaoChat, botaoPessoas);
  botaoChat.addEventListener('click', function () { abrirChat(); });

  function textoContagem(n) { return n > 99 ? '99+' : String(n); }
  function atualizarBotao() {
    var n = (typeof espacoAtual !== 'undefined' && espacoAtual && naoLidas[espacoAtual]) || 0;
    contador.textContent = textoContagem(n);
    contador.classList.toggle('oculto', !n);
  }
  function marcarMenu() {
    var total = 0;
    Object.keys(naoLidas).forEach(function (id) { total += naoLidas[id]; });
    document.querySelectorAll('[data-amb="compartilhado"]').forEach(function (b) {
      b.classList.toggle('nf-tem-chat', total > 0);
    });
    var cartao = document.querySelector('[data-home-ambiente="compartilhado"]');
    if (cartao) {
      var bolha = cartao.querySelector('.nf-chat-bolha');
      if (total > 0) {
        if (!bolha) {
          bolha = document.createElement('span');
          bolha.className = 'nf-chat-bolha';
          cartao.insertBefore(bolha, cartao.querySelector('.home-amb-seta'));
        }
        bolha.innerHTML = ICO.msg + '<span>' + textoContagem(total) + '</span>';
        bolha.title = total + ' mensagem(ns) não lida(s)';
      } else if (bolha) {
        bolha.parentNode.removeChild(bolha);
      }
    }
  }

  var cardEspacoBase = cardEspaco;
  cardEspaco = function (e) {
    var c = cardEspacoBase(e);
    var n = naoLidas[e.id] || 0;
    if (n) {
      var topo = c.querySelector('.pc-topo');
      if (topo) {
        var b = document.createElement('span');
        b.className = 'nf-chat-bolha';
        b.innerHTML = ICO.msg + '<span>' + textoContagem(n) + '</span>';
        b.title = n + ' mensagem(ns) não lida(s)';
        topo.appendChild(b);
      }
    }
    return c;
  };
  var renderEspBase = renderEsp;
  renderEsp = function () {
    renderEspBase.apply(this, arguments);
    atualizarBotao();
  };

  /* ---------- utilidades ---------- */
  function mesmoDia(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }
  function rotuloDia(d) {
    var hoje = new Date();
    var ontem = new Date();
    ontem.setDate(hoje.getDate() - 1);
    if (mesmoDia(d, hoje)) return 'Hoje';
    if (mesmoDia(d, ontem)) return 'Ontem';
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
  }
  function horaDe(d) {
    return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }
  function tamanhoLegivel(n) {
    n = Number(n) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1048576) return Math.round(n / 1024) + ' KB';
    return (n / 1048576).toFixed(1).replace('.', ',') + ' MB';
  }
  function extensao(nome) {
    var m = String(nome || '').match(/\.([A-Za-z0-9]{1,5})$/);
    return m ? m[1].toUpperCase() : 'ARQ';
  }
  function ehImagem(tipo) { return TIPOS_IMAGEM.indexOf(String(tipo || '').toLowerCase()) >= 0; }

  function preencherTexto(alvo, texto) {
    String(texto).split(/(https?:\/\/[^\s<>"']+)/g).forEach(function (parte) {
      if (!parte) return;
      if (/^https?:\/\//i.test(parte)) {
        var limpo = parte.replace(/[.,;:!?)\]]+$/, '');
        try {
          var a = document.createElement('a');
          a.href = new URL(limpo).href;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.textContent = limpo;
          alvo.appendChild(a);
          if (limpo.length < parte.length) alvo.appendChild(document.createTextNode(parte.slice(limpo.length)));
        } catch (e) {
          alvo.appendChild(document.createTextNode(parte));
        }
      } else {
        alvo.appendChild(document.createTextNode(parte));
      }
    });
  }

  /* ---------- anexos: baixar, mostrar, reduzir fotos ---------- */
  function blobDoAnexo(id) {
    if (!cacheAnexos[id]) {
      cacheAnexos[id] = fetch(URL_ESP + '/chat/anexo?id=' + encodeURIComponent(id), {
        headers: { 'Authorization': 'Bearer ' + token() }
      }).then(function (r) {
        if (!r.ok) throw new Error('falhou');
        return r.blob();
      });
      cacheAnexos[id].catch(function () { delete cacheAnexos[id]; });
    }
    return cacheAnexos[id];
  }
  /* nomes com acento podem perder a extensão no download; por isso o arquivo baixado sai sem acentos */
  function nomeSeguro(nome) {
    var n = String(nome || 'arquivo').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7E]/g, '_');
    return n.trim() || 'arquivo';
  }
  function baixarAnexo(a) {
    blobDoAnexo(a.id).then(function (blob) {
      var url = URL.createObjectURL(blob);
      var l = document.createElement('a');
      l.href = url;
      l.download = nomeSeguro(a.nome);
      document.body.appendChild(l);
      l.click();
      document.body.removeChild(l);
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    }).catch(function () { mostrarErro('Não foi possível baixar o arquivo agora.'); });
  }
  function abrirImagemGrande(url) {
    var fundo = document.createElement('div');
    fundo.className = 'nf-lightbox';
    var img = document.createElement('img');
    img.src = url;
    img.alt = 'Imagem';
    var x = document.createElement('button');
    x.type = 'button';
    x.setAttribute('aria-label', 'Fechar imagem');
    x.innerHTML = ICO.x;
    function fechar() {
      document.removeEventListener('keydown', tecla, true);
      if (fundo.parentNode) fundo.parentNode.removeChild(fundo);
    }
    function tecla(e) {
      if (e.key === 'Escape') { e.stopPropagation(); fechar(); }
    }
    x.addEventListener('click', fechar);
    fundo.addEventListener('click', function (e) { if (e.target === fundo) fechar(); });
    document.addEventListener('keydown', tecla, true);
    fundo.appendChild(img);
    fundo.appendChild(x);
    document.body.appendChild(fundo);
  }
  function elementoDoAnexo(a) {
    if (ehImagem(a.tipo)) {
      var caixa = document.createElement('div');
      caixa.className = 'nf-msg-img';
      caixa.setAttribute('role', 'button');
      caixa.setAttribute('aria-label', 'Abrir imagem ' + (a.nome || ''));
      blobDoAnexo(a.id).then(function (blob) {
        var url = URL.createObjectURL(blob);
        var img = document.createElement('img');
        img.alt = a.nome || 'Imagem';
        img.onload = function () { caixa.style.minHeight = '0'; };
        img.src = url;
        caixa.textContent = '';
        caixa.appendChild(img);
        caixa.addEventListener('click', function () { abrirImagemGrande(url); });
      }).catch(function () {
        caixa.className = 'nf-msg-img erro';
        caixa.textContent = 'Não foi possível carregar a imagem.';
      });
      return caixa;
    }
    var cartao = document.createElement('div');
    cartao.className = 'nf-msg-arq';
    var ico = document.createElement('span');
    ico.className = 'nf-arq-ico';
    ico.textContent = extensao(a.nome);
    var info = document.createElement('div');
    info.className = 'nf-arq-info';
    var nome = document.createElement('b');
    nome.textContent = a.nome || 'arquivo';
    var peq = document.createElement('small');
    peq.textContent = tamanhoLegivel(a.tamanho);
    info.appendChild(nome);
    info.appendChild(peq);
    var baixar = document.createElement('button');
    baixar.type = 'button';
    baixar.setAttribute('aria-label', 'Baixar ' + (a.nome || 'arquivo'));
    baixar.title = 'Baixar';
    baixar.innerHTML = ICO.down;
    baixar.addEventListener('click', function () { baixarAnexo(a); });
    cartao.appendChild(ico);
    cartao.appendChild(info);
    cartao.appendChild(baixar);
    return cartao;
  }

  function lerBase64(blob) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () { res(String(fr.result).split(',')[1] || ''); };
      fr.onerror = function () { rej(new Error('Não consegui ler o arquivo.')); };
      fr.readAsDataURL(blob);
    });
  }
  function abrirImagemArquivo(file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () { URL.revokeObjectURL(url); res(img); };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('Não consegui abrir esta imagem.')); };
      img.src = url;
    });
  }
  async function reduzirImagem(file) {
    if (file.type === 'image/gif') {
      if (file.size > LIMITE_IMAGEM) throw new Error('Este GIF tem ' + tamanhoLegivel(file.size) + '. O limite é 1 MB.');
      return file;
    }
    var img = await abrirImagemArquivo(file);
    var w = img.naturalWidth, h = img.naturalHeight;
    if (file.size <= 400000 && Math.max(w, h) <= 1280 && /^image\/(jpeg|png|webp)$/.test(file.type)) return file;
    var tentativas = [[1280, 0.82], [1100, 0.7], [900, 0.6], [720, 0.5]];
    for (var i = 0; i < tentativas.length; i++) {
      var lado = tentativas[i][0];
      var escala = Math.min(1, lado / Math.max(w, h));
      var cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(w * escala));
      cv.height = Math.max(1, Math.round(h * escala));
      var cx = cv.getContext('2d');
      cx.fillStyle = '#ffffff';
      cx.fillRect(0, 0, cv.width, cv.height);
      cx.drawImage(img, 0, 0, cv.width, cv.height);
      var blob = await new Promise(function (r) { cv.toBlob(r, 'image/jpeg', tentativas[i][1]); });
      if (blob && blob.size <= LIMITE_IMAGEM) {
        var nome = String(file.name || 'foto').replace(/\.[A-Za-z0-9]+$/, '') + '.jpg';
        return new File([blob], nome, { type: 'image/jpeg' });
      }
    }
    throw new Error('Esta imagem é grande demais, mesmo reduzida.');
  }
  async function prepararAnexo(file) {
    var nome = file.name || (ehImagem(file.type) ? 'foto.jpg' : 'arquivo');
    var alvo = file;
    if (ehImagem(file.type)) {
      alvo = await reduzirImagem(file);
    } else if (file.size > LIMITE_ARQUIVO) {
      throw new Error('"' + nome + '" tem ' + tamanhoLegivel(file.size) + '. O limite é 1 MB.');
    }
    var dados = await lerBase64(alvo);
    return {
      nome: alvo.name || nome,
      tipo: alvo.type || 'application/octet-stream',
      tamanho: alvo.size,
      dados: dados,
      previa: ehImagem(alvo.type) ? URL.createObjectURL(alvo) : null
    };
  }

  /* ---------- janela do chat ---------- */
  function montarJanela(esp) {
    var overlay = document.createElement('div');
    overlay.className = 'nf-chat-overlay';
    /* texto legível sobre a cor de destaque escolhida (amarelo pede letra escura) */
    var sobreAcento = document.documentElement.style.getPropertyValue('--on-acento');
    if (sobreAcento) overlay.style.setProperty('--on-acento', sobreAcento.trim());
    var janela = document.createElement('div');
    janela.className = 'nf-chat-janela';
    janela.setAttribute('role', 'dialog');
    janela.setAttribute('aria-modal', 'true');
    janela.setAttribute('aria-label', 'Chat de ' + esp.nome);

    var topo = document.createElement('div');
    topo.className = 'nf-chat-topo';
    var av = document.createElement('span');
    av.className = 'nf-chat-av';
    av.textContent = typeof inicial === 'function' ? inicial(esp.nome) : esp.nome.charAt(0).toUpperCase();
    pintarIconeEspaco(av, esp);
    var tit = document.createElement('div');
    tit.className = 'nf-chat-tit';
    var rotulo = document.createElement('small');
    var qtd = (typeof espMembros !== 'undefined' && espMembros.length) ? espMembros.length : 0;
    rotulo.textContent = (esp.tipo === 'projeto' ? 'Projeto avulso' : 'Espaço') +
      (qtd ? ' · ' + qtd + (qtd === 1 ? ' participante' : ' participantes') : '');
    var nome = document.createElement('b');
    nome.textContent = esp.nome;
    tit.appendChild(rotulo);
    tit.appendChild(nome);
    var fechar = document.createElement('button');
    fechar.type = 'button';
    fechar.className = 'nf-chat-fechar';
    fechar.setAttribute('aria-label', 'Fechar chat');
    fechar.innerHTML = ICO.x;
    topo.appendChild(av);
    topo.appendChild(tit);
    topo.appendChild(fechar);

    var lista = document.createElement('div');
    lista.className = 'nf-chat-lista';
    lista.setAttribute('aria-live', 'polite');
    var antigas = document.createElement('button');
    antigas.type = 'button';
    antigas.className = 'nf-chat-antigas oculto';
    antigas.textContent = 'Ver mensagens anteriores';
    var msgs = document.createElement('div');
    msgs.style.display = 'contents';
    var vazio = document.createElement('div');
    vazio.className = 'nf-chat-vazio oculto';
    var vIco = document.createElement('div');
    vIco.className = 'nf-vazio-ico';
    vIco.innerHTML = ICO.chat;
    var vTxt = document.createElement('div');
    vazio.appendChild(vIco);
    vazio.appendChild(vTxt);
    lista.appendChild(antigas);
    lista.appendChild(msgs);
    lista.appendChild(vazio);

    var novas = document.createElement('button');
    novas.type = 'button';
    novas.className = 'nf-chat-novas oculto';
    var erro = document.createElement('div');
    erro.className = 'nf-chat-erro oculto';
    erro.setAttribute('role', 'alert');
    var previa = document.createElement('div');
    previa.className = 'nf-chat-previa oculto';

    var compor = document.createElement('div');
    compor.className = 'nf-chat-compor';
    var btnAnexo = document.createElement('button');
    btnAnexo.type = 'button';
    btnAnexo.className = 'nf-chat-icone';
    btnAnexo.title = 'Anexar foto ou arquivo';
    btnAnexo.setAttribute('aria-label', 'Anexar foto ou arquivo');
    btnAnexo.innerHTML = ICO.clip;
    var btnEmoji = document.createElement('button');
    btnEmoji.type = 'button';
    btnEmoji.className = 'nf-chat-icone';
    btnEmoji.title = 'Emojis';
    btnEmoji.setAttribute('aria-label', 'Emojis');
    btnEmoji.innerHTML = ICO.smile;
    var campo = document.createElement('textarea');
    campo.rows = 1;
    campo.maxLength = 2000;
    campo.placeholder = 'Mensagem';
    campo.setAttribute('aria-label', 'Mensagem');
    var enviar = document.createElement('button');
    enviar.type = 'button';
    enviar.className = 'nf-chat-enviar';
    enviar.setAttribute('aria-label', 'Enviar');
    enviar.title = 'Enviar';
    enviar.disabled = true;
    enviar.innerHTML = ICO.send;
    var inFoto = document.createElement('input');
    inFoto.type = 'file';
    inFoto.accept = 'image/*';
    inFoto.className = 'oculto';
    inFoto.setAttribute('data-nf', 'foto');
    var inArq = document.createElement('input');
    inArq.type = 'file';
    inArq.className = 'oculto';
    inArq.setAttribute('data-nf', 'arquivo');
    compor.appendChild(btnAnexo);
    compor.appendChild(btnEmoji);
    compor.appendChild(campo);
    compor.appendChild(enviar);
    compor.appendChild(inFoto);
    compor.appendChild(inArq);

    var solte = document.createElement('div');
    solte.className = 'nf-chat-solte';
    solte.innerHTML = '<div>' + ICO.clip + 'Solte aqui para anexar</div>';

    /* conversas e participantes */
    var lado = document.createElement('aside');
    lado.className = 'nf-chat-lado';
    var centro = document.createElement('div'); centro.className = 'nf-chat-centro';
    var corpo = document.createElement('div'); corpo.className = 'nf-chat-corpo';
    var conversa = document.createElement('div'); conversa.className = 'nf-chat-conversa';
    var palco = document.createElement('div'); palco.className = 'nf-palco'; palco.hidden = true;
    var video = document.createElement('video'); video.autoplay = true; video.muted = true; video.playsInline = true; video.setAttribute('playsinline', '');
    var recado = document.createElement('p'); recado.setAttribute('role', 'status');
    var palcoBts = document.createElement('div'); palcoBts.className = 'nf-palco-bts';
    palco.append(video, recado, palcoBts);
    var aviso = document.createElement('div'); aviso.className = 'nf-tela-aviso'; aviso.hidden = true;
    var btTela = document.createElement('button'); btTela.type = 'button'; btTela.className = 'nf-tela-bt icone';
    topo.insertBefore(btTela, fechar);
    conversa.append(aviso, lista, novas, erro, previa, compor);
    corpo.append(palco, conversa);
    centro.append(topo, corpo);
    janela.append(lado, centro, solte);
    overlay.appendChild(janela);
    document.body.appendChild(overlay);

    return {
      overlay: overlay, janela: janela, lista: lista, antigas: antigas, msgs: msgs, vazio: vazio,
      novas: novas, erro: erro, previa: previa, compor: compor, campo: campo, enviar: enviar,
      fechar: fechar, btnAnexo: btnAnexo, btnEmoji: btnEmoji, inFoto: inFoto, inArq: inArq,
      solte: solte, pop: null, lado: lado, corpo: corpo, palco: palco, video: video, recado: recado, palcoBts: palcoBts,
      aviso: aviso, btTela: btTela, titulo: nome, rotulo: rotulo
    };
  }

  function pertoDoFim() {
    var l = chat.ref.lista;
    return l.scrollHeight - l.scrollTop - l.clientHeight < 90;
  }
  function irParaOFim() {
    var l = chat.ref.lista;
    l.scrollTop = l.scrollHeight;
  }
  /* vai para o fim e, se a pessoa não mexer na tela, confirma de novo depois que as fotos carregarem */
  function irParaOFimComFotos(c) {
    var l = c.ref.lista;
    irParaOFim();
    var marca = l.scrollTop;
    setTimeout(function () {
      if (chat === c && Math.abs(l.scrollTop - marca) < 4) irParaOFim();
    }, 350);
  }
  function mostrarErro(texto) {
    if (!chat) return;
    var e = chat.ref.erro;
    e.textContent = texto;
    e.classList.remove('oculto');
    clearTimeout(chat.timerErro);
    chat.timerErro = setTimeout(function () { e.classList.add('oculto'); }, 7000);
  }

  function desenhar() {
    var c = chat;
    if (!c) return;
    var box = c.ref.msgs;
    box.textContent = '';
    c.ref.antigas.classList.toggle('oculto', !c.temMais);
    c.ref.vazio.classList.toggle('oculto', c.mensagens.length > 0);
    var anterior = null;
    c.mensagens.forEach(function (m) {
      var data = new Date(m.criado_em);
      var dataAnterior = anterior ? new Date(anterior.criado_em) : null;
      var mudouDia = !dataAnterior || !mesmoDia(data, dataAnterior);
      if (mudouDia) {
        var sep = document.createElement('div');
        sep.className = 'nf-chat-dia';
        sep.textContent = rotuloDia(data);
        box.appendChild(sep);
      }
      var minha = m.usuario_id === meuId();
      var agrupada = !mudouDia && anterior &&
        anterior.usuario_id === m.usuario_id &&
        (data.getTime() - dataAnterior.getTime()) < 5 * 60000;
      var linha = document.createElement('div');
      linha.className = 'nf-msg ' + (minha ? 'minha' : 'outra') + (agrupada ? ' agrupada' : '');
      if (!minha && !agrupada) {
        var autor = document.createElement('span');
        autor.className = 'nf-msg-autor';
        autor.textContent = String(m.nome || 'Ex-participante').trim().split(' ')[0];
        autor.style.color = corDe(m.usuario_id);
        linha.appendChild(autor);
      }
      var balao = document.createElement('div');
      var soEmojis = !m.anexo && soEmoji(m.texto);
      balao.className = 'nf-msg-balao' + (soEmojis ? ' so-emoji' : '');
      if (m.anexo) balao.appendChild(elementoDoAnexo(m.anexo));
      if (m.texto) preencherTexto(balao, m.texto);
      var hora = document.createElement('span');
      hora.className = 'nf-msg-hora';
      hora.textContent = horaDe(data);
      balao.appendChild(hora);
      linha.appendChild(balao);
      box.appendChild(linha);
      anterior = m;
    });
  }

  function juntar(lista) {
    var c = chat;
    var entrou = 0;
    lista.forEach(function (m) {
      if (!m || !m.id || c.ids[m.id]) return;
      c.ids[m.id] = true;
      c.mensagens.push(m);
      entrou++;
    });
    if (entrou) c.mensagens.sort(function (a, b) { return a.id - b.id; });
    return entrou;
  }

  /* ---------- conversas: todos do espaço e uma por projeto ---------- */
  function projetosDoEspaco() {
    var esp = espacoSelecionado();
    if (!esp || esp.tipo === 'projeto') return [];
    return Object.keys(projEsp).filter(function (id) { return id !== 'avulsas' && projEsp[id] && projEsp[id].dados; })
      .map(function (id) { return { id: id, nome: nomeProj(id, projEsp[id].dados) }; })
      .sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });
  }
  function nomeCanal(canal) {
    var esp = espacoSelecionado(), p = projetosDoEspaco().find(function (x) { return x.id === canal; });
    return p ? p.nome : esp && esp.tipo === 'projeto' ? esp.nome : 'Todos do espaço';
  }
  function daConversa() { return '?id=' + encodeURIComponent(chat.espacoId) + (chat.canal ? '&canal=' + encodeURIComponent(chat.canal) : ''); }
  function desenharLado() {
    var c = chat; if (!c) return;
    var esp = espacoSelecionado(), projs = projetosDoEspaco(), l = c.ref.lado, rolou = l.scrollTop;
    var h = document.createElement('h2'); h.textContent = esp ? esp.nome : '';
    var canais = document.createElement('div'); canais.className = 'nf-canais'; canais.setAttribute('role', 'navigation'); canais.setAttribute('aria-label', 'Conversas');
    [{ id: '', nome: nomeCanal('') }].concat(projs).forEach(function (p) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'nf-canal'; b.title = p.nome;
      var n = document.createElement('span'); n.textContent = p.nome; b.appendChild(n);
      if (p.id === c.canal) b.setAttribute('aria-current', 'true');
      var q = p.id === c.canal ? 0 : porCanal[c.espacoId + '|' + p.id] || 0;
      if (q) { var bolha = document.createElement('span'); bolha.className = 'nf-chat-n'; bolha.textContent = textoContagem(q); bolha.setAttribute('aria-label', q + ' não lidas'); b.appendChild(bolha); }
      b.addEventListener('click', function () { trocarCanal(p.id); });
      canais.appendChild(b);
    });
    var hp = document.createElement('h3'); hp.textContent = espMembros.length === 1 ? '1 participante' : espMembros.length + ' participantes';
    var gente = document.createElement('ul'); gente.className = 'nf-gente';
    espMembros.forEach(function (m) {
      var li = document.createElement('li'), i = document.createElement('i'), s = document.createElement('span');
      i.textContent = inicial(m.nome); i.style.background = corDe(m.id || m.usuario_id); s.textContent = m.nome + ((m.id || m.usuario_id) === meuId() ? ' (você)' : '');
      li.append(i, s); gente.appendChild(li);
    });
    l.classList.toggle('sozinho', !projs.length);
    l.replaceChildren(h, canais, hp, gente); l.scrollTop = rolou;
    c.ref.titulo.textContent = nomeCanal(c.canal);
    c.ref.rotulo.textContent = (espMembros.length === 1 ? '1 participante' : espMembros.length + ' participantes') + (c.canal && esp ? ' de ' + esp.nome : '');
    c.ref.vazio.lastChild.textContent = 'Nenhuma mensagem ainda. Todos os participantes ' + (c.canal || (esp && esp.tipo === 'projeto') ? 'do projeto' : 'do espaço') + ' veem esta conversa.';
  }
  function trocarCanal(canal) {
    var c = chat; if (!c || c.canal === canal) return;
    fecharPop(); limparAnexo(); pararDeVer();
    c.rascunhos[c.canal] = c.ref.campo.value; c.ref.campo.value = c.rascunhos[canal] || ''; ajustarAltura(); atualizarEnviar();
    c.canal = canal; c.tela = null; desenharTela();
    abrirConversa();
  }
  async function abrirConversa() {
    var c = chat, canal = c.canal, ref = c.ref;
    Object.assign(c, { mensagens: [], ids: {}, cursor: 0, temMais: false, ultimoLido: 0, pendentes: 0, carregando: true });
    ref.novas.classList.add('oculto'); desenhar(); ref.vazio.classList.add('oculto'); desenharLado();
    try {
      var r = await api(daConversa(), 'GET');
      if (chat !== c || c.canal !== canal) return;
      if (r.status === 403) { fecharChat(); toast('Você não participa deste espaço.', true); return; }
      if (r.j.canal_removido) { toast('Este projeto não existe mais.', true); trocarCanal(''); return; }
      if (!r.j.ok) throw new Error(r.j.erro || '');
      var lista = r.j.mensagens || [];
      lista.forEach(function (m) { if (m.id > c.cursor) c.cursor = m.id; });
      juntar(lista); c.temMais = !!r.j.tem_mais;
      desenhar(); irParaOFimComFotos(c); marcarLido(); telaMudou(r.j.tela);
    } catch (e) {
      if (chat !== c || c.canal !== canal) return;
      ref.vazio.lastChild.textContent = 'Não consegui carregar a conversa. Verifique a internet e abra de novo.';
      ref.vazio.classList.remove('oculto');
    } finally { if (c.canal === canal) c.carregando = false; }
  }

  /* ---------- tela compartilhada ---------- */
  function telaMudou(t) {
    var c = chat; if (!c) return;
    var antes = c.tela && c.tela.id; c.tela = t || null;
    if (antes !== (c.tela && c.tela.id) || !c.telaPronta) desenharTela();
  }
  function minhaAqui() { var m = NFTela.minha(); return !!(m && chat && m.espaco === chat.espacoId && m.canal === chat.canal); }
  function desenharTela() {
    var c = chat; if (!c) return; c.telaPronta = true;
    var b = c.ref.btTela, m = NFTela.minha(), a = c.ref.aviso;
    b.innerHTML = ICO.tela + '<span></span>'; b.lastChild.textContent = m ? 'Parar de mostrar' : 'Compartilhar tela';
    b.classList.toggle('parar', !!m); b.setAttribute('aria-label', b.lastChild.textContent); b.title = b.lastChild.textContent;
    a.replaceChildren(); a.hidden = true;
    var txt = document.createElement('span');
    if (m) {
      var n = NFTela.assistindo();
      txt.textContent = 'Você está mostrando a tela em ' + m.nome + '. ' + (n ? (n === 1 ? '1 pessoa assistindo.' : n + ' pessoas assistindo.') : 'Ninguém assistindo ainda.');
      a.append(txt); a.hidden = false;
    } else if (c.tela && c.tela.usuario_id !== meuId() && NFTela.vendo() !== c.tela.id) {
      txt.textContent = String(c.tela.nome || 'Alguém').split(' ')[0] + ' está mostrando a tela.';
      var v = document.createElement('button'); v.type = 'button'; v.className = 'nf-tela-bt'; v.textContent = 'Assistir'; v.addEventListener('click', assistir);
      a.append(txt, v); a.hidden = false;
    }
  }
  async function alternarTela() {
    var c = chat;
    if (NFTela.minha()) { NFTela.parar(); return; }
    if (!NFTela.podeMostrar()) { mostrarErro('O celular não deixa sites mostrarem a tela. Abra o NowFind no computador para mostrar; pelo celular dá para assistir.'); return; }
    pararDeVer();
    var r = await NFTela.mostrar(c.espacoId, c.canal, nomeCanal(c.canal), function () { if (chat) { if (!NFTela.minha() && chat.tela && chat.tela.usuario_id === meuId()) chat.tela = null; desenharTela(); } });
    if (r.erro && chat === c) mostrarErro(r.erro);
  }
  function assistir() {
    var c = chat; if (!c || !c.tela) return;
    var ref = c.ref; ref.palco.hidden = false; ref.corpo.classList.add('com-palco'); ref.palcoBts.replaceChildren();
    function bt(t, fn) { var b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.addEventListener('click', fn); ref.palcoBts.appendChild(b); return b; }
    NFTela.assistir(c.tela, ref.video, function (estado, extra) {
      if (chat !== c) return;
      ref.palcoBts.replaceChildren();
      if (estado === 'ligando') { ref.recado.textContent = 'Ligando com quem está mostrando a tela…'; bt('Cancelar', pararDeVer); }
      if (estado === 'ao vivo') {
        ref.recado.textContent = '';
        if (extra) { ref.video.muted = true; var som = bt('Ligar som', function () { ref.video.muted = !ref.video.muted; som.textContent = ref.video.muted ? 'Ligar som' : 'Desligar som'; }); }
        if (ref.palco.requestFullscreen || ref.video.webkitEnterFullscreen) bt('Tela cheia', function () { if (document.fullscreenElement) document.exitFullscreen(); else if (ref.palco.requestFullscreen) ref.palco.requestFullscreen(); else ref.video.webkitEnterFullscreen(); });
        bt('Sair', pararDeVer);
      }
      if (estado === 'fim') { if (document.fullscreenElement) document.exitFullscreen().catch(function () {}); ref.recado.textContent = extra || 'A transmissão terminou.'; bt('Fechar', pararDeVer); }
      desenharTela();
    });
    desenharTela();
  }
  function pararDeVer() {
    NFTela.sair(); var c = chat; if (!c) return;
    c.ref.palco.hidden = true; c.ref.corpo.classList.remove('com-palco'); c.ref.recado.textContent = ''; desenharTela();
  }

  async function marcarLido() {
    var c = chat;
    if (!c || !c.mensagens.length) return;
    var ate = c.mensagens[c.mensagens.length - 1].id;
    if (ate <= c.ultimoLido) return;
    c.ultimoLido = ate;
    var chave = c.espacoId + '|' + c.canal;
    naoLidas[c.espacoId] = Math.max(0, (naoLidas[c.espacoId] || 0) - (porCanal[chave] || 0)); if (!naoLidas[c.espacoId]) delete naoLidas[c.espacoId];
    delete porCanal[chave];
    atualizarBotao();
    marcarMenu();
    try {
      await api('/lido', 'POST', { espaco_id: c.espacoId, canal: c.canal, ate_id: ate });
    } catch (e) {
      c.ultimoLido = 0;
    }
  }

  function incorporar(lista, forcarRolagem) {
    var c = chat;
    var estavaNoFim = pertoDoFim();
    var deOutros = 0;
    var antes = c.mensagens.length;
    var entrou = juntar(lista);
    if (!entrou) return;
    c.mensagens.slice(antes).forEach(function (m) {
      if (m.usuario_id !== meuId()) deOutros++;
    });
    desenhar();
    if (estavaNoFim || forcarRolagem) {
      irParaOFimComFotos(c);
      c.pendentes = 0;
      c.ref.novas.classList.add('oculto');
      marcarLido();
    } else if (deOutros) {
      c.pendentes += deOutros;
      c.ref.novas.textContent = '↓ ' + c.pendentes + (c.pendentes === 1 ? ' nova mensagem' : ' novas mensagens');
      c.ref.novas.classList.remove('oculto');
    }
  }

  async function buscarNovas() {
    var c = chat;
    if (!c || c.ocupado || c.carregando || document.visibilityState !== 'visible') return;
    var canal = c.canal;
    c.ocupado = true;
    try {
      var r = await api(daConversa() + (c.cursor ? '&depois=' + c.cursor : ''), 'GET');
      if (chat !== c || c.canal !== canal) return;
      if (r.status === 403) {
        fecharChat();
        if (typeof toast === 'function') toast('Você não participa mais deste espaço.', true);
        return;
      }
      if (r.j.canal_removido) { toast('Este projeto não existe mais.', true); trocarCanal(''); return; }
      if (r.j.ok) {
        var lista = r.j.mensagens || [];
        lista.forEach(function (m) { if (m.id > c.cursor) c.cursor = m.id; });
        incorporar(lista, false);
        telaMudou(r.j.tela);
        if (lista.length >= 200) setTimeout(buscarNovas, 200);
      }
    } catch (e) {
    } finally {
      c.ocupado = false;
    }
  }

  async function carregarAnteriores() {
    var c = chat;
    if (!c || c.carregandoAntes || !c.temMais || !c.mensagens.length) return;
    var canal = c.canal;
    c.carregandoAntes = true;
    c.ref.antigas.disabled = true;
    try {
      var r = await api(daConversa() + '&antes=' + c.mensagens[0].id, 'GET');
      if (chat !== c || c.canal !== canal) return;
      if (r.j.ok) {
        var l = c.ref.lista;
        var alturaAntes = l.scrollHeight;
        var topoAntes = l.scrollTop;
        juntar(r.j.mensagens || []);
        c.temMais = !!r.j.tem_mais;
        desenhar();
        l.scrollTop = l.scrollHeight - alturaAntes + topoAntes;
      } else {
        mostrarErro(r.j.erro || 'Não foi possível carregar as mensagens anteriores.');
      }
    } catch (e) {
      mostrarErro('Sem conexão. Tente de novo.');
    } finally {
      c.carregandoAntes = false;
      if (chat === c) c.ref.antigas.disabled = false;
    }
  }

  /* ---------- escrever e enviar ---------- */
  function ajustarAltura() {
    if (!chat) return;
    var campo = chat.ref.campo;
    campo.style.height = 'auto';
    campo.style.height = Math.min(campo.scrollHeight, 120) + 'px';
  }
  function atualizarEnviar() {
    if (!chat) return;
    chat.ref.enviar.disabled = chat.enviando || (!chat.ref.campo.value.trim() && !chat.anexo);
  }
  function desenharPrevia() {
    var c = chat;
    var p = c.ref.previa;
    p.textContent = '';
    if (!c.anexo) { p.classList.add('oculto'); atualizarEnviar(); return; }
    var mini = document.createElement('div');
    mini.className = 'nf-previa-miniatura';
    if (c.anexo.previa) {
      var im = document.createElement('img');
      im.src = c.anexo.previa;
      im.alt = '';
      mini.appendChild(im);
    } else {
      mini.innerHTML = ICO.file;
    }
    var info = document.createElement('div');
    info.className = 'nf-previa-info';
    var nome = document.createElement('b');
    nome.textContent = c.anexo.nome;
    var peq = document.createElement('small');
    peq.textContent = tamanhoLegivel(c.anexo.tamanho) + (c.anexo.previa ? ' · foto reduzida para enviar' : '');
    info.appendChild(nome);
    info.appendChild(peq);
    var x = document.createElement('button');
    x.type = 'button';
    x.setAttribute('aria-label', 'Remover anexo');
    x.innerHTML = ICO.x;
    x.addEventListener('click', function () { limparAnexo(); });
    p.appendChild(mini);
    p.appendChild(info);
    p.appendChild(x);
    p.classList.remove('oculto');
    atualizarEnviar();
  }
  function limparAnexo() {
    var c = chat;
    if (!c) return;
    if (c.anexo && c.anexo.previa) URL.revokeObjectURL(c.anexo.previa);
    c.anexo = null;
    desenharPrevia();
  }
  async function anexarArquivo(file) {
    var c = chat;
    if (!c || !file) return;
    fecharPop();
    try {
      c.ref.previa.classList.remove('oculto');
      c.ref.previa.textContent = 'Preparando o arquivo...';
      var a = await prepararAnexo(file);
      if (chat !== c) return;
      if (c.anexo && c.anexo.previa) URL.revokeObjectURL(c.anexo.previa);
      c.anexo = a;
      desenharPrevia();
      c.ref.campo.focus();
    } catch (e) {
      if (chat !== c) return;
      desenharPrevia();
      mostrarErro(e.message || 'Não foi possível anexar este arquivo.');
    }
  }

  async function enviar() {
    var c = chat;
    if (!c || c.enviando) return;
    var texto = c.ref.campo.value.trim();
    if (!texto && !c.anexo) return;
    var canal = c.canal;
    c.enviando = true;
    atualizarEnviar();
    try {
      var corpo = { espaco_id: c.espacoId, canal: canal, texto: texto };
      if (c.anexo) corpo.anexo = { nome: c.anexo.nome, tipo: c.anexo.tipo, dados: c.anexo.dados };
      var r = await api('/enviar', 'POST', corpo);
      if (chat !== c) return;
      if (r.status === 403) {
        fecharChat();
        if (typeof toast === 'function') toast('Você não participa mais deste espaço.', true);
        return;
      }
      if (!r.j.ok || !r.j.mensagem) {
        mostrarErro(r.j.erro || 'Não foi possível enviar. Tente de novo.');
        return;
      }
      if (c.canal !== canal) { c.rascunhos[canal] = ''; return; }
      c.ref.campo.value = '';
      ajustarAltura();
      limparAnexo();
      fecharPop();
      incorporar([r.j.mensagem], true);
      buscarNovas();
    } catch (e) {
      mostrarErro('Sem conexão. A mensagem não foi enviada.');
    } finally {
      c.enviando = false;
      if (chat === c) {
        atualizarEnviar();
        if (window.matchMedia('(pointer:fine)').matches) c.ref.campo.focus();
      }
    }
  }

  /* ---------- painéis: emojis e anexar ---------- */
  function fecharPop() {
    var c = chat;
    if (!c || !c.ref.pop) return;
    if (c.ref.pop.parentNode) c.ref.pop.parentNode.removeChild(c.ref.pop);
    c.ref.pop = null;
    c.ref.btnEmoji.classList.remove('aberto');
    c.ref.btnAnexo.classList.remove('aberto');
  }
  function inserirEmoji(emoji) {
    var c = chat;
    var campo = c.ref.campo;
    var ini = campo.selectionStart == null ? campo.value.length : campo.selectionStart;
    var fim = campo.selectionEnd == null ? ini : campo.selectionEnd;
    if (campo.value.length - (fim - ini) + emoji.length > 2000) return;
    campo.value = campo.value.slice(0, ini) + emoji + campo.value.slice(fim);
    campo.selectionStart = campo.selectionEnd = ini + emoji.length;
    guardarRecente(emoji);
    ajustarAltura();
    atualizarEnviar();
    if (window.matchMedia('(pointer:fine)').matches) campo.focus();
  }
  function abrirEmojis() {
    var c = chat;
    var ja = c.ref.pop && c.ref.pop.classList.contains('nf-chat-emojis');
    fecharPop();
    if (ja) return;
    var pop = document.createElement('div');
    pop.className = 'nf-chat-pop nf-chat-emojis';
    var abas = document.createElement('div');
    abas.className = 'nf-emoji-abas';
    var grade = document.createElement('div');
    grade.className = 'nf-emoji-grade';
    var categorias = [['Recentes', null]].concat(EMOJIS);
    function mostrar(i) {
      abas.querySelectorAll('button').forEach(function (b, n) { b.classList.toggle('sel', n === i); });
      grade.textContent = '';
      var lista = i === 0 ? lerRecentes() : categorias[i][1];
      if (!lista.length) {
        var v = document.createElement('div');
        v.className = 'nf-emoji-vazio';
        v.textContent = 'Os emojis que você usar aparecem aqui.';
        grade.appendChild(v);
        return;
      }
      lista.forEach(function (e) {
        var b = document.createElement('button');
        b.type = 'button';
        b.textContent = e;
        b.setAttribute('aria-label', e);
        b.addEventListener('click', function () { inserirEmoji(e); if (i === 0) mostrar(0); });
        grade.appendChild(b);
      });
    }
    categorias.forEach(function (cat, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = cat[0];
      b.addEventListener('click', function () { mostrar(i); });
      abas.appendChild(b);
    });
    pop.appendChild(abas);
    pop.appendChild(grade);
    c.ref.compor.appendChild(pop);
    c.ref.pop = pop;
    c.ref.btnEmoji.classList.add('aberto');
    mostrar(lerRecentes().length ? 0 : 1);
  }
  function abrirMenuAnexo() {
    var c = chat;
    var ja = c.ref.pop && c.ref.pop.classList.contains('nf-chat-menu');
    fecharPop();
    if (ja) return;
    var pop = document.createElement('div');
    pop.className = 'nf-chat-pop nf-chat-menu';
    var b1 = document.createElement('button');
    b1.type = 'button';
    b1.innerHTML = ICO.img + '<span>Foto ou imagem</span>';
    b1.addEventListener('click', function () { c.ref.inFoto.click(); });
    var b2 = document.createElement('button');
    b2.type = 'button';
    b2.innerHTML = ICO.file + '<span>Arquivo</span>';
    b2.addEventListener('click', function () { c.ref.inArq.click(); });
    pop.appendChild(b1);
    pop.appendChild(b2);
    c.ref.compor.appendChild(pop);
    c.ref.pop = pop;
    c.ref.btnAnexo.classList.add('aberto');
  }

  function aoTeclar(e) {
    if (e.key !== 'Escape' || !chat) return;
    if (chat.ref.pop) { fecharPop(); return; }
    fecharChat();
  }

  async function abrirChat(canalInicial) {
    if (chat || !token()) return;
    if (typeof espNaHub !== 'undefined' && espNaHub) return;
    var esp = espacoSelecionado();
    if (!esp) return;

    var ref = montarJanela(esp);
    var c = chat = {
      espacoId: esp.id, ref: ref, mensagens: [], ids: {}, cursor: 0, temMais: false, ultimoLido: 0,
      pendentes: 0, ocupado: false, enviando: false, carregandoAntes: false, anexo: null,
      timer: null, timerErro: null, tela: null, rascunhos: {},
      canal: projetosDoEspaco().some(function (p) { return p.id === (canalInicial || projEspAberto); }) ? canalInicial || projEspAberto : ''
    };
    ref.btTela.addEventListener('click', alternarTela);
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', aoTeclar);

    ref.fechar.addEventListener('click', fecharChat);
    ref.antigas.addEventListener('click', carregarAnteriores);
    ref.enviar.addEventListener('click', enviar);
    ref.btnEmoji.addEventListener('click', abrirEmojis);
    ref.btnAnexo.addEventListener('click', abrirMenuAnexo);
    ref.inFoto.addEventListener('change', function () {
      var f = ref.inFoto.files && ref.inFoto.files[0];
      ref.inFoto.value = '';
      anexarArquivo(f);
    });
    ref.inArq.addEventListener('change', function () {
      var f = ref.inArq.files && ref.inArq.files[0];
      ref.inArq.value = '';
      anexarArquivo(f);
    });
    ref.campo.addEventListener('input', function () { ajustarAltura(); atualizarEnviar(); });
    ref.campo.addEventListener('mousedown', fecharPop);
    ref.campo.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && window.matchMedia('(pointer:fine)').matches) {
        e.preventDefault();
        enviar();
      }
    });
    /* colar uma imagem (Ctrl+V) */
    ref.campo.addEventListener('paste', function (e) {
      var arqs = e.clipboardData && e.clipboardData.files;
      if (arqs && arqs.length) {
        e.preventDefault();
        anexarArquivo(arqs[0]);
      }
    });
    /* arrastar e soltar */
    var arrastos = 0;
    ref.janela.addEventListener('dragenter', function (e) {
      if (!e.dataTransfer || Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') < 0) return;
      e.preventDefault();
      arrastos++;
      ref.solte.classList.add('ativo');
    });
    ref.janela.addEventListener('dragover', function (e) { e.preventDefault(); });
    ref.janela.addEventListener('dragleave', function () {
      arrastos = Math.max(0, arrastos - 1);
      if (!arrastos) ref.solte.classList.remove('ativo');
    });
    ref.janela.addEventListener('drop', function (e) {
      e.preventDefault();
      arrastos = 0;
      ref.solte.classList.remove('ativo');
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) anexarArquivo(f);
    });
    ref.novas.addEventListener('click', function () {
      irParaOFim();
      c.pendentes = 0;
      ref.novas.classList.add('oculto');
      marcarLido();
    });
    ref.lista.addEventListener('scroll', function () {
      if (chat === c && pertoDoFim()) {
        c.pendentes = 0;
        ref.novas.classList.add('oculto');
        marcarLido();
      }
    });
    ref.lista.addEventListener('click', fecharPop);

    desenharTela();
    await abrirConversa();
    if (chat === c) {
      c.timer = setInterval(buscarNovas, INTERVALO_CHAT);
      c.timerResumo = setInterval(carregarResumo, 20000);
      carregarResumo();
      if (window.matchMedia('(pointer:fine)').matches) ref.campo.focus();
    }
  }

  function fecharChat() {
    var c = chat;
    if (!c) return;
    pararDeVer();
    chat = null;
    clearInterval(c.timer);
    clearInterval(c.timerResumo);
    clearTimeout(c.timerErro);
    if (c.anexo && c.anexo.previa) URL.revokeObjectURL(c.anexo.previa);
    document.removeEventListener('keydown', aoTeclar);
    document.body.style.overflow = '';
    if (c.ref.overlay.parentNode) c.ref.overlay.parentNode.removeChild(c.ref.overlay);
    carregarResumo();
  }

  /* ---------- mensagens não lidas (todos os espaços) ---------- */
  async function carregarResumo() {
    if (!token() || typeof usuario === 'undefined' || !usuario) return;
    if (document.visibilityState !== 'visible') return;
    try {
      var r = await api('/resumo', 'GET');
      if (!r.j.ok) return;
      var novo = {};
      (r.j.espacos || []).forEach(function (x) { novo[x.espaco_id] = Number(x.nao_lidas) || 0; });
      var canais = {};
      (r.j.canais || []).forEach(function (x) { canais[x.espaco_id + '|' + x.canal] = Number(x.nao_lidas) || 0; });
      if (chat) {
        var chave = chat.espacoId + '|' + chat.canal;
        novo[chat.espacoId] = (novo[chat.espacoId] || 0) - (canais[chave] || 0); if (novo[chat.espacoId] <= 0) delete novo[chat.espacoId];
        delete canais[chave];
      }
      porCanal = canais; if (chat) desenharLado();
      var aumentou = null;
      Object.keys(novo).forEach(function (id) {
        if (resumoCarregado && novo[id] > (naoLidas[id] || 0)) aumentou = id;
      });
      var mudou = JSON.stringify(novo) !== JSON.stringify(naoLidas);
      naoLidas = novo;
      resumoCarregado = true;
      if (!mudou) return;
      atualizarBotao();
      marcarMenu();
      if (window.nfPintarSino) nfPintarSino();
      var painel = document.getElementById('view-espaco');
      if (typeof espNaHub !== 'undefined' && espNaHub && painel && !painel.classList.contains('oculto')) renderEsp();
      if (aumentou && typeof toast === 'function') {
        var nomeEsp = 'um espaço';
        (typeof espacos !== 'undefined' ? espacos : []).forEach(function (e) { if (e.id === aumentou) nomeEsp = e.nome; });
        if (!chat || chat.espacoId !== aumentou) toast('Nova mensagem em ' + nomeEsp, false);
      }
    } catch (e) {}
  }

  /* fora de Equipes a lista de espaços não está carregada: guarda os nomes para dizer de onde é a mensagem */
  var nomes = {};
  function nomeDa(id) { var e = espacos.find(function (x) { return x.id === id; }); return e ? e.nome : nomes[id]; }
  nfFontesDeAviso.push({
    atualizar: async function () {
      await carregarResumo();
      if (!Object.keys(naoLidas).some(function (id) { return naoLidas[id] > 0 && !nomeDa(id); })) return;
      try { ((await apiBruta('')).j.espacos || []).forEach(function (e) { nomes[e.id] = e.nome; }); } catch (e) {}
    },
    itens: function () {
      return Object.keys(naoLidas).filter(function (id) { return naoLidas[id] > 0; }).map(function (id) {
        var n = naoLidas[id];
        return { grupo: 'Mensagens', chave: 'chat|' + id + '|' + n, conta: true, icone: 'mensagem', titulo: nomeDa(id) || 'Equipe', sub: n === 1 ? '1 mensagem nova' : n + ' mensagens novas',
          abrir: async function () {
            if (nfEscopoAmbiente() !== 'compartilhado') abrirAmbientePelaHome('compartilhado');
            await carregarEspacos(); await entrarEspaco(id); abrirChat();
          } };
      });
    }
  });
  nfAgendarConsulta(carregarResumo, 300000, function(){
    return !!usuario && (chat || (ambiente === 'compartilhado' && !$('view-espaco').classList.contains('oculto')));
  });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && chat) buscarNovas();
  });
})();
/* ===== AJUSTES 31 - FIM ===== */

