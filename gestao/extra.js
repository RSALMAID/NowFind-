'use strict';
/* NowFind Gestão: tema, comparação com o mês anterior, tendência de 6 meses e resumo de saúde.
   Arquivo à parte do painel.js: só acrescenta, não altera o que o painel já faz. */
(function () {
  var API = 'https://nowfind-ia.raul-almeida-siqueira.workers.dev/api/conta/gestao?mes=';
  var SVGNS = 'http://www.w3.org/2000/svg';
  var MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var $ = function (id) { return document.getElementById(id); };
  var mk = function (tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

  /* ---------- tema ---------- */
  function aplicarTema() {
    var t = 'escuro'; try { t = localStorage.getItem('nf_gestao_tema') || 'escuro'; } catch (e) {}
    document.documentElement.classList.toggle('claro', t === 'claro');
  }
  aplicarTema();
  function botaoTema() {
    var nav = document.querySelector('header nav'); if (!nav || $('gTema')) return;
    var b = mk('button', 'g-tema'); b.id = 'gTema'; b.type = 'button';
    var claro = document.documentElement.classList.contains('claro');
    b.setAttribute('aria-label', claro ? 'Usar modo noite' : 'Usar modo dia');
    b.textContent = claro ? '☾' : '☀';
    b.onclick = function () {
      var agora = document.documentElement.classList.contains('claro') ? 'escuro' : 'claro';
      try { localStorage.setItem('nf_gestao_tema', agora); } catch (e) {}
      aplicarTema(); b.remove(); botaoTema();
    };
    var link = nav.querySelector('a'); nav.insertBefore(b, link);
  }

  /* ---------- histórico (meses passados ficam guardados nesta aba) ---------- */
  function mesesAntes(base, n) {
    var a = Number(base.slice(0, 4)), m = Number(base.slice(5, 7)), out = [];
    for (var i = n - 1; i >= 0; i--) { var d = new Date(Date.UTC(a, m - 1 - i, 1)); out.push(d.toISOString().slice(0, 7)); }
    return out;
  }
  var memoria = {};
  function guardado(m) {
    if (memoria[m]) return memoria[m];
    try { var s = sessionStorage.getItem('nf_gestao_' + m); if (s) return (memoria[m] = JSON.parse(s)); } catch (e) {}
    return null;
  }
  function resumo(d) {
    var ia = d.ia || [];
    var soma = function (k) { return ia.reduce(function (s, r) { return s + (Number(r[k]) || 0); }, 0); };
    return { mes: d.mes, liquido: d.caixa ? d.caixa.liquido : null, bruto: d.caixa ? d.caixa.nowfind + d.caixa.library : null,
      contas: d.contas ? d.contas.total : null, novas: d.contas ? d.contas.novas : null, ia: ia.length ? soma('nanos') / 1e9 : 0,
      chamadas: soma('chamadas'), falhas: soma('falhas'), asaas: !!d.caixa };
  }
  async function buscar(m, sinal) {
    var g = guardado(m); if (g) return g;
    var token = localStorage.getItem('nowfind_token'); if (!token) return null;
    var r = await fetch(API + encodeURIComponent(m), { headers: { Authorization: 'Bearer ' + token }, cache: 'no-store', redirect: 'error', signal: sinal });
    if (!r.ok) return null;
    var j = await r.json(); if (!j.ok) return null;
    var x = resumo(j);
    memoria[m] = x;
    var atual = new Date(Date.now() - 10800000).toISOString().slice(0, 7);
    if (m < atual) { try { sessionStorage.setItem('nf_gestao_' + m, JSON.stringify(x)); } catch (e) {} }
    return x;
  }

  /* ---------- comparação com o mês anterior ---------- */
  function variacao(atual, antes, fmt) {
    if (atual == null || antes == null) return null;
    var dif = atual - antes;
    var txt = dif === 0 ? 'igual ao mês anterior' : (dif > 0 ? '▲ ' : '▼ ') + fmt(Math.abs(dif)) + ' vs mês anterior';
    return { txt: txt, cls: dif === 0 ? 'igual' : dif > 0 ? 'sobe' : 'desce' };
  }
  function marcar(idValor, v, invertido) {
    var forte = $(idValor); if (!forte) return;
    var art = forte.closest('article'); var velho = art.querySelector('.g-delta'); if (velho) velho.remove();
    if (!v) return;
    var e = mk('em', 'g-delta ' + v.cls + (invertido ? ' inv' : ''), v.txt);
    forte.after(e);
  }
  var real = function (c) { return (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); };
  var usd = function (n) { return n.toLocaleString('pt-BR', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 4 }); };

  /* ---------- gráficos de barras ---------- */
  function grafico(titulo, serie, fmt, cor, destaque) {
    var art = mk('div', 'g-graf');
    var cab = mk('div', 'g-graf-cab'); cab.append(mk('b', null, titulo));
    var ult = serie[serie.length - 1]; cab.append(mk('span', null, ult && ult.v != null ? fmt(ult.v) : '—'));
    art.append(cab);
    var W = 320, H = 130, base = 104, topo = 10, n = serie.length, larg = W / n;
    var max = Math.max.apply(null, serie.map(function (s) { return s.v || 0; }).concat([0]));
    var svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', titulo + ': ' + serie.map(function (s) { return s.rot + ' ' + (s.v == null ? 'sem dado' : fmt(s.v)); }).join(', '));
    var l = document.createElementNS(SVGNS, 'line');
    [['x1', 0], ['x2', W], ['y1', base + .5], ['y2', base + .5], ['class', 'g-eixo']].forEach(function (a) { l.setAttribute(a[0], a[1]); });
    svg.append(l);
    serie.forEach(function (s, i) {
      var x = i * larg + larg * .22, w = larg * .56;
      var h = s.v == null ? 0 : max > 0 ? Math.max(2, (s.v / max) * (base - topo)) : 2;
      var r = document.createElementNS(SVGNS, 'rect');
      [['x', x], ['y', base - h], ['width', w], ['height', h], ['rx', 5], ['fill', cor], ['opacity', i === n - 1 || destaque === i ? 1 : .45]].forEach(function (a) { r.setAttribute(a[0], a[1]); });
      var tt = document.createElementNS(SVGNS, 'title'); tt.textContent = s.rot + ': ' + (s.v == null ? 'sem dado' : fmt(s.v)); r.append(tt);
      svg.append(r);
      var t = document.createElementNS(SVGNS, 'text');
      [['x', x + w / 2], ['y', H - 8], ['text-anchor', 'middle'], ['class', 'g-rot']].forEach(function (a) { t.setAttribute(a[0], a[1]); });
      t.textContent = s.rot; svg.append(t);
    });
    art.append(svg);
    return art;
  }

  var tarefa = null;
  async function tendencia(mesBase) {
    if (tarefa) tarefa.abort();
    var ctrl = tarefa = new AbortController();
    var kpis = document.querySelector('.kpis'); if (!kpis) return;
    var card = $('gTendencia');
    if (!card) { card = mk('article', 'g-tend'); card.id = 'gTendencia'; kpis.after(card); }
    card.replaceChildren(mk('h2', null, 'Últimos 6 meses'), mk('p', 'g-carregando', 'Carregando o histórico…'));
    var meses = mesesAntes(mesBase, 6), dados = [];
    dados = await Promise.all(meses.map(function (m) { return buscar(m, ctrl.signal).catch(function () { return null; }); }));
    if (ctrl.signal.aborted) return;
    var rot = function (m) { return MESES[Number(m.slice(5, 7)) - 1]; };
    var serie = function (k) { return meses.map(function (m, i) { return { rot: rot(m), v: dados[i] ? dados[i][k] : null }; }); };
    var grade = mk('div', 'g-grafs');
    grade.append(
      grafico('Crédito líquido', serie('liquido'), real, '#3B82F6'),
      grafico('Contas novas', serie('novas'), function (n) { return String(n); }, '#22D3EE'),
      grafico('Custo de IA', serie('ia'), usd, '#F59E0B')
    );
    card.replaceChildren(mk('h2', null, 'Últimos 6 meses'), grade, mk('p', 'g-nota', 'Barras do mês escolhido em destaque. Os meses anteriores ficam guardados enquanto esta aba estiver aberta.'));
    var atual = dados[5], antes = dados[4];
    if (atual && antes) {
      marcar('net', variacao(atual.liquido, antes.liquido, real));
      marcar('gross', variacao(atual.bruto, antes.bruto, real));
      marcar('total', variacao(atual.contas, antes.contas, function (n) { return n + (n === 1 ? ' conta' : ' contas'); }));
      marcar('custo', variacao(atual.ia, antes.ia, usd), true);
    }
  }

  /* ---------- resumo de saúde ---------- */
  function saude(d) {
    var st = $('status'); if (!st) return;
    var box = $('gSaude'); if (!box) { box = mk('div', 'g-saude'); box.id = 'gSaude'; st.after(box); }
    box.replaceChildren();
    var ia = d.ia || [], falhas = ia.reduce(function (s, r) { return s + (Number(r.falhas) || 0); }, 0);
    var custo = ia.reduce(function (s, r) { return s + (Number(r.nanos) || 0); }, 0) / 1e9;
    var meta = Number(localStorage.getItem('nf_meta_usd')) || 0;
    var itens = [
      [d.caixa ? 'ok' : 'alerta', d.caixa ? 'Asaas respondeu' : 'Asaas sem resposta'],
      [falhas ? 'atencao' : 'ok', falhas ? falhas + (falhas === 1 ? ' falha de IA' : ' falhas de IA') : 'IA sem falhas'],
      [meta > 0 ? (custo / meta >= 1 ? 'alerta' : custo / meta >= .8 ? 'atencao' : 'ok') : 'neutro', meta > 0 ? 'IA em ' + Math.round(custo / meta * 100) + '% da meta' : 'Meta de IA não definida'],
      [d.contas && d.contas.novas ? 'ok' : 'neutro', (d.contas ? d.contas.novas : 0) + ' cadastros no mês']
    ];
    itens.forEach(function (it) { var c = mk('span', 'g-chip ' + it[0]); c.append(mk('i'), document.createTextNode(it[1])); box.append(c); });
  }


  /* ---------- mudanças de plano, evolução e motivos de saída ---------- */
  var SERIES = [
    ['assinou', 'Novas assinaturas', '#22C55E'],
    ['renovou', 'Renovações', '#3B82F6'],
    ['cancelou', 'Cancelamentos', '#F59E0B'],
    ['desistiu', 'Desistências (7 dias)', '#EF4444'],
    ['excluiu_conta', 'Contas excluídas', '#94A3B8']
  ];
  function svg(tag, attrs) { var e = document.createElementNS(SVGNS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; }
  function legenda(itens) {
    var l = mk('div', 'g-legenda');
    itens.forEach(function (it) { var s = mk('span'); var b = mk('i'); b.style.background = it[1]; s.append(b, document.createTextNode(it[0])); l.append(s); });
    return l;
  }
  function rotMes(m) { return MESES[Number(m.slice(5, 7)) - 1]; }
  function graficoLinhas(meses, linhas) {
    var W = 640, H = 220, esq = 34, dir = 10, topo = 12, base = 190;
    var max = 1; linhas.forEach(function (l) { l.v.forEach(function (x) { if (x != null && x > max) max = x; }); });
    max = Math.ceil(max * 1.15);
    var g = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img' });
    for (var i = 0; i <= 4; i++) {
      var y = base - (base - topo) * i / 4;
      g.append(svg('line', { x1: esq, x2: W - dir, y1: y, y2: y, class: 'g-eixo' }));
      var t = svg('text', { x: esq - 6, y: y + 4, 'text-anchor': 'end', class: 'g-rot' }); t.textContent = Math.round(max * i / 4); g.append(t);
    }
    var passo = (W - esq - dir) / (meses.length - 1);
    meses.forEach(function (m, i) { var t = svg('text', { x: esq + passo * i, y: H - 8, 'text-anchor': 'middle', class: 'g-rot' }); t.textContent = rotMes(m); g.append(t); });
    var desc = [];
    linhas.forEach(function (l) {
      var pts = [];
      l.v.forEach(function (x, i) { if (x != null) pts.push([esq + passo * i, base - (base - topo) * x / max, x, i]); });
      if (!pts.length) return;
      g.append(svg('polyline', { points: pts.map(function (p) { return p[0] + ',' + p[1]; }).join(' '), fill: 'none', stroke: l.cor, 'stroke-width': 3, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'stroke-dasharray': l.tracejada ? '6 5' : '' }));
      pts.forEach(function (p) { var c = svg('circle', { cx: p[0], cy: p[1], r: 3.5, fill: l.cor }); var tt = svg('title', {}); tt.textContent = l.nome + ' em ' + rotMes(meses[p[3]]) + ': ' + p[2]; c.append(tt); g.append(c); });
      desc.push(l.nome + ' termina em ' + pts[pts.length - 1][2]);
    });
    g.setAttribute('aria-label', 'Evolução em 12 meses. ' + desc.join('. '));
    return g;
  }
  function graficoBarras(meses, mud) {
    var W = 640, H = 220, esq = 34, dir = 10, topo = 12, base = 190;
    var ser = SERIES.filter(function (s) { return mud[s[0]]; });
    var max = 1; ser.forEach(function (s) { meses.forEach(function (m) { if (mud[s[0]][m] > max) max = mud[s[0]][m]; }); });
    max = Math.ceil(max * 1.15);
    var g = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Mudanças por mês nos últimos 12 meses' });
    for (var i = 0; i <= 4; i++) {
      var y = base - (base - topo) * i / 4;
      g.append(svg('line', { x1: esq, x2: W - dir, y1: y, y2: y, class: 'g-eixo' }));
      var t = svg('text', { x: esq - 6, y: y + 4, 'text-anchor': 'end', class: 'g-rot' }); t.textContent = Math.round(max * i / 4); g.append(t);
    }
    var larg = (W - esq - dir) / meses.length, bw = Math.max(2, (larg * .8) / ser.length);
    meses.forEach(function (m, i) {
      var x0 = esq + larg * i + larg * .1;
      ser.forEach(function (s, k) {
        var v = mud[s[0]][m] || 0, h = v ? Math.max(2, (base - topo) * v / max) : 0;
        if (!h) return;
        var r = svg('rect', { x: x0 + bw * k, y: base - h, width: bw - 1, height: h, rx: 2, fill: s[2] });
        var tt = svg('title', {}); tt.textContent = s[1] + ' em ' + rotMes(m) + ': ' + v; r.append(tt); g.append(r);
      });
      var t = svg('text', { x: esq + larg * i + larg / 2, y: H - 8, 'text-anchor': 'middle', class: 'g-rot' }); t.textContent = rotMes(m); g.append(t);
    });
    return g;
  }
  function movimentos(d) {
    var mv = d && d.movimentos;
    var ancora = $('gTendencia') || document.querySelector('.kpis');
    var card = $('gMovimentos');
    if (!mv || !ancora) { if (card) card.remove(); return; }
    if (!card) { card = mk('article', 'g-mov'); card.id = 'gMovimentos'; ancora.after(card); }
    var mes = mv.meses[mv.meses.length - 1];
    var total = function (t) { return (mv.mudancas[t] || {})[mes] || 0; };
    var chips = mk('div', 'g-num-mov');
    SERIES.forEach(function (s) { var c = mk('div'); var b = mk('b', null, String(total(s[0]))); b.style.color = s[2]; c.append(b, mk('span', null, s[1])); chips.append(c); });
    var ev = mk('div', 'g-graf g-graf-largo');
    ev.append(mk('div', 'g-graf-cab'));
    ev.firstChild.append(mk('b', null, 'Evolução em 12 meses'));
    ev.append(graficoLinhas(mv.meses, [
      { nome: 'Contas', v: mv.evolucao.contas, cor: '#8C97FF' },
      { nome: 'Assinantes (estimado)', v: mv.evolucao.assinantes, cor: '#22C55E', tracejada: true }
    ]));
    ev.append(legenda([['Contas existentes', '#8C97FF'], ['Assinantes Time e Pro (estimado)', '#22C55E']]));
    var mu = mk('div', 'g-graf g-graf-largo');
    mu.append(mk('div', 'g-graf-cab')); mu.firstChild.append(mk('b', null, 'Mudanças por mês'));
    mu.append(graficoBarras(mv.meses, mv.mudancas));
    mu.append(legenda(SERIES.map(function (s) { return [s[1], s[2]]; })));
    var mot = mk('div', 'g-motivos');
    mot.append(mk('h3', null, 'Por que saíram em ' + rotMes(mes)));
    var soma = mv.motivos.reduce(function (a, m) { return a + m.n; }, 0);
    if (!soma) mot.append(mk('p', 'g-nota', 'Nenhum cancelamento, desistência ou exclusão neste mês.'));
    mv.motivos.forEach(function (m) {
      var l = mk('div', 'g-mot-linha');
      var barra = mk('i'); var em = mk('em'); em.style.width = Math.round(m.n / soma * 100) + '%'; barra.append(em);
      l.append(mk('span', null, m.rotulo), barra, mk('b', null, m.n + ' · ' + Math.round(m.n / soma * 100) + '%'));
      mot.append(l);
    });
    if (mv.comentarios.length) {
      mot.append(mk('h3', null, 'Comentários'));
      var ul = mk('ul', 'g-coment');
      mv.comentarios.forEach(function (c) { var li = mk('li'); li.append(mk('q', null, c.comentario), mk('small', null, c.rotulo + ' · ' + new Date(c.criado_em).toLocaleDateString('pt-BR'))); ul.append(li); });
      mot.append(ul);
    }
    var grade = mk('div', 'g-mov-grade'); grade.append(ev, mu);
    card.replaceChildren(mk('h2', null, 'Assinaturas e saídas'), chips, grade, mot,
      mk('p', 'g-nota', 'Contagens anônimas, registradas a partir de 17/12/2026. Assinantes estimados a partir do total atual e das mudanças do mês; cancelamentos só saem do total quando o período pago acaba.'));
  }

  /* ---------- liga no painel ---------- */
  if (typeof render === 'function') {
    var base = render;
    render = function (dados) {
      base(dados);
      try { botaoTema(); saude(dados); tendencia(dados.mes || mes); movimentos(dados); } catch (e) {}
    };
  }
  addEventListener('pagehide', function () { if (tarefa) tarefa.abort(); });
})();
