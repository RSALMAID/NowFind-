/* ===== ESPAÇO COMPARTILHADO ===== */

var URL_ESP = URL_CONTA + '/espacos';
var espacos = [];
var espacoAtual = null;
var espNaHub = true;
var espMembros = [];
var projEsp = {};
var espCarregado = false;
var projEspAberto = null;
var abaProj = 'quadro';
var tarefaProj = null;
var tarefaEspEditando = null;
var soMinhas = false;
var espDoCache = null;
var filaGravacao = new Map();
var gravacoesPendentes = new Map();
var cbNome = null;
var edDesc = null;
var edObj = null;
var compAberto = null;
var rascunhoAdd = { pid: null, valor: '' };
var menuAberto = null;

var STATUS_ESP = [
  ['afazer', 'A fazer', '#8794A8'],
  ['andamento', 'Em andamento', '#F2C511'],
  ['aguardando', 'Aguardando', '#F08739'],
  ['realizado', 'Realizado', '#229A64'],
  ['validado', 'Verificado', '#3B82F6']
];

var CORES_AV = ['#4F46E5', '#DB2777', '#D97706', '#059669', '#0891B2', '#DC2626', '#7C3AED', '#65A30D'];

/* ---------- utilidades ---------- */

function meuId(){
  return (usuario && usuario.id) ? usuario.id : '';
}

function statusEsp(txt){
  var s = $('statusEsp');
  if (s) s.textContent = txt || '';
}

var toastTimer = null;
function toast(texto, erro){
  var t = document.getElementById('toastEsp');
  if (!t){
    t = document.createElement('div');
    t.id = 'toastEsp';
    document.body.appendChild(t);
  }
  t.className = 'toast' + (erro ? ' erro' : '');
  t.textContent = texto;
  t.style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function(){ t.style.display = 'none'; }, erro ? 6000 : 3500);
}

/* o aviso aparece na janela que está aberta; senão, no rodapé */
function msgEspaco(texto, erro){
  if (!texto) return;
  var alvo = null;
  if (!$('modalConvite').classList.contains('oculto')) alvo = $('msgConvite');
  else if (!$('modalPessoas').classList.contains('oculto')) alvo = $('msgPessoas');
  if (alvo){
    alvo.textContent = texto;
    alvo.classList.remove('oculto');
    alvo.style.borderLeftColor = erro ? '#E5202E' : '#22B573';
    return;
  }
  toast(texto, erro);
}

async function apiBruta(caminho, metodo, corpo){
  var r = await fetch(URL_ESP + caminho, {
    method: metodo || 'GET',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + tokenAtual()
    },
    body: corpo ? JSON.stringify(corpo) : undefined
  });
  var j = {};
  try { j = await r.json(); } catch(e){}
  return { status: r.status, j: j };
}

function novoId(prefixo){
  return prefixo + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function ordemStatus(s){
  for (var i = 0; i < STATUS_ESP.length; i++){
    if (STATUS_ESP[i][0] === s) return i;
  }
  return 0;
}

function infoStatus(s){
  return STATUS_ESP[ordemStatus(s)];
}

function prazoValido(p){
  return /^\d{4}-\d{2}-\d{2}$/.test(p || '');
}

function prazoEsp(p){
  if (!prazoValido(p)) return '';
  var x = p.split('-');
  return x[2] + '/' + x[1];
}

function atrasadaEsp(t){
  if (!prazoValido(t.prazo) || NFCalculo.feita(t)) return false;
  return new Date(t.prazo + 'T23:59:59') < new Date();
}

function normalizarProj(d){
  d = d || {};
  d.tarefas = Array.isArray(d.tarefas) ? d.tarefas : [];
  d.removidas = Array.isArray(d.removidas) ? d.removidas : [];
  d.tarefas.forEach(function(t){
    t.responsaveis = Array.isArray(t.responsaveis) ? t.responsaveis : [];
    t.descricao = t.descricao || '';
    t.status = t.status || 'afazer';
  });
  return d;
}

function nomeProj(id, d){
  return id === 'avulsas' ? 'Sem projeto' : (d.nome || 'Projeto');
}

function inicial(nome){
  var n = String(nome || '?').trim();
  return n ? n.charAt(0).toUpperCase() : '?';
}

function corDe(id){
  var h = 0, s = String(id || '');
  for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 997;
  return CORES_AV[h % CORES_AV.length];
}

/* ---------- papéis e pessoas ---------- */

function espacoSelecionado(){
  for (var i = 0; i < espacos.length; i++){
    if (espacos[i].id === espacoAtual) return espacos[i];
  }
  return null;
}

function meuPapel(){
  var e = espacoSelecionado();
  return e ? e.papel : null;
}

function souDono(){ return meuPapel() === 'dono'; }

/* projeto avulso: um espaço de um único projeto, com convite só para ele */
function ehAvulso(){
  var e = espacoSelecionado();
  return !!(e && e.tipo === 'projeto');
}

function membroPorId(id){
  for (var i = 0; i < espMembros.length; i++){
    if (espMembros[i].id === id) return espMembros[i];
  }
  return null;
}

function nomeCurto(id){
  if (id === meuId()) return 'Eu';
  var m = membroPorId(id);
  return m ? m.nome.trim().split(' ')[0] : 'ex-membro';
}

function avatar(id){
  var m = membroPorId(id);
  var a = el('span', 'av', m ? inicial(m.nome) : '–');
  a.style.background = m ? corDe(id) : '#8E96B5';
  a.title = m ? m.nome + (id === meuId() ? ' (eu)' : '') : 'Ex-participante';
  return a;
}

/* projetos de verdade; "Sem projeto" só aparece se ainda tiver tarefas antigas */
function idsOrdenados(){
  var ids = Object.keys(projEsp).filter(function(i){ return i !== 'avulsas'; }).sort(function(a, b){
    return String(projEsp[a].dados.nome || '').localeCompare(String(projEsp[b].dados.nome || ''));
  });
  if (projEsp.avulsas && projEsp.avulsas.dados.tarefas.length) ids.unshift('avulsas');
  return ids;
}

function minha(t){
  return t.responsaveis.indexOf(meuId()) >= 0;
}

function ordenarPorData(l){
  return l.slice().sort(function(a, b){
    return String(a.criadoEm || '').localeCompare(String(b.criadoEm || ''));
  });
}

/* ---------- menus flutuantes ---------- */

function fecharMenu(){
  if (menuAberto){
    menuAberto.remove();
    menuAberto = null;
  }
}

function abrirMenu(ancora, itens){
  fecharMenu();
  var m = document.createElement('div');
  m.className = 'pop';
  itens.forEach(function(it){
    if (it.sep){ m.appendChild(document.createElement('hr')); return; }
    if (it.peca){ m.appendChild(it.peca); return; }
    var b = document.createElement('button');
    b.type = 'button';
    if (it.perigo) b.className = 'perigo';
    if (it.cor){
      var av = document.createElement('span');
      av.className = 'pop-av';
      av.style.background = it.cor;
      av.textContent = it.inicial || '';
      b.appendChild(av);
    }
    var t = document.createElement('span');
    t.textContent = it.rot;
    b.appendChild(t);
    if (it.marcado){
      var ok = document.createElement('span');
      ok.className = 'pop-ok';
      ok.textContent = '✓';
      b.appendChild(ok);
    }
    b.addEventListener('click', function(e){
      e.stopPropagation();
      fecharMenu();
      it.aoClicar();
    });
    m.appendChild(b);
  });
  document.body.appendChild(m);

  var r = ancora.getBoundingClientRect();
  var larg = m.offsetWidth || 240;
  var maxEsq = window.scrollX + document.documentElement.clientWidth - larg - 10;
  /* sem espaço embaixo, abre para cima */
  var alt = m.offsetHeight, barra = document.documentElement.clientWidth < 900 ? 84 : 8, sobe = r.bottom + alt + 12 > window.innerHeight - barra && r.top > alt + 12;
  m.style.top = (window.scrollY + (sobe ? r.top - alt - 6 : r.bottom + 6)) + 'px';
  m.style.left = Math.max(10, Math.min(r.left + window.scrollX, maxEsq)) + 'px';
  menuAberto = m;
}

document.addEventListener('click', function(e){
  if (menuAberto && !menuAberto.contains(e.target)) fecharMenu();
});
document.addEventListener('keydown', function(e){
  if (e.key === 'Escape') fecharMenu();
});

/* ---------- texto formatado (negrito, itálico, listas...) ---------- */

var TAGS_OK = { B:1, STRONG:1, I:1, EM:1, U:1, S:1, STRIKE:1, DEL:1, UL:1, OL:1, LI:1, BR:1, P:1, DIV:1 };
var TAGS_FORA = { SCRIPT:1, STYLE:1, IFRAME:1, OBJECT:1, EMBED:1, LINK:1, META:1, SVG:1, MATH:1, TEMPLATE:1, NOSCRIPT:1 };

/* só entram etiquetas de formatação; nenhum atributo passa */
function limparHtml(html){
  var doc = new DOMParser().parseFromString('<body>' + String(html || '') + '</body>', 'text/html');
  var saida = document.createElement('div');
  function copiar(origem, destino){
    origem.childNodes.forEach(function(n){
      if (n.nodeType === 3){
        destino.appendChild(document.createTextNode(n.nodeValue));
        return;
      }
      if (n.nodeType !== 1) return;
      var tag = String(n.tagName).toUpperCase();
      if (TAGS_FORA[tag]) return;
      if (TAGS_OK[tag]){
        var novo = document.createElement(tag.toLowerCase());
        copiar(n, novo);
        destino.appendChild(novo);
      } else {
        copiar(n, destino);
      }
    });
  }
  copiar(doc.body, saida);
  return saida.innerHTML;
}

function paraHtml(v){
  v = String(v || '');
  if (v.indexOf('<') < 0){
    return v.replace(/&/g, '&amp;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');
  }
  return limparHtml(v);
}

/* texto escrito em campo simples: um "<" digitado continua sendo só um sinal, não vira marcação */
function textoSimples(v){ v = String(v || '').trim(); return v.indexOf('<') < 0 ? v : '<div>' + v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>') + '</div>'; }

function textoDoHtml(h){
  var d = document.createElement('div');
  d.innerHTML = limparHtml(h);
  return (d.textContent || '').trim();
}

function criarEditorRico(host, ph){
  host.innerHTML = '';
  host.classList.add('rico');

  var barra = el('div', 'rico-barra');
  var area = el('div', 'rico-area');
  area.setAttribute('contenteditable', 'true');
  area.setAttribute('data-ph', ph || '');

  var defs = [
    ['B', 'bold', 'Negrito'],
    ['I', 'italic', 'Itálico'],
    ['U', 'underline', 'Sublinhado'],
    ['S', 'strikeThrough', 'Tachado'],
    ['•', 'insertUnorderedList', 'Marcadores'],
    ['1.', 'insertOrderedList', 'Numeração'],
    ['⌫', 'removeFormat', 'Limpar formatação']
  ];
  var botoes = [];

  function marcar(){
    botoes.forEach(function(p){
      var ativo = false;
      try { ativo = document.queryCommandState(p[1]); } catch(e){}
      if (p[1] === 'removeFormat') ativo = false;
      p[0].classList.toggle('on', !!ativo);
    });
  }

  defs.forEach(function(d){
    var b = el('button', 'rico-btn', d[0]);
    b.type = 'button';
    b.title = d[2];
    b.setAttribute('aria-label', d[2]);
    if (d[1] === 'italic') b.style.fontStyle = 'italic';
    if (d[1] === 'underline') b.style.textDecoration = 'underline';
    if (d[1] === 'strikeThrough') b.style.textDecoration = 'line-through';
    b.addEventListener('pointerdown', function(e){
      e.preventDefault();
      area.focus();
      try { document.execCommand('styleWithCSS', false, false); } catch(x){}
      document.execCommand(d[1], false, null);
      marcar();
    });
    barra.appendChild(b);
    botoes.push([b, d[1]]);
  });

  ['keyup', 'mouseup', 'touchend', 'focus'].forEach(function(ev){
    area.addEventListener(ev, marcar);
  });

  /* colar sempre como texto simples */
  area.addEventListener('paste', function(e){
    e.preventDefault();
    var t = (e.clipboardData || window.clipboardData).getData('text/plain');
    document.execCommand('insertText', false, t);
  });

  host.appendChild(barra);
  host.appendChild(area);

  return {
    definir: function(v){ area.innerHTML = paraHtml(v); marcar(); },
    obter: function(){
      var h = limparHtml(area.innerHTML);
      return textoDoHtml(h) ? h : '';
    },
    foco: function(){ area.focus(); }
  };
}

/* ---------- início do compartilhado, espaços e projetos avulsos ---------- */

async function carregarEspacos(){
  if (!$('espPainel')) return;
  try {
    var r = await apiBruta('');
    if (!r.j.ok) throw new Error(r.j.erro || 'Não foi possível carregar o compartilhado.');
    espacos = r.j.espacos || [];
    if (espacoAtual && !espacoSelecionado()){
      limparEstadoEspaco();
    }
    renderEsp();
    if (!espNaHub && espacoAtual) await abrirEspaco();
  } catch(e){
    msgEspaco(e.message, true);
  }
}

function limparEstadoEspaco(){
  esconder('modalPessoas');
  esconder('modalConvite');
  esconder('modalTarefaEsp');
  projEspAberto = null;
  espacoAtual = null;
  espNaHub = true;
  projEsp = {};
  espMembros = [];
  espCarregado = false;
  espDoCache = null;
  compAberto = null;
}

function irHub(){
  limparEstadoEspaco();
  renderEsp();
  carregarEspacos();
}

async function entrarEspaco(id){
  espacoAtual = id;
  espNaHub = false;
  projEspAberto = null;
  abaProj = 'quadro';
  projEsp = {};
  espMembros = [];
  espCarregado = false;
  espDoCache = null;
  renderEsp();
  await abrirEspaco();
}

function mesmoEspacoDaSessao(id, sessao){
  return ambiente === 'compartilhado' && !espNaHub && espacoAtual === id && tokenAtual() === sessao;
}

async function abrirEspaco(){
  var esp = espacoSelecionado();
  if (!esp) return;
  var sessao = tokenAtual();
  await carregarMembros();
  if (mesmoEspacoDaSessao(esp.id, sessao)) await carregarProjetosEsp(true);
}

/* projeto avulso: o mesmo cartão dos outros projetos. Equipe: na cor do ambiente dela */
function corDoAvulso(e){
  var l = coresLembradas(); return distribuirCores(espacos.filter(function(x){ return x.tipo === 'projeto'; }).map(function(x){ return { id: x.id, cor: x.cartao && x.cartao.cor || l[x.id] }; }))[e.id];
}
function cardEspaco(e){
  var c = el('button', 'proj-card'), topo = el('div', 'pc-topo'), tx = el('div', 'pc-tx'), dono = e.papel === 'dono', r = e.cartao;
  c.type = 'button'; tx.appendChild(el('span', 'pc-nome', e.nome));
  if (e.tipo === 'projeto'){
    vestirCor(c, corDoAvulso(e)); topo.appendChild(tx); c.appendChild(topo);
    if (r) desenharCartao(c, { total: r.total, feitas: r.feitas, proxima: r.proxima && { texto: r.proxima.texto, dia: NFCalculo.num(r.proxima.prazo) } });
    if (r && r.estado !== 'ativo'){ c.classList.add('nf-fora'); c.querySelector('.pc-sub').textContent = r.estado === 'pausado' ? 'Pausado' : 'Encerrado'; c.querySelector('.pc-pe').remove(); }
    if (!dono) topo.after(el('div', 'pc-pessoas', 'Você foi convidado'));
  } else {
    var av = el('span', 'pc-av'), pe = el('div', 'pc-pe'), cor = corDoEspaco(e.id), claro = luz(cor) > 0.179;
    c.classList.add('pc-espaco'); if (claro) c.classList.add('pc-claro'); av.appendChild(iconeCartao('gente'));
    c.style.setProperty('--pc', cor); c.style.setProperty('--pc2', 'color-mix(in srgb,' + cor + ' 74%,' + (claro ? '#fff' : '#000') + ')');
    tx.appendChild(el('span', 'pc-sub', dono ? 'Criado por você' : 'Você foi convidado')); topo.append(av, tx);
    pe.appendChild(el('span', 'pc-prox pc-so', 'Quem está aqui vê todos os projetos')); c.append(topo, pe);
  }
  c.addEventListener('click', function(){ entrarEspaco(e.id); });
  return c;
}

function cardNovo(texto, aoClicar){
  var c = el('button', 'proj-card nova', texto);
  c.type = 'button';
  c.addEventListener('click', aoClicar);
  return c;
}

function renderHub(){
  var ge = $('hubEspacos');
  var gp = $('hubProjetos');
  ge.innerHTML = '';
  gp.innerHTML = '';
  espacos.filter(function(e){ return e.tipo !== 'projeto'; }).forEach(function(e){ ge.appendChild(cardEspaco(e)); });
  espacos.filter(function(e){ return e.tipo === 'projeto'; }).forEach(function(e){ gp.appendChild(cardEspaco(e)); });
  ge.appendChild(cardNovo('＋ Novo espaço', function(){ $('btnHubEsp').click(); }));
  gp.appendChild(cardNovo('＋ Novo projeto avulso', function(){ $('btnHubProj').click(); }));
}

function renderCabecalho(){
  var esp = espacoSelecionado();
  if (!esp) return;
  var avulso = esp.tipo === 'projeto';
  $('espNomeAtual').textContent = esp.nome;
  $('espAvatar').textContent = inicial(esp.nome);
  $('espPapel').textContent = avulso ? 'PROJETO AVULSO' : (esp.papel === 'dono' ? 'ESPAÇO · DONO' : 'ESPAÇO · CONVIDADO');
  $('btnNovoProjEsp').classList.toggle('oculto', avulso);
}

function menuEspacos(){
  var itens = [];
  var avulso = ehAvulso();
  if (!avulso){
    espacos.filter(function(e){ return e.tipo !== 'projeto'; }).forEach(function(e){
      itens.push({
        rot: e.nome + (e.papel === 'dono' ? '' : ' · convidado'),
        cor: e.tipo === 'projeto' ? corDe(e.id) : corDoEspaco(e.id),
        inicial: inicial(e.nome),
        marcado: e.id === espacoAtual,
        aoClicar: function(){ if (e.id !== espacoAtual) entrarEspaco(e.id); }
      });
    });
    itens.push({ sep: true });
  }
  itens.push({ rot: '⌂ Início dos Espaços', aoClicar: irHub });
  if (!avulso){
    itens.push({
      rot: '＋ Novo espaço',
      aoClicar: function(){ $('btnHubEsp').click(); }
    });
  }
  if (souDono()){
    itens.push({ rot: avulso ? '🗑 Excluir este projeto' : '🗑 Excluir este espaço', perigo: true,
      aoClicar: avulso ? excluirAvulso : excluirEspaco });
  } else if (espacoSelecionado()){
    itens.push({ rot: avulso ? 'Sair deste projeto' : 'Sair deste espaço', perigo: true, aoClicar: sairDoEspaco });
  }
  return itens;
}

async function criarEspaco(nome){
  try {
    var r = await apiBruta('', 'POST', { nome: nome });
    if (!r.j.ok) throw new Error(r.j.erro || 'Não foi possível criar o espaço.');
    toast('Espaço criado.', false);
    await carregarEspacos();
    await entrarEspaco(r.j.espaco.id);
  } catch(e){
    msgEspaco(e.message, true);
  }
}

/* projeto avulso: um espaço de um único projeto, escondido atrás de um cartão */
async function criarAvulso(nome, objetivo, cor){
  try {
    var r = await apiBruta('', 'POST', { nome: nome, tipo: 'projeto' });
    if (!r.j.ok) throw new Error(r.j.erro || 'Não foi possível criar o projeto.');
    var eid = r.j.espaco.id;
    var pid = novoId('pj');
    var d = { id: pid, nome: nome, objetivo: objetivo || '', cor: cor || sugerirCor(), criadoPor: meuId(), atualizadoEm: agora(), tarefas: [], removidas: [] };
    var r2 = await apiBruta('/projetos', 'POST', {
      espaco_id: eid, projeto_id: pid, conteudo: JSON.stringify(d), versao: 0
    });
    if (!r2.j.ok){
      await apiBruta('/excluir', 'POST', { espaco_id: eid });
      throw new Error(r2.j.erro || 'Não foi possível criar o projeto.');
    }
    toast('Projeto criado.', false);
    await carregarEspacos();
    await entrarEspaco(eid);
  } catch(e){
    msgEspaco(e.message, true);
  }
}

async function excluirEspaco(){
  var esp = espacoSelecionado();
  if (!esp || esp.papel !== 'dono') return;
  var digitado = prompt(
    'Isto apaga o espaço "' + esp.nome + '", todos os projetos e todas as tarefas, para TODOS os participantes.\n\n' +
    'Para confirmar, digite o nome do espaço:'
  );
  if (digitado === null) return;
  if (digitado.trim() !== esp.nome.trim()){
    toast('O nome não confere. Nada foi excluído.', true);
    return;
  }
  try {
    var r = await apiBruta('/excluir', 'POST', { espaco_id: esp.id });
    if (!r.j.ok) throw new Error(r.j.erro || 'Não foi possível excluir o espaço.');
    limparEstadoEspaco();
    toast('Espaço "' + esp.nome + '" excluído.', false);
    await carregarEspacos();
  } catch(e){
    msgEspaco(e.message, true);
  }
}

async function excluirAvulso(){
  var esp = espacoSelecionado();
  if (!esp || esp.papel !== 'dono') return;
  if (!confirm('Excluir o projeto "' + esp.nome + '" e todas as tarefas dele, para todos os participantes?')) return;
  try {
    var r = await apiBruta('/excluir', 'POST', { espaco_id: esp.id });
    if (!r.j.ok) throw new Error(r.j.erro || 'Não foi possível excluir o projeto.');
    limparEstadoEspaco();
    toast('Projeto "' + esp.nome + '" excluído.', false);
    await carregarEspacos();
  } catch(e){
    msgEspaco(e.message, true);
  }
}

async function sairDoEspaco(){
  var esp = espacoSelecionado();
  if (!esp || !confirm('Sair de "' + esp.nome + '"?')) return;
  try {
    var r = await apiBruta('/remover', 'POST', { espaco_id: esp.id });
    if (!r.j.ok) throw new Error(r.j.erro || 'Não foi possível sair.');
    limparEstadoEspaco();
    await carregarEspacos();
  } catch(e){
    msgEspaco(e.message, true);
  }
}

/* ---------- pessoas e convites ---------- */

async function carregarMembros(){
  var esp = espacoSelecionado();
  if (!esp) return;
  try {
    var r = await apiBruta('/membros?id=' + encodeURIComponent(esp.id));
    if (!r.j.ok) throw new Error(r.j.erro || 'Não foi possível carregar as pessoas.');
    espMembros = r.j.membros || [];
    renderEsp();
  } catch(e){
    msgEspaco(e.message, true);
  }
}

function renderPilhaTopo(){
  var p = $('espPilha');
  p.innerHTML = '';
  var ids = espMembros.map(function(m){ return m.id; });
  $('qtdPessoas').textContent = ids.length;
  ids.slice(0, 4).forEach(function(id){ p.appendChild(avatar(id)); });
  if (ids.length > 4) p.appendChild(el('span', 'av mais', '+' + (ids.length - 4)));
}

function linhaPessoa(m, rotulo, acao){
  var linha = el('div', 'arq');
  var info = el('div', 'arq-info');
  info.appendChild(el('b', null, m.nome + (rotulo ? ' · ' + rotulo : '') + (m.id === meuId() ? ' (eu)' : '')));
  if (m.email) info.appendChild(el('small', null, m.email));
  linha.appendChild(info);
  if (acao) linha.appendChild(botao(acao[0], 'b-cinza', acao[1]));
  return linha;
}

function abrirPessoas(){
  $('msgPessoas').classList.add('oculto');
  renderPessoas();
  mostrar('modalPessoas');
}

function renderPessoas(){
  var box = $('listaPessoas');
  box.innerHTML = '';
  var esp = espacoSelecionado();
  if (!esp) return;
  var avulso = esp.tipo === 'projeto';

  $('pessoasRotulo').textContent = avulso ? 'PROJETO AVULSO' : 'ESPAÇO';
  $('pessoasTitulo').textContent = esp.nome;
  $('btnAbrirConvite').classList.toggle('oculto', !souDono());
  $('btnSairEspaco').classList.toggle('oculto', souDono());
  $('btnSairEspaco').textContent = avulso ? 'Sair deste projeto' : 'Sair deste espaço';

  var cab = el('div', 'sec-pessoas');
  cab.appendChild(document.createTextNode('Participantes '));
  cab.appendChild(el('small', null, avulso ? '(veem só este projeto)' : '(veem todos os projetos do espaço)'));
  box.appendChild(cab);

  espMembros.forEach(function(m){
    var acao = (souDono() && m.papel !== 'dono') ? ['Remover', function(){ removerPessoa(m); }] : null;
    box.appendChild(linhaPessoa(m, m.papel === 'dono' ? 'dono' : '', acao));
  });
  if (!espMembros.length) box.appendChild(el('div', 'vazio', 'Ninguém além de você.'));
}

function abrirConvite(){
  $('inConvite').value = '';
  $('msgConvite').classList.add('oculto');
  $('cvDica').textContent = ehAvulso()
    ? 'A pessoa vê só este projeto. Os seus outros espaços e projetos continuam privados.'
    : 'A pessoa vê todos os projetos do espaço, inclusive os que você criar depois.';
  mostrar('modalConvite');
  setTimeout(function(){ $('inConvite').focus(); }, 150);
}

async function enviarConvite(){
  var esp = espacoSelecionado();
  var email = $('inConvite').value.trim().toLowerCase();
  if (!esp || !email){ msgEspaco('Digite o e-mail da pessoa.', true); return; }
  try {
    var r = await apiBruta('/convidar', 'POST', { espaco_id: esp.id, email: email });
    if (!r.j.ok) throw new Error(r.j.erro || 'Não foi possível convidar.');
    esconder('modalConvite');
    await carregarMembros();
    renderPessoas();
    msgEspaco(r.j.membro.nome + ' entrou ' + (esp.tipo === 'projeto' ? 'no projeto.' : 'no espaço.'), false);
  } catch(e){
    msgEspaco(e.message, true);
  }
}

async function removerPessoa(m){
  var esp = espacoSelecionado();
  if (!esp || !confirm('Remover ' + m.nome + '?')) return;
  try {
    var r = await apiBruta('/remover', 'POST', { espaco_id: esp.id, usuario_id: m.id });
    if (!r.j.ok) throw new Error(r.j.erro || 'Não foi possível remover.');
    await carregarMembros();
    renderPessoas();
  } catch(e){
    msgEspaco(e.message, true);
  }
}
  /* ---------- carregar e gravar projetos ---------- */

async function carregarProjetosEsp(silencioso){
  var esp = espacoSelecionado();
  if (!esp || gravacoesPendentes.has(esp.id)) return;
  var sessao = tokenAtual(), conjunto = projEsp;
  try {
    var r = await apiBruta('/projetos?id=' + encodeURIComponent(esp.id));
    if (!mesmoEspacoDaSessao(esp.id, sessao) || projEsp !== conjunto || gravacoesPendentes.has(esp.id)) return;
    if (!r.j.ok) throw new Error(r.j.erro || 'Não foi possível carregar os projetos.');
    var lista = r.j.projetos || [];
    if (espCarregado && espDoCache === esp.id && lista.length === Object.keys(conjunto).length &&
      lista.every(function(p){ return conjunto[p.id] && conjunto[p.id].versao === p.versao; })) return;
    var novo = {};
    lista.forEach(function(p){
      try { novo[p.id] = { versao: p.versao, dados: normalizarProj(JSON.parse(p.conteudo)) }; } catch(e){}
    });
    projEsp = novo;
    espDoCache = esp.id;
    espCarregado = true;
    if (projEspAberto && !projEsp[projEspAberto]) projEspAberto = null;
    if (esp.tipo === 'projeto' && !projEspAberto){
      var unico = idsOrdenados()[0];
      if (unico) abrirProjEsp(unico, 'quadro');
    }
    renderEsp();
    if (!silencioso) statusEsp('☁️ Atualizado');
  } catch(e){
    if (!silencioso && mesmoEspacoDaSessao(esp.id, sessao)) msgEspaco(e.message, true);
  }
}

/* junta as alterações de duas pessoas, tarefa por tarefa */
function mesclarProjEsp(a, b){
  var base = ((a.atualizadoEm || '') >= (b.atualizadoEm || '')) ? a : b;
  var rem = {};
  (a.removidas || []).concat(b.removidas || []).forEach(function(id){ rem[id] = true; });
  var mapa = {};
  (b.tarefas || []).concat(a.tarefas || []).forEach(function(t){
    if (rem[t.id]) return;
    var atual = mapa[t.id];
    if (!atual || (t.atualizadoEm || '') >= (atual.atualizadoEm || '')) mapa[t.id] = t;
  });
  return {
    id: a.id,
    swot: mesclarSwot(a.swot, b.swot),
    nome: base.nome,
    objetivo: base.objetivo,
    criadoPor: a.criadoPor || b.criadoPor,
    atualizadoEm: base.atualizadoEm,
    removidas: Object.keys(rem),
    tarefas: Object.keys(mapa).map(function(k){ return mapa[k]; })
  };
}

async function salvarProjEsp(id, contexto, tentativa){
  if (tokenAtual() !== contexto.sessao) return;
  var reg = contexto.reg;
  var esp = contexto.esp;
  var r = await apiBruta('/projetos', 'POST', {
    espaco_id: esp.id,
    projeto_id: id,
    conteudo: JSON.stringify(reg.dados),
    versao: reg.versao
  });
  if (r.j.ok){
    reg.versao = r.j.versao;
    return;
  }
  if (r.status === 409){
    if (!r.j.conteudo){
      if (contexto.conjunto[id] === reg) delete contexto.conjunto[id];
      throw new Error('Este projeto foi excluído ou movido por outra pessoa.');
    }
    if ((tentativa || 0) >= 3) throw new Error('Muitas alterações ao mesmo tempo. Tente de novo.');
    reg.dados = mesclarProjEsp(reg.dados, normalizarProj(JSON.parse(r.j.conteudo)));
    reg.versao = r.j.versao;
    return salvarProjEsp(id, contexto, tentativa + 1);
  }
  throw new Error(r.j.erro || 'Não foi possível salvar.');
}

function gravarProjEsp(id){
  var esp = espacoSelecionado(), reg = projEsp[id];
  if (!esp || !reg) return;
  var contexto = {esp:esp, reg:reg, conjunto:projEsp, sessao:tokenAtual()};
  var chave = JSON.stringify([contexto.sessao, esp.id, id]);
  function visivel(){
    return mesmoEspacoDaSessao(esp.id, contexto.sessao);
  }
  gravacoesPendentes.set(esp.id, (gravacoesPendentes.get(esp.id) || 0) + 1);
  statusEsp('☁️ Salvando...');
  var fila = (filaGravacao.get(chave) || Promise.resolve())
    .then(function(){ return salvarProjEsp(id, contexto, 0); })
    .then(
      function(){ if (visivel()) statusEsp('☁️ Salvo'); },
      function(e){
        toast(e.message, true);
        if (visivel()) statusEsp('⚠️ Não salvo');
      }
    )
    .finally(function(){
      if (filaGravacao.get(chave) === fila) filaGravacao.delete(chave);
      var qtd = gravacoesPendentes.get(esp.id) - 1;
      if (qtd) gravacoesPendentes.set(esp.id, qtd);
      else gravacoesPendentes.delete(esp.id);
      if (!visivel()) return;
      if (contexto.conjunto === projEsp && projEspAberto && !projEsp[projEspAberto]) projEspAberto = null;
      if (!qtd && contexto.conjunto !== projEsp) carregarProjetosEsp(true);
      else renderEsp();
    });
  filaGravacao.set(chave, fila);
}

/* ---------- tela: início, lista de projetos OU um projeto aberto ---------- */

function renderEsp(){
  if (usuario && visualAplicado !== chaveVisual()) aplicarConfig();
  var hub = espNaHub;
  $('espHub').classList.toggle('oculto', !hub);
  $('espPainel').classList.toggle('oculto', hub);
  if (hub){ renderHub(); return; }

  renderCabecalho();
  renderPilhaTopo();
  var avulso = ehAvulso();
  var aberto = !!(projEspAberto && projEsp[projEspAberto]);
  $('espHome').classList.toggle('oculto', aberto || avulso);
  $('espProjeto').classList.toggle('oculto', !aberto);
  $('btnVoltarProj').classList.toggle('oculto', avulso);
  statusEsp(!espCarregado ? 'Carregando...' : $('statusEsp').textContent);
  if (aberto) renderProjeto();
  else if (!avulso) renderHome();
}

/* ---------- cor de cada projeto ----------
   A pessoa escolhe na criação, no menu do cartão ou em Detalhes. Sem escolha, cada projeto recebe uma cor fixa,
   diferente das vizinhas. A escolha de um projeto nunca muda a cor de outro. */
var CORES_PROJETO = [
  ['azul', 'Azul', '#2468C9', '#174A92'], ['laranja', 'Laranja', '#B9510A', '#803703'], ['petroleo', 'Petróleo', '#0B7A75', '#075450'], ['violeta', 'Violeta', '#7C4DCE', '#563094'], ['verde', 'Verde', '#25804F', '#17583A'],
  ['terracota', 'Terracota', '#A6553A', '#743520'], ['rosa', 'Rosa', '#C4365E', '#8C1D40'], ['indigo', 'Índigo', '#5B5BD6', '#3B3A9E'], ['ameixa', 'Ameixa', '#8E3B6E', '#64264C'], ['grafite', 'Grafite', '#3F5368', '#28384A']
];
function acharCorProjeto(id){ return CORES_PROJETO.findIndex(function(c){ return c[0] === id; }); }
function distribuirCores(lista){
  var r = {}, usada = {}, n = CORES_PROJETO.length;
  lista.slice().sort(function(a, b){ return String(a.criadoEm || a.id).localeCompare(String(b.criadoEm || b.id)); }).forEach(function(p){
    var h = 0, k = 0, i, id = String(p.id), minha = acharCorProjeto(p.cor);
    for (var j = 0; j < id.length; j++) h = (h * 31 + id.charCodeAt(j)) >>> 0;
    for (i = h % n; usada[i] && k < n; k++) i = (i + 1) % n;
    usada[i] = 1; r[p.id] = minha >= 0 ? minha : i;
  });
  return r;
}
/* projetos que aparecem juntos na tela: os do ambiente ou os da equipe aberta */
function projetosVizinhos(){
  if (modoLocal()) return projetosDoTipo(ambiente);
  if (espNaHub) return espacos.filter(function(e){ return e.tipo === 'projeto'; });
  return Object.keys(projEsp).filter(function(id){ return id !== 'avulsas'; }).map(function(id){ var d = projEsp[id].dados; return { id: id, cor: d.cor, criadoEm: d.criadoEm }; });
}
function projetosDoTipo(tipo){
  return (nfDadosCompletos ? nfDadosCompletos.projetos : dados.projetos || []).filter(function(p){ return (p.tipo || 'pessoal') === tipo; });
}
/* cor do projeto em qualquer tela, como a agenda; vazio quando ele não está carregado neste aparelho */
function corDoProjeto(id){
  var p = (nfDadosCompletos ? nfDadosCompletos.projetos : dados.projetos || []).find(function(x){ return x.id === id; }), l = p ? projetosDoTipo(p.tipo || 'pessoal') : !modoLocal() && projEsp[id] ? projetosVizinhos() : null, i = l ? distribuirCores(l)[id] : acharCorProjeto(coresLembradas()[id]);
  return i >= 0 ? CORES_PROJETO[i][2] : '';
}
/* a equipe só é carregada quando aberta: a cor dela fica lembrada neste aparelho para a agenda usar a mesma */
function coresLembradas(){ try { return JSON.parse(localStorage.getItem('nowfind_cores_cartoes') || '{}') || {}; } catch(e){ return {}; } }
function lembrarCores(mapa){
  var m = coresLembradas(), mudou = false; Object.keys(mapa).forEach(function(id){ var c = CORES_PROJETO[mapa[id]][0]; if (m[id] !== c){ m[id] = c; mudou = true; } });
  if (mudou) try { localStorage.setItem('nowfind_cores_cartoes', JSON.stringify(m)); } catch(e){}
}
/* cor sugerida para um projeto novo: a que menos aparece na tela */
function sugerirCor(tipo){
  var m = distribuirCores(tipo ? projetosDoTipo(tipo) : projetosVizinhos()), uso = CORES_PROJETO.map(function(){ return 0; }); Object.keys(m).forEach(function(k){ uso[m[k]]++; });
  return CORES_PROJETO[uso.indexOf(Math.min.apply(null, uso))][0];
}
function vestirCor(e, i){ var c = CORES_PROJETO[i] || CORES_PROJETO[0]; e.style.setProperty('--pc', c[2]); e.style.setProperty('--pc2', c[3]); return e; }
/* fileira de cores para escolher; a escolhida fica em .valor */
function escolhaDeCor(atual, aoMudar){
  var g = el('div', 'pc-cores'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Cor do projeto'); g.valor = atual;
  CORES_PROJETO.forEach(function(c, i){
    var b = vestirCor(el('button', 'pc-cor'), i); b.type = 'button'; b.title = c[1]; b.setAttribute('aria-label', c[1]); b.setAttribute('aria-pressed', String(c[0] === atual)); b.appendChild(iconeCartao('ok'));
    b.onclick = function(ev){ ev.stopPropagation(); g.valor = c[0]; [].forEach.call(g.children, function(x){ x.setAttribute('aria-pressed', String(x === b)); }); if (aoMudar) aoMudar(c[0]); }; g.appendChild(b);
  });
  return g;
}

/* ---------- peças dos cartões ---------- */
var ICONE_CARTAO = {
  pasta: '<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.3h7a2 2 0 0 1 2 2v7.7a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>', relogio: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  dia: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/>', prioridade: '<path d="M6 21V4.5M6 5h11l-2.2 3.8L17 13H6"/>', ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  repete: '<path d="M4 11a7 7 0 0 1 12-4.5L19 9M19 4v5h-5M20 13a7 7 0 0 1-12 4.5L5 15M5 20v-5h5"/>', lista: '<path d="M4 7l1.8 1.8L9 5.6M4 16l1.8 1.8L9 14.6M12.5 7.5H20M12.5 16.5H20"/>', nota: '<path d="M5 6.5h14M5 12h14M5 17.5h8"/>', seta: '<path d="M9 6l6 6-6 6"/>',
  lupa: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>', atento: '<path d="M12 4.5l8.5 15h-17zM12 10v4M12 16.9v.1"/>', mais: '<path d="M12 5.5v.01M12 12v.01M12 18.5v.01"/>',
  gente: '<circle cx="9" cy="8.5" r="3.4"/><path d="M2.8 19.5c.5-3.6 3-5.6 6.2-5.6s5.7 2 6.2 5.6M15.5 5.3a3.4 3.4 0 0 1 0 6.4M17.5 14.3c2.1.7 3.4 2.5 3.7 5.2"/>'
};
function iconeCartao(n){ var s = el('span', 'pc-ic'); s.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONE_CARTAO[n] + '</svg>'; return s; }
function comIcone(tag, classe, icone, texto){ var e = el(tag, classe); e.append(iconeCartao(icone), texto); return e; }
/* a data como se fala: venceu ontem, hoje, amanhã ou o dia */
function diaFalado(d){
  var h = NFCalculo.hojeN(); return d === h ? 'Hoje' : d === h + 1 ? 'Amanhã' : d === h - 1 ? 'Venceu ontem' : d < h ? 'Venceu ' + NFCalculo.br(d) : NFCalculo.br(d);
}
function etiquetaDia(d){ var h = NFCalculo.hojeN(); return comIcone('time', 'pc-dia' + (d < h ? ' tarde' : d === h ? ' hoje' : ''), 'dia', diaFalado(d)); }
function gente(ids, max){
  var p = el('span', 'pc-gente'); ids.slice(0, max).forEach(function(id){ p.appendChild(avatar(id)); });
  if (ids.length > max){ var m = el('span', 'av mais', '+' + (ids.length - max)); m.title = ids.slice(max).map(nomeCurto).join(', '); p.appendChild(m); }
  return p;
}
function anel(pct){
  var s = el('span', 'pc-anel'), c = 2 * Math.PI * 21;
  s.innerHTML = '<svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="21"/>' + (pct ? '<circle class="v" cx="26" cy="26" r="21" stroke-dasharray="' + (c * pct / 100) + ' ' + c + '"/>' : '') + '</svg>';
  var b = el('b', null, String(pct)); b.appendChild(el('i', null, '%')); s.appendChild(b); return s;
}
/* cartão na cor do projeto: nome, quanto já está pronto e o que vem a seguir */
function corpoDoCartao(c, ts){
  var C = NFCalculo, ab = ts.filter(function(t){ return !C.feita(t); }), ef = NFEficacia.resumo(ts);
  var px = ab.sort(function(a, b){ var x = C.fim(a), y = C.fim(b); return (x == null ? 1e9 : x) - (y == null ? 1e9 : y) || (b.status === 'andamento') - (a.status === 'andamento'); })[0];
  desenharCartao(c, { total: ts.length, feitas: ts.length - ab.length, proxima: px && { texto: px.texto, dia: C.fim(px) }, nao: ef.nao, falta: ef.falta });
}
function desenharCartao(c, r){
  var topo = c.querySelector('.pc-topo'), pe = el('div', 'pc-pe'), n = el('span', 'pc-prox'), px = r.proxima;
  topo.querySelector('.pc-tx').appendChild(el('span', 'pc-sub', !r.total ? 'Sem tarefas ainda' : r.feitas === r.total ? 'Tudo pronto' : r.feitas + ' de ' + r.total + (r.total === 1 ? ' pronta' : ' prontas')));
  topo.appendChild(anel(r.total ? Math.round(r.feitas / r.total * 100) : 0));
  if (px){ n.append(el('small', null, 'Próxima'), el('b', null, px.texto)); pe.appendChild(n); if (px.dia != null) pe.appendChild(etiquetaDia(px.dia)); }
  else { n.classList.add('pc-so'); n.textContent = !r.total ? 'Abra para criar a primeira tarefa' : r.nao ? (r.nao === 1 ? '1 tarefa não resolveu' : r.nao + ' tarefas não resolveram') : r.falta ? (r.falta === 1 ? 'Falta verificar a eficácia de 1' : 'Falta verificar a eficácia de ' + r.falta) : 'Nada pendente'; pe.appendChild(n); }
  c.appendChild(pe);
}

function renderHome(){
  var g = $('gradeProj');
  g.innerHTML = '';
  var mostrou = 0, cores = distribuirCores(projetosVizinhos());
  if (!modoLocal()) lembrarCores(cores);

  idsOrdenados().forEach(function(id){
    var d = projEsp[id].dados;
    var t = d.tarefas;
    var minhas = t.filter(minha).length;
    if (soMinhas && !minhas) return;
    mostrou++;

    var c = el('button', 'proj-card');
    c.type = 'button';
    c.dataset.pid = id;
    var topo = el('div', 'pc-topo');
    var tx = el('div', 'pc-tx');
    tx.appendChild(el('span', 'pc-nome', nomeProj(id, d)));
    topo.appendChild(tx);
    vestirCor(c, cores[id]); c.appendChild(topo);
    corpoDoCartao(c, t);
    if (!modoLocal()){
      var resp = [];
      t.forEach(function(x){ x.responsaveis.forEach(function(r){ if (resp.indexOf(r) < 0) resp.push(r); }); });
      if (resp.length){
        var rod = el('div', 'pc-pessoas'); rod.appendChild(gente(resp, 4));
        if (minhas) rod.appendChild(el('span', null, minhas === 1 ? '1 tarefa sua' : minhas + ' tarefas suas'));
        topo.after(rod);
      }
    }

    c.addEventListener('click', function(){ abrirProjEsp(id); });
    g.appendChild(c);
  });

  if (!mostrou){
    if (!espCarregado){
      g.appendChild(el('div', 'vazio', 'Carregando...'));
    } else if (soMinhas){
      g.appendChild(el('div', 'vazio', 'Nenhuma tarefa atribuída a você neste espaço.'));
    }
  }

  if (espCarregado && !soMinhas){
    g.appendChild(cardNovo('＋ Novo projeto', function(){ $('btnNovoProjEsp').click(); }));
  }
}

function abrirProjEsp(id, aba){
  if (!projEsp[id]) return;
  projEspAberto = id;
  mostrarAba(aba || 'quadro');
  window.scrollTo(0, 0);
}

function fecharProjEsp(){
  projEspAberto = null;
  renderEsp();
}

function mostrarAba(a){
  abaProj = a;
  ['quadro', 'lista', 'painel', 'detalhes'].forEach(function(x){
    $('aba-' + x).classList.toggle('oculto', x !== a);
  });
  document.querySelectorAll('#abasProj button[data-aba]').forEach(function(b){
    b.classList.toggle('sel', b.getAttribute('data-aba') === a);
  });
  if (a === 'detalhes') preencherDetalhes();
  renderEsp();
}

function renderProjeto(){
  var id = projEspAberto;
  $('notasProjeto').hidden = $('swotProjeto').hidden = id === 'avulsas';
  var reg = projEsp[id];
  if (!reg) return;
  var esp = espacoSelecionado();
  var tituloEspaco = esp ? (ehAvulso() ? 'PROJETO AVULSO' : esp.nome.toUpperCase()) : 'ESPAÇO';
  var tituloProjeto = nomeProj(id, reg.dados);
  if ($('projEspaco').textContent !== tituloEspaco) $('projEspaco').textContent = tituloEspaco;
  if ($('projTitulo').textContent !== tituloProjeto) $('projTitulo').textContent = tituloProjeto;
  if (abaProj === 'quadro') renderKanban();
  else if (abaProj === 'lista') renderListaProj();
  else if (abaProj === 'painel') renderPainelProj();
}

/* ---------- cartões ---------- */

function proximoStatus(s){
  var i = ordemStatus(s);
  return i < STATUS_ESP.length - 1 ? STATUS_ESP[i + 1] : null;
}

function cardTarefa(pid, t, mostrarStatus){
  var atras = atrasadaEsp(t), si = infoStatus(t.status), prox = proximoStatus(t.status), C = NFCalculo;
  var c = el('div', 'card-esp' + (atras ? ' atrasada' : ''));
  c.setAttribute('data-id', t.id);
  c.setAttribute('data-fase', t.status);
  if (prox){
    var av = el('button', 'ce-avancar'); av.appendChild(iconeCartao('seta'));
    av.type = 'button';
    av.title = 'Mover para: ' + prox[1]; av.setAttribute('aria-label', av.title);
    av.addEventListener('click', function(e){ e.stopPropagation(); moverTarefa(t.id, prox[0]); });
    c.appendChild(av);
  }
  c.appendChild(el('div', 'ce-titulo', t.texto));

  var rodape = el('div', 'ce-rodape');
  if (mostrarStatus) rodape.appendChild(el('span', 'ce-status', si[1]));
  if (prazoEsp(t.prazo) && !C.feita(t)) rodape.appendChild(etiquetaDia(C.num(t.prazo)));
  if (C.nomeRepete(t.repete) && !t.repetiu) rodape.appendChild(comIcone('span', 'ce-repete', 'repete', C.nomeRepete(t.repete)));
  if (textoDoHtml(t.descricao)){ var nota = iconeCartao('nota'); nota.classList.add('ce-nota'); nota.title = 'Tem anotação'; rodape.appendChild(nota); }
  if (!modoLocal() && t.responsaveis.length) rodape.appendChild(gente(t.responsaveis, 3));
  c.appendChild(rodape);

  c.addEventListener('click', function(){ abrirTarefaEsp(t.id, pid); });
  return c;
}

/* campo de adicionar tarefa: botão visível, Enter também funciona */
function compositor(pid){
  var caixa = el('div', 'add-caixa');
  var ghost = el('button', 'add-ghost', '＋ Adicionar tarefa');
  ghost.type = 'button';
  var form = el('div', 'add-form oculto');
  var inp = el('input', 'add-input');
  inp.type = 'text';
  inp.placeholder = 'Título da tarefa';
  inp.setAttribute('data-pid', pid);
  var acoes = el('div', 'add-acoes');
  var ok = el('button', 'add-ok', 'Adicionar');
  ok.type = 'button';
  var x = el('button', 'add-x', '✕');
  x.type = 'button';
  x.title = 'Cancelar';
  acoes.appendChild(ok);
  acoes.appendChild(x);
  form.appendChild(inp);
  form.appendChild(acoes);
  caixa.appendChild(ghost);
  caixa.appendChild(form);

  function abrir(){
    compAberto = pid;
    ghost.classList.add('oculto');
    form.classList.remove('oculto');
    inp.focus();
  }
  function fechar(){
    compAberto = null;
    inp.value = '';
    form.classList.add('oculto');
    ghost.classList.remove('oculto');
  }
  function enviar(){
    var v = inp.value.trim();
    if (!v){ inp.focus(); return; }
    inp.value = '';
    compAberto = pid;
    criarTarefaRapida(pid, v);
  }

  ghost.addEventListener('click', abrir);
  ok.addEventListener('click', enviar);
  x.addEventListener('click', fechar);
  inp.addEventListener('keydown', function(e){
    if (e.key === 'Enter'){ e.preventDefault(); enviar(); }
    if (e.key === 'Escape') fechar();
  });

  if (compAberto === pid){
    abrir();
    if (rascunhoAdd.pid === pid && rascunhoAdd.valor) inp.value = rascunhoAdd.valor;
    try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch(e){}
  }
  return caixa;
}

function guardarRascunho(){
  var at = document.activeElement;
  if (at && at.classList && at.classList.contains('add-input')){
    rascunhoAdd = { pid: at.getAttribute('data-pid'), valor: at.value };
  }
}

function devolverFoco(raiz){
  if (compAberto){
    var novo = raiz.querySelector('.add-input[data-pid="' + compAberto + '"]');
    if (novo){
      try { novo.focus(); novo.setSelectionRange(novo.value.length, novo.value.length); } catch(e){}
    }
  }
  rascunhoAdd = { pid: null, valor: '' };
}

/* quadro com uma coluna por status, como nos outros ambientes */
var COR_ETAPA = { afazer: '#5B6B86', andamento: '#FACC15', aguardando: '#F97316', realizado: '#15803D', validado: '#2563EB' };
function renderKanban(){
  var box = $('aba-quadro');
  var pid = projEspAberto;
  var reg = projEsp[pid];
  if (!box || !reg) return;
  var tarefas = reg.dados.tarefas;
  var assinatura = JSON.stringify([tokenAtual(), ambiente, espacoAtual, pid, soMinhas, STATUS_ESP,
    window.NFV?.config?.(pid), tarefas, espMembros, homeDataLocalISO(new Date())]);
  if (box.nfAssinatura === assinatura) return false;
  if (box.querySelector('.sortable-chosen')) return false;
  box.nfAssinatura = assinatura;
  guardarRascunho();
  var rolagem = box.scrollLeft;
  box.querySelectorAll('.cards-esp').forEach(function(area){ area.nfSortable?.destroy(); });
  var fragmento = document.createDocumentFragment();
  box.className = 'quadro-esp';
  var porFase = new Map();
  tarefas.forEach(function(t){
    if (soMinhas && !minha(t)) return;
    if (!porFase.has(t.status)) porFase.set(t.status, []);
    porFase.get(t.status).push(t);
  });

  STATUS_ESP.forEach(function(s){
    var tarefas = ordenarPorData(porFase.get(s[0]) || []);
    var col = el('div', 'col-esp');
    var topo = el('div', 'col-topo');
    var fase = COR_ETAPA[s[0]] || s[2]; col.style.setProperty('--fase', fase); col.style.setProperty('--fase-t', luz(fase) > 0.215 ? '#1B1200' : '#fff');
    topo.appendChild(el('span', 'col-nome', s[1]));
    topo.appendChild(el('span', 'col-n', String(tarefas.length)));
    col.appendChild(topo);

    var area = el('div', 'cards-esp');
    area.setAttribute('data-status', s[0]);
    tarefas.forEach(function(t){ area.appendChild(cardTarefa(pid, t, false)); });
    col.appendChild(area);

    if (s[0] === 'afazer') col.appendChild(compositor(pid));
    fragmento.appendChild(col);
  });

  box.replaceChildren(fragmento);
  box.scrollLeft = rolagem;
  ativarArrastar();
  devolverFoco(box);
  return true;
}

/* arrastar entre colunas (usa a biblioteca que o app já carrega) */
function ativarArrastar(){
  if (!window.Sortable) return;
  document.querySelectorAll('#aba-quadro .cards-esp').forEach(function(area){
    Sortable.create(area, {
      group: 'esp',
      animation: 150,
      delay: 180,
      delayOnTouchOnly: true,
      touchStartThreshold: 5,
      filter: 'button,input',
      preventOnFilter: false,
      ghostClass: 'sortable-ghost',
      onEnd: function(evt){
        var id = evt.item.getAttribute('data-id');
        var novo = evt.to.getAttribute('data-status');
        if (!id || !novo || novo === evt.from.getAttribute('data-status')) return;
        moverTarefa(id, novo);
      }
    });
  });
}

function moverTarefa(tid, status){
  var t = achaTarefa(projEspAberto, tid);
  if (!t) return;
  t.status = status;
  t.atualizadoEm = agora();
  renderEsp();
  gravarProjEsp(projEspAberto);
}

function renderListaProj(){
  var box = $('aba-lista');
  var pid = projEspAberto;
  var reg = projEsp[pid];
  if (!box || !reg) return;
  guardarRascunho();
  box.innerHTML = '';
  box.className = 'lista-esp';
  var sec = el('div', 'sec-esp');

  var tarefas = reg.dados.tarefas.filter(function(t){ return !soMinhas || minha(t); }).sort(function(a, b){
    return (ordemStatus(a.status) - ordemStatus(b.status)) ||
      String(a.criadoEm || '').localeCompare(String(b.criadoEm || ''));
  });
  if (!tarefas.length) sec.appendChild(el('div', 'col-vazia', soMinhas ? 'Nenhuma tarefa sua neste projeto.' : 'Nenhuma tarefa ainda.'));
  tarefas.forEach(function(t){ sec.appendChild(cardTarefa(pid, t, true)); });
  sec.appendChild(compositor(pid));
  box.appendChild(sec);
  devolverFoco(box);
}

function criarTarefaRapida(pid, titulo){
  var reg = projEsp[pid];
  if (!reg){ toast('O projeto ainda está carregando. Tente de novo.', true); return; }
  reg.dados.tarefas.push({
    id: novoId('t'), texto: titulo, descricao: '', status: 'afazer', prazo: null,
    prioridade: 'geral', responsaveis: soMinhas ? [meuId()] : [],
    criadoPor: meuId(), criadoEm: agora(), atualizadoEm: agora()
  });
  renderEsp();
  gravarProjEsp(pid);
}

async function criarProjEsp(nome, objetivo, cor){
  var esp = espacoSelecionado();
  if (!esp) return;
  var id = novoId('pj');
  var d = { id: id, nome: nome, objetivo: objetivo || '', cor: cor || sugerirCor(), criadoPor: meuId(), atualizadoEm: agora(), tarefas: [], removidas: [] };
  try {
    var r = await apiBruta('/projetos', 'POST', {
      espaco_id: esp.id, projeto_id: id, conteudo: JSON.stringify(d), versao: 0
    });
    if (!r.j.ok) throw new Error(r.j.erro || 'Não foi possível criar o projeto.');
    projEsp[id] = { versao: r.j.versao, dados: d };
    toast('Projeto criado.', false);
    abrirProjEsp(id, 'quadro');
  } catch(e){
    msgEspaco(e.message, true);
  }
}

/* ---------- painel do projeto ---------- */

function kpi(rotulo, valor, cor){
  var k = el('div', 'kpi');
  var s = el('strong', null, String(valor));
  if (cor) s.style.color = cor;
  k.appendChild(s);
  k.appendChild(el('span', null, rotulo));
  return k;
}

function barraH(rotulo, n, max, cor){
  var l = el('div', 'barra-h');
  l.appendChild(el('span', 'rot', rotulo));
  var tr = el('div', 'trilho');
  var pr = el('div', 'preen');
  pr.style.width = (max ? Math.round(n / max * 100) : 0) + '%';
  pr.style.background = cor;
  tr.appendChild(pr);
  l.appendChild(tr);
  l.appendChild(el('span', 'n', String(n)));
  return l;
}

function blocoPainel(titulo){
  var b = el('div', 'painel-bloco');
  b.appendChild(el('h4', null, titulo));
  return b;
}

function renderPainelProj(){
  var reg = projEsp[projEspAberto];
  var box = $('aba-painel');
  if (!reg || !box) return;
  box.innerHTML = '';
  var d = reg.dados;
  var t = d.tarefas;

  var porStatus = {};
  STATUS_ESP.forEach(function(s){ porStatus[s[0]] = 0; });
  t.forEach(function(x){ porStatus[x.status] = (porStatus[x.status] || 0) + 1; });
  var atrasadas = t.filter(atrasadaEsp);
  var pct = t.length ? Math.round(porStatus.validado / t.length * 100) : 0;

  if (textoDoHtml(d.objetivo)){
    var obj = blocoPainel('🎯 Objetivo');
    var corpo = el('div', 'desc-html');
    corpo.innerHTML = limparHtml(paraHtml(d.objetivo));
    obj.appendChild(corpo);
    box.appendChild(obj);
  }

  var kpis = el('div', 'kpis');
  kpis.appendChild(kpi('Tarefas', t.length));
  kpis.appendChild(kpi('Em andamento', porStatus.andamento, '#D9A400'));
  kpis.appendChild(kpi('Aguardando', porStatus.aguardando, '#FF8A1F'));
  kpis.appendChild(kpi('Atrasadas', atrasadas.length, atrasadas.length ? '#E5202E' : null));
  kpis.appendChild(kpi('Validadas', porStatus.validado, '#2F5BFF'));
  box.appendChild(kpis);

  var grade = el('div', 'painel-grade');

  var bProg = blocoPainel('Progresso');
  var donut = el('div', 'donut');
  donut.style.setProperty('--p', pct);
  donut.appendChild(el('span', null, pct + '%'));
  bProg.appendChild(donut);
  bProg.appendChild(el('div', 'dica', porStatus.validado + ' de ' + t.length + ' tarefas validadas'));
  grade.appendChild(bProg);

  var bSt = blocoPainel('Tarefas por status');
  STATUS_ESP.forEach(function(s){ bSt.appendChild(barraH(s[1], porStatus[s[0]], t.length, s[2])); });
  grade.appendChild(bSt);

  var carga = {};
  t.forEach(function(x){
    if (x.status === 'validado') return;
    if (!x.responsaveis.length){ carga.sem = (carga.sem || 0) + 1; return; }
    x.responsaveis.forEach(function(rid){ carga[rid] = (carga[rid] || 0) + 1; });
  });
  var chaves = Object.keys(carga).sort(function(a, b){ return carga[b] - carga[a]; });
  var maximo = chaves.length ? carga[chaves[0]] : 0;
  var bCarga = blocoPainel('Carga por pessoa (em aberto)');
  if (!chaves.length) bCarga.appendChild(el('div', 'vazio', 'Nenhuma tarefa em aberto.'));
  chaves.forEach(function(k){
    bCarga.appendChild(barraH(k === 'sem' ? 'Sem responsável' : nomeCurto(k), carga[k], maximo, k === 'sem' ? '#8E96B5' : 'var(--azul)'));
  });
  grade.appendChild(bCarga);

  var proximos = t.filter(function(x){ return prazoValido(x.prazo) && x.status !== 'validado'; })
    .sort(function(a, b){ return a.prazo.localeCompare(b.prazo); }).slice(0, 5);
  var bPrazo = blocoPainel('Próximos prazos');
  if (!proximos.length) bPrazo.appendChild(el('div', 'vazio', 'Nenhum prazo definido.'));
  proximos.forEach(function(x){
    var l = el('div', 'prazo-linha' + (atrasadaEsp(x) ? ' atraso' : ''));
    l.appendChild(el('b', null, prazoEsp(x.prazo)));
    l.appendChild(el('span', null, x.texto));
    l.addEventListener('click', function(){ abrirTarefaEsp(x.id, projEspAberto); });
    bPrazo.appendChild(l);
  });
  grade.appendChild(bPrazo);

  box.appendChild(grade);
}

/* ---------- detalhes e exclusão do projeto ---------- */

function preencherDetalhes(){
  var reg = projEsp[projEspAberto];
  if (!reg) return;
  var avul = projEspAberto === 'avulsas';
  $('peInNome').value = nomeProj(projEspAberto, reg.dados);
  $('peInNome').disabled = avul;
  edObj.definir(reg.dados.objetivo || '');
  $('btnExcluirProjEsp').classList.toggle('oculto', avul || !souDono());
}

function salvarDetalhes(){
  var reg = projEsp[projEspAberto];
  if (!reg) return;
  if (projEspAberto !== 'avulsas'){
    var nome = $('peInNome').value.trim();
    if (!nome){ alert('Dê um nome ao projeto.'); return; }
    reg.dados.nome = nome;
    var esp = espacoSelecionado();
    if (esp && esp.tipo === 'projeto' && esp.papel === 'dono' && esp.nome !== nome){
      esp.nome = nome;
      apiBruta('/renomear', 'POST', { espaco_id: esp.id, nome: nome }).then(function(r){
        if (!r.j.ok) msgEspaco(r.j.erro || 'Não foi possível renomear.', true);
      });
    }
  }
  reg.dados.objetivo = edObj.obter();
  reg.dados.atualizadoEm = agora();
  gravarProjEsp(projEspAberto);
  mostrarAba('painel');
}

async function excluirProjEsp(id){
  if (ehAvulso()){ excluirAvulso(); return; }
  var esp = espacoSelecionado();
  var reg = projEsp[id];
  if (!esp || !reg || id === 'avulsas') return;
  if (!confirm('Excluir o projeto "' + reg.dados.nome + '" e todas as tarefas dele, para todos os participantes?')) return;
  try {
    var r = await apiBruta('/projetos/excluir', 'POST', { espaco_id: esp.id, projeto_id: id });
    if (!r.j.ok) throw new Error(r.j.erro || 'Não foi possível excluir.');
    delete projEsp[id];
    if (projEspAberto === id) projEspAberto = null;
    renderEsp();
    toast('Projeto excluído.', false);
  } catch(e){
    msgEspaco(e.message, true);
  }
}

/* ---------- tarefa: criar, editar, mover e excluir ---------- */

function achaTarefa(pid, tid){
  var reg = projEsp[pid];
  var achada = null;
  if (reg) reg.dados.tarefas.forEach(function(x){ if (x.id === tid) achada = x; });
  return achada;
}

function montarResp(pid, marcados){
  var box = $('teResp');
  box.innerHTML = '';
  var lista = espMembros;
  if (!lista.length) box.appendChild(el('div', 'vazio', 'Carregando as pessoas...'));
  lista.forEach(function(m){
    var rot = el('label', 'resp-opcao');
    var cb = el('input');
    cb.type = 'checkbox';
    cb.value = m.id;
    cb.checked = marcados.indexOf(m.id) >= 0;
    rot.appendChild(cb);
    rot.appendChild(el('span', null, m.nome + (m.id === meuId() ? ' (eu)' : '')));
    box.appendChild(rot);
  });
}

function respMarcados(){
  var r = [];
  $('teResp').querySelectorAll('input[type="checkbox"]').forEach(function(cb){
    if (cb.checked) r.push(cb.value);
  });
  return r;
}

function abrirTarefaEsp(tid, pid, escolherProjeto){
  var reg = projEsp[pid];
  if (!reg) return;
  tarefaProj = pid;
  var t = tid ? achaTarefa(pid, tid) : null;
  tarefaEspEditando = t ? t.id : null;

  $('teTitulo').textContent = t ? 'Editar tarefa' : 'Nova tarefa';
  $('teNome').value = t ? t.texto : '';
  $('teNome').setCustomValidity('');
  $('teMaisOpcoes').open = !!t;
  var equipe = espacoSelecionado();
  var origem = equipe ? equipe.nome : 'Equipe';
  var projeto = nomeProj(pid, reg.dados);
  $('teContexto').textContent = origem + (!escolherProjeto && !ehAvulso() ? ' / ' + projeto : '');
  $('teCampoProjeto').hidden = !escolherProjeto && (!t || ehAvulso());
  $('btnSalvarTarefaEsp').textContent = t ? 'Salvar alterações' : 'Criar tarefa';
  edDesc.definir(t ? t.descricao : '');
  $('teStatus').value = t ? t.status : 'afazer';
  $('tePrio').value = t ? (t.prioridade || 'geral') : 'geral';
  $('tePrazo').value = (t && prazoValido(t.prazo)) ? t.prazo : '';
  nfAbrirRepete('te', t);
  NFDatas.montar('te', t); NFPassos.montar('te', t, pid, false); NFArquivos.montar('te', t, pid);

  var sel = $('teProjeto');
  sel.innerHTML = '';
  idsOrdenados().forEach(function(id){
    var o = el('option', null, nomeProj(id, projEsp[id].dados));
    o.value = id;
    sel.appendChild(o);
  });
  sel.value = pid;

  montarResp(pid, t ? t.responsaveis : []);
  $('btnExcluirTarefaEsp').classList.toggle('oculto', !t);
  mostrar('modalTarefaEsp');
  if (!t) setTimeout(function(){ $('teNome').focus(); }, 150);
}

function salvarTarefaEsp(){
  var titulo = $('teNome').value.trim();
  if (!titulo){
    $('teNome').setCustomValidity('Escreva o título da tarefa.');
    $('teNome').reportValidity();
    return;
  }

  var origem = projEsp[tarefaProj];
  var destinoId = $('teProjeto').value || tarefaProj;
  var destino = projEsp[destinoId];
  if (!origem || !destino) return;

  var campos = {
    texto: titulo,
    descricao: edDesc.obter(),
    status: $('teStatus').value,
    prazo: $('tePrazo').value || null,
    prioridade: $('tePrio').value,
    responsaveis: respMarcados(),
    atualizadoEm: agora()
  };

  var existente = tarefaEspEditando ? achaTarefa(tarefaProj, tarefaEspEditando) : null;

  var motivo = existente ? NFDatas.daJanela('te') : undefined; if (motivo === null) return;
  campos.passos = NFPassos.daJanela('te');
  var antesDatas = existente && destinoId === tarefaProj ? NFJunto.projeto(tarefaProj) : null, antesPar = existente && NFDatas.par(existente);
  if (existente) nfGuardarPrazo(existente, campos.prazo);
  if (existente && destinoId === tarefaProj){
    Object.keys(campos).forEach(function(k){ existente[k] = campos[k]; });
    nfSalvarRepete('te', existente); if (motivo) NFDatas.registrar(existente, antesPar, motivo);
    gravarProjEsp(tarefaProj);
  } else if (existente){
    /* mudou de projeto: entra no novo e sai do antigo */
    var copia = Object.assign({}, existente, campos);
    copia.id = novoId('t');
    nfSalvarRepete('te', copia); if (motivo) NFDatas.registrar(copia, antesPar, motivo);
    NFArquivos.mudou(tarefaProj, destinoId, existente.id, copia.id);
    destino.dados.tarefas.push(copia);
    origem.dados.tarefas = origem.dados.tarefas.filter(function(x){ return x.id !== existente.id; });
    origem.dados.removidas.push(existente.id);
    gravarProjEsp(destinoId);
    gravarProjEsp(tarefaProj);
  } else {
    campos.id = novoId('t');
    campos.criadoPor = meuId();
    campos.criadoEm = agora();
    nfSalvarRepete('te', campos);
    destino.dados.tarefas.push(campos); NFArquivos.criada('te', campos.id, destinoId);
    gravarProjEsp(destinoId);
  }

  esconder('modalTarefaEsp');
  renderEsp();
  NFJunto.conferir(antesDatas);
}

function excluirTarefaEsp(){
  var reg = projEsp[tarefaProj];
  if (!reg || !tarefaEspEditando) return;
  if (!confirm('Excluir esta tarefa?')) return;
  var id = tarefaEspEditando;
  reg.dados.tarefas = reg.dados.tarefas.filter(function(t){ return t.id !== id; });
  reg.dados.removidas.push(id);
  esconder('modalTarefaEsp');
  renderEsp();
  gravarProjEsp(tarefaProj);
}

/* ---------- pedir um nome (novo espaço ou novo projeto) ---------- */

function pedirNome(rotulo, titulo, dica, botaoTxt, cb, comObjetivo){
  $('nomeRotulo').textContent = rotulo; $('nomeRotulo').hidden = !!comObjetivo;
  $('nomeTitulo').textContent = titulo;
  /* projeto novo já nasce dizendo o que precisa entregar */
  $('rotNomeEsp').hidden = $('boxObjetivoNovo').hidden = !comObjetivo;
  $('inObjetivoNovo').value = '';
  $('corNovo').replaceChildren(); if (comObjetivo) $('corNovo').appendChild(escolhaDeCor(sugerirCor()));
  $('inNomeEsp').value = '';
  $('inNomeEsp').placeholder = dica;
  $('btnOkNome').textContent = botaoTxt;
  cbNome = cb;
  mostrar('modalNome');
  setTimeout(function(){ $('inNomeEsp').focus(); }, 150);
}

/* ---------- ligações ---------- */

edDesc = criarEditorRico($('teDescHost'), 'Detalhes, passos, observações...');
edObj = criarEditorRico($('peObjHost'), 'Objetivo, escopo, observações...');

$('btnHubEsp').addEventListener('click', function(){
  pedirNome('NOVO ESPAÇO', 'Dê um nome ao espaço', 'Ex.: EHS Manutenção Central', 'Criar espaço', criarEspaco);
});
$('btnHubProj').addEventListener('click', function(){
  pedirNome('NOVO PROJETO AVULSO', 'Novo projeto avulso', 'Ex.: Parada de manutenção', 'Criar projeto', criarAvulso, true);
});
$('btnVoltarHub').addEventListener('click', irHub);

$('btnTrocaEspaco').addEventListener('click', function(e){
  e.stopPropagation();
  abrirMenu($('btnTrocaEspaco'), menuEspacos());
});

$('btnNovoProjEsp').addEventListener('click', function(){
  pedirNome('NOVO PROJETO', 'Novo projeto', 'Ex.: Parada de manutenção', 'Criar projeto', criarProjEsp, true);
});

$('btnOkNome').addEventListener('click', function(){
  var v = $('inNomeEsp').value.trim();
  if (!v) return;
  esconder('modalNome');
  var f = cbNome, projeto = !$('boxObjetivoNovo').hidden, obj = projeto ? textoSimples($('inObjetivoNovo').value) : '', cor = projeto ? $('corNovo').firstChild.valor : '';
  cbNome = null;
  if (f) f(v, obj, cor);
});
$('inNomeEsp').addEventListener('keydown', function(e){
  if (e.key !== 'Enter' || !$('inNomeEsp').value.trim()) return; e.preventDefault();
  if (!$('boxObjetivoNovo').hidden && !$('inObjetivoNovo').value.trim()) $('inObjetivoNovo').focus(); else $('btnOkNome').click();
});
$('btnFecharNome').addEventListener('click', function(){ esconder('modalNome'); });

$('btnPessoas').addEventListener('click', abrirPessoas);
$('btnFecharPessoas').addEventListener('click', function(){ esconder('modalPessoas'); });
$('btnSairEspaco').addEventListener('click', sairDoEspaco);
$('btnAbrirConvite').addEventListener('click', abrirConvite);
$('btnFecharConvite').addEventListener('click', function(){ esconder('modalConvite'); });
$('btnEnviarConvite').addEventListener('click', enviarConvite);
$('inConvite').addEventListener('keydown', function(e){ if (e.key === 'Enter') enviarConvite(); });

$('btnSoMinhas').addEventListener('click', function(){
  soMinhas = !soMinhas;
  $('btnSoMinhas').classList.toggle('sel', soMinhas);
  $('btnSoMinhas').textContent = soMinhas ? '✓ Só as minhas' : 'Só as minhas';
  renderEsp();
});

$('btnVoltarProj').addEventListener('click', fecharProjEsp);
$('btnNovaTarefaProj').addEventListener('click', function(){ abrirTarefaEsp(null, projEspAberto); });
document.querySelectorAll('#abasProj button[data-aba]').forEach(function(b){
  b.addEventListener('click', function(){ mostrarAba(b.getAttribute('data-aba')); });
});
$('btnSalvarDetalhes').addEventListener('click', salvarDetalhes);
$('btnExcluirProjEsp').addEventListener('click', function(){ excluirProjEsp(projEspAberto); });

$('btnFecharTarefaEsp').addEventListener('click', function(){ esconder('modalTarefaEsp'); });
$('btnSalvarTarefaEsp').addEventListener('click', salvarTarefaEsp);
$('btnExcluirTarefaEsp').addEventListener('click', excluirTarefaEsp);

function abrirNovaTarefa(){
  if (nfEscopoAmbiente() !== 'compartilhado'){
    var projeto = projetoAberto && !$('modalDetalhe').classList.contains('oculto') ? projetoAberto : null;
    if (nfEscopoAmbiente() && !$('view-espaco').classList.contains('oculto') && !$('espProjeto').classList.contains('oculto')) {
      projeto = projEspAberto === 'avulsas' ? null : projEspAberto;
    }
    abrirCaptura(null, projeto);
    return;
  }
  if (espNaHub || !espacoSelecionado() || !espCarregado) return;
  var primeiro = idsOrdenados()[0];
  if (!primeiro){
    toast('Crie um projeto nesta equipe para adicionar tarefas.', true);
    return;
  }
  abrirTarefaEsp(null, projEspAberto || primeiro, !projEspAberto && idsOrdenados().length > 1);
}

/* ao abrir o app já no ambiente compartilhado */
var abrirAppEspBase = abrirApp;
abrirApp = function(u){
  abrirAppEspBase(u);
  if (ambiente === 'compartilhado'){
    trocarTela('espaco');
    carregarEspacos();
  }
};

/* atualiza sozinho o que outras pessoas alteraram, sem atrapalhar quem está digitando */
async function atualizarEspacoAberto(){
  if (ambiente !== 'compartilhado' || document.visibilityState !== 'visible' || $('view-espaco').classList.contains('oculto')) return;
  var at = document.activeElement;
  if (at && (at.closest('#espProjeto input, #espProjeto textarea, #espProjeto [contenteditable], .modal:not(.oculto), .nf-v-modal') ||
    $('aba-quadro').querySelector('.sortable-chosen'))) return;
  if (espNaHub) await carregarEspacos();
  else if (espacoSelecionado()) await carregarProjetosEsp(true);
}
nfAgendarConsulta(atualizarEspacoAberto, 90000, function(){
  return ambiente === 'compartilhado' && !$('view-espaco').classList.contains('oculto');
});
  
