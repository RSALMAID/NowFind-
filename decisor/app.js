/* NowFind Decisor · interface. Tudo calculado e guardado neste aparelho. */
(function () {
'use strict';
const URL_CONTA = 'https://nowfind-ia.raul-almeida-siqueira.workers.dev/api/conta';
const CADASTRO_ABERTO = false; /* acesso antecipado: só contas NowFind existentes */
const M = window.Motor, MOD = window.Modelos;
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
const CORES = ['#F25623', '#3B82F6', '#22D3EE', '#A78BFA', '#34D399', '#F472B6', '#FACC15', '#94A3B8', '#FB923C', '#60A5FA'];
const POS = ['#F25623', '#FF8A5B', '#FDBA9A', '#64748B', '#475569', '#334155', '#1E293B'];
const pct = x => x == null || !isFinite(x) ? '–' : x > 0 && x < 0.005 ? '<1%' : Math.round(x * 100) + '%';
const pct1 = x => (x * 100).toLocaleString('pt-BR', {maximumFractionDigits: 1}) + '%';
const hoje = () => new Date().toISOString().slice(0, 10);
const dataBR = d => { if (!d) return ''; const [a, m, di] = String(d).slice(0, 10).split('-'); return di + '/' + m + '/' + a; };
const somaDias = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
const ic = (n, cl) => '<svg class="i' + (cl ? ' ' + cl : '') + '"><use href="#i-' + n + '"/></svg>';

let usuario = null, dados = {versao: 1, decisoes: []}, ui = {aba: 'painel', passo: {}, part: 0, resAba: 'resumo', filtro: '', tipoF: 'todas'};

/* ---------- armazenamento local ---------- */
const chave = () => 'nowfind_decisor_' + (usuario && usuario.id || 'anon');
function carregar() {
  try { const j = JSON.parse(localStorage.getItem(chave()) || 'null'); if (j && Array.isArray(j.decisoes)) dados = j; else dados = {versao: 1, decisoes: []}; } catch (e) { dados = {versao: 1, decisoes: []}; }
}
let tSalvar = 0;
function salvar(ja) {
  clearTimeout(tSalvar);
  const f = () => { try { localStorage.setItem(chave(), JSON.stringify(dados)); } catch (e) { toast('Não foi possível salvar: o armazenamento do navegador está cheio.'); } };
  if (ja) f(); else tSalvar = setTimeout(f, 250);
}
const achar = id => dados.decisoes.find(d => d.id === id);

/* ---------- utilidades de caminho (data-k) ---------- */
function definir(obj, caminho, v) {
  const ps = caminho.split('.'); let o = obj;
  for (let i = 0; i < ps.length - 1; i++) {
    const p = ps[i];
    if (p[0] === '#') { o = o.find(x => x.id === p.slice(1)); if (!o) return; continue; }
    if (o[p] == null || typeof o[p] !== 'object') o[p] = {};
    o = o[p];
  }
  o[ps[ps.length - 1]] = v;
}

/* ---------- toast e janela ---------- */
let tToast = 0;
function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(tToast); tToast = setTimeout(() => { el.hidden = true; }, 3200); }
function janela(html, aoMontar) {
  const f = $('#janela'); f.innerHTML = '<div class="jan" role="dialog" aria-modal="true">' + html + '</div>'; f.hidden = false;
  const fechar = () => { f.hidden = true; f.innerHTML = ''; document.removeEventListener('keydown', tecla); };
  const tecla = e => { if (e.key === 'Escape') fechar(); };
  document.addEventListener('keydown', tecla);
  f.onclick = e => { if (e.target === f || e.target.closest('[data-fechar]')) fechar(); };
  if (aoMontar) aoMontar($('.jan', f), fechar);
  const pri = $('.jan input, .jan textarea, .jan button', f); if (pri) setTimeout(() => pri.focus(), 30);
}
function confirmar(titulo, texto, rotulo, acao) {
  janela('<h3>' + esc(titulo) + '</h3><p>' + esc(texto) + '</p><div class="acoes"><button class="bt" data-fechar>Cancelar</button><button class="bt bt-acc" id="jOk">' + esc(rotulo) + '</button></div>', (j, fechar) => { $('#jOk', j).onclick = () => { fechar(); acao(); }; });
}

/* ---------- criar decisões ---------- */
function novaDecisao(tipo, modeloId) {
  const mod = MOD.MODELOS.find(m => m.id === modeloId) || {};
  const d = {id: uid(), tipo, modelo: mod.id || null, titulo: mod.nome && mod.id !== 'livre' ? mod.nome : '', criada: new Date().toISOString(), atualizada: new Date().toISOString(), status: 'rascunho', irreversivel: false};
  if (tipo === 'escolha') {
    d.opcoes = [{id: uid(), nome: ''}, {id: uid(), nome: ''}, {id: uid(), nome: ''}];
    d.criterios = (mod.criterios || [{nome: ''}, {nome: ''}, {nome: ''}]).map(c => ({id: uid(), nome: c.nome, sentido: c.sentido || 'max', escala: c.escala || 'nota', unidade: c.unidade || '', curva: c.curva || 'linear', limite: ''}));
    d.notas = {}; d.modoPesos = 'pares'; d.pares = {}; d.direto = {}; d.grupo = false; d.participantes = []; d.faixas = false; d.palpite = null; d.perguntas = mod.perguntas || [];
  } else if (tipo === 'cenarios') {
    d.unidade = mod.unidade || 'R$'; d.limiteAceitavel = '';
    d.alternativas = (mod.alternativas || [{nome: 'Sim', cenarios: [{nome: 'Melhor caso', prob: 25}, {nome: 'Caso provável', prob: 50}, {nome: 'Pior caso', prob: 25}]}, {nome: 'Não', cenarios: [{nome: 'Fica como está', prob: 100, prov: 0}]}])
      .map(a => ({id: uid(), nome: a.nome, cenarios: a.cenarios.map(c => ({id: uid(), nome: c.nome, prob: c.prob, min: '', prov: c.prov != null ? String(c.prov) : '', max: ''}))}));
  } else if (tipo === 'tempo') {
    d.unidade = mod.unidade || 'pontos';
    d.tempo = {agora: {min: '', prov: '', max: ''}, meses: '3', custoMes: {min: '', prov: '', max: ''}, pMelhor: '30', ganho: {min: '', prov: '', max: ''}, pPerder: '20', reserva: {min: '', prov: '', max: ''}};
  } else if (tipo === 'crenca') {
    d.hipotese = ''; d.prior = 50; d.evidencias = [{id: uid(), descricao: '', seH: '', seNaoH: '', observada: true}];
  }
  dados.decisoes.unshift(d); salvar(true);
  ui.passo[d.id] = 0;
  location.hash = '#d/' + d.id;
}
function duplicar(d) {
  const c = JSON.parse(JSON.stringify(d)); c.id = uid(); c.titulo = (d.titulo || 'Decisão') + ' (cópia)'; c.criada = c.atualizada = new Date().toISOString(); c.status = 'rascunho'; delete c.diario;
  dados.decisoes.unshift(c); salvar(true); location.hash = '#d/' + c.id;
}

/* ---------- textos ---------- */
const NOME_TIPO = {escolha: 'Escolher entre opções', cenarios: 'Risco e retorno', tempo: 'Agora ou depois', crenca: 'Atualizar crença'};
const ICONE_TIPO = {escolha: 'escolha', cenarios: 'cenarios', tempo: 'tempo', crenca: 'crenca'};
const nomeOp = (d, id) => { const o = (d.opcoes || d.alternativas || []).find(x => x.id === id); return o ? (o.nome || 'Sem nome') : '?'; };
const tituloDe = d => d.titulo || (d.tipo === 'crenca' && d.hipotese) || 'Decisão sem título';
function rotuloStatus(d) {
  if (d.diario && d.diario.revisao) return '<span class="tag ok">Revisada</span>';
  if (d.diario) return '<span class="tag acc">Decidida</span>';
  if (d.status === 'analisada') return '<span class="tag">Analisada</span>';
  return '<span class="tag">Rascunho</span>';
}
const fmtUn = (v, un) => { if (v == null || !isFinite(v)) return '–'; const n = Math.abs(v) >= 100 ? Math.round(v).toLocaleString('pt-BR') : v.toLocaleString('pt-BR', {maximumFractionDigits: 1}); return un === 'R$' ? (v < 0 ? '−R$ ' + n.replace('-', '') : 'R$ ' + n) : n + (un ? ' ' + un : ''); };

/* ========================================================================
   GRÁFICOS (SVG e HTML nítidos)
   ======================================================================== */
function anel(p, cor) {
  const r = 52, C = 2 * Math.PI * r, v = Math.max(0, Math.min(1, p || 0));
  return '<svg class="graf" viewBox="0 0 132 132" width="132" height="132" role="img" aria-label="' + pct(v) + '"><circle cx="66" cy="66" r="' + r + '" fill="none" stroke="var(--soft)" stroke-width="12"/><circle cx="66" cy="66" r="' + r + '" fill="none" stroke="' + (cor || '#F25623') + '" stroke-width="12" stroke-linecap="round" stroke-dasharray="' + (C * v).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 66 66)"/><text x="66" y="66" text-anchor="middle" dominant-baseline="central" class="forte" style="font-size:28px;font-weight:800">' + pct(v) + '</text></svg>';
}
function barras(itens, fmt) {
  const mx = Math.max(...itens.map(i => i.v), 1e-9);
  return '<div class="pesos-bar">' + itens.map(i => '<div class="pb"><span class="linha" style="gap:8px;flex-wrap:nowrap"><i class="ponto" style="background:' + i.cor + '"></i><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--ink);font-weight:500">' + esc(i.nome) + '</span></span><span class="t"><i style="width:' + Math.max(1.5, i.v / mx * 100) + '%;background:' + (i.barra || i.cor) + '"></i></span><span class="v num">' + (fmt ? fmt(i.v) : pct(i.v)) + '</span></div>').join('') + '</div>';
}
function aceitacao(res, cores) {
  const n = res.vivas.length;
  const ordem = res.pVitoria.map((p, i) => i).sort((a, b) => res.pVitoria[b] - res.pVitoria[a]);
  const linhas = ordem.map(i => {
    const segs = res.aceitacao[i].map((p, k) => p < 0.004 ? '' : '<i title="' + (k + 1) + 'º lugar: ' + pct(p) + '" style="flex:' + p + ';background:' + POS[Math.min(k, POS.length - 1)] + '">' + (p >= 0.09 ? '<em>' + pct(p) + '</em>' : '') + '</i>').join('');
    return '<div class="ac"><span class="linha" style="gap:8px;flex-wrap:nowrap"><i class="ponto" style="background:' + cores[i] + '"></i><b style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600">' + esc(res.vivas[i].nome) + '</b></span><span class="ac-b">' + segs + '</span></div>';
  }).join('');
  const leg = '<div class="leg-g">' + Array.from({length: Math.min(n, 4)}, (_, k) => '<span><i class="ponto" style="background:' + POS[k] + '"></i>' + (k + 1) + 'º lugar</span>').join('') + (n > 4 ? '<span><i class="ponto" style="background:' + POS[4] + '"></i>demais</span>' : '') + '</div>';
  return '<style>.ac{display:grid;grid-template-columns:minmax(110px,.9fr) minmax(0,2.4fr);gap:12px;align-items:center;margin-bottom:10px;font-size:13px}.ac-b{display:flex;height:26px;border-radius:8px;overflow:hidden;gap:2px}.ac-b i{display:grid;place-items:center;min-width:0}.ac-b em{font-style:normal;font-size:11px;font-weight:700;color:#171717}</style>' + linhas + leg;
}
function tornado(res, nomesC, nomesO) {
  const rows = res.viradas.map((v, j) => ({v, j})).sort((a, b) => a.v.dist - b.v.dist);
  const W = 640, L = 170, R = 20, H = 34, top = 26, larg = W - L - R;
  const x = p => L + p * larg;
  let s = '<svg class="graf" viewBox="0 0 ' + W + ' ' + (top + rows.length * H + 22) + '" role="img" aria-label="Até onde cada peso pode ir sem trocar a sugestão">';
  [0, .25, .5, .75, 1].forEach(t => { s += '<line class="grade-l" x1="' + x(t) + '" x2="' + x(t) + '" y1="' + (top - 6) + '" y2="' + (top + rows.length * H) + '"/><text x="' + x(t) + '" y="' + (top - 10) + '" text-anchor="middle">' + Math.round(t * 100) + '%</text>'; });
  rows.forEach((r, k) => {
    const y = top + k * H + 6, v = r.v;
    const a = v.baixo ? v.baixo.peso : 0, b = v.cima ? v.cima.peso : 1;
    const nome = nomesC[v.c] || ''; const curto = nome.length > 24 ? nome.slice(0, 23) + '…' : nome;
    s += '<text x="' + (L - 12) + '" y="' + (y + 11) + '" text-anchor="end" class="' + (v.dist < 0.05 ? 'acc' : 'forte') + '">' + esc(curto) + '</text>';
    s += '<rect x="' + x(0) + '" y="' + y + '" width="' + larg + '" height="16" rx="5" fill="var(--soft)"/>';
    s += '<rect x="' + x(a) + '" y="' + y + '" width="' + Math.max(2, x(b) - x(a)) + '" height="16" rx="5" fill="' + (v.dist < 0.05 ? 'rgba(242,86,35,.55)' : v.dist < 0.12 ? 'rgba(251,191,36,.45)' : 'rgba(52,211,153,.4)') + '"/>';
    s += '<line x1="' + x(v.peso) + '" x2="' + x(v.peso) + '" y1="' + (y - 4) + '" y2="' + (y + 20) + '" stroke="var(--ink)" stroke-width="2.5" stroke-linecap="round"/>';
    if (v.baixo) s += '<title>Abaixo de ' + pct(a) + ' vence ' + esc(nomesO[v.baixo.vence]) + '</title>';
  });
  s += '</svg>';
  return s + '<div class="leg-g"><span><i class="ponto" style="background:var(--ink)"></i>peso atual</span><span><i class="ponto" style="background:rgba(52,211,153,.6)"></i>faixa em que a sugestão se mantém</span><span><i class="ponto" style="background:rgba(242,86,35,.7)"></i>no fio da navalha</span></div>';
}
function radar(res, nomesC, cores, ordem) {
  const m = res.criterios.length; if (m < 3) return '<div class="vazio">O radar precisa de pelo menos 3 critérios.</div>';
  const W = 560, cx = 280, cy = 200, R = 138;
  const pt = (j, v) => { const a = -Math.PI / 2 + j * 2 * Math.PI / m; return [cx + Math.cos(a) * R * v, cy + Math.sin(a) * R * v]; };
  let s = '<svg class="graf" viewBox="0 0 ' + W + ' 400" role="img" aria-label="Perfil de cada opção por critério">';
  [.25, .5, .75, 1].forEach(t => { s += '<polygon class="grade-l" fill="none" points="' + res.criterios.map((c, j) => pt(j, t).join(',')).join(' ') + '"/>'; });
  res.criterios.forEach((c, j) => {
    const [x1, y1] = pt(j, 1), [tx, ty] = pt(j, 1.17); const nm = nomesC[c.id] || ''; const curto = nm.length > 22 ? nm.slice(0, 21) + '…' : nm;
    s += '<line class="grade-l" x1="' + cx + '" y1="' + cy + '" x2="' + x1 + '" y2="' + y1 + '"/><text x="' + tx + '" y="' + ty + '" text-anchor="' + (Math.abs(tx - cx) < 10 ? 'middle' : tx > cx ? 'start' : 'end') + '" dominant-baseline="central">' + esc(curto) + '</text>';
  });
  ordem.slice(0, 4).reverse().forEach(i => {
    const pts = res.V[i].map((v, j) => pt(j, Math.max(.02, v)).join(',')).join(' ');
    s += '<polygon points="' + pts + '" fill="' + cores[i] + '" fill-opacity=".14" stroke="' + cores[i] + '" stroke-width="2.2" stroke-linejoin="round"/>';
  });
  s += '</svg>';
  return s + '<div class="leg-g">' + ordem.slice(0, 4).map(i => '<span><i class="ponto" style="background:' + cores[i] + '"></i>' + esc(res.vivas[i].nome) + '</span>').join('') + '</div>';
}
function histograma(amostras, op) {
  op = op || {}; const W = op.W || 640, H = op.H || 220, L = 10, R = 10, T = 14, B = 34;
  const n = amostras.length; if (!n) return '';
  let lo = M.quantil(amostras, .005), hi = M.quantil(amostras, .995); if (hi - lo < 1e-9) { const c = lo, d = Math.max(1, Math.abs(c) * 0.2); lo = c - d; hi = c + d; } const span = hi - lo;
  const NB = 44, bins = new Array(NB).fill(0);
  for (let i = 0; i < n; i++) { const v = amostras[i]; if (v < lo || v > hi) continue; bins[Math.min(NB - 1, Math.floor((v - lo) / span * NB))]++; }
  const mx = Math.max(...bins), bw = (W - L - R) / NB, x = v => L + (v - lo) / span * (W - L - R);
  let s = '<svg class="graf" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Distribuição dos resultados simulados">';
  bins.forEach((b, k) => { const v0 = lo + k / NB * span, h = b / mx * (H - T - B); s += '<rect x="' + (L + k * bw + 1).toFixed(1) + '" y="' + (H - B - h).toFixed(1) + '" width="' + (bw - 2).toFixed(1) + '" height="' + h.toFixed(1) + '" rx="2" fill="' + (v0 + span / NB / 2 < (op.corte || 0) ? '#F87171' : (op.cor || '#F25623')) + '" opacity=".9"/>'; });
  s += '<line class="grade-l" x1="' + L + '" x2="' + (W - R) + '" y1="' + (H - B) + '" y2="' + (H - B) + '"/>';
  const marca = (v, t, cl) => { if (v < lo || v > hi) return; s += '<line x1="' + x(v) + '" x2="' + x(v) + '" y1="' + T + '" y2="' + (H - B) + '" stroke="' + (cl || 'var(--ink)') + '" stroke-width="1.5" stroke-dasharray="4 4"/><text x="' + x(v) + '" y="' + (H - B + 16) + '" text-anchor="middle" class="forte">' + esc(t) + '</text>'; };
  if (op.marcas) op.marcas.forEach(m2 => marca(m2.v, m2.t, m2.cor));
  s += '<text x="' + L + '" y="' + (H - 4) + '">' + esc(op.fmt ? op.fmt(lo) : lo.toFixed(0)) + '</text><text x="' + (W - R) + '" y="' + (H - 4) + '" text-anchor="end">' + esc(op.fmt ? op.fmt(hi) : hi.toFixed(0)) + '</text>';
  return s + '</svg>';
}
function linhaBayes(b) {
  const ps = b.passos, W = 440, H = 250, L = 44, R = 24, T = 16, B = 40, n = ps.length;
  const x = k => L + (n === 1 ? 0.5 : k / (n - 1)) * (W - L - R), y = p => T + (1 - p) * (H - T - B);
  let s = '<svg class="graf" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Como a crença mudou a cada evidência">';
  [0, .25, .5, .75, 1].forEach(t => { s += '<line class="grade-l" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(t) + '" y2="' + y(t) + '"/><text x="' + (L - 8) + '" y="' + y(t) + '" text-anchor="end" dominant-baseline="central">' + Math.round(t * 100) + '%</text>'; });
  s += '<path d="' + ps.map((p, k) => (k ? 'L' : 'M') + x(k).toFixed(1) + ' ' + y(p.p).toFixed(1)).join('') + '" fill="none" stroke="#F25623" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>';
  ps.forEach((p, k) => { s += '<circle cx="' + x(k) + '" cy="' + y(p.p) + '" r="6" fill="var(--card)" stroke="#F25623" stroke-width="3"/><text x="' + x(k) + '" y="' + (y(p.p) - 14) + '" text-anchor="middle" class="forte">' + pct(p.p) + '</text><text x="' + x(k) + '" y="' + (H - 14) + '" text-anchor="middle">' + esc(k === 0 ? 'Antes' : (p.nome.length > 14 ? p.nome.slice(0, 13) + '…' : p.nome)) + '</text>'; });
  return s + '</svg>';
}
function listaRegras(R, limite) {
  if (!R.length) return '<div class="vazio"><b>Nenhum alerta</b>As regras não encontraram problemas.</div>';
  const icn = {alerta: 'alerta', atencao: 'alerta', dica: 'info', ok: 'check'};
  const ord = {alerta: 0, atencao: 1, dica: 2, ok: 3};
  const rs = R.slice().sort((a, b) => ord[a.nivel] - ord[b.nivel]).slice(0, limite || 99);
  return '<div class="regras">' + rs.map(r => '<div class="regra ' + r.nivel + '"><span class="ic">' + ic(icn[r.nivel], 'p') + '</span><div><b>' + esc(r.titulo) + '</b><p>' + esc(r.texto) + '</p></div></div>').join('') + '</div>';
}
const AVISO_SUG = '<div class="aviso-sug">' + ic('info') + '<span>Isto é uma <b>sugestão</b> calculada a partir das notas, pesos e incertezas que você informou. Ela organiza o raciocínio e mostra riscos, mas não conhece tudo da sua vida. A decisão é sempre sua.</span></div>';

/* ========================================================================
   NAVEGAÇÃO
   ======================================================================== */
function lerHash() {
  const h = location.hash.replace(/^#/, '') || 'painel';
  const [a, id, sub] = h.split('/');
  if (a === 'd' && id && achar(id)) { ui.aba = 'editor'; ui.id = id; ui.sub = sub || ''; }
  else { ui.aba = ['painel', 'nova', 'decisoes', 'diario', 'metodo', 'ajustes'].includes(a) ? a : 'painel'; ui.id = null; }
  render();
}
window.addEventListener('hashchange', () => { if (usuario) lerHash(); });
function marcarNav() {
  const alvo = ui.aba === 'editor' ? 'decisoes' : ui.aba;
  $$('[data-aba]').forEach(a => { if (a.dataset.aba === alvo) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  const pend = pendentesRevisao().length;
  $('#contDec').textContent = dados.decisoes.length; $('#contRev').hidden = !pend; $('#contRev').textContent = pend;
}
function cabecalho(t, sub, acoes) { $('#titulo').textContent = t; $('#subtitulo').textContent = sub || ''; $('#barraAcoes').innerHTML = acoes || ''; document.title = t + ' · NowFind Decisor'; }
function render() {
  marcarNav();
  const c = $('#conteudo');
  const v = {painel: vPainel, nova: vNova, decisoes: vDecisoes, diario: vDiario, metodo: vMetodo, ajustes: vAjustes, editor: vEditor}[ui.aba];
  c.innerHTML = v();
  if (ui.aba === 'editor') aposEditor();
  window.scrollTo(0, 0);
}

/* ========================================================================
   PAINEL
   ======================================================================== */
function pendentesRevisao() { return dados.decisoes.filter(d => d.diario && !d.diario.revisao && d.diario.revisarEm && d.diario.revisarEm <= hoje()); }
function estatisticas() {
  const ds = dados.decisoes, decididas = ds.filter(d => d.diario), rev = decididas.filter(d => d.diario.revisao);
  const seguiu = rev.filter(d => d.diario.seguiuSugestao), naoSeguiu = rev.filter(d => d.diario.seguiuSugestao === false);
  const med = a => a.length ? a.reduce((s, d) => s + d.diario.revisao.nota, 0) / a.length : null;
  const comPalpite = decididas.filter(d => d.diario.palpite && d.diario.sugerida);
  const acertos = comPalpite.filter(d => d.diario.palpite === d.diario.sugerida).length;
  return {total: ds.length, decididas: decididas.length, revisadas: rev.length, satisf: med(rev), satisfSeguiu: med(seguiu), satisfNao: med(naoSeguiu), nSeguiu: seguiu.length, nNao: naoSeguiu.length, instinto: comPalpite.length ? acertos / comPalpite.length : null, nPalpite: comPalpite.length, fariaIgual: rev.length ? rev.filter(d => d.diario.revisao.fariaIgual).length / rev.length : null};
}
function arteHeroi() {
  return '<svg class="arte" viewBox="0 0 420 220" aria-hidden="true"><defs><linearGradient id="gA" x1="0" x2="1"><stop offset="0" stop-color="#F25623"/><stop offset="1" stop-color="#FF8A5B"/></linearGradient></defs>' +
    [0, 1, 2, 3, 4].map(k => '<line x1="0" x2="420" y1="' + (30 + k * 40) + '" y2="' + (30 + k * 40) + '" stroke="var(--grade)"/>').join('') +
    '<path d="M20 190 C 90 186, 120 120, 170 112 S 250 60, 300 54 S 380 30, 400 26" fill="none" stroke="url(#gA)" stroke-width="4" stroke-linecap="round"/>' +
    '<path d="M20 190 C 90 188, 130 150, 180 150 S 260 128, 310 132 S 380 120, 400 118" fill="none" stroke="#3B82F6" stroke-width="3" stroke-linecap="round" opacity=".8"/>' +
    '<path d="M20 190 C 90 190, 140 176, 190 178 S 270 170, 320 174 S 380 168, 400 168" fill="none" stroke="#22D3EE" stroke-width="3" stroke-linecap="round" opacity=".7"/>' +
    '<circle cx="300" cy="54" r="8" fill="#F25623"/><circle cx="300" cy="54" r="16" fill="#F25623" opacity=".18"/>' +
    '<g transform="translate(318 66)"><rect width="88" height="32" rx="10" fill="var(--card)" stroke="var(--accLinha)"/><text x="44" y="21" text-anchor="middle" style="font:800 14px Inter,sans-serif;fill:var(--accTxt)">74% vence</text></g></svg>';
}
function vPainel() {
  cabecalho('Painel', 'Olá, ' + ((usuario && usuario.nome) || '').split(' ')[0] + '. Decisões ficam só neste aparelho.', '<a class="bt bt-acc" href="#nova">' + ic('mais') + '<span>Nova decisão</span></a>');
  const st = estatisticas(), pend = pendentesRevisao(), recentes = dados.decisoes.slice(0, 6);
  const tipos = Object.keys(MOD.TIPOS).map(t => '<button class="tipo" data-acao="tipo" data-tipo="' + t + '"><span class="ic">' + ic(ICONE_TIPO[t]) + '</span><b>' + esc(MOD.TIPOS[t].nome) + '</b><span>' + esc(MOD.TIPOS[t].desc) + '</span></button>').join('');
  const kpi = (r, v, s) => '<div class="card kpi"><span class="rot">' + r + '</span><span class="v num">' + v + '</span><span class="s">' + s + '</span></div>';
  return '<div class="pilha">' +
    '<section class="heroi"><div><span class="tag acc">' + ic('metodo', 'p') + ' 10.000 cenários por análise</span><h2 style="margin-top:14px">Decisões difíceis, analisadas como um engenheiro faria.</h2><p>Compare opções com pesos coerentes, veja a chance real de cada uma vencer, descubra o ponto de virada e o que vale investigar antes de decidir.</p><div class="linha"><a class="bt bt-acc" href="#nova">' + ic('mais') + 'Começar uma decisão</a><a class="bt" href="#metodo">Como funciona</a></div></div>' + arteHeroi() + '</section>' +
    (pend.length ? '<div class="dica aviso">' + ic('diario') + '<span><b>' + pend.length + (pend.length > 1 ? ' decisões esperam' : ' decisão espera') + ' a sua revisão.</b> Contar como foi ajuda a calibrar as próximas. <a href="#diario">Revisar agora</a></span></div>' : '') +
    '<div class="grade g4">' + kpi('Decisões', st.total, 'criadas por você') + kpi('Decididas', st.decididas, 'registradas no diário') + kpi('Satisfação', st.satisf == null ? '–' : st.satisf.toFixed(1) + '<small>/5</small>', st.revisadas ? 'em ' + st.revisadas + ' revisões' : 'aparece depois das revisões') + kpi('Instinto certeiro', st.instinto == null ? '–' : pct(st.instinto), st.nPalpite ? 'bateu com a análise, em ' + st.nPalpite + (st.nPalpite > 1 ? ' palpites' : ' palpite') : 'palpite antes de ver o resultado') + '</div>' +
    '<div><h3 style="font-size:16px;margin-bottom:12px">Que tipo de decisão?</h3><div class="tipos">' + tipos + '</div></div>' +
    '<div class="card"><div class="cab"><div><h3>Recentes</h3><p class="desc">Continue de onde parou.</p></div><a class="bt bt-peq" href="#decisoes">Ver todas</a></div>' + (recentes.length ? '<div class="lista">' + recentes.map(itemDecisao).join('') + '</div>' : '<div class="vazio"><b>Nenhuma decisão ainda</b>Escolha um tipo acima ou comece por um modelo pronto.</div>') + '</div>' +
    '</div>';
}
function itemDecisao(d) {
  let sub = NOME_TIPO[d.tipo];
  if (d.tipo === 'escolha') sub += ' · ' + (d.opcoes || []).filter(o => o.nome).length + ' opções · ' + (d.criterios || []).filter(c => c.nome).length + ' critérios';
  if (d.diario) sub += ' · escolheu ' + (d.diario.escolhaNome || '');
  return '<a class="item" href="#d/' + d.id + (d.status === 'analisada' || d.diario ? '/resultado' : '') + '"><span class="ic">' + ic(ICONE_TIPO[d.tipo]) + '</span><span><b>' + esc(tituloDe(d)) + '</b><small>' + esc(sub) + ' · ' + dataBR(d.atualizada) + '</small></span>' + rotuloStatus(d) + '</a>';
}

/* ========================================================================
   NOVA DECISÃO E MODELOS
   ======================================================================== */
function vNova() {
  cabecalho('Nova decisão', 'Escolha um modelo pronto ou comece em branco.', '');
  const grupos = {};
  MOD.MODELOS.forEach(m => { (grupos[m.tipo] = grupos[m.tipo] || []).push(m); });
  return '<div class="pilha">' + Object.keys(MOD.TIPOS).map(t => '<section class="card" id="sec-' + t + '"><div class="cab"><div><h3>' + ic(ICONE_TIPO[t], 'p') + esc(MOD.TIPOS[t].nome) + '</h3><p class="desc">' + esc(MOD.TIPOS[t].desc) + '</p></div></div><div class="modelos">' +
    (grupos[t] || []).map(m => '<button class="modelo" data-acao="modelo" data-tipo="' + t + '" data-mod="' + m.id + '"><span class="tag">' + esc(m.grupo) + '</span><b>' + esc(m.nome) + '</b><span>' + esc(m.desc) + '</span></button>').join('') + '</div></section>').join('') + '</div>';
}

/* ========================================================================
   LISTA DE DECISÕES
   ======================================================================== */
function vDecisoes() {
  cabecalho('Minhas decisões', dados.decisoes.length + ' no total', '<a class="bt bt-acc" href="#nova">' + ic('mais') + '<span>Nova decisão</span></a>');
  const f = ui.filtro.toLowerCase();
  const ls = dados.decisoes.filter(d => (ui.tipoF === 'todas' || d.tipo === ui.tipoF) && (!f || tituloDe(d).toLowerCase().includes(f)));
  const seg = ['todas', 'escolha', 'cenarios', 'tempo', 'crenca'].map(t => '<button data-acao="tipoF" data-v="' + t + '" aria-pressed="' + (ui.tipoF === t) + '">' + (t === 'todas' ? 'Todas' : NOME_TIPO[t]) + '</button>').join('');
  return '<div class="filtros"><label class="busca">' + ic('busca') + '<input class="in" id="fBusca" placeholder="Buscar pelo título" value="' + esc(ui.filtro) + '" aria-label="Buscar"></label><div class="seg">' + seg + '</div></div>' +
    (ls.length ? '<div class="lista" id="listaDec">' + ls.map(itemDecisao).join('') + '</div>' : '<div class="vazio"><b>Nada por aqui</b>' + (dados.decisoes.length ? 'Nenhuma decisão com esse filtro.' : 'Crie a sua primeira decisão.') + '</div>');
}

/* ========================================================================
   EDITOR
   ======================================================================== */
function vEditor() {
  const d = achar(ui.id);
  const acoes = '<button class="bt bt-ic bt-fant" data-acao="menuDec" aria-label="Mais ações" title="Mais ações"><svg class="i"><use href="#i-lista"/></svg></button>';
  cabecalho(tituloDe(d), NOME_TIPO[d.tipo] + ' · ' + (d.diario ? 'decidida em ' + dataBR(d.diario.em) : 'atualizada em ' + dataBR(d.atualizada)), acoes);
  const titulo = '<div class="campo" style="max-width:720px"><label for="dTitulo">Qual é a decisão?</label><input class="in" id="dTitulo" data-k="titulo" value="' + esc(d.titulo) + '" placeholder="Ex.: Qual carro comprar este ano?" maxlength="120"></div>';
  if (d.tipo === 'escolha') return vEscolha(d, titulo);
  if (d.tipo === 'cenarios') return titulo + vCenarios(d);
  if (d.tipo === 'tempo') return titulo + vTempo(d);
  return vCrenca(d);
}
function aposEditor() {
  const d = achar(ui.id);
  if (d.tipo === 'cenarios' || d.tipo === 'tempo' || d.tipo === 'crenca') atualizarVivo();
}

/* ---------- escolher entre opções: assistente ---------- */
const PASSOS = ['Opções', 'Critérios', 'Pesos', 'Notas', 'Palpite', 'Resultado'];
function passoAtual(d) {
  if (ui.sub === 'resultado') return 5;
  return ui.passo[d.id] != null ? ui.passo[d.id] : 0;
}
function vEscolha(d, titulo) {
  const p = passoAtual(d);
  const nav = '<nav class="passos" aria-label="Etapas">' + PASSOS.map((n, k) => '<button data-acao="passo" data-p="' + k + '" ' + (k === p ? 'aria-current="step"' : '') + ' class="' + (k < p ? 'feito' : '') + '"><span class="n">' + (k < p ? '✓' : k + 1) + '</span>' + n + '</button>').join('') + '</nav>';
  const corpo = [pOpcoes, pCriterios, pPesos, pNotas, pPalpite, pResultado][p](d);
  const rod = p < 5 ? '<div class="rodape-passo">' + (p > 0 ? '<button class="bt" data-acao="passo" data-p="' + (p - 1) + '">' + ic('voltar') + 'Voltar</button>' : '<span></span>') + '<button class="bt bt-acc" data-acao="avancar">' + (p === 4 ? 'Ver a análise' : 'Continuar') + ic('seta') + '</button></div>' : '';
  return (p === 0 ? titulo : '') + nav + corpo + rod;
}
const opsValidas = d => d.opcoes.filter(o => String(o.nome || '').trim());
const crsValidos = d => d.criterios.filter(c => String(c.nome || '').trim());
function validarPasso(d, p) {
  if (p === 0 && opsValidas(d).length < 2) return 'Dê nome a pelo menos 2 opções.';
  if (p === 1 && crsValidos(d).length < 1) return 'Dê nome a pelo menos 1 critério.';
  if (p === 3) { const f = M.analisarEscolha(prepEscolha(d), {simulacoes: 10}); if (f.faltando && f.faltando.length) return 'Faltam ' + f.faltando.length + ' notas na tabela (marcadas em vermelho).'; }
  return '';
}
function pOpcoes(d) {
  return '<div class="grade g-res"><section class="card"><div class="cab"><div><h3>Quais são as opções?</h3><p class="desc">Liste tudo que está na mesa, incluindo "manter como está" se fizer sentido.</p></div></div>' +
    '<div class="linhas">' + d.opcoes.map((o, k) => '<div class="lin lin-op"><span class="ord" style="background:' + CORES[k % CORES.length] + '">' + String.fromCharCode(65 + k) + '</span><input class="in" data-k="opcoes.#' + o.id + '.nome" value="' + esc(o.nome) + '" placeholder="Opção ' + String.fromCharCode(65 + k) + '" maxlength="80" aria-label="Nome da opção ' + (k + 1) + '"><button class="rem" data-acao="remOp" data-id="' + o.id + '" aria-label="Remover opção">' + ic('lixo', 'p') + '</button></div>').join('') + '</div>' +
    (d.opcoes.length < 10 ? '<button class="bt" style="margin-top:12px" data-acao="addOp">' + ic('mais') + 'Adicionar opção</button>' : '') + '</section>' +
    '<aside class="pilha"><div class="card"><h3>' + ic('info', 'p') + 'Antes de começar</h3><p class="desc" style="margin:8px 0 0">Boas decisões começam com boas opções. Pergunte-se: existe uma terceira via? Dá para combinar duas opções, negociar ou testar em pequena escala?</p></div>' +
    (d.perguntas && d.perguntas.length ? '<div class="card"><h3>Perguntas que valem a pena</h3><ul style="margin:10px 0 0;padding-left:18px;font-size:13.5px;line-height:1.7">' + d.perguntas.map(q => '<li>' + esc(q) + '</li>').join('') + '</ul></div>' : '') + '</aside></div>';
}
function pCriterios(d) {
  const linhas = d.criterios.map(c => {
    const limRot = c.sentido === 'min' ? 'Máximo aceitável' : 'Mínimo aceitável';
    return '<div class="lin lin-cr"><input class="in" data-k="criterios.#' + c.id + '.nome" value="' + esc(c.nome) + '" placeholder="Ex.: Custo mensal" maxlength="80" aria-label="Nome do critério">' +
      '<select class="in sel-c" data-k="criterios.#' + c.id + '.sentido" data-re="1" aria-label="Sentido"><option value="max"' + (c.sentido === 'max' ? ' selected' : '') + '>Quanto maior, melhor</option><option value="min"' + (c.sentido === 'min' ? ' selected' : '') + '>Quanto menor, melhor</option></select>' +
      '<select class="in" data-k="criterios.#' + c.id + '.escala" data-re="1" aria-label="Escala"><option value="nota"' + (c.escala === 'nota' ? ' selected' : '') + '>Nota de 0 a 10</option><option value="numero"' + (c.escala === 'numero' ? ' selected' : '') + '>Número real</option></select>' +
      '<select class="in curva-c" data-k="criterios.#' + c.id + '.curva" aria-label="Como o valor cresce"><option value="linear"' + (c.curva === 'linear' ? ' selected' : '') + '>Proporcional</option><option value="decrescente"' + (c.curva === 'decrescente' ? ' selected' : '') + '>Satura (o básico já resolve)</option><option value="crescente"' + (c.curva === 'crescente' ? ' selected' : '') + '>Só o topo importa</option></select>' +
      '<button class="rem" data-acao="remCr" data-id="' + c.id + '" aria-label="Remover critério">' + ic('lixo', 'p') + '</button>' +
      '<div class="det">' + (c.escala === 'numero' ? '<label class="linha" style="gap:6px">Unidade <input class="in peq" style="width:90px" data-k="criterios.#' + c.id + '.unidade" value="' + esc(c.unidade) + '" placeholder="R$, km…" maxlength="12"></label>' : '') +
      '<label class="linha cel-lim" style="gap:6px">Eliminatório: ' + limRot + ' <input class="in peq" style="width:110px" inputmode="decimal" data-k="criterios.#' + c.id + '.limite" value="' + esc(c.limite) + '" placeholder="sem limite"></label></div></div>';
  }).join('');
  return '<section class="card"><div class="cab"><div><h3>O que importa nessa decisão?</h3><p class="desc">Use critérios independentes entre si. Preço e "custo-benefício" juntos, por exemplo, contam a mesma coisa duas vezes.</p></div></div>' +
    '<div class="dica">' + ic('info') + '<span><b>Eliminatório</b> é um limite que nada compensa (ex.: "aluguel no máximo R$ 2.500"). Opções fora dele saem da disputa. <b>Satura</b> serve para coisas em que, passado o básico, mais não ajuda tanto (ex.: salário, espaço).</span></div>' +
    '<div class="linhas">' + linhas + '</div>' + (d.criterios.length < 12 ? '<button class="bt" style="margin-top:12px" data-acao="addCr">' + ic('mais') + 'Adicionar critério</button>' : '') + '</section>';
}
const PALAVRAS = ['iguais', 'um pouco mais importante', 'um pouco mais importante', 'mais importante', 'mais importante', 'muito mais importante', 'muito mais importante', 'extremamente mais importante', 'extremamente mais importante'];
function pesosDe(d, quem) {
  const ids = crsValidos(d).map(c => c.id);
  const p = quem || {modo: d.modoPesos, pares: d.pares, direto: d.direto};
  if (p.modo === 'direto') return {pesos: M.pesosDiretos(ids, p.direto || {}), cr: 0, pior: null};
  return M.ahp(ids, p.pares || {});
}
function alvoPesos(d) {
  if (!d.grupo) return {modo: d.modoPesos, pares: d.pares, direto: d.direto, raiz: true};
  if (!d.participantes.length) d.participantes.push({id: uid(), nome: (usuario && usuario.nome || 'Você').split(' ')[0], modo: d.modoPesos, pares: Object.assign({}, d.pares), direto: Object.assign({}, d.direto)});
  ui.part = Math.min(ui.part, d.participantes.length - 1);
  return d.participantes[ui.part];
}
function pPesos(d) {
  const crs = crsValidos(d), alvo = alvoPesos(d);
  const pre = d.grupo ? 'participantes.#' + alvo.id + '.' : '';
  const modo = alvo.modo || 'pares';
  let grupoHtml = '';
  if (d.grupo) grupoHtml = '<div class="card" style="margin-bottom:20px"><div class="cab"><div><h3>' + ic('grupo', 'p') + 'Decisão em grupo</h3><p class="desc">Cada pessoa dá os próprios pesos. O Decisor combina por média geométrica e mostra onde vocês discordam.</p></div></div><div class="linha">' +
    d.participantes.map((p, k) => '<button class="bt bt-peq' + (k === ui.part ? ' bt-acc' : '') + '" data-acao="part" data-k="' + k + '">' + esc(p.nome) + '</button>').join('') +
    '<button class="bt bt-peq" data-acao="addPart">' + ic('mais', 'p') + 'Pessoa</button>' + (d.participantes.length > 1 ? '<button class="bt bt-peq bt-fant bt-perigo" data-acao="remPart">Remover ' + esc(alvo.nome) + '</button>' : '') + '</div></div>';
  let corpo;
  if (crs.length < 2) corpo = '<div class="vazio"><b>Só um critério</b>Com um critério só, ele vale 100%.</div>';
  else if (modo === 'pares') {
    const pares = [];
    for (let i = 0; i < crs.length; i++) for (let j = i + 1; j < crs.length; j++) pares.push([crs[i], crs[j]]);
    corpo = '<div class="linhas" id="listaPares">' + pares.map(([a, b]) => {
      const k = a.id + '|' + b.id, v = Math.round(M.num((alvo.pares || {})[k]) || 0);
      return '<div class="par" data-par="' + k + '"><span class="a' + (v > 0 ? ' forte' : '') + '">' + esc(a.nome) + '</span><div class="meio"><input type="range" min="-8" max="8" step="1" value="' + (-v) + '" data-k="' + pre + 'pares.' + k + '" data-inv="1" aria-label="' + esc(a.nome) + ' contra ' + esc(b.nome) + '"><span class="leg">' + legendaPar(v, a.nome, b.nome) + '</span></div><span class="b' + (v < 0 ? ' forte' : '') + '">' + esc(b.nome) + '</span></div>';
    }).join('') + '</div>';
  } else {
    corpo = '<div class="linhas">' + crs.map(c => { const v = M.num((alvo.direto || {})[c.id]); const vv = v == null ? 50 : v; return '<div class="par" style="grid-template-columns:minmax(0,1fr) minmax(220px,2fr) 60px"><span class="a">' + esc(c.nome) + '</span><input type="range" min="0" max="100" step="5" value="' + vv + '" data-k="' + pre + 'direto.' + c.id + '" aria-label="Importância de ' + esc(c.nome) + '"><b class="num" style="text-align:right" data-dv="' + c.id + '">' + vv + '</b></div>'; }).join('') + '</div>';
  }
  return grupoHtml + '<div class="grade g-res"><section class="card"><div class="cab"><div><h3>Quanto cada critério importa?</h3><p class="desc">' + (modo === 'pares' ? 'Compare dois de cada vez. Arraste para o lado do mais importante. É mais preciso do que dar notas soltas, e o Decisor checa se você se contradiz.' : 'Dê uma importância de 0 a 100 para cada critério. Depois o Decisor transforma em porcentagens.') + '</p></div></div>' +
    '<div class="linha" style="margin-bottom:16px;justify-content:space-between"><div class="seg" role="group" aria-label="Forma de dar pesos"><button data-acao="modoPeso" data-v="pares" aria-pressed="' + (modo === 'pares') + '">Comparar aos pares</button><button data-acao="modoPeso" data-v="direto" aria-pressed="' + (modo === 'direto') + '">Notas diretas</button></div><label class="linha" style="gap:8px;font-size:13px"><input type="checkbox" data-acao="grupo"' + (d.grupo ? ' checked' : '') + '> Decidir em grupo</label></div>' + corpo + '</section>' +
    '<aside class="card" style="align-self:start;position:sticky;top:96px"><h3>Pesos resultantes</h3><p class="desc">Atualiza enquanto você ajusta.</p><div id="vivo"></div></aside></div>';
}
function legendaPar(v, a, b) {
  if (!v) return 'Igualmente importantes';
  const n = Math.abs(v), quem = v > 0 ? a : b;
  return '<b>' + esc(quem) + '</b> é ' + PALAVRAS[n] + ' (' + (n + 1) + '×)';
}
function vivoPesos(d) {
  const crs = crsValidos(d), alvo = alvoPesos(d), r = pesosDe(d, alvo);
  let html = '';
  if ((alvo.modo || 'pares') === 'pares' && crs.length > 2) {
    const cr = r.cr, cor = cr <= 0.1 ? 'var(--ok)' : cr <= 0.2 ? 'var(--aviso)' : 'var(--perigo)';
    html += '<div class="medidor"><span style="font-size:12.5px;font-weight:600;color:var(--ink)">Coerência</span><span class="barraM"><i style="width:' + Math.max(4, Math.min(100, (1 - Math.min(cr, 0.4) / 0.4) * 100)) + '%;background:' + cor + '"></i></span><span class="num" style="font-weight:700;color:' + cor + '">' + (cr <= 0.1 ? 'Boa' : cr <= 0.2 ? 'Média' : 'Baixa') + '</span></div>';
    if (cr > 0.1 && r.pior) { const nm = id => (d.criterios.find(c => c.id === id) || {}).nome; html += '<div class="dica aviso">' + ic('alerta') + '<span>Há contradição. Reveja <b>' + esc(nm(r.pior.a)) + '</b> × <b>' + esc(nm(r.pior.b)) + '</b> (destacado).</span></div>'; }
  }
  html += barras(crs.map((c, j) => ({nome: c.nome, v: r.pesos[j] || 0, cor: CORES[j % CORES.length], barra: 'linear-gradient(90deg,#F25623,#FF8A5B)'})), pct1);
  const box = $('#vivo'); if (box) box.innerHTML = html;
  $$('.par.pior').forEach(e => e.classList.remove('pior'));
  if (r.pior && r.cr > 0.1) { const el = $('.par[data-par="' + r.pior.a + '|' + r.pior.b + '"]') || $('.par[data-par="' + r.pior.b + '|' + r.pior.a + '"]'); if (el) el.classList.add('pior'); }
}
function pNotas(d) {
  const ops = opsValidas(d), crs = crsValidos(d);
  const cab = '<tr><th>Opção</th>' + crs.map(c => '<th>' + esc(c.nome) + '<br><span style="font-weight:500">' + (c.sentido === 'min' ? '↓ menor é melhor' : '↑ maior é melhor') + (c.escala === 'nota' ? ' · 0 a 10' : c.unidade ? ' · ' + esc(c.unidade) : '') + '</span></th>').join('') + '</tr>';
  const corpo = ops.map((o, i) => '<tr><th><span class="linha" style="gap:8px;flex-wrap:nowrap"><i class="ponto" style="background:' + CORES[d.opcoes.indexOf(o) % CORES.length] + '"></i>' + esc(o.nome) + '</span></th>' + crs.map(c => {
    const cel = (d.notas[o.id] || {})[c.id] || {}, base = 'notas.' + o.id + '.' + c.id + '.';
    return '<td data-rot="' + esc(c.nome) + '"><div class="trio"><input class="in" inputmode="decimal" data-k="' + base + 'min" value="' + esc(cel.min) + '" placeholder="pior" aria-label="' + esc(o.nome) + ', ' + esc(c.nome) + ': pior caso"><input class="in prov" inputmode="decimal" data-k="' + base + 'prov" data-cel="' + o.id + '|' + c.id + '" value="' + esc(cel.prov) + '" placeholder="' + (c.escala === 'nota' ? '0–10' : 'valor') + '" aria-label="' + esc(o.nome) + ', ' + esc(c.nome) + ': provável"><input class="in" inputmode="decimal" data-k="' + base + 'max" value="' + esc(cel.max) + '" placeholder="melhor" aria-label="' + esc(o.nome) + ', ' + esc(c.nome) + ': melhor caso"></div>' + (i === 0 ? '<div class="trio-rot"><span>pior</span><span>provável</span><span>melhor</span></div>' : '') + '</td>';
  }).join('') + '</tr>').join('');
  return '<section class="card"><div class="cab"><div><h3>Como cada opção se sai?</h3><p class="desc">Use números reais quando existirem (preço, minutos). Para o resto, nota de 0 a 10.</p></div><label class="linha" style="gap:8px;font-size:13px;white-space:nowrap"><input type="checkbox" data-acao="faixas"' + (d.faixas ? ' checked' : '') + '> Tenho dúvidas: usar faixas</label></div>' +
    (d.faixas ? '<div class="dica">' + ic('info') + '<span>Preencha o <b>pessimista</b> e o <b>otimista</b> só onde você tem dúvida. O Decisor sorteia 10.000 combinações dentro dessas faixas para ver se o resultado aguenta.</span></div>' : '') +
    '<div class="tab-rolo ' + (d.faixas ? '' : 'sem-faixa') + '"><table class="notas"><thead>' + cab + '</thead><tbody>' + corpo + '</tbody></table></div></section>';
}
function pPalpite(d) {
  const ops = opsValidas(d);
  return '<div class="grade g2"><section class="card"><h3>Antes de ver a análise: qual você acha que vai ganhar?</h3><p class="desc">Esse palpite fica guardado. Comparar o seu instinto com a análise revela o que a intuição está levando em conta e ficou fora dos critérios. Com o tempo, o diário mostra o quanto o seu instinto acerta.</p>' +
    '<div class="palpites">' + ops.map(o => '<button class="palpite" data-acao="palpite" data-id="' + o.id + '" aria-pressed="' + (d.palpite === o.id) + '"><i class="ponto" style="background:' + CORES[d.opcoes.indexOf(o) % CORES.length] + '"></i>' + esc(o.nome) + '</button>').join('') + '<button class="palpite" data-acao="palpite" data-id="" aria-pressed="' + (!d.palpite) + '" style="color:var(--rot)">Prefiro não palpitar</button></div></section>' +
    '<section class="card"><h3>Dá para voltar atrás?</h3><p class="desc">Decisões irreversíveis pedem mais cuidado com resultados apertados. As reversíveis pedem menos análise e mais ação.</p><div class="seg"><button data-acao="irrev" data-v="0" aria-pressed="' + !d.irreversivel + '">Dá para desfazer</button><button data-acao="irrev" data-v="1" aria-pressed="' + !!d.irreversivel + '">Difícil de desfazer</button></div></section></div>';
}
function prepEscolha(d) {
  const c = JSON.parse(JSON.stringify(d));
  c.opcoes = opsValidas(c); c.criterios = crsValidos(c);
  if (!c.faixas) Object.keys(c.notas || {}).forEach(o => Object.keys(c.notas[o]).forEach(k => { c.notas[o][k] = {prov: c.notas[o][k].prov}; }));
  if (c.grupo && c.participantes.length) c.participantes = c.participantes.map(p => ({id: p.id, nome: p.nome, modo: p.modo || 'pares', pares: p.pares || {}, direto: p.direto || {}}));
  else c.participantes = [];
  return c;
}
let cacheRes = {};
function analisar(d) {
  const p = prepEscolha(d), chaveR = JSON.stringify(p);
  if (cacheRes[d.id] && cacheRes[d.id].k === chaveR) return cacheRes[d.id].r;
  const res = M.analisarEscolha(p);
  const nomes = {o: {}, c: {}}; p.opcoes.forEach(o => { nomes.o[o.id] = o.nome; }); p.criterios.forEach(c => { nomes.c[c.id] = c.nome; });
  res.regras = M.regrasEscolha(p, res, nomes); res.nomes = nomes;
  cacheRes[d.id] = {k: chaveR, r: res};
  return res;
}
function pResultado(d) {
  const res = analisar(d);
  if (!res.ok) return '<section class="card"><div class="vazio"><b>Ainda não dá para analisar</b>' + esc(res.motivo || '') + '</div>' + (res.regras && res.regras.length ? listaRegras(res.regras) : '') + '<div class="linha" style="justify-content:center;margin-top:16px"><button class="bt" data-acao="passo" data-p="1">Rever critérios</button><button class="bt" data-acao="passo" data-p="3">Rever notas</button></div></section>';
  if (d.status === 'rascunho') { d.status = 'analisada'; salvar(); }
  const cores = res.vivas.map(o => CORES[d.opcoes.findIndex(x => x.id === o.id) % CORES.length]);
  const nomesO = res.vivas.map(o => o.nome);
  const ordem = res.pVitoria.map((p, i) => i).sort((a, b) => res.pVitoria[b] - res.pVitoria[a]);
  const fav = res.vivas[res.favorita], vice = res.vivas[res.vice];
  const seloTx = {robusta: ['ok', 'Sugestão robusta'], moderada: ['aviso', 'Sugestão moderada'], fragil: ['perigo', 'Sugestão frágil'], empate: ['perigo', 'Empate técnico']}[res.selo];
  const frase = res.empate ? 'Não há vencedor claro. A diferença entre ' + fav.nome + ' e ' + vice.nome + ' é menor do que as suas próprias dúvidas. Veja o que descobrir antes de decidir.'
    : res.selo === 'robusta' ? fav.nome + ' vence em ' + pct(res.robustez) + ' de ' + res.simulacoes.toLocaleString('pt-BR') + ' cenários simulados, mesmo variando pesos e notas.'
    : res.selo === 'moderada' ? fav.nome + ' lidera, mas ' + (vice ? vice.nome + ' ainda vence em ' + pct(res.pVitoria[res.vice]) + ' dos cenários.' : 'com alguma margem de dúvida.')
    : fav.nome + ' lidera por pouco: vence em só ' + pct(res.robustez) + ' dos cenários. Pequenas mudanças trocam o resultado.';
  const ver = '<section class="veredito"><div><span class="sug">' + ic('info', 'p') + 'Sugestão do Decisor</span><h2>' + (res.empate ? esc(fav.nome) + ' ou ' + esc(vice.nome) : esc(fav.nome)) + '</h2><p>' + esc(frase) + '</p><div class="linha" style="margin-top:16px"><span class="tag ' + seloTx[0] + '">' + seloTx[1] + '</span><span class="tag">' + (res.concordam ? '3 métodos concordam' : 'Métodos divergem') + '</span>' + (d.palpite ? '<span class="tag ' + (d.palpite === fav.id ? 'ok' : 'aviso') + '">Seu palpite: ' + esc(nomeOp(d, d.palpite)) + '</span>' : '') + (res.eliminadas.length ? '<span class="tag">' + res.eliminadas.length + ' eliminada' + (res.eliminadas.length > 1 ? 's' : '') + '</span>' : '') + '</div></div>' +
    '<div class="anel">' + anel(res.robustez) + '<div class="tx"><b>Chance de ser a melhor</b><span>com as suas dúvidas e pesos variando</span></div></div></section>';
  const abas = [['resumo', 'Resumo'], ['robustez', 'Simulação'], ['sensib', 'Sensibilidade'], ['compar', 'Comparação'], ['regras', 'Regras (' + res.regras.length + ')']];
  if (res.vencedorPorPessoa) abas.push(['grupo', 'Grupo']);
  if (!abas.some(a => a[0] === ui.resAba)) ui.resAba = 'resumo';
  const abasHtml = '<div class="abas-res" role="tablist">' + abas.map(a => '<button role="tab" data-acao="resAba" data-v="' + a[0] + '" aria-selected="' + (ui.resAba === a[0]) + '">' + a[1] + '</button>').join('') + '</div>';
  const nomesC = res.nomes.c, nomesOid = res.nomes.o;
  const voi = res.voi.slice(0, 4);
  const cVoi = '<div class="card"><h3>O que descobrir antes</h3><p class="desc">As dúvidas que mais mexem no resultado. Investigar estas vale mais do que pensar no resto.</p>' + (voi.length ? '<div class="voi">' + voi.map((v, k) => '<div class="voi-i"><span class="n">' + (k + 1) + '</span><p><b>' + esc(nomesOid[v.o]) + '</b> em "' + esc(nomesC[v.c]) + '"' + (v.vira !== null ? '<br><span style="color:var(--accTxt);font-weight:600">Pode trocar a sugestão para ' + esc(nomesO[v.vira]) + '</span>' : '') + '</p><span class="tag ' + (v.vira !== null ? 'acc' : '') + '">' + (v.vira !== null ? 'decisiva' : 'impacto ' + Math.round(v.impacto * 100)) + '</span></div>').join('') + '</div>' : '<div class="vazio">' + (d.faixas ? 'Nenhuma dúvida informada nas faixas.' : 'Ative "usar faixas" nas notas para o Decisor apontar o que investigar.') + '</div>') + '</div>';
  const cProb = '<div class="card"><h3>Chance de cada opção ser a melhor</h3><p class="desc">' + res.simulacoes.toLocaleString('pt-BR') + ' cenários sorteando pesos ao redor dos seus e notas dentro das faixas.</p>' + barras(ordem.map(i => ({nome: nomesO[i], v: res.pVitoria[i], cor: cores[i]})), pct) + '</div>';
  const cInst = d.palpite ? '<div class="card"><h3>Instinto × análise</h3><p class="desc" style="margin:6px 0 0">' + (d.palpite === fav.id ? 'O seu palpite bate com a análise. Bom sinal, desde que os pesos não tenham sido ajustados para confirmar o que você já queria.' : 'Você apostou em <b>' + esc(nomeOp(d, d.palpite)) + '</b>, que tem ' + pct(res.pVitoria[res.vivas.findIndex(o => o.id === d.palpite)] || 0) + ' de chance na simulação. O que a sua intuição sabe que não entrou nos critérios? Se descobrir, acrescente como critério e analise de novo.') + '</p></div>' : '';
  let corpo = '';
  if (ui.resAba === 'resumo') corpo = '<div class="grade g-res"><div class="pilha">' + cProb + cVoi + '</div><div class="pilha"><div class="card"><h3>O que as regras notaram</h3><p class="desc">Os pontos mais importantes da sua análise.</p>' + listaRegras(res.regras, 5) + (res.regras.length > 5 ? '<button class="bt bt-peq" style="margin-top:12px" data-acao="resAba" data-v="regras">Ver todas as ' + res.regras.length + '</button>' : '') + '</div>' + cInst + '</div></div>';
  else if (ui.resAba === 'robustez') corpo = '<div class="grade g2"><div class="card"><h3>Em que posição cada opção termina</h3><p class="desc">Distribuição de colocações nas simulações. Uma opção quase sempre em 2º pode ser a escolha mais segura.</p>' + aceitacao(res, cores) + '</div>' + cProb + '<div class="card span2"><h3>Pontuação média (0 a 100)</h3><p class="desc">Média da soma ponderada nas simulações.</p>' + barras(ordem.map(i => ({nome: nomesO[i], v: res.mediaSim[i], cor: cores[i]})), v => Math.round(v * 100)) + '</div></div>';
  else if (ui.resAba === 'sensib') {
    const txt = res.viradas.slice().sort((a, b) => a.dist - b.dist).map(v => { const parts = []; if (v.baixo) parts.push('abaixo de ' + pct(v.baixo.peso) + ', vence ' + nomesO[v.baixo.vence]); if (v.cima) parts.push('acima de ' + pct(v.cima.peso) + ', vence ' + nomesO[v.cima.vence]); return '<li><b>' + esc(nomesC[v.c]) + '</b> (hoje ' + pct(v.peso) + '): ' + (parts.length ? esc(parts.join('; ')) : 'nenhum peso troca o vencedor') + '.</li>'; }).join('');
    corpo = '<div class="grade g-res"><div class="card"><h3>Ponto de virada de cada peso</h3><p class="desc">Até onde cada peso pode ir sem trocar a sugestão. Barras curtas são pesos no fio da navalha.</p>' + tornado(res, nomesC, nomesO) + '</div><div class="pilha"><div class="card"><h3>Em palavras</h3><ul style="margin:8px 0 0;padding-left:18px;font-size:13.5px;line-height:1.7">' + txt + '</ul></div>' + cVoi + '</div></div>';
  } else if (ui.resAba === 'compar') {
    const met = '<table class="met"><thead><tr><th>Opção</th><th class="c">Soma ponderada</th><th class="c">TOPSIS</th><th class="c">PROMETHEE</th><th class="c">Arrependimento</th></tr></thead><tbody>' + ordem.map(i => { const pos = k => res.rank[k].indexOf(i) + 1; return '<tr><td><span class="linha" style="gap:8px;flex-wrap:nowrap"><i class="ponto" style="background:' + cores[i] + '"></i><b>' + esc(nomesO[i]) + '</b></span></td>' + ['saw', 'topsis', 'promethee'].map(k => '<td class="c"><span class="pos1' + (pos(k) === 1 ? ' um' : '') + '">' + pos(k) + 'º</span></td>').join('') + '<td class="c num">' + Math.round(res.arrependimento[i] * 100) + (i === res.maisSegura ? ' <span class="tag ok">menor</span>' : '') + '</td></tr>'; }).join('') + '</tbody></table>';
    const pes = barras(res.criterios.map((c, j) => ({nome: c.nome, v: res.pesos[j], cor: CORES[j % CORES.length], barra: 'linear-gradient(90deg,#F25623,#FF8A5B)'})), pct1);
    corpo = '<div class="grade g2"><div class="card"><h3>Três métodos, uma conferência</h3><p class="desc">Cada método pensa diferente: soma ponderada premia a média, TOPSIS a proximidade do ideal, PROMETHEE as vitórias diretas. Arrependimento mede o quanto você perderia no pior critério.</p>' + met + '</div><div class="card"><h3>Perfil das opções</h3><p class="desc">0 no centro, 100 na borda, já ajustado pelo sentido de cada critério.</p>' + radar(res, nomesC, cores, ordem) + '</div><div class="card span2"><h3>Pesos usados</h3><p class="desc">' + (res.porPessoa.length > 1 ? 'Média geométrica de ' + res.porPessoa.length + ' pessoas.' : d.modoPesos === 'pares' ? 'Calculados pelas comparações aos pares (AHP). Coerência: ' + res.cr.toFixed(2) + ' (ideal até 0,10).' : 'Das suas notas diretas.') + '</p>' + pes + '</div></div>';
  } else if (ui.resAba === 'regras') corpo = '<div class="card"><h3>Todas as observações</h3><p class="desc">Regras de decisão aplicadas à sua análise: coerência, vieses, robustez, dominância e riscos.</p>' + listaRegras(res.regras) + '</div>';
  else if (ui.resAba === 'grupo') {
    const vpp = res.vencedorPorPessoa.map(v => '<div class="voi-i"><span class="n">' + esc((v.nome || '?')[0].toUpperCase()) + '</span><p><b>' + esc(v.nome) + '</b></p><span class="tag" style="background:' + cores[v.vence] + ';color:#171717">' + esc(nomesO[v.vence]) + '</span></div>').join('');
    const dis = res.discordancia.slice().sort((a, b) => b.cv - a.cv).map(x => '<div class="pb"><span style="color:var(--ink);font-weight:500">' + esc(nomesC[x.c]) + '</span><span class="t" style="position:relative"><i style="margin-left:' + (x.min * 100) + '%;width:' + Math.max(1.5, (x.max - x.min) * 100) + '%;background:' + (x.cv > 0.5 ? '#F25623' : '#3B82F6') + '"></i></span><span class="v num">' + pct(x.min) + '–' + pct(x.max) + '</span></div>').join('');
    corpo = '<div class="grade g2"><div class="card"><h3>Vencedor de cada pessoa</h3><p class="desc">Usando só os pesos de cada um.</p><div class="voi">' + vpp + '</div></div><div class="card"><h3>Onde vocês discordam</h3><p class="desc">Faixa de peso que cada critério recebeu entre as pessoas. Em laranja, os maiores desacordos: comecem a conversa por eles.</p><div class="pesos-bar">' + dis + '</div></div></div>';
  }
  const acoes = '<div class="linha" style="margin-top:24px;justify-content:space-between"><div class="linha"><button class="bt" data-acao="passo" data-p="2">Ajustar pesos</button><button class="bt" data-acao="passo" data-p="3">Ajustar notas</button></div><div class="linha"><button class="bt" data-acao="relatorio">' + ic('pdf') + 'Relatório em PDF</button>' + (d.diario ? '<a class="bt" href="#diario">Ver no diário</a>' : '<button class="bt bt-acc" data-acao="registrar">' + ic('check') + 'Registrar minha decisão</button>') + '</div></div>';
  return ver + '<div style="margin-top:16px">' + AVISO_SUG + '</div>' + abasHtml + corpo + acoes;
}

/* ---------- cenários ---------- */
function vCenarios(d) {
  const alts = d.alternativas.map((a, ai) => '<div class="cen-alt"><div class="linha" style="flex-wrap:nowrap"><span class="ord" style="display:grid;place-items:center;width:28px;height:28px;border-radius:8px;font-weight:800;font-size:12.5px;color:#171717;background:' + CORES[ai % CORES.length] + '">' + String.fromCharCode(65 + ai) + '</span><input class="in" style="font-weight:700" data-k="alternativas.#' + a.id + '.nome" value="' + esc(a.nome) + '" placeholder="Nome da alternativa" maxlength="60" aria-label="Nome da alternativa"><button class="rem bt-ic bt bt-fant" data-acao="remAlt" data-id="' + a.id + '" aria-label="Remover alternativa">' + ic('lixo', 'p') + '</button></div>' +
    '<div class="lin-cen lin-cen-cab"><span>Cenário</span><span>Chance %</span><span class="trio-w">Resultado: pior · provável · melhor</span><span></span></div>' +
    a.cenarios.map(c => { const b = 'alternativas.#' + a.id + '.cenarios.#' + c.id + '.'; return '<div class="lin-cen"><input class="in peq" data-k="' + b + 'nome" value="' + esc(c.nome) + '" placeholder="O que acontece" maxlength="60" aria-label="Cenário"><input class="in peq" inputmode="decimal" data-k="' + b + 'prob" value="' + esc(c.prob) + '" placeholder="%" aria-label="Chance"><div class="trio trio-w"><input class="in" inputmode="decimal" data-k="' + b + 'min" value="' + esc(c.min) + '" placeholder="pior" aria-label="Pior"><input class="in prov" inputmode="decimal" data-k="' + b + 'prov" value="' + esc(c.prov) + '" placeholder="provável" aria-label="Provável"><input class="in" inputmode="decimal" data-k="' + b + 'max" value="' + esc(c.max) + '" placeholder="melhor" aria-label="Melhor"></div><button class="rem" data-acao="remCen" data-a="' + a.id + '" data-id="' + c.id + '" aria-label="Remover cenário">' + ic('lixo', 'p') + '</button></div>'; }).join('') +
    '<div class="linha" style="justify-content:space-between"><button class="bt bt-peq" data-acao="addCen" data-a="' + a.id + '">' + ic('mais', 'p') + 'Cenário</button><span class="prob-soma" data-soma="' + a.id + '"></span></div></div>').join('');
  return '<div class="pilha"><section class="card"><div class="cab"><div><h3>Alternativas e cenários</h3><p class="desc">Para cada caminho, liste o que pode acontecer, a chance de cada coisa e o resultado (em dinheiro, pontos ou o que fizer sentido). Use pior/melhor onde não tem certeza.</p></div></div>' +
    '<div class="grade g2" style="margin-bottom:16px"><div class="campo" style="margin:0"><label>Unidade do resultado</label><input class="in" data-k="unidade" value="' + esc(d.unidade) + '" placeholder="R$, pontos, horas…" maxlength="12"></div><div class="campo" style="margin:0"><label>Pior resultado que você aceita (opcional)</label><input class="in" inputmode="decimal" data-k="limiteAceitavel" value="' + esc(d.limiteAceitavel) + '" placeholder="Ex.: -5000"></div></div>' +
    '<div class="pilha" style="gap:14px">' + alts + '</div>' + (d.alternativas.length < 6 ? '<button class="bt" style="margin-top:14px" data-acao="addAlt">' + ic('mais') + 'Adicionar alternativa</button>' : '') + '</section><div class="pilha" id="vivo"></div></div>';
}
function vivoCenarios(d) {
  const res = M.analisarCenarios(d), un = d.unidade;
  d.alternativas.forEach(a => { const s = a.cenarios.reduce((t, c) => t + (M.num(c.prob) || 0), 0); const el = $('[data-soma="' + a.id + '"]'); if (el) { el.textContent = 'Soma das chances: ' + Math.round(s) + '%'; el.style.color = Math.abs(s - 100) > 0.5 ? 'var(--aviso)' : 'var(--ok)'; } });
  if (!res.ok) return '<div class="card"><div class="vazio"><b>Preencha os cenários</b>' + esc(res.motivo || '') + '</div></div>';
  const nomes = {a: {}}; d.alternativas.forEach(a => { nomes.a[a.id] = a.nome || 'Sem nome'; });
  const R = M.regrasCenarios(d, res, nomes);
  const fmt = v => fmtUn(v, un);
  const val = res.porAlt.filter(x => !x.vazio);
  const melhor = val.find(x => x.id === res.equilibrada);
  if (d.status === 'rascunho') { d.status = 'analisada'; salvar(); }
  const cor = id => CORES[d.alternativas.findIndex(a => a.id === id) % CORES.length];
  const tab = '<table class="met"><thead><tr><th>Alternativa</th><th class="c">Média</th><th class="c">Chance de perda</th><th class="c">Pior 5%</th><th class="c">Melhor 5%</th>' + (val.length > 1 ? '<th class="c">É a melhor</th>' : '') + '</tr></thead><tbody>' + val.map(x => '<tr><td><span class="linha" style="gap:8px;flex-wrap:nowrap"><i class="ponto" style="background:' + cor(x.id) + '"></i><b>' + esc(nomes.a[x.id]) + '</b></span></td><td class="c num">' + fmt(x.ev) + '</td><td class="c num">' + pct(x.pPerda) + '</td><td class="c num">' + fmt(x.p5) + '</td><td class="c num">' + fmt(x.p95) + '</td>' + (val.length > 1 ? '<td class="c num">' + pct(x.pMelhor) + '</td>' : '') + '</tr>').join('') + '</tbody></table>';
  const hist = val.map(x => '<div style="margin-bottom:14px"><div class="linha" style="justify-content:space-between;margin-bottom:4px"><b style="font-size:13.5px">' + esc(nomes.a[x.id]) + '</b><span class="tag">' + pct(x.pPerda) + ' de chance de perda</span></div>' + histograma(x.amostras, {cor: cor(x.id), fmt, corte: res.limite != null ? res.limite : 0, marcas: [{v: x.ev, t: 'média ' + fmt(x.ev)}]}) + '</div>').join('');
  return '<section class="veredito" style="grid-template-columns:1fr"><div><span class="sug">' + ic('info', 'p') + 'Sugestão do Decisor</span><h2>' + esc(nomes.a[melhor.id]) + '</h2><p>Melhor equilíbrio entre retorno médio e risco. ' + (res.melhorMedia !== res.maisSegura ? 'Maior média: ' + esc(nomes.a[res.melhorMedia]) + '. Mais segura: ' + esc(nomes.a[res.maisSegura]) + '.' : 'Ela também tem a maior média e o pior caso menos ruim.') + '</p></div></section>' + AVISO_SUG +
    '<div class="grade g2"><div class="card"><h3>Números da simulação</h3><p class="desc">' + res.simulacoes.toLocaleString('pt-BR') + ' sorteios por alternativa.</p><div class="tab-rolo" style="border:0">' + tab + '</div></div>' +
    '<div class="card"><h3>Distribuição dos resultados</h3><p class="desc">Em vermelho, os resultados abaixo de ' + (res.limite != null ? 'seu limite' : 'zero') + '.</p>' + hist + '</div></div>' +
    '</div><div class="card"><h3>O que as regras notaram</h3>' + listaRegras(R) + '</div>' + botoesFim(d);
}
function botoesFim(d) { return '<div class="linha" style="justify-content:flex-end"><button class="bt" data-acao="relatorio">' + ic('pdf') + 'Relatório em PDF</button>' + (d.diario ? '<a class="bt" href="#diario">Ver no diário</a>' : '<button class="bt bt-acc" data-acao="registrar">' + ic('check') + 'Registrar minha decisão</button>') + '</div>'; }

/* ---------- agora ou depois ---------- */
function vTempo(d) {
  const t = d.tempo;
  const trio = (k, rot, ajuda) => '<div class="campo"><label>' + rot + '</label><div class="trio"><input class="in" inputmode="decimal" data-k="tempo.' + k + '.min" value="' + esc(t[k].min) + '" placeholder="pior"><input class="in prov" inputmode="decimal" data-k="tempo.' + k + '.prov" value="' + esc(t[k].prov) + '" placeholder="provável"><input class="in" inputmode="decimal" data-k="tempo.' + k + '.max" value="' + esc(t[k].max) + '" placeholder="melhor"></div>' + (ajuda ? '<span style="font-size:12px;color:var(--rot)">' + ajuda + '</span>' : '') + '</div>';
  const um = (k, rot, ph, ajuda) => '<div class="campo"><label>' + rot + '</label><input class="in" inputmode="decimal" data-k="tempo.' + k + '" value="' + esc(t[k]) + '" placeholder="' + ph + '">' + (ajuda ? '<span style="font-size:12px;color:var(--rot)">' + ajuda + '</span>' : '') + '</div>';
  return '<div class="grade g-res"><section class="card"><div class="cab"><div><h3>Agir agora ou esperar?</h3><p class="desc">Use a mesma unidade em tudo (reais, ou uma nota de valor de 0 a 100).</p></div></div>' +
    '<div class="campo"><label>Unidade</label><input class="in" style="max-width:200px" data-k="unidade" value="' + esc(d.unidade) + '" placeholder="R$ ou pontos" maxlength="12"></div>' +
    trio('agora', 'Quanto vale a oportunidade de agora', 'O valor do que você tem na mão hoje.') +
    '<div class="grade g2">' + um('meses', 'Quanto tempo esperar (meses)', '3') + '<div>' + trio('custoMes', 'Custo de esperar, por mês', 'Dinheiro, desgaste ou chance perdida a cada mês.') + '</div></div>' +
    '<div class="grade g2">' + um('pMelhor', 'Chance de surgir algo melhor (%)', '30') + '<div>' + trio('ganho', 'Quanto melhor seria', 'A diferença a mais em relação ao de agora.') + '</div></div>' +
    '<div class="grade g2">' + um('pPerder', 'Chance de perder a de agora (%)', '20', 'Se nada melhor aparecer.') + '<div>' + trio('reserva', 'Valor do plano B', 'O que sobra se perder a oportunidade.') + '</div></div>' +
    '</section><div class="pilha" id="vivo"></div></div>';
}
function vivoTempo(d) {
  const res = M.analisarTempo(d), un = d.unidade, fmt = v => fmtUn(v, un);
  if (!res.ok) return '<div class="card"><div class="vazio"><b>Preencha os campos</b>' + esc(res.motivo || '') + '</div></div>';
  if (d.status === 'rascunho') { d.status = 'analisada'; salvar(); }
  const R = M.regrasTempo(d, res);
  const esperar = res.pValeEsperar > 0.5;
  return '<section class="veredito" style="grid-template-columns:minmax(0,1.3fr) auto"><div><span class="sug">' + ic('info', 'p') + 'Sugestão do Decisor</span><h2>' + (Math.abs(res.pValeEsperar - 0.5) < 0.12 ? 'Tanto faz, quase' : esperar ? 'Esperar' : 'Agir agora') + '</h2><p>Esperar sai melhor em ' + pct(res.pValeEsperar) + ' dos cenários. Ganho médio de esperar: ' + fmt(res.ev) + '.</p></div><div class="anel">' + anel(res.pValeEsperar) + '</div></section>' + AVISO_SUG +
    '<div class="card"><h3>Ganho de esperar em relação a agir agora</h3><p class="desc">À direita do zero, esperar compensou. Em vermelho, esperar saiu pior.</p>' + histograma(res.amostras, {W: 440, H: 230, cor: '#3B82F6', fmt, corte: 0, marcas: [{v: 0, t: '0'}, {v: res.ev, t: 'média'}]}) + '<div class="grade g3" style="margin-top:12px"><div><span class="rot">Pior 5%</span><div class="num" style="font-weight:700;color:var(--ink)">' + fmt(res.p5) + '</div></div><div><span class="rot">Mediana</span><div class="num" style="font-weight:700;color:var(--ink)">' + fmt(res.p50) + '</div></div><div><span class="rot">Melhor 5%</span><div class="num" style="font-weight:700;color:var(--ink)">' + fmt(res.p95) + '</div></div></div></div>' +
    '<div class="card"><h3>O que as regras notaram</h3>' + listaRegras(R) + '</div>' + botoesFim(d);
}

/* ---------- atualizar crença (Bayes) ---------- */
function vCrenca(d) {
  return '<div class="grade g-res"><section class="card"><div class="cab"><div><h3>Qual é a hipótese?</h3><p class="desc">Algo que pode ser verdade ou não. Ex.: "Esse fornecedor vai atrasar", "Esse projeto vai dar certo".</p></div></div>' +
    '<div class="campo"><input class="in" data-k="hipotese" value="' + esc(d.hipotese) + '" placeholder="Escreva a hipótese" maxlength="140" aria-label="Hipótese"></div>' +
    '<div class="campo"><label>Quanto você acredita nela agora, antes das evidências? <b class="num" id="priorV">' + Math.round(d.prior) + '%</b></label><input type="range" min="1" max="99" value="' + Math.round(d.prior) + '" data-k="prior" aria-label="Crença inicial"></div>' +
    '<h3 style="font-size:15px;margin:22px 0 4px">Evidências</h3><p class="desc" style="font-size:13px;color:var(--rot);margin:0 0 12px">Para cada pista, estime: se a hipótese fosse verdadeira, qual a chance de ver isso? E se fosse falsa? A diferença entre as duas é que dá força à evidência.</p>' +
    '<div class="ev-cab"><span>O que você observou</span><span>Se verdade %</span><span>Se falsa %</span><span>Aconteceu?</span><span></span></div><div class="linhas">' +
    d.evidencias.map(e => { const b = 'evidencias.#' + e.id + '.'; return '<div class="ev"><input class="in peq" data-k="' + b + 'descricao" value="' + esc(e.descricao) + '" placeholder="Ex.: atrasou a última entrega" maxlength="80" aria-label="Evidência"><input class="in peq" inputmode="decimal" data-k="' + b + 'seH" value="' + esc(e.seH) + '" placeholder="70" aria-label="Chance se verdade"><input class="in peq se2" inputmode="decimal" data-k="' + b + 'seNaoH" value="' + esc(e.seNaoH) + '" placeholder="20" aria-label="Chance se falsa"><select class="in peq obs" data-k="' + b + 'observada" data-bool="1" aria-label="Aconteceu"><option value="1"' + (e.observada !== false ? ' selected' : '') + '>Sim, vi isso</option><option value="0"' + (e.observada === false ? ' selected' : '') + '>Não aconteceu</option></select><button class="rem" data-acao="remEv" data-id="' + e.id + '" aria-label="Remover evidência">' + ic('lixo', 'p') + '</button></div>'; }).join('') +
    '</div><button class="bt" style="margin-top:12px" data-acao="addEv">' + ic('mais') + 'Adicionar evidência</button></section><div class="pilha" id="vivo"></div></div>';
}
function vivoCrenca(d) {
  const b = M.bayes(d.prior, d.evidencias.filter(e => M.num(e.seH) != null && M.num(e.seNaoH) != null));
  const R = M.regrasBayes(b);
  const pv = $('#priorV'); if (pv) pv.textContent = Math.round(d.prior) + '%';
  const forca = b.passos.slice(1).map(p => '<div class="pb"><span style="color:var(--ink);font-weight:500">' + esc(p.nome) + '</span><span class="t"><i style="width:' + Math.min(100, Math.abs(Math.log(p.razao)) / Math.log(20) * 100) + '%;background:' + (p.razao >= 1 ? '#F25623' : '#3B82F6') + '"></i></span><span class="v num">' + (p.razao >= 1 ? p.razao.toFixed(1) + '× a favor' : (1 / p.razao).toFixed(1) + '× contra') + '</span></div>').join('');
  return '<section class="veredito" style="grid-template-columns:minmax(0,1.3fr) auto"><div><span class="sug">' + ic('crenca', 'p') + 'Crença atualizada</span><h2>' + pct(b.final) + '</h2><p>De ' + pct(b.passos[0].p) + ' para ' + pct(b.final) + ' depois de ' + (b.passos.length - 1) + ' evidência' + (b.passos.length === 2 ? '' : 's') + '. Calculado pelo teorema de Bayes.</p></div><div class="anel">' + anel(b.final) + '</div></section>' +
    '<div class="card"><h3>Como a crença mudou</h3><p class="desc">Cada ponto é o efeito de uma evidência, na ordem.</p>' + linhaBayes(b) + '</div>' +
    (forca ? '<div class="card"><h3>Força de cada evidência</h3><p class="desc">Quantas vezes mais provável ela é se a hipótese for verdadeira.</p><div class="pesos-bar">' + forca + '</div></div>' : '') +
    (R.length ? '<div class="card"><h3>Observações</h3>' + listaRegras(R) + '</div>' : '') + AVISO_SUG;
}

function atualizarVivo() {
  const d = achar(ui.id); if (!d) return;
  if (d.tipo === 'escolha') { if (passoAtual(d) === 2) vivoPesos(d); return; }
  const box = $('#vivo'); if (!box) return;
  box.innerHTML = d.tipo === 'cenarios' ? vivoCenarios(d) : d.tipo === 'tempo' ? vivoTempo(d) : vivoCrenca(d);
}

/* ========================================================================
   DIÁRIO
   ======================================================================== */
function sugestaoAtual(d) {
  if (d.tipo === 'escolha') { const r = analisar(d); if (!r.ok) return null; const f = r.vivas[r.favorita]; return {id: f.id, nome: f.nome, robustez: r.robustez, selo: r.selo}; }
  if (d.tipo === 'cenarios') { const r = M.analisarCenarios(d); if (!r.ok) return null; return {id: r.equilibrada, nome: nomeOp(d, r.equilibrada)}; }
  if (d.tipo === 'tempo') { const r = M.analisarTempo(d); if (!r.ok) return null; const e = r.pValeEsperar > 0.5; return {id: e ? 'esperar' : 'agora', nome: e ? 'Esperar' : 'Agir agora', robustez: e ? r.pValeEsperar : 1 - r.pValeEsperar}; }
  return null;
}
function registrar(d) {
  const sug = sugestaoAtual(d);
  const ops = d.tipo === 'tempo' ? [{id: 'agora', nome: 'Agir agora'}, {id: 'esperar', nome: 'Esperar'}] : (d.tipo === 'escolha' ? opsValidas(d) : d.alternativas.filter(a => a.nome));
  janela('<h3>Registrar a decisão</h3><p class="desc" style="color:var(--rot);margin:0 0 16px">Fica no diário para você revisar depois e aprender com o resultado.</p>' +
    '<div class="campo"><label for="rEsc">O que você decidiu?</label><select class="in" id="rEsc">' + ops.map(o => '<option value="' + o.id + '"' + (sug && sug.id === o.id ? ' selected' : '') + '>' + esc(o.nome) + (sug && sug.id === o.id ? ' (sugestão)' : '') + '</option>').join('') + '</select></div>' +
    '<div class="campo"><label for="rMot">Por quê? (opcional)</label><textarea class="in" id="rMot" maxlength="600" placeholder="O que pesou mais na hora H"></textarea></div>' +
    '<div class="campo"><label for="rRev">Quando revisar como foi?</label><select class="in" id="rRev"><option value="30">Em 1 mês</option><option value="90" selected>Em 3 meses</option><option value="180">Em 6 meses</option><option value="365">Em 1 ano</option></select></div>' +
    '<div class="acoes"><button class="bt" data-fechar>Cancelar</button><button class="bt bt-acc" id="rOk">Registrar</button></div>', (j, fechar) => {
    $('#rOk', j).onclick = () => {
      const esc2 = $('#rEsc', j).value, op = ops.find(o => o.id === esc2);
      d.diario = {em: hoje(), escolha: esc2, escolhaNome: op ? op.nome : '', motivo: $('#rMot', j).value.trim(), revisarEm: somaDias(hoje(), Number($('#rRev', j).value)), sugerida: sug && sug.id, sugeridaNome: sug && sug.nome, robustez: sug && sug.robustez, palpite: d.palpite || null, seguiuSugestao: sug ? sug.id === esc2 : null};
      d.atualizada = new Date().toISOString(); salvar(true); fechar(); toast('Decisão registrada no diário.'); render();
    };
  });
}
function revisar(d) {
  let nota = 0, igual = null;
  janela('<h3>Como foi: ' + esc(tituloDe(d)) + '</h3><p style="margin:0 0 16px">Você escolheu <b>' + esc(d.diario.escolhaNome) + '</b> em ' + dataBR(d.diario.em) + '.' + (d.diario.sugeridaNome ? ' A sugestão era <b>' + esc(d.diario.sugeridaNome) + '</b>.' : '') + '</p>' +
    '<div class="campo"><label>Satisfação com o resultado</label><div class="estrelas" id="rvN">' + [1, 2, 3, 4, 5].map(n => '<button data-n="' + n + '" aria-pressed="false" aria-label="' + n + ' de 5">' + n + '</button>').join('') + '</div></div>' +
    '<div class="campo"><label>Faria igual de novo?</label><div class="seg" id="rvI"><button data-v="1" aria-pressed="false">Sim</button><button data-v="0" aria-pressed="false">Não</button></div></div>' +
    '<div class="campo"><label for="rvT">O que aprendeu?</label><textarea class="in" id="rvT" maxlength="800" placeholder="O que você sabe hoje que não sabia na hora"></textarea></div>' +
    '<div class="acoes"><button class="bt" data-fechar>Depois</button><button class="bt bt-acc" id="rvOk">Salvar revisão</button></div>', (j, fechar) => {
    $('#rvN', j).onclick = e => { const b = e.target.closest('button'); if (!b) return; nota = Number(b.dataset.n); $$('#rvN button', j).forEach(x => x.setAttribute('aria-pressed', String(Number(x.dataset.n) <= nota))); };
    $('#rvI', j).onclick = e => { const b = e.target.closest('button'); if (!b) return; igual = b.dataset.v === '1'; $$('#rvI button', j).forEach(x => x.setAttribute('aria-pressed', String(x === b))); };
    $('#rvOk', j).onclick = () => { if (!nota) { toast('Escolha uma nota de 1 a 5.'); return; } d.diario.revisao = {em: hoje(), nota, fariaIgual: igual, texto: $('#rvT', j).value.trim()}; salvar(true); fechar(); toast('Revisão salva.'); render(); };
  });
}
function vDiario() {
  cabecalho('Diário de decisões', 'Registre, revise e aprenda com os resultados.', '');
  const st = estatisticas(), ds = dados.decisoes.filter(d => d.diario).sort((a, b) => b.diario.em.localeCompare(a.diario.em)), pend = pendentesRevisao();
  const kpi = (r, v, s) => '<div class="card kpi"><span class="rot">' + r + '</span><span class="v num">' + v + '</span><span class="s">' + s + '</span></div>';
  const cal = st.revisadas >= 2 ? '<div class="card"><h3>Calibração</h3><p class="desc">O que o seu histórico diz sobre seguir ou não as sugestões.</p><div class="grade g2"><div><span class="rot">Quando seguiu a sugestão</span><div class="v num" style="font-size:24px;font-weight:800;color:var(--ink)">' + (st.satisfSeguiu == null ? '–' : st.satisfSeguiu.toFixed(1) + '/5') + '</div><span class="s" style="font-size:12.5px;color:var(--rot)">' + st.nSeguiu + ' decisões</span></div><div><span class="rot">Quando foi por outro caminho</span><div class="v num" style="font-size:24px;font-weight:800;color:var(--ink)">' + (st.satisfNao == null ? '–' : st.satisfNao.toFixed(1) + '/5') + '</div><span class="s" style="font-size:12.5px;color:var(--rot)">' + st.nNao + ' decisões</span></div></div><p style="font-size:12.5px;color:var(--rot);margin:14px 0 0">Com poucas revisões, diferenças pequenas podem ser acaso. O padrão fica confiável a partir de umas 10.</p></div>' : '';
  const linha = d => { const dv = d.diario, r = dv.revisao, venc = !r && dv.revisarEm <= hoje();
    return '<div class="item" style="grid-template-columns:44px minmax(0,1fr) auto"><span class="ic">' + ic(ICONE_TIPO[d.tipo]) + '</span><span><b>' + esc(tituloDe(d)) + '</b><small>Escolheu ' + esc(dv.escolhaNome) + (dv.seguiuSugestao === true ? ' · seguiu a sugestão' : dv.seguiuSugestao === false ? ' · foi contra a sugestão (' + esc(dv.sugeridaNome) + ')' : '') + ' · ' + dataBR(dv.em) + (r ? ' · nota ' + r.nota + '/5' : ' · revisar em ' + dataBR(dv.revisarEm)) + '</small>' + (dv.motivo ? '<small style="white-space:normal;margin-top:4px">"' + esc(dv.motivo) + '"</small>' : '') + (r && r.texto ? '<small style="white-space:normal;margin-top:4px;color:var(--tx2)">Aprendizado: ' + esc(r.texto) + '</small>' : '') + '</span><span class="linha" style="flex-wrap:nowrap">' + (r ? '<span class="tag ok">Revisada</span>' : '<button class="bt bt-peq' + (venc ? ' bt-acc' : '') + '" data-acao="revisar" data-id="' + d.id + '">Revisar' + (venc ? ' agora' : '') + '</button>') + '<a class="bt bt-peq bt-fant" href="#d/' + d.id + '/resultado" aria-label="Abrir">' + ic('seta', 'p') + '</a></span></div>'; };
  return '<div class="pilha"><div class="grade g4">' + kpi('Registradas', st.decididas, 'decisões no diário') + kpi('Revisadas', st.revisadas, pend.length ? pend.length + ' esperando revisão' : 'em dia') + kpi('Satisfação média', st.satisf == null ? '–' : st.satisf.toFixed(1) + '<small>/5</small>', 'nas revisadas') + kpi('Faria igual', st.fariaIgual == null ? '–' : pct(st.fariaIgual), 'das revisadas') + '</div>' + cal +
    '<div class="card"><h3>Linha do tempo</h3><p class="desc">Para registrar, abra uma decisão analisada e toque em "Registrar minha decisão".</p>' + (ds.length ? '<div class="lista">' + ds.map(linha).join('') + '</div>' : '<div class="vazio"><b>Diário vazio</b>Decisões registradas aparecem aqui, com lembrete de revisão.</div>') + '</div></div>';
}

/* ========================================================================
   MÉTODO
   ======================================================================== */
function vMetodo() {
  cabecalho('Como funciona', 'Os métodos por trás das sugestões.', '');
  const s = (t, h) => '<section class="card metodo"><h3>' + t + '</h3>' + h + '</section>';
  return '<div class="grade g2">' +
    s('O que o Decisor é, e o que não é', '<p>É uma ferramenta de apoio à decisão: organiza o que você já sabe, mede o que é incerto e mostra onde o resultado é frágil. Não é conselho profissional (financeiro, jurídico, médico) e não conhece nada que você não tenha informado. A sugestão é sempre um ponto de partida para a sua decisão.</p>') +
    s('Pesos por comparação aos pares (AHP)', '<p>Em vez de inventar porcentagens, você compara dois critérios de cada vez (escala de Saaty, de 1 a 9). O Decisor calcula os pesos pelo autovetor principal da matriz e mede a <b>razão de consistência</b>: acima de 0,10 significa que as comparações se contradizem (ex.: A > B, B > C, mas C > A).</p>') +
    s('Três métodos de comparação', '<ul><li><b>Soma ponderada:</b> soma as notas multiplicadas pelos pesos. Simples e transparente.</li><li><b>TOPSIS:</b> premia a opção mais perto da ideal e mais longe da pior.</li><li><b>PROMETHEE II:</b> compara as opções duas a duas, critério por critério, e conta as vitórias.</li></ul><p>Quando os três concordam, a sugestão é mais confiável.</p>') +
    s('Funções de valor', '<p>Números reais são convertidos para uma escala de 0 a 1. A curva <b>proporcional</b> trata cada unidade igual; a <b>satura</b> dá muito valor ao básico e pouco ao excesso; a <b>só o topo importa</b> faz o contrário. Critérios de custo são invertidos automaticamente.</p>') +
    s('Monte Carlo: 10.000 cenários', '<p>A cada sorteio, os pesos variam ao redor dos seus (distribuição de Dirichlet) e cada nota é sorteada dentro da faixa pessimista–provável–otimista (distribuição triangular). Contar quem vence em cada sorteio dá a <b>chance de ser a melhor</b> e a <b>distribuição de posições</b>. Os sorteios usam uma semente fixa: a mesma decisão dá sempre o mesmo resultado.</p>') +
    s('Ponto de virada e valor da informação', '<p>O Decisor testa cada peso para baixo e para cima até o vencedor mudar. Também testa cada dúvida nos extremos da faixa: as que trocam o vencedor aparecem em <b>O que descobrir antes</b>, porque esclarecê-las vale mais do que pensar em todo o resto.</p>') +
    s('Regras de decisão', '<p>Cerca de 35 regras checam a análise: contradição nos pesos, visão de túnel, opções dominadas, critérios redundantes ou que não diferenciam, empate técnico, calcanhar de Aquiles, viés do status quo, instinto × análise, decisões irreversíveis com resultado frágil e desacordo em grupo.</p>') +
    s('Risco, espera e crenças', '<ul><li><b>Risco e retorno:</b> simula cada alternativa pelos cenários e mostra média, chance de perda e os piores 5%.</li><li><b>Agora ou depois:</b> compara agir hoje com esperar, considerando custo da espera, chance de algo melhor e de perder a oportunidade.</li><li><b>Atualizar crença:</b> aplica o teorema de Bayes para mostrar quanto cada evidência deveria mudar a sua confiança.</li></ul>') +
    s('Diário e calibração', '<p>Registrar a decisão, com o seu palpite e a sugestão da época, permite revisar o resultado depois. Com o tempo, o diário mostra se seguir as sugestões tem dado mais satisfação e se o seu instinto costuma acertar.</p>') +
    s('Privacidade', '<p>Todas as decisões ficam guardadas <b>só neste aparelho</b> (armazenamento do navegador). Nada é enviado para o servidor, nem para inteligência artificial. A conta NowFind serve apenas para entrar. Use <a href="#ajustes">Configurações</a> para exportar uma cópia ou apagar tudo. <a href="/privacidade.html#decisor">Política de privacidade</a>.</p>') +
    '</div>';
}

/* ========================================================================
   CONFIGURAÇÕES
   ======================================================================== */
function vAjustes() {
  cabecalho('Configurações', '', '');
  const tema = document.documentElement.dataset.tema;
  const tam = (() => { try { return ((localStorage.getItem(chave()) || '').length / 1024).toFixed(1); } catch (e) { return '0'; } })();
  return '<div class="grade g2">' +
    '<section class="card"><h3>Conta</h3><p class="desc">Você entrou com a sua conta NowFind.</p><div class="linha" style="margin-bottom:16px"><span class="ava">' + esc(iniciais(usuario.nome || usuario.email)) + '</span><span><b style="display:block">' + esc(usuario.nome || '') + '</b><span style="font-size:13px;color:var(--rot)">' + esc(usuario.email || '') + '</span></span></div><div class="linha"><a class="bt" href="/?site">' + ic('casa') + 'Voltar ao site</a><button class="bt" data-acao="sair">Sair da conta</button></div></section>' +
    '<section class="card"><h3>Aparência</h3><p class="desc">O modo noite é o padrão.</p><div class="seg"><button data-acao="tema" data-v="escuro" aria-pressed="' + (tema !== 'claro') + '">' + 'Noite</button><button data-acao="tema" data-v="claro" aria-pressed="' + (tema === 'claro') + '">Dia</button></div></section>' +
    '<section class="card"><h3>Seus dados</h3><p class="desc">As decisões ficam só neste aparelho (' + tam + ' KB). Se limpar os dados do navegador ou trocar de aparelho, elas não vão junto: exporte uma cópia de vez em quando.</p><div class="linha"><button class="bt" data-acao="exportar">Exportar cópia (.json)</button><label class="bt" style="cursor:pointer">Importar cópia<input type="file" accept="application/json,.json" id="arqImport" hidden></label></div></section>' +
    '<section class="card"><h3>Apagar tudo</h3><p class="desc">Remove todas as decisões e o diário deste aparelho. Não dá para desfazer.</p><button class="bt bt-perigo" data-acao="apagarTudo">' + ic('lixo') + 'Apagar todas as decisões</button></section>' +
    '</div>';
}
const iniciais = t => String(t || '?').trim().split(/\s+/).slice(0, 2).map(x => x[0] || '').join('').toUpperCase() || '?';
function exportar() {
  const blob = new Blob([JSON.stringify({app: 'nowfind-decisor', exportado: new Date().toISOString(), dados}, null, 2)], {type: 'application/json'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'nowfind-decisor-' + hoje() + '.json'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  toast('Cópia exportada.');
}
function importar(arq) {
  const fr = new FileReader();
  fr.onload = () => {
    try {
      const j = JSON.parse(fr.result); const ds = (j.dados || j).decisoes;
      if (!Array.isArray(ds)) throw new Error();
      const validas = ds.filter(d => d && typeof d.id === 'string' && ['escolha', 'cenarios', 'tempo', 'crenca'].includes(d.tipo));
      let novas = 0; validas.forEach(d => { if (!achar(d.id)) { dados.decisoes.push(d); novas++; } });
      dados.decisoes.sort((a, b) => String(b.atualizada).localeCompare(String(a.atualizada)));
      salvar(true); toast(novas + ' decisões importadas.'); render();
    } catch (e) { toast('Arquivo inválido.'); }
  };
  fr.readAsText(arq);
}

/* ========================================================================
   RELATÓRIO (impressão em PDF)
   ======================================================================== */
function relatorio(d) {
  let h = '<h1>' + esc(tituloDe(d)) + '</h1><p>NowFind Decisor · ' + NOME_TIPO[d.tipo] + ' · gerado em ' + dataBR(hoje()) + '</p><p class="aviso"><b>Sugestão, não ordem.</b> Este relatório resulta das notas, pesos e incertezas informados pelo usuário. Não é aconselhamento profissional. A decisão é de quem decide.</p>';
  if (d.tipo === 'escolha') {
    const r = analisar(d);
    if (r.ok) {
      const ordem = r.pVitoria.map((p, i) => i).sort((a, b) => r.pVitoria[b] - r.pVitoria[a]);
      const fav = r.vivas[r.favorita];
      h += '<section><h2>Sugestão</h2><p><b>' + esc(fav.nome) + '</b>: vence em ' + pct(r.robustez) + ' de ' + r.simulacoes.toLocaleString('pt-BR') + ' cenários simulados. Classificação: ' + {robusta: 'robusta', moderada: 'moderada', fragil: 'frágil', empate: 'empate técnico'}[r.selo] + '. ' + (r.concordam ? 'Os três métodos concordam.' : 'Os métodos divergem.') + (d.palpite ? ' Palpite prévio: ' + esc(nomeOp(d, d.palpite)) + '.' : '') + '</p></section>';
      h += '<section><h2>Resultado por opção</h2><table><tr><th>Opção</th><th>Chance de ser a melhor</th><th>Soma ponderada</th><th>TOPSIS</th><th>PROMETHEE</th></tr>' + ordem.map(i => '<tr><td>' + esc(r.vivas[i].nome) + '</td><td>' + pct(r.pVitoria[i]) + '</td><td>' + (r.rank.saw.indexOf(i) + 1) + 'º</td><td>' + (r.rank.topsis.indexOf(i) + 1) + 'º</td><td>' + (r.rank.promethee.indexOf(i) + 1) + 'º</td></tr>').join('') + '</table>' + (r.eliminadas.length ? '<p>Eliminadas pelos limites: ' + r.eliminadas.map(e => esc(r.nomes.o[e.o])).join(', ') + '.</p>' : '') + '</section>';
      h += '<section><h2>Critérios e pesos</h2><table><tr><th>Critério</th><th>Peso</th><th>Sentido</th><th>Limite</th></tr>' + r.criterios.map((c, j) => '<tr><td>' + esc(c.nome) + '</td><td>' + pct1(r.pesos[j]) + '</td><td>' + (c.sentido === 'min' ? 'menor é melhor' : 'maior é melhor') + '</td><td>' + esc(c.limite || '–') + '</td></tr>').join('') + '</table>' + (r.porPessoa.length === 1 && d.modoPesos === 'pares' ? '<p>Razão de consistência (AHP): ' + r.cr.toFixed(3) + '.</p>' : '') + '</section>';
      h += '<section><h2>Notas informadas</h2><table><tr><th>Opção</th>' + r.criterios.map(c => '<th>' + esc(c.nome) + '</th>').join('') + '</tr>' + r.opcoes.map(o => '<tr><td>' + esc(o.nome) + '</td>' + r.criterios.map(c => { const x = M.celula((d.notas[o.id] || {})[c.id]) || {}; return '<td>' + (d.faixas && x.min !== x.max ? x.min + ' / <b>' + x.prov + '</b> / ' + x.max : x.prov) + '</td>'; }).join('') + '</tr>').join('') + '</table></section>';
      h += '<section><h2>Sensibilidade</h2><ul>' + r.viradas.map(v => '<li>' + esc(r.nomes.c[v.c]) + ' (' + pct(v.peso) + '): ' + (v.baixo || v.cima ? [v.baixo && 'abaixo de ' + pct(v.baixo.peso) + ' vence ' + esc(r.vivas[v.baixo.vence].nome), v.cima && 'acima de ' + pct(v.cima.peso) + ' vence ' + esc(r.vivas[v.cima.vence].nome)].filter(Boolean).join('; ') : 'não troca o vencedor') + '</li>').join('') + '</ul></section>';
      if (r.voi.length) h += '<section><h2>O que descobrir antes</h2><ol>' + r.voi.slice(0, 5).map(v => '<li>' + esc(r.nomes.o[v.o]) + ' em "' + esc(r.nomes.c[v.c]) + '"' + (v.vira !== null ? ' (pode trocar a sugestão)' : '') + '</li>').join('') + '</ol></section>';
      h += '<section><h2>Observações</h2><ul>' + r.regras.map(x => '<li><b>' + esc(x.titulo) + ':</b> ' + esc(x.texto) + '</li>').join('') + '</ul></section>';
    }
  } else if (d.tipo === 'cenarios') {
    const r = M.analisarCenarios(d);
    if (r.ok) h += '<section><h2>Resultado</h2><table><tr><th>Alternativa</th><th>Média</th><th>Chance de perda</th><th>Pior 5%</th><th>Melhor 5%</th></tr>' + r.porAlt.filter(x => !x.vazio).map(x => '<tr><td>' + esc(nomeOp(d, x.id)) + '</td><td>' + fmtUn(x.ev, d.unidade) + '</td><td>' + pct(x.pPerda) + '</td><td>' + fmtUn(x.p5, d.unidade) + '</td><td>' + fmtUn(x.p95, d.unidade) + '</td></tr>').join('') + '</table><p>Melhor equilíbrio: <b>' + esc(nomeOp(d, r.equilibrada)) + '</b>. Maior média: ' + esc(nomeOp(d, r.melhorMedia)) + '. Mais segura: ' + esc(nomeOp(d, r.maisSegura)) + '.</p></section>';
  } else if (d.tipo === 'tempo') {
    const r = M.analisarTempo(d);
    if (r.ok) h += '<section><h2>Resultado</h2><p>Esperar ' + r.meses + ' meses sai melhor em ' + pct(r.pValeEsperar) + ' dos cenários. Ganho médio de esperar: ' + fmtUn(r.ev, d.unidade) + ' (pior 5%: ' + fmtUn(r.p5, d.unidade) + '; melhor 5%: ' + fmtUn(r.p95, d.unidade) + ').</p></section>';
  } else {
    const b = M.bayes(d.prior, d.evidencias.filter(e => M.num(e.seH) != null && M.num(e.seNaoH) != null));
    h += '<section><h2>Hipótese</h2><p>' + esc(d.hipotese) + '</p><p>Crença inicial: ' + pct(b.passos[0].p) + '. Crença final: <b>' + pct(b.final) + '</b>.</p><ol>' + b.passos.slice(1).map(p => '<li>' + esc(p.nome) + ': ' + pct(p.p) + '</li>').join('') + '</ol></section>';
  }
  if (d.diario) h += '<section><h2>Registro no diário</h2><p>Decidido em ' + dataBR(d.diario.em) + ': <b>' + esc(d.diario.escolhaNome) + '</b>.' + (d.diario.motivo ? ' Motivo: ' + esc(d.diario.motivo) : '') + '</p></section>';
  $('#relatorio').innerHTML = h;
  setTimeout(() => window.print(), 60);
}

/* ========================================================================
   EVENTOS
   ======================================================================== */
document.addEventListener('input', e => {
  const el = e.target;
  if (el.id === 'fBusca') { ui.filtro = el.value; const l = $('#listaDec'); clearTimeout(el.t); el.t = setTimeout(() => { const pos = el.selectionStart; render(); const n = $('#fBusca'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }, 200); return; }
  const k = el.dataset && el.dataset.k; if (!k || !ui.id) return;
  const d = achar(ui.id); if (!d) return;
  let v = el.value;
  if (el.type === 'range') v = Number(v) * (el.dataset.inv ? -1 : 1);
  if (el.dataset.bool) v = v === '1';
  definir(d, k, v);
  d.atualizada = new Date().toISOString(); salvar();
  if (k === 'titulo') $('#titulo').textContent = tituloDe(d);
  if (el.classList.contains('erro') && String(el.value).trim()) el.classList.remove('erro');
  if (el.type === 'range' && el.dataset.inv) {
    const par = el.closest('.par'), [a, b] = $$('.a,.b', par).map(x => x.textContent), vv = -Number(el.value);
    $('.leg', par).innerHTML = legendaPar(vv, a, b); $('.a', par).classList.toggle('forte', vv > 0); $('.b', par).classList.toggle('forte', vv < 0);
  }
  if (el.type === 'range' && k.includes('direto.')) { const s = el.parentElement.querySelector('[data-dv]'); if (s) s.textContent = el.value; }
  if (el.dataset.re) { render(); return; }
  clearTimeout(atualizarVivo.t); atualizarVivo.t = setTimeout(atualizarVivo, d.tipo === 'escolha' ? 0 : 280);
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.id === 'arqImport' && el.files[0]) { importar(el.files[0]); el.value = ''; return; }
  if (el.dataset && el.dataset.acao === 'grupo') { const d = achar(ui.id); d.grupo = el.checked; ui.part = 0; salvar(); render(); return; }
  if (el.dataset && el.dataset.acao === 'faixas') { const d = achar(ui.id); d.faixas = el.checked; salvar(); render(); return; }
  if (el.tagName === 'SELECT' && el.dataset.k && el.dataset.re) render();
});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-acao]'); if (!b || b.tagName === 'INPUT') return;
  const a = b.dataset.acao, d = ui.id ? achar(ui.id) : null;
  const re = () => { if (d) { d.atualizada = new Date().toISOString(); } salvar(); render(); };
  switch (a) {
    case 'tipo': location.hash = '#nova'; setTimeout(() => { const s = $('#sec-' + b.dataset.tipo); if (s) s.scrollIntoView({behavior: 'smooth', block: 'start'}); }, 60); break;
    case 'modelo': novaDecisao(b.dataset.tipo, b.dataset.mod); break;
    case 'tipoF': ui.tipoF = b.dataset.v; render(); break;
    case 'passo': { const p = Number(b.dataset.p); if (p > passoAtual(d)) { for (let k = passoAtual(d); k < p; k++) { const m = validarPasso(d, k); if (m) { toast(m); ui.passo[d.id] = k; irPasso(d, k); return; } } } irPasso(d, p); break; }
    case 'avancar': { const p = passoAtual(d), m = validarPasso(d, p); if (m) { toast(m); if (p === 3) marcarFaltando(d); return; } irPasso(d, p + 1); break; }
    case 'addOp': d.opcoes.push({id: uid(), nome: ''}); re(); setTimeout(() => { const ins = $$('.lin-op .in'); if (ins.length) ins[ins.length - 1].focus(); }, 20); break;
    case 'remOp': if (d.opcoes.length <= 2) { toast('Mantenha pelo menos 2 opções.'); return; } d.opcoes = d.opcoes.filter(o => o.id !== b.dataset.id); delete d.notas[b.dataset.id]; if (d.palpite === b.dataset.id) d.palpite = null; re(); break;
    case 'addCr': d.criterios.push({id: uid(), nome: '', sentido: 'max', escala: 'nota', unidade: '', curva: 'linear', limite: ''}); re(); setTimeout(() => { const ins = $$('.lin-cr > .in:first-child'); if (ins.length) ins[ins.length - 1].focus(); }, 20); break;
    case 'remCr': if (d.criterios.length <= 1) { toast('Mantenha pelo menos 1 critério.'); return; } { const id = b.dataset.id; d.criterios = d.criterios.filter(c => c.id !== id); const limpa = p => { Object.keys(p || {}).forEach(k => { if (k.split('|').includes(id)) delete p[k]; }); }; limpa(d.pares); delete d.direto[id]; (d.participantes || []).forEach(p => { limpa(p.pares); if (p.direto) delete p.direto[id]; }); } re(); break;
    case 'modoPeso': { const al = alvoPesos(d); al.modo = b.dataset.v; if (al.raiz) d.modoPesos = b.dataset.v; re(); break; }
    case 'part': ui.part = Number(b.dataset.k); render(); break;
    case 'addPart': janela('<h3>Adicionar pessoa</h3><div class="campo"><label for="pNome">Nome</label><input class="in" id="pNome" maxlength="30"></div><div class="acoes"><button class="bt" data-fechar>Cancelar</button><button class="bt bt-acc" id="pOk">Adicionar</button></div>', (j, fechar) => { const ok = () => { const n = $('#pNome', j).value.trim(); if (!n) return; d.participantes.push({id: uid(), nome: n, modo: 'pares', pares: {}, direto: {}}); ui.part = d.participantes.length - 1; fechar(); re(); }; $('#pOk', j).onclick = ok; $('#pNome', j).onkeydown = ev => { if (ev.key === 'Enter') ok(); }; }); break;
    case 'remPart': d.participantes.splice(ui.part, 1); ui.part = 0; re(); break;
    case 'palpite': d.palpite = b.dataset.id || null; re(); break;
    case 'irrev': d.irreversivel = b.dataset.v === '1'; re(); break;
    case 'resAba': ui.resAba = b.dataset.v; render(); break;
    case 'addAlt': d.alternativas.push({id: uid(), nome: '', cenarios: [{id: uid(), nome: 'Dá certo', prob: 50, min: '', prov: '', max: ''}, {id: uid(), nome: 'Dá errado', prob: 50, min: '', prov: '', max: ''}]}); re(); break;
    case 'remAlt': if (d.alternativas.length <= 1) { toast('Mantenha pelo menos 1 alternativa.'); return; } d.alternativas = d.alternativas.filter(x => x.id !== b.dataset.id); re(); break;
    case 'addCen': { const al = d.alternativas.find(x => x.id === b.dataset.a); al.cenarios.push({id: uid(), nome: '', prob: '', min: '', prov: '', max: ''}); re(); break; }
    case 'remCen': { const al = d.alternativas.find(x => x.id === b.dataset.a); if (al.cenarios.length <= 1) { toast('Mantenha pelo menos 1 cenário.'); return; } al.cenarios = al.cenarios.filter(c => c.id !== b.dataset.id); re(); break; }
    case 'addEv': d.evidencias.push({id: uid(), descricao: '', seH: '', seNaoH: '', observada: true}); re(); break;
    case 'remEv': d.evidencias = d.evidencias.filter(x => x.id !== b.dataset.id); if (!d.evidencias.length) d.evidencias.push({id: uid(), descricao: '', seH: '', seNaoH: '', observada: true}); re(); break;
    case 'registrar': registrar(d); break;
    case 'revisar': revisar(achar(b.dataset.id)); break;
    case 'relatorio': relatorio(d); break;
    case 'menuDec': janela('<h3>' + esc(tituloDe(d)) + '</h3><p style="margin:0 0 16px;color:var(--rot)">' + NOME_TIPO[d.tipo] + '</p><div class="pilha" style="gap:8px"><button class="bt" data-m="dup">' + ic('copiar') + 'Duplicar para testar outra versão</button><button class="bt" data-m="pdf">' + ic('pdf') + 'Relatório em PDF</button>' + (d.diario ? '<button class="bt" data-m="desreg">Tirar do diário</button>' : '') + '<button class="bt bt-perigo" data-m="del">' + ic('lixo') + 'Excluir decisão</button></div><div class="acoes"><button class="bt" data-fechar>Fechar</button></div>', (j, fechar) => {
      j.onclick = ev => { const m = ev.target.closest('[data-m]'); if (!m) return; fechar();
        if (m.dataset.m === 'dup') duplicar(d);
        if (m.dataset.m === 'pdf') relatorio(d);
        if (m.dataset.m === 'desreg') { delete d.diario; salvar(true); render(); }
        if (m.dataset.m === 'del') confirmar('Excluir decisão?', '"' + tituloDe(d) + '" será apagada deste aparelho.', 'Excluir', () => { dados.decisoes = dados.decisoes.filter(x => x.id !== d.id); salvar(true); location.hash = '#decisoes'; });
      }; }); break;
    case 'tema': definirTema(b.dataset.v); render(); break;
    case 'exportar': exportar(); break;
    case 'apagarTudo': confirmar('Apagar todas as decisões?', 'Isso remove ' + dados.decisoes.length + ' decisões e o diário deste aparelho. Exporte uma cópia antes se quiser guardar.', 'Apagar tudo', () => { dados = {versao: 1, decisoes: []}; salvar(true); cacheRes = {}; toast('Tudo apagado.'); render(); }); break;
    case 'sair': sair(); break;
  }
});
function irPasso(d, p) {
  ui.passo[d.id] = p;
  if (p === 5) { if (location.hash !== '#d/' + d.id + '/resultado') { location.hash = '#d/' + d.id + '/resultado'; return; } }
  else if (ui.sub === 'resultado') { ui.sub = ''; history.replaceState(null, '', '#d/' + d.id); }
  render();
  if (p === 2) vivoPesos(d);
  const at = $('.passos [aria-current=step]'); if (at) at.scrollIntoView({inline: 'center', block: 'nearest'});
}
function marcarFaltando(d) { const f = M.analisarEscolha(prepEscolha(d), {simulacoes: 10}).faltando || []; f.forEach(x => { const el = $('[data-cel="' + x.o + '|' + x.c + '"]'); if (el) el.classList.add('erro'); }); const p = f.length && $('[data-cel="' + f[0].o + '|' + f[0].c + '"]'); if (p) p.focus(); }
const renderOrig = render;
render = function () { renderOrig(); const d = ui.id && achar(ui.id); if (d && d.tipo === 'escolha' && passoAtual(d) === 2) vivoPesos(d); };

/* ---------- tema ---------- */
function definirTema(t) { try { localStorage.setItem('nowfind_decisor_tema', t); } catch (e) {} aplicarTema(); }
function aplicarTema() {
  let t = 'escuro'; try { t = localStorage.getItem('nowfind_decisor_tema') || 'escuro'; } catch (e) {}
  document.documentElement.dataset.tema = t === 'claro' ? 'claro' : 'escuro';
  const m = $('meta[name=theme-color]'); if (m) m.content = t === 'claro' ? '#F5F6F8' : '#090D16';
}
$('#temaRap').onclick = () => { definirTema(document.documentElement.dataset.tema === 'claro' ? 'escuro' : 'claro'); if (ui.aba === 'ajustes' || ui.aba === 'editor') render(); };

/* ========================================================================
   CONTA: só entrar (cadastro fechado no acesso antecipado)
   ======================================================================== */
const token = () => { try { return localStorage.getItem('nowfind_token'); } catch (e) { return null; } };
async function chamar(caminho, corpo) {
  const op = {headers: {'Authorization': 'Bearer ' + token()}};
  if (corpo !== undefined) { op.method = 'POST'; op.headers['Content-Type'] = 'application/json'; op.body = JSON.stringify(corpo); }
  const r = await fetch(URL_CONTA + caminho, op);
  if (r.status === 401) { sairLocal('Sua sessão expirou. Entre de novo.'); throw new Error('401'); }
  let j = {}; try { j = await r.json(); } catch (e) {}
  return {r, j};
}
function iniciarSessao(u) {
  usuario = u; document.documentElement.classList.remove('sem-sessao');
  $('#euNome').textContent = u.nome || u.email || 'Você'; $('#euAva').textContent = iniciais(u.nome || u.email);
  carregar(); cacheRes = {}; lerHash();
}
function sairLocal(msg) {
  salvar(true); usuario = null; dados = {versao: 1, decisoes: []}; cacheRes = {};
  try { localStorage.removeItem('nowfind_token'); localStorage.removeItem('nowfind_usuario'); } catch (e) {}
  document.documentElement.classList.add('sem-sessao'); $('#conteudo').innerHTML = '';
  if (msg) mostrarMsg(msg);
}
async function sair() { salvar(true); try { await chamar('/sair', {}); } catch (e) {} sairLocal(); location.href = '/'; }
function mostrarMsg(t, bom) { const m = $('#auMsg'); m.textContent = t || ''; m.hidden = !t; m.classList.toggle('bom', !!bom); }
function msgRed(t, bom) { const m = $('#auRedMsg'); m.textContent = t || ''; m.hidden = !t; m.classList.toggle('bom', !!bom); }
$('#auEsqueci').onclick = async () => {
  const email = $('#auEmail').value.trim().toLowerCase();
  if (!email) { mostrarMsg('Digite o seu e-mail no campo acima e toque de novo.'); $('#auEmail').focus(); return; }
  const b = $('#auEsqueci'); b.disabled = true;
  try { const r = await fetch(URL_CONTA + '/esqueci', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({email})}); let j = {}; try { j = await r.json(); } catch (x) {} mostrarMsg(j.mensagem || j.erro || 'Pedido enviado.', !!j.ok); }
  catch (x) { mostrarMsg('Sem conexão com o servidor. Tente de novo.'); } finally { b.disabled = false; }
};
let tokenRed = ''; try { tokenRed = new URLSearchParams(location.search).get('redefinir') || ''; } catch (e) {}
$('#formRed').onsubmit = async e => {
  e.preventDefault();
  const senha = $('#auNova').value, conf = $('#auNova2').value;
  if (senha.length < 8) return msgRed('A senha precisa ter pelo menos 8 caracteres.');
  if (senha !== conf) return msgRed('As senhas não conferem.');
  const b = $('#auRedBt'); b.disabled = true;
  try {
    const r = await fetch(URL_CONTA + '/redefinir', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({token: tokenRed, senha, confirmar: conf})});
    let j = {}; try { j = await r.json(); } catch (x) {}
    if (j.ok) { try { history.replaceState(null, '', location.pathname); } catch (x) {} tokenRed = ''; $('#formRed').hidden = true; $('#formAuth').hidden = false; $('#auTitulo').textContent = 'Entrar no Decisor'; mostrarMsg(j.mensagem || 'Senha alterada. Entre com a nova senha.', true); return; }
    msgRed(j.erro || 'Não foi possível alterar.');
  } catch (x) { msgRed('Sem conexão com o servidor. Tente de novo.'); } finally { b.disabled = false; }
};
$('#formAuth').onsubmit = async e => {
  e.preventDefault();
  const email = $('#auEmail').value.trim().toLowerCase(), senha = $('#auSenha').value;
  if (!email || !senha) return mostrarMsg('Preencha e-mail e senha.');
  const bt = $('#auBotao'); bt.disabled = true; bt.textContent = 'Aguarde…'; mostrarMsg('');
  try {
    const r = await fetch(URL_CONTA + '/login', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({email, senha})});
    let j = {}; try { j = await r.json(); } catch (x) {}
    if (!r.ok || !j.ok) { mostrarMsg(j.erro || 'Não foi possível entrar.'); return; }
    localStorage.setItem('nowfind_token', j.token); localStorage.setItem('nowfind_usuario', JSON.stringify(j.usuario));
    $('#auSenha').value = ''; iniciarSessao(j.usuario);
  } catch (x) { mostrarMsg('Sem conexão com o servidor. Tente de novo.'); }
  finally { bt.disabled = false; bt.textContent = 'Entrar'; }
};
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && usuario) salvar(true); });
window.addEventListener('pagehide', () => { if (usuario) salvar(true); });
window.addEventListener('storage', e => { if (e.key === 'nowfind_token' && !e.newValue && usuario) sairLocal('Você saiu da conta em outra aba.'); });

if ('serviceWorker' in navigator) window.addEventListener('load', () => { navigator.serviceWorker.register('/decisor/sw.js', {scope: '/decisor/'}).catch(() => {}); });
aplicarTema();
let salvoU = null; try { salvoU = JSON.parse(localStorage.getItem('nowfind_usuario') || 'null'); } catch (e) {}
if (token() && salvoU && salvoU.id) { iniciarSessao(salvoU); chamar('/eu').catch(() => {}); }
else document.documentElement.classList.add('sem-sessao');
if (!CADASTRO_ABERTO && location.hash === '#criar-conta') mostrarMsg('O cadastro do Decisor ainda não está aberto. Entre com a sua conta NowFind.');
if (/^[0-9a-f]{64}$/.test(tokenRed)) { if (usuario) sairLocal(); $('#formAuth').hidden = true; $('#formRed').hidden = false; $('#auTitulo').textContent = 'Criar nova senha'; $('#auDesc').textContent = 'Escolha uma senha com pelo menos 8 caracteres.'; }
})();
