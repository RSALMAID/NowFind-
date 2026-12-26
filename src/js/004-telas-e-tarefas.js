/* prioridade escolhida na janela de tarefa (4 níveis); mantém urgente/importante em dia */
function nfPrioCaptura(){
  var r = document.querySelector('input[name="capPrio"]:checked');
  var v = r ? r.value : ($('capUrgente').checked ? 'urgente' : $('capImportante').checked ? 'importante' : 'geral');
  $('capUrgente').checked = v === 'urgente';
  $('capImportante').checked = v === 'importante';
  return v;
}
function trocarTela(nome){
  var tela = nome;
  if (typeof ambiente !== 'undefined' && ambiente === 'compartilhado' &&
      (nome === 'hoje' || nome === 'projetos' || nome === 'entrada')){
    tela = 'espaco';
  }
  ['hoje','entrada','projetos','ia','revisao','espaco'].forEach(function(v){
    var e = $('view-' + v);
    if (e) e.classList.toggle('oculto', v !== tela);
  });
  document.querySelectorAll('nav [data-view]').forEach(function(b){
    b.classList.toggle('ativo', b.getAttribute('data-view') === nome);
  });
  window.scrollTo(0, 0);
}


/* SEGMENTOS PESSOAL / PROFISSIONAL */
function definirSegmento(id, valor){
  $(id).querySelectorAll('button').forEach(function(b){ b.classList.toggle('sel', b.getAttribute('data-v') === valor); });
}
function lerSegmento(id){
  var b = $(id).querySelector('button.sel');
  return b ? b.getAttribute('data-v') : 'pessoal';
}

/* CAPTURA / EDIÇÃO DE ITEM */
var capturaTipoFixo = null;
var capturaProjetoFixo = null;

function opcoesProjetos(valor, tipo){
  tipo = tipo || capturaTipoFixo || lerSegmento('capTipo');
  var s = $('capProjeto');
  s.innerHTML = '';
  var o = el('option', null, 'Avulsa (sem projeto)'); o.value = ''; s.appendChild(o);
  dados.projetos.forEach(function(p){
    if ((p.tipo || 'pessoal') !== tipo && !(editandoId && p.id === valor)) return;
    var op = el('option', null, p.nome);
    op.value = p.id; s.appendChild(op);
  });
  s.value = valor || '';
}
function prazoEhData(p){
  return /^\d{4}-\d{2}-\d{2}$/.test(p || '');
}
function abrirCaptura(id, pid){
  $('resultadoIA').classList.add('oculto');
$('resultadoIA').innerHTML = '';

  var item = id ? acharItem(id) : null;
  editandoId = item ? id : null;
  capturaDireta = !item;
  var proj = pid ? acharProjeto(pid) : null;
  var tipo = item ? (item.tipo || 'pessoal') : (proj ? (proj.tipo || 'pessoal') : (nfEscopoAmbiente() || 'pessoal'));
  capturaTipoFixo = item || proj || nfEscopoAmbiente() ? tipo : null;
  capturaProjetoFixo = proj ? proj.id : null;
  $('capTitulo').textContent = item ? 'Editar tarefa' : 'Nova tarefa';
  $('btnSalvarCaptura').textContent = item ? 'Salvar alterações' : 'Criar tarefa';
  $('txtCaptura').value = item ? item.texto : '';
  $('capImportante').checked = !!item?.importante;
  $('capUrgente').checked = !!item?.urgente;
  var prioCap = item ? (item.urgente ? 'urgente' : item.importante ? 'importante' : item.prioridade === 'baixa' ? 'baixa' : 'geral') : 'geral';
  document.querySelectorAll('input[name="capPrio"]').forEach(function(r){ r.checked = r.value === prioCap; });
  $('capMaisOpcoes').open = true;
  $('capDestino').hidden = !!capturaTipoFixo;
  $('capCampoProjeto').hidden = !!capturaProjetoFixo;
  $('capContexto').textContent = capturaTipoFixo ? (tipo === 'profissional' ? 'Profissional' : 'Pessoal') + (proj ? ' / ' + proj.nome : '') : '';
  $('txtCaptura').setCustomValidity('');
  definirSegmento('capTipo', tipo);
  opcoesProjetos(item ? item.projetoId : (pid || ''), tipo);
  $('btnExcluirItem').classList.toggle('oculto', !item);
$('capPrazo').value = (item && prazoEhData(item.prazo)) ? item.prazo : '';
  nfAbrirRepete('cap', item);
  NFDatas.montar('cap', item); NFPassos.montar('cap', item, item ? item.projetoId : pid, true); NFArquivos.montar('cap', item, (item ? item.projetoId : pid) || 'avulsas');
  ultimaAnaliseIA = null;

if(item && item.analiseIA){
  mostrarResultadoIA(item.analiseIA);
  $('resultadoIA').classList.remove('oculto');
}

  mostrar('modalCaptura');
  if (!item) setTimeout(function(){ $('txtCaptura').focus(); }, 150);
}

function salvarCaptura(){
  var texto = $('txtCaptura').value.trim();
  if (!texto){
    $('txtCaptura').setCustomValidity('Escreva o título da tarefa.');
    $('txtCaptura').reportValidity();
    return;
  }

  var tipo = capturaTipoFixo || lerSegmento('capTipo');
  var pid = capturaProjetoFixo || $('capProjeto').value || null;
  var projeto = pid && acharProjeto(pid);
  if (pid && (!projeto || (projeto.tipo || 'pessoal') !== tipo) && pid !== acharItem(editandoId)?.projetoId) return;
  var campoPrazo = $('capPrazo');
  var pz = campoPrazo ? (campoPrazo.value || null) : null;

  var analiseVisivel = !$('resultadoIA').classList.contains('oculto');
  var analiseParaSalvar = analiseVisivel ? ultimaAnaliseIA : null;

  if (editandoId){
    var it = acharItem(editandoId);
    if (!it) return;
    var motivo = NFDatas.daJanela('cap'); if (motivo === null) return;
    var antesDatas = NFJunto.item(it), antesPar = NFDatas.par(it);
    nfGuardarPrazo(it, pz);
    it.texto = texto;
    nfPrioCaptura();
    it.urgente = $('capUrgente').checked;
    it.importante = $('capImportante').checked;
    it.prioridade = nfPrioCaptura();
    it.tipo = tipo;
    it.projetoId = pid;
    it.atualizadoEm = agora();
    if (pz){
      it.prazo = pz;
    } else if (prazoEhData(it.prazo)){
      it.prazo = null;
    }
    nfSalvarRepete('cap', it);
    if (motivo) NFDatas.registrar(it, antesPar, motivo);
    it.passos = NFPassos.daJanela('cap');
    if (analiseParaSalvar) it.analiseIA = analiseParaSalvar;
  } else {
    nfPrioCaptura();
    var nova = {
      id: novoId('t'),
      texto: texto,
      tipo: tipo,
      projetoId: pid,
      origem: 'texto',
      status: 'afazer',
      urgente: $('capUrgente').checked,
      importante: $('capImportante').checked,
      prioridade: nfPrioCaptura(),
      prazo: pz,
      analiseIA: analiseParaSalvar,
      criadoEm: agora()
    };
    nfSalvarRepete('cap', nova);
    var passos = NFPassos.daJanela('cap'); if (passos.length) nova.passos = passos;
    dados.itens.unshift(nova); NFArquivos.criada('cap', nova.id, pid || 'avulsas');
  }

  ultimaAnaliseIA = null;
  salvarDados();

  $('resultadoIA').classList.add('oculto');
  $('resultadoIA').innerHTML = '';
  esconder('modalCaptura');
  renderizar();
  if (projetoAberto) abrirDetalhe(projetoAberto);
  NFJunto.conferir(antesDatas);
}
function excluirItem(){
  if (!editandoId || !confirm('Excluir este item?')) return;
  dados.itens = dados.itens.filter(function(i){ return i.id !== editandoId; });
  salvarDados();
  esconder('modalCaptura');
  renderizar();
  if (projetoAberto) abrirDetalhe(projetoAberto);
}

/* MOVER E VALIDAR */
function mover(id, status){
  var item = acharItem(id);
  if (!item) return;
  item.status = status;
  item.atualizadoEm = agora();
  salvarDados();
  renderizar();
}

function validar(id){
  if (confirm('O resultado esperado foi alcançado?')){
    var aprendizado = prompt('O que você aprendeu? (opcional)') || '';
    var item = acharItem(id);
    if (item) item.aprendizado = aprendizado;
    mover(id, 'validado');
  } else {
    alert('Item volta para A fazer para ajuste.');
    mover(id, 'afazer');
  }
}

/* PROJETOS */
function progresso(pid){
  var its = dados.itens.filter(function(i){ return i.projetoId === pid && KANBAN.indexOf(i.status) >= 0; });
  var feitos = its.filter(NFCalculo.feita).length;
  return { total: its.length, feitos: feitos, pct: its.length ? Math.round(feitos / its.length * 100) : 0 };
}

function abrirFormProjeto(id){
  var p = id ? acharProjeto(id) : null;
  editandoProjeto = p ? id : null;
 $('projFormTitulo').textContent = p ? 'Editar projeto' : 'Novo projeto';
  $('inProjNome').value = p ? p.nome : '';
  $('inProjObjetivo').value = p ? (p.objetivo || '') : '';
  definirSegmento('projTipo', p ? p.tipo : (filtroTipo === 'todos' ? 'pessoal' : filtroTipo));
  mostrar('modalProjeto');
}

function salvarProjeto(){
  var nome = $('inProjNome').value.trim();
  if (!nome){ alert('Dê um nome ao projeto.'); return; }
  var tipo = lerSegmento('projTipo');
  var objetivo = $('inProjObjetivo').value.trim();
  if (editandoProjeto){
    var p = acharProjeto(editandoProjeto);
    p.nome = nome; p.tipo = tipo; p.objetivo = objetivo;
  } else {
    dados.projetos.unshift({ id: 'p' + Date.now(), nome: nome, tipo: tipo, objetivo: objetivo, criadoEm: agora() });
  }
  salvarDados();
  esconder('modalProjeto');
  renderizar();
  if (editandoProjeto) abrirDetalhe(editandoProjeto);
}

function excluirProjeto(id){
  if (!confirm('Excluir este projeto? As tarefas continuam no quadro, sem projeto. Os arquivos serão apagados.')) return;
  dados.projetos = dados.projetos.filter(function(p){ return p.id !== id; });
  dados.itens.forEach(function(i){ if (i.projetoId === id) i.projetoId = null; });
  salvarDados();
  listarArquivos(id).then(function(l){
    return Promise.all(l.map(function(a){ return pedido('readwrite', function(s){ return s.delete(a.id); }); }));
  }).catch(function(){});
  projetoAberto = null;
  esconder('modalDetalhe');
  renderizar();
}

function abrirDetalhe(id){
  var p = acharProjeto(id);
  if (!p) return;
  projetoAberto = id;
  $('detNome').textContent = p.nome;
  var t = $('detTipo'); t.className = 'tag ' + classeTipo(p.tipo); t.textContent = rotuloTipo(p.tipo);
  $('detObjetivo').textContent = p.objetivo || 'Sem objetivo definido.';
  var pr = progresso(id);
  $('detBarra').style.width = pr.pct + '%';
  $('detProgTxt').textContent = pr.feitos + ' de ' + pr.total + ' tarefas validadas · ' + pr.pct + '%';
  var lista = $('detTarefas');
  lista.innerHTML = '';
  var its = dados.itens.filter(function(i){ return i.projetoId === id && i.status !== 'arquivado'; });
  if (!its.length) lista.appendChild(el('div', 'vazio', 'Nenhuma tarefa ainda.'));
  its.forEach(function(i){
    var r = el('div', 'linha-tarefa');
    r.appendChild(el('span', null, i.texto));
    r.appendChild(el('small', null, NOMES[i.status] || i.status));
    r.addEventListener('click', function(){ abrirCaptura(i.id); });
    lista.appendChild(r);
  });
  renderArquivos(id);
  mostrar('modalDetalhe');
}

function renderArquivos(pid){
  var box = $('detArquivos');
  listarArquivos(pid).then(function(l){
    box.innerHTML = '';
    $('detQtdArq').textContent = l.length;
    if (!l.length){ box.appendChild(el('div', 'vazio', 'Nenhum arquivo de referência.')); return; }
    l.sort(function(a, b){ return b.criadoEm.localeCompare(a.criadoEm); });
    l.forEach(function(a){
      var r = el('div', 'arq');
      var info = el('div', 'arq-info');
      info.appendChild(el('b', null, icone(a.nome, a.mime) + ' ' + a.nome));
      info.appendChild(el('small', null, tamanho(a.tamanho) + ' · ' + dataCurta(a.criadoEm)));
      r.appendChild(info);
      r.appendChild(botao('Abrir', 'b-claro', function(){ abrirArquivo(a); }));
      r.appendChild(botao('✕', 'b-cinza', function(){
        if (!confirm('Apagar ' + a.nome + '?')) return;
        pedido('readwrite', function(s){ return s.delete(a.id); }).then(function(){ renderArquivos(pid); renderizar(); });
      }));
      box.appendChild(r);
    });
  }).catch(function(){
    box.innerHTML = '';
    box.appendChild(el('div', 'vazio', 'Não foi possível ler os arquivos.'));
  });
}

function adicionarArquivos(lista){
  var pid = projetoAberto;
  var arr = Array.prototype.slice.call(lista || []);
  if (!pid || !arr.length) return;
  $('detStatusArq').textContent = 'Salvando ' + arr.length + ' arquivo(s)...';
  Promise.all(arr.map(function(f, idx){
    return pedido('readwrite', function(s){
      return s.put({
        id: 'a' + Date.now() + '_' + idx, projetoId: pid, usuario: usuario.email,
        nome: f.name, mime: f.type || 'application/octet-stream', tamanho: f.size, blob: f, criadoEm: agora()
      });
    });
  })).then(function(){
    $('detStatusArq').textContent = '';
    $('arqInput').value = '';
    renderArquivos(pid);
    renderizar();
  }).catch(function(){
    $('detStatusArq').textContent = '';
    $('arqInput').value = '';
    alert('Não foi possível salvar. O espaço disponível no navegador pode ter acabado.');
  });
}

function abrirArquivo(a){
  /* só imagem e PDF abrem no navegador; o resto é baixado, para nunca rodar código que veio num arquivo */
  var pode = /^(image\/(jpeg|png|gif|webp)|application\/pdf|audio\/|video\/)/.test(a.mime || ''), url = URL.createObjectURL(pode ? a.blob : new Blob([a.blob], { type: 'application/octet-stream' }));
  var link = document.createElement('a');
  link.href = url;
  if (pode) link.target = '_blank'; else link.download = a.nome || 'arquivo';
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(function(){ URL.revokeObjectURL(url); }, 60000);
}
