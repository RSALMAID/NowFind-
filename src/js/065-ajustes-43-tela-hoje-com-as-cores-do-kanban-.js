/* ===== AJUSTES 43 - TELA HOJE COM AS CORES DO KANBAN E MODO LISTA ALINHADO ===== */
(function () {
  if (document.getElementById('nfEstiloHojeLista')) return;
  var s = document.createElement('style');
  s.id = 'nfEstiloHojeLista';
  s.textContent = [
    /* resumo da tela Hoje: uma coluna do kanban por cartão, com as mesmas cores */
    '#painelHoje .stats{grid-template-columns:repeat(5,minmax(0,1fr))}',
    '#painelHoje .stats div{--c:#8E96B5;border-top:4px solid var(--c);background:color-mix(in srgb,var(--c) 9%,var(--card,#fff))}',
    '#painelHoje .stats div[data-alvo="afazer"]{--c:#8E96B5}',
    '#painelHoje .stats div[data-alvo="andamento"]{--c:#FFD600}',
    '#painelHoje .stats div[data-alvo="aguardando"]{--c:#FF8A1F}',
    '#painelHoje .stats div[data-alvo="realizado"]{--c:#22B573}',
    '#painelHoje .stats div[data-alvo="validado"]{--c:#2F5BFF}',
    '#painelHoje .stats div::before{content:"";display:block;width:9px;height:9px;margin:0 auto 6px;border-radius:50%;background:var(--c)}',
    '@media (max-width:700px){#painelHoje .stats{grid-template-columns:repeat(3,minmax(0,1fr))}}',
    /* modo lista: colunas com largura fixa, tudo alinhado */
    '.lista-esp .card-esp{display:grid;grid-template-columns:minmax(190px,200px) minmax(0,1fr) auto;align-items:center;gap:12px}',
    '.lista-esp .ce-topo{display:grid;grid-template-columns:118px 20px 32px;align-items:center;gap:6px;min-width:0;margin:0}',
    '.lista-esp .ce-topo .chip-status{grid-column:1;white-space:nowrap}',
    '.lista-esp .ce-topo .ce-prio{grid-column:2;justify-self:center}',
    '.lista-esp .ce-topo .ce-avancar{grid-column:3;justify-self:end}',
    '.lista-esp .ce-titulo{min-width:0;margin:0;overflow:hidden;text-overflow:ellipsis}',
    '.lista-esp .ce-rodape{min-width:90px;display:flex;justify-content:flex-end;align-items:center;gap:8px}',
    '@media (max-width:760px){',
    '  .lista-esp .card-esp{grid-template-columns:minmax(0,1fr) auto;gap:6px 10px}',
    '  .lista-esp .ce-titulo{grid-column:1 / -1;grid-row:1;white-space:normal}',
    '  .lista-esp .ce-topo{grid-column:1;grid-row:2;grid-template-columns:auto auto auto;justify-content:start}',
    '  .lista-esp .ce-rodape{grid-column:2;grid-row:2;min-width:0}',
    '}',
    /* prioridades sem emoji: ponto vermelho (urgente) e estrela (importante) */
    '.ce-prio{font-size:0;display:inline-grid;place-items:center;width:18px;height:18px;line-height:0}',
    '.ce-prio[title="Urgente"]::before{content:"";width:10px;height:10px;border-radius:50%;background:#E5202E;box-shadow:0 0 0 3px rgba(229,32,46,.22)}',
    '.ce-prio:not([title="Urgente"])::before{content:"";width:14px;height:14px;background:#FFB300;',
    '  clip-path:polygon(50% 0,62% 36%,100% 38%,70% 60%,80% 100%,50% 76%,20% 100%,30% 60%,0 38%,38% 36%)}',
    /* ícones padronizados na tela Hoje (no lugar de ⏳ 📥 📋 🔴 ⭐) */
    '.nf-ico-tit{display:inline-grid;place-items:center;vertical-align:-4px;margin-right:7px;line-height:0}',
    '.nf-ico-tit svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}',
    '.nf-pr{display:inline-block;flex:none;width:10px;height:10px;margin-right:8px;border-radius:50%;vertical-align:0}',
    '.nf-pr.urg{background:#E5202E;box-shadow:0 0 0 3px rgba(229,32,46,.22)}',
    '.nf-pr.imp{width:13px;height:13px;background:#FFB300;border-radius:0;',
    '  clip-path:polygon(50% 0,62% 36%,100% 38%,70% 60%,80% 100%,50% 76%,20% 100%,30% 60%,0 38%,38% 36%)}'
  ].join('\n');
  document.head.appendChild(s);

  /* título "Foco agora" sem o raio */
  var h = document.querySelector('#painelHoje .secao h3');
  if (h && /Foco agora/.test(h.textContent)) h.textContent = 'Foco agora';

  /* cartão novo: Realizado (entre Aguardando e Validado) */
  var stats = document.querySelector('#painelHoje .stats');
  var validados = stats && stats.querySelector('[data-alvo="validado"]');
  if (stats && validados && !document.getElementById('hjRealizados')) {
    var card = document.createElement('div');
    card.setAttribute('data-alvo', 'realizado');
    var n = document.createElement('strong');
    n.id = 'hjRealizados';
    n.textContent = '0';
    var r = document.createElement('span');
    r.textContent = 'Realizado';
    card.appendChild(n);
    card.appendChild(r);
    stats.insertBefore(card, validados);
    card.addEventListener('click', function () {
      if (typeof irParaColuna === 'function') irParaColuna('realizado');
    });
    var validSpan = validados.querySelector('span');
    if (validSpan) validSpan.textContent = 'Validado (7 dias)';
  }
  /* troca os emojis da tela Hoje pelos ícones do app */
  var SVG_TIT = {
    '⏳': '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    '📥': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13l2.5-7h11L20 13"/><path d="M4 13v5a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 18v-5h-4.5l-1 2h-5l-1-2z"/></svg>',
    '📋': '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="4" width="14" height="17" rx="2.6"/><path d="M9 4h6v3H9z"/><path d="M9 14l2 2 4-4"/></svg>'
  };
  function padronizarIcones() {
    document.querySelectorAll('#view-hoje h3, #view-hoje b, #cardRevisao b, #view-hoje h4').forEach(function (e) {
      var no = e.firstChild;
      if (!no || no.nodeType !== 3) return;
      var m = /^\s*(⏳|📥|📋)\s*/.exec(no.nodeValue);
      if (!m) return;
      var ic = document.createElement('span');
      ic.className = 'nf-ico-tit';
      ic.innerHTML = SVG_TIT[m[1]];
      no.nodeValue = no.nodeValue.slice(m[0].length);
      e.insertBefore(ic, no);
    });
    var alvo = document.getElementById('view-hoje');
    if (!alvo) return;
    var it = document.createTreeWalker(alvo, NodeFilter.SHOW_TEXT, null);
    var lista = [];
    var n;
    while ((n = it.nextNode())) if (/^\s*(🔴|⭐)\s/.test(n.nodeValue)) lista.push(n);
    lista.forEach(function (no) {
      var m = /^(\s*)(🔴|⭐)\s/.exec(no.nodeValue);
      var pt = document.createElement('span');
      pt.className = 'nf-pr ' + (m[2] === '🔴' ? 'urg' : 'imp');
      no.nodeValue = no.nodeValue.slice(m[0].length);
      no.parentNode.insertBefore(pt, no);
    });
  }
  function contarRealizados() {
    var el = document.getElementById('hjRealizados');
    if (!el) return;
    el.textContent = dados.itens.filter(function (i) { return i.status === 'realizado'; }).length;
  }
  var renderPainelBase = renderPainelHoje;
  renderPainelHoje = function () {
    renderPainelBase.apply(this, arguments);
    contarRealizados();
    padronizarIcones();
  };
  contarRealizados();
  padronizarIcones();
})();
/* ===== AJUSTES 43 - FIM ===== */
