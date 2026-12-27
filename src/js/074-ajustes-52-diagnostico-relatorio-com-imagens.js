/* ===== AJUSTES 52 - DIAGNÓSTICO: RELATÓRIO COM IMAGENS ===== */
(function () {
  if (!window.NFD || NFD.relatorio) return;
  var U = NFD.U, S = NFD.S, ex = NFD.ex, DES = NFD.desenhos || {};
  var STATUS = { afazer: 'A fazer', andamento: 'Em andamento', feita: 'Feita' };
  var TIPOEV = NFD.tipoEvNome;
  function fmtD(s) { var d = s ? new Date(s) : null; return d && !isNaN(d.getTime()) ? U.pad(d.getDate()) + '/' + U.pad(d.getMonth() + 1) + '/' + d.getFullYear() : ''; }
  function fmtP(s) { var d = U.data(s); return d ? U.pad(d.getDate()) + '/' + U.pad(d.getMonth() + 1) + '/' + d.getFullYear() : ''; }
  function espacoNome() { for (var i = 0; i < S.espacos.length; i++) if (S.espacos[i].id === S.espacoId) return S.espacos[i].nome; return ''; }
  function tabela(cab, linhas, vazio) {
    if (!linhas.length) return '<p class="vazio">' + ex(vazio || 'Nada registrado.') + '</p>';
    return '<table><thead><tr>' + cab.map(function (c) { return '<th>' + ex(c) + '</th>'; }).join('') + '</tr></thead><tbody>' + linhas.map(function (l) { return '<tr>' + l.map(function (c) { return '<td>' + (c && c.html ? c.html : ex(c)) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
  }
  function chip(t, cor) { return '<span class="chip" style="background:' + (cor || '#E8EBF7') + ';color:' + (cor ? '#fff' : '#1B1F3A') + '">' + ex(t) + '</span>'; }
  function evidenciasDe(reg) {
    var d = reg.dados || {}, mapa = {}, lista = [];
    function add(e) { if (e && e.id && !mapa[e.id]) { mapa[e.id] = 1; lista.push(e); } }
    (d.causas || []).forEach(function (c) { (c.evidencias || []).forEach(add); });
    (d.niveis || []).forEach(function (c) { (c.evidencias || []).forEach(add); });
    (d.fatores || []).forEach(function (c) { (c.evidencias || []).forEach(add); });
    (d.nos || []).forEach(function (c) { (c.evidencias || []).forEach(add); });
    return lista;
  }
  function resumoDe(reg) {
    var d = reg.dados || {}, r = [];
    if (reg.ferramenta === 'porques') {
      var n = (d.niveis || []).filter(function (x) { return x.texto; }), u = n[n.length - 1];
      r.push('Sintoma analisado: ' + (d.gatilho && d.gatilho.texto ? d.gatilho.texto : 'não descrito') + '.');
      if (u) r.push('Cadeia com ' + n.length + ' nível(is). Causa raiz registrada: ' + u.texto + (((u.evidencias || []).length) ? ' (com ' + u.evidencias.length + ' evidência(s)).' : ' (opinião, sem evidência).'));
      var op = n.filter(function (x) { return !(x.evidencias || []).length; }).length; if (op) r.push(op + ' nível(is) ficaram como opinião, sem evidência.');
    } else if (reg.ferramenta === 'ishikawa') {
      var f = (d.fatores || []).filter(function (x) { return x.texto; }), por = {};
      f.forEach(function (x) { var k = NFD.normCat(x.categoria); por[k] = (por[k] || 0) + (Number(x.peso_dias) || 0); });
      var top = Object.keys(por).sort(function (a, b) { return por[b] - por[a]; })[0];
      r.push(f.length + ' fator(es) contribuinte(s) em ' + Object.keys(por).length + ' categoria(s).');
      if (top) r.push('Categoria com mais dias de atraso atribuídos: ' + NFD.catNome(top) + ' (' + por[top] + ' dias).');
      var se = f.filter(function (x) { return !(x.evidencias || []).length; }).length; if (se) r.push(se + ' fator(es) sem evidência.');
    } else if (reg.ferramenta === 'arvore') {
      var cs = NFD.cortesArvore(d), un = cs.filter(function (s) { return s.length === 1; }).length;
      r.push('Evento-topo: ' + ((d.topo || {}).texto || 'não descrito') + '.');
      r.push((d.nos || []).length + ' causa(s) em até 3 níveis; ' + cs.length + ' caminho(s) mínimo(s) de corte, dos quais ' + un + ' ponto(s) único(s) de falha.');
    } else if (reg.ferramenta === 'riscos_ia') {
      var rs = (d.riscos || []).slice().sort(function (a, b) { return b.probabilidade * b.impacto - a.probabilidade * a.impacto; });
      r.push(rs.length + ' risco(s) registrado(s)' + (d.rejeitados ? ' (' + d.rejeitados + ' proposta(s) da IA rejeitada(s))' : '') + '.');
      rs.slice(0, 3).forEach(function (x, i) { r.push('Prioridade ' + (i + 1) + ': ' + x.titulo + ' (pontuação ' + x.probabilidade * x.impacto + ').'); });
    } else if (reg.ferramenta === 'montecarlo' && d.simulacao) {
      var s = d.simulacao;
      function dt(dias) { var x = new Date(); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() + Math.ceil(dias) - 1); return U.pad(x.getDate()) + '/' + U.pad(x.getMonth() + 1) + '/' + x.getFullYear(); }
      r.push('Projeto simulado: ' + s.projeto_nome + ' (' + s.n + ' simulações, ' + s.total + ' tarefas abertas).');
      r.push('Datas prováveis de término: P50 ' + dt(s.p50) + ', P80 ' + dt(s.p80) + ', P95 ' + dt(s.p95) + '.');
      if (NFD.simulacaoConfiavel(s)) r.push('Chance de cumprir o prazo-alvo (' + fmtP(s.alvo) + '): ' + NFD.chance(s.prob) + '.');
    }
    return r;
  }
  function desenhoDe(reg) {
    var d = reg.dados || {}, r = null;
    try {
      if (reg.ferramenta === 'porques' && DES.porques) r = DES.porques(d, {});
      else if (reg.ferramenta === 'ishikawa' && DES.ishikawa) r = DES.ishikawa(d, reg.titulo, {});
      else if (reg.ferramenta === 'arvore' && DES.arvore) r = DES.arvore(d, {});
      else if (reg.ferramenta === 'riscos_ia' && DES.matriz) r = DES.matriz(d.riscos || [], {});
      else if (reg.ferramenta === 'montecarlo' && d.simulacao && DES.histograma) r = DES.histograma(d.simulacao, {});
    } catch (e) { r = null; }
    return r ? '<div class="fig">' + r.svg + '</div>' : '';
  }
  function secao(reg, num) {
    var def = NFD.ferramentas[reg.ferramenta], d = reg.dados || {}, h = [];
    var nomeFerr = def ? def.nome : reg.ferramenta;
    h.push('<section class="diag"><h2>' + (num ? num + '. ' : '') + ex(reg.titulo) + '</h2>');
    h.push('<p class="meta">' + chip(nomeFerr, NFD.ferrCor(reg.ferramenta)) + ' ' + chip('Severidade ' + NFD.sevNome(reg.severidade), NFD.sevCor(reg.severidade)) + ' ' + chip(reg.estado === 'concluido' ? 'Concluído' : 'Rascunho') + (reg.projeto_nome ? ' ' + chip('Projeto: ' + reg.projeto_nome) : '') + '</p>');
    h.push('<p class="meta2">Criado por ' + ex(reg.criado_por_nome || 'membro do espaço') + ' em ' + fmtD(reg.criado_em) + (reg.concluido_em ? ' · concluído em ' + fmtD(reg.concluido_em) : '') + '</p>');
    var res = resumoDe(reg);
    if (res.length) h.push('<h3>Resumo</h3><ul>' + res.map(function (x) { return '<li>' + ex(x) + '</li>'; }).join('') + '</ul>');
    h.push(desenhoDe(reg));
    if (reg.ferramenta === 'porques') {
      h.push('<h3>Cadeia de causas</h3>' + tabela(['Nível', 'Causa', 'Categoria', 'Evidências', 'Dias'], (d.niveis || []).filter(function (x) { return x.texto; }).map(function (x, i) { return [String(i + 1), x.texto, NFD.catNome(NFD.normCat(x.categoria)), (x.evidencias || []).length ? String(x.evidencias.length) : 'opinião', String(x.peso_dias || 0)]; })));
    } else if (reg.ferramenta === 'ishikawa') {
      h.push('<h3>Fatores contribuintes</h3>' + tabela(['Categoria', 'Fator', 'Evidências', 'Dias'], (d.fatores || []).filter(function (x) { return x.texto; }).map(function (x) { return [NFD.catNome(NFD.normCat(x.categoria)), x.texto, (x.evidencias || []).length ? String(x.evidencias.length) : 'sem evidência', String(x.peso_dias || 0)]; })));
    } else if (reg.ferramenta === 'arvore') {
      var nm = function (id) { var n = (d.nos || []).filter(function (x) { return x.id === id; })[0]; return n ? n.texto : id; };
      h.push('<h3>Caminhos mínimos de corte</h3>' + tabela(['Tipo', 'Combinação de falhas básicas'], NFD.cortesArvore(d).slice(0, 15).map(function (s) { return [s.length === 1 ? 'Ponto único de falha' : 'Combinação de ' + s.length, s.map(nm).join(' + ')]; }), 'Nenhum caminho calculado.'));
    } else if (reg.ferramenta === 'riscos_ia') {
      h.push('<h3>Registro de riscos</h3>' + tabela(['#', 'Risco', 'Categoria', 'P', 'I', 'Pontos', 'Plano de mitigação'], (d.riscos || []).map(function (x, i) { return ['R' + (i + 1), x.titulo, NFD.catNome(NFD.normCat(x.categoria)), String(x.probabilidade), String(x.impacto), String(x.probabilidade * x.impacto), x.mitigacao || '(sem plano)']; })));
    } else if (reg.ferramenta === 'montecarlo' && d.simulacao) {
      h.push('<h3>Tarefas mais frequentes no caminho crítico</h3>' + tabela(['Tarefa', '% das simulações'], d.simulacao.criticas.map(function (c) { return [c.texto, c.pct + '%']; })));
      h.push('<h3>Qualidade do cronograma</h3>' + tabela(['Checagem', 'Resultado', 'Detalhe'], d.simulacao.checks.map(function (c) { return [c.nome, c.ok ? 'Passou' : 'Atenção', c.nota]; })));
    }
    var evs = evidenciasDe(reg);
    if (evs.length) h.push('<h3>Evidências ligadas</h3>' + tabela(['Tipo', 'Evidência'], evs.map(function (e) { return [TIPOEV[e.tipo] || e.tipo, e.resumo]; })));
    var ts = S.ctx.tarefas.filter(function (t) { return t.diag_id === reg.id; });
    h.push('<h3>Tarefas geradas</h3>' + tabela(['Tarefa', 'Responsável', 'Prazo', 'Situação'], ts.map(function (t) { return [t.titulo, t.responsavel_id ? NFD.nomeMembro(t.responsavel_id) : 'sem responsável', fmtP(t.prazo), STATUS[t.status] || t.status]; }), 'Nenhuma tarefa gerada ainda.'));
    h.push('</section>');
    return h.join('');
  }
  var CSS = '*{box-sizing:border-box}body{font-family:Inter,Segoe UI,Arial,sans-serif;color:#1B1F3A;margin:0;background:#EEF0F8;line-height:1.5}.pg{max-width:980px;margin:0 auto;padding:28px 24px 60px;background:#fff}header.cab{border-bottom:4px solid #2F5BFF;padding:0 0 14px;margin:0 0 18px}header.cab small{letter-spacing:2px;font-weight:800;font-size:11px;color:#2F5BFF}header.cab h1{margin:4px 0 4px;font-size:27px}header.cab p{margin:0;color:#6B7194;font-size:13px}.barra{position:sticky;top:0;z-index:9;display:flex;gap:10px;justify-content:flex-end;padding:10px 18px;background:#1F2547}.barra button{padding:9px 16px;border:none;border-radius:10px;font:inherit;font-weight:700;cursor:pointer;background:#fff;color:#1F2547}.barra button.p{background:#2F5BFF;color:#fff}h2{font-size:21px;margin:30px 0 6px}h3{font-size:14px;text-transform:uppercase;letter-spacing:1px;color:#6B7194;margin:20px 0 8px}.chip{display:inline-block;padding:3px 11px;border-radius:999px;font-size:12px;font-weight:700;margin:0 4px 4px 0}.meta{margin:4px 0}.meta2{margin:0 0 8px;color:#6B7194;font-size:12.5px}.fig{margin:12px 0;border:1px solid #E2E5F0;border-radius:14px;overflow:hidden;background:#F7F8FC;page-break-inside:avoid;text-align:center}.fig svg{max-width:100%;height:auto;display:block;margin:0 auto}table{width:100%;border-collapse:collapse;font-size:12.5px;margin:0 0 8px;page-break-inside:auto}th,td{border:1px solid #E2E5F0;padding:7px 9px;text-align:left;vertical-align:top}th{background:#F1F3FB;font-size:11.5px}tr{page-break-inside:avoid}.vazio{color:#6B7194;font-style:italic;font-size:13px}.kpis{display:flex;gap:10px;flex-wrap:wrap;margin:10px 0}.kpi{flex:1;min-width:130px;border:1px solid #E2E5F0;border-radius:12px;padding:10px 14px}.kpi small{display:block;color:#6B7194;font-size:11px;font-weight:700}.kpi b{font-size:22px}.diag{page-break-before:always}.diag:first-of-type{page-break-before:auto}.rodape{margin-top:34px;color:#8E96B5;font-size:11.5px;border-top:1px solid #E2E5F0;padding-top:10px}@media print{body{background:#fff}.barra{display:none}.pg{padding:0;max-width:none}@page{margin:14mm}}';
  function documento(titulo, subtitulo, corpo) {
    var agora = new Date(), quando = U.pad(agora.getDate()) + '/' + U.pad(agora.getMonth() + 1) + '/' + agora.getFullYear() + ' às ' + U.pad(agora.getHours()) + ':' + U.pad(agora.getMinutes());
    return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + ex(titulo) + '</title><style>' + CSS + '</style></head><body>' +
      '<div class="barra"><button class="p" id="rlImprimir" onclick="window.print()">Imprimir ou salvar em PDF</button><button id="rlBaixar" onclick="(function(){var c=document.documentElement.outerHTML;var b=new Blob([\'<!doctype html>\'+c],{type:\'text/html\'});var a=document.createElement(\'a\');a.href=URL.createObjectURL(b);a.download=\'relatorio-diagnostico.html\';a.click();})()">Baixar o relatório (HTML)</button></div>' +
      '<div class="pg"><header class="cab"><small>NOWFIND · DIAGNÓSTICO DE RISCOS E IMPACTOS</small><h1>' + ex(titulo) + '</h1><p>' + ex(subtitulo) + ' · gerado em ' + quando + '</p></header>' + corpo + '<p class="rodape">Relatório gerado pelo NowFind. As causas e os riscos descrevem condições do trabalho, nunca pessoas. Causas sem evidência aparecem marcadas como opinião.</p></div></body></html>';
  }
  function abrirJanela(html, nomeArq) {
    var w = null;
    try { w = window.open('', '_blank'); } catch (e) { w = null; }
    if (w && w.document) { w.document.open(); w.document.write(html); w.document.close(); return true; }
    try { var b = new Blob([html], { type: 'text/html' }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nomeArq || 'relatorio-diagnostico.html'; a.click(); if (typeof toast === 'function') toast('O navegador bloqueou a nova aba. Baixei o relatório: abra o arquivo e use Imprimir.'); } catch (e2) {}
    return false;
  }
  NFD.relatorio = {
    html: function (reg, dados) { var r = Object.assign({}, reg, { dados: dados || reg.dados }); return documento('Relatório: ' + reg.titulo, 'Espaço ' + espacoNome(), secao(r, '')); },
    abrir: function (reg, dados) { return abrirJanela(NFD.relatorio.html(reg, dados), 'relatorio-' + String(reg.titulo || 'diagnostico').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) + '.html'); }
  };
  NFD.relatorioEspaco = function () {
    var rs = S.ctx.registros, conc = rs.filter(function (r) { return r.estado === 'concluido'; }), rasc = rs.filter(function (r) { return r.estado !== 'concluido'; });
    var ts = S.ctx.tarefas, abertas = ts.filter(function (t) { return t.status !== 'feita'; }), hj = U.hoje();
    var atras = abertas.filter(function (t) { return t.prazo && U.data(t.prazo) < hj; }).length;
    var h = [];
    h.push('<div class="kpis">' + [['Diagnósticos concluídos', conc.length], ['Em rascunho', rasc.length], ['Tarefas abertas', abertas.length], ['Tarefas atrasadas', atras]].map(function (k) { return '<div class="kpi"><small>' + ex(k[0]) + '</small><b>' + k[1] + '</b></div>'; }).join('') + '</div>');
    var al = NFD.regras().slice(0, 12);
    h.push('<h2>Alertas de agora</h2>' + tabela(['Alerta', 'Projeto', 'Detalhe'], al.map(function (a) { return [NFD.REGRAS[a.regra], a.projeto_nome, a.texto]; }), 'Nenhum alerta com os dados de hoje.'));
    var cont = {};
    conc.forEach(function (r) { if (r.tipo !== 'evento') return; ((r.dados && r.dados.causas) || []).forEach(function (c) { if (!c || !(c.evidencias || []).length) return; var k = NFD.normCat(c.categoria); (cont[k] = cont[k] || { casos: {}, dias: 0, n: 0 }); cont[k].n++; cont[k].dias += Number(c.peso_dias) || 0; cont[k].casos[r.id] = 1; }); });
    var pad = Object.keys(cont).sort(function (a, b) { return cont[b].dias - cont[a].dias; });
    h.push('<h2>Categorias de causa (com evidência)</h2>' + tabela(['Categoria', 'Diagnósticos', 'Causas', 'Dias de atraso'], pad.map(function (k) { return [NFD.catNome(k), String(Object.keys(cont[k].casos).length), String(cont[k].n), String(cont[k].dias)]; }), 'Ainda não há causas com evidência em diagnósticos concluídos.'));
    h.push('<h2>Tarefas dos diagnósticos</h2>' + tabela(['Tarefa', 'Diagnóstico', 'Responsável', 'Prazo', 'Situação'], ts.map(function (t) { var r = rs.filter(function (x) { return x.id === t.diag_id; })[0]; return [t.titulo, r ? r.titulo : '', t.responsavel_id ? NFD.nomeMembro(t.responsavel_id) : 'sem responsável', fmtP(t.prazo), STATUS[t.status] || t.status]; }), 'Nenhuma tarefa gerada ainda.'));
    conc.forEach(function (r, i) { h.push(secao(r, i + 1)); });
    if (rasc.length) h.push('<h2>Diagnósticos em rascunho</h2>' + tabela(['Título', 'Ferramenta'], rasc.map(function (r) { return [r.titulo, (NFD.ferramentas[r.ferramenta] || {}).nome || r.ferramenta]; })));
    return abrirJanela(documento((S.local ? 'Relatório de diagnósticos: ' : 'Relatório do espaço ') + espacoNome(), 'Visão geral dos diagnósticos', h.join('')), S.local ? 'relatorio-de-diagnosticos.html' : 'relatorio-do-espaco.html');
  };
})();
/* ===== AJUSTES 52 - FIM ===== */

