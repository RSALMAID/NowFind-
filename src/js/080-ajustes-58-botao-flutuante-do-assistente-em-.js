/* ===== AJUSTES 58 - BOTÃO FLUTUANTE DO ASSISTENTE EM QUALQUER TELA ===== */
(function () {
  var raiz = document.getElementById('nfAssist');
  if (!raiz || document.getElementById('nfFab')) return;
  var origem = raiz.parentNode, depois = raiz.nextSibling;

  var estilo = document.createElement('style');
  estilo.textContent = [
    '#nfFab{position:fixed;right:max(16px,env(safe-area-inset-right));bottom:max(18px,calc(env(safe-area-inset-bottom) + 12px));z-index:9000;width:58px;height:58px;border:0;border-radius:10px;padding:0;display:none;align-items:center;justify-content:center;cursor:pointer;background:transparent;box-shadow:none}',
    '@media (max-width:899px){#nfFab{bottom:calc(76px + env(safe-area-inset-bottom));width:52px;height:52px}}',
    '#nfFab:focus-visible{outline:2px solid #3B82F6;outline-offset:2px}',
    '#nfFab.on{display:inline-flex}',
    '#nfFab svg{width:26px;height:26px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}',
    '#nfFab:active{transform:scale(.94)}',
    '#nfFabFundo{position:fixed;inset:0;z-index:100060;background:rgba(5,8,20,.55);display:flex;align-items:flex-end;justify-content:center}',
    '@media (min-width:700px){#nfFabFundo{align-items:center}}',
    '#nfFabFolha{width:100%;max-width:560px;max-height:88vh;max-height:88dvh;display:flex;flex-direction:column;gap:10px;padding:16px 16px calc(16px + env(safe-area-inset-bottom));border-radius:24px 24px 0 0;color:var(--n-tx,var(--tx,#14213D));background:var(--n-card,var(--card,#fff));box-shadow:0 -10px 50px rgba(0,0,0,.45);overflow:auto}',
    '@media (min-width:700px){#nfFabFolha{border-radius:24px;max-height:82vh}}',
    '#nfFabFolha .nf-fab-topo{display:flex;align-items:center;justify-content:space-between;gap:10px}',
    '#nfFabFolha .nf-fab-topo b{font-size:17px}',
    '#nfFabFolha .nf-fab-topo button{border:0;border-radius:10px;padding:7px 11px;background:rgba(255,255,255,.2);color:inherit;font:inherit;font-size:13px;font-weight:700;cursor:pointer}',
    '#nfFabFolha .nf-as-msgs{max-height:42vh}'
  ].join('\n');
  document.head.appendChild(estilo);

  var fab = document.createElement('button');
  fab.type = 'button'; fab.id = 'nfFab';
  fab.setAttribute('aria-label', 'Abrir o assistente');
  fab.title = 'Assistente';
  fab.innerHTML = '<span class="nf-robo nf-robo-parado" aria-hidden="true"></span>';
  document.body.appendChild(fab);

  var fundo = null;
  var niveis = [100, 120, 145, 170];
  var nivel = 0;
  try {
    var salvo = niveis.indexOf(Number(localStorage.getItem('nowfind_assistente_zoom')));
    if (salvo >= 0) nivel = salvo;
  } catch (e) {}

  function atualizar() {
    fab.classList.toggle('on', typeof tokenAtual === 'function' && !!tokenAtual() && !fundo);
  }
  function abrir(mostrarSugestoes) {
    if (fundo) return;
    fundo = document.createElement('div'); fundo.id = 'nfFabFundo';
    var folha = document.createElement('div'); folha.id = 'nfFabFolha';
    folha.setAttribute('role', 'dialog'); folha.setAttribute('aria-modal', 'true'); folha.setAttribute('aria-label', 'Assistente');
    var topo = document.createElement('div'); topo.className = 'nf-fab-topo';
    var t = document.createElement('b'); t.textContent = 'Assistente'; topo.appendChild(t);
    var dir = document.createElement('div'); dir.className = 'nf-fab-acoes';
    var zoom = document.createElement('div'); zoom.className = 'nf-fab-zoom'; zoom.setAttribute('role', 'group'); zoom.setAttribute('aria-label', 'Zoom do assistente');
    var menos = document.createElement('button'); menos.type = 'button'; menos.textContent = '−'; menos.setAttribute('aria-label', 'Diminuir zoom');
    var total = document.createElement('button'); total.type = 'button'; total.setAttribute('aria-live', 'polite');
    var mais = document.createElement('button'); mais.type = 'button'; mais.textContent = '+'; mais.setAttribute('aria-label', 'Aumentar zoom');
    function aplicarZoom(){
      var valor = niveis[nivel];
      folha.style.setProperty('--nf-as-zoom', String(valor / 100));
      total.textContent = valor + '%';
      total.setAttribute('aria-label', 'Restaurar zoom. Atual: ' + valor + '%');
      menos.disabled = nivel === 0;
      mais.disabled = nivel === niveis.length - 1;
      try { localStorage.setItem('nowfind_assistente_zoom', String(valor)); } catch (e) {}
    }
    menos.onclick = function(){ nivel--; aplicarZoom(); };
    mais.onclick = function(){ nivel++; aplicarZoom(); };
    total.onclick = function(){ nivel = 0; aplicarZoom(); };
    zoom.append(menos,total,mais);
    dir.appendChild(zoom);
    aplicarZoom();
    var lim = document.createElement('button'); lim.type = 'button'; lim.textContent = 'Limpar';
    lim.onclick = function () { var o = document.querySelector('.nf-as-limpar'); if (o && !o.hidden) o.click(); };
    var x = document.createElement('button'); x.type = 'button'; x.textContent = 'Fechar'; x.onclick = fechar;
    dir.appendChild(lim); dir.appendChild(x); topo.appendChild(dir);
    folha.appendChild(topo);
    if (mostrarSugestoes === true) {
      folha.classList.add('tem-sugestoes');
      var sugestoes = document.createElement('div');
      sugestoes.className = 'nf-fab-sugestoes';
      ['Organizar minha semana','Quais tarefas têm prazo hoje?','Criar uma tarefa'].forEach(function(pedido){
        var b = document.createElement('button');
        b.type = 'button';
        b.textContent = pedido;
        b.onclick = function(){
          var campo = document.getElementById('nfAssistCampo');
          campo.value = pedido;
          campo.dispatchEvent(new Event('input',{bubbles:true}));
          campo.focus();
        };
        sugestoes.appendChild(b);
      });
      folha.appendChild(sugestoes);
    }
    raiz.dispatchEvent(new Event('nf-assistente-aberto'));
    folha.appendChild(raiz);          /* o mesmo assistente (texto, voz, histórico) muda de lugar */
    fundo.appendChild(folha);
    fundo.addEventListener('click', function (e) { if (e.target === fundo) fechar(); });
    document.body.appendChild(fundo);
    document.body.classList.add('nf-assistente-aberto');
    atualizar();
    setTimeout(function () { var c = document.getElementById('nfAssistCampo'); if (c) c.focus(); }, 80);
  }
  function fechar() {
    if (!fundo) return;
    if (origem) origem.insertBefore(raiz, depois && depois.parentNode === origem ? depois : null);
    fundo.remove(); fundo = null;
    document.body.classList.remove('nf-assistente-aberto');
    atualizar();
    if (fab.classList.contains('on')) fab.focus();
  }
  fab.addEventListener('click', function(){ abrir(true); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && fundo) { var g = document.querySelector('#nfAssist .nf-as-voz.ativo'); if (!g) fechar(); } });
  document.addEventListener('nf:tela', atualizar);
  atualizar();
  window.NFAssistenteFlutuante = { abrir: abrir, fechar: fechar };
})();
/* ===== AJUSTES 58 - FIM ===== */
