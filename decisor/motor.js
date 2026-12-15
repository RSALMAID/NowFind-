/* NowFind Decisor: motor de análise.
   Tudo roda no aparelho. Funções puras, reproduzíveis (semente por decisão). */
(function (raiz) {
'use strict';

/* ---------- aleatório reproduzível ---------- */
function semente(txt) { let h = 2166136261; for (const c of String(txt)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function gerador(s) { let a = s >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function normal(r) { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
function gama(r, k) {
  if (k < 1) { const u = r(); return gama(r, 1 + k) * Math.pow(u, 1 / k); }
  const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d);
  for (;;) { let x, v; do { x = normal(r); v = 1 + c * x; } while (v <= 0); v = v * v * v; const u = r(); if (u < 1 - 0.0331 * x * x * x * x) return d * v; if (Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v; }
}
function dirichlet(r, alfas) { const g = alfas.map(a => gama(r, Math.max(a, 0.05))); const s = g.reduce((x, y) => x + y, 0) || 1; return g.map(x => x / s); }
function triangular(r, a, m, b) {
  if (!(b > a)) return m;
  const u = r(), f = (m - a) / (b - a);
  return u < f ? a + Math.sqrt(u * (b - a) * (m - a)) : b - Math.sqrt((1 - u) * (b - a) * (b - m));
}

/* ---------- utilidades ---------- */
const num = v => { if (typeof v === 'number') return isFinite(v) ? v : null; let t = String(v == null ? '' : v).trim(); if (!t) return null; if (t.indexOf(',') >= 0) t = t.replace(/\./g, '').replace(',', '.'); const n = parseFloat(t); return isFinite(n) ? n : null; };
const soma = a => a.reduce((x, y) => x + y, 0);
const media = a => a.length ? soma(a) / a.length : 0;
function quantil(ordenado, p) { if (!ordenado.length) return 0; const i = (ordenado.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return ordenado[lo] + (ordenado[hi] - ordenado[lo]) * (i - lo); }
function correlacao(a, b) { const ma = media(a), mb = media(b); let n = 0, da = 0, db = 0; for (let i = 0; i < a.length; i++) { n += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; } return da && db ? n / Math.sqrt(da * db) : 0; }

/* ---------- célula de nota: mínimo, provável, máximo ---------- */
function celula(c) {
  const p = num(c && c.prov); if (p === null) return null;
  let a = num(c.min), b = num(c.max);
  if (a === null) a = p; if (b === null) b = p;
  if (a > p) a = p; if (b < p) b = p;
  return {min: a, prov: p, max: b};
}

/* ---------- função de valor: transforma número em 0..1 ---------- */
function curva(t, tipo) {
  t = Math.max(0, Math.min(1, t));
  if (tipo === 'decrescente') return (1 - Math.exp(-3 * t)) / (1 - Math.exp(-3));
  if (tipo === 'crescente') return (Math.exp(3 * t) - 1) / (Math.exp(3) - 1);
  return t;
}
function faixaCriterio(cr, opcoes, notas) {
  if (cr.escala === 'nota') return {lo: 0, hi: 10};
  let lo = Infinity, hi = -Infinity;
  opcoes.forEach(o => { const c = celula((notas[o.id] || {})[cr.id]); if (c) { lo = Math.min(lo, c.min); hi = Math.max(hi, c.max); } });
  if (!isFinite(lo)) return {lo: 0, hi: 1};
  if (hi === lo) { hi = lo + 1; }
  return {lo, hi};
}
function valor(x, cr, fx) {
  let t = (x - fx.lo) / (fx.hi - fx.lo);
  if (cr.sentido === 'min') t = 1 - t;
  return curva(t, cr.curva || 'linear');
}

/* ---------- AHP: pesos por comparação aos pares e consistência ---------- */
const RI = [0, 0, 0, 0.58, 0.9, 1.12, 1.24, 1.32, 1.41, 1.45, 1.49, 1.51, 1.48, 1.56, 1.57, 1.59];
function razaoPar(v) { v = Math.round(num(v) || 0); return v > 0 ? v + 1 : v < 0 ? 1 / (1 - v) : 1; }
function ahp(ids, pares) {
  const n = ids.length;
  if (n === 0) return {pesos: [], cr: 0, lambda: 0, pior: null};
  if (n === 1) return {pesos: [1], cr: 0, lambda: 1, pior: null};
  const M = ids.map((a, i) => ids.map((b, j) => {
    if (i === j) return 1;
    const k1 = a + '|' + b, k2 = b + '|' + a;
    if (pares && pares[k1] != null) return razaoPar(pares[k1]);
    if (pares && pares[k2] != null) return 1 / razaoPar(pares[k2]);
    return 1;
  }));
  let w = ids.map(() => 1 / n);
  for (let it = 0; it < 100; it++) {
    const nw = M.map(l => soma(l.map((x, j) => x * w[j])));
    const s = soma(nw); const nn = nw.map(x => x / s);
    const dif = soma(nn.map((x, i) => Math.abs(x - w[i]))); w = nn; if (dif < 1e-10) break;
  }
  const Mw = M.map(l => soma(l.map((x, j) => x * w[j])));
  const lambda = media(Mw.map((x, i) => x / w[i]));
  const ci = (lambda - n) / (n - 1);
  const cr = n > 2 ? ci / (RI[Math.min(n, RI.length - 1)] || 1.59) : 0;
  /* o par mais incoerente: maior desvio entre o julgamento e a razão dos pesos */
  let pior = null, maior = 0;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const desvio = Math.abs(Math.log(M[i][j] / (w[i] / w[j])));
    if (desvio > maior) { maior = desvio; pior = {a: ids[i], b: ids[j], dito: M[i][j], coerente: w[i] / w[j]}; }
  }
  return {pesos: w, cr, lambda, pior};
}
function pesosDiretos(ids, direto) {
  const v = ids.map(id => Math.max(0, num(direto && direto[id]) == null ? 50 : num(direto[id])));
  const s = soma(v) || 1; return v.map(x => x / s);
}
function pesosParticipante(ids, p) {
  if (p.modo === 'direto') return {pesos: pesosDiretos(ids, p.direto), cr: 0, pior: null};
  return ahp(ids, p.pares || {});
}

/* ---------- métodos multicritério ---------- */
function saw(V, w) { return V.map(l => soma(l.map((v, j) => v * w[j]))); }
function topsis(V, w) {
  const m = V[0] ? V[0].length : 0;
  const P = V.map(l => l.map((v, j) => v * w[j]));
  const ideal = [], anti = [];
  for (let j = 0; j < m; j++) { const col = P.map(l => l[j]); ideal.push(Math.max(...col)); anti.push(Math.min(...col)); }
  return P.map(l => { const dp = Math.sqrt(soma(l.map((v, j) => (v - ideal[j]) ** 2))), dn = Math.sqrt(soma(l.map((v, j) => (v - anti[j]) ** 2))); return dp + dn ? dn / (dp + dn) : 0.5; });
}
function promethee(V, w, p) {
  p = p || 0.3; const n = V.length; if (n < 2) return V.map(() => 0);
  const pi = (a, b) => soma(V[a].map((v, j) => { const d = v - V[b][j]; return w[j] * (d <= 0 ? 0 : d >= p ? 1 : d / p); }));
  return V.map((_, a) => { let mais = 0, menos = 0; for (let b = 0; b < n; b++) if (b !== a) { mais += pi(a, b); menos += pi(b, a); } return (mais - menos) / (n - 1); });
}
const ranking = s => s.map((v, i) => [v, i]).sort((x, y) => y[0] - x[0]).map(x => x[1]);

/* ---------- análise completa de "escolher entre opções" ---------- */
function analisarEscolha(dec, op) {
  op = op || {};
  const N = op.simulacoes || 10000;
  const opcoes = (dec.opcoes || []).filter(o => String(o.nome || '').trim());
  const criterios = (dec.criterios || []).filter(c => String(c.nome || '').trim());
  const notas = dec.notas || {};
  const res = {ok: false, opcoes, criterios, faltando: [], eliminadas: [], avisosLimite: []};
  if (opcoes.length < 2 || criterios.length < 1) { res.motivo = 'Cadastre pelo menos 2 opções e 1 critério.'; return res; }
  opcoes.forEach(o => criterios.forEach(c => { if (!celula((notas[o.id] || {})[c.id])) res.faltando.push({o: o.id, c: c.id}); }));
  if (res.faltando.length) { res.motivo = 'Faltam ' + res.faltando.length + ' notas.'; return res; }
  const ids = criterios.map(c => c.id);

  /* pesos: um ou vários participantes (média geométrica) */
  const parts = (dec.participantes && dec.participantes.length ? dec.participantes : [{id: 'eu', nome: 'Você', modo: dec.modoPesos || 'pares', pares: dec.pares, direto: dec.direto}]);
  const porPessoa = parts.map(p => Object.assign({id: p.id, nome: p.nome}, pesosParticipante(ids, p)));
  let w;
  if (porPessoa.length === 1) w = porPessoa[0].pesos.slice();
  else { const g = ids.map((_, j) => Math.exp(media(porPessoa.map(p => Math.log(Math.max(p.pesos[j], 1e-9)))))); const s = soma(g); w = g.map(x => x / s); }
  res.pesos = w; res.porPessoa = porPessoa;
  res.cr = porPessoa.length === 1 ? porPessoa[0].cr : Math.max(...porPessoa.map(p => p.cr || 0));
  res.pior = porPessoa.length === 1 ? porPessoa[0].pior : null;

  /* eliminatórios */
  const limites = criterios.filter(c => num(c.limite) !== null);
  const viva = opcoes.map(o => {
    for (const c of limites) {
      const cel = celula(notas[o.id][c.id]), L = num(c.limite);
      const viola = c.sentido === 'min' ? cel.prov > L : cel.prov < L;
      if (viola) { res.eliminadas.push({o: o.id, c: c.id, limite: L}); return false; }
      const pode = c.sentido === 'min' ? cel.max > L : cel.min < L;
      if (pode) res.avisosLimite.push({o: o.id, c: c.id, limite: L});
    }
    return true;
  });
  const vivas = opcoes.filter((o, i) => viva[i]);
  res.vivas = vivas;
  if (vivas.length === 0) { res.motivo = 'Os eliminatórios tiraram todas as opções.'; res.todasEliminadas = true; return res; }

  const faixas = criterios.map(c => faixaCriterio(c, vivas, notas));
  const matriz = campo => vivas.map(o => criterios.map((c, j) => valor(celula(notas[o.id][c.id])[campo], c, faixas[j])));
  const V = matriz('prov'), Vmin = matriz('min'), Vmax = matriz('max');
  res.V = V; res.faixas = faixas;
  /* incerteza no sentido do valor: o "min" numérico pode ser o melhor caso em critérios de custo */
  const lo = V.map((l, i) => l.map((_, j) => Math.min(Vmin[i][j], Vmax[i][j])));
  const hi = V.map((l, i) => l.map((_, j) => Math.max(Vmin[i][j], Vmax[i][j])));

  res.saw = saw(V, w); res.topsis = topsis(V, w); res.promethee = promethee(V, w);
  res.rank = {saw: ranking(res.saw), topsis: ranking(res.topsis), promethee: ranking(res.promethee)};
  res.lider = res.rank.saw[0];
  res.concordam = res.rank.topsis[0] === res.lider && res.rank.promethee[0] === res.lider;

  /* Monte Carlo: pesos (Dirichlet ao redor dos seus) e notas (triangular nas suas faixas) */
  const r = gerador(semente((dec.id || 'x') + '|' + N));
  const kappa = op.kappa || 60;
  const n = vivas.length, m = criterios.length;
  const vit = new Array(n).fill(0), pos = vivas.map(() => new Array(n).fill(0)), somaS = new Array(n).fill(0);
  const temFaixa = lo.some((l, i) => l.some((x, j) => hi[i][j] > x + 1e-12));
  for (let s = 0; s < N; s++) {
    const ws = m > 1 ? dirichlet(r, w.map(x => x * kappa * m)) : [1];
    const sc = new Array(n);
    for (let i = 0; i < n; i++) {
      let t = 0;
      for (let j = 0; j < m; j++) { const v = temFaixa ? triangular(r, lo[i][j], V[i][j], hi[i][j]) : V[i][j]; t += v * ws[j]; }
      sc[i] = t; somaS[i] += t;
    }
    const ord = ranking(sc); vit[ord[0]]++; ord.forEach((i, k) => { pos[i][k]++; });
  }
  res.pVitoria = vit.map(x => x / N);
  res.aceitacao = pos.map(l => l.map(x => x / N));
  res.mediaSim = somaS.map(x => x / N);
  res.simulacoes = N;
  const ordP = ranking(res.pVitoria);
  res.favorita = ordP[0];
  res.robustez = res.pVitoria[ordP[0]];
  res.vice = ordP[1];
  res.empate = n > 1 && res.pVitoria[ordP[1]] >= 0.3 && res.pVitoria[ordP[0]] - res.pVitoria[ordP[1]] < 0.15;
  res.lider = res.favorita;
  res.selo = res.empate ? 'empate' : res.robustez >= 0.7 ? 'robusta' : res.robustez >= 0.45 ? 'moderada' : 'fragil';

  /* ponto de virada: quanto cada peso precisa mudar para trocar o vencedor */
  const vencedorCom = ws => ranking(saw(V, ws))[0];
  res.viradas = criterios.map((c, j) => {
    const testa = alvo => { const resto = 1 - w[j]; return w.map((x, k) => k === j ? alvo : (resto > 0 ? x * (1 - alvo) / resto : (1 - alvo) / (m - 1))); };
    let baixo = null, cima = null;
    for (let k = 1; k <= 200; k++) {
      const a1 = w[j] - k * 0.005, a2 = w[j] + k * 0.005;
      if (baixo === null && a1 >= 0) { const v = vencedorCom(testa(a1)); if (v !== res.lider) baixo = {peso: a1, vence: v}; }
      if (cima === null && a2 <= 1) { const v = vencedorCom(testa(a2)); if (v !== res.lider) cima = {peso: a2, vence: v}; }
    }
    const dist = Math.min(baixo ? w[j] - baixo.peso : 9, cima ? cima.peso - w[j] : 9);
    return {c: c.id, peso: w[j], baixo, cima, dist};
  });

  /* valor da informação: que dúvida, se resolvida, mais mexe no resultado */
  const base = res.saw.slice();
  const margem = sc => { const o = ranking(sc); return sc[o[0]] - sc[o[1]]; };
  res.voi = [];
  vivas.forEach((o, i) => criterios.forEach((c, j) => {
    if (hi[i][j] - lo[i][j] < 1e-9) return;
    let pior = 0, vira = null;
    [lo[i][j], hi[i][j]].forEach(v => {
      const T = V.map(l => l.slice()); T[i][j] = v;
      const sc = saw(T, w), lid = ranking(sc)[0];
      if (lid !== res.lider) vira = lid;
      pior = Math.max(pior, Math.abs(sc[res.lider] - base[res.lider]) + Math.abs(margem(sc) - margem(base)));
    });
    res.voi.push({o: o.id, c: c.id, impacto: pior, vira});
  }));
  res.voi.sort((a, b) => (b.vira !== null) - (a.vira !== null) || b.impacto - a.impacto);

  /* arrependimento: maior perda ponderada contra a melhor opção em cada critério */
  res.arrependimento = V.map(l => Math.max(...l.map((v, j) => w[j] * (Math.max(...V.map(x => x[j])) - v))));
  res.maisSegura = ranking(res.arrependimento.map(x => -x))[0];

  /* dominância */
  res.dominadas = [];
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (a !== b) {
    let melhorTudo = true, algumMelhor = false;
    for (let j = 0; j < m; j++) { if (V[b][j] < V[a][j] - 1e-9) melhorTudo = false; if (V[b][j] > V[a][j] + 1e-9) algumMelhor = true; }
    if (melhorTudo && algumMelhor && !res.dominadas.some(d => d.o === vivas[a].id)) res.dominadas.push({o: vivas[a].id, por: vivas[b].id});
  }

  /* critérios que não diferenciam e critérios redundantes */
  res.semVariacao = criterios.filter((c, j) => Math.max(...V.map(l => l[j])) - Math.min(...V.map(l => l[j])) < 1e-6).map(c => c.id);
  res.redundantes = [];
  if (n >= 3) for (let a = 0; a < m; a++) for (let b = a + 1; b < m; b++) {
    const ca = V.map(l => l[a]), cb = V.map(l => l[b]);
    if (correlacao(ca, cb) > 0.92) res.redundantes.push({a: criterios[a].id, b: criterios[b].id});
  }
  /* calcanhar de Aquiles: o líder vai muito mal em algo importante */
  res.calcanhar = criterios.filter((c, j) => w[j] >= 0.18 && V[res.lider][j] <= 0.2).map(c => c.id);

  /* grupo: vencedor de cada pessoa e discordância por critério */
  if (porPessoa.length > 1) {
    res.vencedorPorPessoa = porPessoa.map(p => ({id: p.id, nome: p.nome, vence: ranking(saw(V, p.pesos))[0]}));
    res.discordancia = criterios.map((c, j) => { const vs = porPessoa.map(p => p.pesos[j]); const mm = media(vs); const dp = Math.sqrt(media(vs.map(x => (x - mm) ** 2))); return {c: c.id, cv: mm ? dp / mm : 0, min: Math.min(...vs), max: Math.max(...vs)}; });
  }
  res.temFaixa = temFaixa;
  res.ok = true;
  return res;
}

/* ---------- cenários: sim ou não, risco e retorno ---------- */
function analisarCenarios(dec, op) {
  op = op || {}; const N = op.simulacoes || 10000;
  const alts = (dec.alternativas || []).filter(a => String(a.nome || '').trim());
  const res = {ok: false, alts};
  if (!alts.length) { res.motivo = 'Cadastre ao menos uma alternativa.'; return res; }
  const r = gerador(semente((dec.id || 'x') + '|cen|' + N));
  const limite = num(dec.limiteAceitavel);
  res.porAlt = alts.map(a => {
    const cens = (a.cenarios || []).map(c => ({nome: c.nome, p: Math.max(0, num(c.prob) || 0), cel: celula(c)})).filter(c => c.cel && c.p > 0);
    const sp = soma(cens.map(c => c.p));
    if (!cens.length || !sp) return {id: a.id, vazio: true};
    const probs = cens.map(c => c.p / sp);
    const amostras = new Float64Array(N);
    for (let s = 0; s < N; s++) {
      let u = r(), k = 0; while (k < probs.length - 1 && u > probs[k]) { u -= probs[k]; k++; }
      const c = cens[k].cel; amostras[s] = triangular(r, c.min, c.prov, c.max);
    }
    const ord = Array.from(amostras).sort((x, y) => x - y);
    const ev = media(ord);
    const pPerda = ord.filter(x => x < 0).length / N;
    const pAbaixo = limite === null ? null : ord.filter(x => x < limite).length / N;
    const dp = Math.sqrt(media(ord.map(x => (x - ev) ** 2)));
    const ganhoMedio = media(ord.filter(x => x > 0)), perdaMedia = media(ord.filter(x => x < 0));
    return {id: a.id, ev, dp, pPerda, pAbaixo, p5: quantil(ord, 0.05), p25: quantil(ord, 0.25), p50: quantil(ord, 0.5), p75: quantil(ord, 0.75), p95: quantil(ord, 0.95), min: ord[0], max: ord[N - 1], somaProb: sp, amostras: ord, ganhoMedio: isFinite(ganhoMedio) ? ganhoMedio : 0, perdaMedia: isFinite(perdaMedia) ? perdaMedia : 0};
  });
  const validos = res.porAlt.filter(x => !x.vazio);
  if (!validos.length) { res.motivo = 'Preencha cenários com probabilidade e resultado.'; return res; }
  res.melhorMedia = validos.slice().sort((a, b) => b.ev - a.ev)[0].id;
  res.maisSegura = validos.slice().sort((a, b) => b.p5 - a.p5)[0].id;
  res.equilibrada = validos.slice().sort((a, b) => (b.ev - 0.5 * b.dp) - (a.ev - 0.5 * a.dp))[0].id;
  /* probabilidade de cada alternativa ser a melhor, comparando amostra a amostra */
  if (validos.length > 1) {
    const vit = validos.map(() => 0);
    const embaralhadas = validos.map(v => { const a = Array.from(v.amostras); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; });
    for (let s = 0; s < N; s++) { let b = 0; for (let k = 1; k < validos.length; k++) if (embaralhadas[k][s] > embaralhadas[b][s]) b = k; vit[b]++; }
    validos.forEach((v, k) => { v.pMelhor = vit[k] / N; });
  }
  res.limite = limite; res.simulacoes = N; res.ok = true;
  return res;
}

/* ---------- agora ou depois ---------- */
function analisarTempo(dec, op) {
  op = op || {}; const N = op.simulacoes || 10000;
  const t = dec.tempo || {};
  const agora = celula(t.agora), custo = celula(t.custoMes) || {min: 0, prov: 0, max: 0}, ganho = celula(t.ganho) || {min: 0, prov: 0, max: 0}, reserva = celula(t.reserva) || {min: 0, prov: 0, max: 0};
  const meses = Math.max(0, num(t.meses) || 0), pMelhor = Math.min(1, Math.max(0, (num(t.pMelhor) || 0) / 100)), pPerder = Math.min(1, Math.max(0, (num(t.pPerder) || 0) / 100));
  const res = {ok: false};
  if (!agora) { res.motivo = 'Informe quanto vale agir agora.'; return res; }
  const r = gerador(semente((dec.id || 'x') + '|tempo|' + N));
  const dif = new Float64Array(N);
  for (let s = 0; s < N; s++) {
    const vAgora = triangular(r, agora.min, agora.prov, agora.max);
    const c = triangular(r, custo.min, custo.prov, custo.max) * meses;
    let vEsperar;
    if (r() < pMelhor) vEsperar = vAgora + triangular(r, ganho.min, ganho.prov, ganho.max);
    else if (r() < pPerder) vEsperar = triangular(r, reserva.min, reserva.prov, reserva.max);
    else vEsperar = vAgora;
    dif[s] = vEsperar - c - vAgora;
  }
  const ord = Array.from(dif).sort((a, b) => a - b);
  res.ev = media(ord); res.pValeEsperar = ord.filter(x => x > 0).length / N;
  res.p5 = quantil(ord, 0.05); res.p95 = quantil(ord, 0.95); res.p50 = quantil(ord, 0.5); res.amostras = ord;
  /* em quantos meses o custo de esperar come o ganho esperado */
  const ganhoEsperado = pMelhor * ganho.prov - (1 - pMelhor) * pPerder * (agora.prov - reserva.prov);
  res.mesesEquilibrio = custo.prov > 0 ? ganhoEsperado / custo.prov : null;
  res.ganhoEsperado = ganhoEsperado; res.meses = meses; res.ok = true;
  return res;
}

/* ---------- atualizar a crença (Bayes) ---------- */
function bayes(prior, evidencias) {
  let p = Math.min(0.999, Math.max(0.001, (num(prior) || 50) / 100));
  const passos = [{p, nome: 'Antes'}];
  (evidencias || []).forEach(e => {
    const a = Math.min(0.999, Math.max(0.001, (num(e.seH) || 50) / 100)), b = Math.min(0.999, Math.max(0.001, (num(e.seNaoH) || 50) / 100));
    const viu = e.observada !== false;
    const la = viu ? a : 1 - a, lb = viu ? b : 1 - b;
    p = la * p / (la * p + lb * (1 - p));
    passos.push({p, nome: e.descricao || 'Evidência', razao: la / lb});
  });
  return {final: p, passos};
}

/* ---------- motor de regras ---------- */
function regrasEscolha(dec, res, nomes) {
  const R = [], add = (nivel, titulo, texto) => R.push({nivel, titulo, texto});
  const no = id => nomes.o[id] || '?', nc = id => nomes.c[id] || '?';
  if (!res.ok) {
    if (res.todasEliminadas) add('alerta', 'Os eliminatórios tiraram todas as opções', 'Nenhuma opção passa em todos os limites. Reveja se algum limite é realmente inegociável ou procure novas opções.');
    return R;
  }
  const w = res.pesos, crit = res.criterios, vivas = res.vivas;
  if (res.cr > 0.2) add('alerta', 'Os seus pesos se contradizem', 'A coerência das comparações está baixa (índice ' + res.cr.toFixed(2) + '; o ideal é até 0,10). ' + (res.pior ? 'O par mais incoerente é "' + nc(res.pior.a) + '" contra "' + nc(res.pior.b) + '". ' : '') + 'Reveja as comparações antes de confiar no resultado.');
  else if (res.cr > 0.1) add('atencao', 'Pequena contradição nos pesos', 'O índice de coerência é ' + res.cr.toFixed(2) + ' (ideal até 0,10). ' + (res.pior ? 'Confira a comparação entre "' + nc(res.pior.a) + '" e "' + nc(res.pior.b) + '".' : ''));
  const top = w.indexOf(Math.max(...w));
  if (w[top] > 0.5 && crit.length > 2) add('atencao', 'Visão de túnel?', '"' + nc(crit[top].id) + '" sozinho tem ' + Math.round(w[top] * 100) + '% do peso. Se for mesmo o que importa, tudo bem; se não, as outras coisas estão quase sem voz.');
  crit.forEach((c, j) => { if (w[j] < 0.03 && crit.length > 3) add('dica', 'Critério quase sem peso', '"' + nc(c.id) + '" pesa só ' + (w[j] * 100).toFixed(1) + '%. Se não muda nada, pode tirar para simplificar.'); });
  if (crit.length > 9) add('dica', 'Muitos critérios', 'Com mais de 9 critérios, o peso de cada um fica diluído e é mais fácil se contradizer. Tente juntar os parecidos.');
  if (crit.length < 3) add('dica', 'Poucos critérios', 'Com menos de 3 critérios, a análise fica simples demais. Pense no que mais pode pesar: custo, tempo, risco, crescimento, bem-estar.');
  if (res.opcoes.length === 2) add('dica', 'Só duas opções?', 'Decisões com só "isto ou aquilo" costumam esquecer alternativas. Existe uma terceira via, como negociar, adiar ou combinar as duas?');
  res.eliminadas.forEach(e => add('dica', no(e.o) + ' foi eliminada', 'Não passou no limite de "' + nc(e.c) + '".'));
  if (vivas.length === 1 && res.opcoes.length > 1) add('atencao', 'Decidido pelos limites', 'Só sobrou uma opção depois dos eliminatórios. A decisão foi tomada pelas restrições, não pela comparação.');
  res.avisosLimite.forEach(e => add('atencao', 'Pode estourar o limite', no(e.o) + ' está dentro do limite de "' + nc(e.c) + '" no provável, mas pode passar dele no pior caso.'));
  res.dominadas.forEach(d => add('dica', no(d.o) + ' é dominada', 'Ela é pior ou igual a ' + no(d.por) + ' em todos os critérios. Pode descartar sem medo.'));
  if (res.empate) add('alerta', 'Empate técnico', 'A diferença entre ' + no(vivas[res.lider].id) + ' e ' + no(vivas[res.vice].id) + ' é menor que a sua incerteza. Antes de decidir, descubra o que aparece em "O que descobrir antes".');
  else if (res.selo === 'fragil') add('atencao', 'Resultado frágil', 'A favorita vence em só ' + Math.round(res.robustez * 100) + '% dos cenários simulados. Pequenas mudanças nos pesos ou nas notas trocam o resultado.');
  else if (res.selo === 'robusta') add('ok', 'Resultado robusto', 'A favorita vence em ' + Math.round(res.robustez * 100) + '% de 10.000 cenários, mesmo variando pesos e notas.');
  if (!res.concordam) add('atencao', 'Os métodos discordam', 'Soma ponderada, TOPSIS e PROMETHEE não apontam a mesma opção. Isso costuma acontecer quando uma opção é muito boa em pouco e outra é razoável em tudo.');
  const palpite = dec.palpite;
  if (palpite && vivas[res.lider] && palpite !== vivas[res.lider].id) add('atencao', 'Seu instinto discorda da análise', 'Antes de ver o resultado, você apostou em ' + no(palpite) + '. Pergunte-se: o que a sua intuição está levando em conta que não entrou nos critérios?');
  if (palpite && vivas[res.lider] && palpite === vivas[res.lider].id) add('dica', 'Instinto e análise concordam', 'Bom sinal, mas confira se os pesos não foram ajustados, sem querer, para confirmar o que você já queria.');
  if (!res.temFaixa) add('dica', 'Sem nenhuma dúvida?', 'Você deu notas exatas para tudo. Se alguma coisa é incerta, use as faixas (pessimista, provável, otimista): a análise fica mais honesta.');
  res.semVariacao.forEach(id => add('dica', 'Critério que não diferencia', 'Todas as opções têm a mesma nota em "' + nc(id) + '". Ele não ajuda a decidir.'));
  res.redundantes.forEach(p => add('atencao', 'Possível dupla contagem', '"' + nc(p.a) + '" e "' + nc(p.b) + '" andam juntos em todas as opções. Se medem a mesma coisa, o assunto está pesando duas vezes.'));
  res.calcanhar.forEach(id => add('atencao', 'Calcanhar de Aquiles', 'A favorita vai mal em "' + nc(id) + '", que é importante para você. Veja se dá para conviver com isso.'));
  if (res.maisSegura !== res.lider) add('dica', 'A mais segura é outra', no(vivas[res.maisSegura].id) + ' tem o menor arrependimento no pior critério. Se você é mais cauteloso, ela merece atenção.');
  const decisivos = res.voi.filter(v => v.vira !== null);
  if (decisivos.length) add('atencao', 'Há uma dúvida que pode virar o jogo', 'Esclarecer a nota de ' + no(decisivos[0].o) + ' em "' + nc(decisivos[0].c) + '" pode trocar o vencedor.');
  const sensivel = res.viradas.filter(v => v.dist < 0.05);
  if (sensivel.length) add('atencao', 'Peso no fio da navalha', 'Uma mudança de menos de 5 pontos no peso de "' + nc(sensivel[0].c) + '" já troca o vencedor.');
  if (dec.irreversivel && (res.selo === 'fragil' || res.empate)) add('alerta', 'Irreversível e incerta', 'Essa decisão é difícil de desfazer e o resultado está apertado. Busque mais informação ou faça um teste pequeno antes.');
  if (!dec.irreversivel && res.selo === 'robusta') add('ok', 'Pode decidir sem medo', 'A decisão é reversível e o resultado é robusto. Gastar mais tempo analisando custa mais do que errar.');
  const statusQuo = res.opcoes.find(o => /\b(atual|manter|ficar|continuar|não fazer|nao fazer|não mudar)\b/i.test(o.nome));
  if (statusQuo) add('dica', 'Cuidado com o status quo', 'Uma das opções é manter como está. As pessoas tendem a supervalorizar o que já conhecem; confira se ela ganha por mérito.');
  if (res.vencedorPorPessoa) {
    const vs = new Set(res.vencedorPorPessoa.map(v => v.vence));
    if (vs.size > 1) add('atencao', 'O grupo não concorda', 'Cada pessoa chega a um vencedor diferente. Conversem primeiro sobre os critérios com maior discordância.');
    const dis = res.discordancia.slice().sort((a, b) => b.cv - a.cv)[0];
    if (dis && dis.cv > 0.5) add('dica', 'Maior desacordo do grupo', 'O peso de "' + nc(dis.c) + '" varia de ' + Math.round(dis.min * 100) + '% a ' + Math.round(dis.max * 100) + '% entre as pessoas.');
  }
  return R;
}
function regrasCenarios(dec, res, nomes) {
  const R = [], add = (nivel, titulo, texto) => R.push({nivel, titulo, texto});
  if (!res.ok) return R;
  const fmt = v => (dec.unidade === 'R$' ? 'R$ ' : '') + Math.round(v).toLocaleString('pt-BR') + (dec.unidade && dec.unidade !== 'R$' ? ' ' + dec.unidade : '');
  res.porAlt.forEach(a => {
    if (a.vazio) return; const n = nomes.a[a.id];
    if (Math.abs(a.somaProb - 100) > 0.5) add('dica', 'Probabilidades ajustadas em ' + n, 'Os cenários somavam ' + Math.round(a.somaProb) + '%. Ajustei proporcionalmente para 100%.');
    if (a.pPerda > 0.3) add('atencao', 'Chance alta de perda em ' + n, 'Em ' + Math.round(a.pPerda * 100) + '% das simulações o resultado é negativo.');
    if (a.pAbaixo !== null && a.pAbaixo > 0.1) add('alerta', n + ' pode passar do que você aceita', 'Em ' + Math.round(a.pAbaixo * 100) + '% dos casos o resultado fica abaixo do seu limite de ' + fmt(res.limite) + '.');
    if (a.ev > 0 && a.dp > Math.abs(a.ev) * 2) add('atencao', 'Média boa, mas imprevisível', n + ' tem média positiva, mas varia muito. A média sozinha engana nesses casos.');
    if (a.perdaMedia < 0 && a.ganhoMedio > 0 && Math.abs(a.perdaMedia) > a.ganhoMedio * 2) add('atencao', 'Assimetria perigosa em ' + n, 'Quando dá errado, perde-se em média mais que o dobro do que se ganha quando dá certo.');
  });
  if (res.melhorMedia !== res.maisSegura) add('dica', 'Melhor média e mais segura são diferentes', 'Quem aceita risco tende a ' + nomes.a[res.melhorMedia] + '; quem prefere segurança, a ' + nomes.a[res.maisSegura] + '.');
  const vs = res.porAlt.filter(a => !a.vazio).map(a => a.ev).sort((a, b) => b - a);
  if (vs.length > 1 && Math.abs(vs[0] - vs[1]) < Math.max(1, Math.abs(vs[0]) * 0.05)) add('atencao', 'Empate na média', 'As alternativas têm resultado médio muito parecido. Decida pelo risco que você aceita correr.');
  return R;
}
function regrasTempo(dec, res) {
  const R = [], add = (nivel, titulo, texto) => R.push({nivel, titulo, texto});
  if (!res.ok) return R;
  if (res.pValeEsperar >= 0.65) add('ok', 'Esperar tende a compensar', 'Em ' + Math.round(res.pValeEsperar * 100) + '% dos cenários, esperar ' + res.meses + ' meses sai melhor.');
  else if (res.pValeEsperar <= 0.35) add('ok', 'Agir agora tende a compensar', 'Em ' + Math.round((1 - res.pValeEsperar) * 100) + '% dos cenários, esperar não compensa.');
  else add('atencao', 'Decisão apertada', 'Esperar ou agir dá quase no mesmo. Considere o que é mais fácil de desfazer.');
  if (res.mesesEquilibrio !== null && res.mesesEquilibrio < res.meses) add('atencao', 'Espera longa demais', 'O custo de esperar come o ganho esperado depois de uns ' + Math.max(0, res.mesesEquilibrio).toFixed(1).replace('.', ',') + ' meses.');
  const t = dec.tempo || {}; if ((num(t.pMelhor) || 0) < 15) add('dica', 'Chance baixa de algo melhor', 'Você estimou menos de 15% de chance de surgir algo melhor. Esperar costuma ser apostar contra.');
  return R;
}
function regrasBayes(b) {
  const R = []; if (!b.passos || b.passos.length < 2) return R;
  b.passos.slice(1).forEach(p => { if (p.razao > 0.8 && p.razao < 1.25) R.push({nivel: 'dica', titulo: 'Evidência fraca', texto: '"' + p.nome + '" quase não muda a crença: ela aconteceria de forma parecida nos dois casos.'}); });
  const ini = b.passos[0].p; if (ini < 0.05 || ini > 0.95) R.push({nivel: 'atencao', titulo: 'Ponto de partida extremo', texto: 'Uma crença inicial abaixo de 5% ou acima de 95% exige evidências muito fortes para mudar.'});
  return R;
}

const Motor = {semente, gerador, triangular, dirichlet, celula, valor, curva, faixaCriterio, ahp, razaoPar, pesosDiretos, saw, topsis, promethee, ranking, analisarEscolha, analisarCenarios, analisarTempo, bayes, regrasEscolha, regrasCenarios, regrasTempo, regrasBayes, num, quantil};
if (typeof module !== 'undefined' && module.exports) module.exports = Motor; else raiz.Motor = Motor;
})(typeof window !== 'undefined' ? window : globalThis);
