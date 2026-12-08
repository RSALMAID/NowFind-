/* ===== AJUSTES 47 - LINHA DO TEMPO (GANTT) COM DEPENDÊNCIAS E CAMINHO CRÍTICO ===== */
(function () {
  if (!window.NFV || NFV.gantt) return;
  NFV.gantt = true;
  var U = NFV.u, h = U.h, ICO = U.ICO;

  var ZOOMS = { dia: 38, semana: 18, mes: 7 };
  var LARGURA_NOMES = 250;
  var ALTURA_CAB = 52;
  var ALTURA_LINHA = 42;
  var PROGRESSO = { afazer: 0, andamento: 50, aguardando: 30, realizado: 100, validado: 100 };
  var est = { pid: null, zoom: 'semana', critico: true, ligando: null, ocultaFeitas: false };

  var estilo = document.createElement('style');
  estilo.id = 'nfEstiloGantt';
  estilo.textContent = [
    '.nf-gt-barra{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:0 0 10px}',
    '.nf-gt-barra label{display:inline-flex;align-items:center;gap:6px;width:auto;flex:none;white-space:nowrap;margin:0;font-size:12.5px;font-weight:700}',
    '.nf-gt-barra input[type=checkbox]{accent-color:var(--azul,#2F5BFF)}',
    '.nf-gt-resumo{margin:0 0 10px;padding:10px 14px;border-radius:14px;border:1px solid var(--borda,#E2E5F0);background:var(--card,#fff);font-size:13px;line-height:1.5}',
    '.nf-gt-resumo b{font-weight:800}',
    '.nf-gt-resumo .nf-crit{color:#E5202E;font-weight:800}',
    '.nf-gt-resumo .nf-conf{color:#E5202E}',
    '.nf-gt-dica{margin:0 0 10px;padding:9px 12px;border-radius:12px;border-left:4px solid var(--azul,#2F5BFF);background:rgba(47,91,255,.12);font-size:13px}',
    '.nf-gt-rolagem{overflow:auto;border:1px solid var(--borda,#E2E5F0);border-radius:16px;background:var(--card,#fff);max-height:70vh}',
    '.nf-gt-quadro{position:relative;display:flex}',
    '.nf-gt-nomes{position:sticky;left:0;z-index:6;flex:none;background:var(--card,#fff);border-right:1px solid var(--borda,#E2E5F0)}',
    '.nf-gt-nomes .nf-gt-cab{height:' + ALTURA_CAB + 'px;display:flex;align-items:flex-end;padding:0 12px 8px;font-size:11px;font-weight:800;letter-spacing:.5px;text-transform:uppercase;opacity:.75;border-bottom:1px solid var(--borda,#E2E5F0);position:sticky;top:0;background:var(--card,#fff);z-index:3}',
    '.nf-gt-nome{height:' + ALTURA_LINHA + 'px;display:flex;align-items:center;gap:8px;padding:0 12px;border-bottom:1px solid var(--borda,#E2E5F0);font-size:13px;font-weight:700;cursor:pointer}',
    '.nf-gt-nome span.nf-t{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.nf-gt-nome i{flex:none;width:9px;height:9px;border-radius:50%;background:var(--c)}',
    '.nf-gt-nome:hover{background:rgba(127,127,127,.12)}',
    '.nf-gt-area{position:relative;flex:none}',
    '.nf-gt-meses,.nf-gt-dias{position:absolute;left:0;right:0}',
    '.nf-gt-meses{top:0;height:26px;border-bottom:1px solid var(--borda,#E2E5F0)}',
    '.nf-gt-dias{top:26px;height:26px;border-bottom:1px solid var(--borda,#E2E5F0)}',
    '.nf-gt-area .nf-mes{position:absolute;top:0;height:26px;display:flex;align-items:center;padding-left:8px;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.5px;border-left:1px solid var(--borda,#E2E5F0);opacity:.85;white-space:nowrap}',
    '.nf-gt-area .nf-dia{position:absolute;top:0;height:26px;display:flex;align-items:center;justify-content:center;font-size:10.5px;font-weight:700;border-left:1px solid var(--borda,#E2E5F0);opacity:.75}',
    '.nf-gt-area .nf-dia.nf-hoje{background:rgba(229,32,46,.16);color:#E5202E;opacity:1}',
    '.nf-gt-fds{position:absolute;top:' + ALTURA_CAB + 'px;bottom:0;background:rgba(127,127,127,.09);pointer-events:none}',
    '.nf-gt-lh{position:absolute;top:0;bottom:0;border-top:0;border-bottom:1px solid var(--borda,#E2E5F0);left:0;right:0;pointer-events:none}',
    '.nf-gt-hoje{position:absolute;top:' + ALTURA_CAB + 'px;bottom:0;width:2px;background:#E5202E;z-index:2;pointer-events:none}',
    '.nf-gt-bar{position:absolute;height:26px;z-index:3;display:flex;align-items:center;border-radius:8px;border:1px solid var(--c);background:color-mix(in srgb,var(--c) 28%,var(--card,#fff));color:inherit;font-size:11.5px;font-weight:700;overflow:hidden;cursor:grab;touch-action:none;user-select:none}',
    '.nf-gt-bar .nf-prog{position:absolute;left:0;top:0;bottom:0;background:color-mix(in srgb,var(--c) 55%,transparent);pointer-events:none}',
    '.nf-gt-bar .nf-rot{position:relative;padding:0 10px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;pointer-events:none}',
    '.nf-gt-bar.nf-critica{box-shadow:0 0 0 2px #E5202E;border-color:#E5202E}',
    '.nf-gt-bar.nf-arrastando{opacity:.85;z-index:8;box-shadow:0 8px 20px rgba(0,0,0,.35)}',
    '.nf-gt-bar .nf-borda{position:absolute;top:0;bottom:0;width:8px;cursor:ew-resize;z-index:2}',
    '.nf-gt-bar .nf-borda.e{left:0}.nf-gt-bar .nf-borda.d{right:0}',
    '.nf-gt-bar .nf-borda:hover{background:rgba(255,255,255,.35)}',
    '.nf-gt-elo{position:absolute;z-index:4;width:16px;height:16px;border-radius:50%;border:2px solid var(--c);background:var(--card,#fff);cursor:crosshair;padding:0}',
    '.nf-gt-elo:hover,.nf-gt-elo.nf-ativo{background:var(--c)}',
    '.nf-gt-marco{position:absolute;z-index:3;width:22px;height:22px;margin-left:-11px;transform:rotate(45deg);border-radius:4px;background:var(--c);border:2px solid var(--card,#fff);box-shadow:0 0 0 1px var(--c);cursor:grab;touch-action:none}',
    '.nf-gt-marco.nf-critica{box-shadow:0 0 0 2px #E5202E}',
    '.nf-gt-marcorot{position:absolute;z-index:3;font-size:11.5px;font-weight:700;white-space:nowrap;pointer-events:none}',
    '.nf-gt-svg{position:absolute;left:0;top:0;z-index:2;pointer-events:none;overflow:visible}',
    '.nf-gt-svg path.nf-seta{fill:none;stroke:#7B83A6;stroke-width:1.7}',
    '.nf-gt-svg path.nf-seta.nf-critica{stroke:#E5202E;stroke-width:2.2}',
    '.nf-gt-svg path.nf-seta.nf-conflito{stroke:#E5202E;stroke-dasharray:5 4}',
    '.nf-gt-svg path.nf-hit{fill:none;stroke:transparent;stroke-width:12;pointer-events:stroke;cursor:pointer}',
    '.nf-gt-svg path.nf-ponta{fill:#7B83A6}',
    '.nf-gt-svg path.nf-ponta.nf-critica,.nf-gt-svg path.nf-ponta.nf-conflito{fill:#E5202E}',
    '.nf-gt-semdatas{margin:12px 0 0;padding:12px 14px;border-radius:14px;border:1px dashed var(--borda,#CCC)}',
    '.nf-gt-semdatas b{display:block;margin-bottom:8px;font-size:12px;letter-spacing:.4px;text-transform:uppercase;opacity:.75}',
    '.nf-gt-semdatas button{margin:0 6px 6px 0;padding:6px 11px;border-radius:999px;border:1px solid var(--borda,#DDDDE8);background:var(--card,#fff);color:inherit;font:inherit;font-size:12.5px;font-weight:600;cursor:pointer}',
    '.nf-gt-vazio{padding:26px;text-align:center;opacity:.65;font-size:14px}',
    '.nf-gt-dica-arraste{position:fixed;z-index:100070;padding:4px 9px;border-radius:8px;background:#14172B;color:#fff;font-size:12px;font-weight:700;pointer-events:none}',
    '@media (max-width:700px){.nf-gt-nomes{max-width:150px}}'
  ].join('\n');
  document.head.appendChild(estilo);

  /* ---------- cálculo ---------- */
  function valida(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''; }
  function dadosDe(t) {
    var di = valida(t.inicio) ? U.data(t.inicio) : null;
    var df = valida(t.prazo) ? U.data(t.prazo) : null;
    if (t.marco) { var m = df || di; return m ? { ini: m, fim: m, marco: true } : null; }
    if (!di && !df) return null;
    var ini = di || df, fim = df || di;
    if (fim < ini) fim = ini;
    return { ini: ini, fim: fim, marco: false };
  }
  /* caminho crítico (CPM): a cadeia de dependências mais longa em dias */
  function calcularCPM(itens) {
    var mapa = {};
    itens.forEach(function (x) { mapa[x.t.id] = x; });
    var preds = {}, succs = {}, temElo = {};
    itens.forEach(function (x) {
      preds[x.t.id] = []; succs[x.t.id] = [];
    });
    var arestas = [];
    itens.forEach(function (x) {
      (Array.isArray(x.t.deps) ? x.t.deps : []).forEach(function (p) {
        if (!mapa[p] || p === x.t.id) return;
        preds[x.t.id].push(p);
        succs[p].push(x.t.id);
        arestas.push([p, x.t.id]);
        temElo[p] = true; temElo[x.t.id] = true;
      });
    });
    var dur = {};
    itens.forEach(function (x) { dur[x.t.id] = x.marco ? 1 : Math.max(1, U.dif(x.ini, x.fim) + 1); });
    /* ordem topológica (ciclos ficam de fora) */
    var grau = {}, fila = [], ordem = [];
    itens.forEach(function (x) { grau[x.t.id] = preds[x.t.id].length; if (!grau[x.t.id]) fila.push(x.t.id); });
    while (fila.length) {
      var id = fila.shift();
      ordem.push(id);
      succs[id].forEach(function (s) { grau[s]--; if (grau[s] === 0) fila.push(s); });
    }
    var ES = {}, EF = {};
    ordem.forEach(function (id) {
      var es = 0;
      preds[id].forEach(function (p) { if (EF[p] !== undefined) es = Math.max(es, EF[p] + 1); });
      ES[id] = es; EF[id] = es + dur[id] - 1;
    });
    var fimProj = -1;
    ordem.forEach(function (id) { if (temElo[id]) fimProj = Math.max(fimProj, EF[id]); });
    var LS = {}, LF = {};
    ordem.slice().reverse().forEach(function (id) {
      var lf = fimProj;
      succs[id].forEach(function (s) { if (LS[s] !== undefined) lf = Math.min(lf, LS[s] - 1); });
      LF[id] = lf; LS[id] = lf - dur[id] + 1;
    });
    var res = { folga: {}, critica: {}, duracao: fimProj + 1, cadeia: [], arestas: arestas, conflitos: {} };
    ordem.forEach(function (id) {
      if (!temElo[id]) return;
      res.folga[id] = LS[id] - ES[id];
      if (res.folga[id] === 0) res.critica[id] = true;
    });
    res.cadeia = ordem.filter(function (id) { return res.critica[id]; }).sort(function (a, b) { return ES[a] - ES[b]; });
    /* conflito: a tarefa seguinte começa antes de a anterior terminar (marcos podem cair no mesmo dia) */
    arestas.forEach(function (a) {
      var p = mapa[a[0]], s = mapa[a[1]];
      var folga = U.dif(p.fim, s.ini);
      if (s.marco ? folga < 0 : folga < 1) res.conflitos[a[0] + '>' + a[1]] = true;
    });
    return res;
  }
  NFV.calcularCPM = calcularCPM;

  /* ---------- desenho ---------- */
  function renderGantt(caixa, pid, irHoje) {
    var rolAntiga = caixa.querySelector('.nf-gt-rolagem');
    var salvoX = rolAntiga ? rolAntiga.scrollLeft : null;
    var salvoY = rolAntiga ? rolAntiga.scrollTop : null;
    var todas = NFV.tarefas(pid);
    if (est.pid !== pid) { est.pid = pid; est.ligando = null; }
    var itens = [];
    var semDatas = [];
    todas.forEach(function (t) {
      var d = dadosDe(t);
      if (d) itens.push({ t: t, ini: d.ini, fim: d.fim, marco: d.marco });
      else semDatas.push(t);
    });
    itens.sort(function (a, b) { return (a.ini - b.ini) || (a.fim - b.fim) || String(a.t.criadoEm || '').localeCompare(String(b.t.criadoEm || '')); });
    var cpm = calcularCPM(itens);
    var px = ZOOMS[est.zoom];
    caixa.textContent = '';

    /* barra */
    var barra = h('div', 'nf-gt-barra');
    var seg = h('div', 'nf-v-seg');
    [['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês']].forEach(function (z) {
      var b = h('button', est.zoom === z[0] ? 'nf-sel' : '', z[1]);
      b.type = 'button';
      b.setAttribute('data-zoom', z[0]);
      b.addEventListener('click', function () { est.zoom = z[0]; renderGantt(caixa, pid, true); });
      seg.appendChild(b);
    });
    barra.appendChild(seg);
    var hojeBtn = h('button', 'nf-v-btn', 'Hoje');
    hojeBtn.type = 'button';
    hojeBtn.addEventListener('click', function () { irParaHoje(caixa, false); });
    barra.appendChild(hojeBtn);
    var lab = h('label');
    var ck = document.createElement('input');
    ck.type = 'checkbox';
    ck.checked = est.critico;
    ck.addEventListener('change', function () { est.critico = ck.checked; renderGantt(caixa, pid); });
    lab.appendChild(ck);
    lab.appendChild(document.createTextNode('Destacar caminho crítico'));
    barra.appendChild(lab);
    caixa.appendChild(barra);

    /* resumo */
    var resumo = h('div', 'nf-gt-resumo');
    var nConf = 0;
    Object.keys(cpm.conflitos).forEach(function (k) { if (cpm.conflitos[k]) nConf++; });
    if (!cpm.arestas.length) {
      resumo.textContent = 'Ligue tarefas com o círculo no fim de cada barra (ou na coluna "Depende de" da Lista) para ver as dependências e o caminho crítico.';
    } else {
      var nomes = cpm.cadeia.map(function (id) { var x = itens.filter(function (i) { return i.t.id === id; })[0]; return x ? x.t.texto : ''; });
      resumo.appendChild(h('b', null, 'Caminho crítico: '));
      resumo.appendChild(h('span', 'nf-crit', nomes.join(' → ')));
      resumo.appendChild(document.createTextNode(' · ' + cpm.duracao + (cpm.duracao === 1 ? ' dia' : ' dias') + ' de duração mínima.'));
      if (nConf) resumo.appendChild(h('span', 'nf-conf', ' ' + nConf + (nConf === 1 ? ' dependência com conflito' : ' dependências com conflito') + ' (a tarefa seguinte começa antes de a anterior terminar).'));
    }
    caixa.appendChild(resumo);
    if (est.ligando) {
      var t0 = todas.filter(function (t) { return t.id === est.ligando; })[0];
      var dica = h('div', 'nf-gt-dica', 'Clique na tarefa que só pode começar depois de "' + (t0 ? t0.texto : '') + '". Esc cancela.');
      caixa.appendChild(dica);
    }

    if (!itens.length) {
      caixa.appendChild(h('div', 'nf-gt-vazio', 'Nenhuma tarefa com datas. Defina início e prazo na Lista, ou use os botões abaixo.'));
      desenharSemDatas(caixa, pid, semDatas);
      return;
    }

    /* escala de tempo */
    var hoje = U.hoje();
    var menor = itens.reduce(function (a, x) { return x.ini < a ? x.ini : a; }, itens[0].ini);
    var maior = itens.reduce(function (a, x) { return x.fim > a ? x.fim : a; }, itens[0].fim);
    if (hoje < menor) menor = hoje;
    if (hoje > maior) maior = hoje;
    var inicioEscala = U.soma(menor, -((menor.getDay() + 6) % 7) - 7);
    var dias = Math.max(35, U.dif(inicioEscala, maior) + 14);
    var largura = dias * px;
    function xDe(d) { return U.dif(inicioEscala, d) * px; }

    var rolagem = h('div', 'nf-gt-rolagem');
    var quadro = h('div', 'nf-gt-quadro');
    var nomesCol = h('div', 'nf-gt-nomes');
    nomesCol.style.width = LARGURA_NOMES + 'px';
    nomesCol.appendChild(h('div', 'nf-gt-cab', 'Tarefa'));
    itens.forEach(function (x) {
      var n = h('div', 'nf-gt-nome');
      n.setAttribute('data-id', x.t.id);
      n.style.setProperty('--c', NFV.statusInfo(x.t.status)[2]);
      n.appendChild(document.createElement('i'));
      n.appendChild(h('span', 'nf-t', x.t.texto));
      n.title = x.t.texto;
      n.addEventListener('click', function () { abrirTarefaEsp(x.t.id, pid); });
      nomesCol.appendChild(n);
    });
    var area = h('div', 'nf-gt-area');
    area.style.width = largura + 'px';
    area.style.height = (ALTURA_CAB + itens.length * ALTURA_LINHA) + 'px';
    /* cabeçalho: meses e dias */
    var meses = h('div', 'nf-gt-meses');
    var diasEl = h('div', 'nf-gt-dias');
    for (var k = 0; k < dias; k++) {
      var d = U.soma(inicioEscala, k);
      if (d.getDate() === 1 || k === 0) {
        var mesEl = h('div', 'nf-mes', U.MESES_CURTOS[d.getMonth()] + ' ' + d.getFullYear());
        mesEl.style.left = (k * px) + 'px';
        meses.appendChild(mesEl);
      }
      var dow = d.getDay();
      if (px >= 16) {
        var de = h('div', 'nf-dia' + (U.dif(hoje, d) === 0 ? ' nf-hoje' : ''), px >= 30 ? String(d.getDate()) : (dow === 1 || d.getDate() === 1 ? String(d.getDate()) : ''));
        de.style.left = (k * px) + 'px';
        de.style.width = px + 'px';
        diasEl.appendChild(de);
      } else if (dow === 1) {
        var ds = h('div', 'nf-dia', String(d.getDate()));
        ds.style.left = (k * px) + 'px';
        ds.style.width = (px * 7) + 'px';
        diasEl.appendChild(ds);
      }
      if ((dow === 0 || dow === 6) && px >= 12) {
        var f = h('div', 'nf-gt-fds');
        f.style.left = (k * px) + 'px';
        f.style.width = px + 'px';
        area.appendChild(f);
      }
    }
    area.appendChild(meses);
    area.appendChild(diasEl);
    itens.forEach(function (x, i) {
      var l = h('div', 'nf-gt-lh');
      l.style.top = (ALTURA_CAB + i * ALTURA_LINHA) + 'px';
      l.style.height = ALTURA_LINHA + 'px';
      area.appendChild(l);
    });
    var xHoje = xDe(hoje) + px / 2;
    var lh = h('div', 'nf-gt-hoje');
    lh.style.left = (xHoje - 1) + 'px';
    lh.title = 'Hoje';
    area.appendChild(lh);

    /* barras e marcos */
    var pos = {};
    itens.forEach(function (x, i) {
      var cor = NFV.statusInfo(x.t.status)[2];
      var top = ALTURA_CAB + i * ALTURA_LINHA;
      var critica = est.critico && cpm.critica[x.t.id];
      var folga = cpm.folga[x.t.id];
      var dicaTxt = x.t.texto + ' · ' + U.fmt(U.ymd(x.ini)) + (x.marco ? '' : ' a ' + U.fmt(U.ymd(x.fim))) + (folga !== undefined ? ' · folga ' + folga + (folga === 1 ? ' dia' : ' dias') : '');
      if (x.marco) {
        var cx = xDe(x.fim) + px / 2;
        var m = h('div', 'nf-gt-marco' + (critica ? ' nf-critica' : ''));
        m.setAttribute('data-id', x.t.id);
        m.setAttribute('data-tipo', 'marco');
        m.style.setProperty('--c', cor);
        m.style.left = cx + 'px';
        m.style.top = (top + (ALTURA_LINHA - 22) / 2) + 'px';
        m.title = dicaTxt;
        area.appendChild(m);
        var mr = h('div', 'nf-gt-marcorot', x.t.texto);
        mr.style.left = (cx + 34) + 'px';
        mr.style.top = (top + 12) + 'px';
        area.appendChild(mr);
        pos[x.t.id] = { x1: cx - 11, x2: cx + 11, y: top + ALTURA_LINHA / 2 };
        ligarArrasto(m, x, pid, caixa, px, 'marco');
        adicionarElo(area, x, pid, caixa, cx + 12, top, cor);
        return;
      }
      var esq = xDe(x.ini);
      var larg = Math.max(px, (U.dif(x.ini, x.fim) + 1) * px) - 2;
      var b = h('div', 'nf-gt-bar' + (critica ? ' nf-critica' : ''));
      b.setAttribute('data-id', x.t.id);
      b.setAttribute('data-tipo', 'barra');
      b.style.setProperty('--c', cor);
      b.style.left = (esq + 1) + 'px';
      b.style.top = (top + (ALTURA_LINHA - 26) / 2) + 'px';
      b.style.width = larg + 'px';
      b.title = dicaTxt;
      var prog = h('div', 'nf-prog');
      prog.style.width = (PROGRESSO[x.t.status] || 0) + '%';
      b.appendChild(prog);
      b.appendChild(h('div', 'nf-borda e'));
      b.appendChild(h('div', 'nf-borda d'));
      b.appendChild(h('span', 'nf-rot', x.t.texto));
      area.appendChild(b);
      pos[x.t.id] = { x1: esq + 1, x2: esq + 1 + larg, y: top + ALTURA_LINHA / 2 };
      ligarArrasto(b, x, pid, caixa, px, 'barra');
      adicionarElo(area, x, pid, caixa, esq + 1 + larg - 2, top, cor);
    });

    /* setas das dependências */
    var svgNS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('class', 'nf-gt-svg');
    svg.setAttribute('width', largura);
    svg.setAttribute('height', ALTURA_CAB + itens.length * ALTURA_LINHA);
    cpm.arestas.forEach(function (a) {
      var p = pos[a[0]], s = pos[a[1]];
      if (!p || !s) return;
      var conflito = !!cpm.conflitos[a[0] + '>' + a[1]];
      var critica = est.critico && cpm.critica[a[0]] && cpm.critica[a[1]];
      var cls = (conflito ? ' nf-conflito' : '') + (critica ? ' nf-critica' : '');
      var x1 = p.x2, y1 = p.y, x2 = s.x1, y2 = s.y;
      var d;
      if (x2 >= x1 + 14) d = 'M' + x1 + ' ' + y1 + ' H' + (x1 + 8) + ' V' + y2 + ' H' + (x2 - 1);
      else {
        var meio = (y1 === y2) ? y1 + ALTURA_LINHA / 2 : (y1 + y2) / 2;
        d = 'M' + x1 + ' ' + y1 + ' H' + (x1 + 8) + ' V' + (y2 > y1 ? y2 - ALTURA_LINHA / 2 + 3 : y2 + ALTURA_LINHA / 2 - 3) + ' H' + (x2 - 10) + ' V' + y2 + ' H' + (x2 - 1);
      }
      var caminho = document.createElementNS(svgNS, 'path');
      caminho.setAttribute('d', d);
      caminho.setAttribute('class', 'nf-seta' + cls);
      caminho.setAttribute('data-dep', a[0] + '>' + a[1]);
      svg.appendChild(caminho);
      var ponta = document.createElementNS(svgNS, 'path');
      ponta.setAttribute('d', 'M' + (x2 - 1) + ' ' + y2 + ' l-7 -4 v8 z');
      ponta.setAttribute('class', 'nf-ponta' + cls);
      svg.appendChild(ponta);
      var hit = document.createElementNS(svgNS, 'path');
      hit.setAttribute('d', d);
      hit.setAttribute('class', 'nf-hit');
      hit.setAttribute('data-dep', a[0] + '>' + a[1]);
      var tt = document.createElementNS(svgNS, 'title');
      tt.textContent = 'Dependência: clique para remover' + (conflito ? ' (conflito de datas)' : '');
      hit.appendChild(tt);
      hit.addEventListener('click', function () {
        var antes = NFV.tarefas(pid).filter(function (t) { return t.id === a[1]; })[0];
        var nomeP = (NFV.tarefas(pid).filter(function (t) { return t.id === a[0]; })[0] || {}).texto;
        if (!antes || !confirm('Remover a dependência?\n\n"' + antes.texto + '" deixa de depender de "' + nomeP + '".')) return;
        NFV.editar(pid, a[1], { deps: (antes.deps || []).filter(function (x) { return x !== a[0]; }) });
      });
      svg.appendChild(hit);
    });
    area.appendChild(svg);

    quadro.appendChild(nomesCol);
    quadro.appendChild(area);
    rolagem.appendChild(quadro);
    caixa.appendChild(rolagem);
    desenharSemDatas(caixa, pid, semDatas);
    if (salvoX === null || irHoje) irParaHoje(caixa, false);
    else { rolagem.scrollLeft = salvoX; rolagem.scrollTop = salvoY; }
  }
  function irParaHoje(caixa, suave) {
    var r = caixa.querySelector('.nf-gt-rolagem');
    var l = caixa.querySelector('.nf-gt-hoje');
    if (!r || !l) return;
    r.scrollLeft = Math.max(0, parseFloat(l.style.left) - 160);
  }
  function desenharSemDatas(caixa, pid, lista) {
    if (!lista.length) return;
    var c = h('div', 'nf-gt-semdatas');
    c.appendChild(h('b', null, 'Sem datas (' + lista.length + ') · clique para agendar hoje + 2 dias'));
    lista.forEach(function (t) {
      var b = h('button', null, t.texto);
      b.type = 'button';
      b.addEventListener('click', function () {
        var hj = U.hoje();
        NFV.editar(pid, t.id, { inicio: U.ymd(hj), prazo: U.ymd(U.soma(hj, 2)) });
      });
      c.appendChild(b);
    });
    caixa.appendChild(c);
  }

  /* ---------- ligar tarefas ---------- */
  function adicionarElo(area, x, pid, caixa, left, top, cor) {
    var e = h('button', 'nf-gt-elo' + (est.ligando === x.t.id ? ' nf-ativo' : ''));
    e.type = 'button';
    e.style.setProperty('--c', cor);
    e.style.left = left + 'px';
    e.style.top = (top + (ALTURA_LINHA - 16) / 2) + 'px';
    e.title = 'Ligar: a tarefa que você clicar depois só começa depois de esta terminar';
    e.setAttribute('aria-label', 'Ligar dependência a partir de ' + x.t.texto);
    e.setAttribute('data-elo', x.t.id);
    e.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
    e.addEventListener('click', function (ev) {
      ev.stopPropagation();
      est.ligando = est.ligando === x.t.id ? null : x.t.id;
      renderGantt(caixa, pid);
    });
    area.appendChild(e);
  }
  function concluirLigacao(pid, sucessora) {
    var pred = est.ligando;
    est.ligando = null;
    if (!pred || pred === sucessora) return false;
    var t = NFV.tarefas(pid).filter(function (x) { return x.id === sucessora; })[0];
    if (!t) return false;
    if ((t.deps || []).indexOf(pred) >= 0) { if (typeof toast === 'function') toast('Essas tarefas já estão ligadas.', true); return true; }
    if (NFV.criaCiclo(pid, sucessora, pred)) { if (typeof toast === 'function') toast('Não dá para ligar: isso criaria um ciclo (a outra tarefa já depende desta).', true); return true; }
    NFV.editar(pid, sucessora, { deps: (t.deps || []).concat([pred]) });
    return true;
  }

  /* ---------- arrastar, redimensionar e clicar ---------- */
  function ligarArrasto(el, x, pid, caixa, px, tipo) {
    el.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (est.ligando) return;
      var alvoBorda = e.target.classList && e.target.classList.contains('nf-borda') ? (e.target.classList.contains('e') ? 'e' : 'd') : null;
      var modo = tipo === 'marco' ? 'mover' : (alvoBorda === 'e' ? 'esq' : (alvoBorda === 'd' ? 'dir' : 'mover'));
      e.preventDefault();
      var x0 = e.clientX;
      var deltaDias = 0;
      var moveu = false;
      var dica = h('div', 'nf-gt-dica-arraste');
      document.body.appendChild(dica);
      var larg0 = parseFloat(el.style.width);
      var esq0 = parseFloat(el.style.left);
      function texto() {
        var i = x.ini, f = x.fim;
        if (modo === 'mover') { i = U.soma(x.ini, deltaDias); f = U.soma(x.fim, deltaDias); }
        else if (modo === 'esq') { i = U.soma(x.ini, deltaDias); if (i > f) i = f; }
        else { f = U.soma(x.fim, deltaDias); if (f < i) f = i; }
        return { i: i, f: f };
      }
      function mover(ev) {
        var dx = ev.clientX - x0;
        var nd = Math.round(dx / px);
        if (Math.abs(dx) > 3) moveu = true;
        if (nd === deltaDias && dica.textContent) { dica.style.left = (ev.clientX + 14) + 'px'; dica.style.top = (ev.clientY + 14) + 'px'; return; }
        deltaDias = nd;
        var r = texto();
        el.classList.add('nf-arrastando');
        if (tipo === 'barra') {
          if (modo === 'mover') el.style.left = (esq0 + deltaDias * px) + 'px';
          else if (modo === 'esq') { var nr = U.dif(r.i, x.ini); el.style.left = (esq0 - nr * px) + 'px'; el.style.width = (larg0 + nr * px) + 'px'; }
          else { el.style.width = (larg0 + U.dif(x.fim, r.f) * px) + 'px'; }
        } else {
          el.style.transform = 'translateX(' + (deltaDias * px) + 'px) rotate(45deg)';
        }
        dica.textContent = U.fmt(U.ymd(r.i)) + (tipo === 'marco' ? '' : ' → ' + U.fmt(U.ymd(r.f)));
        dica.style.left = (ev.clientX + 14) + 'px';
        dica.style.top = (ev.clientY + 14) + 'px';
      }
      function soltar() {
        document.removeEventListener('pointermove', mover, true);
        document.removeEventListener('pointerup', soltar, true);
        document.removeEventListener('pointercancel', soltar, true);
        dica.remove();
        el.classList.remove('nf-arrastando');
        if (!moveu || deltaDias === 0) {
          if (!moveu) { el.style.transform = ''; abrirTarefaEsp(x.t.id, pid); }
          else renderGantt(caixa, pid);
          return;
        }
        var r = texto();
        var m = {};
        if (tipo === 'marco') m.prazo = U.ymd(r.f);
        else {
          if (modo === 'mover') { m.inicio = U.ymd(r.i); m.prazo = U.ymd(r.f); }
          else if (modo === 'esq') { m.inicio = U.ymd(r.i); if (!valida(x.t.prazo)) m.prazo = U.ymd(r.f); }
          else { m.prazo = U.ymd(r.f); if (!valida(x.t.inicio)) m.inicio = U.ymd(r.i); }
        }
        NFV.editar(pid, x.t.id, m);
      }
      document.addEventListener('pointermove', mover, true);
      document.addEventListener('pointerup', soltar, true);
      document.addEventListener('pointercancel', soltar, true);
    });
    /* com a ligação em andamento, clicar numa tarefa conclui a dependência */
    el.addEventListener('click', function (e) {
      if (!est.ligando) return;
      e.stopPropagation();
      concluirLigacao(pid, x.t.id);
      renderGantt(caixa, pid);
    });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && est.ligando) { est.ligando = null; var c = document.getElementById('aba-linha'); if (c && est.pid) renderGantt(c, est.pid); }
  });
  /* clicar no nome da tarefa também conclui a ligação */
  document.addEventListener('click', function (e) {
    if (!est.ligando) return;
    var n = e.target.closest && e.target.closest('.nf-gt-nome');
    if (!n) return;
    e.stopPropagation();
    e.preventDefault();
    var c = document.getElementById('aba-linha');
    concluirLigacao(est.pid, n.getAttribute('data-id'));
    if (c) renderGantt(c, est.pid);
  }, true);

  NFV.renderLinha = function (caixa, pid) { renderGantt(caixa, pid); };
})();
/* ===== AJUSTES 47 - FIM ===== */
    