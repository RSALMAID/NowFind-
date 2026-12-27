/* ===== AJUSTES 50 - DIAGNÓSTICO DE RISCOS E IMPACTOS (base do módulo) ===== */
(function () {
  if (!window.NFV || window.NFD || typeof URL_CONTA === 'undefined') return;
  var U = NFV.u, h = U.h, ICO = U.ICO;
  var URL_DIAG = URL_CONTA + '/diagnostico';
  var NFD = window.NFD = { ferramentas: {}, registrar: function (d) { NFD.ferramentas[d.id] = d; }, U: U };
  var CATS = [['estimativa', 'Estimativa'], ['escopo', 'Escopo'], ['dependencia', 'Dependência externa'], ['capacidade', 'Capacidade e alocação'], ['qualidade', 'Qualidade técnica e retrabalho'], ['processo', 'Processo e comunicação']];
  NFD.CATS = CATS;
  NFD.catNome = function (id) { for (var i = 0; i < CATS.length; i++) if (CATS[i][0] === id) return CATS[i][1]; return 'Processo e comunicação'; };
  NFD.normCat = function (c) { c = String(c || ''); if (c === 'comunicacao') return 'processo'; if (c === 'externo') return 'dependencia'; return CATS.some(function (x) { return x[0] === c; }) ? c : 'processo'; };
  NFD.SEV = [['baixa', 'Baixa'], ['media', 'Média'], ['alta', 'Alta'], ['critica', 'Crítica']];
  NFD.sevNome = function (id) { return (NFD.SEV.filter(function (x) { return x[0] === id; })[0] || ['', String(id || '')])[1].toLowerCase(); };
  var SEV_COR = { baixa: '#22B573', media: '#E0A800', alta: '#FF8A1F', critica: '#E5202E' };
  NFD.sevCor = function (s) { return SEV_COR[s] || SEV_COR.media; };

  var S = NFD.S = { espacos: [], espacoId: '', aba: 'painel', filtro: '', ctx: { membros: [], registros: [], tarefas: [], projetos: [], hist: [] }, editor: null, carregando: false, erroCarga: '' };
  var tela = null, corpo = null, selEsp = null;

  /* ---------- utilidades ---------- */
  function esc(t) { return String(t == null ? '' : t); }
  function semAcento(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function tokens(s) {
    var stop = { para: 1, como: 1, esta: 1, esse: 1, essa: 1, isso: 1, mais: 1, muito: 1, sobre: 1, entre: 1, quando: 1, porque: 1, deve: 1, foram: 1, havia: 1, pelo: 1, pela: 1, uma: 1, que: 1, com: 1 };
    var o = {};
    semAcento(s).split(/[^a-z0-9]+/).forEach(function (p) { if (p.length >= 4 && !stop[p]) o[p] = 1; });
    return o;
  }
  NFD.similar = function (a, b) {
    var ta = tokens(a), tb = tokens(b), inter = 0, na = 0, nb = 0, k;
    for (k in ta) { na++; if (tb[k]) inter++; }
    for (k in tb) nb++;
    var uniao = na + nb - inter;
    return uniao ? inter / uniao : 0;
  };
  function hoje() { return U.hoje(); }
  function fmtData(s) { var d = U.data(s); return d ? U.pad(d.getDate()) + '/' + U.pad(d.getMonth() + 1) : ''; }
  function feita(t) { return t.status === 'realizado' || t.status === 'validado'; }
  NFD.feita = feita;
  function msg(txt, erro) { if (typeof toast === 'function') toast(txt, !!erro); }
  function nomeMembro(id) { for (var i = 0; i < S.ctx.membros.length; i++) if (S.ctx.membros[i].id === id) return S.ctx.membros[i].nome; return ''; }
  NFD.nomeMembro = nomeMembro;
  /* ninguém é causa: aviso na hora de digitar, o servidor também confere */
  NFD.achaPessoa = function (texto) {
    var alvo = semAcento(texto);
    for (var i = 0; i < S.ctx.membros.length; i++) {
      var nome = semAcento(S.ctx.membros[i].nome).trim();
      if (!nome) continue;
      var p = nome.split(/\s+/).filter(function (x) { return x.length >= 3; })[0];
      if (alvo.indexOf(nome) >= 0) return String(S.ctx.membros[i].nome).split(/\s+/)[0];
      if (p && new RegExp('(^|[^a-z0-9])' + p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z0-9]|$)').test(alvo)) return String(S.ctx.membros[i].nome).split(/\s+/)[0];
    }
    return '';
  };
  async function apiDiag(caminho, metodo, corpoReq) {
    var r = await fetch(URL_DIAG + caminho, { method: metodo || 'GET', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tokenAtual() }, body: corpoReq ? JSON.stringify(corpoReq) : undefined });
    var j = {};
    try { j = await r.json(); } catch (e) {}
    return { status: r.status, j: j };
  }
  NFD.api = apiDiag;
  function dataMais(n) { var d = hoje(); d.setDate(d.getDate() + n); return U.ymd(d); }

  /* ---------- estilo ---------- */
  var estilo = document.createElement('style');
  estilo.id = 'nfEstiloDiag';
  estilo.textContent = [
    'body.nf-dg-aberto{overflow:hidden}',
    '.home-ambiente[hidden]{display:none!important}',
    '.home-ambientes.nf-com-diag{grid-template-columns:repeat(auto-fit,minmax(230px,1fr))}',
    '.home-ambiente.diagnostico .home-amb-icone{background:linear-gradient(135deg,#E5742F,#C2410C);color:#fff;display:grid;place-items:center}',
    '.home-ambiente.diagnostico .home-amb-icone svg{width:22px;height:22px;fill:none;stroke:#fff;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}',
    '.nf-dg,.nf-dg *{box-sizing:border-box}',
    '.nf-dg{position:fixed;inset:0;z-index:99980;display:none;flex-direction:column;background:var(--bg,#F5F6FB);color:var(--tx,#14172B);font-size:14px}',
    '.nf-dg.nf-aberto{display:flex}',
    '.nf-dg button,.nf-dg input,.nf-dg select,.nf-dg textarea{font:inherit;color:inherit}',
    '.nf-dg button{cursor:pointer}',
    '.nf-dg svg{width:18px;height:18px;display:block}',
    '.nf-dg-topo{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:calc(12px + env(safe-area-inset-top,0px)) 18px 10px;border-bottom:1px solid var(--borda,#E2E5F0);background:var(--card,#fff)}',
    '.nf-dg-voltar{display:inline-flex;align-items:center;gap:6px;padding:8px 14px 8px 8px;border-radius:12px;border:1px solid var(--borda,#E2E5F0);background:transparent;font-weight:700}',
    '.nf-dg-tit{flex:1;min-width:0}',
    '.nf-dg-tit h2{margin:0;font-size:19px;line-height:1.25}',
    '.nf-dg-sel{padding:9px 12px;border-radius:12px;border:1px solid var(--borda,#DDDDE8);background:var(--card,#fff);max-width:260px;font-weight:700}',
    '.nf-dg-abas{display:flex;gap:6px;padding:10px 18px 0;border-bottom:1px solid var(--borda,#E2E5F0);background:var(--card,#fff);overflow-x:auto}',
    '.nf-dg-abas button{padding:10px 16px;border:none;border-bottom:3px solid transparent;background:transparent;font-weight:700;opacity:.7;white-space:nowrap}',
    '.nf-dg-abas button.nf-sel{opacity:1;border-bottom-color:var(--azul,#2F5BFF)}',
    '.nf-dg-corpo{flex:1;min-height:0;overflow:auto;padding:18px}',
    '.nf-dg-grade{display:grid;gap:14px;grid-template-columns:repeat(auto-fill,minmax(250px,1fr))}',
    '.nf-dg-card{padding:16px;border:1px solid var(--borda,#E2E5F0);border-radius:18px;background:var(--card,#fff)}',
    '.nf-dg-card h3{margin:0 0 8px;font-size:15px}',
    '.nf-dg-card h4{margin:0 0 8px;font-size:11px;font-weight:800;letter-spacing:1px;text-transform:uppercase;opacity:.65}',
    '.nf-dg-num{font-size:30px;font-weight:800;line-height:1.1}',
    '.nf-dg-sub{font-size:12px;opacity:.7}',
    '.nf-dg-secao{margin:22px 0 10px;display:flex;align-items:center;gap:10px;flex-wrap:wrap}',
    '.nf-dg-secao h3{margin:0;font-size:16px;flex:1}',
    '.nf-dg-btn{display:inline-flex;align-items:center;gap:7px;padding:9px 15px;border-radius:12px;border:1px solid var(--borda,#DDDDE8);background:transparent;font-weight:700;font-size:13px}',
    '.nf-dg-btn.nf-prim{border:none;background:var(--grad-acento,var(--azul,#2F5BFF));color:var(--on-acento,#fff)}',
    '.nf-dg-btn.nf-perigo{color:#E5202E;border-color:rgba(229,32,46,.5)}',
    '.nf-dg-btn.nf-peq{padding:5px 10px;font-size:12px;border-radius:9px}',
    '.nf-dg-btn:disabled{opacity:.5;cursor:default}',
    '.nf-dg-chip{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;font-size:11.5px;font-weight:700;background:rgba(127,127,127,.16);white-space:nowrap}',
    '.nf-dg-chip i{width:8px;height:8px;border-radius:50%;background:var(--c,#999)}',
    '.nf-dg-vazio{padding:26px;text-align:center;border:1px dashed var(--borda,#DDD);border-radius:16px;opacity:.75}',
    '.nf-dg-lista{display:flex;flex-direction:column;gap:9px}',
    '.nf-dg-item{display:flex;align-items:center;gap:12px;padding:12px 14px;border:1px solid var(--borda,#E2E5F0);border-left:5px solid var(--c,#999);border-radius:14px;background:var(--card,#fff);text-align:left;width:100%}',
    '.nf-dg-item .nf-t{flex:1;min-width:0}',
    '.nf-dg-item>input[type=checkbox]{flex:none;width:20px;height:20px;margin:10px 0 0}',
    '.nf-dg-item .nf-t b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.nf-dg-item .nf-t small{display:block;opacity:.7;font-size:12px;margin-top:2px}',
    '.nf-dg-filtros{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px}',
    '.nf-dg-filtros button{padding:6px 12px;border-radius:999px;border:1px solid var(--borda,#DDDDE8);background:transparent;font-size:12.5px;font-weight:700}',
    '.nf-dg-filtros button.nf-sel{background:var(--azul,#2F5BFF);color:var(--on-acento,#fff);border-color:transparent}',
    /* campos */
    '.nf-dg-campo{display:block;margin:0 0 12px}',
    '.nf-dg-campo>span{display:block;margin:0 0 5px;font-size:12px;font-weight:800;opacity:.75}',
    '.nf-dg-campo input[type=text],.nf-dg-campo input[type=date],.nf-dg-campo input[type=number],.nf-dg-campo select,.nf-dg-campo textarea,.nf-dg-in{width:100%;padding:9px 12px;border-radius:11px;border:1px solid var(--borda,#DDDDE8);background:transparent;font-size:14px}',
    '.nf-dg-campo select option,.nf-dg-in option{color:#14172B;background:#fff}',
    '.nf-dg-campo textarea{min-height:80px;resize:vertical}',
    '.nf-dg-linha{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end}',
    '.nf-dg-linha>*{flex:1;min-width:140px}',
    '.nf-dg-aviso{margin:0 0 12px;padding:9px 12px;border-radius:12px;border-left:4px solid #FFB300;background:rgba(255,179,0,.14);font-size:13px;line-height:1.45}',
    '.nf-dg-erro{margin:0 0 12px;padding:9px 12px;border-radius:12px;border-left:4px solid #E5202E;background:rgba(229,32,46,.12);font-size:13px;line-height:1.45}',
    '.nf-dg-info{margin:0 0 12px;padding:9px 12px;border-radius:12px;border-left:4px solid var(--azul,#2F5BFF);background:rgba(47,91,255,.1);font-size:13px;line-height:1.45}',
    /* editor */
    '.nf-dg-ed{display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:16px;align-items:start}',
    '@media (max-width:1000px){.nf-dg-ed{grid-template-columns:minmax(0,1fr)}}',
    '.nf-dg-edtopo{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:0 0 14px}',
    '.nf-dg-edtopo input.nf-titulo{flex:1;min-width:220px;font-size:18px;font-weight:800;padding:8px 12px;border:1px solid transparent;border-radius:11px;background:transparent}',
    '.nf-dg-edtopo input.nf-titulo:hover,.nf-dg-edtopo input.nf-titulo:focus{border-color:var(--borda,#DDDDE8)}',
    '.nf-dg-ro .nf-dg-campo input,.nf-dg-ro .nf-dg-campo select,.nf-dg-ro .nf-dg-campo textarea{opacity:.85}',
    '.nf-dg-ia{position:sticky;top:0}',
    '.nf-dg-ia h3{display:flex;align-items:center;gap:8px}',
    '.nf-dg-ia-sec{margin:12px 0 0}',
    '.nf-dg-ia-sec h5{margin:0 0 5px;font-size:11px;font-weight:800;letter-spacing:.8px;text-transform:uppercase;opacity:.65}',
    '.nf-dg-ia-sec ul{margin:0;padding:0 0 0 18px;font-size:13px;line-height:1.5}',
    '.nf-dg-ia-sec li{margin:0 0 4px}',
    '.nf-dg-botoes{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}',
    '.nf-dg-chk{display:flex;align-items:center;gap:8px;font-size:12.5px;margin:6px 0;cursor:pointer;width:auto}',
    /* tarefas */
    '.nf-dg-kanban{display:grid;gap:14px;grid-template-columns:repeat(3,minmax(0,1fr));align-items:start}',
    '@media (max-width:860px){.nf-dg-kanban{grid-template-columns:minmax(0,1fr)}}',
    '.nf-dg-col{padding:12px;border-radius:16px;background:rgba(127,127,127,.09);min-height:120px}',
    '.nf-dg-col>h4{margin:0 0 10px;font-size:12px;font-weight:800;letter-spacing:.8px;text-transform:uppercase;display:flex;justify-content:space-between}',
    '.nf-dg-tarefa{padding:11px 12px;border-radius:13px;border:1px solid var(--borda,#E2E5F0);background:var(--card,#fff);margin:0 0 9px;border-left:4px solid var(--c,#8E96B5)}',
    '.nf-dg-tarefa b{display:block;font-size:13.5px;line-height:1.35}',
    '.nf-dg-tarefa small{display:block;opacity:.7;font-size:11.5px;margin-top:3px;line-height:1.4}',
    '.nf-dg-tarefa .nf-ac{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap}',
    '.nf-dg-tarefa.nf-atrasada{border-left-color:#E5202E}',
    /* janelas */
    '.nf-v-folha.nf-dg-larga{width:min(980px,96vw);max-width:96vw;max-height:92vh;overflow:auto}',
    '.nf-dg-ferrs{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(270px,1fr))}',
    '.nf-dg-ferr{padding:14px;border:2px solid var(--borda,#E2E5F0);border-radius:16px;background:var(--card,#fff);display:flex;flex-direction:column;gap:8px}',
    '.nf-dg-ferr.nf-rec{border-color:var(--azul,#2F5BFF);box-shadow:0 0 0 3px rgba(47,91,255,.18)}',
    '.nf-dg-ferr h4{margin:0;font-size:15px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
    '.nf-dg-ferr .nf-orig{font-size:11px;opacity:.65;font-weight:700}',
    '.nf-dg-ferr p{margin:0;font-size:12.5px;line-height:1.45}',
    '.nf-dg-ferr ul{margin:0;padding:0 0 0 17px;font-size:12px;line-height:1.45}',
    '.nf-dg-ferr .nf-rot{font-size:10.5px;font-weight:800;letter-spacing:.7px;text-transform:uppercase;opacity:.6;margin:4px 0 0}',
    '.nf-dg-sel-tipo{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(260px,1fr))}',
    '.nf-dg-sel-tipo button{padding:18px;border-radius:18px;border:2px solid var(--borda,#E2E5F0);background:var(--card,#fff);text-align:left}',
    '.nf-dg-sel-tipo button b{display:block;font-size:17px;margin:0 0 6px}',
    '.nf-dg-sel-tipo button span{font-size:13px;opacity:.8;line-height:1.45}',
    '.nf-dg-sel-tipo button:hover{border-color:var(--azul,#2F5BFF)}',
    /* evidências */
    '.nf-ev-chips{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}',
    '.nf-ev-chip{display:inline-flex;align-items:center;gap:6px;padding:4px 9px;border-radius:9px;border:1px solid var(--borda,#DDD);font-size:12px;background:rgba(47,91,255,.08);max-width:100%}',
    '.nf-ev-chip span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:340px}',
    '.nf-ev-chip button{border:none;background:transparent;padding:0 2px;font-size:14px;line-height:1;opacity:.7}',
    '.nf-ev-painel{margin:6px 0;padding:10px;border:1px solid var(--borda,#DDD);border-radius:12px;background:var(--card,#fff);max-height:260px;overflow:auto}',
    '.nf-ev-painel label{display:flex;gap:8px;align-items:flex-start;padding:5px 3px;font-size:12.5px;cursor:pointer;line-height:1.35;width:auto;margin:0}',
    '.nf-ev-painel input[type=checkbox]{margin-top:2px;flex:none}',
    '.nf-ev-painel .nf-tp{flex:none;font-size:10px;font-weight:800;text-transform:uppercase;opacity:.6;min-width:78px;padding-top:2px}',
    '.nf-dg-opiniao{border-left:4px dashed #FFB300}'
  ].join('\n');
  document.head.appendChild(estilo);

  /* ---------- carga dos dados do espaço ---------- */
  function resumirProjetos(lista) {
    var out = [];
    (lista || []).forEach(function (p) {
      var d = {};
      try { d = JSON.parse(p.conteudo); } catch (e) { return; }
      var ts = (Array.isArray(d.tarefas) ? d.tarefas : []).map(function (t) {
        return { id: t.id, texto: t.texto || '', status: t.status || 'afazer', prazo: /^\d{4}-\d{2}-\d{2}$/.test(t.prazo || '') ? t.prazo : '', inicio: /^\d{4}-\d{2}-\d{2}$/.test(t.inicio || '') ? t.inicio : '', deps: Array.isArray(t.deps) ? t.deps : [], responsaveis: Array.isArray(t.responsaveis) ? t.responsaveis : [], marco: !!t.marco, descricao: t.descricao || '', hist: Array.isArray(t.hist) ? t.hist : null, criadoEm: t.criadoEm || '', atualizadoEm: t.atualizadoEm || '', prazo0: t.prazo0 || '' };
      });
      out.push({ id: p.id, nome: d.nome || 'Projeto', tarefas: ts });
    });
    return out;
  }
  async function carregar() {
    var id = S.espacoId;
    if (!id) return;
    S.carregando = true;
    S.erroCarga = '';
    try {
      var r = await Promise.all([apiDiag('/lista?espaco=' + encodeURIComponent(id)), apiDiag('/tarefas?espaco=' + encodeURIComponent(id)), S.local ? { j: { ok: true, projetos: Object.keys(projEsp).filter(function (p) { return p !== 'avulsas'; }).map(function (p) { return { id: p, conteudo: JSON.stringify(projEsp[p].dados) }; }) } } : apiBruta('/projetos?id=' + encodeURIComponent(id), 'GET')]);
      if (id !== S.espacoId) return;
      if (!r[0].j.ok) throw new Error(r[0].j.erro || 'Não foi possível carregar o diagnóstico.');
      if (!r[1].j?.ok || !r[2].j?.ok) throw new Error('Não foi possível atualizar as tarefas e os projetos deste espaço.');
      S.ctx.registros = r[0].j.registros || [];
      S.ctx.membros = r[0].j.membros || [];
      S.ctx.tarefas = (r[1].j && r[1].j.tarefas) || [];
      S.ctx.projetos = resumirProjetos((r[2].j && r[2].j.projetos) || []);
      /* sozinha, a pessoa responde por tudo: não há "sem responsável" */
      if (S.local) S.ctx.projetos.forEach(function (p) { p.tarefas.forEach(function (t) { t.responsaveis = [meuId()]; }); });
      var itens = [];
      S.ctx.projetos.forEach(function (p) { p.tarefas.forEach(function (t) { itens.push({ projeto_id: p.id, tarefa_id: t.id, titulo: t.texto, prazo: t.prazo, status: t.status }); }); });
      try { var sn = await apiDiag('/snapshot', 'POST', { espaco_id: id, itens: itens }); S.ctx.hist = (sn.j && sn.j.historico) || []; } catch (e) { S.ctx.hist = []; }
    } catch (e) {
      S.erroCarga = e.message || 'Não foi possível carregar o diagnóstico.';
    } finally { S.carregando = false; }
  }
  NFD.carregar = carregar;

  /* ---------- regras: o que costuma furar, lido dos dados de hoje ---------- */
  NFD.PARAMS = { dias_bloqueio: 5, entrega_min: 70, janela_entrega: 14, adiamentos: 2, sobrecarga: 5 };
  NFD.REGRAS = { atrasada: 'Tarefa atrasada', adiada: 'Prazo adiado várias vezes', retrabalho: 'Retrabalho (voltou de feita)', bloqueio: 'Dependência bloqueada', sem_responsavel: 'Prazo próximo sem responsável', entrega: 'Entrega abaixo da meta', sobrecarga: 'Pessoa sobrecarregada na semana', sem_prazo: 'Muitas tarefas sem prazo' };
  // Percorre só dependências abertas do projeto. Convergências e ciclos contam uma vez.
  function impactoEmCadeia(id, sucessoras) {
    var visitadas = new Set([id]), fila = [id], nomes = [];
    for (var i = 0; i < fila.length; i++) {
      (sucessoras.get(fila[i]) || []).forEach(function(t){
        if (visitadas.has(t.id)) return;
        visitadas.add(t.id);
        fila.push(t.id);
        if (nomes.length < 3) nomes.push(t.texto);
      });
    }
    var total = fila.length - 1;
    if (!total) return '';
    return ' Pode afetar ' + total + (total === 1 ? ' etapa' : ' etapas') + ' (' + nomes.join(', ') + (total > 3 ? '…' : '') + ').';
  }

  NFD.regras = function (par) {
    par = Object.assign({}, NFD.PARAMS, par || {});
    var hj = hoje(), out = [], hm = {};
    S.ctx.hist.forEach(function (x) { hm[x.projeto_id + '|' + x.tarefa_id] = x; });
    function al(regra, sev, p, t, txt, dias) { return { id: regra + ':' + p.id + ':' + (t ? t.id : '-'), regra: regra, sev: sev, projeto_id: p.id, projeto_nome: p.nome, tarefa_id: t ? t.id : '', tarefa_titulo: t ? t.texto : '', texto: txt, dias: dias || 0 }; }
    S.ctx.projetos.forEach(function (p) {
      var mapa = Object.create(null), sucessoras = new Map();
      p.tarefas.forEach(function(t){
        mapa[t.id] = t;
        if (feita(t)) return;
        t.deps.forEach(function(id){
          if (!sucessoras.has(id)) sucessoras.set(id, []);
          sucessoras.get(id).push(t);
        });
      });
      var cargas = {};
      p.tarefas.forEach(function (t) {
        var hi = hm[p.id + '|' + t.id] || {};
        var ativa = !feita(t);
        if (ativa && t.prazo && U.data(t.prazo) < hj) { var d = U.dif(U.data(t.prazo), hj); out.push(al('atrasada', d >= 7 ? 'alta' : 'media', p, t, '"' + t.texto + '" está atrasada há ' + d + (d === 1 ? ' dia' : ' dias') + ' (prazo ' + fmtData(t.prazo) + ').' + impactoEmCadeia(t.id, sucessoras), d)); }
        if ((hi.mudancas_prazo || 0) >= par.adiamentos) out.push(al('adiada', hi.mudancas_prazo >= 3 ? 'alta' : 'media', p, t, 'O prazo de "' + t.texto + '" foi alterado ' + hi.mudancas_prazo + ' vezes desde que o diagnóstico passou a acompanhar.', hi.mudancas_prazo));
        if ((hi.reaberturas || 0) >= 1) out.push(al('retrabalho', 'media', p, t, '"' + t.texto + '" voltou de feita para aberta ' + hi.reaberturas + (hi.reaberturas === 1 ? ' vez.' : ' vezes.'), hi.reaberturas));
        if (ativa) (t.deps || []).forEach(function (did) {
          var pr = mapa[did];
          if (pr && !feita(pr) && pr.prazo && U.data(pr.prazo) < hj) { var dd = U.dif(U.data(pr.prazo), hj); if (dd > par.dias_bloqueio) out.push(al('bloqueio', 'alta', p, t, 'A predecessora "' + pr.texto + '" está atrasada há ' + dd + ' dias e bloqueia "' + t.texto + '".', dd)); }
        });
        if (ativa && !(t.responsaveis || []).length && t.prazo && U.data(t.prazo) >= hj && U.dif(hj, U.data(t.prazo)) <= 7) out.push(al('sem_responsavel', 'media', p, t, '"' + t.texto + '" vence em até 7 dias e não tem responsável.', 0));
        if (ativa && t.prazo && U.dif(hj, U.data(t.prazo)) >= 0 && U.dif(hj, U.data(t.prazo)) <= 6) (t.responsaveis || []).forEach(function (r) { cargas[r] = (cargas[r] || 0) + 1; });
      });
      var jan = p.tarefas.filter(function (t) { var d = U.data(t.prazo); return d && d <= hj && U.dif(d, hj) <= par.janela_entrega; });
      if (jan.length >= 3) {
        var ok = jan.filter(feita).length, pct = Math.round(ok / jan.length * 100);
        if (pct < par.entrega_min) out.push(al('entrega', pct < 40 ? 'alta' : 'media', p, null, 'Nos últimos ' + par.janela_entrega + ' dias, só ' + pct + '% das tarefas com prazo foram concluídas (' + ok + ' de ' + jan.length + ').', 100 - pct));
      }
      Object.keys(cargas).forEach(function (r) { if (cargas[r] >= par.sobrecarga) out.push(al('sobrecarga', 'media', p, null, cargas[r] + ' tarefas vencem nesta semana para a mesma pessoa. Verifique a capacidade antes que algo escorregue.', cargas[r])); });
      var ativas = p.tarefas.filter(function (t) { return !feita(t); });
      if (ativas.length >= 5) { var sp = ativas.filter(function (t) { return !t.prazo; }).length; if (sp / ativas.length > 0.3) out.push(al('sem_prazo', 'baixa', p, null, sp + ' de ' + ativas.length + ' tarefas abertas estão sem prazo: não dá para prever o que vai furar.', sp)); }
    });
    var peso = { critica: 0, alta: 1, media: 2, baixa: 3 };
    return out.sort(function (a, b) { return (peso[a.sev] - peso[b.sev]) || (b.dias - a.dias); });
  };

  /* ---------- evidências reais: o que o sistema já sabe ---------- */
  NFD.banco = function (projetoId, externas) {
    var hj = hoje(), out = [], hm = {};
    S.ctx.hist.forEach(function (x) { hm[x.projeto_id + '|' + x.tarefa_id] = x; });
    S.ctx.projetos.forEach(function (p) {
      if (projetoId && p.id !== projetoId) return;
      var mapa = {};
      p.tarefas.forEach(function (t) { mapa[t.id] = t; });
      p.tarefas.forEach(function (t) {
        var hi = hm[p.id + '|' + t.id] || {}, ref = p.id + ':' + t.id, ativa = !feita(t);
        function ev(tipo, resumo, extra) { out.push(Object.assign({ id: tipo + ':' + ref, tipo: tipo, resumo: resumo, ref: ref, projeto_id: p.id, tarefa_id: t.id }, extra || {})); }
        if (ativa && t.prazo && U.data(t.prazo) < hj) { var d = U.dif(U.data(t.prazo), hj); ev('atraso', '"' + t.texto + '" atrasada há ' + d + ' dias (prazo ' + fmtData(t.prazo) + ').', { dias: d }); if (!(hi.mudancas_prazo || hi.reaberturas)) ev('lacuna', 'Lacuna: "' + t.texto + '" está atrasada e não há registro de ajuste de prazo ou de alerta.', { dias: d }); }
        if ((hi.mudancas_prazo || 0) > 0) ev('mudanca_data', 'O prazo de "' + t.texto + '" foi alterado ' + hi.mudancas_prazo + (hi.mudancas_prazo === 1 ? ' vez' : ' vezes') + (hi.ultima_mudanca_em ? ' (última em ' + fmtData(String(hi.ultima_mudanca_em).slice(0, 10)) + ')' : '') + '.', { ocorrido_em: hi.ultima_mudanca_em || '', dias: hi.mudancas_prazo });
        if ((hi.reaberturas || 0) > 0) ev('reabertura', '"' + t.texto + '" voltou de feita para aberta ' + hi.reaberturas + (hi.reaberturas === 1 ? ' vez.' : ' vezes.'), { ocorrido_em: hi.ultima_mudanca_em || '' });
        if (ativa) (t.deps || []).forEach(function (did) { var pr = mapa[did]; if (pr && !feita(pr) && pr.prazo && U.data(pr.prazo) < hj) { var dd = U.dif(U.data(pr.prazo), hj); out.push({ id: 'bloqueio:' + ref + ':' + did, tipo: 'bloqueio', resumo: 'A predecessora "' + pr.texto + '" atrasada há ' + dd + ' dias bloqueia "' + t.texto + '".', ref: ref, projeto_id: p.id, tarefa_id: t.id, dias: dd }); } });
        if (ativa && !(t.responsaveis || []).length) ev('sem_responsavel', '"' + t.texto + '" está sem responsável.');
        if (ativa && !t.prazo) ev('sem_prazo', '"' + t.texto + '" está sem prazo.');
      });
    });
    (externas || []).forEach(function (x) { out.push({ id: x.id, tipo: 'externa', resumo: x.resumo, ref: '', externa: true }); });
    return out.slice(0, 300);
  };
  NFD.tipoEvNome = { atraso: 'Atraso', lacuna: 'Lacuna', mudanca_data: 'Mudança de data', reabertura: 'Retrabalho', bloqueio: 'Bloqueio', sem_responsavel: 'Sem responsável', sem_prazo: 'Sem prazo', externa: 'Externa', diagnostico: 'Diagnóstico', simulacao: 'Simulação', regra: 'Regra' };
  /* seletor de evidências: cada afirmação aponta para algo real */
  NFD.pickerEv = function (banco, sel, aoMudar, opcoes) {
    opcoes = opcoes || {};
    var raiz = h('div');
    var chips = h('div', 'nf-ev-chips');
    var painel = null;
    function ids() { return sel.map(function (x) { return x.id; }); }
    function desenharChips() {
      chips.textContent = '';
      sel.forEach(function (e, i) {
        var c = h('span', 'nf-ev-chip');
        c.appendChild(h('span', null, (NFD.tipoEvNome[e.tipo] || e.tipo) + ': ' + e.resumo));
        c.title = e.resumo;
        if (!opcoes.somenteLeitura) { var x = h('button', null, '×'); x.type = 'button'; x.setAttribute('aria-label', 'Remover evidência'); x.addEventListener('click', function () { sel.splice(i, 1); desenharChips(); aoMudar(); }); c.appendChild(x); }
        chips.appendChild(c);
      });
      if (!sel.length) chips.appendChild(h('span', 'nf-dg-sub', 'Nenhuma evidência ligada ainda.'));
    }
    var abrir = h('button', 'nf-dg-btn nf-peq', '+ Ligar evidência real');
    abrir.type = 'button';
    abrir.setAttribute('data-acao', 'ligar-evidencia');
    abrir.addEventListener('click', function () {
      if (painel) { painel.remove(); painel = null; return; }
      painel = h('div', 'nf-ev-painel');
      var filtro = document.createElement('input');
      filtro.type = 'text'; filtro.placeholder = 'Filtrar evidências...'; filtro.className = 'nf-dg-in'; filtro.style.marginBottom = '6px';
      var lista = h('div');
      painel.appendChild(filtro); painel.appendChild(lista);
      function pintar() {
        lista.textContent = '';
        var f = semAcento(filtro.value);
        var itens = banco.filter(function (e) { return !f || semAcento(e.resumo).indexOf(f) >= 0 || semAcento(NFD.tipoEvNome[e.tipo] || '').indexOf(f) >= 0; });
        if (!itens.length) lista.appendChild(h('div', 'nf-dg-sub', banco.length ? 'Nada encontrado.' : 'Ainda não há evidências para este escopo. Adicione uma evidência externa.'));
        itens.slice(0, 80).forEach(function (e) {
          var l = h('label');
          var ck = document.createElement('input'); ck.type = 'checkbox'; ck.checked = ids().indexOf(e.id) >= 0; ck.setAttribute('data-ev', e.id);
          ck.addEventListener('change', function () {
            var i = ids().indexOf(e.id);
            if (ck.checked && i < 0) sel.push({ id: e.id, tipo: e.tipo, resumo: e.resumo, ref: e.ref || '' });
            if (!ck.checked && i >= 0) sel.splice(i, 1);
            desenharChips(); aoMudar();
          });
          l.appendChild(ck); l.appendChild(h('span', 'nf-tp', NFD.tipoEvNome[e.tipo] || e.tipo)); l.appendChild(h('span', null, e.resumo));
          lista.appendChild(l);
        });
      }
      filtro.addEventListener('input', pintar); pintar();
      if (opcoes.externas) {
        var ex = h('div', 'nf-dg-externa');
        var ie = NFD.inp('text', '', 'Evidência externa (ex.: e-mail do fornecedor de 03/11)', 240); ie.setAttribute('aria-label', 'Evidência externa');
        var be = NFD.btn('Adicionar', 'nf-peq', function () { var t = ie.value.trim(); if (!t) return; var e = { id: 'ex:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), resumo: t }; opcoes.externas.push(e); banco.push({ id: e.id, tipo: 'externa', resumo: t, ref: '', externa: true }); ie.value = ''; pintar(); });
        be.setAttribute('data-acao', 'add-externa'); ex.appendChild(ie); ex.appendChild(be); painel.appendChild(ex);
      }
      raiz.appendChild(painel);
    });
    if (!opcoes.somenteLeitura) raiz.appendChild(abrir);
    raiz.insertBefore(chips, raiz.firstChild);
    desenharChips();
    return raiz;
  };

  /* ---------- do passado para o futuro: o que já furou antes nesta equipe ---------- */
  NFD.passado = function (texto, categoria, ignorarId) {
    var ach = [];
    S.ctx.registros.forEach(function (r) {
      if (r.tipo !== 'evento' || r.estado !== 'concluido' || r.id === ignorarId) return;
      (r.dados && r.dados.causas || []).forEach(function (c) {
        if (!c || !(c.evidencias || []).length) return;
        var sim = NFD.similar(texto, c.texto), mesmaCat = categoria && NFD.normCat(c.categoria) === NFD.normCat(categoria);
        var nota = (mesmaCat ? 0.35 : 0) + sim * 0.65;
        if (nota >= 0.3) {
          var ts = S.ctx.tarefas.filter(function (t) { return t.diag_id === r.id; });
          ach.push({ nota: nota, diag: r.titulo, diag_id: r.id, causa: c.texto, categoria: c.categoria, tarefas: ts.length, feitas: ts.filter(function (t) { return t.status === 'feita'; }).length });
        }
      });
    });
    return ach.sort(function (a, b) { return b.nota - a.nota; }).slice(0, 3);
  };
  NFD.blocoPassado = function (texto, categoria, ignorarId) {
    var p = NFD.passado(texto, categoria, ignorarId);
    if (!p.length) return null;
    var b = h('div', 'nf-dg-info');
    b.setAttribute('data-passado', '1');
    b.appendChild(h('b', null, 'Já furou antes: '));
    p.forEach(function (x, i) {
      b.appendChild(document.createTextNode((i ? ' · ' : '') + '"' + x.causa + '" (' + x.diag + '; ' + (x.tarefas ? x.feitas + ' de ' + x.tarefas + ' tarefas de prevenção feitas' : 'sem tarefas de prevenção') + ')'));
    });
    return b;
  };

  /* ---------- elementos prontos ---------- */
  NFD.campo = function (rotulo, el) { var l = h('label', 'nf-dg-campo'); l.appendChild(h('span', null, rotulo)); l.appendChild(el); return l; };
  NFD.btn = function (txt, cls, fn) { var b = h('button', 'nf-dg-btn ' + (cls || ''), txt); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; };
  NFD.inp = function (tipo, valor, ph, max) { var i = document.createElement('input'); i.type = tipo || 'text'; i.value = valor == null ? '' : valor; if (ph) i.placeholder = ph; if (max) i.maxLength = max; i.className = 'nf-dg-in'; return i; };
  NFD.sel = function (opcoes, valor) { var s = document.createElement('select'); s.className = 'nf-dg-in'; opcoes.forEach(function (o) { var x = h('option', null, o[1]); x.value = o[0]; s.appendChild(x); }); s.value = valor; return s; };
  NFD.copiar = async function (txt) { try { await navigator.clipboard.writeText(txt); msg('Copiado.'); } catch (e) { msg('Não foi possível copiar.', true); } };
  NFD.projetoNome = function (id) { for (var i = 0; i < S.ctx.projetos.length; i++) if (S.ctx.projetos[i].id === id) return S.ctx.projetos[i].nome; return ''; };
  NFD.projeto = function (id) { for (var i = 0; i < S.ctx.projetos.length; i++) if (S.ctx.projetos[i].id === id) return S.ctx.projetos[i]; return null; };

  // O espaço selecionado na navegação é também o escopo deste diagnóstico.
  async function verificarAcesso() {
    var sessao = typeof tokenAtual === 'function' && tokenAtual();
    if (!sessao) return [];
    try {
      var r = await apiBruta('', 'GET');
      return tokenAtual() === sessao && r.j && r.j.ok && Array.isArray(r.j.espacos)
        ? r.j.espacos : [];
    } catch (e) { return []; }
  }

  /* ---------- ambiente (tela cheia) ---------- */
  function montarTela() {
    tela = h('div', 'nf-dg');
    tela.id = 'nfDiag';
    tela.setAttribute('role', 'dialog');
    tela.setAttribute('aria-label', 'Diagnóstico de riscos e impactos');
    var topo = h('div', 'nf-dg-topo');
    topo.setAttribute('role', 'banner'); /* não usar <header>: o app esconde os botões dele */
    var voltar = h('button', 'nf-dg-voltar');
    voltar.type = 'button';
    var seta = document.createElement('span'); seta.innerHTML = ICO.esq; voltar.appendChild(seta.firstChild);
    voltar.appendChild(h('span', null, 'Espaço'));
    voltar.addEventListener('click', fechar);
    var tit = h('div', 'nf-dg-tit');
    tit.appendChild(h('h2', null, 'Diagnóstico de riscos'));
    selEsp = h('span', 'dg-espaco');
    selEsp.id = 'nfDgEspaco';
    topo.appendChild(voltar); topo.appendChild(tit); topo.appendChild(selEsp);
    var abas = h('div', 'nf-dg-abas');
    abas.id = 'nfDgAbas';
    abas.setAttribute('role', 'tablist');
    [['painel', 'Painel'], ['preditivo', 'Antes do evento'], ['evento', 'Depois do evento'], ['tarefas', 'Tarefas']].forEach(function (a) {
      var b = h('button', null, a[1]); b.type = 'button'; b.setAttribute('data-aba', a[0]); b.setAttribute('role', 'tab');
      b.addEventListener('click', function () { if (!podeSair()) return; S.aba = a[0]; S.editor = null; desenhar(); });
      abas.appendChild(b);
    });
    corpo = h('div', 'nf-dg-corpo');
    corpo.id = 'nfDgCorpo';
    tela.appendChild(topo); tela.appendChild(abas); tela.appendChild(corpo);
    document.body.appendChild(tela);
  }
  function podeSair() {
    var E = S.editor;
    if (E && E.sujo && E.reg.estado !== 'concluido') { salvarRascunho(true); }
    return true;
  }
  /* no Pessoal e no Profissional o diagnóstico é só da pessoa (planos Time e Pro) */
  async function abrirLocal() {
    if (!modoLocal() || !tokenAtual()) return;
    S.local = true; mostrar({ id: 'pessoal:' + meuId() + ':' + ambiente, nome: ambiente === 'profissional' ? 'Profissional' : 'Pessoal' }); await recarregar();
  }
  NFD.abrirLocal = abrirLocal;
  async function abrir(id) {
    if (!id || ambiente !== 'compartilhado' || espacoAtual !== id || espNaHub) return;
    var sessao = tokenAtual();
    var autorizados = await verificarAcesso();
    if (!sessao || tokenAtual() !== sessao || espacoAtual !== id || espNaHub || ambiente !== 'compartilhado') return;
    var espaco = autorizados.find(function(e){ return e.id === id; });
    if (!espaco) { msg('Não foi possível confirmar seu acesso ao diagnóstico deste espaço.', true); return; }
    S.local = false; mostrar(espaco); await recarregar();
  }
  function mostrar(espaco) {
    if (!tela) montarTela();
    S.espacos = [espaco];
    S.espacoId = espaco.id;
    selEsp.textContent = espaco.nome;
    tela.querySelector('.nf-dg-voltar').lastChild.textContent = S.local ? 'Projetos' : 'Espaço';
    S.filtro = S.filtroResp = '';
    var sobre = document.documentElement.style.getPropertyValue('--on-acento');
    if (sobre) tela.style.setProperty('--on-acento', sobre.trim());
    S.aba = 'painel'; S.editor = null;
    tela.classList.add('nf-aberto');
    document.body.classList.add('nf-dg-aberto');
    document.addEventListener('keydown', aoTeclar);
  }
  function fechar() {
    if (S.editor) podeSair();
    if (!tela) return;
    tela.classList.remove('nf-aberto');
    document.body.classList.remove('nf-dg-aberto');
    document.removeEventListener('keydown', aoTeclar);
  }
  function aoTeclar(e) {
    if (e.key !== 'Escape' || !tela || !tela.classList.contains('nf-aberto')) return;
    if (document.querySelector('.nf-v-modal')) return;
    if (gaveta) { fecharGaveta(); return; }
    if (painelIA) { fecharIA(); return; }
    if (S.aba === 'editor') { podeSair(); S.aba = S.editor && S.editor.reg.tipo || 'painel'; S.editor = null; desenhar(); return; }
    fechar();
  }
  async function recarregar() {
    corpo.textContent = '';
    corpo.appendChild(h('div', 'nf-dg-vazio', 'Carregando o diagnóstico...'));
    await carregar();
    desenhar();
  }
  NFD.recarregar = recarregar;
  function desenhar() {
    if (!tela) return;
    var abaAtiva = S.aba === 'editor' && S.editor ? S.editor.reg.tipo : S.aba;
    tela.querySelectorAll('#nfDgAbas button').forEach(function (b) { var s = b.getAttribute('data-aba') === abaAtiva; b.classList.toggle('nf-sel', s); b.setAttribute('aria-selected', s ? 'true' : 'false'); });
    corpo.textContent = '';
    if (S.aba !== 'editor') { fecharGaveta(); fecharIA(); }
    if (S.erroCarga) { corpo.appendChild(h('div', 'nf-dg-erro', S.erroCarga)); var t = NFD.btn('Tentar de novo', 'nf-prim', recarregar); corpo.appendChild(t); return; }
    if (S.aba === 'editor' && S.editor) renderEditor();
    else if (S.aba === 'preditivo' || S.aba === 'evento') renderLista(S.aba);
    else if (S.aba === 'tarefas') renderTarefas();
    else renderPainel();
    corpo.scrollTop = 0;
  }

  /* ---------- identidade visual e componentes comuns ---------- */
  NFD.catCor = { estimativa: '#2F5BFF', escopo: '#9B5DE5', dependencia: '#E5742F', capacidade: '#1FA97A', qualidade: '#D6336C', processo: '#0E9AA7' };
  var COR_FERR = { riscos_ia: '#D6336C', montecarlo: '#0E9AA7', porques: '#E5202E', ishikawa: '#1FA97A', arvore: '#7C4DFF' };
  NFD.ferrCor = function (id) { return COR_FERR[id] || '#2F5BFF'; };
  var ICONES = {
    montecarlo: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1"/><circle cx="15" cy="9" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="9" cy="15" r="1"/><circle cx="15" cy="15" r="1"/>',
    riscos_ia: '<path d="M12 3l1.8 4.6L18 9l-4.2 1.4L12 15l-1.8-4.6L6 9l4.2-1.4z"/><path d="M18 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
    porques: '<circle cx="6" cy="6" r="2.5"/><circle cx="12" cy="12" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8 7.5l2.5 3M14 13.5l2.5 3"/>',
    ishikawa: '<path d="M3 12h15"/><path d="M18 12l3-3v6z"/><path d="M7 12L5 6M12 12l-2-6M7 12l-2 6M12 12l-2 6"/>',
    arvore: '<rect x="9" y="3" width="6" height="4" rx="1"/><rect x="3" y="17" width="6" height="4" rx="1"/><rect x="15" y="17" width="6" height="4" rx="1"/><path d="M12 7v4M6 17v-3h12v3"/>',
    ia: '<path d="M12 3l1.8 4.6L18 9l-4.2 1.4L12 15l-1.8-4.6L6 9l4.2-1.4z"/>',
    ajuda: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 114 2c-.9.6-1.5 1-1.5 2.2M12 17v.2"/>',
    doc: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
    mais: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    foto: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M21 16l-5-5-8 8"/>',
    link: '<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>',
    antes: '<path d="M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6z"/><path d="M12 8v5M12 16.2v.3"/>',
    depois: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/>'
  };
  function ico(nome, tam) {
    var s = document.createElement('span'); s.className = 'nf-dg-ico';
    s.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ICONES[nome] || '') + '</svg>';
    if (tam) { s.firstChild.style.width = tam + 'px'; s.firstChild.style.height = tam + 'px'; }
    return s;
  }
  NFD.ico = ico;
  NFD.ex = function (t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  /* quebra de texto para dentro de caixas do desenho */
  NFD.quebra = function (texto, max, linhas) {
    var palavras = String(texto || '').replace(/\s+/g, ' ').trim().split(' '), out = [], atual = '';
    palavras.forEach(function (p) {
      while (p.length > max) { if (atual) { out.push(atual); atual = ''; } out.push(p.slice(0, max)); p = p.slice(max); }
      if ((atual + ' ' + p).trim().length > max) { out.push(atual); atual = p; } else atual = (atual + ' ' + p).trim();
    });
    if (atual) out.push(atual);
    if (out.length > linhas) { out = out.slice(0, linhas); out[linhas - 1] = out[linhas - 1].slice(0, Math.max(1, max - 1)) + '…'; }
    return out;
  };
  NFD.txt = function (x, y, linhas, at) {
    var a = Object.assign({ 'font-size': 12, fill: '#1B1F3A', 'text-anchor': 'middle' }, at || {}), ent = (at && at['line-height']) || 14;
    delete a['line-height'];
    var attrs = Object.keys(a).map(function (k) { return k + '="' + a[k] + '"'; }).join(' ');
    var y0 = y - ((linhas.length - 1) * ent) / 2;
    return '<text x="' + x + '" ' + attrs + '>' + linhas.map(function (l, i) { return '<tspan x="' + x + '" y="' + (y0 + i * ent + 4) + '">' + NFD.ex(l) + '</tspan>'; }).join('') + '</text>';
  };
  /* baixar o desenho como imagem */
  NFD.svgParaPng = function (svgTxt, largura, altura, escala) {
    return new Promise(function (ok, falha) {
      var img = new Image(), blob = new Blob([svgTxt], { type: 'image/svg+xml;charset=utf-8' }), url = URL.createObjectURL(blob);
      img.onload = function () { var c = document.createElement('canvas'); c.width = largura * (escala || 2); c.height = altura * (escala || 2); var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL('image/png')); };
      img.onerror = function () { URL.revokeObjectURL(url); falha(new Error('imagem')); };
      img.src = url;
    });
  };
  NFD.baixarImagem = async function (svgTxt, nome) {
    var m = /viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/.exec(svgTxt);
    if (!m) return;
    try { var url = await NFD.svgParaPng(svgTxt, Number(m[1]), Number(m[2]), 2); var a = document.createElement('a'); a.href = url; a.download = (nome || 'diagrama') + '.png'; a.click(); }
    catch (e) { var blob = new Blob([svgTxt], { type: 'image/svg+xml' }); var b = document.createElement('a'); b.href = URL.createObjectURL(blob); b.download = (nome || 'diagrama') + '.svg'; b.click(); }
  };

  /* gaveta lateral: edita um item sem poluir a tela */
  var gaveta = null;
  function fecharGaveta() { if (gaveta) { var g = gaveta; gaveta = null; if (g.aoFechar) g.aoFechar(); g.el.remove(); } }
  NFD.fecharGaveta = fecharGaveta;
  NFD.gaveta = function (titulo, conteudo, aoFechar) {
    fecharGaveta();
    var el = h('div', 'nf-dg-gaveta'); el.id = 'nfDgGaveta'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', titulo);
    var topo = h('div', 'nf-dg-gaveta-topo'); topo.appendChild(h('b', null, titulo));
    var x = h('button', 'nf-dg-icone'); x.type = 'button'; x.setAttribute('aria-label', 'Fechar'); x.setAttribute('data-acao', 'fechar-gaveta'); x.appendChild(ico('x')); x.addEventListener('click', fecharGaveta);
    topo.appendChild(x); el.appendChild(topo);
    var cp = h('div', 'nf-dg-gaveta-corpo'); cp.appendChild(conteudo); el.appendChild(cp);
    tela.appendChild(el); gaveta = { el: el, aoFechar: aoFechar };
    return el;
  };

  var estilo2 = document.createElement('style');
  estilo2.id = 'nfEstiloDiag2';
  estilo2.textContent = [
    '.nf-dg-ico{display:inline-grid;place-items:center;flex:none}',
    '.nf-dg-ico svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}',
    '.nf-dg-icone{width:34px;height:34px;display:grid;place-items:center;border-radius:11px;border:1px solid var(--borda,#E2E5F0);background:transparent;padding:0}',
    /* hero do painel */
    '.nf-dg-kpis{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin:0 0 6px}',
    '.nf-dg-kpi{padding:14px 16px;border-radius:16px;border:1px solid var(--borda,#E2E5F0);background:var(--card,#fff)}',
    '.nf-dg-kpi small{display:block;font-size:11px;font-weight:700;opacity:.65}',
    '.nf-dg-kpi b{font-size:26px;line-height:1.2}',
    /* cartões de diagnóstico */
    '.nf-dg-cards{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(270px,1fr))}',
    '.nf-dg-dcard{position:relative;text-align:left;padding:16px;border-radius:18px;border:1px solid var(--borda,#E2E5F0);background:var(--card,#fff);display:flex;flex-direction:column;gap:8px;min-height:120px}',
    '.nf-dg-dcard:hover{border-color:var(--c,#2F5BFF);box-shadow:0 8px 22px rgba(0,0,0,.14)}',
    '.nf-dg-dcard .nf-dc-ic{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;color:#fff;background:var(--c,#2F5BFF)}',
    '.nf-dg-dcard b{font-size:14.5px;line-height:1.3}',
    '.nf-dg-dcard small{opacity:.7;font-size:12px}',
    '.nf-dg-barra{height:6px;border-radius:4px;background:rgba(127,127,127,.2);overflow:hidden}',
    '.nf-dg-barra i{display:block;height:100%;background:#22B573}',
    /* escolha de ferramenta */
    '.nf-dg-larga :where(button:not(.nf-v-btn,.nf-prim)){color:inherit;font-family:inherit}',
    '.nf-dg-larga .nf-dg-btn.nf-prim,.nf-dg-larga .nf-dg-sits button.nf-sel{color:var(--on-acento,#fff)}',
    '.nf-dg-larga .nf-dg-btn{justify-content:center;min-height:42px;font-size:14px;font-weight:700}',
    '.nf-dg-sits{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px}',
    '.nf-dg-sits button{padding:9px 14px;border-radius:999px;border:1px solid var(--borda,#DDDDE8);background:transparent;font-size:14px;font-weight:600;text-align:left}',
    '.nf-dg-sits button.nf-sel{background:var(--azul,#2F5BFF);color:var(--on-acento,#fff);border-color:transparent}',
    '.nf-dg-ferrs{grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr))}',
    '.nf-dg-ferr{position:relative;border-radius:20px;padding:18px;border:2px solid var(--borda,#E2E5F0)}',
    '.nf-dg-ferr .nf-dc-ic{width:44px;height:44px;border-radius:14px;display:grid;place-items:center;color:#fff;background:var(--c,#2F5BFF)}',
    '.nf-dg-ferr.nf-rec{border-color:var(--c,#2F5BFF);box-shadow:0 0 0 4px color-mix(in srgb,var(--c,#2F5BFF) 18%,transparent)}',
    '.nf-dg-ferr.nf-sel{border-color:var(--c,#2F5BFF)}',
    '.nf-dg-ferr .nf-rib{position:absolute;right:14px;top:14px;font-size:11px;font-weight:800;padding:3px 10px;border-radius:999px;background:var(--c,#2F5BFF);color:#fff}',
    '.nf-dg-ferr details{font-size:12.5px;line-height:1.5}',
    '.nf-dg-ferr summary{cursor:pointer;font-weight:700;opacity:.8}',
    /* editor */
    '.nf-dg-edbar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 12px;padding:10px 12px;border-radius:18px;background:var(--card,#fff);border:1px solid var(--borda,#E2E5F0)}',
    '.nf-dg-edbar .nf-titulo{flex:1;min-width:200px;font-size:17px;font-weight:800;padding:7px 10px;border:1px solid transparent;border-radius:11px;background:transparent}',
    '.nf-dg-edbar .nf-titulo:hover,.nf-dg-edbar .nf-titulo:focus{border-color:var(--borda,#DDDDE8)}',
    '.nf-dg-edbar .nf-ferr-chip{display:inline-flex;align-items:center;gap:6px;padding:5px 11px 5px 7px;border-radius:999px;font-size:12px;font-weight:800;color:#fff;background:var(--c,#2F5BFF)}',
    '.nf-dg-edbar .nf-dg-ico svg{width:16px;height:16px}',
    '.nf-dg-pop{position:relative}',
    '.nf-dg-pop-t{position:absolute;right:0;top:42px;z-index:20;width:min(380px,86vw);padding:14px;border-radius:16px;border:1px solid var(--borda,#E2E5F0);background:var(--card,#fff);box-shadow:0 18px 40px rgba(0,0,0,.3);font-size:13px;line-height:1.55}',
    '.nf-dg-badge{position:absolute;right:-4px;top:-4px;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:#E5202E;color:#fff;font-size:11px;font-weight:800;display:grid;place-items:center}',
    '.nf-dg-tela-canvas{padding:0}',
    '.nf-dg-canvas{border-radius:22px;border:1px solid var(--borda,#E2E5F0);background:var(--card,#fff);padding:14px}',
    '.nf-dg-papel{border-radius:18px;background:#F7F8FC;border:1px solid #E2E5F0;overflow:auto;color:#1B1F3A}',
    '.nf-dg-papel svg{display:block;margin:0 auto}',
    '.nf-dg-papel [data-click]{cursor:pointer}',
    '.nf-dg-papel [data-click]:hover{filter:brightness(.97)}',
    '.nf-dg-tools{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 10px}',
    '.nf-dg-tools .nf-fim{margin-left:auto;display:flex;gap:8px;flex-wrap:wrap}',
    '.nf-dg-seg{display:inline-flex;padding:3px;gap:2px;border-radius:12px;background:rgba(127,127,127,.14)}',
    '.nf-dg-seg button{padding:6px 12px;border:none;border-radius:9px;background:transparent;font-weight:700;font-size:12.5px;opacity:.75}',
    '.nf-dg-seg button.nf-sel{background:var(--card,#fff);opacity:1;box-shadow:0 1px 4px rgba(0,0,0,.18)}',
    '.nf-dg-acoes{position:sticky;bottom:0;z-index:5;display:flex;gap:10px;flex-wrap:wrap;align-items:center;padding:12px 4px 4px;margin-top:14px;background:linear-gradient(to top,var(--bg,#F5F6FB) 70%,transparent)}',
    '.nf-dg-acoes .nf-fim{margin-left:auto}',
    /* gaveta e copiloto */
    '.nf-dg-gaveta,.nf-dg-ia-painel{position:fixed;top:0;right:0;bottom:0;width:min(400px,100vw);z-index:99986;background:var(--card,#fff);border-left:1px solid var(--borda,#E2E5F0);box-shadow:-18px 0 44px rgba(0,0,0,.28);display:flex;flex-direction:column;animation:nfDgEntra .18s ease-out}',
    '.nf-dg-ia-painel{z-index:99984;width:min(380px,100vw)}',
    '@keyframes nfDgEntra{from{transform:translateX(30px);opacity:0}to{transform:none;opacity:1}}',
    '.nf-dg-gaveta-topo{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:calc(14px + env(safe-area-inset-top,0px)) 16px 12px;border-bottom:1px solid var(--borda,#E2E5F0)}',
    '.nf-dg-gaveta-corpo{flex:1;overflow:auto;padding:16px}',
    '.nf-dg-ia-painel .nf-dg-gaveta-corpo{padding:14px}',
    '.nf-ev-chips{margin:6px 0}',
    '.nf-dg-externa{display:flex;gap:6px;margin-top:8px}',
    '.nf-dg-externa input{flex:1}',
    '@media print{.nf-dg-gaveta,.nf-dg-ia-painel{display:none}}'
  ].join('\n');
  document.head.appendChild(estilo2);

  /* ---------- painel ---------- */
  function opcaoDiagnostico(tipo, icone, nome, detalhe, escolher) {
    var b = h('button');
    b.type = 'button';
    b.dataset.tipo = tipo;
    b.append(ico(icone), h('b', null, nome), h('span', null, detalhe));
    b.onclick = escolher;
    return b;
  }

  function resumoRiscos(alertas, abertas, atrasadas, rascunhos) {
    var inicio = dataMais(-6), fim = dataMais(0);
    var recentes = S.ctx.registros.filter(function(r){
      var valor = r.concluido_em;
      if (!valor) return false;
      var data = /^\d{4}-\d{2}-\d{2}$/.test(valor) ? valor : U.ymd(new Date(valor));
      return r.estado === 'concluido' && data >= inicio && data <= fim;
    });
    var linhas = [selEsp.textContent + ' · Riscos em ' + fmtData(fim),
      'Diagnósticos concluídos nos últimos 7 dias: ' + recentes.length,
      'Em rascunho: ' + rascunhos,
      'Ações abertas: ' + abertas.length + ' · Atrasadas: ' + atrasadas.length,
      'Alertas de projeto: ' + alertas.length];
    function listar(titulo, itens) {
      if (!itens.length) return;
      linhas.push('', titulo);
      itens.slice(0,5).forEach(x => linhas.push('• ' + x));
      if (itens.length > 5) linhas.push('Mais ' + (itens.length - 5) + ' no painel.');
    }
    listar('Concluídos', recentes.map(r => r.titulo));
    listar('Pontos de atenção', alertas.map(a => a.projeto_nome + ' — ' + a.texto));
    listar('Próximas ações', abertas.map(t => t.titulo + (S.local ? '' : ' · ' + (nomeMembro(t.responsavel_id) || 'Sem responsável')) + ' · ' + (t.prazo ? fmtData(t.prazo) : 'Sem prazo')));
    return linhas.join('\n');
  }

  function renderPainel() {
    var rs = S.ctx.registros, ts = S.ctx.tarefas;
    var rasc = rs.filter(r => r.estado !== 'concluido').sort((a,b) => String(b.atualizado_em || '').localeCompare(String(a.atualizado_em || '')));
    var abertas = ts.filter(t => t.status !== 'feita').sort((a,b) => (a.prazo || '9999').localeCompare(b.prazo || '9999'));
    var atrasadas = abertas.filter(t => t.prazo && U.data(t.prazo) < hoje());
    var alertas = NFD.regras();
    var painel = h('div', 'dg-painel');
    corpo.appendChild(painel);
    var barra = h('div','dg-barra');
    barra.append(h('h3',null,'Visão geral'), NFD.btn('Novo diagnóstico','nf-prim',() => abrirNovo()));
    var indicadores = h('div','dg-indicadores');
    [['Alertas',alertas.length],['Rascunhos',rasc.length],['Ações abertas',abertas.length],['Atrasadas',atrasadas.length],['Concluídos',rs.length-rasc.length]].forEach(function(par){
      var item = h('div');
      item.append(h('span',null,par[0]),h('strong',null,String(par[1])));
      if (par[0] === 'Atrasadas' && par[1]) item.className = 'dg-urgente';
      indicadores.appendChild(item);
    });
    var grade = h('div','dg-grade'), esq = h('div','dg-pilha'), dir = h('div','dg-pilha');
    grade.append(esq,dir);
    painel.append(barra,indicadores,grade);
    function secao(pai,titulo) {
      var bloco = h('section','dg-grupo');
      bloco.appendChild(h('h3',null,titulo));
      pai.appendChild(bloco);
      return bloco;
    }
    function linha(pai,titulo,detalhe,acao) {
      var b = h('button','dg-linha');
      b.type = 'button';
      b.append(h('b',null,titulo),h('small',null,detalhe));
      b.onclick = acao;
      pai.appendChild(b);
    }
    if (abertas.length) {
      var tarefas = secao(esq, 'Ações por prazo');
      abertas.slice(0,4).forEach(function(t){
        var prazo = t.prazo ? (atrasadas.includes(t) ? 'Em atraso · ' : 'Prazo · ') + fmtData(t.prazo) : 'Sem prazo';
        linha(tarefas,t.titulo,prazo + (S.local ? '' : ' · ' + (nomeMembro(t.responsavel_id) || 'Sem responsável')),() => editarTarefa(t));
      });
      tarefas.appendChild(NFD.btn('Ver todas as tarefas','nf-peq',function(){S.aba='tarefas';S.filtroResp='';desenhar();}));
    }
    if (rasc.length) {
      var fila = secao(dir,'Continuar diagnóstico');
      rasc.forEach(function(r){
        var def = NFD.ferramentas[r.ferramenta];
        linha(fila,r.titulo || 'Sem título', [NFD.projetoNome(r.projeto_id),def && def.nome || (r.tipo === 'evento' ? 'Investigação' : 'Prevenção')].filter(Boolean).join(' · '), () => abrirRegistro(r));
      });
    }
    var radar = secao(esq,'Alertas dos projetos');
    if (!alertas.length) radar.appendChild(h('p',null,S.ctx.projetos.length ? 'Nenhum alerta identificado hoje.' : 'Nenhum projeto disponível para análise.'));
    var ul = h('div', 'nf-dg-lista');
    var mais = h('details','dg-mais');
    mais.appendChild(h('summary',null,'Ver mais alertas (' + (alertas.length - 5) + ')'));
    alertas.forEach(function (a, indice) {
      var it = h('div', 'nf-dg-item'); it.style.setProperty('--c', NFD.sevCor(a.sev)); it.setAttribute('data-alerta', a.id);
      var t = h('div', 'nf-t'); t.appendChild(h('b', null, NFD.REGRAS[a.regra])); var sm = h('small', null, a.projeto_nome + ' · ' + a.texto); sm.style.whiteSpace = 'normal'; t.appendChild(sm);
      var pas = NFD.blocoPassado(a.texto, a.regra === 'sobrecarga' || a.regra === 'sem_responsavel' ? 'capacidade' : (a.regra === 'bloqueio' ? 'dependencia' : (a.regra === 'retrabalho' ? 'qualidade' : 'estimativa')));
      if (pas) { pas.style.margin = '6px 0 0'; t.appendChild(pas); }
      it.appendChild(t);
      var bt = h('div','dg-alerta-acoes');
      bt.appendChild(NFD.btn('Registrar risco', 'nf-peq', function () { abrirNovo({ tipo: 'preditivo', ferramenta: 'riscos_ia', titulo: NFD.REGRAS[a.regra] + ': ' + (a.tarefa_titulo || a.projeto_nome), projeto_id: a.projeto_id, opts: { risco: { titulo: a.texto, categoria: a.regra === 'sobrecarga' || a.regra === 'sem_responsavel' ? 'capacidade' : (a.regra === 'bloqueio' ? 'dependencia' : (a.regra === 'retrabalho' ? 'qualidade' : 'estimativa')) } } }); }));
      bt.appendChild(NFD.btn('Investigar causas', 'nf-peq', function () { abrirNovo({ tipo: 'evento', ferramenta: 'porques', titulo: NFD.REGRAS[a.regra] + ': ' + (a.tarefa_titulo || a.projeto_nome), projeto_id: a.projeto_id, opts: { gatilho: { texto: a.texto, ref: a.projeto_id + ':' + a.tarefa_id } } }); }));
      it.appendChild(bt); (indice < 5 ? ul : mais).appendChild(it);
    });
    radar.appendChild(ul);
    if (alertas.length > 5) radar.appendChild(mais);


    var cont = {};
    rs.forEach(function (r) { if (r.tipo !== 'evento' || r.estado !== 'concluido') return; ((r.dados && r.dados.causas) || []).forEach(function (c) { if (!c || !(c.evidencias || []).length) return; var k2 = NFD.normCat(c.categoria); (cont[k2] = cont[k2] || { casos: {}, dias: 0, n: 0 }); cont[k2].n++; cont[k2].dias += Number(c.peso_dias) || 0; cont[k2].casos[r.id] = 1; }); });
    var pad = Object.keys(cont).filter(function (c) { return Object.keys(cont[c].casos).length >= 2; }).sort(function (a, b) { return cont[b].dias - cont[a].dias; });
    var padroes = secao(esq,'Causas recorrentes');
    if (!pad.length) padroes.appendChild(h('p',null,'Nenhuma causa com evidência em dois ou mais diagnósticos concluídos.'));
    pad.forEach(function (c) {
      var it = h('div', 'nf-dg-item'); it.style.setProperty('--c', NFD.catCor[c] || '#7C4DFF'); it.style.marginBottom = '8px';
      var t = h('div', 'nf-t'); t.appendChild(h('b', null, NFD.catNome(c))); t.appendChild(h('small', null, 'Em ' + Object.keys(cont[c].casos).length + ' diagnósticos · ' + cont[c].n + ' causas com evidência · ' + cont[c].dias + ' dias de atraso')); it.appendChild(t); padroes.appendChild(it);
    });
    var rel = secao(dir, S.local ? 'Resumo' : 'Resumo do espaço');
    rel.appendChild(h('p',null,'Conclusões dos últimos 7 dias, alertas atuais e próximas ações.'));
    var texto = h('textarea','dg-resumo');
    texto.readOnly = true;
    texto.hidden = true;
    texto.setAttribute('aria-label','Resumo para compartilhar');
    var mostrar = NFD.btn('Gerar resumo','nf-peq',function(){
      texto.value = resumoRiscos(alertas,abertas,atrasadas,rasc.length);
      texto.hidden = false;
      mostrar.replaceWith(copiar);
      texto.focus();
    });
    var copiar = NFD.btn('Copiar resumo','nf-peq',async function(){
      try {
        await navigator.clipboard.writeText(texto.value);
        copiar.textContent = 'Copiado';
      } catch(e) {
        texto.focus(); texto.select();
        copiar.textContent = 'Texto selecionado para copiar';
      }
    });
    var completo = NFD.btn('Relatório completo','nf-peq',() => NFD.relatorioEspaco());
    completo.dataset.acao = 'relatorio-espaco';
    var botoes = h('div','dg-botoes');
    botoes.append(mostrar,completo);
    rel.append(texto,botoes);
  }

  /* ---------- listas por tipo ---------- */
  function renderLista(tipo) {
    var sec = h('div', 'nf-dg-secao');
    sec.appendChild(h('h3', null, tipo === 'preditivo' ? 'Antes do evento' : 'Depois do evento'));
    sec.appendChild(NFD.btn('+ Novo diagnóstico', 'nf-prim', function () { abrirNovo({ tipo: tipo }); }));
    corpo.appendChild(sec);
    var fil = h('div', 'nf-dg-filtros');
    [['', 'Todos'], ['rascunho', 'Em rascunho'], ['concluido', 'Concluídos']].forEach(function (f) { var b = h('button', S.filtro === f[0] ? 'nf-sel' : '', f[1]); b.type = 'button'; b.addEventListener('click', function () { S.filtro = f[0]; desenhar(); }); fil.appendChild(b); });
    corpo.appendChild(fil);
    var lista = S.ctx.registros.filter(function (r) { return r.tipo === tipo && (!S.filtro || (S.filtro === 'concluido' ? r.estado === 'concluido' : r.estado !== 'concluido')); });
    if (!lista.length) { var v = h('div', 'nf-dg-vazio', 'Nenhum diagnóstico aqui ainda. Comece com "+ Novo diagnóstico": o app ajuda a escolher a ferramenta certa.'); corpo.appendChild(v); }
    var box = h('div', 'nf-dg-cards');
    lista.forEach(function (r) {
      var def = NFD.ferramentas[r.ferramenta];
      var b = h('button', 'nf-dg-dcard'); b.type = 'button'; b.setAttribute('data-diag', r.id); b.style.setProperty('--c', NFD.ferrCor(r.ferramenta));
      var ic = h('div', 'nf-dc-ic'); ic.appendChild(ico(r.ferramenta)); b.appendChild(ic);
      b.appendChild(h('b', null, r.titulo));
      var ts = S.ctx.tarefas.filter(function (x) { return x.diag_id === r.id; }), fe = ts.filter(function (x) { return x.status === 'feita'; }).length;
      b.appendChild(h('small', null, (def ? def.nome : r.ferramenta) + (r.projeto_nome ? ' · ' + r.projeto_nome : '')));
      var linha = h('div'); linha.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap'; linha.appendChild(h('span', 'nf-dg-chip', r.estado === 'concluido' ? 'Concluído' : 'Rascunho')); var cs = h('span', 'nf-dg-chip'); cs.style.setProperty('--c', NFD.sevCor(r.severidade)); cs.appendChild(document.createElement('i')); cs.appendChild(document.createTextNode('Severidade ' + NFD.sevNome(r.severidade))); linha.appendChild(cs); b.appendChild(linha);
      if (ts.length) { var bar = h('div', 'nf-dg-barra'); var i = document.createElement('i'); i.style.width = Math.round(fe / ts.length * 100) + '%'; bar.appendChild(i); b.appendChild(bar); b.appendChild(h('small', null, fe + ' de ' + ts.length + ' tarefas feitas')); }
      b.addEventListener('click', function () { abrirRegistro(r); });
      box.appendChild(b);
    });
    corpo.appendChild(box);
  }

  /* ---------- novo diagnóstico: escolha guiada ---------- */
  var SITUACOES = {
    preditivo: [['riscos_ia', 'Quero um registro de riscos já montado, com plano de mitigação'], ['montecarlo', 'Quero saber quando o projeto deve terminar e onde proteger o cronograma']],
    evento: [['porques', 'Foi um fato só, com causa em cadeia'], ['ishikawa', 'Vários fatores contribuíram ao mesmo tempo'], ['arvore', 'A falha depende de combinações de problemas ou de dependências']]
  };
  function ferramentasDoTipo(tipo) {
    var ordem = { preditivo: ['riscos_ia', 'montecarlo'], evento: ['porques', 'ishikawa', 'arvore'] }[tipo] || [];
    return ordem.map(function (id) { return NFD.ferramentas[id]; }).filter(Boolean);
  }
  function abrirNovo(pre) {
    pre = pre || {};
    var fundo = h('div', 'nf-v-modal'), folha = h('div', 'nf-v-folha nf-dg-larga');
    folha.setAttribute('role', 'dialog'); fundo.appendChild(folha); document.body.appendChild(fundo);
    var est = { tipo: pre.tipo || '', ferramenta: pre.ferramenta || '', titulo: pre.titulo || '', projeto_id: pre.projeto_id || '', severidade: 'media', recomendada: '' };
    function fechar2() { fundo.remove(); }
    fundo.addEventListener('click', function (e) { if (e.target === fundo) fechar2(); });
    function pintar() {
      folha.textContent = '';
      folha.appendChild(h('h3', null, est.tipo ? (est.tipo === 'preditivo' ? 'Antes do evento: qual ferramenta usar?' : 'Depois do evento: qual ferramenta usar?') : 'Novo diagnóstico'));
      if (!est.tipo) {
        folha.appendChild(h('p', 'nf-dg-sub', 'O que você quer fazer agora?'));
        var g = h('div', 'dg-escolha');
        g.appendChild(opcaoDiagnostico('preditivo','antes','Prevenir um risco','Identifique riscos ou simule o prazo.',function(){est.tipo='preditivo'; pintar();}));
        g.appendChild(opcaoDiagnostico('evento','depois','Investigar uma causa','Use os 5 Porquês, Ishikawa ou a árvore de falhas.',function(){est.tipo='evento'; pintar();}));
        folha.appendChild(g);
        var ac = h('div', 'nf-v-acoes'); var bc0 = h('button', 'nf-v-btn', 'Cancelar'); bc0.type = 'button'; bc0.addEventListener('click', fechar2); ac.appendChild(bc0); folha.appendChild(ac);
        return;
      }
      folha.appendChild(h('div', 'nf-dg-sub', 'Qual é a sua situação? A ferramenta mais indicada fica destacada.'));
      var sits = h('div', 'nf-dg-sits'); sits.style.marginTop = '8px';
      SITUACOES[est.tipo].forEach(function (s) { var b = h('button', est.recomendada === s[0] ? 'nf-sel' : '', s[1]); b.type = 'button'; b.setAttribute('data-situacao', s[0]); b.addEventListener('click', function () { est.recomendada = s[0]; est.ferramenta = s[0]; pintar(); }); sits.appendChild(b); });
      folha.appendChild(sits);
      var det = document.createElement('details'); det.style.margin = '0 0 12px';
      var sm = h('summary', null, 'Prefere perguntar à IA qual escolher?'); sm.style.cssText = 'cursor:pointer;font-weight:700;font-size:13px'; det.appendChild(sm);
      var linhaIA = h('div', 'nf-dg-linha'); linhaIA.style.marginTop = '8px';
      var desc = NFD.inp('text', '', 'Descreva a situação em uma frase', 300); desc.setAttribute('aria-label', 'Descrição da situação');
      var bIA = NFD.btn('Perguntar à IA', '', null); bIA.setAttribute('data-acao', 'escolher-ia'); bIA.style.flex = '0 0 auto';
      var resIA = h('div', 'nf-dg-info'); resIA.hidden = true;
      bIA.addEventListener('click', async function () {
        if (!desc.value.trim()) return;
        bIA.disabled = true; bIA.textContent = 'Pensando...';
        var r = await pedirIA({ tarefa: 'copiloto', ferramenta: 'escolha da ferramenta', etapa: 'escolha', modo: 'sugerir', contexto: { situacao: desc.value.trim(), tipo: est.tipo, ferramentas: ferramentasDoTipo(est.tipo).map(function (d) { return { id: d.id, nome: d.nome, usar: d.usar }; }) } });
        bIA.disabled = false; bIA.textContent = 'Perguntar à IA'; resIA.hidden = false; resIA.textContent = '';
        if (!r.ok) { resIA.textContent = r.erro; return; }
        resIA.appendChild(h('b', null, 'A IA sugere: ')); resIA.appendChild(document.createTextNode([r.resumo].concat(r.sugestoes || [], r.reflexoes || []).filter(Boolean).join(' ')));
      });
      linhaIA.appendChild(desc); linhaIA.appendChild(bIA); det.appendChild(linhaIA); det.appendChild(resIA); folha.appendChild(det);
      var gf = h('div', 'nf-dg-ferrs');
      ferramentasDoTipo(est.tipo).forEach(function (d) {
        var c = h('div', 'nf-dg-ferr' + (est.recomendada === d.id ? ' nf-rec' : '') + (est.ferramenta === d.id ? ' nf-sel' : '')); c.style.setProperty('--c', NFD.ferrCor(d.id)); c.setAttribute('data-ferramenta', d.id);
        if (est.recomendada === d.id) c.appendChild(h('span', 'nf-rib', 'Recomendada'));
        var ic = h('div', 'nf-dc-ic'); ic.appendChild(ico(d.id, 24)); c.appendChild(ic);
        c.appendChild(h('h4', null, d.nome)); c.appendChild(h('div', 'nf-orig', d.origem)); c.appendChild(h('p', null, d.resumo));
        c.appendChild(h('div', 'nf-rot', 'Melhor para')); var u1 = h('ul'); d.usar.forEach(function (x) { u1.appendChild(h('li', null, x)); }); c.appendChild(u1);
        var dt = document.createElement('details'); dt.appendChild(h('summary', null, 'Quando evitar, o que precisa e como a IA participa'));
        dt.appendChild(h('div', 'nf-rot', 'Evite quando')); var u2 = h('ul'); d.evitar.forEach(function (x) { u2.appendChild(h('li', null, x)); }); dt.appendChild(u2);
        dt.appendChild(h('div', 'nf-rot', 'Precisa de')); dt.appendChild(h('p', null, d.precisa)); dt.appendChild(h('div', 'nf-rot', 'Como a IA participa')); dt.appendChild(h('p', null, d.ia)); c.appendChild(dt);
        var b = NFD.btn(est.ferramenta === d.id ? 'Selecionada' : 'Usar esta', est.ferramenta === d.id ? 'nf-prim' : '', function () { est.ferramenta = d.id; pintar(); });
        b.style.marginTop = 'auto'; c.appendChild(b); gf.appendChild(c);
      });
      folha.appendChild(gf);
      if (est.ferramenta) {
        var h3 = h('h3', null, 'Dados do diagnóstico'); h3.style.marginTop = '18px'; folha.appendChild(h3);
        var l2 = h('div', 'nf-dg-linha');
        var inT = NFD.inp('text', est.titulo, 'Ex.: Atraso na concretagem do galpão', 160); inT.setAttribute('aria-label', 'Título do diagnóstico'); inT.id = 'nfDgNovoTitulo';
        var opP = [['', S.local ? 'Todos os projetos' : 'Todo o espaço']]; S.ctx.projetos.forEach(function (p) { opP.push([p.id, p.nome]); });
        var sP = NFD.sel(opP, est.projeto_id); sP.setAttribute('aria-label', 'Projeto'); var sS = NFD.sel(NFD.SEV, est.severidade); sS.setAttribute('aria-label', 'Severidade');
        l2.appendChild(NFD.campo('Título', inT)); l2.appendChild(NFD.campo('Projeto analisado', sP)); l2.appendChild(NFD.campo('Severidade', sS)); folha.appendChild(l2);
        var er = h('div', 'nf-dg-erro'); er.hidden = true; folha.appendChild(er);
        var ac2 = h('div', 'nf-v-acoes');
        var bc = h('button', 'nf-v-btn', 'Cancelar'); bc.type = 'button'; bc.addEventListener('click', fechar2);
        var bo = h('button', 'nf-v-btn nf-v-prim', 'Criar e abrir'); bo.type = 'button'; bo.setAttribute('data-acao', 'criar-diagnostico');
        bo.addEventListener('click', async function () {
          if (!inT.value.trim()) { er.textContent = 'Dê um título ao diagnóstico.'; er.hidden = false; return; }
          est.titulo = inT.value.trim(); est.projeto_id = sP.value; est.severidade = sS.value;
          var d = NFD.ferramentas[est.ferramenta];
          bo.disabled = true; bo.textContent = 'Criando...';
          var r = await apiDiag('/salvar', 'POST', { espaco_id: S.espacoId, tipo: est.tipo, ferramenta: est.ferramenta, titulo: est.titulo, projeto_id: est.projeto_id, projeto_nome: NFD.projetoNome(est.projeto_id), severidade: est.severidade, estado: 'rascunho', dados: d.vazio(Object.assign({ projeto_id: est.projeto_id }, pre.opts || {})) });
          if (!r.j.ok) { er.textContent = r.j.erro || 'Não foi possível criar.'; er.hidden = false; bo.disabled = false; bo.textContent = 'Criar e abrir'; return; }
          S.ctx.registros.unshift(r.j.registro); fechar2(); abrirRegistro(r.j.registro);
        });
        ac2.appendChild(bc); ac2.appendChild(bo); folha.appendChild(ac2);
      } else {
        var ac3 = h('div', 'nf-v-acoes'); var bv = h('button', 'nf-v-btn', 'Voltar'); bv.type = 'button'; bv.addEventListener('click', function () { est.tipo = ''; pintar(); });
        var bc2 = h('button', 'nf-v-btn', 'Cancelar'); bc2.type = 'button'; bc2.addEventListener('click', fechar2); ac3.appendChild(bv); ac3.appendChild(bc2); folha.appendChild(ac3);
      }
    }
    pintar();
  }
  NFD.abrirNovo = abrirNovo;

  /* ---------- IA ---------- */
  async function pedirIA(corpoReq) {
    try {
      var r = await apiDiag('/ia', 'POST', Object.assign({ espaco_id: S.espacoId }, corpoReq));
      if (!r.j.ok) return { ok: false, erro: r.j.erro || 'A IA não respondeu agora.' };
      return r.j;
    } catch (e) { return { ok: false, erro: 'Sem conexão com a IA agora.' }; }
  }
  NFD.pedirIA = pedirIA;
  function enxuto(o) { return JSON.parse(JSON.stringify(o, function (k, v) { if (typeof v === 'string' && v.length > 400) return v.slice(0, 400); if (Array.isArray(v) && v.length > 40) return v.slice(0, 40); return v; })); }
  function resumoProjeto(pid) {
    var p = NFD.projeto(pid) || S.ctx.projetos[0]; if (!p) return {};
    var hj = hoje();
    return { projeto: p.nome, total: p.tarefas.length, abertas: p.tarefas.filter(function (t) { return !feita(t); }).length, atrasadas: p.tarefas.filter(function (t) { return !feita(t) && t.prazo && U.data(t.prazo) < hj; }).length };
  }
  NFD.resumoProjeto = resumoProjeto; NFD.enxuto = enxuto;

  /* ---------- editor de um diagnóstico ---------- */
  function abrirRegistro(reg) {
    var def = NFD.ferramentas[reg.ferramenta];
    if (!def) { msg('Esta ferramenta foi substituída nesta versão do app. Abra o relatório pelo painel ou crie um novo diagnóstico.', true); return; }
    S.editor = { reg: reg, dados: (reg.dados && typeof reg.dados === 'object') ? reg.dados : {}, def: def, timer: null, sujo: false, auto: true, ultimaIA: 0, ia: null, salvando: false, iaAberto: false, iaNova: false };
    S.aba = 'editor'; desenhar();
  }
  NFD.abrirRegistro = abrirRegistro;
  function marcarSujo() {
    var E = S.editor; if (!E || E.reg.estado === 'concluido') return;
    E.sujo = true; var el = document.getElementById('nfDgSalvo'); if (el) el.textContent = 'Alterações não salvas';
    clearTimeout(E.timer); E.timer = setTimeout(function () { salvarRascunho(true); }, 1500);
  }
  async function salvarRascunho(silencioso) {
    var E = S.editor; if (!E || E.reg.estado === 'concluido' || E.salvando) return true;
    clearTimeout(E.timer); E.salvando = true;
    var el = document.getElementById('nfDgSalvo'), er = document.getElementById('nfDgErroSalvar');
    try {
      var r = await apiDiag('/salvar', 'POST', { id: E.reg.id, espaco_id: S.espacoId, tipo: E.reg.tipo, ferramenta: E.reg.ferramenta, titulo: E.reg.titulo || 'Sem título', projeto_id: E.reg.projeto_id, projeto_nome: E.reg.projeto_nome, severidade: E.reg.severidade, estado: 'rascunho', dados: E.dados });
      if (!r.j.ok) { if (er) { er.textContent = r.j.erro || 'Não foi possível salvar.'; er.hidden = false; } if (el) el.textContent = 'Não salvo'; return false; }
      if (er) er.hidden = true; E.sujo = false;
      Object.assign(E.reg, { atualizado_em: r.j.registro.atualizado_em });
      var i = S.ctx.registros.findIndex(function (x) { return x.id === E.reg.id; }); if (i >= 0) S.ctx.registros[i] = E.reg;
      var elN = document.getElementById('nfDgSalvo'); if (elN) elN.textContent = 'Salvo às ' + U.pad(new Date().getHours()) + ':' + U.pad(new Date().getMinutes());
      return true;
    } catch (e) { if (el) el.textContent = 'Sem conexão: não salvo'; return false; }
    finally { E.salvando = false; }
  }
  async function concluir() {
    var E = S.editor, chk = E.def.pronto(E.dados, S.ctx), er = document.getElementById('nfDgErroSalvar');
    if (!chk.ok) { er.textContent = chk.motivo; er.hidden = false; return; }
    er.hidden = true;
    var r = await apiDiag('/salvar', 'POST', { id: E.reg.id, espaco_id: S.espacoId, tipo: E.reg.tipo, ferramenta: E.reg.ferramenta, titulo: E.reg.titulo, projeto_id: E.reg.projeto_id, projeto_nome: E.reg.projeto_nome, severidade: E.reg.severidade, estado: 'concluido', dados: E.dados });
    if (!r.j.ok) { er.textContent = r.j.erro || 'Não foi possível concluir.'; er.hidden = false; return; }
    E.reg = r.j.registro; E.sujo = false;
    var i = S.ctx.registros.findIndex(function (x) { return x.id === E.reg.id; }); if (i >= 0) S.ctx.registros[i] = E.reg;
    msg('Diagnóstico concluído.'); desenhar(); dialogoTarefas(E.reg);
  }
  async function reabrir() {
    var E = S.editor;
    var r = await apiDiag('/salvar', 'POST', { id: E.reg.id, espaco_id: S.espacoId, tipo: E.reg.tipo, ferramenta: E.reg.ferramenta, titulo: E.reg.titulo, projeto_id: E.reg.projeto_id, projeto_nome: E.reg.projeto_nome, severidade: E.reg.severidade, estado: 'rascunho', dados: E.reg.dados });
    if (!r.j.ok) { msg(r.j.erro || 'Não foi possível reabrir.', true); return; }
    E.reg = r.j.registro; E.dados = E.reg.dados;
    var i = S.ctx.registros.findIndex(function (x) { return x.id === E.reg.id; }); if (i >= 0) S.ctx.registros[i] = E.reg;
    desenhar();
  }
  function travar(el) {
    el.querySelectorAll('input,select,textarea,button').forEach(function (x) { if (!x.hasAttribute('data-ro-ok')) x.disabled = true; });
    el.querySelectorAll('[draggable]').forEach(function (x) { x.draggable = false; });
  }
  function renderEditor() {
    var E = S.editor, reg = E.reg, ro = reg.estado === 'concluido';
    fecharGaveta();
    var bar = h('div', 'nf-dg-edbar');
    var voltar = NFD.btn('←', 'nf-peq', function () { podeSair(); S.aba = reg.tipo; S.editor = null; desenhar(); }); voltar.setAttribute('data-acao', 'voltar-lista'); voltar.setAttribute('aria-label', 'Voltar à lista'); bar.appendChild(voltar);
    var inT = document.createElement('input'); inT.type = 'text'; inT.className = 'nf-titulo'; inT.value = reg.titulo; inT.maxLength = 160; inT.disabled = ro; inT.setAttribute('aria-label', 'Título'); inT.id = 'nfDgTitulo';
    inT.addEventListener('input', function () { reg.titulo = inT.value; marcarSujo(); }); bar.appendChild(inT);
    var fc = h('span', 'nf-ferr-chip'); fc.style.setProperty('--c', NFD.ferrCor(reg.ferramenta)); fc.appendChild(ico(reg.ferramenta)); fc.appendChild(document.createTextNode(E.def.nome)); bar.appendChild(fc);
    var sv = NFD.sel(NFD.SEV, reg.severidade); sv.style.width = 'auto'; sv.disabled = ro; sv.setAttribute('aria-label', 'Severidade'); sv.addEventListener('change', function () { reg.severidade = sv.value; marcarSujo(); }); bar.appendChild(sv);
    var estado = h('span', 'nf-dg-sub', ro ? 'Concluído em ' + fmtData(String(reg.concluido_em).slice(0, 10)) : 'Rascunho'); estado.id = 'nfDgSalvo'; bar.appendChild(estado);
    /* como usar (recolhido) */
    var pop = h('div', 'nf-dg-pop'); var bh = h('button', 'nf-dg-icone'); bh.type = 'button'; bh.setAttribute('data-acao', 'como-usar'); bh.setAttribute('aria-label', 'Como usar esta ferramenta'); bh.title = 'Como usar'; bh.appendChild(ico('ajuda'));
    var pt = h('div', 'nf-dg-pop-t'); pt.hidden = true; pt.textContent = E.def.dica || E.def.resumo;
    bh.addEventListener('click', function () { pt.hidden = !pt.hidden; }); pop.appendChild(bh); pop.appendChild(pt); bar.appendChild(pop);
    /* copiloto (recolhido) */
    var pc = h('div', 'nf-dg-pop'); var bi = h('button', 'nf-dg-btn nf-peq'); bi.type = 'button'; bi.id = 'nfDgIAabrir'; bi.appendChild(ico('ia', 16)); bi.appendChild(document.createTextNode('Copiloto'));
    var badge = h('span', 'nf-dg-badge'); badge.id = 'nfDgIAbadge'; badge.hidden = true; pc.appendChild(bi); pc.appendChild(badge);
    bi.addEventListener('click', function () { alternarIA(); }); bar.appendChild(pc);
    var rel = NFD.btn('', 'nf-peq', function () { if (NFD.relatorio) NFD.relatorio.abrir(reg, E.dados); else msg('O relatório ainda não está instalado.', true); }); rel.setAttribute('data-acao', 'relatorio'); rel.appendChild(ico('doc', 16)); rel.appendChild(document.createTextNode('Relatório')); bar.appendChild(rel);
    corpo.appendChild(bar);
    var er = h('div', 'nf-dg-erro'); er.id = 'nfDgErroSalvar'; er.hidden = true; corpo.appendChild(er);
    var canvas = h('div', 'nf-dg-canvas' + (ro ? ' nf-dg-ro' : '')); canvas.id = 'nfDgCanvas'; corpo.appendChild(canvas);
    var st = {
      reg: reg, dados: E.dados, ctx: S.ctx, def: E.def, readonly: ro, mudou: marcarSujo, nome: nomeMembro, msg: msg, gaveta: NFD.gaveta, fecharGaveta: fecharGaveta,
      banco: function (pid) { return NFD.banco(pid === undefined ? reg.projeto_id : pid, E.dados.evidencias_externas); },
      etapa: function (nome) { iaAuto(nome); },
      redesenhar: function () { canvas.textContent = ''; E.def.render(canvas, st); if (ro) travar(canvas); atualizarBadge(); }
    };
    E.st = st; E.def.render(canvas, st); if (ro) travar(canvas);
    var barra = h('div', 'nf-dg-acoes');
    if (!ro) {
      barra.appendChild(NFD.btn('Salvar rascunho', '', async function () { var ok = await salvarRascunho(false); if (ok) msg('Rascunho salvo.'); }));
      var bc = NFD.btn('Concluir e gerar tarefas', 'nf-prim', concluir); bc.setAttribute('data-acao', 'concluir'); barra.appendChild(bc);
    } else {
      var bg = NFD.btn('Gerar tarefas', 'nf-prim', function () { dialogoTarefas(reg); }); bg.setAttribute('data-acao', 'gerar-tarefas'); barra.appendChild(bg);
      barra.appendChild(NFD.btn('Reabrir para editar', '', reabrir));
    }
    var fim = h('span', 'nf-fim');
    var ex = NFD.btn('Excluir', 'nf-perigo', async function () {
      if (!confirm('Excluir este diagnóstico e as tarefas geradas por ele?')) return;
      var r = await apiDiag('/excluir', 'POST', { espaco_id: S.espacoId, id: reg.id });
      if (!r.j.ok) { msg(r.j.erro || 'Não foi possível excluir.', true); return; }
      S.ctx.registros = S.ctx.registros.filter(function (x) { return x.id !== reg.id; }); S.ctx.tarefas = S.ctx.tarefas.filter(function (x) { return x.diag_id !== reg.id; });
      S.aba = reg.tipo; S.editor = null; desenhar();
    });
    fim.appendChild(ex);
    /* no celular o Excluir fica no fim da página: na barra ele quebrava a linha e cobria a tela */
    if (window.matchMedia('(max-width:660px)').matches) { fim.className = 'nf-dg-excluir'; corpo.append(fim, barra); }
    else { barra.appendChild(fim); corpo.appendChild(barra); }
    atualizarBadge();
  }

  /* copiloto: participante da análise, recolhido até você pedir */
  var painelIA = null;
  function fecharIA() { if (painelIA) { painelIA.remove(); painelIA = null; } if (S.editor) S.editor.iaAberto = false; }
  NFD.fecharIA = fecharIA;
  function alternarIA() {
    var E = S.editor; if (!E) return;
    if (painelIA) { fecharIA(); return; }
    E.iaAberto = true; E.iaNova = false;
    painelIA = h('div', 'nf-dg-ia-painel'); painelIA.id = 'nfDgIA';
    var topo = h('div', 'nf-dg-gaveta-topo'); var t = h('b', null, 'Copiloto de IA'); topo.appendChild(t);
    var x = h('button', 'nf-dg-icone'); x.type = 'button'; x.setAttribute('aria-label', 'Fechar'); x.appendChild(ico('x')); x.addEventListener('click', fecharIA); topo.appendChild(x); painelIA.appendChild(topo);
    var cp = h('div', 'nf-dg-gaveta-corpo'); cp.id = 'nfDgIAcorpo'; painelIA.appendChild(cp);
    tela.appendChild(painelIA); desenharIA(); atualizarBadge();
  }
  function desenharIA() {
    var E = S.editor, cp = document.getElementById('nfDgIAcorpo'); if (!E || !cp) return;
    cp.textContent = '';
    cp.appendChild(h('p', 'nf-dg-sub', 'Participa da análise com reflexões, críticas e sugestões. Nunca conclui por você nem aponta pessoas.'));
    if (!E.st.readonly) {
      var lab = h('label', 'nf-dg-chk'); var ck = document.createElement('input'); ck.type = 'checkbox'; ck.checked = E.auto; ck.id = 'nfDgIAauto'; ck.addEventListener('change', function () { E.auto = ck.checked; });
      lab.appendChild(ck); lab.appendChild(document.createTextNode('Comentar a cada etapa (1 pedido de IA por comentário)')); cp.appendChild(lab);
      var bs = h('div', 'nf-dg-botoes');
      [['refletir', 'Refletir'], ['criticar', 'Criticar'], ['sugerir', 'Sugerir'], ['tudo', 'Tudo']].forEach(function (m) { var b = NFD.btn(m[1], 'nf-peq', function () { pedirCopiloto(m[0], 'pedido manual'); }); b.setAttribute('data-ia', m[0]); bs.appendChild(b); });
      cp.appendChild(bs);
    }
    var crit = (E.def.criticas ? E.def.criticas(E.dados, S.ctx) : []) || [];
    if (crit.length) { var sx = h('div', 'nf-dg-ia-sec'); sx.setAttribute('data-sec', 'app'); sx.appendChild(h('h5', null, 'Verificações do app (sem IA)')); var ul = h('ul'); crit.forEach(function (x) { ul.appendChild(h('li', null, x)); }); sx.appendChild(ul); cp.appendChild(sx); }
    var res = h('div'); res.id = 'nfDgIAres'; cp.appendChild(res);
    if (E.ia) pintarIA(res, E.ia);
  }
  function pintarIA(res, r) {
    res.textContent = '';
    if (!r.ok) { res.appendChild(h('div', 'nf-dg-erro', r.erro)); return; }
    if (r.resumo) { var rs = h('div', 'nf-dg-ia-sec'); rs.appendChild(h('h5', null, 'Leitura')); rs.appendChild(h('div', null, r.resumo)); res.appendChild(rs); }
    [['reflexoes', 'Reflexões'], ['criticas', 'Críticas e hipótese alternativa'], ['sugestoes', 'Sugestões'], ['perguntas', 'Perguntas para a equipe']].forEach(function (s) {
      if (!(r[s[0]] || []).length) return;
      var d = h('div', 'nf-dg-ia-sec'); d.setAttribute('data-sec', s[0]); d.appendChild(h('h5', null, s[1])); var ul = h('ul'); r[s[0]].forEach(function (x) { ul.appendChild(h('li', null, x)); }); d.appendChild(ul); res.appendChild(d);
    });
    res.appendChild(h('p', 'nf-dg-sub', 'Sugestão da IA: confirme com os dados antes de usar. Nada daqui entra no diagnóstico sem você registrar.'));
  }
  function atualizarBadge() {
    var E = S.editor, b = document.getElementById('nfDgIAbadge'); if (!E || !b) return;
    var n = ((E.def.criticas ? E.def.criticas(E.dados, S.ctx) : []) || []).length + (E.iaNova ? 1 : 0);
    b.hidden = !n || !!painelIA; b.textContent = String(n);
  }
  NFD.atualizarBadge = atualizarBadge;
  async function pedirCopiloto(modo, etapa) {
    var E = S.editor; if (!E) return;
    var res = document.getElementById('nfDgIAres');
    if (res) { res.textContent = ''; res.appendChild(h('div', 'nf-dg-sub', 'A IA está lendo o diagnóstico...')); }
    E.ultimaIA = Date.now();
    var r = await pedirIA({ tarefa: 'copiloto', ferramenta: E.def.nome, etapa: etapa, modo: modo, contexto: { titulo: E.reg.titulo, severidade: E.reg.severidade, projeto: E.reg.projeto_nome, resumo_projeto: resumoProjeto(E.reg.projeto_id), dados: enxuto(E.dados) } });
    E.ia = r; if (!painelIA) E.iaNova = true;
    var res2 = document.getElementById('nfDgIAres'); if (res2) pintarIA(res2, r);
    atualizarBadge();
  }
  function iaAuto(etapa) {
    var E = S.editor;
    if (!E || !E.auto || E.reg.estado === 'concluido' || Date.now() - E.ultimaIA < 25000) return;
    pedirCopiloto('tudo', etapa);
  }
  NFD.atualizarIA = function () { if (painelIA) desenharIA(); atualizarBadge(); };

  /* ---------- tarefas geradas pelo diagnóstico (moram aqui, não nos projetos) ---------- */
  function dialogoTarefas(reg) {
    var def = NFD.ferramentas[reg.ferramenta];
    var sug = (def && def.itens ? def.itens(reg.dados, S.ctx, reg) : []).slice(0, 14);
    var fundo = h('div', 'nf-v-modal'), folha = h('div', 'nf-v-folha nf-dg-larga');
    fundo.appendChild(folha); document.body.appendChild(fundo);
    folha.appendChild(h('h3', null, 'Gerar tarefas deste diagnóstico'));
    folha.appendChild(h('p', 'nf-dg-sub', 'As tarefas ficam na aba Tarefas do diagnóstico, para acompanhar a prevenção.'));
    /* e, se a pessoa quiser, entram também no projeto analisado */
    var alvo = reg.projeto_id && projEsp[reg.projeto_id] ? reg.projeto_id : '', noProj = document.createElement('input'), lp = h('label', 'nf-junto-sempre');
    noProj.type = 'checkbox'; noProj.checked = !!alvo; lp.appendChild(noProj); lp.appendChild(h('span', null, 'Colocar também no projeto “' + (alvo ? NFV.nomeProjeto(alvo) : '') + '”')); if (alvo) folha.appendChild(lp);
    var linhas = [], box = h('div', 'nf-dg-lista');
    function add(s) {
      var li = h('div', 'nf-dg-item'); li.style.alignItems = 'flex-start'; li.setAttribute('data-linha', '1');
      var ck = document.createElement('input'); ck.type = 'checkbox'; ck.checked = true; ck.setAttribute('aria-label', 'Criar esta tarefa');
      var col = h('div', 'nf-t'); col.style.minWidth = '0';
      var tt = NFD.inp('text', s.titulo, 'Título da tarefa', 200); tt.setAttribute('aria-label', 'Título da tarefa');
      var l2 = h('div', 'nf-dg-linha'); l2.style.marginTop = '6px';
      var opR = [['', 'Sem responsável']]; S.ctx.membros.forEach(function (m) { opR.push([m.id, m.nome]); });
      var rs = NFD.sel(opR, S.local ? meuId() : s.responsavel_id || ''); rs.setAttribute('aria-label', 'Responsável'); rs.hidden = S.local;
      var pz = NFD.inp('date', s.prazo || dataMais(14)); pz.setAttribute('aria-label', 'Prazo');
      l2.appendChild(rs); l2.appendChild(pz);
      col.appendChild(tt); col.appendChild(l2);
      if (s.origem) col.appendChild(h('small', null, 'Origem: ' + s.origem));
      li.appendChild(ck); li.appendChild(col); box.appendChild(li);
      linhas.push({ ck: ck, tt: tt, rs: rs, pz: pz, s: s });
    }
    sug.forEach(add);
    if (!sug.length) folha.appendChild(h('div', 'nf-dg-aviso', 'Este diagnóstico não sugeriu tarefas. Adicione as que fizerem sentido.'));
    folha.appendChild(box);
    var er = h('div', 'nf-dg-erro'); er.hidden = true;
    var ac = h('div', 'nf-v-acoes');
    var bAdd = h('button', 'nf-v-btn', '+ Outra tarefa'); bAdd.type = 'button'; bAdd.addEventListener('click', function () { add({ titulo: '', origem: '' }); });
    var bAgora = h('button', 'nf-v-btn', 'Agora não'); bAgora.type = 'button'; bAgora.addEventListener('click', function () { fundo.remove(); });
    var bCriar = h('button', 'nf-v-btn nf-v-prim', 'Criar tarefas'); bCriar.type = 'button'; bCriar.setAttribute('data-acao', 'criar-tarefas');
    bCriar.addEventListener('click', async function () {
      var lista = linhas.filter(function (l) { return l.ck.checked && l.tt.value.trim(); }).map(function (l) { return { titulo: l.tt.value.trim(), responsavel_id: l.rs.value, prazo: l.pz.value, origem: l.s.origem || '', descricao: l.s.descricao || '' }; });
      if (!lista.length) { er.textContent = 'Marque ao menos uma tarefa com título.'; er.hidden = false; return; }
      bCriar.disabled = true; bCriar.textContent = 'Criando...';
      var r = await apiDiag('/tarefas/gerar', 'POST', { espaco_id: S.espacoId, diag_id: reg.id, tarefas: lista });
      if (!r.j.ok) { er.textContent = r.j.erro || 'Não foi possível criar as tarefas.'; er.hidden = false; bCriar.disabled = false; bCriar.textContent = 'Criar tarefas'; return; }
      S.ctx.tarefas = S.ctx.tarefas.filter(function (t) { return t.diag_id !== reg.id; }).concat(r.j.tarefas);
      if (alvo && noProj.checked) lista.forEach(function (t) { var o = { texto: t.titulo, prazo: t.prazo || null }; if (!S.local) { o.responsaveis = t.responsavel_id ? [t.responsavel_id] : []; o.descricao = t.descricao || ''; } NFV.criar(alvo, o); });
      fundo.remove(); msg(r.j.criadas + (r.j.criadas === 1 ? ' tarefa criada' : ' tarefas criadas') + (alvo && noProj.checked ? ', aqui e no projeto.' : '. Veja na aba Tarefas.'));
    });
    ac.appendChild(bAdd); ac.appendChild(bAgora); ac.appendChild(bCriar);
    folha.appendChild(er); folha.appendChild(ac);
  }
  var STAT = [['afazer', 'A fazer', '#8E96B5'], ['andamento', 'Em andamento', '#4F8CFF'], ['feita', 'Feita', '#22B573']];
  function renderTarefas() {
    var sec = h('div', 'nf-dg-secao'); sec.appendChild(h('h3', null, 'Tarefas dos diagnósticos'));
    var fil = document.createElement('select'); fil.className = 'nf-dg-sel'; fil.setAttribute('aria-label', 'Filtrar por responsável');
    var o0 = h('option', null, 'Todos os responsáveis'); o0.value = ''; fil.appendChild(o0);
    S.ctx.membros.forEach(function (m) { var o = h('option', null, m.nome); o.value = m.id; fil.appendChild(o); });
    fil.value = S.filtroResp || '';
    fil.addEventListener('change', function () { S.filtroResp = fil.value; desenhar(); });
    if (!S.local) sec.appendChild(fil);
    corpo.appendChild(sec);
    corpo.appendChild(h('div', 'nf-dg-info', 'Estas tarefas nascem dos diagnósticos concluídos e servem para acompanhar a prevenção. Para criar mais, abra um diagnóstico concluído e use "Gerar tarefas".'));
    var lista = S.ctx.tarefas.filter(function (t) { return !S.filtroResp || t.responsavel_id === S.filtroResp; });
    if (!S.ctx.tarefas.length) { corpo.appendChild(h('div', 'nf-dg-vazio', 'Ainda não há tarefas. Conclua um diagnóstico e gere as tarefas a partir dele.')); return; }
    var k = h('div', 'nf-dg-kanban');
    STAT.forEach(function (s) {
      var col = h('div', 'nf-dg-col'); col.setAttribute('data-col', s[0]);
      var items = lista.filter(function (t) { return t.status === s[0]; });
      var t4 = h('h4'); t4.appendChild(h('span', null, s[1])); t4.appendChild(h('span', null, String(items.length))); col.appendChild(t4);
      items.forEach(function (t) {
        var atras = t.status !== 'feita' && t.prazo && U.data(t.prazo) < hoje();
        var c = h('div', 'nf-dg-tarefa' + (atras ? ' nf-atrasada' : '')); c.style.setProperty('--c', s[2]); c.setAttribute('data-tarefa', t.id);
        c.appendChild(h('b', null, t.titulo));
        var reg = S.ctx.registros.filter(function (r) { return r.id === t.diag_id; })[0];
        c.appendChild(h('small', null, (reg ? 'Diagnóstico: ' + reg.titulo : '') + (t.origem ? ' · ' + t.origem : '')));
        c.appendChild(h('small', null, (S.local ? '' : t.responsavel_id ? nomeMembro(t.responsavel_id) || 'Responsável' : 'Sem responsável') + (t.prazo ? (S.local ? 'Prazo ' : ' · prazo ') + fmtData(t.prazo) + (atras ? ' (atrasada)' : '') : '')));
        var ac = h('div', 'nf-ac');
        var st = NFD.sel(STAT.map(function (x) { return [x[0], x[1]]; }), t.status); st.style.width = 'auto'; st.className = 'nf-dg-in'; st.setAttribute('aria-label', 'Mudar andamento');
        st.addEventListener('change', async function () {
          var r = await apiDiag('/tarefas/salvar', 'POST', { espaco_id: S.espacoId, id: t.id, status: st.value });
          if (!r.j.ok) { msg(r.j.erro || 'Não foi possível atualizar.', true); st.value = t.status; return; }
          Object.assign(t, r.j.tarefa); desenhar();
        });
        ac.appendChild(st);
        ac.appendChild(NFD.btn('Editar', 'nf-peq', function () { editarTarefa(t); }));
        ac.appendChild(NFD.btn('×', 'nf-peq nf-perigo', async function () {
          if (!confirm('Excluir esta tarefa?')) return;
          var r = await apiDiag('/tarefas/excluir', 'POST', { espaco_id: S.espacoId, id: t.id });
          if (!r.j.ok) { msg(r.j.erro || 'Não foi possível excluir.', true); return; }
          S.ctx.tarefas = S.ctx.tarefas.filter(function (x) { return x.id !== t.id; }); desenhar();
        }));
        c.appendChild(ac); col.appendChild(c);
      });
      k.appendChild(col);
    });
    corpo.appendChild(k);
  }
  function editarTarefa(t) {
    var fundo = h('div', 'nf-v-modal'), folha = h('div', 'nf-v-folha');
    fundo.appendChild(folha); document.body.appendChild(fundo);
    folha.appendChild(h('h3', null, 'Editar tarefa'));
    var tt = NFD.inp('text', t.titulo, '', 200), ds = document.createElement('textarea'); ds.className = 'nf-dg-in'; ds.value = t.descricao || '';
    var opR = [['', 'Sem responsável']]; S.ctx.membros.forEach(function (m) { opR.push([m.id, m.nome]); });
    var rs = NFD.sel(opR, t.responsavel_id || ''), pz = NFD.inp('date', t.prazo || '');
    folha.appendChild(NFD.campo('Título', tt)); folha.appendChild(NFD.campo('Descrição', ds));
    var l = h('div', 'nf-dg-linha'); if (!S.local) l.appendChild(NFD.campo('Responsável', rs)); l.appendChild(NFD.campo('Prazo', pz)); folha.appendChild(l);
    var er = h('div', 'nf-dg-erro'); er.hidden = true; folha.appendChild(er);
    var ac = h('div', 'nf-v-acoes');
    var bc = h('button', 'nf-v-btn', 'Cancelar'); bc.type = 'button'; bc.addEventListener('click', function () { fundo.remove(); });
    var bs = h('button', 'nf-v-btn nf-v-prim', 'Salvar'); bs.type = 'button';
    bs.addEventListener('click', async function () {
      var r = await apiDiag('/tarefas/salvar', 'POST', { espaco_id: S.espacoId, id: t.id, titulo: tt.value, descricao: ds.value, responsavel_id: rs.value, prazo: pz.value });
      if (!r.j.ok) { er.textContent = r.j.erro || 'Não foi possível salvar.'; er.hidden = false; return; }
      Object.assign(t, r.j.tarefa); fundo.remove(); desenhar();
    });
    ac.appendChild(bc); ac.appendChild(bs); folha.appendChild(ac);
  }

  var botaoDiagnostico = document.getElementById('btnDiagnosticoEsp');
  if (botaoDiagnostico) {
    botaoDiagnostico.addEventListener('click', function(){ abrir(espacoAtual); });
    var renderEspBase = renderEsp;
    renderEsp = function(){
      var resultado = renderEspBase.apply(this, arguments);
      botaoDiagnostico.hidden = ambiente !== 'compartilhado' || espNaHub || !espacoSelecionado();
      return resultado;
    };
  }
  window.NowFindDiagnostico = { abrir: abrir, fechar: fechar };
})();
/* ===== AJUSTES 50 - FIM ===== */
