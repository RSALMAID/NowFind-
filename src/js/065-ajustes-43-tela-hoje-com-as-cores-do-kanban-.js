/* ===== AJUSTES 43 - TELA HOJE COM AS CORES DO KANBAN E MODO LISTA ALINHADO ===== */
(function () {
  if (document.getElementById('nfEstiloHojeLista')) return;
  var s = document.createElement('style');
  s.id = 'nfEstiloHojeLista';
  s.textContent = [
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
    '  clip-path:polygon(50% 0,62% 36%,100% 38%,70% 60%,80% 100%,50% 76%,20% 100%,30% 60%,0 38%,38% 36%)}'
  ].join('\n');
  document.head.appendChild(s);
})();
/* ===== AJUSTES 43 - FIM ===== */
