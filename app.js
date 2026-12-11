(function(){

var modoCadastro = false, usuario = null;
var dados = { itens: [], projetos: [], ultimaRevisao: null };
var filtroTipo = 'todos', editandoId = null, capturaDireta = false;
var editandoProjeto = null, projetoAberto = null, db = null;
var ultimaAnaliseIA = null;
  
var ATIVOS = ['afazer','andamento','aguardando'];
var KANBAN = ['afazer','andamento','aguardando','realizado','validado'];
var NOMES = { entrada:'Entrada', afazer:'A fazer', andamento:'Em andamento', aguardando:'Aguardando', realizado:'Realizado', validado:'Validado', conhecimento:'Conhecimento' };

function $(id){ return document.getElementById(id); }
function mostrar(id){ $(id).classList.remove('oculto'); }
function esconder(id){ $(id).classList.add('oculto'); }
function el(tag, classe, texto){ var e = document.createElement(tag); if (classe) e.className = classe; if (texto !== undefined) e.textContent = texto; return e; }
function agora(){ return new Date().toISOString(); }
function acharItem(id){ return dados.itens.find(function(i){ return i.id === id; }); }
function acharProjeto(id){ return dados.projetos.find(function(p){ return p.id === id; }); }
function rotuloTipo(t){ return t === 'profissional' ? '💼 Profissional' : '🏠 Pessoal'; }
function classeTipo(t){ return t === 'profissional' ? 't-pro' : 't-pes'; }
function dataCurta(iso){ return new Date(iso).toLocaleString('pt-BR', { day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' }); }
function tamanho(b){
  if (b < 1024) return b + ' B';
  if (b < 1048576) return Math.round(b / 1024) + ' KB';
  if (b < 1073741824) return (b / 1048576).toFixed(1) + ' MB';
  return (b / 1073741824).toFixed(2) + ' GB';
}
function icone(nome, mime){
  var n = (nome || '').toLowerCase(); mime = mime || '';
  if (mime.indexOf('image') === 0) return '🖼️';
  if (mime.indexOf('video') === 0) return '🎬';
  if (mime.indexOf('audio') === 0) return '🎵';
  if (n.endsWith('.pdf')) return '📄';
  if (/\.(xls|xlsx|csv)$/.test(n)) return '📊';
  if (/\.(doc|docx|txt)$/.test(n)) return '📝';
  if (/\.(ppt|pptx)$/.test(n)) return '📽️';
  if (/\.(zip|rar|7z)$/.test(n)) return '🗜️';
  return '📎';
}

/* ARMAZENAMENTO LOCAL POR USUÁRIO */
function lerUsuarios(){ try { return JSON.parse(localStorage.getItem('nowfind_usuarios')) || {}; } catch(e){ return {}; } }
function salvarUsuarios(u){ localStorage.setItem('nowfind_usuarios', JSON.stringify(u)); }
function chaveDados(){ return 'nowfind_dados_' + usuario.email; }
function carregarDados(){
  try { dados = JSON.parse(localStorage.getItem(chaveDados())) || {}; } catch(e){ dados = {}; }
  dados.itens = dados.itens || [];
  dados.projetos = dados.projetos || [];
  dados.ultimaRevisao = dados.ultimaRevisao || null;
  dados.itens.forEach(function(i){ if (!i.tipo) i.tipo = 'pessoal'; });
}
function salvarDados(){ localStorage.setItem(chaveDados(), JSON.stringify(dados)); }

/* ARQUIVOS (INDEXEDDB) */
function abrirDB(){
  return new Promise(function(res, rej){
    if (db) return res(db);
    var r = indexedDB.open('nowfind', 1);
    r.onupgradeneeded = function(){
      var d = r.result;
      if (!d.objectStoreNames.contains('arquivos')) {
        var s = d.createObjectStore('arquivos', { keyPath: 'id' });
        s.createIndex('projeto', 'projetoId', { unique: false });
      }
    };
    r.onsuccess = function(){ db = r.result; res(db); };
    r.onerror = function(){ rej(r.error); };
  });
}
function pedido(modo, fn){
  return abrirDB().then(function(d){
    return new Promise(function(res, rej){
      var q = fn(d.transaction('arquivos', modo).objectStore('arquivos'));
      q.onsuccess = function(){ res(q.result); };
      q.onerror = function(){ rej(q.error); };
    });
  });
}
function listarArquivos(pid){
  return pedido('readonly', function(s){ return s.index('projeto').getAll(pid); })
    .then(function(l){ return l.filter(function(a){ return a.usuario === usuario.email; }); });
}

async function gerarHash(texto){
  if (window.crypto && crypto.subtle) {
    var buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
    return Array.from(new Uint8Array(buf)).map(function(b){ return b.toString(16).padStart(2,'0'); }).join('');
  }
  return texto;
}

/* LOGIN / CADASTRO */

/* LOGIN / CADASTRO (CONTA REAL) */

var URL_CONTA = 'https://nowfind-ia.raul-almeida-siqueira.workers.dev/api/conta';

function msgAuth(texto, erro){
  var m = $('authMsg');
  if (!m) return;
  m.textContent = texto || '';
  m.classList.toggle('oculto', !texto);
  m.style.borderLeftColor = erro ? '#E5202E' : '#22B573';
}

function trocarModo(){
  modoCadastro = !modoCadastro;
  $('blocoNome').classList.toggle('oculto', !modoCadastro);
  $('blocoConfirmar').classList.toggle('oculto', !modoCadastro);
  $('authTitulo').textContent = modoCadastro ? 'Criar conta' : 'Entrar';
  $('authDesc').textContent = modoCadastro ? 'Crie seu espaço pessoal no NowFind.' : 'Acesse seu espaço pessoal.';
  $('btnAuth').textContent = modoCadastro ? 'Criar minha conta' : 'Entrar';
  $('txtTroca').textContent = modoCadastro ? 'Já tem conta?' : 'Ainda não tem conta?';
  $('btnTroca').textContent = modoCadastro ? 'Entrar' : 'Criar conta';
  msgAuth('');
}

async function autenticar(){
  var nome = $('inNome').value.trim();
  var email = $('inEmail').value.trim().toLowerCase();
  var senha = $('inSenha').value;
  var confirmar = $('inConfirmar').value;

  if (!email || !senha){ msgAuth('Preencha e-mail e senha.', true); return; }

  if (modoCadastro){
    if (!nome){ msgAuth('Digite seu nome.', true); return; }
    if (senha.length < 8){ msgAuth('A senha precisa ter pelo menos 8 caracteres.', true); return; }
    if (senha !== confirmar){ msgAuth('As senhas não conferem.', true); return; }
  }

  var botaoAuth = $('btnAuth');
  var textoOriginal = botaoAuth.textContent;
  botaoAuth.disabled = true;
  botaoAuth.textContent = 'Aguarde...';

  try {
    var resposta = await fetch(URL_CONTA + (modoCadastro ? '/cadastro' : '/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        modoCadastro
          ? { nome: nome, email: email, senha: senha, confirmar: confirmar }
          : { email: email, senha: senha }
      )
    });

    var retorno = await resposta.json();

    if (!resposta.ok || !retorno.ok){
      msgAuth(retorno.erro || 'Não foi possível entrar.', true);
      return;
    }

    localStorage.setItem('nowfind_token', retorno.token);
    localStorage.setItem('nowfind_usuario', JSON.stringify(retorno.usuario));
    $('inSenha').value = '';
    $('inConfirmar').value = '';
    msgAuth('');
    abrirApp(retorno.usuario);

  } catch(e){
    msgAuth('Sem conexão com o servidor. Tente de novo.', true);
  } finally {
    botaoAuth.disabled = false;
    botaoAuth.textContent = textoOriginal;
  }
}

async function sairDaConta(){
  var token = localStorage.getItem('nowfind_token');
  try {
    if (token){
      await fetch(URL_CONTA + '/sair', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + token }
      });
    }
  } catch(e){}
  localStorage.removeItem('nowfind_token');
  localStorage.removeItem('nowfind_usuario');
  localStorage.removeItem('nowfind_sessao');
  location.reload();
}

async function restaurarSessao(){
  var token = localStorage.getItem('nowfind_token');
  var salvo = null;
  try { salvo = JSON.parse(localStorage.getItem('nowfind_usuario')); } catch(e){}
  if (!token || !salvo) return;

  abrirApp(salvo);

  try {
    var r = await fetch(URL_CONTA + '/eu', {
      headers: { 'Authorization': 'Bearer ' + token }
    });
    if (r.status === 401){
      localStorage.removeItem('nowfind_token');
      localStorage.removeItem('nowfind_usuario');
      location.reload();
    }
  } catch(e){
    /* sem internet: continua com a sessão guardada */
  }
}
function abrirApp(u){
  usuario = u;
  esconder('auth');
  mostrar('app');
  var primeiro = u.nome.trim().split(' ')[0];
  var h = new Date().getHours();
  var periodo = h < 12 ? 'Bom dia' : (h < 18 ? 'Boa tarde' : 'Boa noite');
  $('saudacao').textContent = periodo + ', ' + primeiro + '.';
  $('btnAvatar').textContent = primeiro.charAt(0).toUpperCase();
  $('perfilNome').textContent = u.nome;
  $('perfilEmail').textContent = u.email;
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  carregarDados();
  renderizar();
}

/* NAVEGAÇÃO */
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
function opcoesProjetos(valor){
  var s = $('capProjeto');
  s.innerHTML = '';
  var o = el('option', null, 'Sem projeto'); o.value = ''; s.appendChild(o);
  dados.projetos.forEach(function(p){
    var op = el('option', null, p.nome + ' · ' + (p.tipo === 'profissional' ? 'Profissional' : 'Pessoal'));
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
  capturaDireta = !item && !!pid;
  var proj = pid ? acharProjeto(pid) : null;
  $('capTitulo').textContent = item ? 'Editar item' : (proj ? 'Nova tarefa em ' + proj.nome : 'O que está na sua cabeça?');
  $('btnSalvarCaptura').textContent = item ? 'Salvar alterações' : (proj ? 'Adicionar ao projeto' : 'Salvar na Entrada');
  $('txtCaptura').value = item ? item.texto : '';
  definirSegmento('capTipo', item ? item.tipo : (proj ? proj.tipo : 'pessoal'));
  opcoesProjetos(item ? item.projetoId : (pid || ''));
  $('btnExcluirItem').classList.toggle('oculto', !item);
  $('blocoAnexosTarefa')
  .classList
  .toggle(
    'oculto',
    !item
  );

if(item){

  renderArquivosTarefa(
    item.id
  );

} else {

  $('qtdArquivosTarefa')
    .textContent = '0';

  $('listaArquivosTarefa')
    .innerHTML = '';

  $('statusArquivosTarefa')
    .textContent = '';

}
$('capPrazo').value = (item && prazoEhData(item.prazo)) ? item.prazo : '';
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
  if (!texto){ alert('Escreva alguma coisa.'); return; }

  var tipo = lerSegmento('capTipo');
  var pid = $('capProjeto').value || null;
  var campoPrazo = $('capPrazo');
  var pz = campoPrazo ? (campoPrazo.value || null) : null;

  var analiseVisivel = !$('resultadoIA').classList.contains('oculto');
  var analiseParaSalvar = analiseVisivel ? ultimaAnaliseIA : null;

  if (editandoId){
    var it = acharItem(editandoId);
    it.texto = texto;
    it.tipo = tipo;
    it.projetoId = pid;
    it.atualizadoEm = agora();
    if (pz){
      it.prazo = pz;
    } else if (prazoEhData(it.prazo)){
      it.prazo = null;
    }
    if (analiseParaSalvar) it.analiseIA = analiseParaSalvar;
  } else {
    dados.itens.unshift({
      id: String(Date.now()),
      texto: texto,
      tipo: tipo,
      projetoId: pid,
      origem: 'texto',
      status: capturaDireta ? 'afazer' : 'entrada',
      urgente: false,
      importante: false,
      prazo: pz,
      analiseIA: analiseParaSalvar,
      criadoEm: agora()
    });
  }

  ultimaAnaliseIA = null;
  if (typeof seguirAmbiente === 'function') seguirAmbiente(tipo);
  salvarDados();

  $('resultadoIA').classList.add('oculto');
  $('resultadoIA').innerHTML = '';
  esconder('modalCaptura');
  renderizar();
  if (projetoAberto) abrirDetalhe(projetoAberto);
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
  var feitos = its.filter(function(i){ return i.status === 'validado'; }).length;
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
  var url = URL.createObjectURL(a.blob);
  var link = document.createElement('a');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(function(){ URL.revokeObjectURL(url); }, 60000);
}
/* =====================================
   ARQUIVOS DA TAREFA
   ===================================== */

function listarArquivosTarefa(tarefaId){

  return pedido(
    'readonly',
    function(store){

      return store.getAll();

    }
  )
  .then(function(arquivos){

    return arquivos.filter(
      function(arquivo){

        return (
          arquivo.usuario ===
            usuario.email &&

          arquivo.tarefaId ===
            tarefaId
        );

      }
    );

  });

}


function renderArquivosTarefa(tarefaId){

  var lista =
    $('listaArquivosTarefa');


  lista.innerHTML = '';

  $('statusArquivosTarefa')
    .textContent =
      'Carregando arquivos...';


  listarArquivosTarefa(
    tarefaId
  )
  .then(function(arquivos){

    $('statusArquivosTarefa')
      .textContent = '';


    $('qtdArquivosTarefa')
      .textContent =
        arquivos.length;


    if(!arquivos.length){

      lista.appendChild(
        el(
          'div',
          'vazio',
          'Nenhum arquivo anexado à tarefa.'
        )
      );

      return;

    }


    arquivos.sort(
      function(a, b){

        return b.criadoEm.localeCompare(
          a.criadoEm
        );

      }
    );


    arquivos.forEach(
      function(arquivo){

        var linha =
          el(
            'div',
            'arq'
          );


        var info =
          el(
            'div',
            'arq-info'
          );


        info.appendChild(
          el(
            'b',
            null,
            icone(
              arquivo.nome,
              arquivo.mime
            ) +
            ' ' +
            arquivo.nome
          )
        );


        info.appendChild(
          el(
            'small',
            null,
            tamanho(
              arquivo.tamanho
            ) +
            ' · ' +
            dataCurta(
              arquivo.criadoEm
            )
          )
        );


        linha.appendChild(
          info
        );


        linha.appendChild(
          botao(
            'Abrir',
            'b-claro',
            function(){

              abrirArquivo(
                arquivo
              );

            }
          )
        );


        linha.appendChild(
          botao(
            '✕',
            'b-cinza',
            function(){

              excluirArquivoTarefa(
                arquivo.id,
                tarefaId,
                arquivo.nome
              );

            }
          )
        );


        lista.appendChild(
          linha
        );

      }
    );

  })
  .catch(function(){

    $('statusArquivosTarefa')
      .textContent = '';


    lista.innerHTML = '';


    lista.appendChild(
      el(
        'div',
        'vazio',
        'Não foi possível carregar os arquivos.'
      )
    );

  });

}


function adicionarArquivosTarefa(arquivosSelecionados){

  if(!editandoId){

    alert(
      'Salve a tarefa antes de anexar arquivos.'
    );

    return;

  }


  var arquivos =
    Array.prototype.slice.call(
      arquivosSelecionados || []
    );


  if(!arquivos.length){
    return;
  }


  $('statusArquivosTarefa')
    .textContent =
      'Salvando ' +
      arquivos.length +
      ' arquivo(s)...';


  Promise.all(

    arquivos.map(
      function(arquivo, indice){

        return pedido(
          'readwrite',
          function(store){

            return store.put({

              id:
                'tarefa_' +
                Date.now() +
                '_' +
                indice,

              tarefaId:
                editandoId,

              projetoId:
                null,

              usuario:
                usuario.email,

              nome:
                arquivo.name,

              mime:
                arquivo.type ||
                'application/octet-stream',

              tamanho:
                arquivo.size,

              blob:
                arquivo,

              origem:
                'tarefa',

              criadoEm:
                agora()

            });

          }
        );

      }
    )

  )
  .then(function(){

    $('inputArquivosTarefa')
      .value = '';


    $('statusArquivosTarefa')
      .textContent = '';


    renderArquivosTarefa(
      editandoId
    );

  })
  .catch(function(){

    $('inputArquivosTarefa')
      .value = '';


    $('statusArquivosTarefa')
      .textContent = '';


    alert(
      'Não foi possível salvar os arquivos. O espaço disponível neste aparelho pode ter acabado.'
    );

  });

}


function excluirArquivoTarefa(
  arquivoId,
  tarefaId,
  nome
){

  if(
    !confirm(
      'Apagar o arquivo "' +
      nome +
      '" desta tarefa?'
    )
  ){
    return;
  }


  pedido(
    'readwrite',
    function(store){

      return store.delete(
        arquivoId
      );

    }
  )
  .then(function(){

    renderArquivosTarefa(
      tarefaId
    );

  })
  .catch(function(){

    alert(
      'Não foi possível excluir o arquivo.'
    );

  });

}

/* REVISÃO SEMANAL */
function alternar(item, campo){
  item[campo] = !item[campo];
  salvarDados();
  renderizar();
}

function renderRevisao(){
  function contar(st){ return dados.itens.filter(function(i){ return i.status === st; }).length; }
  $('rvEntrada').textContent = contar('entrada');
  $('rvAndamento').textContent = contar('andamento');
  $('rvAguardando').textContent = contar('aguardando');
  var limite = Date.now() - 7 * 86400000;
  $('rvValidados').textContent = dados.itens.filter(function(i){
    return i.status === 'validado' && new Date(i.atualizadoEm || i.criadoEm).getTime() >= limite;
  }).length;

  var q = { q1: [], q2: [], q4: [] };
  dados.itens.filter(function(i){ return ATIVOS.indexOf(i.status) >= 0; }).forEach(function(i){
    var k = i.urgente ? 'q1' : (i.importante ? 'q2' : 'q4');
    q[k].push(i);
  });

  ['q1','q2','q4'].forEach(function(k){
    var box = $(k);
    box.innerHTML = '';
    $(k + 'n').textContent = q[k].length;
    if (!q[k].length) box.appendChild(el('div', 'vazio-mini', 'Nenhuma tarefa aqui.'));
    q[k].forEach(function(i){
      var m = el('div', 'mini');
      m.appendChild(el('p', null, i.texto));
      var r = el('div', 'mini-acoes');
      var u = el('button', i.urgente ? 'on' : '', 'Urgente');
      u.addEventListener('click', function(){ alternar(i, 'urgente'); });
      var im = el('button', i.importante ? 'on' : '', 'Importante');
      im.addEventListener('click', function(){ alternar(i, 'importante'); });
      r.appendChild(u);
      r.appendChild(im);
      if (k === 'q4') r.appendChild(botao('Arquivar', 'arq-mini', function(){ mover(i.id, 'arquivado'); }));
      m.appendChild(r);
      box.appendChild(m);
    });
  });
}

function renderCartaoRevisao(){
  var dias = dados.ultimaRevisao ? Math.floor((Date.now() - new Date(dados.ultimaRevisao).getTime()) / 86400000) : null;
  $('txtRevisao').textContent = dias === null ? 'Você ainda não fez nenhuma revisão.' :
    (dias === 0 ? 'Última revisão: hoje.' : 'Última revisão: há ' + dias + ' dia(s).');
  $('cardRevisao').classList.toggle('alerta', dias === null || dias >= 7);
}

function concluirRevisao(){
  dados.ultimaRevisao = agora();
  salvarDados();
  alert('Revisão concluída. Até a próxima semana!');
  trocarTela('hoje');
  renderizar();
}

/* MONTAGEM DOS CARTÕES */
function botao(texto, classe, acao){
  var b = el('button', classe, texto);
  b.addEventListener('click', function(e){ e.stopPropagation(); acao(); });
  return b;
}

function linhaTags(item){
  var d = el('div', 'tags');
  var t = el('button', 'tag ' + classeTipo(item.tipo), rotuloTipo(item.tipo));
  t.addEventListener('click', function(e){
    e.stopPropagation();
    item.tipo = item.tipo === 'profissional' ? 'pessoal' : 'profissional';
    salvarDados();
    renderizar();
  });
  d.appendChild(t);
  var p = item.projetoId ? acharProjeto(item.projetoId) : null;
  if (p) d.appendChild(el('span', 'tag t-proj', '📁 ' + p.nome));
  if (item.urgente) d.appendChild(el('span', 'tag t-urg', '🔴 Fazer agora'));
  return d;
}

function cartao(item, botoes, extra){
  var c = el(
  'div',
  'card ' +
  (item.tipo === 'profissional'
    ? 'card-profissional'
    : 'card-pessoal')
);

  c.setAttribute('data-id', item.id);
  if (extra) c.appendChild(extra);
  c.appendChild(linhaTags(item));
  c.appendChild(el('small', null, dataCurta(item.criadoEm)));
  var p = el('p', null, item.texto);
  p.addEventListener('click', function(){ abrirCaptura(item.id); });
  c.appendChild(p);
  if(
  item.origem === 'audio' &&
  item.audioId
){

  var ouvirAudio =
    botao(
      '▶️ Ouvir áudio',
      'b-claro',
      function(){

        pedido(
          'readonly',
          function(store){

            return store.get(
              item.audioId
            );

          }
        )
        .then(function(audioSalvo){

          if(
            !audioSalvo ||
            !audioSalvo.blob
          ){

            alert(
              'Áudio não encontrado neste aparelho.'
            );

            return;

          }

          var playerExistente =
            c.querySelector(
              '.player-card-audio'
            );

          if(playerExistente){

            playerExistente
              .play();

            return;

          }

          var url =
            URL.createObjectURL(
              audioSalvo.blob
            );

          var player =
            document.createElement(
              'audio'
            );

          player.className =
            'player-card-audio';

          player.controls =
            true;

          player.src =
            url;

          player.style.width =
            '100%';

          player.style.margin =
            '8px 0 12px';

          c.insertBefore(
            player,
            ouvirAudio.parentNode
          );

          player.play();

        })
        .catch(function(){

          alert(
            'Não foi possível abrir o áudio.'
          );

        });

      }
    );


  var areaAudio =
    el(
      'div',
      'acoes'
    );

  areaAudio.style.marginBottom =
    '8px';

  areaAudio.appendChild(
    ouvirAudio
  );

  c.appendChild(
    areaAudio
  );

}

  if (botoes.length){
    var a = el('div', 'acoes');
    botoes.forEach(function(b){ a.appendChild(b); });
    c.appendChild(a);
  }
  return c;
}

function preencher(alvo, itens, montar, msgVazio){
  var box = $(alvo);
  box.innerHTML = '';
  if (!itens.length){ box.appendChild(el('div', 'vazio', msgVazio)); return; }
  itens.forEach(function(i){ box.appendChild(montar(i)); });
}

function cartaoEntrada(i){
  return cartao(i, [
    botao('Fazer', 'b-azul', function(){ mover(i.id, 'afazer'); }),
    botao('Guardar', 'b-claro', function(){ mover(i.id, 'conhecimento'); }),
    botao('Arquivar', 'b-cinza', function(){ mover(i.id, 'arquivado'); })
  ]);
}

function indicadorPDCA(status){
  var nivel = { afazer:0, andamento:1, aguardando:1, realizado:2, validado:3 }[status];
  var d = el('div', 'pdca');
  ['P','D','C','A'].forEach(function(letra, idx){
    var b = el('b', null, letra);
    if (status === 'validado') b.className = 'ok';
    else if (idx <= nivel) b.className = 'on';
    d.appendChild(b);
  });
  return d;
}

function botoesKanban(i){
  switch(i.status){
    case 'afazer': return [ botao('Iniciar', 'b-azul', function(){ mover(i.id, 'andamento'); }) ];
    case 'andamento': return [
      botao('Aguardar', 'b-claro', function(){ mover(i.id, 'aguardando'); }),
      botao('Concluir', 'b-azul', function(){ mover(i.id, 'realizado'); })
    ];
    case 'aguardando': return [ botao('Retomar', 'b-azul', function(){ mover(i.id, 'andamento'); }) ];
    case 'realizado': return [ botao('Validar', 'b-amarelo', function(){ validar(i.id); }) ];
    case 'validado': return [ botao('Reabrir', 'b-cinza', function(){ mover(i.id, 'afazer'); }) ];
  }
  return [];
}

function passaFiltro(tipo){ return filtroTipo === 'todos' || tipo === filtroTipo; }

function renderProjetos(){
  var box = $('listaProjetos');
  box.innerHTML = '';
  var ps = dados.projetos.filter(function(p){ return passaFiltro(p.tipo); });
  if (!ps.length){ box.appendChild(el('div', 'vazio', 'Nenhum projeto. Toque em ＋ Novo.')); return; }
  ps.forEach(function(p){
    var pr = progresso(p.id);
var c = el(
  'div',
  'proj ' +
  (p.tipo === 'profissional'
    ? 'proj-profissional'
    : 'proj-pessoal')
);

    var topo = el('div', 'proj-topo');
    topo.appendChild(el('b', null, p.nome));
    topo.appendChild(el('span', 'tag ' + classeTipo(p.tipo), rotuloTipo(p.tipo)));
    c.appendChild(topo);
    var barra = el('div', 'barra');
    var prog = el(
  'div',
  'prog ' +
  (p.tipo === 'profissional'
    ? 'prog-profissional'
    : 'prog-pessoal')
);

    prog.style.width = pr.pct + '%';
    barra.appendChild(prog);
    c.appendChild(barra);
    var leg = el('div', 'legenda');
    leg.appendChild(el('span', null, pr.feitos + '/' + pr.total + ' validadas · ' + pr.pct + '%'));
    var nArq = el('span', null, '📎 0');
    leg.appendChild(nArq);
    c.appendChild(leg);
    listarArquivos(p.id).then(function(l){ nArq.textContent = '📎 ' + l.length; }).catch(function(){});
    c.addEventListener('click', function(){ abrirDetalhe(p.id); });
    box.appendChild(c);
  });
}

/* ARRASTAR COM O DEDO */
function ativarArrastar(){
  if (!window.Sortable) return;
  document.querySelectorAll('#kanban .cards').forEach(function(area){
    Sortable.create(area, {
      group: 'kanban', animation: 180, delay: 180, delayOnTouchOnly: true, touchStartThreshold: 5,
      filter: 'button', preventOnFilter: false, ghostClass: 'arrastando', chosenClass: 'escolhido',
      scroll: true, scrollSensitivity: 80, scrollSpeed: 14, bubbleScroll: true,
      onEnd: function(evt){
        var id = evt.item.getAttribute('data-id');
        var novo = evt.to.getAttribute('data-status');
        if (novo === evt.from.getAttribute('data-status')) return;
        if (novo === 'validado'){ validar(id); return; }
        mover(id, novo);
      }
    });
  });
}

function carregarSortable(){
  if (window.Sortable) return;
  var s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/sortablejs@1.15.6/Sortable.min.js';
  s.onload = function(){ if (usuario) renderizar(); };
  document.head.appendChild(s);
}
/* PAINEL HOJE */

function linhaHoje(titulo, detalhe, tipo, aoClicar){
  var l = el('div', 'linha-hoje' + (tipo === 'profissional' ? ' pro' : ''));
  l.appendChild(el('b', null, titulo));
  if (detalhe) l.appendChild(el('small', null, detalhe));
  l.addEventListener('click', aoClicar);
  return l;
}

function vazioHoje(box, msg){
  box.appendChild(el('div', 'vazio', msg));
}

function renderPainelHoje(){

  function contar(st){
    return dados.itens.filter(function(i){ return i.status === st; }).length;
  }

  $('hjAfazer').textContent = contar('afazer');
  $('hjAndamento').textContent = contar('andamento');
  $('hjAguardando').textContent = contar('aguardando');

  var limite = Date.now() - 7 * 86400000;
  $('hjValidados').textContent = dados.itens.filter(function(i){
    return i.status === 'validado' &&
      new Date(i.atualizadoEm || i.criadoEm).getTime() >= limite;
  }).length;

  function nomeProjeto(i){
    var p = i.projetoId ? acharProjeto(i.projetoId) : null;
    return p ? ' · 📁 ' + p.nome : '';
  }

  /* FOCO AGORA */
  var peso = function(i){
    return (i.urgente ? 4 : 0) + (i.importante ? 2 : 0) + (i.status === 'andamento' ? 1 : 0);
  };

  var foco = dados.itens
    .filter(function(i){ return i.status === 'afazer' || i.status === 'andamento'; })
    .sort(function(a, b){ return peso(b) - peso(a); })
    .slice(0, 5);

  var boxFoco = $('listaFoco');
  boxFoco.innerHTML = '';
  if (!foco.length) vazioHoje(boxFoco, 'Nenhuma ação ativa. Capture algo ou mova um cartão para A fazer.');
  foco.forEach(function(i){
    var marca = (i.urgente ? '🔴 ' : '') + (i.importante ? '⭐ ' : '');
    boxFoco.appendChild(
      linhaHoje(marca + i.texto, (NOMES[i.status] || i.status) + nomeProjeto(i), i.tipo,
        function(){ abrirCaptura(i.id); })
    );
  });

  /* AGUARDANDO */
  var aguardando = dados.itens.filter(function(i){ return i.status === 'aguardando'; });
  var boxAg = $('listaAguardandoHoje');
  boxAg.innerHTML = '';
  if (!aguardando.length) vazioHoje(boxAg, 'Nada aguardando retorno.');
  aguardando.slice(0, 5).forEach(function(i){
    var dias = Math.floor((Date.now() - new Date(i.atualizadoEm || i.criadoEm).getTime()) / 86400000);
    boxAg.appendChild(
      linhaHoje(i.texto, 'Parado há ' + dias + ' dia(s)' + nomeProjeto(i), i.tipo,
        function(){ abrirCaptura(i.id); })
    );
  });

  /* PROJETOS ATIVOS */
  var boxPr = $('listaProjetosHoje');
  boxPr.innerHTML = '';
  var ativos = dados.projetos.filter(function(p){
    var pr = progresso(p.id);
    return pr.total === 0 || pr.pct < 100;
  });
  if (!ativos.length) vazioHoje(boxPr, 'Nenhum projeto ativo.');
  ativos.slice(0, 5).forEach(function(p){
    var pr = progresso(p.id);
    var l = linhaHoje(p.nome, pr.feitos + ' de ' + pr.total + ' validadas · ' + pr.pct + '%', p.tipo,
      function(){ trocarTela('projetos'); abrirDetalhe(p.id); });
    var barra = el('div', 'barra');
    var prog = el('div', 'prog');
    prog.style.width = pr.pct + '%';
    barra.appendChild(prog);
    l.appendChild(barra);
    boxPr.appendChild(l);
  });

}
/* BARRA LATERAL */

function renderLateral(){
  var box = $('listaProjetosLateral');
  if (!box) return;
  box.innerHTML = '';
  if (!dados.projetos.length){
    box.appendChild(el('div', 'lateral-titulo', 'Nenhum projeto ainda.'));
  }
  dados.projetos.forEach(function(p){
    var pr = progresso(p.id);
    var l = el('div', 'lat-proj' + (p.tipo === 'profissional' ? ' pro' : ''));
    l.appendChild(el('i'));
    l.appendChild(el('span', null, p.nome));
    l.appendChild(el('small', null, pr.pct + '%'));
    l.addEventListener('click', function(){ trocarTela('projetos'); abrirDetalhe(p.id); });
    box.appendChild(l);
  });
  if (usuario){
    $('nomeLateral').textContent = usuario.nome.trim().split(' ')[0];
    $('avatarLateral').textContent = usuario.nome.trim().charAt(0).toUpperCase();
  }
}

$('btnConfigLateral').addEventListener('click', function(){ $('btnConfig').click(); });
$('btnPerfilLateral').addEventListener('click', function(){ $('btnAvatar').click(); });
$('btnNovoProjetoLateral').addEventListener('click', function(){ abrirFormProjeto(); });
/* ===== AMBIENTES: PESSOAL x PROFISSIONAL x COMPARTILHADO ===== */

var AMBIENTES = ['pessoal','profissional','compartilhado'];

var ambiente =
  AMBIENTES.indexOf(localStorage.getItem('nowfind_ambiente')) >= 0
    ? localStorage.getItem('nowfind_ambiente')
    : 'pessoal';

filtroTipo = ambiente;

function seguirAmbiente(t){
  if (AMBIENTES.indexOf(t) < 0) return;
  if (t === ambiente) return;
  ambiente = t;
  filtroTipo = t;
  localStorage.setItem('nowfind_ambiente', t);
}

function trocarAmbiente(t){
  seguirAmbiente(t);
  if (t === 'compartilhado'){
    trocarTela('espaco');
    renderizar();
    carregarEspacos();
    return;
  }
  trocarTela('hoje');
  renderizar();
}

function atualizarSeletorAmbiente(){
  document.querySelectorAll('.amb-switch button').forEach(function(b){
    b.classList.toggle('sel', b.getAttribute('data-amb') === ambiente);
  });
}

document.querySelectorAll('.amb-switch button').forEach(function(b){
  b.addEventListener('click', function(){
    trocarAmbiente(b.getAttribute('data-amb'));
  });
});

/* novas capturas já nascem no ambiente aberto */
var abrirCapturaBase = abrirCaptura;
abrirCaptura = function(id, pid){
  if (ambiente === 'compartilhado' && !id){
    alert('Os projetos e as tarefas do Espaço chegam na próxima etapa. Por enquanto, crie o espaço e convide as pessoas.');
    return;
  }
  abrirCapturaBase(id, pid);
  if (!id && !pid) definirSegmento('capTipo', ambiente);
};

var abrirAudioBase = abrirAudio;
abrirAudio = function(){
  if (ambiente === 'compartilhado'){
    alert('O áudio no Espaço chega na próxima etapa.');
    return;
  }
  abrirAudioBase();
  definirSegmento('audioTipo', ambiente);
};
/* se salvar algo do outro ambiente, o app vai junto */
var salvarDadosBase = salvarDados;
salvarDados = function(){
  salvarDadosBase();
  var recente = null;
  dados.itens.forEach(function(i){
    var t = new Date(i.atualizadoEm || i.criadoEm || 0).getTime();
    if (!recente || t > recente.t) recente = { t: t, tipo: i.tipo };
  });
  if (recente && Date.now() - recente.t < 3000) seguirAmbiente(recente.tipo);
};

/* mostra só o ambiente aberto */
function renderizar(){
  var todosItens = dados.itens;
  var todosProjetos = dados.projetos;
  dados.itens = todosItens.filter(function(i){ return (i.tipo || 'pessoal') === ambiente; });
  dados.projetos = todosProjetos.filter(function(p){ return (p.tipo || 'pessoal') === ambiente; });
  try {
    renderizarTudo();
  } finally {
    dados.itens = todosItens;
    dados.projetos = todosProjetos;
  }
  atualizarSeletorAmbiente();
}

function renderizarTudo(){
  aplicarConfig();
  renderPainelHoje();
  renderLateral();

  var entrada = dados.itens.filter(function(i){ return i.status === 'entrada'; });
  $('contEntrada').textContent = entrada.length;
  preencher('listaHoje', entrada, cartaoEntrada, '✓ Tudo processado. Nenhuma captura aguardando decisão.');

  $('textoParaDecidir').textContent =
    entrada.length === 0
      ? 'Nada pendente de decisão.'
      : entrada.length === 1
        ? '1 captura aguarda sua decisão.'
        : entrada.length + ' capturas aguardam sua decisão.';

  preencher('listaEntrada', entrada, cartaoEntrada, 'Caixa de entrada vazia.');

  var conhecimento = dados.itens.filter(function(i){ return i.status === 'conhecimento'; });
  preencher('listaConhecimento', conhecimento, function(i){
    return cartao(i, [ botao('Transformar em ação', 'b-azul', function(){ mover(i.id, 'afazer'); }) ]);
  }, 'Nada guardado ainda.');

  renderCartaoRevisao();
  renderRevisao();
  renderProjetos();

  var colunas = [['afazer','A fazer'],['andamento','Em andamento'],['aguardando','Aguardando'],['realizado','Realizado'],['validado','Validado']];
  var k = $('kanban');
  var posicao = k.scrollLeft;
  k.innerHTML = '';
  colunas.forEach(function(col){
    var itens = dados.itens.filter(function(i){ return i.status === col[0]; });
    var c = el('div', 'coluna');
    var h = el('h4');
    h.appendChild(el('span', null, col[1]));
    h.appendChild(el('span', 'badge', String(itens.length)));
    c.appendChild(h);
    var area = el('div', 'cards');
    area.setAttribute('data-status', col[0]);
    itens.forEach(function(i){ area.appendChild(cartao(i, botoesKanban(i), indicadorPDCA(i.status))); });
    c.appendChild(area);
    k.appendChild(c);
  });
  k.scrollLeft = posicao;
  ativarArrastar();
}
/* ÁUDIO */

var gravadorAudio = null;
var streamAudio = null;
var partesAudio = [];
var blobAudio = null;
var urlAudio = null;
var inicioAudio = null;
var timerAudio = null;


function preencherProjetosAudio(){

  var select = $('audioProjeto');

  select.innerHTML = '';

  var vazio = el(
    'option',
    null,
    'Sem projeto'
  );

  vazio.value = '';

  select.appendChild(vazio);

  dados.projetos.forEach(function(p){

    var opcao = el(
      'option',
      null,
      p.nome
    );

    opcao.value = p.id;

    select.appendChild(opcao);

  });

}


function abrirAudio(){
editandoId = null;
capturaDireta = false;
$('capTitulo').textContent = 'O que está na sua cabeça?';
$('btnSalvarCaptura').textContent = 'Salvar na Entrada';
$('btnExcluirItem').classList.add('oculto');
$('blocoAnexosTarefa').classList.add('oculto');

  preencherProjetosAudio();

  definirSegmento(
    'audioTipo',
    'pessoal'
  );

  $('tempoAudio').textContent =
    '00:00';

  $('playerAudio').classList.add(
    'oculto'
  );

  $('btnSalvarAudio').classList.add(
    'oculto'
  );

  $('btnPararAudio').classList.add(
    'oculto'
  );

  $('btnGravarAudio').classList.remove(
    'oculto'
  );

  mostrar('modalAudio');

}


async function iniciarAudio(){

  try {

    streamAudio =
      await navigator.mediaDevices
        .getUserMedia({
          audio: true
        });

    partesAudio = [];
    blobAudio = null;

    gravadorAudio =
      new MediaRecorder(streamAudio);

    gravadorAudio.ondataavailable =
      function(event){

        if(
          event.data &&
          event.data.size > 0
        ){

          partesAudio.push(
            event.data
          );

        }

      };


    gravadorAudio.onstop =
      function(){

        blobAudio =
          new Blob(
            partesAudio,
            {
              type:
                gravadorAudio.mimeType ||
                'audio/mp4'
            }
          );

        if(urlAudio){

          URL.revokeObjectURL(
            urlAudio
          );

        }

        urlAudio =
          URL.createObjectURL(
            blobAudio
          );

        $('playerAudio').src =
          urlAudio;

        $('playerAudio')
          .classList
          .remove('oculto');

        $('btnSalvarAudio')
          .classList
          .remove('oculto');

      };


    gravadorAudio.start();

    inicioAudio = Date.now();

    $('btnGravarAudio')
      .classList
      .add('oculto');

    $('btnPararAudio')
      .classList
      .remove('oculto');


    timerAudio =
      setInterval(function(){

        var segundos =
          Math.floor(
            (
              Date.now() -
              inicioAudio
            ) / 1000
          );

        var min =
          String(
            Math.floor(
              segundos / 60
            )
          ).padStart(2,'0');

        var seg =
          String(
            segundos % 60
          ).padStart(2,'0');

        $('tempoAudio')
          .textContent =
            min + ':' + seg;

      }, 250);


  } catch(erro){

    alert(
      'Não foi possível acessar o microfone. Verifique a permissão do Safari.'
    );

  }

}


function pararAudio(){

  if(
    gravadorAudio &&
    gravadorAudio.state !==
      'inactive'
  ){

    gravadorAudio.stop();

  }


  if(timerAudio){

    clearInterval(
      timerAudio
    );

    timerAudio = null;

  }


  if(streamAudio){

    streamAudio
      .getTracks()
      .forEach(function(track){

        track.stop();

      });

    streamAudio = null;

  }


  $('btnPararAudio')
    .classList
    .add('oculto');

  $('btnGravarAudio')
    .classList
    .remove('oculto');

}


function fecharAudio(){

  if(
    gravadorAudio &&
    gravadorAudio.state ===
      'recording'
  ){

    pararAudio();

  }

  esconder(
    'modalAudio'
  );

}
async function salvarAudio(){

  if(!blobAudio){

    alert(
      'Grave um áudio antes de salvar.'
    );

    return;

  }

  var tipo =
    lerSegmento(
      'audioTipo'
    );

  var projetoId =
    $('audioProjeto').value || null;

  var audioId =
    'audio_' + Date.now();

  var duracao =
    $('tempoAudio').textContent;


  try {

    await pedido(
      'readwrite',
      function(store){

        return store.put({

          id: audioId,

          projetoId: projetoId,

          usuario: usuario.email,

          nome:
            'Áudio ' +
            duracao,

          mime:
            blobAudio.type ||
            'audio/mp4',

          tamanho:
            blobAudio.size,

          blob:
            blobAudio,

          criadoEm:
            agora(),

          origem:
            'audio'

        });

      }
    );


    dados.itens.unshift({

      id:
        String(Date.now()),

      texto:
        '🎙️ Áudio ' +
        duracao,

      tipo:
        tipo,

      projetoId:
        projetoId,

      origem:
        'audio',

      audioId:
        audioId,

      duracaoAudio:
        duracao,

      status:
        'entrada',

      urgente:
        false,

      importante:
        false,

      criadoEm:
        agora()

    });


    salvarDados();

    esconder(
      'modalAudio'
    );


    blobAudio = null;
    partesAudio = [];


    if(urlAudio){

      URL.revokeObjectURL(
        urlAudio
      );

      urlAudio = null;

    }


    $('playerAudio')
      .removeAttribute(
        'src'
      );


    renderizar();


  } catch(erro){

    alert(
      'Não foi possível salvar o áudio neste aparelho.'
    );

  }

}
  async function organizarAudioComIA(){

  if(!blobAudio){

    alert(
      'Grave um áudio antes de organizar.'
    );

    return;
  }

  var tipo =
    lerSegmento('audioTipo');

  var projetoId =
    $('audioProjeto').value || '';

  try {

    $('btnOrganizarAudioIA').disabled = true;

    $('btnOrganizarAudioIA').innerHTML =
  '<i class="ico-ia nf-robo-pensando"></i> Entendendo seu áudio...';

    var respostaAudio =
      await fetch(
        NOWFIND_IA_URL + '/api/audio',
        {
          method: 'POST',

          headers: {
            'Content-Type':
              blobAudio.type ||
              'application/octet-stream',

            'X-NowFind-Tipo':
              tipo
          },

          body: blobAudio
        }
      );


    var retornoAudio =
      await respostaAudio.json();


    if(
      !respostaAudio.ok ||
      !retornoAudio.ok
    ){

      throw new Error(
        retornoAudio.erro ||
        'Não foi possível entender o áudio.'
      );
    }


    var transcricao =
      (
        retornoAudio.transcricao ||
        ''
      ).trim();


    if(!transcricao){

      throw new Error(
        'O áudio não gerou uma transcrição válida.'
      );
    }


    esconder('modalAudio');


    $('txtCaptura').value =
      transcricao;


    definirSegmento(
      'capTipo',
      tipo
    );


    opcoesProjetos(
      projetoId
    );


    mostrar('modalCaptura');


    $('resultadoIA')
      .classList
      .remove('oculto');


    $('resultadoIA').innerHTML =
      '<b>🎙️ Transcrição original</b>' +
      '<p style="margin-top:8px;line-height:1.4">' +
      transcricao +
      '</p>' +
      '<p style="margin-top:10px;color:#737789;font-size:12px">' +
      'Agora o NowFind está organizando o conteúdo...' +
      '</p>';


    await organizarComIA();

  }

  catch(erro){

    alert(
      'Não consegui organizar este áudio: ' +
      erro.message
    );
  }

  finally {

    $('btnOrganizarAudioIA').disabled =
      false;

   $('btnOrganizarAudioIA').innerHTML =
  '<i class="ico-ia"></i> Organizar áudio com IA';
  }

}

const NOWFIND_IA_URL = "https://nowfind-ia.raul-almeida-siqueira.workers.dev";
async function organizarComIA(){

  var texto =
    $('txtCaptura').value.trim();

  if(!texto){

    alert('Escreva ou cole algo para a IA organizar.');

    return;

  }

  var tipo =
    lerSegmento('capTipo');

  var area =
    $('resultadoIA');

  area.classList.remove('oculto');

  area.innerHTML =
    '<b><i class="ico-ia nf-robo-pensando"></i> NowFind IA</b><p style="margin-top:8px;color:#737789">Analisando e organizando...</p>';

  $('btnOrganizarIA').disabled = true;

  try {

    var resposta =
      await fetch(
        NOWFIND_IA_URL + '/api/organizar',
        {
          method: 'POST',

          headers: {
            'Content-Type':
              'application/json'
          },

          body: JSON.stringify({
            texto: texto,
            tipo: tipo
          })
        }
      );

    var dadosIA =
      await resposta.json();

    if(
      !resposta.ok ||
      !dadosIA.ok
    ){

      throw new Error(
        dadosIA.erro ||
        'Falha na análise.'
      );

    }

  var analise =
  dadosIA.analise;

if(
  analise &&
  analise.response
){
  analise =
    analise.response;
}

if(
  typeof analise === 'string'
){

  var bruto = analise;

  var limpo = bruto
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();

  var ini = limpo.indexOf('{');
  var fim = limpo.lastIndexOf('}');

  if(ini >= 0 && fim > ini){
    limpo = limpo.substring(ini, fim + 1);
  }

  try {

    analise =
      JSON.parse(limpo);

  } catch(erro){

    throw new Error(
      'Formato não interpretado. Início da resposta: ' +
      bruto.substring(0, 200)
    );

  }

}


if(
  !analise ||
  typeof analise !== 'object'
){

  throw new Error(
    'A IA não retornou uma análise estruturada válida.'
  );

}
ultimaAnaliseIA = analise;

mostrarResultadoIA(
  analise
);


  }

  catch(erro){

    area.innerHTML =
      '<b>Não consegui organizar esta captura.</b>' +
      '<p style="margin-top:8px;color:#737789">' +
      erro.message +
      '</p>';

  }

  finally{

    $('btnOrganizarIA').disabled =
      false;

  }

}

function mostrarResultadoIA(analise){

  var area =
    $('resultadoIA');

  area.innerHTML = '';


  /* =====================================
     CABEÇALHO
     ===================================== */

  var titulo =
    el(
      'b',
      null,
      ' Entendi assim'
    );

  area.appendChild(titulo);


  /* =====================================
     1. O QUE VOCÊ TROUXE
     ===================================== */

  var temOriginal =
    (
      analise.fatos_relevantes &&
      analise.fatos_relevantes.length
    ) ||
    (
      analise.pessoas_citadas &&
      analise.pessoas_citadas.length
    ) ||
    (
      analise.numeros_dados &&
      analise.numeros_dados.length
    ) ||
    (
      analise.datas_prazos &&
      analise.datas_prazos.length
    ) ||
    (
      analise.condicoes &&
      analise.condicoes.length
    ) ||
    (
      analise.decisoes &&
      analise.decisoes.length
    ) ||
    (
      analise.duvidas_pendentes &&
      analise.duvidas_pendentes.length
    );


  if(temOriginal){

    var blocoOriginal =
      document.createElement(
        'div'
      );

    blocoOriginal.style.cssText =
      'background:white;' +
      'border-left:4px solid #4F5FFF;' +
      'padding:12px;' +
      'border-radius:10px;' +
      'margin-top:14px;';


    var tituloOriginal =
      document.createElement(
        'b'
      );

    tituloOriginal.textContent =
      '📌 O que você trouxe';

    blocoOriginal.appendChild(
      tituloOriginal
    );


    adicionarListaIA(
      blocoOriginal,
      'Fatos relevantes',
      analise.fatos_relevantes
    );


    adicionarListaIA(
      blocoOriginal,
      'Pessoas citadas',
      analise.pessoas_citadas
    );


    adicionarListaIA(
      blocoOriginal,
      'Números / dados',
      analise.numeros_dados
    );


    adicionarListaIA(
      blocoOriginal,
      'Datas / prazos',
      analise.datas_prazos
    );


    adicionarListaIA(
      blocoOriginal,
      'Condições',
      analise.condicoes
    );


    adicionarListaIA(
      blocoOriginal,
      'Decisões',
      analise.decisoes
    );


    adicionarListaIA(
      blocoOriginal,
      'Dúvidas / pendências',
      analise.duvidas_pendentes
    );


    area.appendChild(
      blocoOriginal
    );

  }


  /* =====================================
     2. COMO O NOWFIND ORGANIZOU
     ===================================== */

  var organizacao =
    document.createElement(
      'div'
    );

  organizacao.style.cssText =
    'background:#F7F7FF;' +
    'border-left:4px solid #333399;' +
    'padding:12px;' +
    'border-radius:10px;' +
    'margin-top:14px;';


  var tituloOrganizacao =
    document.createElement(
      'b'
    );

  tituloOrganizacao.textContent =
    ' Como o NowFind organizou';

  organizacao.appendChild(
    tituloOrganizacao
  );


  if(analise.resumo){

    organizacao.appendChild(
      criarLinhaIA(
        'Resumo',
        analise.resumo
      )
    );

  }


  if(analise.objetivo){

    organizacao.appendChild(
      criarLinhaIA(
        '🎯 Objetivo',
        analise.objetivo
      )
    );

  }


  if(analise.projeto_sugerido){

    organizacao.appendChild(
      criarLinhaIA(
        '📁 Projeto sugerido',
        analise.projeto_sugerido
      )
    );

  }


  if(analise.prazo){

    organizacao.appendChild(
      criarLinhaIA(
        '📅 Prazo',
        analise.prazo
      )
    );

  }


  if(analise.proxima_acao){

    organizacao.appendChild(
      criarLinhaIA(
        '⚡ Próxima ação',
        analise.proxima_acao
      )
    );

  }


  /* =====================================
     TAREFAS
     ===================================== */

  if(
    analise.tarefas &&
    analise.tarefas.length
  ){

    var blocoTarefas =
      document.createElement(
        'div'
      );

    blocoTarefas.style.marginTop =
      '14px';


    var tituloTarefas =
      document.createElement(
        'b'
      );

    tituloTarefas.textContent =
      '✅ Ações identificadas';

    blocoTarefas.appendChild(
      tituloTarefas
    );


    analise.tarefas.forEach(
      function(tarefa, indice){

        var item =
          document.createElement(
            'div'
          );

        item.style.cssText =
          'background:white;' +
          'padding:10px;' +
          'border-radius:10px;' +
          'margin-top:7px;' +
          'font-size:13px;' +
          'line-height:1.4;';


        var texto =
          (indice + 1) +
          '. ' +
          tarefa.titulo;


        if(tarefa.prazo){

          texto +=
            '\n📅 ' +
            tarefa.prazo;

        }


        if(tarefa.depende_de){

          texto +=
            '\n↳ Depende de: ' +
            tarefa.depende_de;

        }


        if(tarefa.urgente){

          texto +=
            '\n🔴 Urgente';

        }


        if(tarefa.importante){

          texto +=
            '\n⭐ Importante';

        }


        item.textContent =
          texto;

        item.style.whiteSpace =
          'pre-line';


        blocoTarefas.appendChild(
          item
        );

      }
    );


    organizacao.appendChild(
      blocoTarefas
    );

  }


  /* =====================================
     MARCOS
     ===================================== */

  if(
    analise.marcos &&
    analise.marcos.length
  ){

    adicionarListaIA(
      organizacao,
      '◆ Marcos',
      analise.marcos
    );

  }


  /* =====================================
     RISCOS
     ===================================== */

  if(
    analise.riscos &&
    analise.riscos.length
  ){

    adicionarListaIA(
      organizacao,
      '⚠️ Riscos / impedimentos',
      analise.riscos
    );

  }


  /* =====================================
     CONHECIMENTO
     ===================================== */

  if(
    analise.conhecimento &&
    analise.conhecimento.length
  ){

    adicionarListaIA(
      organizacao,
      '🧠 Guardar como conhecimento',
      analise.conhecimento
    );

  }


  area.appendChild(
    organizacao
  );


  /* =====================================
     3. SUGESTÃO DA IA
     ===================================== */

  if(analise.conselho){

    var conselho =
      document.createElement(
        'div'
      );

    conselho.style.cssText =
      'background:#FFF7CC;' +
      'border-left:4px solid #4F5FFF;' +
      'padding:12px;' +
      'border-radius:10px;' +
      'margin-top:14px;' +
      'font-size:13px;' +
      'line-height:1.4;';


    var tituloConselho =
      document.createElement(
        'b'
      );

    tituloConselho.textContent =
      '💡 Sugestão da IA';


    conselho.appendChild(
      tituloConselho
    );


    var textoConselho =
      document.createElement(
        'div'
      );

    textoConselho.style.marginTop =
      '6px';

    textoConselho.textContent =
      analise.conselho;


    conselho.appendChild(
      textoConselho
    );


    area.appendChild(
      conselho
    );

  }

/* =====================================
   CRIAR COMO: SÓ TAREFAS, PROJETO EXISTENTE OU PROJETO NOVO
   ===================================== */
var rotuloCriar = el('label', null, 'Criar como');
rotuloCriar.style.marginTop = '16px';
area.appendChild(rotuloCriar);
 
var escolhaCriar = el('div', 'segmento');
var btnTarefas = el('button', null, '✅ Só tarefas');
btnTarefas.type = 'button';
var btnExistente = el('button', null, '📂 Existente');
btnExistente.type = 'button';
var btnNovo = el('button', null, '➕ Novo');
btnNovo.type = 'button';
escolhaCriar.appendChild(btnTarefas);
escolhaCriar.appendChild(btnExistente);
escolhaCriar.appendChild(btnNovo);
area.appendChild(escolhaCriar);
 
var dicaCriar = el('p', null, '');
dicaCriar.style.cssText = 'margin-top:8px;color:#737789;font-size:12px';
area.appendChild(dicaCriar);
 
/* escolher um projeto que já existe */
var campoExistente = el('div');
campoExistente.style.marginTop = '8px';
var seletorProjeto = document.createElement('select');
var opcaoVazia = el('option', null, 'Escolha o projeto...');
opcaoVazia.value = '';
seletorProjeto.appendChild(opcaoVazia);
dados.projetos.forEach(function(p){
  var op = el(
    'option',
    null,
    p.nome + ' · ' + (p.tipo === 'profissional' ? 'Profissional' : 'Pessoal')
  );
  op.value = p.id;
  seletorProjeto.appendChild(op);
});
campoExistente.appendChild(seletorProjeto);
area.appendChild(campoExistente);
 
/* dar nome a um projeto novo */
var campoNovo = el('div');
campoNovo.style.marginTop = '8px';
var nomeNovo = document.createElement('input');
nomeNovo.type = 'text';
nomeNovo.maxLength = 120;
nomeNovo.placeholder = 'Nome do novo projeto';
nomeNovo.value = analise.projeto_sugerido || analise.objetivo || '';
campoNovo.appendChild(nomeNovo);
area.appendChild(campoNovo);
 
var destino = { modo: 'tarefas', projetoId: null, nome: nomeNovo.value };
analise._destino = destino;
 
function aplicarDestino(modo){
  destino.modo = modo;
  btnTarefas.classList.toggle('sel', modo === 'tarefas');
  btnExistente.classList.toggle('sel', modo === 'existente');
  btnNovo.classList.toggle('sel', modo === 'novo');
  campoExistente.classList.toggle('oculto', modo !== 'existente');
  campoNovo.classList.toggle('oculto', modo !== 'novo');
  dicaCriar.textContent =
    modo === 'tarefas'
      ? 'Cria só as tarefas, sem projeto. Você pode ligá-las a um projeto depois.'
      : (modo === 'existente'
          ? 'As tarefas entram no projeto escolhido.'
          : 'Cria um projeto novo com as tarefas dentro.');
}
btnTarefas.addEventListener('click', function(){ aplicarDestino('tarefas'); });
btnExistente.addEventListener('click', function(){ aplicarDestino('existente'); });
btnNovo.addEventListener('click', function(){ aplicarDestino('novo'); });
seletorProjeto.addEventListener('change', function(){
  destino.projetoId = seletorProjeto.value || null;
  var escolhido = acharProjeto(seletorProjeto.value);
  /* acompanha o ambiente do projeto, como no campo Projeto da captura */
  if (escolhido) definirSegmento('capTipo', escolhido.tipo);
});
nomeNovo.addEventListener('input', function(){ destino.nome = nomeNovo.value; });
 
/* se um projeto já estava escolhido na captura, começa nele */
var projetoDaCaptura = $('capProjeto') ? $('capProjeto').value : '';
if (projetoDaCaptura && acharProjeto(projetoDaCaptura)){
  seletorProjeto.value = projetoDaCaptura;
  destino.projetoId = projetoDaCaptura;
  aplicarDestino('existente');
} else {
  aplicarDestino('tarefas');
}
  /* =====================================
     BOTÕES
     ===================================== */

  var botoes =
    document.createElement(
      'div'
    );

  botoes.className =
    'acoes';

  botoes.style.marginTop =
    '16px';


  botoes.appendChild(

    botao(
      '✓ Criar organização',
      'b-azul',
      function(){

        aceitarAnaliseIA(
          analise
        );

      }
    )

  );


  botoes.appendChild(

    botao(
      '↻ Reanalisar',
      'b-claro',
      organizarComIA
    )

  );


  botoes.appendChild(

    botao(
      'Ignorar',
      'b-cinza',
      function(){

        area.classList.add(
          'oculto'
        );

      }
    )

  );


  area.appendChild(
    botoes
  );

}
function adicionarListaIA(
  container,
  titulo,
  itens
){

  if(
    !Array.isArray(itens) ||
    itens.length === 0
  ){
    return;
  }

  var bloco =
    document.createElement(
      'div'
    );

  bloco.style.marginTop =
    '12px';

  var tituloEl =
    document.createElement(
      'b'
    );

  tituloEl.textContent =
    titulo;

  tituloEl.style.fontSize =
    '13px';

  bloco.appendChild(
    tituloEl
  );

  itens.forEach(
    function(item){

      if(!item){
        return;
      }

      var linha =
        document.createElement(
          'div'
        );

      linha.style.cssText =
        'font-size:13px;' +
        'line-height:1.4;' +
        'margin-top:4px;';

      linha.textContent =
        '• ' + item;

      bloco.appendChild(
        linha
      );

    }
  );

  container.appendChild(
    bloco
  );

}

function criarLinhaIA(
  titulo,
  valor
){

  var bloco =
    document.createElement(
      'div'
    );

  bloco.style.cssText =
    'margin-top:12px;' +
    'font-size:13px;' +
    'line-height:1.4;';

  var t =
    document.createElement(
      'b'
    );

  t.textContent =
    titulo;

  bloco.appendChild(t);

  bloco.appendChild(
    document.createElement(
      'br'
    )
  );

  bloco.appendChild(
    document.createTextNode(
      valor
    )
  );

  return bloco;

}


function criarListaIA(
  titulo,
  itens
){

  var bloco =
    document.createElement(
      'div'
    );

  bloco.style.cssText =
    'margin-top:14px;' +
    'font-size:13px;';

  var t =
    document.createElement(
      'b'
    );

  t.textContent =
    titulo;

  bloco.appendChild(t);


  itens.forEach(
    function(item){

      var linha =
        document.createElement(
          'div'
        );

      linha.style.marginTop =
        '5px';

      linha.textContent =
        '• ' + item;

      bloco.appendChild(
        linha
      );

    }
  );

  return bloco;

}


function aceitarAnaliseIA(analise){

  var tipo = lerSegmento('capTipo');
  if (tipo !== 'profissional' && tipo !== 'pessoal'){
    tipo = (typeof ambiente !== 'undefined') ? ambiente : 'pessoal';
  }
  analise.tipo = tipo;

   var destinoIA = analise._destino || { modo: 'tarefas' };
  if (destinoIA.modo === 'existente' && !acharProjeto(destinoIA.projetoId)){
    alert('Escolha em qual projeto as tarefas vão entrar.');
    return;
  }
  var projetoId = null;
  if (destinoIA.modo === 'existente'){
    projetoId = destinoIA.projetoId;
    analise.classificacao = 'acao';
  } else if (destinoIA.modo === 'novo'){
    analise.classificacao = 'projeto';
    analise.projeto_sugerido =
      String(destinoIA.nome || '').trim() ||
      analise.projeto_sugerido ||
      analise.objetivo ||
      'Novo projeto';
  } else {
    analise.classificacao = 'acao';
  }


  /* =========================
     PROFISSIONAL
     Cria estrutura de projeto
     ========================= */

 if(
  tipo === 'profissional' &&
  analise.classificacao === 'projeto'
){

    var nomeProjeto =
      analise.projeto_sugerido ||
      analise.objetivo ||
      'Projeto profissional';


    /* Verifica se projeto já existe */

    var projetoExistente =
      dados.projetos.find(
        function(p){

          return p.nome
            .toLowerCase()
            .trim() ===
            nomeProjeto
            .toLowerCase()
            .trim();

        }
      );


    if(projetoExistente){

      projetoId =
        projetoExistente.id;

    } else {

      projetoId =
        'p' + Date.now();


      dados.projetos.unshift({

        id:
          projetoId,

        nome:
          nomeProjeto,

        tipo:
          'profissional',

        objetivo:
          analise.objetivo ||
          '',

        prazo:
          analise.prazo ||
          null,

        marcos:
          analise.marcos ||
          [],

        riscos:
          analise.riscos ||
          [],

        proximaAcao:
          analise.proxima_acao ||
          null,

        criadoPorIA:
          true,

        criadoEm:
          agora()

      });

    }

  }


  /* =========================
     PESSOAL
     Projeto só se fizer sentido
     ========================= */

  if(
    tipo === 'pessoal' &&
    analise.classificacao === 'projeto' &&
    analise.projeto_sugerido
  ){

    var projetoPessoalExistente =
      dados.projetos.find(
        function(p){

          return p.nome
            .toLowerCase()
            .trim() ===
            analise.projeto_sugerido
            .toLowerCase()
            .trim();

        }
      );


    if(projetoPessoalExistente){

      projetoId =
        projetoPessoalExistente.id;

    } else {

      projetoId =
        'p' + Date.now();


      dados.projetos.unshift({

        id:
          projetoId,

        nome:
          analise.projeto_sugerido,

        tipo:
          'pessoal',

        objetivo:
          analise.objetivo ||
          '',

        criadoPorIA:
          true,

        criadoEm:
          agora()

      });

    }

  }


  /* =========================
     CRIA AS AÇÕES SEPARADAS
     ========================= */

  var tarefas =
    Array.isArray(
      analise.tarefas
    )
      ? analise.tarefas
      : [];


  tarefas.forEach(
    function(tarefa, indice){

      if(
        !tarefa ||
        !tarefa.titulo
      ){
        return;
      }


      dados.itens.push({

        id:
          String(
            Date.now() +
            indice +
            1
          ),

        texto:
          tarefa.titulo,

        tipo:
          tipo,

        projetoId:
          projetoId,

        origem:
          'ia',

        status:
          'afazer',

        prazo:
          tarefa.prazo ||
          null,

        urgente:
          tarefa.urgente ===
          true,

        importante:
          tarefa.importante ===
          true,

        dependeDe:
          tarefa.depende_de ||
          null,

        criadoPorIA:
          true,

        criadoEm:
          agora()

      });

    }
  );


  /* =========================
     SE A IA NÃO IDENTIFICOU
     TAREFAS, USA PRÓXIMA AÇÃO
     ========================= */

  if(
    tarefas.length === 0 &&
    analise.proxima_acao
  ){

    dados.itens.push({

      id:
        String(
          Date.now()
        ),

      texto:
        analise.proxima_acao,

      tipo:
        tipo,

      projetoId:
        projetoId,

      origem:
        'ia',

      status:
        'afazer',

      prazo:
        analise.prazo ||
        null,

      urgente:
        false,

      importante:
        false,

      criadoPorIA:
        true,

      criadoEm:
        agora()

    });

  }


  /* =========================
     GUARDA CONHECIMENTOS
     ========================= */

  if(
    Array.isArray(
      analise.conhecimento
    )
  ){

    analise.conhecimento.forEach(
      function(conhecimento, indice){

        if(!conhecimento){
          return;
        }


        dados.itens.push({

          id:
            'k' +
            Date.now() +
            indice,

          texto:
            conhecimento,

          tipo:
            tipo,

          projetoId:
            projetoId,

          origem:
            'ia',

          status:
            'conhecimento',

          urgente:
            false,

          importante:
            false,

          criadoPorIA:
            true,

          criadoEm:
            agora()

        });

      }
    );

  }


  /* =========================
     SALVA TUDO
     ========================= */

  salvarDados();


  $('txtCaptura').value =
    '';


  $('resultadoIA')
    .classList
    .add('oculto');


  esconder(
    'modalCaptura'
  );


  renderizar();


  /* =========================
     LEVA PARA O RESULTADO
     ========================= */

  if(projetoId){

    trocarTela(
      'projetos'
    );


    setTimeout(
      function(){

        abrirDetalhe(
          projetoId
        );

      },
      150
    );

  } else {

    trocarTela(
      'projetos'
    );

  }


  alert(
    tarefas.length +
    ' ação(ões) criada(s) pela organização aprovada.'
  );

}

async function organizarArquivoComIA(arquivo){

  if(!arquivo){
    return;
  }

  if(arquivo.size > 10 * 1024 * 1024){
    alert('Este arquivo tem mais de 10 MB. Para a IA ler, use um arquivo menor.');
    return;
  }

  var botaoArq = $('capArquivo');
  var rotulo = botaoArq.querySelector('span');

  botaoArq.disabled = true;
  rotulo.textContent = 'Lendo...';

  try {

    var resposta =
      await fetch(
        NOWFIND_IA_URL + '/api/arquivo',
        {
          method: 'POST',
          headers: {
            'Content-Type':
              arquivo.type || 'application/octet-stream',
            'X-NowFind-Nome':
              encodeURIComponent(arquivo.name)
          },
          body: arquivo
        }
      );

    var retorno = await resposta.json();

    if(!resposta.ok || !retorno.ok){
      throw new Error(
        retorno.erro || 'Não foi possível ler o arquivo.'
      );
    }

    abrirCaptura();

    $('txtCaptura').value = retorno.texto;

    var area = $('resultadoIA');

    area.classList.remove('oculto');
    area.innerHTML = '';

    area.appendChild(
      el('b', null, '📎 ' + arquivo.name + ' lido pela IA')
    );

    var aviso =
      el(
        'p',
        null,
       'Escolha Pessoal ou Profissional e toque em Organizar com IA.'
      );

    aviso.style.marginTop = '8px';
    aviso.style.color = '#737789';
    aviso.style.fontSize = '12px';

    area.appendChild(aviso);

  } catch(erro){

    alert('Não consegui ler este arquivo: ' + erro.message);

  } finally {

    botaoArq.disabled = false;
    rotulo.textContent = 'Arquivo';

  }

}

/* CONFIGURAÇÕES VISUAIS */

/* uma paleta só: as mesmas cores servem para "Cor principal" e para "Fundo" */
var PALETA = {
  nowfind: { n:"Claro", a:"#153A4C", b:"#00638E", bg:"#EFEFEF", col:"#F6F7F8", card:"#FFFFFF", borda:"#D3D9DE", esc:0, texto:"#494949" },
  noite: { n:"Noite", a:"#4F5FFF", b:"#3340D8", bg:"#0A1020", col:"#0F1730", card:"#131D3A", borda:"#222F55", esc:1, texto:"#9AA8CC" },
  branco: { n:"Branco", a:null, b:null, bg:"#FFFFFF", col:"#F4F6FB", card:"#FFFFFF", borda:"#E6E9F2", esc:0, texto:"#696B77" },
  fosco: { n:"Preto fosco", a:"#2B2B2B", b:"#151515", bg:"#121212", col:"#1B1B1B", card:"#262626", borda:"#3C3C3C", esc:1, texto:"#8E8F93" },
  preto: { n:"Preto fechado", a:"#111114", b:"#000000", bg:"#000000", col:"#0A0A0A", card:"#141414", borda:"#2B2B2B", esc:1, texto:"#7D7E81" },
  grafite: { n:"Grafite", a:"#37474F", b:"#263238", bg:"#151A1D", col:"#1E262B", card:"#28333A", borda:"#415560", esc:1, texto:"#979DA4" },
  celeste: { n:"Celeste pastel", a:"#9AD1F5", b:"#5FA8DC", bg:"#E8F4FD", col:"#CDE8FA", card:"#F5FAFE", borda:"#9FCFEF", esc:0, texto:"#5C606F" },
  azul: { n:"Azul", a:"#0000FF", b:"#333399", bg:"#1C1C82", col:"#26269A", card:"#333399", borda:"#5A5AC8", esc:1, texto:"#ABACD6" },
  indigo: { n:"Índigo", a:"#4F46E5", b:"#312E81", bg:"#14104A", col:"#1D1766", card:"#2A2285", borda:"#4B42C4", esc:1, texto:"#A09ECA" },
  marinho: { n:"Azul marinho", a:"#1F4E8C", b:"#0A1B38", bg:"#0A1B38", col:"#11294D", card:"#1A3A66", borda:"#2C4F82", esc:1, texto:"#99A7BE" },
  petroleo: { n:"Azul petróleo", a:"#0F6B7A", b:"#062C33", bg:"#062C33", col:"#0A3E48", card:"#0F5562", borda:"#1D7686", esc:1, texto:"#B0C5CE" },
  verdefluor: { n:"Verde fluorescente", a:"#39FF14", b:"#12B800", bg:"#E9FFD9", col:"#C6FF9E", card:"#F6FFEE", borda:"#7EE04B", esc:0, texto:"#656B71" },
  verdevivo: { n:"Verde vivo", a:"#3DDC84", b:"#12A150", bg:"#C9F3D3", col:"#9BE5B0", card:"#EAFBEF", borda:"#63CC83", esc:0, texto:"#505762" },
  verde: { n:"Verde", a:"#00B86B", b:"#007A48", bg:"#06281A", col:"#0B3A26", card:"#115236", borda:"#1F7A52", esc:1, texto:"#A7BDBA" },
  militar: { n:"Verde militar", a:"#556B2F", b:"#2F3D18", bg:"#1E2713", col:"#2B371B", card:"#3A4A25", borda:"#566C3B", esc:1, texto:"#ADB4AC" },
  amarelo: { n:"Amarelo", a:"#FFD600", b:"#C99700", bg:"#FFF8CC", col:"#FFEC85", card:"#FFFCE6", borda:"#E6C619", esc:0, texto:"#69696E" },
  laranja: { n:"Laranja", a:"#F97316", b:"#C2410C", bg:"#FFEFD9", col:"#FFD3A3", card:"#FFF8EE", borda:"#F2A04A", esc:0, texto:"#5F5F69" },
  vermelhoclaro: { n:"Vermelho claro", a:"#F58A96", b:"#D9566A", bg:"#FDECEC", col:"#F8D2D6", card:"#FFF7F7", borda:"#EBB0B8", esc:0, texto:"#5F5F6C" },
  vermelho: { n:"Vermelho", a:"#FF0A2B", b:"#B8001A", bg:"#5C0A14", col:"#800F1E", card:"#A8162B", borda:"#E04058", esc:1, texto:"#E0C4CF" },
  grena: { n:"Grená", a:"#9B1B30", b:"#5C0D1B", bg:"#7A1B2D", col:"#92293D", card:"#AD3E52", borda:"#C9667A", esc:1, texto:"#EEF0F8" },
  vinho: { n:"Vinho", a:"#722F37", b:"#3D1118", bg:"#6B2D44", col:"#84405A", card:"#9D5571", borda:"#BB7893", esc:1, texto:"#EEF0F8" },
  pink: { n:"Pink", a:"#FF8FC7", b:"#E0559D", bg:"#FFE8F3", col:"#FFC9E3", card:"#FFF5FA", borda:"#F29BC7", esc:0, texto:"#565565" },
  rosa: { n:"Rosa", a:"#FF2E93", b:"#C2006B", bg:"#FFD9E8", col:"#FFB3D1", card:"#FFEEF5", borda:"#F06AA6", esc:0, texto:"#4C4B5B" },
  rosachoque: { n:"Rosa choque", a:"#FF00A8", b:"#9C0073", bg:"#4D0A33", col:"#6E0F49", card:"#8F1760", borda:"#C23A8D", esc:1, texto:"#D3B3CD" },
  uva: { n:"Uva", a:"#6F2DA8", b:"#3F1366", bg:"#280E42", col:"#381660", card:"#4A2080", borda:"#7040A8", esc:1, texto:"#AC9DC8" },
  roxo: { n:"Roxo", a:"#8B3DFF", b:"#5B1FC9", bg:"#2A1160", col:"#3B1A85", card:"#4D24A8", borda:"#7A4FD6", esc:1, texto:"#BAAFDE" },
  roxoescuro: { n:"Roxo escuro", a:"#4A1D96", b:"#2A0F5C", bg:"#1E0B33", col:"#2B1049", card:"#3C1A66", borda:"#5C2F96", esc:1, texto:"#A092B8" }
};

/* cores extras: cada uma serve para fundo e para destaque */
var CORES_EXTRAS = [
  ['#0B0F0D','Preto esverdeado','Tons escuros e neutros'],
  ['#00010D','Preto azulado','Tons escuros e neutros'],
  ['#291C0E','Marrom muito escuro','Tons escuros e neutros'],
  ['#6E473B','Marrom médio','Tons escuros e neutros'],
  ['#A78D78','Marrom claro / Nude','Tons escuros e neutros'],
  ['#BEB5A9','Cinza bege','Tons escuros e neutros'],
  ['#E1D4C2','Bege claro','Tons escuros e neutros'],
  ['#D4C4A8','Bege areia','Tons escuros e neutros'],
  ['#F4F1DE','Off-white / Creme','Tons escuros e neutros'],
  ['#E7DBEF','Cinza lilás claro','Tons escuros e neutros'],
  ['#F5EBFA','Branco lilás','Tons escuros e neutros'],
  ['#F1F7F7','Branco gelo','Tons escuros e neutros'],
  ['#D5E5E5','Cinza azulado claro','Tons escuros e neutros'],
  ['#DDD3D3','Cinza rosado','Tons escuros e neutros'],
  ['#F7CBCA','Rosa pálido / Nude','Tons escuros e neutros'],
  ['#5D6B6B','Cinza esverdeado escuro','Tons escuros e neutros'],
  ['#FFD400','Amarelo ouro','Tons escuros e neutros'],
  ['#0D1B2A','Azul marinho muito escuro','Tons de azul'],
  ['#1B263B','Azul marinho escuro','Tons de azul'],
  ['#415A77','Azul acinzentado','Tons de azul'],
  ['#0B132B','Azul noite','Tons de azul'],
  ['#1C2541','Azul escuro','Tons de azul'],
  ['#3A506B','Azul petróleo','Tons de azul'],
  ['#5BC0DE','Azul claro','Tons de azul'],
  ['#16002B','Azul marinho profundo','Tons de azul'],
  ['#3E2853','Azul arroxeado escuro','Tons de azul'],
  ['#B14EFF','Azul royal','Tons de azul'],
  ['#D976FF','Azul celeste','Tons de azul'],
  ['#FF9CEB','Azul muito claro','Tons de azul'],
  ['#FFC4FF','Azul quase branco','Tons de azul'],
  ['#EAFFFF','Branco azulado','Tons de azul'],
  ['#C2E8FF','Azul bebê','Tons de azul'],
  ['#7298AF','Azul acinzentado médio','Tons de azul'],
  ['#365C73','Azul petróleo 2','Tons de azul'],
  ['#042A41','Azul escuro 2','Tons de azul'],
  ['#004671','Azul oceano','Tons de azul'],
  ['#2078CF','Azul vibrante','Tons de azul'],
  ['#0E4EB2','Azul cobalto','Tons de azul'],
  ['#011F65','Azul marinho 2','Tons de azul'],
  ['#020C47','Azul meia-noite','Tons de azul'],
  ['#000521','Azul quase preto','Tons de azul'],
  ['#010326','Azul marinho quase preto','Tons de azul'],
  ['#BDD7D8','Azul pastel','Tons de azul'],
  ['#1F2A1F','Verde floresta escuro','Tons de verde'],
  ['#3E5A3F','Verde musgo','Tons de verde'],
  ['#8CA98C','Verde sálvia','Tons de verde'],
  ['#D9C7A3','Verde areia','Tons de verde'],
  ['#647C68','Verde sálvia escuro','Tons de verde'],
  ['#8FA995','Verde sálvia médio','Tons de verde'],
  ['#B8CDBB','Verde sálvia claro','Tons de verde'],
  ['#E1EBDD','Verde menta muito claro','Tons de verde'],
  ['#1A0A2F','Roxo muito escuro','Tons de roxo e magenta'],
  ['#3B1F44','Roxo escuro 2','Tons de roxo e magenta'],
  ['#603A4B','Ameixa','Tons de roxo e magenta'],
  ['#9E807E','Malva','Tons de roxo e magenta'],
  ['#D2C4BE','Rosa queimado / Nude','Tons de roxo e magenta'],
  ['#49225B','Roxo profundo','Tons de roxo e magenta'],
  ['#6E3482','Roxo médio','Tons de roxo e magenta'],
  ['#A56ABD','Roxo claro','Tons de roxo e magenta'],
  ['#34117E','Roxo índigo','Tons de roxo e magenta'],
  ['#491AB1','Roxo vibrante','Tons de roxo e magenta'],
  ['#6631DB','Roxo elétrico','Tons de roxo e magenta'],
  ['#7B45F0','Violeta','Tons de roxo e magenta'],
  ['#A981FF','Lilás','Tons de roxo e magenta'],
  ['#B796FE','Lilás claro','Tons de roxo e magenta'],
  ['#D0BCFC','Lilás pastel','Tons de roxo e magenta'],
  ['#7B027A','Roxo magenta escuro','Tons de roxo e magenta'],
  ['#C41A8A','Magenta','Tons de roxo e magenta'],
  ['#F767A0','Rosa pink','Tons de roxo e magenta'],
  ['#FA9FB5','Rosa claro','Tons de roxo e magenta'],
  ['#FDC5C0','Rosa pêssego','Tons de roxo e magenta'],
  ['#FFECE4','Rosa quase branco','Tons de roxo e magenta'],
  ['#2D0140','Roxo muito escuro 2','Tons de roxo e magenta'],
  ['#660273','Roxo escuro 3','Tons de roxo e magenta'],
  ['#A305A6','Magenta vibrante','Tons de roxo e magenta'],
  ['#AD2831','Vermelho escuro','Tons de vermelho e laranja'],
  ['#800E13','Vermelho vinho','Tons de vermelho e laranja'],
  ['#620000','Vermelho sangue','Tons de vermelho e laranja'],
  ['#38040E','Vermelho quase preto','Tons de vermelho e laranja'],
  ['#2E0004','Vermelho muito escuro','Tons de vermelho e laranja'],
  ['#240000','Vermelho enegrecido','Tons de vermelho e laranja'],
  ['#B08D57','Dourado / Mostarda','Tons de vermelho e laranja'],
  ['#F4D6B0','Pêssego claro / Areia','Tons de vermelho e laranja'],
  ['#D97706','Laranja queimado','Tons de vermelho e laranja']
];
function misturar(h, alvo, t){
  var a = parseInt(h.slice(1), 16), b = parseInt(alvo.slice(1), 16), o = '#';
  [16, 8, 0].forEach(function(s){
    var x = Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
    o += (x < 16 ? '0' : '') + x.toString(16);
  });
  return o.toUpperCase();
}
function luminancia(h){
  var v = [16, 8, 0].map(function(s){
    var c = ((parseInt(h.slice(1), 16) >> s) & 255) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
}
var GRUPOS_PALETA = {};
CORES_EXTRAS.forEach(function(c){
  var h = c[0], id = 'c' + h.slice(1).toLowerCase();
  var esc = (1.05 / (luminancia(h) + 0.05)) >= 4 ? 1 : 0;
  PALETA[id] = esc
    ? { n:c[1], a:h, b:misturar(h, '#000000', 0.25), bg:h, col:misturar(h, '#FFFFFF', 0.06), card:misturar(h, '#FFFFFF', 0.12), borda:misturar(h, '#FFFFFF', 0.24), esc:1, texto:misturar(h, '#FFFFFF', 0.68), g:c[2] }
    : { n:c[1], a:h, b:misturar(h, '#000000', 0.22), bg:h, col:misturar(h, '#000000', 0.05), card:misturar(h, '#FFFFFF', 0.55), borda:misturar(h, '#000000', 0.14), esc:0, texto:'#4E5262', g:c[2] };
  GRUPOS_PALETA[id] = c[2];
});

var ORDEM_PALETA = ['nowfind','noite','branco','fosco','preto','grafite','celeste','azul','indigo','marinho','petroleo','verdefluor','verdevivo','verde','militar','amarelo','laranja','vermelhoclaro','vermelho','grena','vinho','pink','rosa','rosachoque','uva','roxo','roxoescuro'];
CORES_EXTRAS.forEach(function(c){ ORDEM_PALETA.push('c' + c[0].slice(1).toLowerCase()); });

/* lista curada: poucas opções, bem diferentes entre si */
var LISTA_FUNDOS = ['nowfind','noite'];
var LISTA_CORES = [
  ['noite','Azul','#4F5FFF','#3340D8'],
  ['ac_violeta','Violeta','#7C3AED','#5B21B6'],
  ['ac_rosa','Rosa','#DB2777','#9D174D'],
  ['ac_vermelho','Vermelho','#DC2626','#991B1B'],
  ['ac_laranja','Laranja','#EA580C','#9A3412'],
  ['ac_verde','Verde','#16A34A','#166534'],
  ['ac_turquesa','Turquesa','#0891B2','#155E75']
];
LISTA_CORES.forEach(function(c){
  if(c[0] === 'noite') return;
  PALETA[c[0]] = Object.assign({}, PALETA.noite, { n:c[1], a:c[2], b:c[3] });
});
var LISTA_FONTES = ['padrao','arredondada','classica','tecnica','inter','poppins','outfit','dmsans','nunito','montserrat','lora','jetbrains'];

var ACENTOS = {};
LISTA_CORES.forEach(function(c){ ACENTOS[c[0]] = { a:c[2], b:c[3] }; });
var CLAROS = [];
var ESCUROS = [];
ORDEM_PALETA.forEach(function(k){
  var p = PALETA[k];
  if (p.a) ACENTOS[k] = { a: p.a, b: p.b };
  (p.esc ? ESCUROS : CLAROS).push(k);
});

/* fontes: as de sistema aparecem direto; as do Google carregam sob demanda */
var FONTES = [
  ['padrao','Padrão',null,null],
  ['arredondada','Arredondada','ui-rounded,"SF Pro Rounded","Trebuchet MS",sans-serif',null],
  ['classica','Clássica','Georgia,"Times New Roman",serif',null],
  ['tecnica','Técnica','"SF Mono","Cascadia Code",Consolas,monospace',null],
  ['limpa','Limpa','"Helvetica Neue",Helvetica,Arial,sans-serif',null],
  ['comic','Comic Sans','"Comic Sans MS","Comic Sans","Comic Neue","Chalkboard SE",cursive','Comic Neue:wght@400;700'],
  ['palatino','Palatino','"Palatino Linotype",Palatino,"Book Antiqua","URW Palladio L",serif',null],
  ['inter','Inter','"Inter",ui-sans-serif,system-ui,sans-serif','Inter:wght@400;500;600;700'],
  ['manrope','Manrope','"Manrope",ui-sans-serif,sans-serif','Manrope:wght@400;500;600;700'],
  ['lexend','Lexend','"Lexend",ui-sans-serif,sans-serif','Lexend:wght@400;500;600;700'],
  ['urbanist','Urbanist','"Urbanist",ui-sans-serif,sans-serif','Urbanist:wght@400;500;600;700'],
  ['figtree','Figtree','"Figtree",ui-sans-serif,sans-serif','Figtree:wght@400;500;600;700'],
  ['rubik','Rubik','"Rubik",ui-sans-serif,sans-serif','Rubik:wght@400;500;600;700'],
  ['worksans','Work Sans','"Work Sans",ui-sans-serif,sans-serif','Work Sans:wght@400;500;600;700'],
  ['raleway','Raleway','"Raleway",ui-sans-serif,sans-serif','Raleway:wght@400;500;600;700'],
  ['jakarta','Jakarta','"Plus Jakarta Sans",ui-sans-serif,sans-serif','Plus Jakarta Sans:wght@400;500;600;700'],
  ['poppins','Poppins','"Poppins",ui-sans-serif,sans-serif','Poppins:wght@400;500;600;700'],
  ['outfit','Outfit','"Outfit",ui-sans-serif,sans-serif','Outfit:wght@400;500;600;700'],
  ['sora','Sora','"Sora",ui-sans-serif,sans-serif','Sora:wght@400;500;600;700'],
  ['grotesk','Space Grotesk','"Space Grotesk",ui-sans-serif,sans-serif','Space Grotesk:wght@400;500;600;700'],
  ['dmsans','DM Sans','"DM Sans",ui-sans-serif,sans-serif','DM Sans:wght@400;500;600;700'],
  ['nunito','Nunito','"Nunito",ui-sans-serif,sans-serif','Nunito:wght@400;500;600;700'],
  ['montserrat','Montserrat','"Montserrat",ui-sans-serif,sans-serif','Montserrat:wght@400;500;600;700'],
  ['quicksand','Quicksand','"Quicksand",ui-sans-serif,sans-serif','Quicksand:wght@400;500;600;700'],
  ['comfortaa','Comfortaa','"Comfortaa",ui-sans-serif,sans-serif','Comfortaa:wght@400;500;600;700'],
  ['playfair','Playfair Display','"Playfair Display",Georgia,serif','Playfair Display:wght@400;500;600;700'],
  ['lora','Lora','"Lora",Georgia,serif','Lora:wght@400;500;600;700'],
  ['merriweather','Merriweather','"Merriweather",Georgia,serif','Merriweather:wght@400;700'],
  ['jetbrains','JetBrains Mono','"JetBrains Mono",Consolas,monospace','JetBrains Mono:wght@400;500;600;700'],
  ['lato','Lato','"Lato",ui-sans-serif,sans-serif','Lato:wght@400;700'],
  ['opensans','Open Sans','"Open Sans",ui-sans-serif,sans-serif','Open Sans:wght@400;600;700'],
  ['roboto','Roboto','"Roboto",ui-sans-serif,sans-serif','Roboto:wght@400;500;700'],
  ['robotocond','Roboto Condensed','"Roboto Condensed",ui-sans-serif,sans-serif','Roboto Condensed:wght@400;700'],
  ['josefin','Josefin Sans','"Josefin Sans",ui-sans-serif,sans-serif','Josefin Sans:wght@400;600;700'],
  ['jost','Jost','"Jost",ui-sans-serif,sans-serif','Jost:wght@400;500;600;700'],
  ['nunitosans','Nunito Sans','"Nunito Sans",ui-sans-serif,sans-serif','Nunito Sans:wght@400;600;700'],
  ['mulish','Mulish','"Mulish",ui-sans-serif,sans-serif','Mulish:wght@400;600;700'],
  ['exo2','Exo 2','"Exo 2",ui-sans-serif,sans-serif','Exo 2:wght@400;600;700'],
  ['dosis','Dosis','"Dosis",ui-sans-serif,sans-serif','Dosis:wght@400;600;700'],
  ['sourcesans','Source Sans 3','"Source Sans 3",ui-sans-serif,sans-serif','Source Sans 3:wght@400;600;700'],
  ['librebask','Libre Baskerville','"Libre Baskerville",ui-serif,serif','Libre Baskerville:wght@400;700'],
  ['ebgaramond','EB Garamond','"EB Garamond",ui-serif,serif','EB Garamond:wght@400;600;700'],
  ['cormorant','Cormorant Garamond','"Cormorant Garamond",ui-serif,serif','Cormorant Garamond:wght@400;600;700'],
  ['bodoni','Bodoni Moda','"Bodoni Moda",ui-serif,serif','Bodoni Moda:wght@400;600;700'],
  ['crimson','Crimson Pro','"Crimson Pro",ui-serif,serif','Crimson Pro:wght@400;600;700'],
  ['oswald','Oswald','"Oswald",ui-sans-serif,sans-serif','Oswald:wght@400;500;700'],
  ['bebas','Bebas Neue','"Bebas Neue",ui-sans-serif,sans-serif','Bebas Neue'],
  ['cinzel','Cinzel','"Cinzel",ui-serif,serif','Cinzel:wght@400;600;700'],
  ['fraunces','Fraunces','"Fraunces",ui-serif,serif','Fraunces:wght@400;600;700'],
  ['leaguespartan','League Spartan','"League Spartan",ui-sans-serif,sans-serif','League Spartan:wght@400;600;700'],
  ['caveat','Caveat (manuscrita)','"Caveat","Segoe Print",cursive','Caveat:wght@400;700']
];
var FONTES_MAP = {};
FONTES.forEach(function(f){ FONTES_MAP[f[0]] = { id: f[0], nome: f[1], stack: f[2], g: f[3] }; });

var fontesCarregadas = {};
function carregarFonte(f){
  if (!f || !f.g || fontesCarregadas[f.g]) return;
  fontesCarregadas[f.g] = true;
  var l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?family=' + f.g.replace(/ /g, '+') + '&display=swap';
  document.head.appendChild(l);
}

function carregarTodasFontes(){
  LISTA_FONTES.forEach(function(id){ carregarFonte(FONTES_MAP[id]); });
}

var GRUPOS_CFG = [
  ['cfgAcento','acento'],
  ['cfgTema','tema'],
  ['cfgEstilo','estilo'],
  ['cfgAcab','acabamento'],
  ['cfgFonte','fonte']
];

function configPadrao(){
  return { acento:'noite', tema:'noite', estilo:'cartao', acabamento:'liso', fonte:'padrao' };
}

function ambienteAtual(){
  return (typeof ambiente === 'undefined') ? 'pessoal' : ambiente;
}

function lerConfig(){
  var padrao = configPadrao();
  /* uma configuração visual só, igual em todos os ambientes (Início, Pessoal, Profissional e Espaços) */
  var amb = 'home';
  dados.configs = dados.configs || {};
  /* uma única vez: troca as cores antigas salvas pelo visual NowFind (a fonte escolhida é mantida) */
  if(dados.visualVersao !== 4){
    var fonteGlobal = 'padrao';
    Object.keys(dados.configs).forEach(function(k){
      if(k === 'home' && dados.configs[k] && dados.configs[k].fonte) fonteGlobal = dados.configs[k].fonte;
    });
    dados.configs = { home: Object.assign(configPadrao(), { fonte: fonteGlobal }) };
    dados.config = null;
    dados.visualVersao = 4;
    try { salvarDados(); } catch(e){}
  }
  if(!dados.configs[amb]){
    var base = Object.assign({}, padrao, dados.config || {});
    base.tema = 'noite'; base.acento = 'noite';
    dados.configs[amb] = base;
  }
  var c = dados.configs[amb];
  Object.keys(padrao).forEach(function(k){
    if(!c[k]) c[k] = padrao[k];
  });
  if(c.tema === 'escuro') c.tema = 'fosco';
  if(c.tema === 'royal') c.tema = 'azul';
  if(!PALETA[c.tema]) c.tema = 'branco';
  if(!ACENTOS[c.acento]) c.acento = 'azul';
  if(LISTA_FUNDOS.indexOf(c.tema) < 0) c.tema = 'noite';
  if(!LISTA_CORES.some(function(x){ return x[0] === c.acento; })) c.acento = 'noite';
  if(!FONTES_MAP[c.fonte]) c.fonte = 'padrao';
  return c;
}

function luz(hex){
  var h = hex.replace('#','');
  var v = [0,2,4].map(function(i){
    var c = parseInt(h.substr(i,2),16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
}

function contraste(l1, l2){
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function textoSobre(c1, c2){
  var l1 = luz(c1), l2 = luz(c2), ld = luz('#14110A');
  var branco = Math.min(contraste(1, l1), contraste(1, l2));
  var escuro = Math.min(contraste(ld, l1), contraste(ld, l2));
  return branco >= escuro ? '#ffffff' : '#14110A';
}

function aplicarFonte(id){
  var f = FONTES_MAP[id];
  if(!f || !f.stack){ document.body.style.removeProperty('font-family'); return; }
  carregarFonte(f);
  document.body.style.fontFamily = f.stack;
}

/* tela de escolha: quadradinhos coloridos, em vez de lista com bolinhas */
function montarPaletas(){
  var cor = $('cfgAcento');
  if(cor){
    cor.className = 'cfg-cores';
    cor.innerHTML = '';
    LISTA_CORES.forEach(function(c){
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'cfg-cor';
      b.setAttribute('data-v', c[0]);
      b.title = c[1];
      var bola = document.createElement('span');
      bola.className = 'cfg-bola';
      bola.style.background = 'linear-gradient(135deg,' + c[2] + ',' + c[3] + ')';
      bola.innerHTML = '<b>✓</b>';
      var nome = document.createElement('span');
      nome.textContent = c[1];
      b.appendChild(bola); b.appendChild(nome);
      cor.appendChild(b);
    });
  }
  var fu = $('cfgTema');
  if(fu){
    fu.className = 'cfg-fundos';
    fu.innerHTML = '';
    LISTA_FUNDOS.forEach(function(k){
      var p = PALETA[k];
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'cfg-fundo';
      b.setAttribute('data-v', k);
      var pre = document.createElement('span');
      pre.className = 'cfg-prev';
      pre.style.background = p.bg;
      pre.innerHTML = '<i style="background:' + p.card + ';border-color:' + p.borda + '"></i><i style="background:' + p.card + ';border-color:' + p.borda + '"></i>';
      var nome = document.createElement('span');
      nome.className = 'cfg-nome';
      nome.textContent = p.n;
      b.appendChild(pre); b.appendChild(nome);
      fu.appendChild(b);
    });
  }
  var cf = $('cfgFonte');
  if(cf){
    cf.className = 'cfg-fontes';
    cf.innerHTML = '';
    LISTA_FONTES.forEach(function(id){
      var f = FONTES_MAP[id];
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('data-v', id);
      var aa = document.createElement('b');
      aa.textContent = 'Aa';
      var nm = document.createElement('span');
      nm.textContent = f.nome;
      if(f.stack){ aa.style.fontFamily = f.stack; nm.style.fontFamily = f.stack; }
      b.appendChild(aa); b.appendChild(nm);
      cf.appendChild(b);
    });
  }
}

function aplicarConfig(){

  var c = lerConfig();
  var cor = PALETA[c.acento];
  var fundo = PALETA[c.tema];
  var raiz = document.documentElement.style;

  raiz.setProperty('--azul', cor.a);
  raiz.setProperty('--azul2', cor.b);

  var txNav = textoSobre(cor.a, cor.b);
  raiz.setProperty('--on-acento', txNav);
  raiz.setProperty('--nav-tx', txNav);
  raiz.setProperty('--nav-pill', txNav);
  raiz.setProperty('--nav-pill-tx', txNav === '#ffffff' ? cor.b : '#ffffff');

  /* troca só as classes de aparência; as outras (home-aberta, na-home...) ficam, sem piscar */
  var novas = ['tema-' + (c.tema === 'azul' ? 'royal' : c.tema)];
  if (fundo.esc) novas.push('tema-escuro');
  novas.push('acab-' + c.acabamento, 'fonte-' + c.fonte, 'estilo-' + c.estilo);
  var manter = document.body.className.split(/\s+/).filter(function(x){ return x && !/^(tema-|acab-|fonte-|estilo-)/.test(x); });
  var final = novas.concat(manter).join(' ');
  if (document.body.className !== final) document.body.className = final;

  var st = document.body.style;
  st.setProperty('--bg', fundo.bg);
  st.setProperty('--coluna', fundo.col);
  st.setProperty('--card', fundo.card);
  st.setProperty('--borda', fundo.borda);
  st.setProperty('--tx', fundo.esc ? '#EEF0F8' : '#14172B');
  st.setProperty('--texto', fundo.texto);

  aplicarFonte(c.fonte);

  var meta = document.querySelector('meta[name="theme-color"]');
  if(meta) meta.setAttribute('content', cor.a);

  GRUPOS_CFG.forEach(function(par){
    var caixa = $(par[0]);
    if(!caixa) return;
    caixa.querySelectorAll('button').forEach(function(b){
      b.classList.toggle('sel', b.getAttribute('data-v') === c[par[1]]);
    });
  });

}

montarPaletas();

GRUPOS_CFG.forEach(function(par){
  var caixa = $(par[0]);
  if(!caixa) return;
  caixa.querySelectorAll('button').forEach(function(b){
    b.addEventListener('click', function(){
      lerConfig()[par[1]] = b.getAttribute('data-v');
      salvarDados();
      aplicarConfig();
    });
  });
});

$('btnConfig').addEventListener('click', function(){
  carregarTodasFontes();
  aplicarConfig();
  mostrar('modalConfig');
});

$('btnFecharConfig').addEventListener('click', function(){
  esconder('modalConfig');
});

$('btnRestaurarConfig').addEventListener('click', function(){
  lerConfig();
  dados.configs['home'] = configPadrao();
  salvarDados();
  aplicarConfig();
});
function irParaColuna(status){

  trocarTela('projetos');

  setTimeout(function(){

    var area = document.querySelector('#kanban .cards[data-status="' + status + '"]');
    if (!area) return;

    var coluna = area.parentNode;
    coluna.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });

    coluna.classList.add('destaque');
    setTimeout(function(){ coluna.classList.remove('destaque'); }, 1800);

  }, 120);

}

document.querySelectorAll('#painelHoje .stats div[data-alvo]').forEach(function(c){
  c.addEventListener('click', function(){
    irParaColuna(c.getAttribute('data-alvo'));
  });
});  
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
var filaGravacao = {};
var gravacoesPendentes = 0;
var cbNome = null;
var edDesc = null;
var edObj = null;
var compAberto = null;
var rascunhoAdd = { pid: null, valor: '' };
var menuAberto = null;

var STATUS_ESP = [
  ['afazer', 'A fazer', '#8A96A3'],
  ['andamento', 'Em andamento', '#00638E'],
  ['aguardando', 'Aguardando', '#8B5CF6'],
  ['realizado', 'Realizado', '#153A4C'],
  ['validado', 'Validado', '#00065F']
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
  if (!prazoValido(t.prazo) || t.status === 'validado') return false;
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

function pilhaAvatares(ids, max){
  var p = el('span', 'pilha');
  if (!ids.length){
    var v = el('span', 'av sem', '+');
    v.title = 'Sem responsável';
    p.appendChild(v);
    return p;
  }
  ids.slice(0, max).forEach(function(id){ p.appendChild(avatar(id)); });
  if (ids.length > max){
    var mais = el('span', 'av mais', '+' + (ids.length - max));
    mais.title = ids.slice(max).map(nomeCurto).join(', ');
    p.appendChild(mais);
  }
  return p;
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
  m.style.top = (r.bottom + window.scrollY + 6) + 'px';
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

async function abrirEspaco(){
  var esp = espacoSelecionado();
  if (!esp) return;
  await carregarMembros();
  await carregarProjetosEsp(true);
}

function cardEspaco(e){
  var c = el('button', 'proj-card');
  c.type = 'button';
  var topo = el('div', 'pc-topo');
  var av = el('span', 'pc-av', inicial(e.nome));
  av.style.background = corDe(e.id);
  topo.appendChild(av);
  topo.appendChild(el('span', 'pc-nome', e.nome));
  topo.appendChild(el('span', 'pc-selo', e.papel === 'dono' ? 'DONO' : 'CONVIDADO'));
  c.appendChild(topo);
  c.appendChild(el('div', 'dica', e.tipo === 'projeto'
    ? 'Só os convidados para este projeto o veem'
    : 'Todos os convidados veem todos os projetos'));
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
        cor: corDe(e.id),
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
async function criarAvulso(nome){
  try {
    var r = await apiBruta('', 'POST', { nome: nome, tipo: 'projeto' });
    if (!r.j.ok) throw new Error(r.j.erro || 'Não foi possível criar o projeto.');
    var eid = r.j.espaco.id;
    var pid = novoId('pj');
    var d = { id: pid, nome: nome, objetivo: '', criadoPor: meuId(), atualizadoEm: agora(), tarefas: [], removidas: [] };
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
  if (!esp || gravacoesPendentes > 0) return;
  try {
    var r = await apiBruta('/projetos?id=' + encodeURIComponent(esp.id));
    if (!r.j.ok) throw new Error(r.j.erro || 'Não foi possível carregar os projetos.');
    var novo = {};
    (r.j.projetos || []).forEach(function(p){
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
    if (!silencioso) msgEspaco(e.message, true);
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
    nome: base.nome,
    objetivo: base.objetivo,
    criadoPor: a.criadoPor || b.criadoPor,
    atualizadoEm: base.atualizadoEm,
    removidas: Object.keys(rem),
    tarefas: Object.keys(mapa).map(function(k){ return mapa[k]; })
  };
}

async function salvarProjEsp(id, tentativa){
  var reg = projEsp[id];
  var esp = espacoSelecionado();
  if (!reg || !esp) return;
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
      delete projEsp[id];
      throw new Error('Este projeto foi excluído por outra pessoa.');
    }
    if ((tentativa || 0) >= 3) throw new Error('Muitas alterações ao mesmo tempo. Tente de novo.');
    reg.dados = mesclarProjEsp(reg.dados, normalizarProj(JSON.parse(r.j.conteudo)));
    reg.versao = r.j.versao;
    return salvarProjEsp(id, (tentativa || 0) + 1);
  }
  throw new Error(r.j.erro || 'Não foi possível salvar.');
}

function gravarProjEsp(id){
  gravacoesPendentes++;
  statusEsp('☁️ Salvando...');
  filaGravacao[id] = (filaGravacao[id] || Promise.resolve())
    .then(function(){ return salvarProjEsp(id, 0); })
    .then(
      function(){ statusEsp('☁️ Salvo'); },
      function(e){ msgEspaco(e.message, true); statusEsp('⚠️ Não salvo'); }
    )
    .then(function(){
      gravacoesPendentes--;
      if (projEspAberto && !projEsp[projEspAberto]) projEspAberto = null;
      renderEsp();
    });
}

/* ---------- tela: início, lista de projetos OU um projeto aberto ---------- */

function renderEsp(){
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

function renderHome(){
  var g = $('gradeProj');
  g.innerHTML = '';
  var mostrou = 0;

  idsOrdenados().forEach(function(id){
    var d = projEsp[id].dados;
    var t = d.tarefas;
    var minhas = t.filter(minha).length;
    if (soMinhas && !minhas) return;
    mostrou++;

    var validadas = t.filter(function(x){ return x.status === 'validado'; }).length;
    var pct = t.length ? Math.round(validadas / t.length * 100) : 0;

    var c = el('button', 'proj-card');
    c.type = 'button';
    var topo = el('div', 'pc-topo');
    topo.appendChild(el('i', 'col-pt'));
    topo.appendChild(el('span', 'pc-nome', nomeProj(id, d)));
    c.appendChild(topo);

    var barra = el('div', 'pc-barra');
    var prog = el('div');
    prog.style.width = pct + '%';
    barra.appendChild(prog);
    c.appendChild(barra);

    var leg = el('div', 'pc-leg');
    leg.appendChild(el('span', null, validadas + ' de ' + t.length + ' validadas'));
    leg.appendChild(el('span', null, pct + '%'));
    c.appendChild(leg);

    /* resumo por situação, com texto (a cor não é o único sinal) */
    var nAf = t.filter(function(x){ return x.status === 'afazer'; }).length;
    var nAnd = t.filter(function(x){ return x.status === 'andamento'; }).length;
    var nFeitas = t.filter(function(x){ return x.status === 'realizado' || x.status === 'validado'; }).length;
    var nAtr = t.filter(function(x){ return atrasadaEsp(x); }).length;
    var chips = el('div', 'pc-chips');
    chips.appendChild(el('span', 'pc-chip', nAf + ' a fazer'));
    chips.appendChild(el('span', 'pc-chip pc-chip-and', nAnd + ' em andamento'));
    chips.appendChild(el('span', 'pc-chip pc-chip-ok', nFeitas + ' feitas'));
    if (nAtr) chips.appendChild(el('span', 'pc-chip pc-chip-atr', nAtr + (nAtr === 1 ? ' atrasada' : ' atrasadas')));
    c.appendChild(chips);

    var resp = [];
    t.forEach(function(x){ x.responsaveis.forEach(function(r){ if (resp.indexOf(r) < 0) resp.push(r); }); });
    var rod = el('div', 'pc-pessoas');
    rod.appendChild(pilhaAvatares(resp, 4));
    rod.appendChild(el('span', 'dica', minhas ? '👤 ' + minhas + ' minha(s)' : ''));
    c.appendChild(rod);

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
  var reg = projEsp[id];
  if (!reg) return;
  var esp = espacoSelecionado();
  $('projEspaco').textContent = esp ? (ehAvulso() ? 'PROJETO AVULSO' : esp.nome.toUpperCase()) : 'ESPAÇO';
  $('projTitulo').textContent = nomeProj(id, reg.dados);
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
  var atras = atrasadaEsp(t);
  var si = infoStatus(t.status);
  var c = el('div', 'card-esp' + (atras ? ' atrasada' : ''));
  c.style.setProperty('--st', si[2]);
  c.setAttribute('data-id', t.id);

  var topo = el('div', 'ce-topo');
  var chip = el('span', 'chip-status');
  if (mostrarStatus){
    var ponto = el('i', 'pt');
    ponto.style.background = si[2];
    chip.appendChild(ponto);
    chip.appendChild(el('span', null, si[1]));
  }
  topo.appendChild(chip);
  if (t.prioridade === 'urgente'){
    var u = el('span', 'ce-prio', '🔴');
    u.title = 'Urgente';
    topo.appendChild(u);
  } else if (t.prioridade === 'importante'){
    var im = el('span', 'ce-prio', '⭐');
    im.title = 'Importante';
    topo.appendChild(im);
  }
  var prox = proximoStatus(t.status);
  if (prox){
    var av = el('button', 'ce-avancar', '▸');
    av.type = 'button';
    av.title = 'Mover para: ' + prox[1];
    av.addEventListener('click', function(e){ e.stopPropagation(); moverTarefa(t.id, prox[0]); });
    topo.appendChild(av);
  }
  c.appendChild(topo);

  c.appendChild(el('div', 'ce-titulo', t.texto));

  var rodape = el('div', 'ce-rodape');
  if (prazoEsp(t.prazo)){
    rodape.appendChild(el('span', 'chip-prazo' + (atras ? ' atraso' : ''), '📅 ' + prazoEsp(t.prazo)));
  }
  if (textoDoHtml(t.descricao)){
    var nota = el('span', 'chip-nota', '📝');
    nota.title = 'Tem descrição';
    rodape.appendChild(nota);
  }
  rodape.appendChild(pilhaAvatares(t.responsaveis, 3));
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
function renderKanban(){
  var box = $('aba-quadro');
  var pid = projEspAberto;
  var reg = projEsp[pid];
  if (!box || !reg) return;
  guardarRascunho();
  box.innerHTML = '';
  box.className = 'quadro-esp';

  STATUS_ESP.forEach(function(s){
    var tarefas = ordenarPorData(reg.dados.tarefas.filter(function(t){
      return t.status === s[0] && (!soMinhas || minha(t));
    }));
    var col = el('div', 'col-esp');
    var topo = el('div', 'col-topo');
    var ponto = el('i', 'col-pt st');
    ponto.style.background = s[2];
    topo.appendChild(ponto);
    topo.appendChild(el('span', 'col-nome', s[1]));
    topo.appendChild(el('span', 'col-n', String(tarefas.length)));
    col.appendChild(topo);

    var area = el('div', 'cards-esp');
    area.setAttribute('data-status', s[0]);
    tarefas.forEach(function(t){ area.appendChild(cardTarefa(pid, t, false)); });
    col.appendChild(area);

    if (s[0] === 'afazer') col.appendChild(compositor(pid));
    box.appendChild(col);
  });

  ativarArrastar();
  devolverFoco(box);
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

async function criarProjEsp(nome){
  var esp = espacoSelecionado();
  if (!esp) return;
  var id = novoId('pj');
  var d = { id: id, nome: nome, objetivo: '', criadoPor: meuId(), atualizadoEm: agora(), tarefas: [], removidas: [] };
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

function abrirTarefaEsp(tid, pid){
  var reg = projEsp[pid];
  if (!reg) return;
  tarefaProj = pid;
  var t = tid ? achaTarefa(pid, tid) : null;
  tarefaEspEditando = t ? t.id : null;

  $('teTitulo').textContent = t ? 'Editar tarefa' : 'Nova tarefa';
  $('teNome').value = t ? t.texto : '';
  edDesc.definir(t ? t.descricao : '');
  $('teStatus').value = t ? t.status : 'afazer';
  $('tePrio').value = t ? (t.prioridade || 'geral') : 'geral';
  $('tePrazo').value = (t && prazoValido(t.prazo)) ? t.prazo : '';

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
  if (!titulo){ alert('Escreva o título da tarefa.'); return; }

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

  if (existente && destinoId === tarefaProj){
    Object.keys(campos).forEach(function(k){ existente[k] = campos[k]; });
    gravarProjEsp(tarefaProj);
  } else if (existente){
    /* mudou de projeto: entra no novo e sai do antigo */
    var copia = Object.assign({}, existente, campos);
    copia.id = novoId('t');
    destino.dados.tarefas.push(copia);
    origem.dados.tarefas = origem.dados.tarefas.filter(function(x){ return x.id !== existente.id; });
    origem.dados.removidas.push(existente.id);
    gravarProjEsp(destinoId);
    gravarProjEsp(tarefaProj);
  } else {
    campos.id = novoId('t');
    campos.criadoPor = meuId();
    campos.criadoEm = agora();
    destino.dados.tarefas.push(campos);
    gravarProjEsp(destinoId);
  }

  esconder('modalTarefaEsp');
  renderEsp();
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

function pedirNome(rotulo, titulo, dica, botaoTxt, cb){
  $('nomeRotulo').textContent = rotulo;
  $('nomeTitulo').textContent = titulo;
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
  pedirNome('NOVO PROJETO AVULSO', 'Nome do projeto', 'Ex.: Parada de manutenção', 'Criar projeto', criarAvulso);
});
$('btnVoltarHub').addEventListener('click', irHub);

$('btnTrocaEspaco').addEventListener('click', function(e){
  e.stopPropagation();
  abrirMenu($('btnTrocaEspaco'), menuEspacos());
});

$('btnNovoProjEsp').addEventListener('click', function(){
  pedirNome('NOVO PROJETO', 'Nome do projeto', 'Ex.: Parada de manutenção', 'Criar projeto', criarProjEsp);
});

$('btnOkNome').addEventListener('click', function(){
  var v = $('inNomeEsp').value.trim();
  if (!v) return;
  esconder('modalNome');
  var f = cbNome;
  cbNome = null;
  if (f) f(v);
});
$('inNomeEsp').addEventListener('keydown', function(e){ if (e.key === 'Enter') $('btnOkNome').click(); });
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

/* o botão + do menu: dentro de um projeto cria tarefa; dentro de um espaço cria projeto */
var abrirCapturaEsp = abrirCaptura;
abrirCaptura = function(id, pid){
  if (ambiente === 'compartilhado' && !id){
    trocarTela('espaco');
    if (espNaHub || !espacoSelecionado() || !espCarregado){
      toast('Abra um espaço ou um projeto primeiro.', true);
    } else if (projEspAberto){
      abrirTarefaEsp(null, projEspAberto);
    } else if (!ehAvulso()){
      $('btnNovoProjEsp').click();
    }
    return;
  }
  abrirCapturaEsp(id, pid);
};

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
function atualizarEspacoAberto(){
  if (ambiente !== 'compartilhado' || document.visibilityState !== 'visible') return;
  var at = document.activeElement;
  if (at && at.classList && at.classList.contains('add-input') && at.value) return;
  if (espNaHub) carregarEspacos();
  else if (espacoSelecionado()) carregarProjetosEsp(true);
}
setInterval(atualizarEspacoAberto, 30000);
document.addEventListener('visibilitychange', atualizarEspacoAberto);
  
/* ===== PARTE 3: PROJETOS IGUAIS NOS 3 AMBIENTES, ARRASTE E MENU DO COMPARTILHADO ===== */

var modoAnterior = null;
var localAmb = null;

function modoLocal(){
  return ambiente !== 'compartilhado';
}

/* ---------- arraste: a biblioteca carrega sozinha ---------- */

var sortableCarregando = false;
var sortableFila = [];

function garantirSortable(cb){
  if (window.Sortable){ cb(); return; }
  sortableFila.push(cb);
  if (sortableCarregando) return;
  sortableCarregando = true;
  var s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/sortablejs@1.15.6/Sortable.min.js';
  s.onload = function(){
    var fila = sortableFila;
    sortableFila = [];
    fila.forEach(function(f){ f(); });
  };
  s.onerror = function(){
    sortableCarregando = false;
    sortableFila = [];
    toast('Não consegui carregar o arraste. Use o botão ▸ do cartão.', true);
  };
  document.head.appendChild(s);
}

ativarArrastar = function(){
  garantirSortable(function(){
    document.querySelectorAll('#aba-quadro .cards-esp').forEach(function(area){
      if (area._arrastavel) return;
      area._arrastavel = true;
      Sortable.create(area, {
        group: 'esp',
        animation: 150,
        delay: 160,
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
  });
};

/* ---------- Pessoal e Profissional: os dados do app viram "projetos" ---------- */

function paraTarefaLocal(i){
  return {
    id: i.id,
    texto: i.texto || '',
    descricao: '',
    status: i.status,
    prazo: prazoValido(i.prazo) ? i.prazo : null,
    prioridade: i.urgente ? 'urgente' : (i.importante ? 'importante' : 'geral'),
    responsaveis: [],
    criadoEm: i.criadoEm || '',
    atualizadoEm: i.atualizadoEm || i.criadoEm || ''
  };
}

function reconstruirLocal(){
  var amb = ambiente;
  var mapa = {};
  (dados.projetos || []).forEach(function(p){
    if ((p.tipo || 'pessoal') !== amb) return;
    mapa[p.id] = { versao: 0, dados: { id: p.id, nome: p.nome, objetivo: p.objetivo || '', tarefas: [], removidas: [] } };
  });
  mapa.avulsas = { versao: 0, dados: { id: 'avulsas', nome: 'Sem projeto', objetivo: '', tarefas: [], removidas: [] } };
  (dados.itens || []).forEach(function(i){
    if ((i.tipo || 'pessoal') !== amb) return;
    if (!STATUS_ESP.some(function(s){ return s[0] === i.status; })) return;
    var alvo = (i.projetoId && mapa[i.projetoId]) ? mapa[i.projetoId] : mapa.avulsas;
    alvo.dados.tarefas.push(paraTarefaLocal(i));
  });
  projEsp = mapa;
  espCarregado = true;
  espDoCache = '__local';
  if (projEspAberto && !projEsp[projEspAberto]) projEspAberto = null;
}

function entrarLocal(){
  if (modoAnterior !== 'local' || localAmb !== ambiente){
    limparEstadoEspaco();
    localAmb = ambiente;
  }
  soMinhas = false;
  $('btnSoMinhas').classList.remove('sel');
  $('btnSoMinhas').textContent = 'Só as minhas';
  espacos = [{ id: '__local', nome: ambiente === 'profissional' ? 'Profissional' : 'Pessoal',
               dono_id: meuId(), papel: 'dono', tipo: 'espaco' }];
  espacoAtual = '__local';
  espNaHub = false;
  espMembros = [];
  projEspAberto = null;
  reconstruirLocal();
  renderEsp();
}

function aoMostrarEspaco(){
  if (modoLocal()){
    entrarLocal();
    modoAnterior = 'local';
    return;
  }
  var mudou = modoAnterior !== 'nuvem';
  if (modoAnterior === 'local'){
    limparEstadoEspaco();
    espacos = [];
  }
  modoAnterior = 'nuvem';
  renderEsp();
  if (mudou || !espacos.length) carregarEspacos();
}

/* ---------- a tela mostra o "Compartilhado" e também os "Projetos" ---------- */

trocarTela = function(nome){
  var tela = nome;
  if (nome === 'projetos') tela = 'espaco';
  if (ambiente === 'compartilhado' && (nome === 'hoje' || nome === 'entrada')) tela = 'espaco';
  ['hoje', 'entrada', 'projetos', 'ia', 'revisao', 'espaco'].forEach(function(v){
    var e = $('view-' + v);
    if (e) e.classList.toggle('oculto', v !== tela);
  });
  document.querySelectorAll('nav [data-view]').forEach(function(b){
    b.classList.toggle('ativo', b.getAttribute('data-view') === nome);
  });
  window.scrollTo(0, 0);
  if (tela === 'espaco') aoMostrarEspaco();
};

/* ---------- mesma tela, dados diferentes ---------- */

var renderEspNuvem = renderEsp;
renderEsp = function(){
  var local = modoLocal();
  $('view-espaco').classList.toggle('local', local);
  renderEspNuvem();
  var hub = !local && espNaHub;
  $('view-espaco').classList.toggle('proj-aberto', !!(projEspAberto && projEsp[projEspAberto]));
  if (!hub && local){
    $('espNomeAtual').textContent = 'Projetos';
    $('espPapel').textContent = ambiente.toUpperCase();
    $('espAvatar').textContent = 'P';
  }
  if (!espCarregado) statusEsp('Carregando...');
  else if ($('statusEsp').textContent === 'Carregando...') statusEsp('');
  var ni = $('navInicioComp');
  if (ni) ni.classList.toggle('ativo', hub);
};

var cardTarefaNuvem = cardTarefa;
cardTarefa = function(pid, t, mostrarStatus){
  var c = cardTarefaNuvem(pid, t, mostrarStatus);
  if (modoLocal()){
    var p = c.querySelector('.ce-rodape .pilha');
    if (p) p.remove();
  }
  return c;
};

var renderHomeNuvem = renderHome;
renderHome = function(){
  renderHomeNuvem();
  if (modoLocal()){
    document.querySelectorAll('#gradeProj .pc-pessoas .pilha').forEach(function(p){ p.remove(); });
  }
};

var renderPainelNuvem = renderPainelProj;
renderPainelProj = function(){
  renderPainelNuvem();
  if (modoLocal()){
    document.querySelectorAll('#aba-painel .painel-bloco').forEach(function(b){
      var h = b.querySelector('h4');
      if (h && h.textContent.indexOf('Carga') === 0) b.remove();
    });
  }
};

/* a aba "Referências" vira "Arquivos do projeto" no Pessoal e no Profissional */
var abrirDetalheOriginal = (typeof abrirDetalhe === 'function') ? abrirDetalhe : null;

function ajustarAbas(){
  var ref = document.querySelector('#abasProj button:not([data-aba])');
  if (!ref) return;
  var pode = modoLocal() && abrirDetalheOriginal && projEspAberto && projEspAberto !== 'avulsas';
  ref.disabled = !pode;
  ref.innerHTML = pode ? '📎 Arquivos do projeto' : '📎 Referências <em>em breve</em>';
  ref.onclick = pode ? function(){ abrirDetalheOriginal(projEspAberto); } : null;
}

var renderProjetoNuvem = renderProjeto;
renderProjeto = function(){
  renderProjetoNuvem();
  if (modoLocal()) $('projEspaco').textContent = ambiente.toUpperCase();
  ajustarAbas();
};

/* clicar num projeto (menu lateral, Hoje) abre o projeto nesta tela */
abrirDetalhe = function(id){
  if (!id) return;
  if (ambiente === 'compartilhado'){
    if (abrirDetalheOriginal) abrirDetalheOriginal(id);
    return;
  }
  trocarTela('projetos');
  reconstruirLocal();
  if (projEsp[id]) abrirProjEsp(id, 'quadro');
};

irParaColuna = function(){ trocarTela('projetos'); };

/* ---------- ações no Pessoal e no Profissional ---------- */

var moverTarefaNuvem = moverTarefa;
moverTarefa = function(tid, status){
  if (!modoLocal()){ moverTarefaNuvem(tid, status); return; }
  if (typeof mover === 'function'){
    mover(tid, status);
  } else {
    var it = (dados.itens || []).filter(function(x){ return x.id === tid; })[0];
    if (!it) return;
    it.status = status;
    it.atualizadoEm = agora();
    salvarDados();
  }
  reconstruirLocal();
  renderEsp();
};

var criarTarefaRapidaNuvem = criarTarefaRapida;
criarTarefaRapida = function(pid, titulo){
  if (!modoLocal()){ criarTarefaRapidaNuvem(pid, titulo); return; }
  dados.itens.unshift({
    id: String(Date.now()) + Math.floor(Math.random() * 1000),
    texto: titulo, tipo: ambiente, projetoId: pid === 'avulsas' ? null : pid,
    origem: 'texto', status: 'afazer', urgente: false, importante: false,
    prazo: null, criadoEm: agora()
  });
  salvarDados();
  reconstruirLocal();
  renderEsp();
};

var abrirTarefaNuvem = abrirTarefaEsp;
abrirTarefaEsp = function(tid, pid){
  if (!modoLocal()){ abrirTarefaNuvem(tid, pid); return; }
  if (tid){ abrirCaptura(tid); return; }
  if (pid === 'avulsas'){
    compAberto = pid;
    renderEsp();
    return;
  }
  abrirCaptura(null, pid);
};

var criarProjNuvem = criarProjEsp;
criarProjEsp = function(nome){
  if (!modoLocal()) return criarProjNuvem(nome);
  var id = 'p' + Date.now();
  dados.projetos.unshift({ id: id, nome: nome, tipo: ambiente, objetivo: '', criadoEm: agora() });
  salvarDados();
  reconstruirLocal();
  toast('Projeto criado.', false);
  abrirProjEsp(id, 'quadro');
};

var salvarDetalhesNuvem = salvarDetalhes;
salvarDetalhes = function(){
  if (!modoLocal()){ salvarDetalhesNuvem(); return; }
  if (projEspAberto === 'avulsas'){ toast('"Sem projeto" não tem detalhes. Crie um projeto.', true); return; }
  var p = (dados.projetos || []).filter(function(x){ return x.id === projEspAberto; })[0];
  if (!p) return;
  var nome = $('peInNome').value.trim();
  if (!nome){ alert('Dê um nome ao projeto.'); return; }
  p.nome = nome;
  p.objetivo = edObj.obter();
  p.atualizadoEm = agora();
  salvarDados();
  reconstruirLocal();
  mostrarAba('painel');
};

/* o botão já estava ligado à função antiga: troca pela nova */
$('btnSalvarDetalhes').removeEventListener('click', salvarDetalhesNuvem);
$('btnSalvarDetalhes').addEventListener('click', function(){ salvarDetalhes(); });

var excluirProjNuvem = excluirProjEsp;
excluirProjEsp = function(id){
  if (!modoLocal()) return excluirProjNuvem(id);
  var p = (dados.projetos || []).filter(function(x){ return x.id === id; })[0];
  if (!p) return;
  if (!confirm('Excluir o projeto "' + p.nome + '"? As tarefas dele continuam, em "Sem projeto".')) return;
  dados.projetos = dados.projetos.filter(function(x){ return x.id !== id; });
  dados.itens.forEach(function(i){ if (i.projetoId === id) i.projetoId = null; });
  salvarDados();
  projEspAberto = null;
  reconstruirLocal();
  renderEsp();
  toast('Projeto excluído.', false);
};

var gravarProjNuvem = gravarProjEsp;
gravarProjEsp = function(id){
  if (!modoLocal()){ gravarProjNuvem(id); return; }
  reconstruirLocal();
  renderEsp();
};

/* tudo que o app redesenha também atualiza esta tela */
var renderizarSemTela = renderizar;
renderizar = function(){
  renderizarSemTela();
  var v = $('view-espaco');
  if (modoLocal() && v && !v.classList.contains('oculto')){
    reconstruirLocal();
    renderEsp();
  }
};

/* ---------- Compartilhado: o menu mostra espaços e projetos avulsos ---------- */

(function(){
  var nav = document.querySelector('nav');
  if (!nav || $('navInicioComp')) return;
  var b = document.createElement('button');
  b.id = 'navInicioComp';
  b.type = 'button';
  b.className = 'so-comp';
  b.innerHTML = '⌂<span>Início</span>';
  b.addEventListener('click', function(){
    trocarTela('espaco');
    irHub();
  });
  var mais = $('btnMais');
  if (mais && mais.parentNode === nav) nav.insertBefore(b, mais);
  else nav.appendChild(b);
})();

var renderLateralBase = renderLateral;
renderLateral = function(){
  renderLateralBase();
  var comp = ambiente === 'compartilhado';
  var nav = document.querySelector('nav');
  if (nav) nav.classList.toggle('nav-comp', comp);
  var tit = document.querySelector('.lateral-projetos .lateral-titulo');
  var box = $('listaProjetosLateral');
  if (tit) tit.textContent = comp ? 'ESPAÇOS E PROJETOS' : 'MEUS PROJETOS';
  if (!comp || !box) return;

  box.innerHTML = '';
  if (!espacos.length){
    box.appendChild(el('div', 'lateral-titulo', 'Nada por aqui ainda.'));
  }
  espacos.forEach(function(e){
    var l = el('div', 'lat-proj' + (e.tipo === 'projeto' ? '' : ' pro'));
    l.appendChild(el('i'));
    l.appendChild(el('span', null, e.nome));
    l.appendChild(el('small', null, e.tipo === 'projeto' ? 'avulso' : 'espaço'));
    l.addEventListener('click', function(){
      trocarTela('espaco');
      entrarEspaco(e.id);
    });
    box.appendChild(l);
  });
  var novoEsp = el('button', 'lateral-link', '＋ Novo espaço');
  novoEsp.type = 'button';
  novoEsp.addEventListener('click', function(){ trocarTela('espaco'); $('btnHubEsp').click(); });
  var novoProj = el('button', 'lateral-link', '＋ Novo projeto avulso');
  novoProj.type = 'button';
  novoProj.addEventListener('click', function(){ trocarTela('espaco'); $('btnHubProj').click(); });
  box.appendChild(novoEsp);
  box.appendChild(novoProj);
};

/* a lista do menu acompanha o que for carregado na nuvem */
var carregarEspacosBase = carregarEspacos;
carregarEspacos = async function(){
  await carregarEspacosBase();
  if (ambiente === 'compartilhado') renderLateral();
};

/* ===== PARTE 4: TAREFAS SEM PROJETO EM BOTÃO PRÓPRIO, SEM CARTÃO "NOVO PROJETO" ===== */

/* o rótulo antigo "Sem projeto" vira "Tarefas sem projeto" */
nomeProj = function(id, d){
  return id === 'avulsas' ? 'Tarefas sem projeto' : (d.nome || 'Projeto');
};

/* no Pessoal e no Profissional a grade só lista projetos de verdade */
var idsOrdenadosNuvem = idsOrdenados;
idsOrdenados = function(){
  var ids = idsOrdenadosNuvem();
  return modoLocal() ? ids.filter(function(i){ return i !== 'avulsas'; }) : ids;
};

/* a grade não repete o cartão "＋ Novo projeto": o botão do topo já cria */
var renderHomeP3 = renderHome;
renderHome = function(){
  renderHomeP3();
  var g = $('gradeProj');
  g.querySelectorAll('.proj-card.nova').forEach(function(c){ c.remove(); });
  if (espCarregado && !g.children.length){
    g.appendChild(el('div', 'vazio', 'Nenhum projeto ainda. Use o botão ＋ Projeto para criar o primeiro.'));
  }
};

/* ---------- botão "Tarefas sem projeto", logo abaixo do seletor de ambiente ---------- */

function contarSemProjeto(){
  var proj = {};
  (dados.projetos || []).forEach(function(p){
    if ((p.tipo || 'pessoal') === ambiente) proj[p.id] = true;
  });
  return (dados.itens || []).filter(function(i){
    if ((i.tipo || 'pessoal') !== ambiente) return false;
    if (!STATUS_ESP.some(function(s){ return s[0] === i.status; })) return false;
    return !(i.projetoId && proj[i.projetoId]);
  }).length;
}

function atualizarSemProjeto(){
  var comp = ambiente === 'compartilhado';
  var n = comp ? 0 : contarSemProjeto();
  var v = $('view-espaco');
  var aberto = !comp && v && !v.classList.contains('oculto') && projEspAberto === 'avulsas';
  document.querySelectorAll('.btn-semproj').forEach(function(b){
    b.classList.toggle('semproj-oculto', comp);
    b.classList.toggle('ativo', !!aberto);
    var c = b.querySelector('.sp-n');
    c.textContent = n;
    c.classList.toggle('oculto', !n);
  });
  if (!comp && v && !v.classList.contains('oculto')){
    var navP = document.querySelector('nav [data-view="projetos"]');
    if (navP) navP.classList.toggle('ativo', !aberto);
  }
  var det = document.querySelector('#abasProj button[data-aba="detalhes"]');
  if (det) det.style.display = (projEspAberto === 'avulsas') ? 'none' : '';
}

function abrirSemProjeto(){
  if (ambiente === 'compartilhado') return;
  trocarTela('espaco');
  abrirProjEsp('avulsas', 'quadro');
}

(function(){
  function criar(cls){
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn-semproj ' + cls;
    b.innerHTML = '<span class="sp-rot">📋 Tarefas sem projeto</span><span class="sp-n oculto">0</span>';
    b.addEventListener('click', abrirSemProjeto);
    return b;
  }
  if (document.querySelector('.btn-semproj')) return;
  var topo = $('seletorAmbiente');
  if (topo) topo.parentNode.insertBefore(criar('semproj-topo'), topo.nextSibling);
  var lat = document.querySelector('nav .amb-lateral');
  if (lat) lat.parentNode.insertBefore(criar('semproj-lat'), lat.nextSibling);
})();

var renderEspP3 = renderEsp;
renderEsp = function(){
  renderEspP3();
  atualizarSemProjeto();
};

var renderLateralP3 = renderLateral;
renderLateral = function(){
  renderLateralP3();
  atualizarSemProjeto();
};

/* ---------- início do Compartilhado: os dois botões iguais ---------- */

$('btnHubProj').className = 'btn-prim';
  
/* ===== PARTE 5: MENU MODERNO, CORES IGUAIS, SEM BOTÕES REDUNDANTES, SEM ESTRELAS ===== */

/* ---------- menu lateral e barra de baixo: botões modernos ---------- */

var ICONES_NAV = {
  hoje: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  projetos: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="5" height="16" rx="1.6"/><rect x="9.5" y="4" width="5" height="10" rx="1.6"/><rect x="16" y="4" width="5" height="13" rx="1.6"/></svg>',
  revisao: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3.5"/><path d="M3 10h18M8 3v4M16 3v4M9 15.5l2 2 4-4"/></svg>',
  ia: '<i class="ico-ia"></i>',
  inicio: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v9a1 1 0 0 0 1 1h4v-5h4v5h4a1 1 0 0 0 1-1v-9"/></svg>'
};
var ROTULOS_NAV = { hoje: 'Hoje', projetos: 'Projetos', revisao: 'Planejar', ia: 'IA' };

function modernizarNav(){
  document.querySelectorAll('nav button[data-view]').forEach(function(b){
    var v = b.getAttribute('data-view');
    if (!ICONES_NAV[v] || b.classList.contains('nav-item')) return;
    b.classList.add('nav-item');
    b.innerHTML = '<span class="nav-ico">' + ICONES_NAV[v] + '</span><span class="nav-rot">' + (ROTULOS_NAV[v] || '') + '</span>';
  });
  var ini = $('navInicioComp');
  if (ini && !ini.classList.contains('nav-item')){
    ini.classList.add('nav-item');
    ini.innerHTML = '<span class="nav-ico">' + ICONES_NAV.inicio + '</span><span class="nav-rot">Início</span>';
  }
}
modernizarNav();

/* ---------- Compartilhado: sem cartões de "novo" no início ---------- */

function vazioGrade(texto){
  var d = el('div', 'vazio vazio-grade', texto);
  return d;
}

var renderHubP4 = renderHub;
renderHub = function(){
  renderHubP4();
  var ge = $('hubEspacos');
  var gp = $('hubProjetos');
  [ge, gp].forEach(function(g){
    g.querySelectorAll('.proj-card.nova').forEach(function(c){ c.remove(); });
  });
  if (!ge.children.length) ge.appendChild(vazioGrade('Nenhum espaço ainda. Use o botão ＋ Espaço.'));
  if (!gp.children.length) gp.appendChild(vazioGrade('Nenhum projeto avulso ainda. Use o botão ＋ Projeto avulso.'));
};

/* ---------- Compartilhado: o menu não repete os botões de criar, e a cor é a mesma dos cartões ---------- */

var renderLateralP4 = renderLateral;
renderLateral = function(){
  renderLateralP4();
  if (ambiente !== 'compartilhado') return;
  var box = $('listaProjetosLateral');
  if (!box) return;
  box.querySelectorAll('button.lateral-link').forEach(function(b){ b.remove(); });
  box.querySelectorAll('.lat-proj').forEach(function(l, i){
    var e = espacos[i];
    var ic = l.querySelector('i');
    if (!e || !ic) return;
    ic.className = 'lat-av';
    ic.style.background = corDe(e.id);
    ic.textContent = inicial(e.nome);
  });
};

/* o ícone de dentro do espaço também usa a cor do espaço */
var renderEspP4 = renderEsp;
renderEsp = function(){
  renderEspP4();
  var esp = espacoSelecionado();
  var av = $('espAvatar');
  if (av) av.style.background = (ambiente === 'compartilhado' && esp && !espNaHub) ? corDe(esp.id) : '';
};

/* ---------- sem estrelas nos cartões, nem pastinhas no Hoje ---------- */

var cardTarefaP4 = cardTarefa;
cardTarefa = function(pid, t, mostrarStatus){
  var c = cardTarefaP4(pid, t, mostrarStatus);
  c.querySelectorAll('.ce-prio').forEach(function(p){
    if (p.title === 'Importante') p.remove();
  });
  return c;
};

if (typeof renderPainelHoje === 'function'){
  var renderPainelHojeP4 = renderPainelHoje;
  renderPainelHoje = function(){
    renderPainelHojeP4();
    var raiz = $('painelHoje');
    if (!raiz) return;
    raiz.querySelectorAll('.linha-hoje b, .linha-hoje small').forEach(function(n){
      n.textContent = n.textContent.replace(/⭐\s*/g, '').replace(/📁\s*/g, '');
    });
    raiz.querySelectorAll('h3').forEach(function(h){
      h.textContent = h.textContent.replace(/📁\s*/g, '');
    });
  };
}

/* aplica de novo, agora com a paleta e a fonte novas */
aplicarConfig();
  /* EVENTOS */
/* ===== HOME GERAL - PARTE 1A: BASE DO CALENDÁRIO ===== */

var URL_EVENTOS_HOME = URL_CONTA + '/eventos';

var homeDataAtual = new Date();

var homeMesExibido = new Date(
  homeDataAtual.getFullYear(),
  homeDataAtual.getMonth(),
  1
);

var homeDataSelecionada = new Date(
  homeDataAtual.getFullYear(),
  homeDataAtual.getMonth(),
  homeDataAtual.getDate()
);

var homeFiltroCalendario = 'todos';
var homeEventos = [];
var homeEventosCarregando = false;
var homeEventoTipoSelecionado = 'pessoal';
var homeIniciada = false;

var HOME_MESES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro'
];

var HOME_DIAS = [
  'domingo',
  'segunda-feira',
  'terça-feira',
  'quarta-feira',
  'quinta-feira',
  'sexta-feira',
  'sábado'
];

function homeDoisDigitos(valor){
  return String(valor).padStart(2, '0');
}

function homeDataLocalISO(data){
  return [
    data.getFullYear(),
    homeDoisDigitos(data.getMonth() + 1),
    homeDoisDigitos(data.getDate())
  ].join('-');
}

function homeInicioDoDia(data){
  return new Date(
    data.getFullYear(),
    data.getMonth(),
    data.getDate(),
    0,
    0,
    0,
    0
  );
}

function homeFimDoDia(data){
  return new Date(
    data.getFullYear(),
    data.getMonth(),
    data.getDate(),
    23,
    59,
    59,
    999
  );
}

function homeInicioMes(data){
  return new Date(
    data.getFullYear(),
    data.getMonth(),
    1,
    0,
    0,
    0,
    0
  );
}

function homeMesmaData(a, b){
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function homeInicioSemanaSegunda(data){
  var d = new Date(data);
  var dia = d.getDay();
  var diferenca = dia === 0 ? -6 : 1 - dia;

  d.setDate(d.getDate() + diferenca);
  d.setHours(0, 0, 0, 0);

  return d;
}

function homeFimSemanaDomingo(data){
  var d = new Date(
    homeInicioSemanaSegunda(data)
  );

  d.setDate(d.getDate() + 6);
  d.setHours(23, 59, 59, 999);

  return d;
}

function homeDataParaCampo(data){
  return homeDataLocalISO(data);
}

function homeHoraParaCampo(data){
  return (
    homeDoisDigitos(data.getHours()) +
    ':' +
    homeDoisDigitos(data.getMinutes())
  );
}

function homeDataHoraISO(
  dataCampo,
  horaCampo,
  diaInteiro,
  fim
){
  if (!dataCampo) return null;

  var partes = dataCampo.split('-');

  var ano = Number(partes[0]);
  var mes = Number(partes[1]) - 1;
  var dia = Number(partes[2]);

  var hora = 0;
  var minuto = 0;

  if (!diaInteiro && horaCampo){
    var horaPartes = horaCampo.split(':');

    hora = Number(horaPartes[0]);
    minuto = Number(horaPartes[1]);
  }

  if (diaInteiro && fim){
    hora = 23;
    minuto = 59;
  }

  var data = new Date(
    ano,
    mes,
    dia,
    hora,
    minuto,
    diaInteiro && fim ? 59 : 0,
    diaInteiro && fim ? 999 : 0
  );

  return data.toISOString();
}

function homeFormatarHora(valor){
  if (!valor) return '';

  var data = new Date(valor);

  if (Number.isNaN(data.getTime())){
    return '';
  }

  return (
    homeDoisDigitos(data.getHours()) +
    ':' +
    homeDoisDigitos(data.getMinutes())
  );
}

function homeFormatarDataCompleta(data){
  return (
    HOME_DIAS[data.getDay()] +
    ', ' +
    data.getDate() +
    ' de ' +
    HOME_MESES[data.getMonth()].toLowerCase() +
    ' de ' +
    data.getFullYear()
  );
}

function homePrimeiroNome(){
  if (
    typeof usuario === 'undefined' ||
    !usuario ||
    !usuario.nome
  ){
    return '';
  }

  return String(usuario.nome)
    .trim()
    .split(/\s+/)[0];
}

function atualizarCabecalhoHome(){
  var agora = new Date();
  var hora = agora.getHours();
  var saudacao = 'Boa noite';

  if (hora >= 5 && hora < 12){
    saudacao = 'Bom dia';
  } else if (hora >= 12 && hora < 18){
    saudacao = 'Boa tarde';
  }

  var primeiroNome = homePrimeiroNome();

  $('homeSaudacao').textContent =
    saudacao +
    (primeiroNome ? ', ' + primeiroNome : '');

  $('homeDataCompleta').textContent =
    homeFormatarDataCompleta(agora);
}

async function apiEventosHome(
  caminho,
  metodo,
  corpo
){
  var resposta = await fetch(
    URL_EVENTOS_HOME + caminho,
    {
      method: metodo || 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization':
          'Bearer ' + tokenAtual()
      },
      body: corpo
        ? JSON.stringify(corpo)
        : undefined
    }
  );

  var dadosResposta = {};

  try {
    dadosResposta =
      await resposta.json();
  } catch(e){}

  return {
    status: resposta.status,
    dados: dadosResposta
  };
}

/* ===== HOME GERAL - PARTE 1A - FIM ===== */
  /* ===== HOME GERAL - PARTE 1B: CARREGAR E EXIBIR EVENTOS ===== */

async function carregarEventosHome(){
  if (homeEventosCarregando) return;

  homeEventosCarregando = true;

  var primeiroDia = homeInicioMes(
    homeMesExibido
  );

  var inicioConsulta =
    homeInicioSemanaSegunda(
      primeiroDia
    );

  var ultimoDia = new Date(
    homeMesExibido.getFullYear(),
    homeMesExibido.getMonth() + 1,
    0
  );

  var fimConsulta =
    homeFimSemanaDomingo(
      ultimoDia
    );

  /*
    A API trabalha com período de fim exclusivo.
    Portanto, avançamos para o começo do dia seguinte.
  */
  fimConsulta.setDate(
    fimConsulta.getDate() + 1
  );

  fimConsulta.setHours(
    0,
    0,
    0,
    0
  );

  var caminho =
    '?inicio=' +
    encodeURIComponent(
      inicioConsulta.toISOString()
    ) +
    '&fim=' +
    encodeURIComponent(
      fimConsulta.toISOString()
    );

  if (
    homeFiltroCalendario === 'pessoal' ||
    homeFiltroCalendario === 'profissional'
  ){
    caminho +=
      '&tipo=' +
      encodeURIComponent(
        homeFiltroCalendario
      );
  }

  try {
    var resposta =
      await apiEventosHome(
        caminho,
        'GET'
      );

    if (!resposta.dados.ok){
      throw new Error(
        resposta.dados.erro ||
        'Não foi possível carregar os eventos.'
      );
    }

    homeEventos =
      resposta.dados.eventos || [];

  } catch(e){
    homeEventos = [];

    if (
      typeof toast === 'function'
    ){
      toast(
        e.message,
        true
      );
    }

  } finally {
    homeEventosCarregando = false;

    renderizarCalendarioHome();
    renderizarAgendaHome();
  }
}

/* =========================================================
   LOCALIZAR EVENTOS
   ========================================================= */

function eventoHomeNoDia(
  evento,
  data
){
  if (!evento) return false;

  var inicio =
    new Date(evento.inicio);

  var fim =
    new Date(evento.fim);

  if (
    Number.isNaN(inicio.getTime()) ||
    Number.isNaN(fim.getTime())
  ){
    return false;
  }

  var inicioDia =
    homeInicioDoDia(data);

  var fimDia =
    homeFimDoDia(data);

  return (
    inicio <= fimDia &&
    fim >= inicioDia
  );
}

function eventosHomeDoDia(data){
  return homeEventos
    .filter(function(evento){

      if (
        homeFiltroCalendario !== 'todos' &&
        evento.tipo !==
          homeFiltroCalendario
      ){
        return false;
      }

      return eventoHomeNoDia(
        evento,
        data
      );
    })
    .sort(function(a, b){
      return (
        new Date(a.inicio) -
        new Date(b.inicio)
      );
    });
}

function eventoHomePorId(id){
  for (
    var i = 0;
    i < homeEventos.length;
    i++
  ){
    if (
      homeEventos[i].id === id
    ){
      return homeEventos[i];
    }
  }

  return null;
}

/* =========================================================
   CALENDÁRIO MENSAL
   ========================================================= */

function renderizarCalendarioHome(){
  var grade =
    $('homeCalendario');

  if (!grade) return;

  grade.innerHTML = '';

  var tituloMes =
    $('homeMesTitulo');

  if (tituloMes){
    tituloMes.textContent =
      HOME_MESES[
        homeMesExibido.getMonth()
      ] +
      ' ' +
      homeMesExibido.getFullYear();
  }

  var primeiroDiaMes =
    new Date(
      homeMesExibido.getFullYear(),
      homeMesExibido.getMonth(),
      1
    );

  var inicioGrade =
    homeInicioSemanaSegunda(
      primeiroDiaMes
    );

  /*
    Exibimos sempre seis semanas,
    totalizando 42 dias.
  */
  for (var i = 0; i < 42; i++){
    var data =
      new Date(inicioGrade);

    data.setDate(
      inicioGrade.getDate() + i
    );

    grade.appendChild(
      criarDiaCalendarioHome(data)
    );
  }
}

function criarDiaCalendarioHome(data){
  var eventos =
    eventosHomeDoDia(data);

  var hoje =
    new Date();

  var botao =
    document.createElement('button');

  botao.type = 'button';
  botao.className = 'cal-dia';

  if (
    data.getMonth() !==
    homeMesExibido.getMonth()
  ){
    botao.classList.add('fora');
  }

  if (
    homeMesmaData(
      data,
      hoje
    )
  ){
    botao.classList.add('hoje');
  }

  if (
    homeMesmaData(
      data,
      homeDataSelecionada
    )
  ){
    botao.classList.add(
      'selecionado'
    );
  }

  botao.setAttribute(
    'data-data',
    homeDataLocalISO(data)
  );

  botao.setAttribute(
    'aria-label',
    homeFormatarDataCompleta(data) +
    '. ' +
    eventos.length +
    ' evento(s).'
  );

  var numero =
    document.createElement('span');

  numero.className =
    'cal-dia-numero';

  numero.textContent =
    data.getDate();

  botao.appendChild(numero);

  var lista =
    document.createElement('span');

  lista.className =
    'cal-dia-eventos';

  eventos
    .slice(0, 3)
    .forEach(function(evento){

      var linha =
        document.createElement('span');

      linha.className =
        'cal-evento ' +
        evento.tipo;

      var hora =
        document.createElement('span');

      hora.className =
        'cal-evento-hora';

      hora.textContent =
        Number(evento.dia_inteiro)
          ? ''
          : homeFormatarHora(
              evento.inicio
            );

      var titulo =
        document.createElement('span');

      titulo.className =
        'cal-evento-titulo';

      titulo.textContent =
        evento.titulo || 'Evento';

      linha.appendChild(hora);
      linha.appendChild(titulo);
      lista.appendChild(linha);
    });

  if (eventos.length > 3){
    var mais =
      document.createElement('span');

    mais.className =
      'cal-evento-mais';

    mais.textContent =
      '+' +
      (eventos.length - 3) +
      ' evento(s)';

    lista.appendChild(mais);
  }

  botao.appendChild(lista);

  botao.addEventListener(
    'click',
    function(){

      homeDataSelecionada =
        new Date(
          data.getFullYear(),
          data.getMonth(),
          data.getDate()
        );

      renderizarCalendarioHome();
      renderizarAgendaHome();
    }
  );

  /*
    Dois cliques no dia abrirão a janela
    de evento depois que instalarmos a Parte 1C.
  */
  botao.addEventListener(
    'dblclick',
    function(){

      if (
        typeof abrirNovoEventoHome ===
        'function'
      ){
        abrirNovoEventoHome(data);
      }
    }
  );

  return botao;
}

/* =========================================================
   AGENDA DO DIA
   ========================================================= */

function renderizarAgendaHome(){
  var lista =
    $('homeAgendaLista');

  if (!lista) return;

  lista.innerHTML = '';

  var titulo =
    $('homeAgendaData');

  if (titulo){
    titulo.textContent =
      homeFormatarDataCompleta(
        homeDataSelecionada
      );
  }

  var eventos =
    eventosHomeDoDia(
      homeDataSelecionada
    );

  if (!eventos.length){
    var vazio =
      document.createElement('div');

    vazio.className =
      'home-vazio';

    vazio.textContent =
      'Nenhum evento para este dia.';

    lista.appendChild(vazio);
    return;
  }

  eventos.forEach(function(evento){
    lista.appendChild(
      criarItemAgendaHome(evento)
    );
  });
}

function criarItemAgendaHome(evento){
  var botao =
    document.createElement('button');

  botao.type = 'button';

  botao.className =
    'agenda-evento ' +
    evento.tipo;

  var hora =
    document.createElement('span');

  hora.className =
    'agenda-evento-hora';

  hora.textContent =
    Number(evento.dia_inteiro)
      ? 'Dia todo'
      : homeFormatarHora(
          evento.inicio
        );

  var barra =
    document.createElement('span');

  barra.className =
    'agenda-evento-barra';

  var info =
    document.createElement('span');

  info.className =
    'agenda-evento-info';

  var titulo =
    document.createElement('strong');

  titulo.textContent =
    evento.titulo || 'Evento';

  var detalhe =
    document.createElement('small');

  var partes = [];

  partes.push(
    evento.tipo === 'profissional'
      ? 'Profissional'
      : 'Pessoal'
  );

  if (evento.local){
    partes.push(evento.local);
  }

  detalhe.textContent =
    partes.join(' · ');

  info.appendChild(titulo);
  info.appendChild(detalhe);

  botao.appendChild(hora);
  botao.appendChild(barra);
  botao.appendChild(info);

  botao.addEventListener(
    'click',
    function(){

      if (
        typeof abrirEditarEventoHome ===
        'function'
      ){
        abrirEditarEventoHome(
          evento.id
        );
      }
    }
  );

  return botao;
}

/* ===== HOME GERAL - PARTE 1B - FIM ===== */
/* ===== HOME GERAL - PARTE 1C: NAVEGAÇÃO E JANELA DO EVENTO ===== */

/* =========================================================
   FILTROS DO CALENDÁRIO
   ========================================================= */

function aplicarFiltroCalendarioHome(filtro){

  if (
    filtro !== 'todos' &&
    filtro !== 'pessoal' &&
    filtro !== 'profissional'
  ){
    filtro = 'todos';
  }

  homeFiltroCalendario = filtro;

  document
    .querySelectorAll('[data-cal-filtro]')
    .forEach(function(botao){

      botao.classList.toggle(
        'sel',
        botao.getAttribute(
          'data-cal-filtro'
        ) === filtro
      );

    });

  carregarEventosHome();
}

/* =========================================================
   MUDAR O MÊS
   ========================================================= */

function mesAnteriorHome(){

  homeMesExibido = new Date(
    homeMesExibido.getFullYear(),
    homeMesExibido.getMonth() - 1,
    1
  );

  homeDataSelecionada = new Date(
    homeMesExibido.getFullYear(),
    homeMesExibido.getMonth(),
    1
  );

  carregarEventosHome();
}

function mesSeguinteHome(){

  homeMesExibido = new Date(
    homeMesExibido.getFullYear(),
    homeMesExibido.getMonth() + 1,
    1
  );

  homeDataSelecionada = new Date(
    homeMesExibido.getFullYear(),
    homeMesExibido.getMonth(),
    1
  );

  carregarEventosHome();
}

function voltarHojeHome(){

  var hoje = new Date();

  homeMesExibido = new Date(
    hoje.getFullYear(),
    hoje.getMonth(),
    1
  );

  homeDataSelecionada = new Date(
    hoje.getFullYear(),
    hoje.getMonth(),
    hoje.getDate()
  );

  carregarEventosHome();
}

/* =========================================================
   AVISO DA JANELA DO EVENTO
   ========================================================= */

function homeMostrarAvisoEvento(
  texto,
  erro
){

  var aviso =
    $('eventoHomeMsg');

  if (!aviso){

    if (
      typeof toast === 'function'
    ){
      toast(texto, erro);
    }

    return;
  }

  aviso.textContent = texto;

  aviso.classList.remove(
    'oculto'
  );

  aviso.style.borderLeftColor =
    erro
      ? '#E5202E'
      : '#22B573';
}

function homeLimparAvisoEvento(){

  var aviso =
    $('eventoHomeMsg');

  if (!aviso) return;

  aviso.textContent = '';

  aviso.classList.add(
    'oculto'
  );
}

/* =========================================================
   TIPO PESSOAL OU PROFISSIONAL
   ========================================================= */

function selecionarTipoEventoHome(tipo){

  homeEventoTipoSelecionado =
    tipo === 'profissional'
      ? 'profissional'
      : 'pessoal';

  document
    .querySelectorAll(
      '[data-evento-tipo]'
    )
    .forEach(function(botao){

      botao.classList.toggle(
        'sel',
        botao.getAttribute(
          'data-evento-tipo'
        ) ===
        homeEventoTipoSelecionado
      );

    });
}

/* =========================================================
   DIA INTEIRO
   ========================================================= */

function atualizarCamposDiaInteiroHome(){

  var diaInteiro =
    $('eventoHomeDiaInteiro')
      .checked;

  document
    .querySelectorAll(
      '.evento-campo-hora'
    )
    .forEach(function(campo){

      campo.classList.toggle(
        'oculto',
        diaInteiro
      );

    });
}

/* =========================================================
   OPÇÕES PERSONALIZADAS
   ========================================================= */

function atualizarLembretePersonalizadoHome(){

  var personalizado =
    $('eventoHomeLembrete')
      .value ===
    'personalizado';

  $('eventoLembretePersonalizado')
    .classList.toggle(
      'oculto',
      !personalizado
    );
}

function atualizarRepeticaoPersonalizadaHome(){

  var personalizada =
    $('eventoHomeRepeticao')
      .value ===
    'personalizada';

  $('eventoRepeticaoPersonalizada')
    .classList.toggle(
      'oculto',
      !personalizada
    );
}

/* =========================================================
   NOVO EVENTO
   ========================================================= */

function abrirNovoEventoHome(data){

  var base = data
    ? new Date(data)
    : new Date(
        homeDataSelecionada
      );

  base.setHours(
    9,
    0,
    0,
    0
  );

  var fim = new Date(base);

  fim.setHours(
    base.getHours() + 1
  );

  $('eventoHomeTituloJanela')
    .textContent =
    'Novo evento';

  $('eventoHomeId').value = '';

  $('eventoHomeNome').value = '';

  /*
    Se a pessoa estiver no ambiente Profissional,
    o novo evento já abre como Profissional.
    Nos demais casos, abre como Pessoal.
  */
  selecionarTipoEventoHome(
    typeof ambiente !== 'undefined' &&
    ambiente === 'profissional'
      ? 'profissional'
      : 'pessoal'
  );

  $('eventoHomeDiaInteiro')
    .checked = false;

  $('eventoHomeDataInicio')
    .value =
    homeDataParaCampo(base);

  $('eventoHomeHoraInicio')
    .value =
    homeHoraParaCampo(base);

  $('eventoHomeDataFim')
    .value =
    homeDataParaCampo(fim);

  $('eventoHomeHoraFim')
    .value =
    homeHoraParaCampo(fim);

  $('eventoHomeLocal')
    .value = '';

  $('eventoHomeDescricao')
    .value = '';

  $('eventoHomeLembrete')
    .value = '30';

  $('eventoHomeRepeticao')
    .value = 'nenhuma';

  $('eventoHomeLembreteNumero')
    .value = '45';

  $('eventoHomeLembreteUnidade')
    .value = '1';

  $('eventoHomeRepetirCada')
    .value = '1';

  $('eventoHomeRepetirUnidade')
    .value = 'semanas';

  $('eventoHomeRepetirAte')
    .value = '';

  atualizarCamposDiaInteiroHome();

  atualizarLembretePersonalizadoHome();

  atualizarRepeticaoPersonalizadaHome();

  esconder(
    'btnExcluirEventoHome'
  );

  homeLimparAvisoEvento();

  mostrar(
    'modalEventoHome'
  );

  setTimeout(
    function(){

      $('eventoHomeNome')
        .focus();

    },
    120
  );
}

/* =========================================================
   EDITAR EVENTO
   ========================================================= */

function abrirEditarEventoHome(id){

  var evento =
    eventoHomePorId(id);

  if (!evento){
    return;
  }

  var inicio =
    new Date(evento.inicio);

  var fim =
    new Date(evento.fim);

  if (
    Number.isNaN(
      inicio.getTime()
    ) ||
    Number.isNaN(
      fim.getTime()
    )
  ){
    homeMostrarAvisoEvento(
      'As datas deste evento não são válidas.',
      true
    );

    return;
  }

  $('eventoHomeTituloJanela')
    .textContent =
    'Editar evento';

  $('eventoHomeId')
    .value =
    evento.id;

  $('eventoHomeNome')
    .value =
    evento.titulo || '';

  selecionarTipoEventoHome(
    evento.tipo
  );

  $('eventoHomeDiaInteiro')
    .checked =
    Boolean(
      Number(
        evento.dia_inteiro
      )
    );

  $('eventoHomeDataInicio')
    .value =
    homeDataParaCampo(inicio);

  $('eventoHomeHoraInicio')
    .value =
    homeHoraParaCampo(inicio);

  $('eventoHomeDataFim')
    .value =
    homeDataParaCampo(fim);

  $('eventoHomeHoraFim')
    .value =
    homeHoraParaCampo(fim);

  $('eventoHomeLocal')
    .value =
    evento.local || '';

  $('eventoHomeDescricao')
    .value =
    evento.descricao || '';

  $('eventoHomeLembrete')
    .value =
    evento.lembrete_minutos === null ||
    evento.lembrete_minutos === undefined
      ? ''
      : String(
          evento.lembrete_minutos
        );

  $('eventoHomeRepeticao')
    .value =
    evento.repeticao ||
    'nenhuma';

  /*
    Caso o valor não esteja entre as opções padrão,
    ele será considerado personalizado.
  */
  if (
    evento.lembrete_minutos !== null &&
    evento.lembrete_minutos !== undefined &&
    ![
      '0',
      '5',
      '10',
      '15',
      '30',
      '60',
      '120',
      '1440'
    ].includes(
      String(
        evento.lembrete_minutos
      )
    )
  ){
    $('eventoHomeLembrete')
      .value =
      'personalizado';

    $('eventoHomeLembreteNumero')
      .value =
      String(
        evento.lembrete_minutos
      );

    $('eventoHomeLembreteUnidade')
      .value = '1';
  }

  atualizarCamposDiaInteiroHome();

  atualizarLembretePersonalizadoHome();

  atualizarRepeticaoPersonalizadaHome();

  mostrar(
    'btnExcluirEventoHome'
  );

  homeLimparAvisoEvento();

  mostrar(
    'modalEventoHome'
  );

  setTimeout(
    function(){

      $('eventoHomeNome')
        .focus();

    },
    120
  );
}

/* =========================================================
   FECHAR EVENTO
   ========================================================= */

function fecharEventoHome(){

  esconder(
    'modalEventoHome'
  );

  homeLimparAvisoEvento();
}

/* =========================================================
   ABRIR AMBIENTES PELA HOME
   ========================================================= */

function abrirAmbientePelaHome(tipo){

  if (
    tipo !== 'pessoal' &&
    tipo !== 'profissional' &&
    tipo !== 'compartilhado'
  ){
    return;
  }

  if (
    typeof trocarAmbiente ===
    'function'
  ){
    trocarAmbiente(tipo);
    return;
  }

  ambiente = tipo;

  if (
    typeof renderizar ===
    'function'
  ){
    renderizar();
  }

  if (
    typeof trocarTela ===
    'function'
  ){
    trocarTela(
      tipo === 'compartilhado'
        ? 'espaco'
        : 'hoje'
    );
  }
}

/* =========================================================
   INICIAR CALENDÁRIO
   ========================================================= */

function iniciarHome(){

  if (homeIniciada){
    atualizarCabecalhoHome();
    carregarEventosHome();
    return;
  }

  homeIniciada = true;

  atualizarCabecalhoHome();

  renderizarCalendarioHome();

  renderizarAgendaHome();

  carregarEventosHome();
}

/* =========================================================
   LIGAÇÕES DE NAVEGAÇÃO
   ========================================================= */

$('btnMesAnterior')
  .addEventListener(
    'click',
    mesAnteriorHome
  );

$('btnMesSeguinte')
  .addEventListener(
    'click',
    mesSeguinteHome
  );

$('btnMesAtual')
  .addEventListener(
    'click',
    voltarHojeHome
  );

$('btnConfigHome')
  .addEventListener(
    'click',
    function(){

      if ($('btnConfig')){
        $('btnConfig').click();
        return;
      }

      if ($('modalConfig')){
        aplicarConfig();
        mostrar('modalConfig');
      }

    }
  );

$('btnNovoEventoHome')
  .addEventListener(
    'click',
    function(){

      abrirNovoEventoHome(
        homeDataSelecionada
      );

    }
  );

$('btnEventoAgenda')
  .addEventListener(
    'click',
    function(){

      abrirNovoEventoHome(
        homeDataSelecionada
      );

    }
  );

document
  .querySelectorAll(
    '[data-cal-filtro]'
  )
  .forEach(function(botao){

    botao.addEventListener(
      'click',
      function(){

        aplicarFiltroCalendarioHome(
          botao.getAttribute(
            'data-cal-filtro'
          )
        );

      }
    );

  });

document
  .querySelectorAll(
    '[data-evento-tipo]'
  )
  .forEach(function(botao){

    botao.addEventListener(
      'click',
      function(){

        selecionarTipoEventoHome(
          botao.getAttribute(
            'data-evento-tipo'
          )
        );

      }
    );

  });

document
  .querySelectorAll(
    '[data-home-ambiente]'
  )
  .forEach(function(botao){

    botao.addEventListener(
      'click',
      function(){

        abrirAmbientePelaHome(
          botao.getAttribute(
            'data-home-ambiente'
          )
        );

      }
    );

  });

$('eventoHomeDiaInteiro')
  .addEventListener(
    'change',
    atualizarCamposDiaInteiroHome
  );

$('eventoHomeLembrete')
  .addEventListener(
    'change',
    atualizarLembretePersonalizadoHome
  );

$('eventoHomeRepeticao')
  .addEventListener(
    'change',
    atualizarRepeticaoPersonalizadaHome
  );

$('btnFecharEventoHome')
  .addEventListener(
    'click',
    fecharEventoHome
  );

$('modalEventoHome')
  .addEventListener(
    'click',
    function(e){

      if (
        e.target ===
        $('modalEventoHome')
      ){
        fecharEventoHome();
      }

    }
  );

/* ===== HOME GERAL - PARTE 1C - FIM ===== */  
  /* ===== HOME GERAL - PARTE 1D: SALVAR E EXCLUIR EVENTOS ===== */

/* =========================================================
   LEMBRETE DO EVENTO
   ========================================================= */

function obterLembreteMinutosHome(){

  var valor =
    $('eventoHomeLembrete').value;

  if (valor === ''){
    return null;
  }

  if (valor !== 'personalizado'){
    return Number(valor);
  }

  var numero = Number(
    $('eventoHomeLembreteNumero').value
  );

  var unidade = Number(
    $('eventoHomeLembreteUnidade').value
  );

  if (
    !Number.isInteger(numero) ||
    numero < 1
  ){
    throw new Error(
      'Informe uma antecedência válida.'
    );
  }

  var total = numero * unidade;

  if (total > 525600){
    throw new Error(
      'O lembrete pode ter no máximo 1 ano de antecedência.'
    );
  }

  return total;
}

/* =========================================================
   REPETIÇÃO DO EVENTO
   ========================================================= */

function obterRepeticaoConfigHome(){

  var repeticao =
    $('eventoHomeRepeticao').value;

  if (repeticao !== 'personalizada'){
    return null;
  }

  var intervalo = Number(
    $('eventoHomeRepetirCada').value
  );

  var unidade =
    $('eventoHomeRepetirUnidade').value;

  var ate =
    $('eventoHomeRepetirAte').value;

  if (
    !Number.isInteger(intervalo) ||
    intervalo < 1
  ){
    throw new Error(
      'Informe um intervalo válido para a repetição.'
    );
  }

  return {
    intervalo: intervalo,
    unidade: unidade,
    ate: ate || null
  };
}

/* =========================================================
   MONTAR E VALIDAR EVENTO
   ========================================================= */

function montarEventoHome(){

  var titulo =
    $('eventoHomeNome')
      .value
      .trim();

  var diaInteiro =
    $('eventoHomeDiaInteiro')
      .checked;

  var dataInicio =
    $('eventoHomeDataInicio')
      .value;

  var horaInicio =
    $('eventoHomeHoraInicio')
      .value;

  var dataFim =
    $('eventoHomeDataFim')
      .value;

  var horaFim =
    $('eventoHomeHoraFim')
      .value;

  if (!titulo){
    throw new Error(
      'Digite o título do evento.'
    );
  }

  if (
    titulo.length > 200
  ){
    throw new Error(
      'O título pode ter no máximo 200 caracteres.'
    );
  }

  if (
    homeEventoTipoSelecionado !== 'pessoal' &&
    homeEventoTipoSelecionado !== 'profissional'
  ){
    throw new Error(
      'Escolha se o evento é Pessoal ou Profissional.'
    );
  }

  if (
    !dataInicio ||
    !dataFim
  ){
    throw new Error(
      'Informe as datas de início e término.'
    );
  }

  if (
    !diaInteiro &&
    (
      !horaInicio ||
      !horaFim
    )
  ){
    throw new Error(
      'Informe os horários de início e término.'
    );
  }

  var inicio =
    homeDataHoraISO(
      dataInicio,
      horaInicio,
      diaInteiro,
      false
    );

  var fim =
    homeDataHoraISO(
      dataFim,
      horaFim,
      diaInteiro,
      true
    );

  if (
    !inicio ||
    !fim
  ){
    throw new Error(
      'Não foi possível interpretar a data do evento.'
    );
  }

  if (
    new Date(fim).getTime() <=
    new Date(inicio).getTime()
  ){
    throw new Error(
      'O término precisa ser posterior ao início.'
    );
  }

  var local =
    $('eventoHomeLocal')
      .value
      .trim();

  var descricao =
    $('eventoHomeDescricao')
      .value
      .trim();

  if (
    local.length > 300
  ){
    throw new Error(
      'O local pode ter no máximo 300 caracteres.'
    );
  }

  if (
    descricao.length > 20000
  ){
    throw new Error(
      'A descrição ficou grande demais.'
    );
  }

  return {
    id:
      $('eventoHomeId').value ||
      null,

    titulo: titulo,

    tipo:
      homeEventoTipoSelecionado,

    inicio: inicio,

    fim: fim,

    dia_inteiro:
      diaInteiro,

    local: local,

    descricao: descricao,

    lembrete_minutos:
      obterLembreteMinutosHome(),

    repeticao:
      $('eventoHomeRepeticao')
        .value,

    repeticao_config:
      obterRepeticaoConfigHome()
  };
}

/* =========================================================
   SALVAR EVENTO
   ========================================================= */

async function salvarEventoHome(){

  homeLimparAvisoEvento();

  var evento;

  try {

    evento =
      montarEventoHome();

  } catch(e){

    homeMostrarAvisoEvento(
      e.message,
      true
    );

    return;
  }

  var botao =
    $('btnSalvarEventoHome');

  botao.disabled = true;
  botao.textContent =
    'Salvando...';

  try {

    var resposta =
      await apiEventosHome(
        '/salvar',
        'POST',
        evento
      );

    if (!resposta.dados.ok){

      throw new Error(
        resposta.dados.erro ||
        'Não foi possível salvar o evento.'
      );
    }

    var eventoSalvo =
      resposta.dados.evento;

    fecharEventoHome();

    if (eventoSalvo){

      var dataEvento =
        new Date(
          eventoSalvo.inicio
        );

      if (
        !Number.isNaN(
          dataEvento.getTime()
        )
      ){

        homeDataSelecionada =
          new Date(
            dataEvento.getFullYear(),
            dataEvento.getMonth(),
            dataEvento.getDate()
          );

        homeMesExibido =
          new Date(
            dataEvento.getFullYear(),
            dataEvento.getMonth(),
            1
          );
      }
    }

    await carregarEventosHome();

    if (
      typeof toast === 'function'
    ){

      toast(
        resposta.dados.criado
          ? 'Evento criado.'
          : 'Evento atualizado.',
        false
      );
    }

  } catch(e){

    homeMostrarAvisoEvento(
      e.message,
      true
    );

  } finally {

    botao.disabled = false;

    botao.textContent =
      'Salvar evento';
  }
}

/* =========================================================
   EXCLUIR EVENTO
   ========================================================= */

async function excluirEventoHome(){

  var eventoId =
    $('eventoHomeId').value;

  if (!eventoId){
    return;
  }

  var evento =
    eventoHomePorId(
      eventoId
    );

  var nomeEvento =
    evento &&
    evento.titulo
      ? evento.titulo
      : 'este evento';

  if (
    !confirm(
      'Excluir o evento "' +
      nomeEvento +
      '"?'
    )
  ){
    return;
  }

  var botao =
    $('btnExcluirEventoHome');

  botao.disabled = true;

  botao.textContent =
    'Excluindo...';

  try {

    var resposta =
      await apiEventosHome(
        '/excluir',
        'POST',
        {
          id: eventoId
        }
      );

    if (!resposta.dados.ok){

      throw new Error(
        resposta.dados.erro ||
        'Não foi possível excluir o evento.'
      );
    }

    fecharEventoHome();

    await carregarEventosHome();

    if (
      typeof toast === 'function'
    ){

      toast(
        'Evento excluído.',
        false
      );
    }

  } catch(e){

    homeMostrarAvisoEvento(
      e.message,
      true
    );

  } finally {

    botao.disabled = false;

    botao.textContent =
      'Excluir evento';
  }
}

/* =========================================================
   BOTÕES SALVAR E EXCLUIR
   ========================================================= */

$('btnSalvarEventoHome')
  .addEventListener(
    'click',
    salvarEventoHome
  );

$('btnExcluirEventoHome')
  .addEventListener(
    'click',
    excluirEventoHome
  );

/* =========================================================
   TECLADO DA JANELA DE EVENTO
   ========================================================= */

document.addEventListener(
  'keydown',
  function(e){

    var janela =
      $('modalEventoHome');

    if (
      !janela ||
      janela.classList.contains(
        'oculto'
      )
    ){
      return;
    }

    if (e.key === 'Escape'){

      fecharEventoHome();

      return;
    }

    if (
      e.key === 'Enter' &&
      (
        e.ctrlKey ||
        e.metaKey
      )
    ){

      e.preventDefault();

      salvarEventoHome();
    }
  }
);

/* ===== HOME GERAL - PARTE 1D - FIM ===== */
/* ===== HOME GERAL - PARTE 1E: HOME INICIAL INDEPENDENTE ===== */

var homeVisivel = false;

/* =========================================================
   MOSTRAR OU ESCONDER A NAVEGAÇÃO DOS AMBIENTES
   ========================================================= */

function alternarNavegacaoHome(homeAberta){

  document.body.classList.toggle(
    'home-aberta',
    homeAberta
  );

  var nav =
    document.querySelector('nav');

  if (nav){
    nav.classList.toggle(
      'oculto',
      homeAberta
    );
  }

  /*
    Esconde também seletores de ambiente que ficam
    fora da Home. A própria Home já tem os três botões.
  */
  document
    .querySelectorAll(
      '#seletorAmbiente, .amb-lateral, .btn-semproj'
    )
    .forEach(function(elemento){

      elemento.classList.toggle(
        'oculto-home',
        homeAberta
      );

    });
}

/* =========================================================
   ESCONDER HOME
   ========================================================= */

function esconderHomeGeral(){

  homeVisivel = false;

  var home =
    $('view-home');

  if (home){
    home.classList.add('oculto');
  }

  alternarNavegacaoHome(false);
}

/* =========================================================
   ABRIR HOME GERAL
   ========================================================= */

function abrirHomeGeral(){

  var home =
    $('view-home');

  if (!home){
    return;
  }

  homeVisivel = true;

  [
    'hoje',
    'entrada',
    'projetos',
    'ia',
    'revisao',
    'espaco'
  ].forEach(function(nome){

    var tela =
      $('view-' + nome);

    if (tela){
      tela.classList.add('oculto');
    }

  });

  home.classList.remove('oculto');

  alternarNavegacaoHome(true);

  iniciarHome();
  atualizarCabecalhoHome();

  window.scrollTo(0, 0);
}

/* =========================================================
   ENTRAR EM UM AMBIENTE
   ========================================================= */

function abrirAmbientePelaHome(tipo){

  if (
    tipo !== 'pessoal' &&
    tipo !== 'profissional' &&
    tipo !== 'compartilhado'
  ){
    return;
  }

  esconderHomeGeral();

  if (
    typeof trocarAmbiente === 'function'
  ){
    trocarAmbiente(tipo);
    return;
  }

  ambiente = tipo;

  if (
    typeof renderizar === 'function'
  ){
    renderizar();
  }

  if (
    typeof trocarTela === 'function'
  ){
    trocarTela(
      tipo === 'compartilhado'
        ? 'espaco'
        : 'hoje'
    );
  }
}

/* =========================================================
   ABRIR HOME APÓS LOGIN
   ========================================================= */

if (
  typeof abrirApp === 'function'
){

  var abrirAppAntesHome =
    abrirApp;

  abrirApp = function(
    usuarioLogado
  ){

    abrirAppAntesHome(
      usuarioLogado
    );

    setTimeout(
      abrirHomeGeral,
      0
    );
  };
}

/* ===== HOME GERAL - PARTE 1E - FIM ===== */
  /* ===== HOME GERAL - PARTE 1F: NAVEGAÇÃO LIMPA ===== */
  function limparBotoesAntigosHome(){
    var botaoHome = $('navHomeGeral');
    if (botaoHome){
      botaoHome.remove();
    }
    var botaoInicio = $('navInicioComp');
    if (botaoInicio){
      botaoInicio.remove();
    }
    document
      .querySelectorAll('nav button[data-view="home"]')
      .forEach(function(botao){
        botao.remove();
      });
  }

  function instalarRetornoPeloLogo(){
    var logo = document.querySelector('.lateral-logo');
    if (
      !logo ||
      logo.getAttribute('data-home-ligada') === '1'
    ){
      return;
    }
    logo.setAttribute('data-home-ligada', '1');
    logo.setAttribute('role', 'button');
    logo.setAttribute('tabindex', '0');
    logo.title = 'Voltar à Home';
    logo.addEventListener('click', abrirHomeGeral);
    logo.addEventListener('keydown', function(e){
      if (e.key === 'Enter' || e.key === ' '){
        e.preventDefault();
        abrirHomeGeral();
      }
    });
  }

  function criarBotoesVoltarHome(){
    if ($('btnVoltarHome')){
      return;
    }
    /* barra lateral (computador) */
    var logo = document.querySelector('.lateral-logo');
    if (logo){
      var botaoLateral = document.createElement('button');
      botaoLateral.id = 'btnVoltarHome';
      botaoLateral.type = 'button';
      botaoLateral.title = 'Voltar à Home';
      botaoLateral.innerHTML = '<span aria-hidden="true">‹</span> Voltar para a Home';
      botaoLateral.addEventListener('click', abrirHomeGeral);
      logo.insertAdjacentElement('afterend', botaoLateral);
    }
    /* cabeçalho (celular) */
    var marca = document.querySelector('header .marca');
    if (marca){
      var botaoTopo = document.createElement('button');
      botaoTopo.id = 'btnVoltarHomeTopo';
      botaoTopo.type = 'button';
      botaoTopo.className = 'btn-voltar-home-topo';
      botaoTopo.title = 'Voltar à Home';
      botaoTopo.textContent = '‹ Home';
      botaoTopo.addEventListener('click', abrirHomeGeral);
      marca.insertBefore(botaoTopo, marca.firstChild);
    }
  }

  limparBotoesAntigosHome();
  instalarRetornoPeloLogo();
  criarBotoesVoltarHome();
  /* ===== HOME GERAL - PARTE 1F - FIM ===== */
 /* ===== SINCRONIZAÇÃO COM A NUVEM (mescla em vez de sobrescrever) ===== */
var URL_DADOS = URL_CONTA + '/dados';
var timerSync = null;
var syncOcupado = false;
var syncDeNovo = false;
var versaoLocal = 0;
var LISTAS_SYNC = ['itens', 'projetos'];
var fotoSync = { itens: {}, projetos: {} };
 
function tokenAtual(){
  return localStorage.getItem('nowfind_token');
}
function statusSync(txt){
  var s = $('statusSync');
  if (s) s.textContent = txt;
}
function chavePendente(){
  return chaveDados() + '_pendente';
}
/* versão da nuvem que este aparelho já conhece */
function chaveBase(){
  return chaveDados() + '_base';
}
 
/* ---------- controle do que mudou neste aparelho ---------- */
function semMarca(reg){
  var copia = {};
  Object.keys(reg).forEach(function(k){
    if (k !== '_m') copia[k] = reg[k];
  });
  return JSON.stringify(copia);
}
/* guarda um retrato dos dados para comparar na próxima gravação */
function fotografarDados(){
  LISTAS_SYNC.forEach(function(nome){
    var mapa = {};
    (dados[nome] || []).forEach(function(reg){
      if (reg && reg.id) mapa[reg.id] = semMarca(reg);
    });
    fotoSync[nome] = mapa;
  });
}
/* carimba o que foi alterado e anota o que foi excluído */
function marcarMudancas(){
  var quando = agora();
  dados.excluidos = dados.excluidos || {};
  LISTAS_SYNC.forEach(function(nome){
    var antes = fotoSync[nome] || {};
    var vivos = {};
    (dados[nome] || []).forEach(function(reg){
      if (!reg || !reg.id) return;
      vivos[reg.id] = true;
      if (antes[reg.id] !== semMarca(reg)) reg._m = quando;
      delete dados.excluidos[nome + ':' + reg.id];
    });
    Object.keys(antes).forEach(function(id){
      if (!vivos[id]) dados.excluidos[nome + ':' + id] = quando;
    });
  });
  dados._salvoEm = quando;
}
 
/* ---------- mescla dos dados de dois aparelhos ---------- */
function dataRegistro(reg){
  return String((reg && (reg._m || reg.atualizadoEm || reg.criadoEm)) || '');
}
function mesclarDados(local, remoto){
  local = local || {};
  remoto = remoto || {};
  var localMaisNovo =
    String(local._salvoEm || '') >= String(remoto._salvoEm || '');
  var fundo = localMaisNovo ? remoto : local;
  var topo = localMaisNovo ? local : remoto;
  var final = {};
  Object.keys(fundo).forEach(function(k){ final[k] = fundo[k]; });
  Object.keys(topo).forEach(function(k){ final[k] = topo[k]; });
 
  /* exclusões conhecidas pelos dois lados */
  var exc = {};
  [remoto.excluidos, local.excluidos].forEach(function(mapa){
    Object.keys(mapa || {}).forEach(function(k){
      if (!exc[k] || mapa[k] > exc[k]) exc[k] = mapa[k];
    });
  });
  var limite = new Date(Date.now() - 180 * 86400000).toISOString();
  Object.keys(exc).forEach(function(k){
    if (exc[k] < limite) delete exc[k];
  });
 
  LISTAS_SYNC.forEach(function(nome){
    var doRemoto = {};
    (remoto[nome] || []).forEach(function(reg){
      if (reg && reg.id) doRemoto[reg.id] = reg;
    });
    var usados = {};
    var lista = [];
    (local[nome] || []).forEach(function(reg){
      if (!reg || !reg.id) return;
      usados[reg.id] = true;
      var outro = doRemoto[reg.id];
      lista.push(
        outro && dataRegistro(outro) > dataRegistro(reg) ? outro : reg
      );
    });
    var novos = (remoto[nome] || []).filter(function(reg){
      return reg && reg.id && !usados[reg.id];
    });
    final[nome] = novos.concat(lista).filter(function(reg){
      var apagadoEm = exc[nome + ':' + reg.id];
      return !(apagadoEm && apagadoEm >= dataRegistro(reg));
    });
  });
 
  final.excluidos = exc;
  var revisoes = [local.ultimaRevisao, remoto.ultimaRevisao]
    .filter(function(x){ return x; })
    .sort();
  final.ultimaRevisao = revisoes.length ? revisoes[revisoes.length - 1] : null;
  return final;
}
 
/* aplica neste aparelho o que veio da nuvem */
function receberDaNuvem(texto, quando, mesclar){
  var remoto = null;
  try { remoto = texto ? JSON.parse(texto) : null; } catch(e){ remoto = null; }
  if (remoto && typeof remoto === 'object'){
    var atual = localStorage.getItem(chaveDados());
    if (atual && atual !== texto){
      localStorage.setItem(chaveDados() + '_backup', atual);
    }
    var final = mesclar ? mesclarDados(dados, remoto) : remoto;
    localStorage.setItem(chaveDados(), JSON.stringify(final));
    carregarDados();
    renderizar();
  }
  if (quando) localStorage.setItem(chaveBase(), quando);
  else localStorage.removeItem(chaveBase());
}
 
async function enviarParaNuvem(){
  var token = tokenAtual();
  if (!token || !usuario) return;
  if (syncOcupado){ syncDeNovo = true; return; }
  syncOcupado = true;
  try {
    statusSync('☁️ Salvando...');
    for (var tentativa = 0; tentativa < 4; tentativa++){
      var versaoEnviada = versaoLocal;
      var r = await fetch(URL_DADOS, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + token
        },
        body: JSON.stringify({
          conteudo: JSON.stringify(dados),
          base: localStorage.getItem(chaveBase()) || null
        })
      });
      var j = {};
      try { j = await r.json(); } catch(e){}
      if (r.ok && j.ok){
        localStorage.setItem(chaveBase(), j.atualizado_em);
        if (versaoLocal === versaoEnviada){
          localStorage.removeItem(chavePendente());
        } else {
          syncDeNovo = true;
        }
        statusSync('☁️ Sincronizado');
        return;
      }
      /* outro aparelho salvou antes: junta os dois e tenta de novo */
      if (r.status === 409 && j.conflito){
        receberDaNuvem(j.conteudo, j.atualizado_em, true);
        continue;
      }
      if (r.status === 401){
        statusSync('⚠️ Sessão expirada. Entre novamente.');
        return;
      }
      statusSync('⚠️ Não sincronizado: ' + (j.erro || ('erro ' + r.status)));
      return;
    }
    statusSync('⚠️ Não sincronizado. Nova tentativa em instantes.');
    syncDeNovo = true;
  } catch(e){
    statusSync('⚠️ Sem conexão. Salvo neste aparelho.');
  } finally {
    syncOcupado = false;
    if (syncDeNovo){
      syncDeNovo = false;
      clearTimeout(timerSync);
      timerSync = setTimeout(enviarParaNuvem, 3000);
    }
  }
}
 
/* toda gravação vai para a nuvem 1,5 s depois */
var salvarDadosSyncBase = salvarDados;
salvarDados = function(){
  if (usuario) marcarMudancas();
  salvarDadosSyncBase();
  if (!usuario) return;
  fotografarDados();
  versaoLocal++;
  localStorage.setItem(chavePendente(), '1');
  clearTimeout(timerSync);
  timerSync = setTimeout(enviarParaNuvem, 1500);
};
 
/* sempre que os dados são lidos, atualiza o retrato */
var carregarDadosSyncBase = carregarDados;
carregarDados = function(){
  carregarDadosSyncBase();
  fotografarDados();
};
 
async function sincronizarAoAbrir(){
  var token = tokenAtual();
  if (!token || !usuario || syncOcupado) return;
  syncOcupado = true;
  var enviarDepois = false;
  try {
    statusSync('☁️ Sincronizando...');
    var r = await fetch(URL_DADOS, {
      headers: { 'Authorization': 'Bearer ' + token }
    });
    var j = {};
    try { j = await r.json(); } catch(e){}
    if (!r.ok || !j.ok){
      statusSync(
        r.status === 401
          ? '⚠️ Sessão expirada. Entre novamente.'
          : '⚠️ Não sincronizado'
      );
      return;
    }
    var pendente = !!localStorage.getItem(chavePendente());
    /* nuvem vazia: o primeiro aparelho com dados vira a base */
    if (!j.conteudo){
      localStorage.removeItem(chaveBase());
      if ((dados.itens || []).length || (dados.projetos || []).length){
        enviarDepois = true;
      } else {
        statusSync('☁️ Nada para sincronizar ainda');
      }
      return;
    }
    /* a nuvem não mudou desde a última vez */
    if (j.atualizado_em === localStorage.getItem(chaveBase())){
      if (pendente) enviarDepois = true;
      else statusSync('☁️ Sincronizado');
      return;
    }
    /* a nuvem mudou: sem alteração local, recebe; com alteração local, junta */
    receberDaNuvem(j.conteudo, j.atualizado_em, pendente);
    if (pendente) enviarDepois = true;
    else statusSync('☁️ Sincronizado');
  } catch(e){
    statusSync('⚠️ Sem conexão. Usando dados deste aparelho.');
  } finally {
    syncOcupado = false;
    if (enviarDepois || syncDeNovo){
      syncDeNovo = false;
      enviarParaNuvem();
    }
  }
}
 
var abrirAppBase = abrirApp;
abrirApp = function(u){
  abrirAppBase(u);
  sincronizarAoAbrir();
};
/* ao voltar para o app, busca o que mudou no outro aparelho */
document.addEventListener('visibilitychange', function(){
  if (document.visibilityState === 'visible' && usuario) sincronizarAoAbrir();
});
/* com o app aberto, confere a nuvem a cada minuto */
setInterval(function(){
  if (document.visibilityState === 'visible' && usuario) sincronizarAoAbrir();
}, 60000);
  /* ===== SINCRONIZAÇÃO COM A NUVEM - FIM ===== */
document.querySelectorAll('.segmento').forEach(function(seg){
  seg.querySelectorAll('button').forEach(function(b){
    b.addEventListener('click', function(){ definirSegmento(seg.id, b.getAttribute('data-v')); });
  });
});

$('btnTroca').addEventListener('click', trocarModo);
$('btnAuth').addEventListener('click', autenticar);
$('inSenha').addEventListener('keydown', function(e){ if (e.key === 'Enter') autenticar(); });

$('capTexto').addEventListener('click', function(){ abrirCaptura(); });
  $('btnOrganizarIA').addEventListener(
  'click',
  organizarComIA
);

  $('capAudio').addEventListener(
  'click',
  abrirAudio
);
$('capArquivo').addEventListener(
  'click',
  function(){
    $('capArquivoInput').click();
  }
);

$('capArquivoInput').addEventListener(
  'change',
  function(){
    organizarArquivoComIA(this.files[0]);
    this.value = '';
  }
);

$('btnGravarAudio').addEventListener(
  'click',
  iniciarAudio
);

$('btnPararAudio').addEventListener(
  'click',
  pararAudio
);

$('btnFecharAudio').addEventListener(
  'click',
  fecharAudio
);
$('btnSalvarAudio').addEventListener(
  'click',
  salvarAudio
);
$('btnOrganizarAudioIA').addEventListener(
  'click',
  organizarAudioComIA
);

$('btnMais').addEventListener('click', function(){ abrirCaptura(); });
$('btnFecharCaptura').addEventListener('click', function(){ esconder('modalCaptura'); });
$('btnSalvarCaptura').addEventListener('click', salvarCaptura);
$('btnExcluirItem').addEventListener('click', excluirItem);
$('capProjeto').addEventListener('change', function(){
  var p = acharProjeto(this.value);
  if (p) definirSegmento('capTipo', p.tipo);
});

document.querySelectorAll('.em-breve').forEach(function(b){
  b.addEventListener('click', function(){ alert('Disponível nas próximas etapas.'); });
});

document.querySelectorAll('nav [data-view]').forEach(function(b){
  b.addEventListener('click', function(){ trocarTela(b.getAttribute('data-view')); });
});

document.querySelectorAll('#filtros button').forEach(function(b){
  b.addEventListener('click', function(){
    filtroTipo = b.getAttribute('data-f');
    document.querySelectorAll('#filtros button').forEach(function(x){ x.classList.toggle('sel', x === b); });
    renderizar();
  });
});

$('btnRevisar').addEventListener('click', function(){ renderRevisao(); trocarTela('revisao'); });
$('btnVoltarRevisao').addEventListener('click', function(){ trocarTela('hoje'); });
$('btnConcluirRevisao').addEventListener('click', concluirRevisao);

$('btnNovoProjeto').addEventListener('click', function(){ abrirFormProjeto(); });
$('btnFecharProjeto').addEventListener('click', function(){ esconder('modalProjeto'); });
$('btnSalvarProjeto').addEventListener('click', salvarProjeto);
$('btnFecharDetalhe').addEventListener('click', function(){ projetoAberto = null; esconder('modalDetalhe'); });
$('btnNovaTarefa').addEventListener('click', function(){ abrirCaptura(null, projetoAberto); });
$('btnEditarProjeto').addEventListener('click', function(){ abrirFormProjeto(projetoAberto); });
$('btnExcluirProjeto').addEventListener('click', function(){ excluirProjeto(projetoAberto); });
$('arqInput').addEventListener('change', function(){ adicionarArquivos(this.files); });
$('inputArquivosTarefa').addEventListener(
  'change',
  function(){

    adicionarArquivosTarefa(
      this.files
    );

  }
);

$('btnAvatar').addEventListener('click', function(){ mostrar('modalPerfil'); });
$('btnFecharPerfil').addEventListener('click', function(){ esconder('modalPerfil'); });
$('btnSair').addEventListener('click', sairDaConta);

/* INÍCIO */
    /* ===== AJUSTES 21 - NAVEGAÇÃO FINAL ===== */
  (function(){
    /* remove versões anteriores e o botão de configuração flutuante */
    ['btnVoltarHome','btnVoltarHomeTopo','btnConfigGlobal'].forEach(function(id){
      var antigo = $(id);
      if (antigo) antigo.remove();
    });
    /* logo da barra continua voltando ao Início */
    var logo = document.querySelector('nav .lateral-logo');
    if (logo){
      logo.title = 'Voltar ao Início';
      var botaoLateral = document.createElement('button');
      botaoLateral.id = 'btnVoltarHome';
      botaoLateral.type = 'button';
      botaoLateral.title = 'Voltar ao Início';
      botaoLateral.innerHTML =
        '<span class="voltar-ico">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true">' +
            '<path d="M19 12H5M11 6l-6 6 6 6"></path>' +
          '</svg>' +
        '</span>' +
        '<span class="voltar-rot">Voltar ao Início</span>';
      botaoLateral.addEventListener('click', abrirHomeGeral);
      logo.insertAdjacentElement('afterend', botaoLateral);
      /* ordem da barra: logo, Voltar ao Início, menu, Tarefas sem projeto */
      logo.style.order = '-2';
      botaoLateral.style.order = '-1';
    }
    var semProjeto = document.querySelector('nav .btn-semproj.semproj-lat');
    if (semProjeto){
      semProjeto.style.order = '0';
    }
    /* celular: botão no cabeçalho */
    var marca = document.querySelector('header .marca');
    if (marca){
      var botaoTopo = document.createElement('button');
      botaoTopo.id = 'btnVoltarHomeTopo';
      botaoTopo.type = 'button';
      botaoTopo.className = 'btn-voltar-home-topo';
      botaoTopo.title = 'Voltar ao Início';
      botaoTopo.textContent = '‹ Início';
      botaoTopo.addEventListener('click', abrirHomeGeral);
      marca.insertBefore(botaoTopo, marca.firstChild);
    }
  })();
  /* ===== AJUSTES 21 - FIM ===== */
    /* ===== LEMBRETES - VERIFICADOR ===== */
  (function(){
    var CHAVE_VISTOS = 'nowfind_lembretes_vistos';
    var cacheEventos = [];
    var vistos = {};
    var adiados = {};
    try {
      vistos = JSON.parse(localStorage.getItem(CHAVE_VISTOS) || '{}') || {};
    } catch(e){
      vistos = {};
    }

    function salvarVistos(){
      var limite = Date.now() - 3 * 86400000;
      Object.keys(vistos).forEach(function(k){
        if (vistos[k] < limite) delete vistos[k];
      });
      try {
        localStorage.setItem(CHAVE_VISTOS, JSON.stringify(vistos));
      } catch(e){}
    }

    function textoFaltam(min){
      if (min < 60) return min + ' min';
      if (min < 1440){
        var h = Math.floor(min / 60);
        var m = min % 60;
        return h + ' h' + (m ? ' ' + m + ' min' : '');
      }
      var d = Math.round(min / 1440);
      return d + (d === 1 ? ' dia' : ' dias');
    }

    function listaEventos(){
      var mapa = {};
      var fontes = [cacheEventos];
      if (typeof homeEventos !== 'undefined' && homeEventos){
        fontes.push(homeEventos);
      }
      fontes.forEach(function(lista){
        lista.forEach(function(ev){
          if (ev && ev.id){
            mapa[ev.id + '|' + ev.inicio] = ev;
          }
        });
      });
      return Object.keys(mapa).map(function(k){
        return mapa[k];
      });
    }

    function removerCartao(card){
      if (card && card.parentNode){
        card.parentNode.removeChild(card);
      }
    }

    function criarBotao(texto, principal, aoClicar){
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = texto;
      if (principal) b.className = 'principal';
      b.addEventListener('click', aoClicar);
      return b;
    }

    function mostrarLembrete(ev, chave){
      var area = $('homeLembretes');
      if (!area) return;
      var jaNaTela = false;
      Array.prototype.forEach.call(area.children, function(c){
        if (c.getAttribute('data-chave') === chave) jaNaTela = true;
      });
      if (jaNaTela) return;

      vistos[chave] = Date.now();
      salvarVistos();

      var inicio = new Date(ev.inicio);
      var minutos = Math.round((inicio.getTime() - Date.now()) / 60000);
      var hora = inicio.toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit'
      });
      var diaInteiro = Boolean(Number(ev.dia_inteiro));
      var quando;
      if (diaInteiro){
        quando = 'Dia inteiro';
      } else if (minutos > 0){
        quando = 'Às ' + hora + ' · em ' + textoFaltam(minutos);
      } else {
        quando = 'Começou às ' + hora;
      }
      if (ev.local) quando += ' · ' + ev.local;

      var profissional = ev.tipo === 'profissional';
      var card = document.createElement('div');
      card.className = 'home-lembrete ' +
        (profissional ? 'profissional' : 'pessoal');
      card.setAttribute('role', 'alert');
      card.setAttribute('data-chave', chave);

      var topo = document.createElement('div');
      topo.className = 'home-lembrete-topo';
      var rotulo = document.createElement('small');
      rotulo.textContent = 'LEMBRETE · ' +
        (profissional ? 'PROFISSIONAL' : 'PESSOAL');
      var fechar = document.createElement('button');
      fechar.type = 'button';
      fechar.setAttribute('aria-label', 'Fechar lembrete');
      fechar.textContent = '×';
      fechar.addEventListener('click', function(){
        removerCartao(card);
      });
      topo.appendChild(rotulo);
      topo.appendChild(fechar);

      var titulo = document.createElement('h3');
      titulo.textContent = ev.titulo || 'Evento';
      var texto = document.createElement('p');
      texto.textContent = quando;

      var acoes = document.createElement('div');
      acoes.className = 'home-lembrete-acoes';
      acoes.appendChild(criarBotao('Ok', true, function(){
        removerCartao(card);
      }));
      acoes.appendChild(criarBotao('Adiar 5 min', false, function(){
        adiados[chave] = Date.now() + 5 * 60000;
        removerCartao(card);
      }));
      acoes.appendChild(criarBotao('Abrir', false, function(){
        if (
          typeof homeEventos !== 'undefined' &&
          typeof eventoHomePorId === 'function' &&
          !eventoHomePorId(ev.id)
        ){
          homeEventos.push(ev);
        }
        if (typeof abrirEditarEventoHome === 'function'){
          abrirEditarEventoHome(ev.id);
        }
        removerCartao(card);
      }));

      card.appendChild(topo);
      card.appendChild(titulo);
      card.appendChild(texto);
      card.appendChild(acoes);
      area.appendChild(card);

      try {
        if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
      } catch(e){}
      try {
        if (
          'Notification' in window &&
          Notification.permission === 'granted'
        ){
          new Notification(ev.titulo || 'Lembrete', { body: quando });
        }
      } catch(e){}
    }

    function verificar(){
      var agora = Date.now();
      listaEventos().forEach(function(ev){
        if (
          ev.lembrete_minutos === null ||
          ev.lembrete_minutos === undefined ||
          ev.lembrete_minutos === ''
        ){
          return;
        }
        var inicio = new Date(ev.inicio).getTime();
        var fim = new Date(ev.fim).getTime();
        var antes = Number(ev.lembrete_minutos);
        if (isNaN(inicio) || isNaN(antes)) return;
        if (isNaN(fim) || fim < inicio) fim = inicio;
        var chave = ev.id + '|' + ev.inicio + '|' + antes;
        var disparo = inicio - antes * 60000;

        if (adiados[chave]){
          if (agora >= adiados[chave] && agora < fim){
            delete adiados[chave];
            mostrarLembrete(ev, chave);
          }
          return;
        }
        if (vistos[chave]) return;
        if (agora >= disparo && agora < fim){
          mostrarLembrete(ev, chave);
        }
      });
    }

    async function carregar(){
      if (
        !tokenAtual() ||
        typeof usuario === 'undefined' ||
        !usuario
      ){
        return;
      }
      var de = new Date(Date.now() - 12 * 3600000);
      var ate = new Date(Date.now() + 35 * 86400000);
      try {
        var r = await apiEventosHome(
          '?inicio=' + encodeURIComponent(de.toISOString()) +
          '&fim=' + encodeURIComponent(ate.toISOString()),
          'GET'
        );
        if (r.dados && r.dados.ok){
          cacheEventos = r.dados.eventos || [];
        }
      } catch(e){}
      verificar();
    }

    /* depois de salvar ou carregar eventos na Início, verifica na hora */
    var carregarEventosHomeBase = carregarEventosHome;
    carregarEventosHome = async function(){
      await carregarEventosHomeBase.apply(this, arguments);
      verificar();
    };

    setInterval(verificar, 15000);
    setInterval(carregar, 120000);
    document.addEventListener('visibilitychange', function(){
      if (!document.hidden) carregar();
    });
    setTimeout(carregar, 2500);
  })();
  /* ===== LEMBRETES - FIM ===== */
    /* ===== SERVICE WORKER ===== */
  if ('serviceWorker' in navigator){
    navigator.serviceWorker.register('/sw.js').catch(function(){});
  }
  /* ===== SERVICE WORKER - FIM ===== */
      /* ===== AJUSTES 22 - BARRA SUPERIOR ===== */
  (function(){
    if (!document.getElementById('barraApp')){
      var barra = document.createElement('div');
      barra.id = 'barraApp';
      barra.innerHTML =
        '<span class="barra-logo">N</span>' +
        '<span class="barra-nome">NowFind</span>' +
        '<span class="barra-frase">Tire da cabeça. Coloque em movimento.</span>';
      document.body.appendChild(barra);
    }

    function ajustarTopo(){
      var home = document.getElementById('view-home');
      var naHome = Boolean(home && home.offsetParent !== null);
      if (document.body.classList.contains('na-home') !== naHome) document.body.classList.toggle('na-home', naHome);

      var botoes = Array.prototype.slice.call(
        document.querySelectorAll('header button')
      ).filter(function(b){
        return !b.classList.contains('avatar') &&
          b.id !== 'btnVoltarHomeTopo' &&
          !b.closest('.marca');
      });

      var achou = false;
      botoes.forEach(function(b){
        var rotulo = (b.textContent || '') + ' ' +
          (b.title || '') + ' ' +
          (b.getAttribute('aria-label') || '');
        if (rotulo.indexOf('⚙') > -1 || /config/i.test(rotulo)){
          if (!b.classList.contains('btn-cfg-topo')) b.classList.add('btn-cfg-topo');
          achou = true;
        }
      });
      if (!achou){
        botoes.forEach(function(b){
          if (!b.classList.contains('btn-cfg-topo')) b.classList.add('btn-cfg-topo');
        });
      }
    }

    ajustarTopo();
    setInterval(ajustarTopo, 400);
  })();
  /* ===== AJUSTES 22 - FIM ===== */
      /* ===== AJUSTES 24 - BARRA PRETA FOSCA ===== */
  (function(){
    var barra = document.getElementById('barraApp');
    if (!barra) return;
    barra.innerHTML =
      '<span class="barra-logo">N</span>' +
      '<span class="barra-nome">NowFind</span>' +
      '<span class="barra-sep"></span>' +
      '<button type="button" class="barra-inicio" id="barraInicio" title="Voltar ao Início" aria-label="Início">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true">' +
          '<path d="M3 11.5 12 4l9 7.5"></path>' +
          '<path d="M5 10v9a1 1 0 0 0 1 1h4v-5h4v5h4a1 1 0 0 0 1-1v-9"></path>' +
        '</svg>' +
        '<span>Início</span>' +
      '</button>' +
      '<span class="barra-frase">Tire da cabeça. Coloque em movimento.</span>';
    var botao = document.getElementById('barraInicio');
    if (botao){
      botao.addEventListener('click', function(){
        if (typeof abrirHomeGeral === 'function') abrirHomeGeral();
      });
    }
    var meta = document.querySelector('meta[name="theme-color"]');
    if (!meta){
      meta = document.createElement('meta');
      meta.setAttribute('name', 'theme-color');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', '#153A4C');
  })();
  /* ===== AJUSTES 24 - FIM ===== */
      /* ===== AJUSTES 25 - TEMA PRÓPRIO DO INÍCIO ===== */
  (function(){
    var telaHome = document.getElementById('view-home');
    if (!telaHome) return;

    function inicioAberto(){
      return !telaHome.classList.contains('oculto');
    }

    /* o Início passa a ter uma configuração própria, chamada "home" */
    var ambienteAtualBase = ambienteAtual;
    ambienteAtual = function(){
      return inicioAberto() ? 'home' : ambienteAtualBase();
    };

    var aplicarConfigBase = aplicarConfig;
    aplicarConfig = function(){
      var noInicio = inicioAberto();
      if (noInicio){
        dados.configs = dados.configs || {};
        if (!dados.configs.home){
          dados.configs.home = {
            acento: 'noite',
            tema: 'noite',
            estilo: 'cartao',
            acabamento: 'liso',
            fonte: 'padrao'
          };
        }
      }
      aplicarConfigBase();
      /* aplicarConfig reescreve body.className: devolve a marca do Início */
      if (document.body.classList.contains('home-aberta') !== noInicio) document.body.classList.toggle('home-aberta', noInicio);
      if (document.body.classList.contains('na-home') !== noInicio) document.body.classList.toggle('na-home', noInicio);
      /* barra do app instalado continua preta */
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', '#153A4C');
    };

    /* ao entrar ou sair do Início, aplica o tema certo */
    var ultimo = inicioAberto();
    new MutationObserver(function(){
      var agora = inicioAberto();
      if (agora === ultimo) return;
      ultimo = agora;
      aplicarConfig();
    }).observe(telaHome, { attributes: true, attributeFilter: ['class'] });
  })();
  /* ===== AJUSTES 25 - FIM ===== */
      /* ===== AJUSTES 26 - CORES DOS BOTÕES DE AMBIENTE ===== */
  (function(){
    var telaHome = document.getElementById('view-home');
    if (!telaHome) return;

    var ACENTO_PADRAO = {
      pessoal: 'azul',
      profissional: 'azul',
      compartilhado: 'amarelo'
    };

    function corEscolhida(amb){
      var cfg = dados.configs && dados.configs[amb];
      if (!cfg || !cfg.acento) return null;
      var escolheu = cfg.acentoEscolhido ||
        cfg.acento !== ACENTO_PADRAO[amb];
      if (!escolheu) return null;
      return PALETA[cfg.acento] || null;
    }

    function pintarBotoesAmbiente(){
      ['pessoal', 'profissional', 'compartilhado'].forEach(function(amb){
        var botao = telaHome.querySelector('.home-ambiente.' + amb);
        if (!botao) return;
        var icone = botao.querySelector('.home-amb-icone');
        var cor = corEscolhida(amb);
        if (!cor || !cor.a || !cor.b){
          /* sem escolha: volta ao visual padrão do CSS */
          botao.style.removeProperty('--azul');
          botao.style.removeProperty('border-color');
          if (icone){
            icone.style.removeProperty('background');
            icone.style.removeProperty('color');
          }
          return;
        }
        botao.style.setProperty('--azul', cor.a);
        botao.style.borderColor =
          'color-mix(in srgb, ' + cor.a + ' 45%, var(--borda))';
        if (icone){
          icone.style.background =
            'linear-gradient(135deg,' + cor.a + ',' + cor.b + ')';
          icone.style.color = textoSobre(cor.a, cor.b);
        }
      });
    }

    /* ao escolher uma cor num ambiente, marca como escolhida e repinta */
    var caixaAcento = document.getElementById('cfgAcento');
    if (caixaAcento){
      caixaAcento.addEventListener('click', function(e){
        var alvo = e.target.closest('button');
        if (!alvo) return;
        var amb = ambienteAtual();
        if (amb === 'home') return;
        dados.configs = dados.configs || {};
        if (dados.configs[amb]){
          dados.configs[amb].acentoEscolhido = true;
          salvarDados();
        }
        pintarBotoesAmbiente();
      });
    }

    /* ao restaurar o padrão do ambiente, volta a cor original */
    var botaoRestaurar = document.getElementById('btnRestaurarConfig');
    if (botaoRestaurar){
      botaoRestaurar.addEventListener('click', function(){
        setTimeout(pintarBotoesAmbiente, 0);
      });
    }

    /* ao abrir o Início ou depois de sincronizar */
    new MutationObserver(pintarBotoesAmbiente)
      .observe(telaHome, { attributes: true, attributeFilter: ['class'] });
    document.addEventListener('visibilitychange', function(){
      if (!document.hidden) setTimeout(pintarBotoesAmbiente, 600);
    });
    setTimeout(pintarBotoesAmbiente, 1200);
  })();
  /* ===== AJUSTES 26 - FIM ===== */
      /* ===== AJUSTES 27 - CHAT IA DA TELA INÍCIO ===== */
  (function(){
    var lista = document.getElementById('homeChatMensagens');
    if (
      !lista ||
      !document.getElementById('homeChatEntrada') ||
      !document.getElementById('btnEnviarChatHome')
    ){
      return;
    }

    /* remove ouvintes antigos, clonando os elementos */
    ['homeChatEntrada', 'btnEnviarChatHome', 'btnLimparChatHome']
      .forEach(function(id){
        var antigo = document.getElementById(id);
        if (antigo && antigo.parentNode){
          antigo.parentNode.replaceChild(antigo.cloneNode(true), antigo);
        }
      });
    var campo = document.getElementById('homeChatEntrada');
    var botao = document.getElementById('btnEnviarChatHome');
    var limpar = document.getElementById('btnLimparChatHome');

    var historico = [];
    var ocupado = false;

    function urlIA(){
      var base = String(
        typeof URL_EVENTOS_HOME !== 'undefined' ? URL_EVENTOS_HOME : ''
      );
      var i = base.indexOf('/api/conta');
      base = i >= 0 ? base.substring(0, i) : base.replace(/\/+$/, '');
      return base + '/api/conta/ia';
    }

    function nomeModelo(m){
      m = String(m || '').toLowerCase();
      if (m.indexOf('kimi') > -1) return 'KIMI K2.6';
      if (m.indexOf('gemma') > -1) return 'GEMMA 4';
      if (m.indexOf('llama') > -1) return 'LLAMA 3.3';
      return m.toUpperCase();
    }

function escreverTexto(alvo, texto){
  alvo.textContent = '';

  function adicionarComLinks(destino, conteudo, negrito){
    var partes = String(conteudo || '').split(
      /(https?:\/\/[^\s<>"']+)/g
    );

    partes.forEach(function(parte){
      if (!parte) return;

      if (/^https?:\/\//i.test(parte)){
        var url = parte.replace(/[.,;!?]+$/, '');

        try {
          var link = document.createElement('a');
          link.href = new URL(url).href;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          link.textContent = url;
          link.style.color = '#60a5fa';
          link.style.textDecoration = 'underline';
          link.style.overflowWrap = 'anywhere';

          destino.appendChild(link);

          if (url.length < parte.length){
            destino.appendChild(
              document.createTextNode(parte.slice(url.length))
            );
          }
        } catch(e){
          destino.appendChild(
            document.createTextNode(parte)
          );
        }
      } else if (negrito){
        var forte = document.createElement('strong');
        forte.textContent = parte;
        destino.appendChild(forte);
      } else {
        destino.appendChild(
          document.createTextNode(parte)
        );
      }
    });
  }

  String(texto || '').split('\n').forEach(function(linha){
    var l = linha.trim();
    var bloco = document.createElement('div');

    if (!l){
      bloco.className = 'chat-esp';
      alvo.appendChild(bloco);
      return;
    }

    var titulo = /^#{1,4}\s+/.test(l);
    l = l.replace(/^#{1,4}\s+/, '');

    if (/^[-•*]\s+/.test(l)){
      l = l.replace(/^[-•*]\s+/, '');
      bloco.className = 'chat-item';
    }

    l.split(/\*\*(.+?)\*\*/).forEach(function(parte, i){
      if (!parte) return;
      adicionarComLinks(bloco, parte, i % 2 === 1 || titulo);
    });

    alvo.appendChild(bloco);
  });
}
    function adicionar(papel, texto, modelo, erro){
      var msg = document.createElement('div');
      msg.className = 'chat-msg ' + (papel === 'usuario' ? 'usuario' : 'ia');
      var avatar = document.createElement('span');
      avatar.className = 'chat-avatar';
      avatar.textContent = papel === 'usuario'
        ? String(
            (typeof usuario !== 'undefined' && usuario && usuario.nome) || 'U'
          ).charAt(0).toUpperCase()
        : '';
      if (papel !== 'usuario') { avatar.classList.add('nf-robo', erro ? 'nf-robo-parado' : 'nf-robo-encontrei'); avatar.setAttribute('aria-hidden','true'); }
      var balao = document.createElement('div');
      balao.className = 'chat-balao' + (erro ? ' chat-erro' : '');
      escreverTexto(balao, texto);
      if (modelo){
        var rotulo = document.createElement('div');
        rotulo.className = 'chat-modelo';
        rotulo.textContent = nomeModelo(modelo);
        balao.appendChild(rotulo);
      }
      msg.appendChild(avatar);
      msg.appendChild(balao);
      lista.appendChild(msg);
      lista.scrollTop = lista.scrollHeight;
      return msg;
    }

    function adicionarPensando(){
      var msg = document.createElement('div');
      msg.className = 'chat-msg ia';
      var avatar = document.createElement('span');
      avatar.className = 'chat-avatar';
      avatar.classList.add('nf-robo','nf-robo-pensando');
      avatar.setAttribute('aria-hidden','true');
      var balao = document.createElement('div');
      balao.className = 'chat-balao chat-pensando';
      balao.innerHTML = '<span></span><span></span><span></span>';
      msg.appendChild(avatar);
      msg.appendChild(balao);
      lista.appendChild(msg);
      lista.scrollTop = lista.scrollHeight;
      return msg;
    }

    async function enviar(texto){
      texto = String(texto || '').trim();
      if (!texto || ocupado) return;
      if (typeof tokenAtual !== 'function' || !tokenAtual()){
        adicionar('ia', 'Entre na sua conta para usar a IA.', null, true);
        return;
      }
      ocupado = true;
      botao.disabled = true;
      campo.value = '';
      var anteriores = historico.slice(-10);
      adicionar('usuario', texto);
      historico.push({ papel: 'usuario', texto: texto });
      var pensando = adicionarPensando();
      try {
        var r = await fetch(urlIA() + '/chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + tokenAtual()
          },
          body: JSON.stringify({ mensagem: texto, historico: anteriores })
        });
        var d = {};
        try { d = await r.json(); } catch(e){}
        pensando.remove();
        if (!d.ok){
          adicionar(
            'ia',
            (d.erro || ('A IA não respondeu (código ' + r.status + ').')) +
              (d.detalhe ? '\n' + d.detalhe : ''),
            null,
            true
          );
        } else {
          adicionar('ia', d.resposta, d.modelo);
          historico.push({ papel: 'ia', texto: d.resposta });
        }
      } catch(e){
        pensando.remove();
        adicionar(
          'ia',
          'Não consegui falar com a IA. Verifique a internet e tente de novo.',
          null,
          true
        );
      } finally {
        ocupado = false;
        botao.disabled = false;
        campo.focus();
      }
    }

    botao.addEventListener('click', function(){
      enviar(campo.value);
    });

    campo.addEventListener('keydown', function(e){
      var computador = window.matchMedia('(pointer:fine)').matches;
      if (e.key === 'Enter' && !e.shiftKey && computador){
        e.preventDefault();
        enviar(campo.value);
      }
    });

    document.querySelectorAll('[data-home-prompt]').forEach(function(b){
      var novo = b.cloneNode(true);
      b.parentNode.replaceChild(novo, b);
      novo.addEventListener('click', function(){
        enviar(novo.getAttribute('data-home-prompt'));
      });
    });

    if (limpar){
      limpar.addEventListener('click', function(){
        historico = [];
        lista.textContent = '';
        adicionar('ia', 'Como posso ajudar a organizar seu dia?');
      });
    }
  })();
  /* ===== AJUSTES 27 - FIM ===== */
/* ===== AJUSTES 28 - BIBLIOTECA DE CONHECIMENTO ===== */
(function () {
  const botao = document.getElementById('btnAdicionarReferencia');
  if (!botao) return;

  function baseAPI() {
    let base = String(typeof URL_EVENTOS_HOME !== 'undefined' ? URL_EVENTOS_HOME : '');
    const i = base.indexOf('/api/conta');
    return i >= 0 ? base.substring(0, i) : base.replace(/\/+$/, '');
  }

  function token() {
    return typeof tokenAtual === 'function' ? tokenAtual() : '';
  }

  async function chamar(caminho, metodo, corpo) {
    const r = await fetch(baseAPI() + caminho, {
      method: metodo,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + token()
      },
      body: corpo ? JSON.stringify(corpo) : undefined
    });
    let d = {};
    try { d = await r.json(); } catch (e) {}
    if (!d.ok) throw new Error(d.erro || ('Erro ' + r.status));
    return d;
  }

  const estilo = document.createElement('style');
  estilo.textContent = `
    .nf-ref-overlay { position: fixed; inset: 0; z-index: 99999; display: flex;
      align-items: center; justify-content: center; padding: 20px;
      background: rgba(0,0,0,.65); backdrop-filter: blur(8px); }
    .nf-ref-janela { width: 100%; max-width: 580px; max-height: 90vh; overflow-y: auto;
      box-sizing: border-box; padding: 24px; border-radius: 20px; background: var(--card);
      color: var(--tx); border: 1px solid var(--borda); box-shadow: 0 20px 60px rgba(0,0,0,.25); }
    .nf-ref-topo { display: flex; align-items: center; justify-content: space-between;
      gap: 12px; margin-bottom: 20px; }
    .nf-ref-topo h2 { margin: 0; font-size: 20px; }
    .nf-ref-fechar { border: 0; background: transparent; color: var(--tx);
      font-size: 26px; cursor: pointer; }
    .nf-ref-campo { display: flex; flex-direction: column; gap: 7px; margin-bottom: 16px; }
    .nf-ref-campo label { font-size: 13px; font-weight: 600; }
    .nf-ref-campo input, .nf-ref-campo textarea, .nf-ref-campo select {
      width: 100%; box-sizing: border-box; padding: 12px; border: 1px solid var(--borda);
      border-radius: 12px; background: var(--bg); color: var(--tx); font: inherit; }
    .nf-ref-campo textarea { min-height: 120px; resize: vertical; }
    .nf-ref-acoes { display: flex; justify-content: flex-end; gap: 10px; margin-top: 8px; }
    .nf-ref-acoes button { padding: 11px 18px; border-radius: 11px; cursor: pointer; font-weight: 600; }
    .nf-ref-salvar { background: #2563eb; color: white; border: 0; }
    .nf-ref-salvar:disabled { opacity: .6; cursor: wait; }
    .nf-ref-status { min-height: 18px; margin-top: 10px; font-size: 13px; }
    .nf-ref-status.erro { color: #f87171; }
    .nf-ref-status.ok { color: #4ade80; }
    .nf-ref-lista-titulo { margin: 24px 0 10px; padding-top: 16px;
      border-top: 1px solid var(--borda); font-size: 14px; font-weight: 700; }
    .nf-ref-item { display: flex; align-items: center; justify-content: space-between;
      gap: 10px; padding: 10px 12px; margin-bottom: 8px; border: 1px solid var(--borda);
      border-radius: 12px; font-size: 13px; }
    .nf-ref-item span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .nf-ref-item button { flex-shrink: 0; border: 0; background: transparent;
      color: #f87171; cursor: pointer; font-size: 12px; }
  `;
  document.head.appendChild(estilo);

  const icones = { texto: '📝', link: '🔗', arquivo: '📄' };

  async function carregarLista(overlay) {
    const lista = overlay.querySelector('#nfRefLista');
    lista.textContent = 'Carregando...';
    try {
      const d = await chamar('/api/conta/referencias', 'GET');
      lista.textContent = '';
      if (!d.referencias.length) {
        lista.textContent = 'Nenhuma referência salva ainda.';
        return;
      }
      d.referencias.forEach(function (ref) {
        const item = document.createElement('div');
        item.className = 'nf-ref-item';
        const nome = document.createElement('span');
        nome.textContent = (icones[ref.tipo] || '📝') + ' ' + ref.titulo;
        const excluir = document.createElement('button');
        excluir.type = 'button';
        excluir.textContent = 'Excluir';
        excluir.addEventListener('click', async function () {
          if (!confirm('Excluir a referência "' + ref.titulo + '"?')) return;
          try {
            await chamar('/api/conta/referencias/excluir', 'POST', { id: ref.id });
            carregarLista(overlay);
          } catch (e) { alert(e.message); }
        });
        item.appendChild(nome);
        item.appendChild(excluir);
        lista.appendChild(item);
      });
    } catch (e) {
      lista.textContent = 'Não consegui carregar: ' + e.message;
    }
  }

  async function lerArquivo(arquivo) {
    const r = await fetch(baseAPI() + '/api/arquivo', {
      method: 'POST',
      headers: {
        'Content-Type': arquivo.type || 'application/octet-stream',
        'X-NowFind-Nome': encodeURIComponent(arquivo.name)
      },
      body: await arquivo.arrayBuffer()
    });
    let d = {};
    try { d = await r.json(); } catch (e) {}
    if (!d.ok || !d.texto) throw new Error(d.erro || 'Não consegui ler o arquivo.');
    return d.texto;
  }

  function abrirBiblioteca() {
    if (document.querySelector('.nf-ref-overlay')) return;
    if (!token()) { alert('Entre na sua conta para usar as referências.'); return; }

    const overlay = document.createElement('div');
    overlay.className = 'nf-ref-overlay';
    overlay.innerHTML = `
      <div class="nf-ref-janela" role="dialog" aria-modal="true" aria-labelledby="nfRefTitulo">
        <div class="nf-ref-topo">
          <h2 id="nfRefTitulo">Biblioteca de referências</h2>
          <button type="button" class="nf-ref-fechar" aria-label="Fechar">×</button>
        </div>

        <div class="nf-ref-campo">
          <label for="nfRefNome">Título da referência</label>
          <input id="nfRefNome" placeholder="Ex.: NR-17 Ergonomia">
        </div>

        <div class="nf-ref-campo">
          <label for="nfRefTipo">Tipo de referência</label>
          <select id="nfRefTipo">
            <option value="texto">Texto ou conhecimento</option>
            <option value="link">Link de site</option>
            <option value="arquivo">Arquivo ou documento</option>
          </select>
        </div>

        <div class="nf-ref-campo" id="nfRefAreaTexto">
          <label for="nfRefTexto">Conteúdo</label>
          <textarea id="nfRefTexto" placeholder="Cole ou escreva o conhecimento..."></textarea>
        </div>

        <div class="nf-ref-campo" id="nfRefAreaLink" style="display:none">
          <label for="nfRefLink">Endereço do site</label>
          <input id="nfRefLink" type="url" placeholder="https://...">
        </div>

        <div class="nf-ref-campo" id="nfRefAreaArquivo" style="display:none">
          <label for="nfRefArquivo">Selecionar documento</label>
          <input id="nfRefArquivo" type="file" accept=".pdf,.doc,.docx,.txt,.md,.xlsx,.csv">
        </div>

        <div class="nf-ref-acoes">
          <button type="button" class="nf-ref-cancelar">Fechar</button>
          <button type="button" class="nf-ref-salvar">Salvar referência</button>
        </div>
        <div class="nf-ref-status" aria-live="polite"></div>

        <div class="nf-ref-lista-titulo">Referências salvas</div>
        <div id="nfRefLista"></div>
      </div>
    `;
    document.body.appendChild(overlay);

    const fechar = function () { overlay.remove(); };
    overlay.querySelector('.nf-ref-fechar').addEventListener('click', fechar);
    overlay.querySelector('.nf-ref-cancelar').addEventListener('click', fechar);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) fechar(); });
    overlay.addEventListener('keydown', function (e) { if (e.key === 'Escape') fechar(); });

    const tipo = overlay.querySelector('#nfRefTipo');
    tipo.addEventListener('change', function () {
      overlay.querySelector('#nfRefAreaTexto').style.display = tipo.value === 'texto' ? '' : 'none';
      overlay.querySelector('#nfRefAreaLink').style.display = tipo.value === 'link' ? '' : 'none';
      overlay.querySelector('#nfRefAreaArquivo').style.display = tipo.value === 'arquivo' ? '' : 'none';
    });

    const status = overlay.querySelector('.nf-ref-status');
    const salvar = overlay.querySelector('.nf-ref-salvar');

    salvar.addEventListener('click', async function () {
      const titulo = overlay.querySelector('#nfRefNome').value.trim();
      const t = tipo.value;
      status.className = 'nf-ref-status';

      if (!titulo) {
        status.className = 'nf-ref-status erro';
        status.textContent = 'Dê um título à referência.';
        return;
      }

      salvar.disabled = true;
      status.textContent = t === 'arquivo' ? 'Lendo o documento...' : 'Salvando...';

      try {
        const corpo = { titulo: titulo, tipo: t };

        if (t === 'texto') {
          corpo.conteudo = overlay.querySelector('#nfRefTexto').value.trim();
          if (!corpo.conteudo) throw new Error('Escreva o conteúdo da referência.');
        }
        if (t === 'link') {
          corpo.url = overlay.querySelector('#nfRefLink').value.trim();
          if (!corpo.url) throw new Error('Informe o link.');
        }
        if (t === 'arquivo') {
          const arq = overlay.querySelector('#nfRefArquivo').files[0];
          if (!arq) throw new Error('Selecione um documento.');
          corpo.conteudo = await lerArquivo(arq);
          status.textContent = 'Salvando...';
        }

        await chamar('/api/conta/referencias/salvar', 'POST', corpo);

        status.className = 'nf-ref-status ok';
        status.textContent = 'Referência salva na biblioteca.';
        overlay.querySelector('#nfRefNome').value = '';
        overlay.querySelector('#nfRefTexto').value = '';
        overlay.querySelector('#nfRefLink').value = '';
        overlay.querySelector('#nfRefArquivo').value = '';
        carregarLista(overlay);
      } catch (e) {
        status.className = 'nf-ref-status erro';
        status.textContent = e.message;
      } finally {
        salvar.disabled = false;
      }
    });

    carregarLista(overlay);
    overlay.querySelector('#nfRefNome').focus();
  }

  botao.addEventListener('click', abrirBiblioteca);
})();
/* ===== AJUSTES 28 - FIM ===== */
    /* ===== AJUSTES 29 - PESQUISA DE CONHECIMENTO NOS PROJETOS ===== */
(function () {
  const abas = document.getElementById('abasProj');
  if (!abas || document.getElementById('nfConhecimentoProj')) return;

  function baseAPI() {
    let base = String(typeof URL_EVENTOS_HOME !== 'undefined' ? URL_EVENTOS_HOME : '');
    const i = base.indexOf('/api/conta');
    return i >= 0 ? base.substring(0, i) : base.replace(/\/+$/, '');
  }

  function token() {
    return typeof tokenAtual === 'function' ? tokenAtual() : '';
  }

  const estilo = document.createElement('style');
  estilo.textContent = `
    .nf-con { margin: 14px 0; padding: 14px; border: 1px solid var(--borda);
      border-radius: 16px; background: var(--card); color: var(--tx); }
    .nf-con-linha { display: flex; gap: 8px; }
    .nf-con-linha input { flex: 1; min-width: 0; padding: 11px 14px;
      border: 1px solid var(--borda); border-radius: 12px;
      background: var(--bg); color: var(--tx); font: inherit; font-size: 14px; }
    .nf-con-linha button { flex-shrink: 0; padding: 0 16px; border: 0;
      border-radius: 12px; background: #2563eb; color: white;
      font-weight: 600; cursor: pointer; }
    .nf-con-linha button:disabled { opacity: .6; cursor: wait; }
    .nf-con-resposta { margin-top: 12px; font-size: 14px; line-height: 1.7;
      overflow-wrap: anywhere; }
    .nf-con-resposta:empty { display: none; }
    .nf-con-resposta p { margin: 0 0 8px; }
    .nf-con-resposta a { color: #60a5fa; text-decoration: underline; }
    .nf-con-erro { color: #f87171; }
    .nf-con-modelo { margin-top: 10px; padding-top: 8px;
      border-top: 1px solid var(--borda); font-size: 11px; opacity: .7; }
  `;
  document.head.appendChild(estilo);

  const caixa = document.createElement('div');
  caixa.id = 'nfConhecimentoProj';
  caixa.className = 'nf-con';
  caixa.innerHTML = `
    <form class="nf-con-linha">
      <label for="nfConPergunta" style="position:absolute;left:-9999px">
        Pesquisar conhecimento
      </label>
      <input id="nfConPergunta" type="text" autocomplete="off"
             placeholder="🔎 Pesquisar conhecimento na biblioteca...">
      <button type="submit">Pesquisar</button>
    </form>
    <div class="nf-con-resposta" aria-live="polite"></div>
  `;
  abas.parentNode.insertBefore(caixa, abas);

  const form = caixa.querySelector('form');
  const campo = caixa.querySelector('#nfConPergunta');
  const botao = caixa.querySelector('button');
  const saida = caixa.querySelector('.nf-con-resposta');

  function escrever(texto) {
    saida.textContent = '';
    String(texto || '').split('\n').forEach(function (linha) {
      const l = linha.trim();
      if (!l) return;
      const p = document.createElement('p');
      const limpa = l.replace(/^#{1,4}\s+/, '').replace(/\*\*/g, '');
      limpa.split(/(https?:\/\/[^\s<>"')]+)/g).forEach(function (parte) {
        if (!parte) return;
        if (/^https?:\/\//i.test(parte)) {
          const a = document.createElement('a');
          a.href = parte.replace(/[.,;!?]+$/, '');
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.textContent = parte;
          p.appendChild(a);
        } else {
          p.appendChild(document.createTextNode(parte));
        }
      });
      saida.appendChild(p);
    });
  }

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    const pergunta = campo.value.trim();
    if (!pergunta) return;

    if (!token()) {
      saida.innerHTML = '<p class="nf-con-erro">Entre na sua conta para pesquisar.</p>';
      return;
    }

    const tituloEl = document.getElementById('projTitulo');
    const espacoEl = document.getElementById('projEspaco');

    botao.disabled = true;
    saida.innerHTML = '<p>Pesquisando na biblioteca...</p>';

    try {
      const r = await fetch(baseAPI() + '/api/conta/ia/conhecimento', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + token()
        },
        body: JSON.stringify({
          pergunta: pergunta,
          projeto: tituloEl ? tituloEl.textContent.trim() : '',
          objetivo: espacoEl ? 'Ambiente: ' + espacoEl.textContent.trim() : ''
        })
      });

      let d = {};
      try { d = await r.json(); } catch (erro) {}

      if (!d.ok) throw new Error(d.erro || ('Erro ' + r.status));

      escrever(d.resposta);

      if (d.modelo) {
        const m = document.createElement('div');
        m.className = 'nf-con-modelo';
        m.textContent = String(d.modelo).split('/').pop().toUpperCase();
        saida.appendChild(m);
      }
    } catch (erro) {
      saida.textContent = '';
      const p = document.createElement('p');
      p.className = 'nf-con-erro';
      p.textContent = erro.message;
      saida.appendChild(p);
    } finally {
      botao.disabled = false;
    }
  });

  /* Limpa a pesquisa ao trocar de projeto */
  const titulo = document.getElementById('projTitulo');
  if (titulo) {
    new MutationObserver(function () {
      campo.value = '';
      saida.textContent = '';
    }).observe(titulo, { childList: true, characterData: true, subtree: true });
  }
})();
/* ===== AJUSTES 29 - FIM ===== */
/* ===== AJUSTES 31 - CHAT DO ESPAÇO / PROJETO AVULSO ===== */
(function () {
  var barraDireita = document.querySelector('#espPainel .esp-direita');
  var botaoPessoas = document.getElementById('btnPessoas');
  if (!barraDireita || !botaoPessoas || document.getElementById('btnChatEsp')) return;

  var naoLidas = {};
  var resumoCarregado = false;
  var chat = null;
  var INTERVALO_CHAT = 4000;
  var INTERVALO_RESUMO = 30000;
  var LIMITE_ARQUIVO = 1000000;   /* 1 MB */
  var LIMITE_IMAGEM = 900000;     /* a foto é reduzida até caber aqui */
  var TIPOS_IMAGEM = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
  var cacheAnexos = {};

  function token() { return typeof tokenAtual === 'function' ? tokenAtual() : ''; }
  async function api(caminho, metodo, corpo) {
    var r = await fetch(URL_ESP + '/chat' + caminho, {
      method: metodo || 'GET',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() },
      body: corpo ? JSON.stringify(corpo) : undefined
    });
    var j = {};
    try { j = await r.json(); } catch (e) {}
    return { status: r.status, j: j };
  }

  /* ---------- ícones (mesmo estilo do resto do app) ---------- */
  function svg(corpo) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + corpo + '</svg>';
  }
  var ICO = {
    chat: svg('<path d="M21 11.5a8.5 8.5 0 0 1-12.3 7.6L3.5 20.5l1.5-4.6A8.5 8.5 0 1 1 21 11.5z"/><path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01" stroke-width="2.4"/>'),
    smile: svg('<circle cx="12" cy="12" r="9"/><path d="M8 14.2c1 1.5 2.4 2.3 4 2.3s3-.8 4-2.3"/><path d="M9 9.6h.01M15 9.6h.01" stroke-width="2.6"/>'),
    clip: svg('<path d="M20.2 11.3l-8.1 8.1a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4l7.9-7.9"/>'),
    send: svg('<path d="M21.5 3.5L10.2 14.8"/><path d="M21.5 3.5l-7 17-4.3-7.7L2.5 9z"/>'),
    img: svg('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.7"/><path d="M21 16.5l-5-5L7 20"/>'),
    file: svg('<path d="M14 3H7.5A2.5 2.5 0 0 0 5 5.5v13A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V8z"/><path d="M14 3v5h5"/>'),
    down: svg('<path d="M12 4v11"/><path d="M7.5 11 12 15.5 16.5 11"/><path d="M5 20h14"/>'),
    x: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
    msg: svg('<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5z"/>')
  };

  /* ---------- emojis ---------- */
  var EMOJIS = [
    ['Rostos', '😀 😃 😄 😁 😆 😅 😂 🤣 😊 🙂 😉 😍 🥰 😘 😋 😎 🤩 🥳 😏 😌 😴 🤔 🤨 😐 🙄 😬 😮 😲 😳 🥺 😢 😭 😤 😠 😡 🤯 😱 😰 😓 🤗 😇 🤭 🫠'.split(' ')],
    ['Gestos', '👍 👎 👏 🙌 🙏 💪 👌 ✌️ 🤞 🤟 👋 ✋ 🤝 🫶 👀 🧠 ❤️ 🧡 💛 💚 💙 💜 🖤 🤍 💔 💯 🔥 ✨ 🎉'.split(' ')],
    ['Trabalho', '✅ ❌ ⚠️ 📌 📎 📅 ⏰ ⌛ 💡 🎯 🚀 📈 📉 📊 📝 📁 📧 📞 💻 📱 🔧 🛠️ 🔒 🔑 📢 🔔 🏗️ 🦺 ⛑️ 🏭'.split(' ')],
    ['Dia a dia', '☕ 🍕 🍔 🍺 🍰 🎂 🎁 🏆 ⭐ 🌟 🌈 ☀️ 🌙 🌧️ 🚗 ✈️ 🏠 🎵 ⚽ 🐶 🐱 🌱 🍀'.split(' ')],
    ['Símbolos', '➡️ ⬅️ ⬆️ ⬇️ 🔁 ➕ ➖ ✔️ ❓ ❗ 💬 🙈 🆗 🆕 🔜 🔝'.split(' ')]
  ];
  function lerRecentes() {
    try { return JSON.parse(localStorage.getItem('nowfind_emojis_recentes') || '[]'); } catch (e) { return []; }
  }
  function guardarRecente(e) {
    var l = lerRecentes().filter(function (x) { return x !== e; });
    l.unshift(e);
    try { localStorage.setItem('nowfind_emojis_recentes', JSON.stringify(l.slice(0, 16))); } catch (er) {}
  }
  var SO_EMOJI = /^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\u200d|\ufe0f|\s)+$/u;
  function soEmoji(texto) {
    var t = String(texto || '').trim();
    if (!t || !SO_EMOJI.test(t)) return false;
    var n;
    try {
      n = Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(t.replace(/\s/g, ''))).length;
    } catch (e) {
      n = Array.from(t.replace(/\s/g, '')).length;
    }
    return n >= 1 && n <= 3;
  }

  /* ---------- aparência ---------- */
  var estilo = document.createElement('style');
  estilo.textContent = [
    '.nf-chat-btn{display:inline-flex;align-items:center;gap:8px;padding:8px 14px 8px 11px}',
    '.nf-chat-btn .nf-chat-ico{display:inline-grid;place-items:center;width:22px;height:22px}',
    '.nf-chat-btn .nf-chat-ico svg{width:22px;height:22px}',
    '.nf-chat-overlay{position:fixed;inset:0;z-index:99998;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(5,8,20,.6);backdrop-filter:blur(8px)}',
    '.nf-chat-janela{position:relative;width:100%;max-width:640px;height:min(88vh,760px);display:flex;flex-direction:column;overflow:hidden;border-radius:24px;',
    '  background:var(--card,#fff);color:var(--tx,#111);border:1px solid var(--borda,#E7E7EE);box-shadow:0 30px 80px rgba(0,0,0,.4)}',
    '@media (max-width:640px){.nf-chat-overlay{padding:0}.nf-chat-janela{height:100%;max-width:none;border-radius:0;border:none}}',
    '.nf-chat-topo{display:flex;align-items:center;gap:12px;padding:calc(14px + env(safe-area-inset-top,0px)) 16px 14px;',
    '  background:var(--grad-acento,var(--azul,#2F5BFF));color:var(--on-acento,#fff)}',
    '.nf-chat-av{flex:none;width:42px;height:42px;border-radius:14px;display:grid;place-items:center;font-weight:800;font-size:18px;color:#fff;box-shadow:0 0 0 2px rgba(255,255,255,.55)}',
    '.nf-chat-tit{flex:1;min-width:0}',
    '.nf-chat-topo small{display:block;font-size:10px;font-weight:700;letter-spacing:1px;opacity:.85;text-transform:uppercase;color:inherit}',
    '.nf-chat-topo b{display:block;font-size:17px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.nf-chat-fechar{flex:none;width:36px;height:36px;display:grid;place-items:center;border:none;border-radius:12px;background:rgba(255,255,255,.2);color:inherit;cursor:pointer}',
    '.nf-chat-fechar:hover{background:rgba(255,255,255,.32)}',
    '.nf-chat-fechar svg{width:18px;height:18px}',
    '.nf-chat-lista{flex:1;overflow-y:auto;padding:14px 14px 10px;display:flex;flex-direction:column;gap:2px;-webkit-overflow-scrolling:touch;',
    '  background:color-mix(in srgb,var(--azul,#2F5BFF) 5%,var(--card,#fff))}',
    '.nf-chat-antigas{align-self:center;margin:4px 0 12px;border:none;border-radius:14px;padding:7px 14px;background:rgba(127,127,127,.2);color:inherit;font-size:12px;font-weight:700;cursor:pointer}',
    '.nf-chat-vazio{margin:auto;text-align:center;padding:26px;opacity:.7;font-size:14px;line-height:1.5;max-width:300px}',
    '.nf-chat-vazio .nf-vazio-ico{width:64px;height:64px;margin:0 auto 12px;border-radius:22px;display:grid;place-items:center;background:rgba(127,127,127,.16)}',
    '.nf-chat-vazio .nf-vazio-ico svg{width:32px;height:32px}',
    '.nf-chat-dia{align-self:center;margin:12px 0 6px;padding:4px 12px;border-radius:12px;background:rgba(127,127,127,.2);font-size:11px;font-weight:700;opacity:.85}',
    '.nf-msg{display:flex;flex-direction:column;max-width:82%;margin-top:7px}',
    '.nf-msg.agrupada{margin-top:2px}',
    '.nf-msg.minha{align-self:flex-end;align-items:flex-end}',
    '.nf-msg.outra{align-self:flex-start;align-items:flex-start}',
    '.nf-msg-autor{font-size:11px;font-weight:700;margin:0 6px 3px}',
    '.nf-msg-balao{position:relative;padding:8px 12px 6px;border-radius:18px;font-size:14.5px;line-height:1.42;white-space:pre-wrap;word-break:break-word;overflow-wrap:anywhere;box-shadow:0 1px 2px rgba(0,0,0,.12)}',
    '.nf-msg.minha .nf-msg-balao{background:var(--grad-acento,var(--azul,#2F5BFF));color:var(--on-acento,#fff);border-bottom-right-radius:5px}',
    '.nf-msg.outra .nf-msg-balao{background:var(--card,#fff);border:1px solid var(--borda,#E7E7EE);border-bottom-left-radius:5px}',
    '.nf-msg-balao a{color:inherit;text-decoration:underline}',
    '.nf-msg-balao.so-emoji{background:transparent !important;border:none !important;box-shadow:none;padding:2px 4px 0;font-size:40px;line-height:1.15}',
    '.nf-msg-balao.so-emoji .nf-msg-hora{color:var(--tx,#111);opacity:.5}',
    '.nf-msg-hora{display:block;margin-top:3px;font-size:10px;text-align:right;opacity:.7}',
    '.nf-msg-img{display:block;margin:-2px -6px 6px;border-radius:14px;overflow:hidden;cursor:zoom-in;background:rgba(127,127,127,.18);min-width:140px;min-height:100px;line-height:0}',
    '.nf-msg-img img{display:block;max-width:100%;max-height:300px;width:auto;height:auto;object-fit:cover}',
    '.nf-msg-img.erro{cursor:default;display:grid;place-items:center;padding:24px 14px;line-height:1.3;font-size:12px;opacity:.8}',
    '.nf-msg-arq{display:flex;align-items:center;gap:10px;margin:-2px -4px 6px;padding:9px 10px;border-radius:14px;background:rgba(127,127,127,.16);min-width:210px;max-width:290px}',
    '.nf-msg-arq .nf-arq-ico{flex:none;width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:rgba(127,127,127,.22);font-size:9px;font-weight:800;letter-spacing:.4px}',
    '.nf-msg-arq .nf-arq-ico svg{display:none}',
    '.nf-msg-arq .nf-arq-info{flex:1;min-width:0;line-height:1.25}',
    '.nf-msg-arq b{display:block;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.nf-msg-arq small{font-size:11px;opacity:.7}',
    '.nf-msg-arq button{flex:none;width:34px;height:34px;display:grid;place-items:center;border:none;border-radius:50%;background:rgba(127,127,127,.28);color:inherit;cursor:pointer}',
    '.nf-msg-arq button svg{width:17px;height:17px}',
    '.nf-chat-novas{position:absolute;left:50%;transform:translateX(-50%);bottom:96px;border:none;border-radius:16px;padding:8px 14px;background:var(--grad-acento,var(--azul,#2F5BFF));color:var(--on-acento,#fff);font-size:12px;font-weight:700;box-shadow:0 6px 18px rgba(0,0,0,.35);cursor:pointer;z-index:3}',
    '.nf-chat-erro{margin:0 14px 8px;padding:8px 10px;border-radius:10px;border-left:4px solid #E5202E;background:rgba(229,32,46,.12);font-size:12px}',
    '.nf-chat-previa{display:flex;align-items:center;gap:10px;margin:0 12px 8px;padding:8px 10px;border-radius:14px;border:1px solid var(--borda,#E7E7EE);background:rgba(127,127,127,.1)}',
    '.nf-chat-previa .nf-previa-miniatura{flex:none;width:46px;height:46px;border-radius:10px;overflow:hidden;display:grid;place-items:center;background:rgba(127,127,127,.2)}',
    '.nf-chat-previa .nf-previa-miniatura img{width:100%;height:100%;object-fit:cover}',
    '.nf-chat-previa .nf-previa-miniatura svg{width:24px;height:24px}',
    '.nf-chat-previa .nf-previa-info{flex:1;min-width:0;line-height:1.25}',
    '.nf-chat-previa b{display:block;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.nf-chat-previa small{font-size:11px;opacity:.7}',
    '.nf-chat-previa button{flex:none;width:30px;height:30px;display:grid;place-items:center;border:none;border-radius:50%;background:rgba(127,127,127,.25);color:inherit;cursor:pointer}',
    '.nf-chat-previa button svg{width:15px;height:15px}',
    '.nf-chat-compor{position:relative;display:flex;align-items:flex-end;gap:6px;padding:10px 12px calc(10px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--borda,#E7E7EE);background:var(--card,#fff)}',
    '.nf-chat-compor textarea{flex:1;min-height:44px;max-height:120px;resize:none;border:1px solid var(--borda,#DDDDE8);border-radius:22px;padding:11px 16px;font:inherit;font-size:15px;line-height:1.35;background:transparent;color:inherit;outline:none}',
    '.nf-chat-compor textarea:focus{border-color:var(--azul,#2F5BFF)}',
    '.nf-chat-icone{flex:none;width:42px;height:44px;display:grid;place-items:center;border:none;border-radius:50%;background:transparent;color:inherit;opacity:.75;cursor:pointer}',
    '.nf-chat-icone:hover,.nf-chat-icone.aberto{opacity:1;background:rgba(127,127,127,.16)}',
    '.nf-chat-icone svg{width:23px;height:23px}',
    '.nf-chat-enviar{flex:none;width:44px;height:44px;display:grid;place-items:center;border:none;border-radius:50%;background:var(--grad-acento,var(--azul,#2F5BFF));color:var(--on-acento,#fff);cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,.25)}',
    '.nf-chat-enviar svg{width:20px;height:20px;margin:1px 2px 0 0}',
    '.nf-chat-enviar:disabled{opacity:.4;cursor:default;box-shadow:none}',
    '.nf-chat-pop{position:absolute;left:10px;bottom:calc(100% - 4px);z-index:5;border-radius:16px;border:1px solid var(--borda,#E7E7EE);background:var(--card,#fff);color:var(--tx,#111);box-shadow:0 12px 36px rgba(0,0,0,.35)}',
    '.nf-chat-emojis{width:min(340px,calc(100% - 20px))}',
    '.nf-emoji-abas{display:flex;gap:2px;padding:6px 8px 0;border-bottom:1px solid var(--borda,#E7E7EE);overflow-x:auto}',
    '.nf-emoji-abas button{flex:none;padding:7px 10px;border:none;border-bottom:2px solid transparent;background:transparent;color:inherit;font-size:11px;font-weight:700;opacity:.65;cursor:pointer}',
    '.nf-emoji-abas button.sel{opacity:1;border-bottom-color:var(--azul,#2F5BFF)}',
    '.nf-emoji-grade{display:grid;grid-template-columns:repeat(8,1fr);gap:2px;padding:8px;max-height:210px;overflow-y:auto}',
    '.nf-emoji-grade button{aspect-ratio:1;border:none;border-radius:10px;background:transparent;font-size:23px;line-height:1;cursor:pointer;padding:0}',
    '.nf-emoji-grade button:hover{background:rgba(127,127,127,.2)}',
    '.nf-emoji-vazio{grid-column:1/-1;padding:16px;text-align:center;font-size:12px;opacity:.65}',
    '.nf-chat-menu{min-width:190px;padding:6px}',
    '.nf-chat-menu button{display:flex;align-items:center;gap:12px;width:100%;padding:10px 12px;border:none;border-radius:12px;background:transparent;color:inherit;font:inherit;font-size:14px;font-weight:600;text-align:left;cursor:pointer}',
    '.nf-chat-menu button:hover{background:rgba(127,127,127,.18)}',
    '.nf-chat-menu button svg{width:20px;height:20px}',
    '.nf-chat-solte{position:absolute;inset:0;z-index:9;display:none;place-items:center;border-radius:inherit;background:color-mix(in srgb,var(--azul,#2F5BFF) 78%,transparent);color:var(--on-acento,#fff);font-size:18px;font-weight:800;text-align:center;padding:20px}',
    '.nf-chat-solte.ativo{display:grid}',
    '.nf-chat-solte svg{display:block;width:44px;height:44px;margin:0 auto 10px}',
    '.nf-lightbox{position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.88);padding:20px}',
    '.nf-lightbox img{max-width:100%;max-height:100%;border-radius:10px;box-shadow:0 10px 40px rgba(0,0,0,.6)}',
    '.nf-lightbox button{position:absolute;top:calc(14px + env(safe-area-inset-top,0px));right:14px;width:44px;height:44px;display:grid;place-items:center;border:none;border-radius:50%;background:rgba(255,255,255,.18);color:#fff;cursor:pointer}',
    '.nf-lightbox button svg{width:22px;height:22px}',
    '.nf-chat-n{display:inline-block;min-width:18px;padding:1px 6px;border-radius:9px;background:#E5202E;color:#fff;font-size:11px;font-weight:700;text-align:center}',
    '.nf-chat-bolha{display:inline-flex;align-items:center;gap:5px;margin-left:auto;padding:3px 9px;border-radius:11px;background:#E5202E;color:#fff;font-size:11px;font-weight:700;white-space:nowrap}',
    '.nf-chat-bolha svg{width:13px;height:13px}',
    '.nf-tem-chat::after{content:"";display:inline-block;width:8px;height:8px;margin-left:6px;border-radius:50%;background:#E5202E;vertical-align:middle}'
  ].join('\n');
  document.head.appendChild(estilo);

  /* ---------- botão "Chat" na barra do espaço ---------- */
  var botaoChat = document.createElement('button');
  botaoChat.id = 'btnChatEsp';
  botaoChat.type = 'button';
  botaoChat.className = 'chip-filtro nf-chat-btn';
  var icoBtn = document.createElement('span');
  icoBtn.className = 'nf-chat-ico';
  icoBtn.innerHTML = ICO.chat;
  botaoChat.appendChild(icoBtn);
  botaoChat.appendChild(document.createTextNode('Chat'));
  var contador = document.createElement('span');
  contador.className = 'nf-chat-n oculto';
  botaoChat.appendChild(contador);
  barraDireita.insertBefore(botaoChat, botaoPessoas);
  botaoChat.addEventListener('click', abrirChat);

  function textoContagem(n) { return n > 99 ? '99+' : String(n); }
  function atualizarBotao() {
    var n = (typeof espacoAtual !== 'undefined' && espacoAtual && naoLidas[espacoAtual]) || 0;
    contador.textContent = textoContagem(n);
    contador.classList.toggle('oculto', !n);
  }
  function marcarMenu() {
    var total = 0;
    Object.keys(naoLidas).forEach(function (id) { total += naoLidas[id]; });
    document.querySelectorAll('[data-amb="compartilhado"]').forEach(function (b) {
      b.classList.toggle('nf-tem-chat', total > 0);
    });
    var cartao = document.querySelector('[data-home-ambiente="compartilhado"]');
    if (cartao) {
      var bolha = cartao.querySelector('.nf-chat-bolha');
      if (total > 0) {
        if (!bolha) {
          bolha = document.createElement('span');
          bolha.className = 'nf-chat-bolha';
          cartao.insertBefore(bolha, cartao.querySelector('.home-amb-seta'));
        }
        bolha.innerHTML = ICO.msg + '<span>' + textoContagem(total) + '</span>';
        bolha.title = total + ' mensagem(ns) não lida(s)';
      } else if (bolha) {
        bolha.parentNode.removeChild(bolha);
      }
    }
  }

  var cardEspacoBase = cardEspaco;
  cardEspaco = function (e) {
    var c = cardEspacoBase(e);
    var n = naoLidas[e.id] || 0;
    if (n) {
      var topo = c.querySelector('.pc-topo');
      if (topo) {
        var b = document.createElement('span');
        b.className = 'nf-chat-bolha';
        b.innerHTML = ICO.msg + '<span>' + textoContagem(n) + '</span>';
        b.title = n + ' mensagem(ns) não lida(s)';
        topo.appendChild(b);
      }
    }
    return c;
  };
  var renderEspBase = renderEsp;
  renderEsp = function () {
    renderEspBase.apply(this, arguments);
    atualizarBotao();
  };

  /* ---------- utilidades ---------- */
  function mesmoDia(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }
  function rotuloDia(d) {
    var hoje = new Date();
    var ontem = new Date();
    ontem.setDate(hoje.getDate() - 1);
    if (mesmoDia(d, hoje)) return 'Hoje';
    if (mesmoDia(d, ontem)) return 'Ontem';
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
  }
  function horaDe(d) {
    return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }
  function tamanhoLegivel(n) {
    n = Number(n) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1048576) return Math.round(n / 1024) + ' KB';
    return (n / 1048576).toFixed(1).replace('.', ',') + ' MB';
  }
  function extensao(nome) {
    var m = String(nome || '').match(/\.([A-Za-z0-9]{1,5})$/);
    return m ? m[1].toUpperCase() : 'ARQ';
  }
  function ehImagem(tipo) { return TIPOS_IMAGEM.indexOf(String(tipo || '').toLowerCase()) >= 0; }

  function preencherTexto(alvo, texto) {
    String(texto).split(/(https?:\/\/[^\s<>"']+)/g).forEach(function (parte) {
      if (!parte) return;
      if (/^https?:\/\//i.test(parte)) {
        var limpo = parte.replace(/[.,;:!?)\]]+$/, '');
        try {
          var a = document.createElement('a');
          a.href = new URL(limpo).href;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.textContent = limpo;
          alvo.appendChild(a);
          if (limpo.length < parte.length) alvo.appendChild(document.createTextNode(parte.slice(limpo.length)));
        } catch (e) {
          alvo.appendChild(document.createTextNode(parte));
        }
      } else {
        alvo.appendChild(document.createTextNode(parte));
      }
    });
  }

  /* ---------- anexos: baixar, mostrar, reduzir fotos ---------- */
  function blobDoAnexo(id) {
    if (!cacheAnexos[id]) {
      cacheAnexos[id] = fetch(URL_ESP + '/chat/anexo?id=' + encodeURIComponent(id), {
        headers: { 'Authorization': 'Bearer ' + token() }
      }).then(function (r) {
        if (!r.ok) throw new Error('falhou');
        return r.blob();
      });
      cacheAnexos[id].catch(function () { delete cacheAnexos[id]; });
    }
    return cacheAnexos[id];
  }
  /* nomes com acento podem perder a extensão no download; por isso o arquivo baixado sai sem acentos */
  function nomeSeguro(nome) {
    var n = String(nome || 'arquivo').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7E]/g, '_');
    return n.trim() || 'arquivo';
  }
  function baixarAnexo(a) {
    blobDoAnexo(a.id).then(function (blob) {
      var url = URL.createObjectURL(blob);
      var l = document.createElement('a');
      l.href = url;
      l.download = nomeSeguro(a.nome);
      document.body.appendChild(l);
      l.click();
      document.body.removeChild(l);
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    }).catch(function () { mostrarErro('Não foi possível baixar o arquivo agora.'); });
  }
  function abrirImagemGrande(url) {
    var fundo = document.createElement('div');
    fundo.className = 'nf-lightbox';
    var img = document.createElement('img');
    img.src = url;
    img.alt = 'Imagem';
    var x = document.createElement('button');
    x.type = 'button';
    x.setAttribute('aria-label', 'Fechar imagem');
    x.innerHTML = ICO.x;
    function fechar() {
      document.removeEventListener('keydown', tecla, true);
      if (fundo.parentNode) fundo.parentNode.removeChild(fundo);
    }
    function tecla(e) {
      if (e.key === 'Escape') { e.stopPropagation(); fechar(); }
    }
    x.addEventListener('click', fechar);
    fundo.addEventListener('click', function (e) { if (e.target === fundo) fechar(); });
    document.addEventListener('keydown', tecla, true);
    fundo.appendChild(img);
    fundo.appendChild(x);
    document.body.appendChild(fundo);
  }
  function elementoDoAnexo(a) {
    if (ehImagem(a.tipo)) {
      var caixa = document.createElement('div');
      caixa.className = 'nf-msg-img';
      caixa.setAttribute('role', 'button');
      caixa.setAttribute('aria-label', 'Abrir imagem ' + (a.nome || ''));
      blobDoAnexo(a.id).then(function (blob) {
        var url = URL.createObjectURL(blob);
        var img = document.createElement('img');
        img.alt = a.nome || 'Imagem';
        img.onload = function () { caixa.style.minHeight = '0'; };
        img.src = url;
        caixa.textContent = '';
        caixa.appendChild(img);
        caixa.addEventListener('click', function () { abrirImagemGrande(url); });
      }).catch(function () {
        caixa.className = 'nf-msg-img erro';
        caixa.textContent = 'Não foi possível carregar a imagem.';
      });
      return caixa;
    }
    var cartao = document.createElement('div');
    cartao.className = 'nf-msg-arq';
    var ico = document.createElement('span');
    ico.className = 'nf-arq-ico';
    ico.textContent = extensao(a.nome);
    var info = document.createElement('div');
    info.className = 'nf-arq-info';
    var nome = document.createElement('b');
    nome.textContent = a.nome || 'arquivo';
    var peq = document.createElement('small');
    peq.textContent = tamanhoLegivel(a.tamanho);
    info.appendChild(nome);
    info.appendChild(peq);
    var baixar = document.createElement('button');
    baixar.type = 'button';
    baixar.setAttribute('aria-label', 'Baixar ' + (a.nome || 'arquivo'));
    baixar.title = 'Baixar';
    baixar.innerHTML = ICO.down;
    baixar.addEventListener('click', function () { baixarAnexo(a); });
    cartao.appendChild(ico);
    cartao.appendChild(info);
    cartao.appendChild(baixar);
    return cartao;
  }

  function lerBase64(blob) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () { res(String(fr.result).split(',')[1] || ''); };
      fr.onerror = function () { rej(new Error('Não consegui ler o arquivo.')); };
      fr.readAsDataURL(blob);
    });
  }
  function abrirImagemArquivo(file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () { URL.revokeObjectURL(url); res(img); };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('Não consegui abrir esta imagem.')); };
      img.src = url;
    });
  }
  async function reduzirImagem(file) {
    if (file.type === 'image/gif') {
      if (file.size > LIMITE_IMAGEM) throw new Error('Este GIF tem ' + tamanhoLegivel(file.size) + '. O limite é 1 MB.');
      return file;
    }
    var img = await abrirImagemArquivo(file);
    var w = img.naturalWidth, h = img.naturalHeight;
    if (file.size <= 400000 && Math.max(w, h) <= 1280 && /^image\/(jpeg|png|webp)$/.test(file.type)) return file;
    var tentativas = [[1280, 0.82], [1100, 0.7], [900, 0.6], [720, 0.5]];
    for (var i = 0; i < tentativas.length; i++) {
      var lado = tentativas[i][0];
      var escala = Math.min(1, lado / Math.max(w, h));
      var cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(w * escala));
      cv.height = Math.max(1, Math.round(h * escala));
      var cx = cv.getContext('2d');
      cx.fillStyle = '#ffffff';
      cx.fillRect(0, 0, cv.width, cv.height);
      cx.drawImage(img, 0, 0, cv.width, cv.height);
      var blob = await new Promise(function (r) { cv.toBlob(r, 'image/jpeg', tentativas[i][1]); });
      if (blob && blob.size <= LIMITE_IMAGEM) {
        var nome = String(file.name || 'foto').replace(/\.[A-Za-z0-9]+$/, '') + '.jpg';
        return new File([blob], nome, { type: 'image/jpeg' });
      }
    }
    throw new Error('Esta imagem é grande demais, mesmo reduzida.');
  }
  async function prepararAnexo(file) {
    var nome = file.name || (ehImagem(file.type) ? 'foto.jpg' : 'arquivo');
    var alvo = file;
    if (ehImagem(file.type)) {
      alvo = await reduzirImagem(file);
    } else if (file.size > LIMITE_ARQUIVO) {
      throw new Error('"' + nome + '" tem ' + tamanhoLegivel(file.size) + '. O limite é 1 MB.');
    }
    var dados = await lerBase64(alvo);
    return {
      nome: alvo.name || nome,
      tipo: alvo.type || 'application/octet-stream',
      tamanho: alvo.size,
      dados: dados,
      previa: ehImagem(alvo.type) ? URL.createObjectURL(alvo) : null
    };
  }

  /* ---------- janela do chat ---------- */
  function montarJanela(esp) {
    var overlay = document.createElement('div');
    overlay.className = 'nf-chat-overlay';
    /* texto legível sobre a cor de destaque escolhida (amarelo pede letra escura) */
    var sobreAcento = document.documentElement.style.getPropertyValue('--on-acento');
    if (sobreAcento) overlay.style.setProperty('--on-acento', sobreAcento.trim());
    var janela = document.createElement('div');
    janela.className = 'nf-chat-janela';
    janela.setAttribute('role', 'dialog');
    janela.setAttribute('aria-modal', 'true');
    janela.setAttribute('aria-label', 'Chat de ' + esp.nome);

    var topo = document.createElement('div');
    topo.className = 'nf-chat-topo';
    var av = document.createElement('span');
    av.className = 'nf-chat-av';
    av.textContent = typeof inicial === 'function' ? inicial(esp.nome) : esp.nome.charAt(0).toUpperCase();
    av.style.background = typeof corDe === 'function' ? corDe(esp.id) : '#4F46E5';
    var tit = document.createElement('div');
    tit.className = 'nf-chat-tit';
    var rotulo = document.createElement('small');
    var qtd = (typeof espMembros !== 'undefined' && espMembros.length) ? espMembros.length : 0;
    rotulo.textContent = (esp.tipo === 'projeto' ? 'Projeto avulso' : 'Espaço') +
      (qtd ? ' · ' + qtd + (qtd === 1 ? ' participante' : ' participantes') : '');
    var nome = document.createElement('b');
    nome.textContent = esp.nome;
    tit.appendChild(rotulo);
    tit.appendChild(nome);
    var fechar = document.createElement('button');
    fechar.type = 'button';
    fechar.className = 'nf-chat-fechar';
    fechar.setAttribute('aria-label', 'Fechar chat');
    fechar.innerHTML = ICO.x;
    topo.appendChild(av);
    topo.appendChild(tit);
    topo.appendChild(fechar);

    var lista = document.createElement('div');
    lista.className = 'nf-chat-lista';
    lista.setAttribute('aria-live', 'polite');
    var antigas = document.createElement('button');
    antigas.type = 'button';
    antigas.className = 'nf-chat-antigas oculto';
    antigas.textContent = 'Ver mensagens anteriores';
    var msgs = document.createElement('div');
    msgs.style.display = 'contents';
    var vazio = document.createElement('div');
    vazio.className = 'nf-chat-vazio oculto';
    var vIco = document.createElement('div');
    vIco.className = 'nf-vazio-ico';
    vIco.innerHTML = ICO.chat;
    var vTxt = document.createElement('div');
    vTxt.textContent = 'Nenhuma mensagem ainda. Escreva a primeira! Todos os participantes ' +
      (esp.tipo === 'projeto' ? 'deste projeto' : 'deste espaço') + ' veem esta conversa.';
    vazio.appendChild(vIco);
    vazio.appendChild(vTxt);
    lista.appendChild(antigas);
    lista.appendChild(msgs);
    lista.appendChild(vazio);

    var novas = document.createElement('button');
    novas.type = 'button';
    novas.className = 'nf-chat-novas oculto';
    var erro = document.createElement('div');
    erro.className = 'nf-chat-erro oculto';
    erro.setAttribute('role', 'alert');
    var previa = document.createElement('div');
    previa.className = 'nf-chat-previa oculto';

    var compor = document.createElement('div');
    compor.className = 'nf-chat-compor';
    var btnAnexo = document.createElement('button');
    btnAnexo.type = 'button';
    btnAnexo.className = 'nf-chat-icone';
    btnAnexo.title = 'Anexar foto ou arquivo';
    btnAnexo.setAttribute('aria-label', 'Anexar foto ou arquivo');
    btnAnexo.innerHTML = ICO.clip;
    var btnEmoji = document.createElement('button');
    btnEmoji.type = 'button';
    btnEmoji.className = 'nf-chat-icone';
    btnEmoji.title = 'Emojis';
    btnEmoji.setAttribute('aria-label', 'Emojis');
    btnEmoji.innerHTML = ICO.smile;
    var campo = document.createElement('textarea');
    campo.rows = 1;
    campo.maxLength = 2000;
    campo.placeholder = 'Escreva uma mensagem...';
    campo.setAttribute('aria-label', 'Mensagem');
    var enviar = document.createElement('button');
    enviar.type = 'button';
    enviar.className = 'nf-chat-enviar';
    enviar.setAttribute('aria-label', 'Enviar');
    enviar.title = 'Enviar';
    enviar.disabled = true;
    enviar.innerHTML = ICO.send;
    var inFoto = document.createElement('input');
    inFoto.type = 'file';
    inFoto.accept = 'image/*';
    inFoto.className = 'oculto';
    inFoto.setAttribute('data-nf', 'foto');
    var inArq = document.createElement('input');
    inArq.type = 'file';
    inArq.className = 'oculto';
    inArq.setAttribute('data-nf', 'arquivo');
    compor.appendChild(btnAnexo);
    compor.appendChild(btnEmoji);
    compor.appendChild(campo);
    compor.appendChild(enviar);
    compor.appendChild(inFoto);
    compor.appendChild(inArq);

    var solte = document.createElement('div');
    solte.className = 'nf-chat-solte';
    solte.innerHTML = '<div>' + ICO.clip + 'Solte aqui para anexar</div>';

    janela.appendChild(topo);
    janela.appendChild(lista);
    janela.appendChild(novas);
    janela.appendChild(erro);
    janela.appendChild(previa);
    janela.appendChild(compor);
    janela.appendChild(solte);
    overlay.appendChild(janela);
    document.body.appendChild(overlay);

    return {
      overlay: overlay, janela: janela, lista: lista, antigas: antigas, msgs: msgs, vazio: vazio,
      novas: novas, erro: erro, previa: previa, compor: compor, campo: campo, enviar: enviar,
      fechar: fechar, btnAnexo: btnAnexo, btnEmoji: btnEmoji, inFoto: inFoto, inArq: inArq,
      solte: solte, pop: null
    };
  }

  function pertoDoFim() {
    var l = chat.ref.lista;
    return l.scrollHeight - l.scrollTop - l.clientHeight < 90;
  }
  function irParaOFim() {
    var l = chat.ref.lista;
    l.scrollTop = l.scrollHeight;
  }
  /* vai para o fim e, se a pessoa não mexer na tela, confirma de novo depois que as fotos carregarem */
  function irParaOFimComFotos(c) {
    var l = c.ref.lista;
    irParaOFim();
    var marca = l.scrollTop;
    setTimeout(function () {
      if (chat === c && Math.abs(l.scrollTop - marca) < 4) irParaOFim();
    }, 350);
  }
  function mostrarErro(texto) {
    if (!chat) return;
    var e = chat.ref.erro;
    e.textContent = texto;
    e.classList.remove('oculto');
    clearTimeout(chat.timerErro);
    chat.timerErro = setTimeout(function () { e.classList.add('oculto'); }, 7000);
  }

  function desenhar() {
    var c = chat;
    if (!c) return;
    var box = c.ref.msgs;
    box.textContent = '';
    c.ref.antigas.classList.toggle('oculto', !c.temMais);
    c.ref.vazio.classList.toggle('oculto', c.mensagens.length > 0);
    var anterior = null;
    c.mensagens.forEach(function (m) {
      var data = new Date(m.criado_em);
      var dataAnterior = anterior ? new Date(anterior.criado_em) : null;
      var mudouDia = !dataAnterior || !mesmoDia(data, dataAnterior);
      if (mudouDia) {
        var sep = document.createElement('div');
        sep.className = 'nf-chat-dia';
        sep.textContent = rotuloDia(data);
        box.appendChild(sep);
      }
      var minha = m.usuario_id === meuId();
      var agrupada = !mudouDia && anterior &&
        anterior.usuario_id === m.usuario_id &&
        (data.getTime() - dataAnterior.getTime()) < 5 * 60000;
      var linha = document.createElement('div');
      linha.className = 'nf-msg ' + (minha ? 'minha' : 'outra') + (agrupada ? ' agrupada' : '');
      if (!minha && !agrupada) {
        var autor = document.createElement('span');
        autor.className = 'nf-msg-autor';
        autor.textContent = String(m.nome || 'Ex-participante').trim().split(' ')[0];
        autor.style.color = corDe(m.usuario_id);
        linha.appendChild(autor);
      }
      var balao = document.createElement('div');
      var soEmojis = !m.anexo && soEmoji(m.texto);
      balao.className = 'nf-msg-balao' + (soEmojis ? ' so-emoji' : '');
      if (m.anexo) balao.appendChild(elementoDoAnexo(m.anexo));
      if (m.texto) preencherTexto(balao, m.texto);
      var hora = document.createElement('span');
      hora.className = 'nf-msg-hora';
      hora.textContent = horaDe(data);
      balao.appendChild(hora);
      linha.appendChild(balao);
      box.appendChild(linha);
      anterior = m;
    });
  }

  function juntar(lista) {
    var c = chat;
    var entrou = 0;
    lista.forEach(function (m) {
      if (!m || !m.id || c.ids[m.id]) return;
      c.ids[m.id] = true;
      c.mensagens.push(m);
      entrou++;
    });
    if (entrou) c.mensagens.sort(function (a, b) { return a.id - b.id; });
    return entrou;
  }

  async function marcarLido() {
    var c = chat;
    if (!c || !c.mensagens.length) return;
    var ate = c.mensagens[c.mensagens.length - 1].id;
    if (ate <= c.ultimoLido) return;
    c.ultimoLido = ate;
    delete naoLidas[c.espacoId];
    atualizarBotao();
    marcarMenu();
    try {
      await api('/lido', 'POST', { espaco_id: c.espacoId, ate_id: ate });
    } catch (e) {
      c.ultimoLido = 0;
    }
  }

  function incorporar(lista, forcarRolagem) {
    var c = chat;
    var estavaNoFim = pertoDoFim();
    var deOutros = 0;
    var antes = c.mensagens.length;
    var entrou = juntar(lista);
    if (!entrou) return;
    c.mensagens.slice(antes).forEach(function (m) {
      if (m.usuario_id !== meuId()) deOutros++;
    });
    desenhar();
    if (estavaNoFim || forcarRolagem) {
      irParaOFimComFotos(c);
      c.pendentes = 0;
      c.ref.novas.classList.add('oculto');
      marcarLido();
    } else if (deOutros) {
      c.pendentes += deOutros;
      c.ref.novas.textContent = '↓ ' + c.pendentes + (c.pendentes === 1 ? ' nova mensagem' : ' novas mensagens');
      c.ref.novas.classList.remove('oculto');
    }
  }

  async function buscarNovas() {
    var c = chat;
    if (!c || c.ocupado || document.visibilityState !== 'visible') return;
    c.ocupado = true;
    try {
      var r = await api('?id=' + encodeURIComponent(c.espacoId) + (c.cursor ? '&depois=' + c.cursor : ''), 'GET');
      if (chat !== c) return;
      if (r.status === 403) {
        fecharChat();
        if (typeof toast === 'function') toast('Você não participa mais deste espaço.', true);
        return;
      }
      if (r.j.ok) {
        var lista = r.j.mensagens || [];
        lista.forEach(function (m) { if (m.id > c.cursor) c.cursor = m.id; });
        incorporar(lista, false);
        if (lista.length >= 200) setTimeout(buscarNovas, 200);
      }
    } catch (e) {
    } finally {
      c.ocupado = false;
    }
  }

  async function carregarAnteriores() {
    var c = chat;
    if (!c || c.carregandoAntes || !c.temMais || !c.mensagens.length) return;
    c.carregandoAntes = true;
    c.ref.antigas.disabled = true;
    try {
      var r = await api('?id=' + encodeURIComponent(c.espacoId) + '&antes=' + c.mensagens[0].id, 'GET');
      if (chat !== c) return;
      if (r.j.ok) {
        var l = c.ref.lista;
        var alturaAntes = l.scrollHeight;
        var topoAntes = l.scrollTop;
        juntar(r.j.mensagens || []);
        c.temMais = !!r.j.tem_mais;
        desenhar();
        l.scrollTop = l.scrollHeight - alturaAntes + topoAntes;
      } else {
        mostrarErro(r.j.erro || 'Não foi possível carregar as mensagens anteriores.');
      }
    } catch (e) {
      mostrarErro('Sem conexão. Tente de novo.');
    } finally {
      c.carregandoAntes = false;
      if (chat === c) c.ref.antigas.disabled = false;
    }
  }

  /* ---------- escrever e enviar ---------- */
  function ajustarAltura() {
    if (!chat) return;
    var campo = chat.ref.campo;
    campo.style.height = 'auto';
    campo.style.height = Math.min(campo.scrollHeight, 120) + 'px';
  }
  function atualizarEnviar() {
    if (!chat) return;
    chat.ref.enviar.disabled = chat.enviando || (!chat.ref.campo.value.trim() && !chat.anexo);
  }
  function desenharPrevia() {
    var c = chat;
    var p = c.ref.previa;
    p.textContent = '';
    if (!c.anexo) { p.classList.add('oculto'); atualizarEnviar(); return; }
    var mini = document.createElement('div');
    mini.className = 'nf-previa-miniatura';
    if (c.anexo.previa) {
      var im = document.createElement('img');
      im.src = c.anexo.previa;
      im.alt = '';
      mini.appendChild(im);
    } else {
      mini.innerHTML = ICO.file;
    }
    var info = document.createElement('div');
    info.className = 'nf-previa-info';
    var nome = document.createElement('b');
    nome.textContent = c.anexo.nome;
    var peq = document.createElement('small');
    peq.textContent = tamanhoLegivel(c.anexo.tamanho) + (c.anexo.previa ? ' · foto reduzida para enviar' : '');
    info.appendChild(nome);
    info.appendChild(peq);
    var x = document.createElement('button');
    x.type = 'button';
    x.setAttribute('aria-label', 'Remover anexo');
    x.innerHTML = ICO.x;
    x.addEventListener('click', function () { limparAnexo(); });
    p.appendChild(mini);
    p.appendChild(info);
    p.appendChild(x);
    p.classList.remove('oculto');
    atualizarEnviar();
  }
  function limparAnexo() {
    var c = chat;
    if (!c) return;
    if (c.anexo && c.anexo.previa) URL.revokeObjectURL(c.anexo.previa);
    c.anexo = null;
    desenharPrevia();
  }
  async function anexarArquivo(file) {
    var c = chat;
    if (!c || !file) return;
    fecharPop();
    try {
      c.ref.previa.classList.remove('oculto');
      c.ref.previa.textContent = 'Preparando o arquivo...';
      var a = await prepararAnexo(file);
      if (chat !== c) return;
      if (c.anexo && c.anexo.previa) URL.revokeObjectURL(c.anexo.previa);
      c.anexo = a;
      desenharPrevia();
      c.ref.campo.focus();
    } catch (e) {
      if (chat !== c) return;
      desenharPrevia();
      mostrarErro(e.message || 'Não foi possível anexar este arquivo.');
    }
  }

  async function enviar() {
    var c = chat;
    if (!c || c.enviando) return;
    var texto = c.ref.campo.value.trim();
    if (!texto && !c.anexo) return;
    c.enviando = true;
    atualizarEnviar();
    try {
      var corpo = { espaco_id: c.espacoId, texto: texto };
      if (c.anexo) corpo.anexo = { nome: c.anexo.nome, tipo: c.anexo.tipo, dados: c.anexo.dados };
      var r = await api('/enviar', 'POST', corpo);
      if (chat !== c) return;
      if (r.status === 403) {
        fecharChat();
        if (typeof toast === 'function') toast('Você não participa mais deste espaço.', true);
        return;
      }
      if (!r.j.ok || !r.j.mensagem) {
        mostrarErro(r.j.erro || 'Não foi possível enviar. Tente de novo.');
        return;
      }
      c.ref.campo.value = '';
      ajustarAltura();
      limparAnexo();
      fecharPop();
      incorporar([r.j.mensagem], true);
      buscarNovas();
    } catch (e) {
      mostrarErro('Sem conexão. A mensagem não foi enviada.');
    } finally {
      c.enviando = false;
      if (chat === c) {
        atualizarEnviar();
        if (window.matchMedia('(pointer:fine)').matches) c.ref.campo.focus();
      }
    }
  }

  /* ---------- painéis: emojis e anexar ---------- */
  function fecharPop() {
    var c = chat;
    if (!c || !c.ref.pop) return;
    if (c.ref.pop.parentNode) c.ref.pop.parentNode.removeChild(c.ref.pop);
    c.ref.pop = null;
    c.ref.btnEmoji.classList.remove('aberto');
    c.ref.btnAnexo.classList.remove('aberto');
  }
  function inserirEmoji(emoji) {
    var c = chat;
    var campo = c.ref.campo;
    var ini = campo.selectionStart == null ? campo.value.length : campo.selectionStart;
    var fim = campo.selectionEnd == null ? ini : campo.selectionEnd;
    if (campo.value.length - (fim - ini) + emoji.length > 2000) return;
    campo.value = campo.value.slice(0, ini) + emoji + campo.value.slice(fim);
    campo.selectionStart = campo.selectionEnd = ini + emoji.length;
    guardarRecente(emoji);
    ajustarAltura();
    atualizarEnviar();
    if (window.matchMedia('(pointer:fine)').matches) campo.focus();
  }
  function abrirEmojis() {
    var c = chat;
    var ja = c.ref.pop && c.ref.pop.classList.contains('nf-chat-emojis');
    fecharPop();
    if (ja) return;
    var pop = document.createElement('div');
    pop.className = 'nf-chat-pop nf-chat-emojis';
    var abas = document.createElement('div');
    abas.className = 'nf-emoji-abas';
    var grade = document.createElement('div');
    grade.className = 'nf-emoji-grade';
    var categorias = [['Recentes', null]].concat(EMOJIS);
    function mostrar(i) {
      abas.querySelectorAll('button').forEach(function (b, n) { b.classList.toggle('sel', n === i); });
      grade.textContent = '';
      var lista = i === 0 ? lerRecentes() : categorias[i][1];
      if (!lista.length) {
        var v = document.createElement('div');
        v.className = 'nf-emoji-vazio';
        v.textContent = 'Os emojis que você usar aparecem aqui.';
        grade.appendChild(v);
        return;
      }
      lista.forEach(function (e) {
        var b = document.createElement('button');
        b.type = 'button';
        b.textContent = e;
        b.setAttribute('aria-label', e);
        b.addEventListener('click', function () { inserirEmoji(e); if (i === 0) mostrar(0); });
        grade.appendChild(b);
      });
    }
    categorias.forEach(function (cat, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = cat[0];
      b.addEventListener('click', function () { mostrar(i); });
      abas.appendChild(b);
    });
    pop.appendChild(abas);
    pop.appendChild(grade);
    c.ref.compor.appendChild(pop);
    c.ref.pop = pop;
    c.ref.btnEmoji.classList.add('aberto');
    mostrar(lerRecentes().length ? 0 : 1);
  }
  function abrirMenuAnexo() {
    var c = chat;
    var ja = c.ref.pop && c.ref.pop.classList.contains('nf-chat-menu');
    fecharPop();
    if (ja) return;
    var pop = document.createElement('div');
    pop.className = 'nf-chat-pop nf-chat-menu';
    var b1 = document.createElement('button');
    b1.type = 'button';
    b1.innerHTML = ICO.img + '<span>Foto ou imagem</span>';
    b1.addEventListener('click', function () { c.ref.inFoto.click(); });
    var b2 = document.createElement('button');
    b2.type = 'button';
    b2.innerHTML = ICO.file + '<span>Arquivo</span>';
    b2.addEventListener('click', function () { c.ref.inArq.click(); });
    pop.appendChild(b1);
    pop.appendChild(b2);
    c.ref.compor.appendChild(pop);
    c.ref.pop = pop;
    c.ref.btnAnexo.classList.add('aberto');
  }

  function aoTeclar(e) {
    if (e.key !== 'Escape' || !chat) return;
    if (chat.ref.pop) { fecharPop(); return; }
    fecharChat();
  }

  async function abrirChat() {
    if (chat || !token()) return;
    if (typeof espNaHub !== 'undefined' && espNaHub) return;
    var esp = espacoSelecionado();
    if (!esp) return;

    var ref = montarJanela(esp);
    var c = chat = {
      espacoId: esp.id, ref: ref, mensagens: [], ids: {}, cursor: 0, temMais: false, ultimoLido: 0,
      pendentes: 0, ocupado: false, enviando: false, carregandoAntes: false, anexo: null,
      timer: null, timerErro: null
    };
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', aoTeclar);

    ref.fechar.addEventListener('click', fecharChat);
    ref.overlay.addEventListener('click', function (e) { if (e.target === ref.overlay) fecharChat(); });
    ref.antigas.addEventListener('click', carregarAnteriores);
    ref.enviar.addEventListener('click', enviar);
    ref.btnEmoji.addEventListener('click', abrirEmojis);
    ref.btnAnexo.addEventListener('click', abrirMenuAnexo);
    ref.inFoto.addEventListener('change', function () {
      var f = ref.inFoto.files && ref.inFoto.files[0];
      ref.inFoto.value = '';
      anexarArquivo(f);
    });
    ref.inArq.addEventListener('change', function () {
      var f = ref.inArq.files && ref.inArq.files[0];
      ref.inArq.value = '';
      anexarArquivo(f);
    });
    ref.campo.addEventListener('input', function () { ajustarAltura(); atualizarEnviar(); });
    ref.campo.addEventListener('mousedown', fecharPop);
    ref.campo.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && window.matchMedia('(pointer:fine)').matches) {
        e.preventDefault();
        enviar();
      }
    });
    /* colar uma imagem (Ctrl+V) */
    ref.campo.addEventListener('paste', function (e) {
      var arqs = e.clipboardData && e.clipboardData.files;
      if (arqs && arqs.length) {
        e.preventDefault();
        anexarArquivo(arqs[0]);
      }
    });
    /* arrastar e soltar */
    var arrastos = 0;
    ref.janela.addEventListener('dragenter', function (e) {
      if (!e.dataTransfer || Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') < 0) return;
      e.preventDefault();
      arrastos++;
      ref.solte.classList.add('ativo');
    });
    ref.janela.addEventListener('dragover', function (e) { e.preventDefault(); });
    ref.janela.addEventListener('dragleave', function () {
      arrastos = Math.max(0, arrastos - 1);
      if (!arrastos) ref.solte.classList.remove('ativo');
    });
    ref.janela.addEventListener('drop', function (e) {
      e.preventDefault();
      arrastos = 0;
      ref.solte.classList.remove('ativo');
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) anexarArquivo(f);
    });
    ref.novas.addEventListener('click', function () {
      irParaOFim();
      c.pendentes = 0;
      ref.novas.classList.add('oculto');
      marcarLido();
    });
    ref.lista.addEventListener('scroll', function () {
      if (chat === c && pertoDoFim()) {
        c.pendentes = 0;
        ref.novas.classList.add('oculto');
        marcarLido();
      }
    });
    ref.lista.addEventListener('click', fecharPop);

    try {
      var r = await api('?id=' + encodeURIComponent(c.espacoId), 'GET');
      if (chat !== c) return;
      if (r.status === 403) {
        fecharChat();
        if (typeof toast === 'function') toast('Você não participa deste espaço.', true);
        return;
      }
      if (!r.j.ok) throw new Error(r.j.erro || 'Não foi possível abrir o chat.');
      var lista = r.j.mensagens || [];
      lista.forEach(function (m) { if (m.id > c.cursor) c.cursor = m.id; });
      juntar(lista);
      c.temMais = !!r.j.tem_mais;
      desenhar();
      irParaOFimComFotos(c);
      marcarLido();
    } catch (e) {
      if (chat !== c) return;
      ref.vazio.querySelector('div:last-child').textContent = 'Não consegui carregar a conversa. Verifique a internet e abra o chat de novo.';
      ref.vazio.classList.remove('oculto');
    }
    if (chat === c) {
      c.timer = setInterval(buscarNovas, INTERVALO_CHAT);
      if (window.matchMedia('(pointer:fine)').matches) ref.campo.focus();
    }
  }

  function fecharChat() {
    var c = chat;
    if (!c) return;
    chat = null;
    clearInterval(c.timer);
    clearTimeout(c.timerErro);
    if (c.anexo && c.anexo.previa) URL.revokeObjectURL(c.anexo.previa);
    document.removeEventListener('keydown', aoTeclar);
    document.body.style.overflow = '';
    if (c.ref.overlay.parentNode) c.ref.overlay.parentNode.removeChild(c.ref.overlay);
    carregarResumo();
  }

  /* ---------- mensagens não lidas (todos os espaços) ---------- */
  async function carregarResumo() {
    if (!token() || typeof usuario === 'undefined' || !usuario) return;
    if (document.visibilityState !== 'visible') return;
    try {
      var r = await api('/resumo', 'GET');
      if (!r.j.ok) return;
      var novo = {};
      (r.j.espacos || []).forEach(function (x) { novo[x.espaco_id] = Number(x.nao_lidas) || 0; });
      if (chat) delete novo[chat.espacoId];
      var aumentou = null;
      Object.keys(novo).forEach(function (id) {
        if (resumoCarregado && novo[id] > (naoLidas[id] || 0)) aumentou = id;
      });
      var mudou = JSON.stringify(novo) !== JSON.stringify(naoLidas);
      naoLidas = novo;
      resumoCarregado = true;
      if (!mudou) return;
      atualizarBotao();
      marcarMenu();
      var painel = document.getElementById('view-espaco');
      if (typeof espNaHub !== 'undefined' && espNaHub && painel && !painel.classList.contains('oculto')) renderEsp();
      if (aumentou && typeof toast === 'function') {
        var nomeEsp = 'um espaço';
        (typeof espacos !== 'undefined' ? espacos : []).forEach(function (e) { if (e.id === aumentou) nomeEsp = e.nome; });
        toast('Nova mensagem em ' + nomeEsp, false);
      }
    } catch (e) {}
  }

  setInterval(carregarResumo, INTERVALO_RESUMO);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible') return;
    carregarResumo();
    if (chat) buscarNovas();
  });
  setTimeout(carregarResumo, 3000);
})();
/* ===== AJUSTES 31 - FIM ===== */

/* ===== AJUSTES 32 - CONTA, PRIVACIDADE E PROTEÇÃO DA IA ===== */
(function () {
  /* ---------- 1) a IA agora exige login: envia o token nas 3 rotas ---------- */
  var fetchOriginal = window.fetch.bind(window);
  var ROTAS_IA = ['/api/organizar', '/api/audio', '/api/arquivo'];
  var hostIA = '';
  try { hostIA = new URL(NOWFIND_IA_URL).host; } catch (e) {}
  window.fetch = function (entrada, opcoes) {
    try {
      var texto = typeof entrada === 'string' ? entrada : ((entrada && entrada.url) || '');
      var u = new URL(texto, location.href);
      if (u.host === hostIA && ROTAS_IA.indexOf(u.pathname) >= 0) {
        var t = tokenAtual();
        if (t) {
          var cab = new Headers((opcoes && opcoes.headers) || {});
          if (!cab.has('Authorization')) cab.set('Authorization', 'Bearer ' + t);
          opcoes = Object.assign({}, opcoes, { headers: cab });
        }
      }
    } catch (e) { /* segue sem alterar */ }
    return fetchOriginal(entrada, opcoes);
  };
 
  /* ---------- 2) tela de login: aviso verdadeiro e links legais ---------- */
  var avisos = document.querySelectorAll('#auth .aviso');
  for (var i = 0; i < avisos.length; i++) {
    var av = avisos[i];
    if (av.id === 'authMsg' || !/Versão de teste/.test(av.textContent)) continue;
    av.textContent = '';
    av.appendChild(document.createTextNode(
      'Seus dados ficam protegidos na sua conta e sincronizam entre os seus aparelhos. ' +
      'Ao criar uma conta, você concorda com os '
    ));
    var aT = document.createElement('a');
    aT.href = 'termos.html';
    aT.target = '_blank';
    aT.rel = 'noopener';
    aT.textContent = 'Termos de Uso';
    av.appendChild(aT);
    av.appendChild(document.createTextNode(' e com a '));
    var aP = document.createElement('a');
    aP.href = 'privacidade.html';
    aP.target = '_blank';
    aP.rel = 'noopener';
    aP.textContent = 'Política de Privacidade';
    av.appendChild(aP);
    av.appendChild(document.createTextNode('.'));
    break;
  }
 
  /* ---------- 3) Configurações > Conta e privacidade ---------- */
  var folha = document.querySelector('#modalConfig .folha');
  if (!folha || document.getElementById('nfContaBox')) return;
 
  var estilo = document.createElement('style');
  estilo.textContent = [
    '.nf-conta-box{margin-top:18px;padding-top:14px;border-top:1px solid var(--borda,#E6E9F2)}',
    '.nf-conta-box h3{margin:0 0 4px;font-size:13px;letter-spacing:.5px}',
    '.nf-conta-box p{margin:0 0 10px;font-size:12px;opacity:.7;line-height:1.4}',
    '.nf-conta-btn{display:block;width:100%;margin-top:8px;padding:12px;border-radius:12px;border:1px solid var(--borda,#DDDDE8);background:transparent;color:inherit;font:inherit;font-weight:700;font-size:13px;cursor:pointer}',
    '.nf-conta-btn.perigo{border-color:#E5202E;color:#E5202E}',
    '.nf-conta-links{margin-top:12px;font-size:12px;text-align:center}',
    '.nf-conta-links a{color:inherit;opacity:.75;margin:0 8px}',
    '.nf-excl-overlay{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.6)}',
    '.nf-excl-caixa{width:100%;max-width:420px;max-height:90vh;overflow:auto;padding:20px;border-radius:18px;background:var(--card,#fff);color:var(--tx,#111);border:1px solid var(--borda,#E6E9F2);box-shadow:0 20px 60px rgba(0,0,0,.35)}',
    '.nf-excl-caixa h2{margin:0 0 8px;font-size:18px}',
    '.nf-excl-caixa ul{margin:8px 0 12px 18px;padding:0;font-size:13px;line-height:1.5}',
    '.nf-excl-caixa label{display:block;margin:12px 0 4px;font-size:12px;font-weight:700}',
    '.nf-excl-caixa input{width:100%;box-sizing:border-box;padding:11px 12px;border-radius:10px;border:1px solid var(--borda,#DDDDE8);background:transparent;color:inherit;font:inherit}',
    '.nf-excl-erro{margin-top:10px;padding:8px 10px;border-radius:10px;border-left:4px solid #E5202E;background:rgba(229,32,46,.12);font-size:12px}',
    '.nf-excl-acoes{display:flex;gap:8px;margin-top:16px}',
    '.nf-excl-acoes button{flex:1;padding:12px;border-radius:12px;border:none;font:inherit;font-weight:700;font-size:14px;cursor:pointer}',
    '.nf-excl-cancelar{background:rgba(127,127,127,.2);color:inherit}',
    '.nf-excl-confirmar{background:#E5202E;color:#fff}',
    '.nf-excl-confirmar:disabled{opacity:.5;cursor:default}'
  ].join('\n');
  document.head.appendChild(estilo);
 
  var caixa = document.createElement('div');
  caixa.id = 'nfContaBox';
  caixa.className = 'nf-conta-box';
  var titulo = document.createElement('h3');
  titulo.textContent = 'CONTA E PRIVACIDADE';
  var explica = document.createElement('p');
  explica.textContent = 'Baixe uma cópia dos seus dados ou exclua a conta definitivamente.';
  var btnExportar = document.createElement('button');
  btnExportar.type = 'button';
  btnExportar.className = 'nf-conta-btn';
  btnExportar.textContent = '⬇ Exportar meus dados';
  var btnExcluir = document.createElement('button');
  btnExcluir.type = 'button';
  btnExcluir.className = 'nf-conta-btn perigo';
  btnExcluir.textContent = '🗑 Excluir minha conta';
  var links = document.createElement('div');
  links.className = 'nf-conta-links';
  [['Política de Privacidade', 'privacidade.html'], ['Termos de Uso', 'termos.html']].forEach(function (par) {
    var a = document.createElement('a');
    a.href = par[1];
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = par[0];
    links.appendChild(a);
  });
  caixa.appendChild(titulo);
  caixa.appendChild(explica);
  caixa.appendChild(btnExportar);
  caixa.appendChild(btnExcluir);
  caixa.appendChild(links);
  folha.appendChild(caixa);
 
  function aviso(texto, erro) {
    if (typeof toast === 'function') toast(texto, !!erro);
    else alert(texto);
  }
 
  /* exportar */
  btnExportar.addEventListener('click', async function () {
    if (!tokenAtual()) { aviso('Entre na sua conta para exportar.', true); return; }
    btnExportar.disabled = true;
    var rotulo = btnExportar.textContent;
    btnExportar.textContent = 'Preparando...';
    try {
      var r = await fetch(URL_CONTA + '/exportar', {
        headers: { 'Authorization': 'Bearer ' + tokenAtual() }
      });
      var j = {};
      try { j = await r.json(); } catch (e) {}
      if (!r.ok || !j.ok) throw new Error(j.erro || 'Não foi possível exportar agora.');
      var blob = new Blob([JSON.stringify(j, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'nowfind-meus-dados-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
      aviso('Arquivo com os seus dados baixado.', false);
    } catch (e) {
      aviso(e.message || 'Não foi possível exportar agora.', true);
    } finally {
      btnExportar.disabled = false;
      btnExportar.textContent = rotulo;
    }
  });
 
  /* excluir conta */
  function limparTudoDoAparelho() {
    var apagar = [];
    for (var k = 0; k < localStorage.length; k++) {
      var chave = localStorage.key(k);
      if (chave && chave.indexOf('nowfind') === 0) apagar.push(chave);
    }
    apagar.forEach(function (c) { localStorage.removeItem(c); });
    try { indexedDB.deleteDatabase('nowfind'); } catch (e) {}
  }
 
  btnExcluir.addEventListener('click', function () {
    if (!tokenAtual()) { aviso('Entre na sua conta primeiro.', true); return; }
    if (document.querySelector('.nf-excl-overlay')) return;
 
    var overlay = document.createElement('div');
    overlay.className = 'nf-excl-overlay';
    var cx = document.createElement('div');
    cx.className = 'nf-excl-caixa';
    cx.setAttribute('role', 'dialog');
    cx.setAttribute('aria-modal', 'true');
    var h = document.createElement('h2');
    h.textContent = 'Excluir minha conta';
    var intro = document.createElement('p');
    intro.style.cssText = 'margin:0;font-size:13px;line-height:1.5';
    intro.textContent = 'Isso é definitivo e não pode ser desfeito.';
    var lista = document.createElement('ul');
    [
      'Suas tarefas, projetos, notas, eventos e referências são apagados.',
      'Espaços e projetos avulsos só seus são apagados, com as conversas.',
      'Espaços com outras pessoas passam para o participante mais antigo.',
      'Suas mensagens em conversas de grupo continuam, sem o seu nome.',
      'Você será desconectado em todos os aparelhos.'
    ].forEach(function (t) {
      var li = document.createElement('li');
      li.textContent = t;
      lista.appendChild(li);
    });
    var rot = document.createElement('label');
    rot.textContent = 'Digite sua senha para confirmar';
    rot.setAttribute('for', 'nfExclSenha');
    var campo = document.createElement('input');
    campo.type = 'password';
    campo.id = 'nfExclSenha';
    campo.autocomplete = 'current-password';
    var erro = document.createElement('div');
    erro.className = 'nf-excl-erro oculto';
    erro.setAttribute('role', 'alert');
    var acoes = document.createElement('div');
    acoes.className = 'nf-excl-acoes';
    var cancelar = document.createElement('button');
    cancelar.type = 'button';
    cancelar.className = 'nf-excl-cancelar';
    cancelar.textContent = 'Cancelar';
    var confirmar = document.createElement('button');
    confirmar.type = 'button';
    confirmar.className = 'nf-excl-confirmar';
    confirmar.textContent = 'Excluir definitivamente';
    acoes.appendChild(cancelar);
    acoes.appendChild(confirmar);
    [h, intro, lista, rot, campo, erro, acoes].forEach(function (n) { cx.appendChild(n); });
    overlay.appendChild(cx);
    document.body.appendChild(overlay);
    campo.focus();
 
    function fechar() {
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    }
    cancelar.addEventListener('click', fechar);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) fechar(); });
 
    async function excluir() {
      var senha = campo.value;
      if (!senha) {
        erro.textContent = 'Digite a sua senha.';
        erro.classList.remove('oculto');
        return;
      }
      confirmar.disabled = true;
      confirmar.textContent = 'Excluindo...';
      erro.classList.add('oculto');
      try {
        var r = await fetch(URL_CONTA + '/excluir-conta', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + tokenAtual()
          },
          body: JSON.stringify({ senha: senha })
        });
        var j = {};
        try { j = await r.json(); } catch (e) {}
        if (!r.ok || !j.ok) throw new Error(j.erro || 'Não foi possível excluir agora.');
        limparTudoDoAparelho();
        location.reload();
      } catch (e) {
        erro.textContent = e.message || 'Não foi possível excluir agora.';
        erro.classList.remove('oculto');
        confirmar.disabled = false;
        confirmar.textContent = 'Excluir definitivamente';
      }
    }
    confirmar.addEventListener('click', excluir);
    campo.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); excluir(); }
    });
  });
})();
/* ===== AJUSTES 32 - FIM ===== */
/* ===== AJUSTES 33 - CADASTRO POR CONVITE ===== */
(function () {
  var blocoNome = document.getElementById('blocoNome');
  var blocoConfirmar = document.getElementById('blocoConfirmar');
  if (!blocoNome || !blocoConfirmar || document.getElementById('blocoCodigo')) return;

  var bloco = document.createElement('div');
  bloco.id = 'blocoCodigo';
  bloco.className = 'oculto';
  var rotulo = document.createElement('label');
  rotulo.textContent = 'Código de convite';
  rotulo.setAttribute('for', 'inCodigoConvite');
  var campo = document.createElement('input');
  campo.id = 'inCodigoConvite';
  campo.type = 'text';
  campo.placeholder = 'Peça a quem convidou você';
  campo.setAttribute('autocapitalize', 'off');
  campo.setAttribute('autocomplete', 'off');
  bloco.appendChild(rotulo);
  bloco.appendChild(campo);
  blocoConfirmar.parentNode.insertBefore(bloco, blocoConfirmar.nextSibling);

  function sincronizar() {
    bloco.classList.toggle('oculto', blocoNome.classList.contains('oculto'));
  }
  new MutationObserver(sincronizar).observe(blocoNome, { attributes: true, attributeFilter: ['class'] });
  sincronizar();

  var fetchAntes = window.fetch.bind(window);
  window.fetch = function (entrada, opcoes) {
    try {
      var texto = typeof entrada === 'string' ? entrada : ((entrada && entrada.url) || '');
      var caminho = new URL(texto, location.href).pathname;
      if (/\/api\/conta\/cadastro$/.test(caminho) && opcoes && typeof opcoes.body === 'string') {
        var corpo = JSON.parse(opcoes.body);
        corpo.codigo = campo.value;
        opcoes = Object.assign({}, opcoes, { body: JSON.stringify(corpo) });
      }
    } catch (e) {}
    return fetchAntes(entrada, opcoes);
  };
})();
/* ===== AJUSTES 33 - FIM ===== */
    /* ===== AJUSTES 34 - SAIR DA CONTA NAS CONFIGURAÇÕES ===== */
(function () {
  var folha = document.querySelector('#modalConfig .folha');
  var botaoSair = document.getElementById('btnSair');
  if (!folha || !botaoSair || document.getElementById('btnSairConfig')) return;
  var b = document.createElement('button');
  b.id = 'btnSairConfig';
  b.type = 'button';
  b.textContent = 'Sair da conta';
  b.style.cssText = 'display:block;width:100%;margin-top:14px;padding:12px;border-radius:12px;' +
    'border:1px solid rgba(127,127,127,.4);background:transparent;color:inherit;font:inherit;' +
    'font-weight:700;font-size:13px;cursor:pointer';
  b.addEventListener('click', function () { botaoSair.click(); });
  var excluir = folha.querySelector('.nf-conta-btn.perigo');
  if (excluir && excluir.parentNode) {
    excluir.parentNode.insertBefore(b, excluir);
  } else {
    folha.appendChild(b);
  }
})();
/* ===== AJUSTES 34 - FIM ===== */
    /* ===== AJUSTES 35 - TELA DE ENTRAR SEMPRE COM O VISUAL PADRÃO ===== */
(function () {
  if (document.getElementById('nfEstiloAuth')) return;
  var s = document.createElement('style');
  s.id = 'nfEstiloAuth';
  s.textContent = [
    '#auth{--azul:#153A4C;--azul2:#00638E;--on-acento:#fff;',
    '--grad-acento:linear-gradient(135deg,#153A4C,#00638E);',
    '--tx:#153A4C;--texto:#494949;--card:#fff;--borda:#DDDDE8;--linha:#E7E7EE;color:#153A4C}',
    '#auth .cartao,#auth .cartao h2,#auth .cartao label{color:#153A4C}',
    '#auth .cartao p,#auth .cartao .troca{color:#494949}',
    '#auth .cartao input{background:#fff;color:#153A4C;border-color:#C9D0D5}',
    '#auth .cartao input::placeholder{color:#8A8FA8}'
  ].join('\n');
  document.head.appendChild(s);
})();
/* ===== AJUSTES 35 - FIM ===== */
    /* ===== AJUSTES 36 - EXCLUIR PROJETO PELO CARTÃO (LIXEIRA) ===== */
(function () {
  if (document.getElementById('nfEstiloLixeira')) return;
  var s = document.createElement('style');
  s.id = 'nfEstiloLixeira';
  s.textContent =
    '.nf-lixeira{margin-left:auto;flex:none;padding:3px 8px;border-radius:10px;font-size:15px;' +
    'line-height:1.2;opacity:.65;cursor:pointer;border:1px solid transparent}' +
    '.nf-lixeira:hover,.nf-lixeira:focus-visible{opacity:1;border-color:#E5202E;background:rgba(229,32,46,.12);outline:none}';
  document.head.appendChild(s);

  var renderHomeBase = renderHome;
  renderHome = function () {
    renderHomeBase();
    var podeExcluir = modoLocal() || (souDono() && !ehAvulso());
    if (!podeExcluir) return;
    var ids = idsOrdenados().filter(function (id) {
      var t = projEsp[id].dados.tarefas;
      return !(soMinhas && !t.filter(minha).length);
    });
    var cartoes = $('gradeProj').querySelectorAll('.proj-card:not(.nova)');
    if (cartoes.length !== ids.length) return;
    ids.forEach(function (id, i) {
      if (id === 'avulsas') return;
      var topo = cartoes[i].querySelector('.pc-topo');
      if (!topo) return;
      var l = document.createElement('span');
      l.className = 'nf-lixeira';
      l.setAttribute('role', 'button');
      l.setAttribute('tabindex', '0');
      l.setAttribute('title', 'Excluir projeto');
      l.setAttribute('aria-label', 'Excluir projeto');
      l.textContent = '🗑';
      function excluir(e) {
        e.stopPropagation();
        e.preventDefault();
        excluirProjEsp(id);
      }
      l.addEventListener('click', excluir);
      l.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') excluir(e);
      });
      topo.appendChild(l);
    });
  };

  var preencherDetalhesBase = preencherDetalhes;
  preencherDetalhes = function () {
    preencherDetalhesBase();
    var b = $('btnExcluirProjEsp');
    if (b) b.textContent = modoLocal() ? 'Excluir projeto' : 'Excluir projeto (só o dono)';
  };

  var renderEspChatBase = renderEsp;
  renderEsp = function () {
    renderEspChatBase.apply(this, arguments);
    var c = $('btnChatEsp');
    if (c) c.classList.toggle('oculto', modoLocal());
  };
})();
/* ===== AJUSTES 36 - FIM ===== */
    /* ===== AJUSTES 37 - MENU ESTREITO, RENOMEAR ESPAÇO E CONVITE COM ACEITE ===== */
(function () {
  if (document.getElementById('nfEstiloLote2')) return;

  var s = document.createElement('style');
  s.id = 'nfEstiloLote2';
  s.textContent = [
    'nav button[data-view="revisao"],nav button[data-view="ia"]{display:none !important}',
    '@media (min-width:900px){',
    '  .app{padding-left:84px !important}',
    '  body[class] nav{width:84px;padding:16px 0;align-items:center;gap:6px;overflow:visible;',
    '    border-radius:0 26px 26px 0;box-shadow:10px 0 36px rgba(0,0,0,.22)}',
    '  nav .lateral-logo{order:-5;margin:0 0 8px;justify-content:center}',
    '  nav .lateral-logo > div:last-child{display:none}',
    '  nav .lateral-logo .logo{width:44px;height:44px;border-radius:14px}',
    '  body[class] nav button.nav-item{width:56px;height:56px;padding:0;justify-content:center;gap:0;border-radius:18px;position:relative}',
    '  nav .nav-rot{display:none !important}',
    '  nav .nav-ico{width:46px;height:46px;border-radius:15px;background:transparent}',
    '  nav .nav-ico svg{width:23px;height:23px}',
    '  body[class] nav button.nav-item.ativo{box-shadow:0 8px 22px rgba(0,0,0,.28)}',
    '  nav .lateral-projetos{display:none !important}',
    '  nav #btnVoltarHome{order:-4;width:56px;height:56px;padding:0;margin:0 0 6px;justify-content:center;border-radius:18px;position:relative}',
    '  nav #btnVoltarHome .voltar-rot{display:none !important}',
    '  body[class] nav #btnVoltarHome{background:transparent !important;box-shadow:none !important}',
    '  nav #btnVoltarHome .voltar-ico{margin:0;width:46px;height:46px}',
    '  nav #btnVoltarHome:hover{background:rgba(255,255,255,.14) !important}',
    '  body[class] nav .btn-semproj.semproj-lat:not(.semproj-oculto){display:flex !important;order:1;width:56px;height:56px;padding:0;margin:0;',
    '    justify-content:center;align-items:center;position:relative;border-radius:18px;font-size:22px}',
    '  nav .semproj-lat .nf-rot{display:none}',
    '  nav .semproj-lat .sp-n{position:absolute;top:3px;right:3px;min-width:18px;height:18px;padding:0 5px;border-radius:9px;font-size:10px;line-height:18px}',
    '  nav .amb-lateral{order:5;width:56px;margin:8px 0 0 !important;padding:4px;gap:4px;border-radius:18px}',
    '  body[class] nav .amb-lateral button{width:100%;height:42px;padding:0;justify-content:center;font-size:19px;border-radius:14px;position:relative}',
    '  nav .amb-lateral .nf-rot,nav .lateral-rodape .nf-rot,nav #nomeLateral{display:none}',
    '  nav .lateral-rodape{order:9;margin-top:auto;border-top:none;padding-top:0;display:flex;flex-direction:column;align-items:center;gap:6px}',
    '  nav .lateral-rodape .lateral-link{width:48px;height:48px;padding:0;display:flex;align-items:center;justify-content:center;border-radius:16px;font-size:20px;position:relative}',
    '  nav .lateral-rodape .lateral-link:hover{background:rgba(255,255,255,.16)}',
    '  nav .lateral-avatar{width:34px;height:34px;font-size:14px}',
    '  nav [data-tip]{position:relative}',
    '  nav [data-tip]::after{content:attr(data-tip);position:absolute;left:calc(100% + 14px);top:50%;transform:translateY(-50%) translateX(-4px);',
    '    padding:7px 12px;border-radius:11px;background:#14172B;color:#fff;font-size:12px;font-weight:600;line-height:1;white-space:nowrap;',
    '    opacity:0;pointer-events:none;transition:opacity .15s,transform .15s;z-index:200;box-shadow:0 6px 18px rgba(0,0,0,.3)}',
    '  nav [data-tip]:hover::after,nav [data-tip]:focus-visible::after{opacity:1;transform:translateY(-50%)}',
    '}',
    '.nf-convites{margin:0 0 18px}',
    '.nf-convite{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:14px 16px;margin-bottom:10px;border-radius:16px;',
    '  border:1px solid var(--borda,#E6E9F2);background:var(--card,#fff);color:var(--tx,#14172B);box-shadow:0 6px 18px rgba(0,0,0,.08)}',
    '.nf-convite-txt{flex:1;min-width:200px;font-size:14px;line-height:1.4}',
    '.nf-convite-txt small{display:block;opacity:.65;font-size:11px;font-weight:700;letter-spacing:.5px;margin-bottom:2px}',
    '.nf-convite-acoes{display:flex;gap:8px}',
    '.nf-convite-bolha{margin-left:auto;padding:2px 8px;border-radius:10px;background:#2F5BFF;color:#fff;font-size:11px;font-weight:700;white-space:nowrap}',
    '.nf-pendente{opacity:.9}'
  ].join('\n');
  document.head.appendChild(s);

  function dividir(btn) {
    if (btn.querySelector('.nf-rot')) return;
    var t = btn.textContent.trim();
    var m = t.match(/^(\S+)\s+(.+)$/);
    if (!m) return;
    btn.innerHTML = '';
    var e = document.createElement('span');
    e.className = 'nf-emo';
    e.textContent = m[1];
    var r = document.createElement('span');
    r.className = 'nf-rot';
    r.textContent = m[2];
    btn.appendChild(e);
    btn.appendChild(r);
  }
  function prepararMenu() {
    var nav = document.querySelector('nav');
    if (!nav) return;
    nav.querySelectorAll('.amb-lateral button').forEach(function (b) {
      dividir(b);
      var r = b.querySelector('.nf-rot');
      if (r) b.setAttribute('data-tip', r.textContent);
    });
    var cfg = document.getElementById('btnConfigLateral');
    if (cfg) { dividir(cfg); cfg.setAttribute('data-tip', 'Configurações'); }
    var volta = document.getElementById('btnVoltarHome');
    if (volta) volta.setAttribute('data-tip', 'Voltar ao Início');
    var sp = nav.querySelector('.btn-semproj.semproj-lat');
    if (sp) {
      var spRot = sp.querySelector('.sp-rot');
      if (spRot && !spRot.querySelector('.nf-rot')) {
        var m = spRot.textContent.trim().match(/^(\S+)\s+(.+)$/);
        if (m) {
          spRot.innerHTML = '';
          var e1 = document.createElement('span'); e1.className = 'nf-emo'; e1.textContent = m[1];
          var r1 = document.createElement('span'); r1.className = 'nf-rot'; r1.textContent = m[2];
          spRot.appendChild(e1); spRot.appendChild(r1);
        }
      }
      sp.setAttribute('data-tip', 'Tarefas sem projeto');
    }
    var perfil = document.getElementById('btnPerfilLateral');
    if (perfil) perfil.setAttribute('data-tip', 'Perfil e conta');
    nav.querySelectorAll('button.nav-item').forEach(function (b) {
      var r = b.querySelector('.nav-rot');
      if (r && r.textContent.trim()) b.setAttribute('data-tip', r.textContent.trim());
    });
  }
  prepararMenu();
  var navEl = document.querySelector('nav');
  if (navEl) new MutationObserver(function () {
    if (prepararMenu.ocupado) return;
    prepararMenu.ocupado = true;
    setTimeout(function () { prepararMenu(); prepararMenu.ocupado = false; }, 60);
  }).observe(navEl, { childList: true, subtree: true });

  /* renomear espaço */
  function renomearEspaco() {
    var esp = espacoSelecionado();
    if (!esp) return;
    pedirNome('RENOMEAR ESPAÇO', 'Novo nome do espaço', 'Nome do espaço', 'Salvar nome', async function (nome) {
      nome = String(nome || '').trim();
      if (!nome || nome === esp.nome) return;
      try {
        var r = await apiBruta('/renomear', 'POST', { espaco_id: esp.id, nome: nome });
        if (!r.j.ok) throw new Error(r.j.erro || 'Não foi possível renomear.');
        esp.nome = nome;
        renderEsp();
        toast('Nome atualizado.', false);
      } catch (e) { msgEspaco(e.message, true); }
    });
    $('inNomeEsp').value = esp.nome;
    setTimeout(function () { $('inNomeEsp').select(); }, 170);
  }
  var menuEspacosBase = menuEspacos;
  menuEspacos = function () {
    var itens = menuEspacosBase();
    if (souDono() && espacoSelecionado() && !ehAvulso()) {
      var item = { rot: '✏️ Renomear este espaço', aoClicar: renomearEspaco };
      var pos = -1;
      itens.forEach(function (i, n) { if (i.perigo && pos < 0) pos = n; });
      if (pos >= 0) itens.splice(pos, 0, item); else itens.push(item);
    }
    return itens;
  };

  /* convite com aceite */
  var espPendentes = [];
  var convitesRecebidos = [];
  var convitesVistos = null;

  carregarMembros = async function () {
    var esp = espacoSelecionado();
    if (!esp) return;
    try {
      var r = await apiBruta('/membros?id=' + encodeURIComponent(esp.id));
      if (!r.j.ok) throw new Error(r.j.erro || 'Não foi possível carregar as pessoas.');
      espMembros = r.j.membros || [];
      espPendentes = r.j.pendentes || [];
      renderEsp();
    } catch (e) { msgEspaco(e.message, true); }
  };

  async function enviarConviteComAceite(ev) {
    ev.stopImmediatePropagation();
    var esp = espacoSelecionado();
    var email = $('inConvite').value.trim().toLowerCase();
    if (!esp || !email) { msgEspaco('Digite o e-mail da pessoa.', true); return; }
    try {
      var r = await apiBruta('/convidar', 'POST', { espaco_id: esp.id, email: email });
      if (!r.j.ok) throw new Error(r.j.erro || 'Não foi possível convidar.');
      esconder('modalConvite');
      await carregarMembros();
      renderPessoas();
      msgEspaco(
        r.j.repetido
          ? 'Esse convite já estava aguardando resposta.'
          : 'Convite enviado para ' + email + '. A pessoa precisa aceitar para entrar.',
        false
      );
    } catch (e) { msgEspaco(e.message, true); }
  }
  $('btnEnviarConvite').addEventListener('click', enviarConviteComAceite, true);
  $('inConvite').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); $('btnEnviarConvite').click(); }
  });
  var dicas = document.querySelectorAll('#modalConvite .folha .dica');
  if (dicas.length) {
    dicas[dicas.length - 1].textContent =
      'A pessoa recebe o convite ao entrar no NowFind e só participa depois de aceitar. ' +
      'Se ela ainda não tiver conta, o convite espera por ela.';
  }

  var renderPessoasBase = renderPessoas;
  renderPessoas = function () {
    renderPessoasBase();
    var esp = espacoSelecionado();
    var box = $('listaPessoas');
    if (!esp || !box || !souDono() || !espPendentes.length) return;
    var cab = el('div', 'sec-pessoas');
    cab.appendChild(document.createTextNode('Aguardando aceite '));
    cab.appendChild(el('small', null, '(ainda não participam)'));
    box.appendChild(cab);
    espPendentes.forEach(function (p) {
      var linha = el('div', 'arq nf-pendente');
      var info = el('div', 'arq-info');
      info.appendChild(el('b', null, p.email));
      info.appendChild(el('small', null, 'Convite enviado, aguardando resposta'));
      linha.appendChild(info);
      linha.appendChild(botao('Cancelar', 'b-cinza', async function () {
        try {
          var r = await apiBruta('/convites/cancelar', 'POST', { espaco_id: esp.id, id: p.id });
          if (!r.j.ok) throw new Error(r.j.erro || 'Não foi possível cancelar.');
          await carregarMembros();
          renderPessoas();
        } catch (e) { msgEspaco(e.message, true); }
      }));
      box.appendChild(linha);
    });
  };

  var hub = $('espHub');
  var caixaConvites = document.createElement('div');
  caixaConvites.id = 'nfConvites';
  caixaConvites.className = 'nf-convites oculto';
  hub.insertBefore(caixaConvites, hub.firstChild);

  function desenharConvites() {
    caixaConvites.innerHTML = '';
    caixaConvites.classList.toggle('oculto', !convitesRecebidos.length);
    convitesRecebidos.forEach(function (c) {
      var linha = el('div', 'nf-convite');
      var txt = el('div', 'nf-convite-txt');
      txt.appendChild(el('small', null, 'CONVITE'));
      var tipo = c.espaco_tipo === 'projeto' ? 'o projeto' : 'o espaço';
      var quem = c.de_nome ? String(c.de_nome).trim().split(' ')[0] : 'Alguém';
      txt.appendChild(document.createTextNode(quem + ' convidou você para ' + tipo + ' '));
      txt.appendChild(el('b', null, c.espaco_nome));
      var acoes = el('div', 'nf-convite-acoes');
      acoes.appendChild(botao('Aceitar', 'btn-prim', function () { responderConvite(c, true); }));
      acoes.appendChild(botao('Recusar', 'chip-filtro', function () { responderConvite(c, false); }));
      linha.appendChild(txt);
      linha.appendChild(acoes);
      caixaConvites.appendChild(linha);
    });
  }

  async function responderConvite(c, aceitar) {
    try {
      var r = await apiBruta(aceitar ? '/convites/aceitar' : '/convites/recusar', 'POST', { id: c.id });
      if (!r.j.ok) throw new Error(r.j.erro || 'Não foi possível responder ao convite.');
      toast(aceitar ? 'Você entrou em "' + c.espaco_nome + '".' : 'Convite recusado.', false);
    } catch (e) { toast(e.message, true); }
    await carregarConvites();
    if (aceitar) await carregarEspacos();
  }

  function marcarConvitesNaHome() {
    var cartao = document.querySelector('[data-home-ambiente="compartilhado"]');
    if (!cartao) return;
    var b = cartao.querySelector('.nf-convite-bolha');
    var n = convitesRecebidos.length;
    if (n > 0) {
      if (!b) {
        b = document.createElement('span');
        b.className = 'nf-convite-bolha';
        cartao.insertBefore(b, cartao.querySelector('.home-amb-seta'));
      }
      b.textContent = '✉ ' + n;
      b.title = n + ' convite(s) aguardando resposta';
    } else if (b) {
      b.parentNode.removeChild(b);
    }
  }

  async function carregarConvites() {
    if (typeof tokenAtual !== 'function' || !tokenAtual() || typeof usuario === 'undefined' || !usuario) return;
    try {
      var r = await apiBruta('/convites');
      if (!r.j.ok) return;
      var lista = r.j.convites || [];
      var antes = convitesRecebidos.length;
      convitesRecebidos = lista;
      desenharConvites();
      marcarConvitesNaHome();
      if (convitesVistos !== null && lista.length > antes && typeof toast === 'function') {
        toast('✉ Você recebeu um convite para "' + lista[0].espaco_nome + '".', false);
      }
      convitesVistos = lista.length;
    } catch (e) {}
  }

  var carregarEspacosBase = carregarEspacos;
  carregarEspacos = async function () {
    await carregarEspacosBase();
    carregarConvites();
  };
  setInterval(function () {
    if (document.visibilityState === 'visible') carregarConvites();
  }, 30000);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') carregarConvites();
  });
  setTimeout(carregarConvites, 2500);
})();
/* ===== AJUSTES 37 - FIM ===== */
    /* ===== AJUSTES 38 - CONVIDADOS NA AGENDA ===== */
(function () {
  var localEl = document.getElementById('eventoHomeLocal');
  if (!localEl || document.getElementById('nfConvCampo')) return;

  var estilo = document.createElement('style');
  estilo.textContent = [
    '.nf-conv-linha{display:flex;gap:8px;align-items:center}',
    '.nf-conv-linha input{flex:1;min-width:0}',
    '.nf-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}',
    '.nf-chip{display:inline-flex;align-items:center;gap:6px;padding:5px 6px 5px 11px;border-radius:999px;border:1px solid var(--borda,#DDDDE8);',
    '  background:rgba(127,127,127,.12);font-size:12px;max-width:100%}',
    '.nf-chip-email{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.nf-chip small{color:inherit !important;opacity:.75;white-space:nowrap;font-size:11px}',
    '.nf-chips + .dica{margin-top:10px}',
    '.nf-chip button{border:none;background:transparent;color:inherit;cursor:pointer;font-size:15px;line-height:1;padding:0 4px}',
    '.nf-chip-aceito{border-color:#22B573}',
    '.nf-chip-recusado{border-color:#E5202E;opacity:.85}',
    '.nf-conv-barra{margin:12px 0;padding:12px 14px;border-radius:14px;border:1px solid var(--borda,#DDDDE8);background:rgba(127,127,127,.1);font-size:14px;line-height:1.45}',
    '.nf-conv-barra .nf-conv-acoes{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}',
    '.nf-conv-eventos{margin:0 0 16px}',
    '.nf-conv-evento{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:13px 16px;margin-bottom:10px;border-radius:16px;',
    '  border:1px solid var(--borda,#E6E9F2);background:var(--card,#fff);color:var(--tx,#14172B);box-shadow:0 6px 18px rgba(0,0,0,.08)}',
    '.nf-conv-evento-txt{flex:1;min-width:210px;font-size:14px;line-height:1.4}',
    '.nf-conv-evento-txt small{display:block;color:inherit !important;opacity:.65;font-size:11px;font-weight:700;letter-spacing:.5px;margin-bottom:2px}',
    '.nf-conv-evento-txt span{display:block;opacity:.75;font-size:12px;margin-top:2px}',
    '.nf-conv-evento-acoes{display:flex;gap:8px}'
  ].join('\n');
  document.head.appendChild(estilo);

  var EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  var convEv = [];

  function primeiroNome(t) {
    return String(t || '').trim().split(/[\s@]/)[0] || 'Alguém';
  }

  var campo = document.createElement('div');
  campo.id = 'nfConvCampo';
  var rotulo = el('label', null, 'Convidados (e-mails)');
  rotulo.setAttribute('for', 'nfConvInput');
  var linha = el('div', 'nf-conv-linha');
  var entrada = document.createElement('input');
  entrada.id = 'nfConvInput';
  entrada.type = 'text';
  entrada.setAttribute('autocapitalize', 'off');
  entrada.setAttribute('autocomplete', 'off');
  entrada.placeholder = 'pessoa@email.com e Enter para adicionar';
  var botaoAdd = el('button', 'mini-btn', 'Adicionar');
  botaoAdd.type = 'button';
  linha.appendChild(entrada);
  linha.appendChild(botaoAdd);
  var chips = el('div', 'nf-chips');
  chips.id = 'nfConvChips';
  var dica = el('p', 'dica', 'Quem for convidado vê o convite dentro do NowFind e precisa aceitar. O app não envia e-mail, então avise a pessoa.');
  campo.appendChild(rotulo);
  campo.appendChild(linha);
  campo.appendChild(chips);
  campo.appendChild(dica);
  localEl.parentNode.insertBefore(campo, localEl.nextSibling);

  var barra = el('div', 'nf-conv-barra oculto');
  barra.id = 'nfConvBarra';
  campo.parentNode.insertBefore(barra, campo);

  function rotuloStatus(s) {
    if (s === 'aceito') return 'aceitou ✓';
    if (s === 'recusado') return 'recusou ✗';
    if (s === 'pendente') return 'aguardando';
    return 'novo';
  }
  function desenhar() {
    chips.textContent = '';
    convEv.forEach(function (c) {
      var chip = el('span', 'nf-chip nf-chip-' + (c.status || 'novo'));
      chip.appendChild(el('span', 'nf-chip-email', c.email));
      chip.appendChild(el('small', null, rotuloStatus(c.status)));
      var x = el('button', null, '×');
      x.type = 'button';
      x.setAttribute('aria-label', 'Remover ' + c.email);
      x.addEventListener('click', function () {
        convEv = convEv.filter(function (o) { return o.email !== c.email; });
        desenhar();
      });
      chip.appendChild(x);
      chips.appendChild(chip);
    });
  }
  function adicionar(texto) {
    var partes = String(texto || '').split(/[\s,;]+/).filter(Boolean);
    var invalidos = [];
    partes.forEach(function (p) {
      var em = p.toLowerCase();
      if (!EMAIL.test(em)) { invalidos.push(p); return; }
      if (convEv.some(function (c) { return c.email === em; })) return;
      if (convEv.length >= 30) return;
      convEv.push({ email: em, status: 'novo' });
    });
    desenhar();
    if (invalidos.length && typeof homeMostrarAvisoEvento === 'function') {
      homeMostrarAvisoEvento('E-mail inválido: ' + invalidos.join(', '), true);
    }
    return invalidos.length === 0;
  }
  botaoAdd.addEventListener('click', function () {
    if (adicionar(entrada.value)) entrada.value = '';
    entrada.focus();
  });
  entrada.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      e.stopPropagation();
      if (adicionar(entrada.value)) entrada.value = '';
    }
  });

  function entrarModoConvidado(ev) {
    var folha = document.querySelector('#modalEventoHome .folha');
    folha.querySelectorAll('input, textarea, select, button.evento-tipo').forEach(function (x) {
      if (x.type === 'hidden' || x.disabled) return;
      x.disabled = true;
      x.setAttribute('data-nf-dis', '1');
    });
    ['btnSalvarEventoHome', 'btnExcluirEventoHome'].forEach(function (id) {
      var b = document.getElementById(id);
      if (b) b.classList.add('oculto');
    });
    campo.classList.add('oculto');
    var org = ev.convite.organizador_nome || ev.convite.organizador_email;
    document.getElementById('eventoHomeTituloJanela').textContent = 'Convite de evento';
    barra.textContent = '';
    barra.appendChild(document.createTextNode(primeiroNome(org) + ' convidou você para este evento.'));
    barra.appendChild(el('br'));
    barra.appendChild(el('small', null, 'Organizador: ' + (ev.convite.organizador_email || org) + '. Só o organizador pode editar.'));
    var acoes = el('div', 'nf-conv-acoes');
    acoes.appendChild(botao('Recusar convite', 'chip-filtro', function () { responderEvento(ev.id, 'recusado'); }));
    barra.appendChild(acoes);
    barra.classList.remove('oculto');
  }
  function sairModoConvidado() {
    document.querySelectorAll('#modalEventoHome [data-nf-dis]').forEach(function (x) {
      x.disabled = false;
      x.removeAttribute('data-nf-dis');
    });
    var salvar = document.getElementById('btnSalvarEventoHome');
    if (salvar) salvar.classList.remove('oculto');
    campo.classList.remove('oculto');
    barra.classList.add('oculto');
  }

  var abrirNovoBase = abrirNovoEventoHome;
  abrirNovoEventoHome = function () {
    abrirNovoBase.apply(this, arguments);
    sairModoConvidado();
    convEv = [];
    entrada.value = '';
    desenhar();
  };
  var abrirEditarBase = abrirEditarEventoHome;
  abrirEditarEventoHome = function (id) {
    abrirEditarBase.apply(this, arguments);
    var ev = eventoHomePorId(id);
    if (!ev) return;
    if (ev.convite) { entrarModoConvidado(ev); return; }
    sairModoConvidado();
    convEv = (ev.convidados || []).map(function (c) { return { email: c.email, status: c.status }; });
    entrada.value = '';
    desenhar();
  };

  async function responderEvento(eventoId, status) {
    try {
      var r = await apiEventosHome('/convites/responder', 'POST', { evento_id: eventoId, status: status });
      if (!r.dados.ok) throw new Error(r.dados.erro || 'Não foi possível responder.');
      if (typeof fecharEventoHome === 'function') fecharEventoHome();
      if (typeof toast === 'function') toast(status === 'aceito' ? 'Convite aceito.' : 'Convite recusado.', false);
    } catch (e) {
      if (typeof toast === 'function') toast(e.message, true);
    }
    await carregarEventosHome();
    await carregarConvitesEvento();
  }

  async function anexarConvidados() {
    try {
      var espera = 0;
      while (homeEventosCarregando && espera < 30) {
        await new Promise(function (r) { setTimeout(r, 100); });
        espera++;
      }
      var primeiroDia = homeInicioMes(homeMesExibido);
      var ini = homeInicioSemanaSegunda(primeiroDia);
      var ultimo = new Date(homeMesExibido.getFullYear(), homeMesExibido.getMonth() + 1, 0);
      var fimD = homeFimSemanaDomingo(ultimo);
      fimD.setDate(fimD.getDate() + 1);
      fimD.setHours(0, 0, 0, 0);
      var caminho = '/convidados?inicio=' + encodeURIComponent(ini.toISOString()) +
        '&fim=' + encodeURIComponent(fimD.toISOString()) +
        (homeFiltroCalendario && homeFiltroCalendario !== 'todos' ? '&tipo=' + encodeURIComponent(homeFiltroCalendario) : '');
      var r = await apiEventosHome(caminho, 'GET');
      if (!r.dados.ok) return;
      homeEventos.forEach(function (ev) {
        var l = r.dados.doMeu && r.dados.doMeu[ev.id];
        if (l) ev.convidados = l;
      });
      (r.dados.recebidos || []).forEach(function (ev) {
        if (!eventoHomePorId(ev.id)) homeEventos.push(ev);
      });
      renderizarCalendarioHome();
      renderizarAgendaHome();
    } catch (e) {}
  }
  var carregarEventosBase = carregarEventosHome;
  carregarEventosHome = async function () {
    await carregarEventosBase();
    await anexarConvidados();
  };

  var criarItemBase = criarItemAgendaHome;
  criarItemAgendaHome = function (evento) {
    var item = criarItemBase(evento);
    var pequeno = item.querySelector('.agenda-evento-info small');
    if (pequeno) {
      if (evento.convite) {
        pequeno.textContent += ' · convite de ' + primeiroNome(evento.convite.organizador_nome || evento.convite.organizador_email);
      } else if (evento.convidados && evento.convidados.length) {
        var n = evento.convidados.length;
        pequeno.textContent += ' · ' + n + ' convidado' + (n > 1 ? 's' : '');
      }
    }
    return item;
  };

  var fetchAntes = window.fetch.bind(window);
  window.fetch = async function (entradaFetch, opcoes) {
    var caminho = '';
    try {
      var t = typeof entradaFetch === 'string' ? entradaFetch : ((entradaFetch && entradaFetch.url) || '');
      caminho = new URL(t, location.href).pathname;
    } catch (e) {}
    var ehSalvar = /\/api\/conta\/eventos\/salvar$/.test(caminho) && opcoes && opcoes.method === 'POST';
    var corpo = null;
    if (ehSalvar) {
      try { corpo = JSON.parse(opcoes.body); } catch (e) { corpo = null; }
      if (corpo && entrada.value.trim()) {
        if (adicionar(entrada.value)) entrada.value = '';
      }
    }
    var antes = corpo && corpo.id ? eventoHomePorId(corpo.id) : null;
    var resp = await fetchAntes(entradaFetch, opcoes);
    if (ehSalvar && corpo && resp.ok) {
      try {
        var j = await resp.clone().json();
        if (j && j.ok && j.evento) {
          var emails = convEv.map(function (c) { return c.email; });
          var tinha = !!(antes && antes.convidados && antes.convidados.length);
          if (emails.length || tinha) {
            var mudouHorario = !!(antes && (
              new Date(antes.inicio).getTime() !== new Date(corpo.inicio).getTime() ||
              new Date(antes.fim).getTime() !== new Date(corpo.fim).getTime()
            ));
            await apiEventosHome('/convidados', 'POST', {
              evento_id: j.evento.id,
              emails: emails,
              reenviar: mudouHorario
            });
          }
        }
      } catch (e) {}
    }
    return resp;
  };

  var principal = document.querySelector('.home-grade-principal');
  var banner = el('div', 'nf-conv-eventos oculto');
  banner.id = 'nfConvitesEvento';
  if (principal && principal.parentNode) principal.parentNode.insertBefore(banner, principal);
  var convitesEvento = [];
  var vistos = null;

  function desenharBanner() {
    banner.textContent = '';
    banner.classList.toggle('oculto', !convitesEvento.length);
    convitesEvento.forEach(function (c) {
      var linhaC = el('div', 'nf-conv-evento');
      var txt = el('div', 'nf-conv-evento-txt');
      txt.appendChild(el('small', null, 'CONVITE PARA EVENTO'));
      txt.appendChild(document.createTextNode(primeiroNome(c.organizador_nome || c.organizador_email) + ' convidou você para '));
      txt.appendChild(el('b', null, c.titulo));
      var quando = '';
      try {
        quando = homeFormatarDataCompleta(new Date(c.inicio)) +
          (Number(c.dia_inteiro) ? ' · dia todo' : ' · ' + homeFormatarHora(c.inicio));
      } catch (e) {}
      if (c.local) quando += ' · ' + c.local;
      if (quando) txt.appendChild(el('span', null, quando));
      var acoes = el('div', 'nf-conv-evento-acoes');
      acoes.appendChild(botao('Aceitar', 'btn-prim', function () { responderEvento(c.evento_id, 'aceito'); }));
      acoes.appendChild(botao('Recusar', 'chip-filtro', function () { responderEvento(c.evento_id, 'recusado'); }));
      linhaC.appendChild(txt);
      linhaC.appendChild(acoes);
      banner.appendChild(linhaC);
    });
  }
  async function carregarConvitesEvento() {
    if (typeof tokenAtual !== 'function' || !tokenAtual() || typeof usuario === 'undefined' || !usuario) return;
    try {
      var r = await apiEventosHome('/convites', 'GET');
      if (!r.dados.ok) return;
      var antes = convitesEvento.length;
      convitesEvento = r.dados.convites || [];
      desenharBanner();
      if (vistos !== null && convitesEvento.length > antes && typeof toast === 'function') {
        toast('✉ Novo convite para o evento "' + convitesEvento[0].titulo + '".', false);
      }
      vistos = convitesEvento.length;
    } catch (e) {}
  }
  setInterval(function () {
    if (document.visibilityState === 'visible') carregarConvitesEvento();
  }, 30000);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') carregarConvitesEvento();
  });
  setTimeout(carregarConvitesEvento, 2500);
})();
/* ===== AJUSTES 38 - FIM ===== */
    /* ===== AJUSTES 39 - EXCLUIR EVENTO PELA AGENDA ===== */
(function () {
  if (typeof criarItemAgendaHome !== 'function' || document.getElementById('nfEstiloEvLixeira')) return;
  var s = document.createElement('style');
  s.id = 'nfEstiloEvLixeira';
  s.textContent =
    '.agenda-evento.nf-com-lixeira{position:relative;padding-right:46px}' +
    '.nf-ev-lixeira{position:absolute;right:8px;top:50%;transform:translateY(-50%);width:32px;height:32px;display:grid;place-items:center;' +
    'border-radius:10px;border:1px solid transparent;color:inherit;opacity:.55;cursor:pointer}' +
    '.nf-ev-lixeira svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}' +
    '.nf-ev-lixeira:hover,.nf-ev-lixeira:focus-visible{opacity:1;color:#E5202E;border-color:#E5202E;background:rgba(229,32,46,.12);outline:none}';
  document.head.appendChild(s);

  var ICONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16"/><path d="M9 7V4.5h6V7"/>' +
    '<path d="M6.5 7l1 13h9l1-13"/><path d="M10 11v5M14 11v5"/></svg>';

  async function remover(evento) {
    var nome = evento.titulo || 'este evento';
    var r;
    if (evento.convite) {
      if (!confirm('Sair do evento "' + nome + '"? Ele some da sua agenda.')) return;
      r = await apiEventosHome('/convites/responder', 'POST', { evento_id: evento.id, status: 'recusado' });
    } else {
      var n = evento.convidados ? evento.convidados.length : 0;
      var msg = 'Excluir o evento "' + nome + '"?' +
        (n ? ' ' + (n === 1 ? 'O convidado também deixa' : 'Os ' + n + ' convidados também deixam') + ' de vê-lo.' : '');
      if (!confirm(msg)) return;
      r = await apiEventosHome('/excluir', 'POST', { id: evento.id });
    }
    if (r.dados && r.dados.ok) {
      if (typeof toast === 'function') toast(evento.convite ? 'Você saiu do evento.' : 'Evento excluído.', false);
      await carregarEventosHome();
    } else if (typeof toast === 'function') {
      toast((r.dados && r.dados.erro) || 'Não foi possível excluir agora.', true);
    }
  }

  var base = criarItemAgendaHome;
  criarItemAgendaHome = function (evento) {
    var item = base(evento);
    item.classList.add('nf-com-lixeira');
    var l = document.createElement('span');
    l.className = 'nf-ev-lixeira';
    l.setAttribute('role', 'button');
    l.setAttribute('tabindex', '0');
    var rotulo = evento.convite ? 'Sair deste evento' : 'Excluir evento';
    l.setAttribute('title', rotulo);
    l.setAttribute('aria-label', rotulo);
    l.innerHTML = ICONE;
    function acao(e) {
      e.stopPropagation();
      e.preventDefault();
      remover(evento);
    }
    l.addEventListener('click', acao);
    l.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') acao(e);
    });
    item.appendChild(l);
    return item;
  };
})();
/* ===== AJUSTES 39 - FIM ===== */
    /* ===== AJUSTES 40 - ANOTAÇÕES COM CORRETOR AUTOMÁTICO ===== */
(function () {
  var lista = document.getElementById('homeListaNotas');
  var busca = document.getElementById('homeBuscaNotas');
  var titulo = document.getElementById('homeNotaTitulo');
  var conteudo = document.getElementById('homeNotaConteudo');
  var barra = document.getElementById('homeNotaBarra');
  var status = document.getElementById('homeNotaStatus');
  var btnNova = document.getElementById('btnNovaNotaHome');
  var btnExcluir = document.getElementById('btnExcluirNotaHome');
  var btnTarefa = document.getElementById('btnNotaParaTarefa');
  if (!lista || !titulo || !conteudo || !barra || !btnNova || document.getElementById('btnNotaCorrigir')) return;

  /* as páginas entram na sincronização entre aparelhos */
  if (typeof LISTAS_SYNC !== 'undefined' && LISTAS_SYNC.indexOf('notas') < 0) LISTAS_SYNC.push('notas');

  var estilo = document.createElement('style');
  estilo.textContent = [
    '.nota-barra{flex-wrap:wrap;row-gap:2px;overflow-x:visible !important}',
    '.nota-barra button{flex:none}',
    '.nota-barra .nf-sep{width:1px;height:20px;background:var(--borda,#DDDDE8);margin:0 4px;flex:none}',
    '.nota-barra button svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;vertical-align:-2px;margin-right:4px}',
    '.nota-barra button.nf-ativo{background:color-mix(in srgb,var(--azul) 18%,transparent)}',
    '.nota-barra button.nf-ia{color:var(--tx)}',
    '#homeNotaStatus.nf-aviso{color:#22B573;font-weight:700}',
    '#homeNotaStatus.nf-erro{color:#E5202E;font-weight:700}',
    '.nota-pagina small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.nota-vazia{padding:14px 10px;color:var(--texto);font-size:12px;text-align:center}'
  ].join('\n');
  document.head.appendChild(estilo);

  /* corretor do navegador: sublinha erros e sugere a correção (clique direito ou toque longo) */
  [titulo, conteudo].forEach(function (c) {
    c.setAttribute('spellcheck', 'true');
    c.setAttribute('lang', 'pt-BR');
    c.setAttribute('autocorrect', 'on');
    c.setAttribute('autocapitalize', 'sentences');
  });

  var atual = null;
  var timer = null;
  var desfazerHtml = null;
  var fixa = false; /* mantém a mensagem da correção até a pessoa voltar a digitar */

  function agoraISO() { return new Date().toISOString(); }
  function notas() {
    if (!Array.isArray(dados.notas)) dados.notas = [];
    return dados.notas;
  }
  function achar(id) {
    var l = notas();
    for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i];
    return null;
  }
  function escapar(t) {
    return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  /* só formatação simples: nada de scripts, imagens ou atributos */
  function sanear(html) {
    var doc = new DOMParser().parseFromString('<body>' + (html || '') + '</body>', 'text/html');
    var OK = { B: 1, STRONG: 1, I: 1, EM: 1, U: 1, UL: 1, OL: 1, LI: 1, DIV: 1, P: 1 };
    function limpar(no) {
      var saida = '';
      no.childNodes.forEach(function (f) {
        if (f.nodeType === 3) { saida += escapar(f.nodeValue); return; }
        if (f.nodeType !== 1) return;
        var t = f.tagName;
        if (t === 'SCRIPT' || t === 'STYLE') return;
        if (t === 'BR') { saida += '<br>'; return; }
        var interno = limpar(f);
        saida += OK[t] ? '<' + t.toLowerCase() + '>' + interno + '</' + t.toLowerCase() + '>' : interno;
      });
      return saida;
    }
    return limpar(doc.body);
  }
  function textoDe(html) {
    var d = document.createElement('div');
    d.innerHTML = sanear(html);
    return (d.textContent || '').replace(/\s+/g, ' ').trim();
  }
  function hora() {
    return new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }
  function msg(txt, tipo) {
    status.textContent = txt;
    status.className = tipo ? 'nf-' + tipo : '';
  }
  function msgFixa(txt, tipo) {
    msg(txt, tipo);
    fixa = true;
  }

  /* ---------- lista de páginas ---------- */
  function desenharLista() {
    var q = (busca.value || '').trim().toLowerCase();
    var ordenadas = notas().slice().sort(function (a, b) {
      return String(b.atualizadoEm || '').localeCompare(String(a.atualizadoEm || ''));
    }).filter(function (n) {
      if (!q) return true;
      return (n.titulo || '').toLowerCase().indexOf(q) >= 0 || textoDe(n.html).toLowerCase().indexOf(q) >= 0;
    });
    lista.textContent = '';
    if (!ordenadas.length) {
      var v = document.createElement('div');
      v.className = 'home-vazio nota-vazia';
      v.textContent = q ? 'Nenhuma página encontrada.' : 'Nenhuma página criada.';
      lista.appendChild(v);
      return;
    }
    ordenadas.forEach(function (n) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'nota-pagina' + (n.id === atual ? ' sel' : '');
      var t = document.createElement('strong');
      t.textContent = n.titulo || 'Sem título';
      var pequeno = document.createElement('small');
      var trecho = textoDe(n.html).slice(0, 40);
      pequeno.textContent = new Date(n.atualizadoEm || Date.now()).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }) +
        (trecho ? ' · ' + trecho : '');
      b.appendChild(t);
      b.appendChild(pequeno);
      b.addEventListener('click', function () { selecionar(n.id); });
      lista.appendChild(b);
    });
  }

  function habilitar(sim) {
    titulo.disabled = !sim;
    conteudo.setAttribute('contenteditable', sim ? 'true' : 'false');
    btnExcluir.disabled = !sim;
    btnCorrigir.disabled = !sim;
    if (!sim) btnTarefa.disabled = true;
  }
  function selecionar(id) {
    gravarAgora();
    var n = achar(id);
    atual = n ? n.id : null;
    desfazerHtml = null;
    btnDesfazer.hidden = true;
    if (!n) {
      titulo.value = '';
      conteudo.innerHTML = '';
      habilitar(false);
      msg('Nenhuma página selecionada');
      desenharLista();
      return;
    }
    titulo.value = n.titulo || '';
    conteudo.innerHTML = sanear(n.html);
    habilitar(true);
    msg('Salvo');
    desenharLista();
  }

  /* ---------- gravar (sozinho, enquanto digita) ---------- */
  function gravarAgora() {
    clearTimeout(timer);
    timer = null;
    var n = achar(atual);
    if (!n) return;
    var novoTitulo = titulo.value;
    var novoHtml = sanear(conteudo.innerHTML);
    if (n.titulo === novoTitulo && n.html === novoHtml) return;
    n.titulo = novoTitulo;
    n.html = novoHtml;
    n.atualizadoEm = agoraISO();
    salvarDados();
    if (!fixa) msg('Salvo às ' + hora());
    desenharLista();
  }
  function agendarGravacao() {
    if (!fixa) msg('Salvando...');
    clearTimeout(timer);
    timer = setTimeout(gravarAgora, 600);
  }
  titulo.addEventListener('input', function () { fixa = false; agendarGravacao(); });
  conteudo.addEventListener('input', function () {
    fixa = false;
    agendarGravacao();
    btnDesfazer.hidden = true;
    desfazerHtml = null;
  });
  window.addEventListener('beforeunload', gravarAgora);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') gravarAgora();
  });

  /* ---------- nova página, excluir, buscar ---------- */
  btnNova.addEventListener('click', function () {
    gravarAgora();
    var n = {
      id: 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      titulo: '',
      html: '',
      criadoEm: agoraISO(),
      atualizadoEm: agoraISO()
    };
    notas().unshift(n);
    salvarDados();
    busca.value = '';
    selecionar(n.id);
    titulo.focus();
    setTimeout(function () { titulo.focus(); }, 30);
  });
  btnExcluir.addEventListener('click', function () {
    var n = achar(atual);
    if (!n) return;
    if (!confirm('Excluir a página "' + (n.titulo || 'Sem título') + '"? Isso não pode ser desfeito.')) return;
    dados.notas = notas().filter(function (x) { return x.id !== n.id; });
    atual = null;
    salvarDados();
    var prox = notas().slice().sort(function (a, b) {
      return String(b.atualizadoEm || '').localeCompare(String(a.atualizadoEm || ''));
    })[0];
    selecionar(prox ? prox.id : null);
    msgFixa('Página excluída');
  });
  busca.addEventListener('input', desenharLista);

  /* ---------- formatação ---------- */
  barra.querySelectorAll('[data-nota-comando]').forEach(function (b) {
    b.addEventListener('mousedown', function (e) { e.preventDefault(); });
    b.addEventListener('click', function () {
      if (conteudo.getAttribute('contenteditable') !== 'true') return;
      conteudo.focus();
      document.execCommand(b.getAttribute('data-nota-comando'), false, null);
      agendarGravacao();
    });
  });

  /* ---------- texto selecionado vira tarefa ---------- */
  function selecaoNoEditor() {
    var sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return '';
    if (!conteudo.contains(sel.anchorNode) || !conteudo.contains(sel.focusNode)) return '';
    return sel.toString().replace(/\s+/g, ' ').trim();
  }
  document.addEventListener('selectionchange', function () {
    btnTarefa.disabled = !selecaoNoEditor();
  });
  btnTarefa.addEventListener('mousedown', function (e) { e.preventDefault(); });
  btnTarefa.addEventListener('click', function () {
    var t = selecaoNoEditor();
    if (!t) return;
    var tipo = (typeof ambiente !== 'undefined' && ambiente === 'profissional') ? 'profissional' : 'pessoal';
    dados.itens.unshift({
      id: String(Date.now()),
      texto: t.slice(0, 500),
      tipo: tipo,
      projetoId: null,
      origem: 'nota',
      status: 'afazer',
      urgente: false,
      importante: false,
      prazo: null,
      criadoEm: agoraISO()
    });
    salvarDados();
    renderizar();
    msgFixa('Tarefa criada a partir do texto', 'aviso');
    btnTarefa.disabled = true;
  });

  /* ---------- botões novos: autocorreção e correção por IA ---------- */
  var sep = document.createElement('span');
  sep.className = 'nf-sep';
  var btnAuto = document.createElement('button');
  btnAuto.type = 'button';
  btnAuto.id = 'btnNotaAuto';
  btnAuto.title = 'Corrigir palavras comuns automaticamente enquanto você digita';
  var btnCorrigir = document.createElement('button');
  btnCorrigir.type = 'button';
  btnCorrigir.id = 'btnNotaCorrigir';
  btnCorrigir.className = 'nf-ia';
  btnCorrigir.disabled = true;
  btnCorrigir.title = 'Corrigir ortografia e pontuação da página com IA';
  btnCorrigir.innerHTML = '<span class="nf-robo nf-robo-parado" aria-hidden="true"></span>Corrigir';
  var btnDesfazer = document.createElement('button');
  btnDesfazer.type = 'button';
  btnDesfazer.id = 'btnNotaDesfazer';
  btnDesfazer.hidden = true;
  btnDesfazer.title = 'Voltar ao texto antes da correção';
  btnDesfazer.textContent = '↶ Desfazer correção';
  barra.appendChild(sep);
  barra.appendChild(btnAuto);
  barra.appendChild(btnCorrigir);
  barra.appendChild(btnDesfazer);
  [btnAuto, btnCorrigir, btnDesfazer].forEach(function (b) {
    b.addEventListener('mousedown', function (e) { e.preventDefault(); });
  });

  var autoLigada = true;
  try { autoLigada = localStorage.getItem('nowfind_autocorrecao') !== '0'; } catch (e) {}
  function desenharAuto() {
    btnAuto.textContent = 'Aa';
    btnAuto.classList.toggle('nf-ativo', autoLigada);
    btnAuto.setAttribute('aria-pressed', autoLigada ? 'true' : 'false');
    btnAuto.title = autoLigada
      ? 'Autocorreção ligada: corrige palavras comuns enquanto você digita (clique para desligar)'
      : 'Autocorreção desligada (clique para ligar)';
  }
  desenharAuto();
  btnAuto.addEventListener('click', function () {
    autoLigada = !autoLigada;
    try { localStorage.setItem('nowfind_autocorrecao', autoLigada ? '1' : '0'); } catch (e) {}
    desenharAuto();
  });

  /* ---------- autocorreção ao digitar ---------- */
  var DIC = {
    voce: 'você', voces: 'vocês', vc: 'você', vcs: 'vocês', nao: 'não', tb: 'também', tbm: 'também', tambem: 'também',
    pq: 'porque', q: 'que', eh: 'é', entao: 'então', ate: 'até', ja: 'já', sao: 'são', estao: 'estão',
    porem: 'porém', alem: 'além', apos: 'após', atras: 'atrás', amanha: 'amanhã', tres: 'três', mae: 'mãe', irmao: 'irmão',
    reuniao: 'reunião', acao: 'ação', informacao: 'informação', atencao: 'atenção', solucao: 'solução', situacao: 'situação',
    funcao: 'função', operacao: 'operação', producao: 'produção', manutencao: 'manutenção', seguranca: 'segurança',
    experiencia: 'experiência', importancia: 'importância', urgencia: 'urgência', necessario: 'necessário', possivel: 'possível',
    tecnico: 'técnico', proximo: 'próximo', ultimo: 'último', unico: 'único', numero: 'número', codigo: 'código',
    pagina: 'página', horario: 'horário', calendario: 'calendário', relatorio: 'relatório', conteudo: 'conteúdo',
    precisao: 'precisão', decisao: 'decisão', revisao: 'revisão', minimo: 'mínimo', maximo: 'máximo',
    responsavel: 'responsável', disponivel: 'disponível', area: 'área', historico: 'histórico', padrao: 'padrão',
    criterio: 'critério'
  };
  var LETRA = /[\p{L}\p{N}_]/u;
  var ultimaAuto = null;

  function ajustarCaixa(orig, novo) {
    if (orig.length > 1 && orig === orig.toUpperCase()) return novo.toUpperCase();
    if (orig[0] !== orig[0].toLowerCase()) return novo.charAt(0).toUpperCase() + novo.slice(1);
    return novo;
  }
  function inicioDeFrase(no, inicio) {
    var antes = no.data.slice(0, inicio).replace(/\s+$/, '');
    if (antes) return /[.!?]$/.test(antes);
    var p = no.previousSibling;
    var pai = no.parentNode;
    var blocoOk = pai === conteudo || /^(DIV|P|LI)$/.test(pai.tagName);
    return blocoOk && (!p || p.nodeName === 'BR');
  }
  function autoCorrigir(e) {
    if (!autoLigada || e.isComposing || e.inputType !== 'insertText' || !e.data) return;
    if (!/^[\s.,;:!?)]$/.test(e.data)) return;
    var sel = window.getSelection();
    if (!sel || !sel.isCollapsed || sel.rangeCount === 0) return;
    var no = sel.anchorNode;
    if (!no || no.nodeType !== 3 || !conteudo.contains(no)) return;
    var pos = sel.anchorOffset;
    var fimPal = pos - 1;
    var ini = fimPal;
    while (ini > 0 && LETRA.test(no.data.charAt(ini - 1))) ini--;
    var pal = no.data.slice(ini, fimPal);
    if (!pal) return;
    var prox = no.data.charAt(ini - 1);
    if (prox === '@' || prox === '/' || prox === '.' && /[a-z0-9]/i.test(no.data.charAt(ini - 2))) return;
    var nova = pal;
    var chave = pal.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(DIC, chave) && /^\p{L}+$/u.test(pal)) nova = ajustarCaixa(pal, DIC[chave]);
    if (/^\p{Ll}{2,}$/u.test(nova) && inicioDeFrase(no, ini)) nova = nova.charAt(0).toUpperCase() + nova.slice(1);
    if (nova === pal) return;
    no.data = no.data.slice(0, ini) + nova + no.data.slice(fimPal);
    var r = document.createRange();
    var novaPos = pos + (nova.length - pal.length);
    r.setStart(no, novaPos);
    r.collapse(true);
    sel.removeAllRanges();
    sel.addRange(r);
    ultimaAuto = { no: no, ini: ini, antes: pal, depois: nova, posApos: novaPos };
  }
  conteudo.addEventListener('input', autoCorrigir);
  /* Backspace logo depois de uma correção volta ao que foi digitado */
  conteudo.addEventListener('keydown', function (e) {
    if (e.key !== 'Backspace' || !ultimaAuto) return;
    var sel = window.getSelection();
    var u = ultimaAuto;
    ultimaAuto = null;
    if (!sel || !sel.isCollapsed || sel.anchorNode !== u.no || sel.anchorOffset !== u.posApos) return;
    if (u.no.data.substr(u.ini, u.depois.length) !== u.depois) return;
    e.preventDefault();
    u.no.data = u.no.data.slice(0, u.ini) + u.antes + u.no.data.slice(u.ini + u.depois.length);
    var r = document.createRange();
    r.setStart(u.no, u.posApos + (u.antes.length - u.depois.length));
    r.collapse(true);
    sel.removeAllRanges();
    sel.addRange(r);
    agendarGravacao();
  });
  conteudo.addEventListener('click', function () { ultimaAuto = null; });

  /* ---------- correção completa por IA ---------- */
  function nosDeTexto() {
    var saida = [];
    var it = document.createTreeWalker(conteudo, NodeFilter.SHOW_TEXT, null);
    var n;
    while ((n = it.nextNode())) if (n.nodeValue.trim()) saida.push(n);
    return saida;
  }
  btnCorrigir.addEventListener('click', async function () {
    if (conteudo.getAttribute('contenteditable') !== 'true') return;
    gravarAgora();
    var nos = nosDeTexto();
    if (!nos.length) { msg('Escreva algo para corrigir.', 'erro'); return; }
    var textos = nos.map(function (n) { return n.nodeValue; });
    var rotuloAntes = btnCorrigir.innerHTML;
    btnCorrigir.disabled = true;
    btnCorrigir.textContent = 'Corrigindo...';
    msg('A IA está revisando o texto...');
    try {
      var r = await fetch(URL_CONTA + '/ia/corrigir', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tokenAtual() },
        body: JSON.stringify({ blocos: textos })
      });
      var j = {};
      try { j = await r.json(); } catch (e) {}
      if (!r.ok || !j.ok) throw new Error(j.erro || 'Não foi possível corrigir agora.');
      var antesHtml = conteudo.innerHTML;
      var mudou = 0;
      nos.forEach(function (no, i) {
        var orig = textos[i];
        var novo = String(j.blocos[i] == null ? orig : j.blocos[i]);
        var lead = (orig.match(/^\s*/) || [''])[0];
        var trail = (orig.match(/\s*$/) || [''])[0];
        var final = lead + novo.trim() + trail;
        if (final !== orig) {
          no.nodeValue = final;
          mudou++;
        }
      });
      if (mudou) {
        desfazerHtml = antesHtml;
        btnDesfazer.hidden = false;
        fixa = false;
        agendarGravacao();
        msgFixa(mudou === 1 ? '1 trecho corrigido' : mudou + ' trechos corrigidos', 'aviso');
      } else {
        msgFixa('Nada para corrigir. O texto já está certo.', 'aviso');
      }
    } catch (e) {
      msgFixa(e.message || 'Não foi possível corrigir agora.', 'erro');
    } finally {
      btnCorrigir.disabled = false;
      btnCorrigir.innerHTML = rotuloAntes;
    }
  });
  btnDesfazer.addEventListener('click', function () {
    if (desfazerHtml === null) return;
    conteudo.innerHTML = sanear(desfazerHtml);
    desfazerHtml = null;
    btnDesfazer.hidden = true;
    agendarGravacao();
    msgFixa('Correção desfeita', 'aviso');
  });

  /* ---------- mantém a lista em dia quando os dados mudam (login, sincronização) ---------- */
  var renderizarBase = renderizar;
  renderizar = function () {
    renderizarBase();
    if (atual && !achar(atual)) selecionar(null);
    else desenharLista();
  };
  habilitar(false);
  desenharLista();
})();
/* ===== AJUSTES 40 - FIM ===== */
/* ===== AJUSTES 41 - ÍCONES DA BARRA NO MESMO ESTILO ===== */
(function () {
  if (document.getElementById('nfEstiloIcones')) return;
  var s = document.createElement('style');
  s.id = 'nfEstiloIcones';
  s.textContent =
    '.nf-ico-svg{display:inline-grid;place-items:center;line-height:0}' +
    '.nf-ico-svg svg{width:23px;height:23px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}' +
    '.semproj-topo .nf-ico-svg svg{width:18px;height:18px;vertical-align:-3px;margin-right:2px}';
  document.head.appendChild(s);

  var SVG = {
    tarefas: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="4" width="14" height="17" rx="2.6"/><path d="M9 4h6v3H9z"/><path d="M9 14l2 2 4-4"/></svg>',
    config: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    pessoal: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v9a1 1 0 0 0 1 1h4v-5h4v5h4a1 1 0 0 0 1-1v-9"/></svg>',
    profissional: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7"/><path d="M3 13h18"/></svg>',
    compartilhado: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8.5" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><circle cx="17" cy="9.5" r="2.4"/><path d="M16.5 14.6c2.6.1 4.5 1.9 4.5 4.4"/></svg>'
  };

  function trocar(el, svg) {
    if (!el || el.getAttribute('data-nf-svg') === '1') return;
    el.innerHTML = svg;
    el.classList.add('nf-ico-svg');
    el.setAttribute('data-nf-svg', '1');
  }
  function aplicar() {
    var nav = document.querySelector('nav');
    if (nav) {
      trocar(nav.querySelector('.btn-semproj .nf-emo'), SVG.tarefas);
      trocar(nav.querySelector('#btnConfigLateral .nf-emo'), SVG.config);
      nav.querySelectorAll('.amb-lateral button[data-amb]').forEach(function (b) {
        trocar(b.querySelector('.nf-emo'), SVG[b.getAttribute('data-amb')] || '');
      });
    }
    /* celular: o "Tarefas sem projeto" do topo */
    document.querySelectorAll('.btn-semproj.semproj-topo .sp-rot').forEach(function (r) {
      if (r.getAttribute('data-nf-svg') === '1') return;
      var t = r.textContent.replace(/^\S+\s+/, '');
      r.textContent = '';
      var ico = document.createElement('span');
      ico.className = 'nf-ico-svg';
      ico.innerHTML = SVG.tarefas;
      r.appendChild(ico);
      r.appendChild(document.createTextNode(' ' + t));
      r.setAttribute('data-nf-svg', '1');
    });
  }
  aplicar();
  var ocupado = false;
  new MutationObserver(function () {
    if (ocupado) return;
    ocupado = true;
    setTimeout(function () { aplicar(); ocupado = false; }, 80);
  }).observe(document.body, { childList: true, subtree: true });
})();
/* ===== AJUSTES 41 - FIM ===== */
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
    '#painelHoje .stats div[data-alvo="andamento"]{--c:#4F8CFF}',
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
/* ===== AJUSTES 44 - ASSISTENTE (no lugar dos botões Texto, Áudio e Arquivo) ===== */
(function () {
  var cartao = document.querySelector('#view-hoje .captura');
  if (!cartao || document.getElementById('nfAssist')) return;

  var MAX_GRAVACAO = 90;               /* segundos */
  var DESTRUTIVAS = { evento_excluir: 1, tarefa_excluir: 1, projeto_excluir: 1, nota_excluir: 1, avulso_excluir: 1 };
  var STATUS_NOMES = { afazer: 'A fazer', andamento: 'Em andamento', aguardando: 'Aguardando', realizado: 'Realizado', validado: 'Validado' };
  var MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var DIAS_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

  var as = { historico: [], ocupado: false, gravando: false, desfazer: [], gravador: null, fluxo: null, timer: null, segundos: 0, cancelar: false, seq: 0 };

  /* ---------- utilidades ---------- */
  function h(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function svg(corpo) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + corpo + '</svg>';
  }
  var ICO = {
    mic: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>'),
    parar: svg('<rect x="6.5" y="6.5" width="11" height="11" rx="2.5" fill="currentColor"/>'),
    enviar: svg('<path d="M21.5 3.5L10.2 14.8"/><path d="M21.5 3.5l-7 17-4.3-7.7L2.5 9z"/>'),
    x: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
    ok: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    aviso: svg('<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17.5h.01"/>'),
    voltar: svg('<path d="M9 7L4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 0 12h-2" transform="translate(0 -4)"/>'),
    faisca: '<span class="nf-robo nf-robo-parado" aria-hidden="true"></span>'
  };
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function iso16(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function paraData(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(String(s || ''));
    if (!m) return null;
    return new Date(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : 0, m[5] ? +m[5] : 0, 0, 0);
  }
  function fmtData(d, comHora) {
    return DIAS_CURTOS[d.getDay()] + ', ' + d.getDate() + ' ' + MESES_CURTOS[d.getMonth()] + (comHora ? ' às ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) : '');
  }
  function fmtPrazo(s) {
    var d = paraData(s);
    return d ? fmtData(d, false) : s;
  }
  function norm(t) {
    return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
  }
  function aspas(t) { return '“' + t + '”'; }
  function novoIdItem() {
    as.seq = (as.seq + 1) % 100;
    return String(Date.now()) + pad(as.seq);
  }
  function ambiente() {
    var a = typeof ambienteAtual === 'function' ? ambienteAtual() : 'pessoal';
    return a === 'profissional' ? 'profissional' : 'pessoal';
  }
  function escaparHtml(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function textoParaHtml(t) {
    return String(t || '').replace(/\r\n/g, '\n').split('\n').map(function (l) {
      return l.trim() ? '<div>' + escaparHtml(l) + '</div>' : '<div><br></div>';
    }).join('');
  }
  function htmlParaTexto(html) {
    var d = document.createElement('div');
    d.innerHTML = String(html || '').replace(/<\/(div|p|li)>/gi, '</$1>\n').replace(/<br\s*\/?>/gi, '\n');
    return (d.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
  }

  /* ---------- aparência ---------- */
  var estilo = document.createElement('style');
  estilo.id = 'nfEstiloAssist';
  estilo.textContent = [
    '#view-hoje .captura .opcoes{display:none !important}',
    '#view-hoje .captura.nf-assistente{display:flex;flex-direction:column}',
    '@media (min-width:900px){#view-hoje:not(.oculto){grid-template-rows:auto 1fr}}',
    '#view-hoje #cardRevisao,#view-hoje .saudacao{align-self:start}',
    '#view-hoje .captura.nf-assistente::after{pointer-events:none}',
    '.nf-as-topo{position:relative;z-index:2;display:flex;align-items:flex-start;justify-content:space-between;gap:10px}',
    '.nf-as-topo h3{display:flex;align-items:center;gap:8px}',
    '.nf-as-topo h3 svg{width:22px;height:22px}',
    '.nf-as-limpar{border:none;border-radius:10px;padding:6px 10px;background:rgba(255,255,255,.18);color:inherit;font:inherit;font-size:12px;font-weight:700;cursor:pointer}',
    '.nf-as{position:relative;z-index:1;display:flex;flex-direction:column;flex:1;min-height:0;gap:10px}',
    '.nf-as-msgs{flex:1;min-height:150px;max-height:330px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding:4px 2px;-webkit-overflow-scrolling:touch}',
    '.nf-as-msgs:empty{display:none}',
    '@media (max-width:700px){.nf-as-msgs{max-height:46vh}}',
    '.nf-as-chips{display:flex;flex-wrap:wrap;gap:7px}',
    '.nf-as-chips[hidden],.nf-as-limpar[hidden],.nf-as-voz button[hidden]{display:none !important}',
    '.nf-as-chips button{border:1px solid rgba(255,255,255,.35);border-radius:999px;padding:7px 12px;background:rgba(255,255,255,.14);color:inherit;font:inherit;font-size:12.5px;font-weight:600;cursor:pointer;text-align:left}',
    '.nf-as-chips button:hover{background:rgba(255,255,255,.26)}',
    '.nf-as-msg{max-width:94%;padding:9px 13px;border-radius:16px;font-size:14px;line-height:1.42;white-space:pre-wrap;overflow-wrap:anywhere}',
    '.nf-as-msg.eu{align-self:flex-end;background:rgba(255,255,255,.24);border-bottom-right-radius:5px}',
    '.nf-as-msg.ia{align-self:flex-start;background:rgba(0,0,0,.2);border-bottom-left-radius:5px}',
    '.nf-as-msg.pensando{opacity:.85;font-style:italic}',
    '.nf-as-resultados{align-self:stretch;display:flex;flex-direction:column;gap:6px;padding:10px 12px;border-radius:14px;background:rgba(255,255,255,.95);color:#14172B}',
    '.nf-as-linha{display:flex;align-items:flex-start;gap:8px;font-size:13px;line-height:1.35}',
    '.nf-as-linha svg{flex:none;width:17px;height:17px;margin-top:1px}',
    '.nf-as-linha.ok svg{color:#14935B}.nf-as-linha.erro svg{color:#D93A3A}',
    '.nf-as-linha span{min-width:0;overflow-wrap:anywhere}',
    '.nf-as-acoes{display:flex;flex-wrap:wrap;gap:8px;margin-top:4px}',
    '.nf-as-acoes button{display:inline-flex;align-items:center;gap:6px;border:1px solid #D5D9E6;border-radius:11px;padding:7px 12px;background:#fff;color:#14172B;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer}',
    '.nf-as-acoes button svg{width:15px;height:15px}',
    '.nf-as-acoes button.perigo{background:#D93A3A;border-color:#D93A3A;color:#fff}',
    '.nf-as-acoes button:disabled{opacity:.5;cursor:default}',
    '.nf-as-confirma{border:2px solid #D93A3A}',
    '.nf-as-confirma b{font-size:13px}',
    '.nf-as-form{display:flex;align-items:flex-end;gap:8px;padding:6px;border-radius:20px;background:rgba(255,255,255,.96);box-shadow:0 8px 22px rgba(0,0,0,.2)}',
    '.nf-as-form textarea{flex:1;min-width:0;min-height:42px;max-height:120px;resize:none;border:none;outline:none;background:transparent;color:#14172B;font:inherit;font-size:15px;line-height:1.35;padding:10px 6px 10px 12px}',
    '.nf-as-form textarea::placeholder{color:#737789}',
    '.nf-as-btn{flex:none;width:42px;height:42px;display:grid;place-items:center;border:none;border-radius:50%;cursor:pointer}',
    '.nf-as-btn svg{width:21px;height:21px}',
    '.nf-as-mic{background:#EEF0F8;color:#14172B}',
    '.nf-as-mic.gravando{background:#E5202E;color:#fff;animation:nfAsPulso 1.1s infinite}',
    '@keyframes nfAsPulso{0%{box-shadow:0 0 0 0 rgba(229,32,46,.5)}70%{box-shadow:0 0 0 12px rgba(229,32,46,0)}100%{box-shadow:0 0 0 0 rgba(229,32,46,0)}}',
    '.nf-as-enviar{background:var(--grad-acento,var(--azul,#2F5BFF));color:var(--on-acento,#fff)}',
    '.nf-as-enviar:disabled{opacity:.4;cursor:default}',
    '.nf-as-voz{display:none;align-items:center;gap:10px;padding:8px 12px;border-radius:14px;background:rgba(229,32,46,.9);color:#fff;font-size:13px;font-weight:700}',
    '.nf-as-voz.ativo{display:flex}',
    '.nf-as-voz span{flex:1}',
    '.nf-as-voz button{border:none;border-radius:10px;padding:6px 10px;background:rgba(255,255,255,.25);color:#fff;font:inherit;font-size:12px;font-weight:700;cursor:pointer}',
    '.nf-as-dica{font-size:11.5px;opacity:.8}'
  ].join('\n');
  document.head.appendChild(estilo);

  /* ---------- o cartão vira o assistente ---------- */
  cartao.classList.add('nf-assistente');
  var titulo = cartao.querySelector('h3');
  var subtitulo = cartao.querySelector('p');
  var topo = h('div', 'nf-as-topo');
  var colTitulo = h('div');
  if (titulo) {
    titulo.textContent = '';
    var ic = document.createElement('span');
    ic.innerHTML = ICO.faisca;
    titulo.appendChild(ic.firstChild);
    titulo.appendChild(document.createTextNode('Assistente'));
    colTitulo.appendChild(titulo);
  }
  if (subtitulo) {
    subtitulo.textContent = 'Peça o que precisar: agenda, tarefas, projetos e anotações. Escreva ou fale.';
    colTitulo.appendChild(subtitulo);
  }
  var btnLimpar = h('button', 'nf-as-limpar', 'Limpar');
  btnLimpar.type = 'button';
  btnLimpar.hidden = true;
  topo.appendChild(colTitulo);
  topo.appendChild(btnLimpar);
  cartao.insertBefore(topo, cartao.firstChild);

  var raiz = h('div', 'nf-as');
  raiz.id = 'nfAssist';
  var msgs = h('div', 'nf-as-msgs');
  msgs.setAttribute('aria-live', 'polite');
  var chips = h('div', 'nf-as-chips');
  [
    'O que eu tenho hoje?',
    'Marcar dentista amanhã às 9h',
    'Criar tarefa: ligar para o cliente até sexta',
    'Anotar: ideias para a reunião de segunda'
  ].forEach(function (t) {
    var b = h('button', null, t);
    b.type = 'button';
    b.addEventListener('click', function () { enviarPedido(t); });
    chips.appendChild(b);
  });
  var faixaVoz = h('div', 'nf-as-voz');
  var vozTxt = h('span', null, 'Ouvindo...');
  var btnCancelaVoz = h('button', null, 'Cancelar');
  btnCancelaVoz.type = 'button';
  faixaVoz.appendChild(vozTxt);
  faixaVoz.appendChild(btnCancelaVoz);
  var form = h('form', 'nf-as-form');
  var campo = document.createElement('textarea');
  campo.rows = 1;
  campo.maxLength = 1500;
  campo.id = 'nfAssistCampo';
  campo.placeholder = 'Escreva ou fale o que precisa...';
  campo.setAttribute('aria-label', 'Pedir ao assistente');
  var btnMic = h('button', 'nf-as-btn nf-as-mic');
  btnMic.type = 'button';
  btnMic.id = 'nfAssistMic';
  btnMic.title = 'Falar com o assistente';
  btnMic.setAttribute('aria-label', 'Falar com o assistente');
  btnMic.innerHTML = ICO.mic;
  var btnEnviar = h('button', 'nf-as-btn nf-as-enviar');
  btnEnviar.type = 'submit';
  btnEnviar.id = 'nfAssistEnviar';
  btnEnviar.title = 'Enviar';
  btnEnviar.setAttribute('aria-label', 'Enviar');
  btnEnviar.disabled = true;
  btnEnviar.innerHTML = ICO.enviar;
  form.appendChild(campo);
  form.appendChild(btnMic);
  form.appendChild(btnEnviar);
  raiz.appendChild(msgs);
  raiz.appendChild(chips);
  raiz.appendChild(faixaVoz);
  raiz.appendChild(form);
  cartao.appendChild(raiz);

  function semLogin() { return typeof tokenAtual !== 'function' || !tokenAtual(); }
  function rolarFim() { msgs.scrollTop = msgs.scrollHeight; }
  function ajustarCampo() {
    campo.style.height = 'auto';
    campo.style.height = Math.min(campo.scrollHeight, 120) + 'px';
    btnEnviar.disabled = as.ocupado || !campo.value.trim();
  }
  function mensagem(classe, texto) {
    var m = h('div', 'nf-as-msg ' + classe, texto);
    if (classe.indexOf('ia') === 0) {
      var robo = h('span', 'nf-robo nf-robo-' + (classe.indexOf('pensando') >= 0 ? 'pensando' : classe.indexOf('encontrei') >= 0 ? 'encontrei' : 'parado'));
      robo.setAttribute('aria-hidden','true');
      m.insertBefore(robo,m.firstChild);
    }
    msgs.appendChild(m);
    chips.hidden = true;
    btnLimpar.hidden = false;
    rolarFim();
    return m;
  }
  function bloco() {
    var b = h('div', 'nf-as-resultados');
    msgs.appendChild(b);
    rolarFim();
    return b;
  }
  function linha(pai, ok, texto) {
    var l = h('div', 'nf-as-linha ' + (ok ? 'ok' : 'erro'));
    var i = document.createElement('span');
    i.innerHTML = ok ? ICO.ok : ICO.aviso;
    l.appendChild(i.firstChild);
    l.appendChild(h('span', null, texto));
    pai.appendChild(l);
    rolarFim();
  }

  campo.addEventListener('input', ajustarCampo);
  campo.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && window.matchMedia('(pointer:fine)').matches) {
      e.preventDefault();
      form.requestSubmit ? form.requestSubmit() : btnEnviar.click();
    }
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var t = campo.value.trim();
    if (!t || as.ocupado) return;
    campo.value = '';
    ajustarCampo();
    enviarPedido(t);
  });
  btnLimpar.addEventListener('click', function () {
    as.historico = [];
    as.desfazer = [];
    msgs.textContent = '';
    chips.hidden = false;
    btnLimpar.hidden = true;
  });

  /* ---------- o que o assistente enxerga ---------- */
  var cacheEventos = {};
  async function eventosDaJanela() {
    cacheEventos = {};
    var ini = new Date(); ini.setHours(0, 0, 0, 0); ini.setDate(ini.getDate() - 7);
    var fim = new Date(); fim.setHours(0, 0, 0, 0); fim.setDate(fim.getDate() + 60);
    var qs = '?inicio=' + encodeURIComponent(ini.toISOString()) + '&fim=' + encodeURIComponent(fim.toISOString()) + '&tipo=todos';
    var lista = [];
    try {
      var r = await apiEventosHome(qs, 'GET');
      if (r.dados && r.dados.ok) lista = r.dados.eventos || [];
      lista.forEach(function (e) { cacheEventos[e.id] = e; });
    } catch (e) {}
    var recebidos = [];
    try {
      var c = await apiEventosHome('/convidados' + qs, 'GET');
      if (c.dados && c.dados.ok) recebidos = c.dados.recebidos || [];
    } catch (e) {}
    return { meus: lista, recebidos: recebidos };
  }
  async function avulsosComTarefas() {
    var saida = [];
    try {
      var r = await apiBruta('', 'GET');
      var lista = ((r.j && r.j.espacos) || []).filter(function (e) { return e.tipo === 'projeto'; }).slice(0, 10);
      await Promise.all(lista.map(async function (e) {
        var item = { id: e.id, n: e.nome, tarefas: [] };
        try {
          var p = await apiBruta('/projetos?id=' + encodeURIComponent(e.id), 'GET');
          var proj = ((p.j && p.j.projetos) || [])[0];
          if (proj) {
            var d = JSON.parse(proj.conteudo);
            (d.tarefas || []).slice(0, 40).forEach(function (t) {
              item.tarefas.push({ id: t.id, t: String(t.texto || '').slice(0, 100), s: t.status, p: t.prazo || undefined });
            });
          }
        } catch (er) {}
        saida.push(item);
      }));
    } catch (e) {}
    return saida;
  }
  async function montarContexto() {
    var ev = await eventosDaJanela();
    var agora = new Date();
    var tarefas = (dados.itens || []).filter(function (i) { return i.status !== 'validado'; })
      .sort(function (a, b) { return String(b.criadoEm || '').localeCompare(String(a.criadoEm || '')); }).slice(0, 200)
      .map(function (i) {
        var o = { id: i.id, t: String(i.texto || '').slice(0, 100), s: i.status, tp: i.tipo };
        if (i.prazo) o.p = String(i.prazo).slice(0, 10);
        if (i.projetoId) o.pr = i.projetoId;
        if (i.urgente) o.u = 1;
        if (i.importante) o.im = 1;
        return o;
      });
    var notas = (dados.notas || []).slice().sort(function (a, b) { return String(b.atualizadoEm || '').localeCompare(String(a.atualizadoEm || '')); })
      .slice(0, 40).map(function (n, idx) {
        return { id: n.id, t: n.titulo || 'Sem título', x: htmlParaTexto(n.html).slice(0, idx < 8 ? 1500 : 120) };
      });
    var eventos = ev.meus.slice(0, 150).map(function (e) {
      var o = { id: e.id, t: e.titulo, i: iso16(new Date(e.inicio)), f: iso16(new Date(e.fim)), tp: e.tipo };
      if (Number(e.dia_inteiro) === 1 || e.dia_inteiro === true) o.d = 1;
      if (e.local) o.l = e.local;
      return o;
    });
    ev.recebidos.slice(0, 30).forEach(function (e) {
      eventos.push({ id: e.id, t: e.titulo + ' (convite, não editável)', i: iso16(new Date(e.inicio)), f: iso16(new Date(e.fim)), tp: e.tipo, c: 1 });
    });
    return {
      agora: iso16(agora),
      ambiente: ambiente(),
      eventos: eventos,
      tarefas: tarefas,
      projetos: (dados.projetos || []).slice(0, 60).map(function (p) { return { id: p.id, n: p.nome, tp: p.tipo }; }),
      notas: notas,
      avulsos: await avulsosComTarefas()
    };
  }

  /* ---------- executar as ações ---------- */
  function resolverProjeto(idOuNome) {
    if (!idOuNome) return null;
    var p = acharProjeto(idOuNome);
    if (p) return p;
    var n = norm(idOuNome);
    return (dados.projetos || []).filter(function (x) { return norm(x.nome) === n; })[0] || null;
  }
  var avulsosCriados = {};     /* nome -> id, para tarefas no projeto avulso criado no mesmo pedido */
  async function listaAvulsos() {
    var r = await apiBruta('', 'GET');
    return ((r.j && r.j.espacos) || []).filter(function (e) { return e.tipo === 'projeto'; });
  }
  async function resolverAvulso(idOuNome) {
    if (avulsosCriados[norm(idOuNome)]) return avulsosCriados[norm(idOuNome)];
    var lista = await listaAvulsos();
    var achado = lista.filter(function (e) { return e.id === idOuNome; })[0] ||
      lista.filter(function (e) { return norm(e.nome) === norm(idOuNome); })[0];
    return achado ? achado.id : null;
  }
  async function lerDocAvulso(espId) {
    var r = await apiBruta('/projetos?id=' + encodeURIComponent(espId), 'GET');
    var p = ((r.j && r.j.projetos) || [])[0];
    if (!p) throw new Error('Não achei o conteúdo deste projeto avulso.');
    var d = {};
    try { d = JSON.parse(p.conteudo); } catch (e) { d = {}; }
    if (!Array.isArray(d.tarefas)) d.tarefas = [];
    if (!Array.isArray(d.removidas)) d.removidas = [];
    return { pid: p.id, versao: p.versao, d: d };
  }
  /* lê, aplica a mudança e grava; se alguém gravou antes, repete uma vez */
  async function alterarAvulso(espId, mudar) {
    for (var tentativa = 0; tentativa < 2; tentativa++) {
      var doc = await lerDocAvulso(espId);
      var resultado = mudar(doc.d);
      doc.d.atualizadoEm = new Date().toISOString();
      var r = await apiBruta('/projetos', 'POST', { espaco_id: espId, projeto_id: doc.pid, conteudo: JSON.stringify(doc.d), versao: doc.versao });
      if (r.j && r.j.ok) return resultado;
      if (r.status !== 409) throw new Error((r.j && r.j.erro) || 'Não foi possível salvar o projeto avulso.');
    }
    throw new Error('Outra pessoa alterou o projeto ao mesmo tempo. Tente de novo.');
  }
  function corpoEvento(e) {
    return {
      titulo: e.titulo, tipo: e.tipo, inicio: e.inicio, fim: e.fim, dia_inteiro: !!(Number(e.dia_inteiro) === 1 || e.dia_inteiro === true),
      local: e.local || '', descricao: e.descricao || '', lembrete_minutos: e.lembrete_minutos == null ? null : e.lembrete_minutos,
      repeticao: e.repeticao || 'nenhuma', repeticao_config: e.repeticao_config || null
    };
  }
  async function salvarEvento(corpo) {
    var r = await apiEventosHome('/salvar', 'POST', corpo);
    if (!r.dados || !r.dados.ok) throw new Error((r.dados && r.dados.erro) || 'Não foi possível salvar o evento.');
    return r.dados.evento;
  }
  async function excluirEventoApi(id) {
    var r = await apiEventosHome('/excluir', 'POST', { id: id });
    if (!r.dados || !r.dados.ok) throw new Error((r.dados && r.dados.erro) || 'Não foi possível excluir o evento.');
  }

  /* cada ação devolve o texto do resultado e registra como desfazer */
  var EXEC = {
    async evento_criar(a, U) {
      var ini = paraData(a.inicio);
      if (!ini) throw new Error('Não entendi a data do evento ' + aspas(a.titulo) + '.');
      var inteiro = !!a.dia_inteiro || !/T\d{2}:\d{2}/.test(a.inicio);
      var fim;
      if (inteiro) {
        ini.setHours(0, 0, 0, 0);
        fim = a.fim ? paraData(String(a.fim).slice(0, 10)) : new Date(ini);
        fim.setHours(23, 59, 0, 0);
        if (fim.getTime() < ini.getTime()) fim = new Date(ini.getTime() + 86399000);
      } else {
        fim = a.fim ? paraData(a.fim) : null;
        if (!fim || fim.getTime() <= ini.getTime()) fim = new Date(ini.getTime() + 3600000);
      }
      var salvo = await salvarEvento({
        titulo: a.titulo, tipo: a.tipo || ambiente(), inicio: ini.toISOString(), fim: fim.toISOString(), dia_inteiro: inteiro,
        local: a.local || '', descricao: a.descricao || '', lembrete_minutos: null, repeticao: 'nenhuma'
      });
      U.eventos = true;
      var extra = '';
      if (a.convidados && a.convidados.length && salvo && salvo.id) {
        try {
          var rc = await apiEventosHome('/convidados', 'POST', { evento_id: salvo.id, emails: a.convidados, reenviar: false });
          extra = rc.dados && rc.dados.ok ? ' Convidei ' + a.convidados.length + (a.convidados.length === 1 ? ' pessoa.' : ' pessoas.') : ' Não consegui enviar os convites.';
        } catch (e) { extra = ' Não consegui enviar os convites.'; }
      }
      if (salvo && salvo.id) U.desfazer.push(function () { return excluirEventoApi(salvo.id); });
      return 'Evento criado: ' + aspas(a.titulo) + ', ' + (inteiro ? fmtData(ini, false) + ' (dia todo)' : fmtData(ini, true)) + '.' + extra;
    },
    async evento_editar(a, U) {
      var antigo = cacheEventos[a.id];
      if (!antigo) throw new Error('Não encontrei esse evento para editar.');
      var novo = corpoEvento(antigo);
      novo.id = a.id;
      if (a.titulo) novo.titulo = a.titulo;
      if (a.tipo) novo.tipo = a.tipo;
      if (a.local !== undefined) novo.local = a.local;
      if (a.descricao !== undefined) novo.descricao = a.descricao;
      if (a.dia_inteiro !== undefined) novo.dia_inteiro = !!a.dia_inteiro;
      if (a.inicio || a.fim || a.dia_inteiro !== undefined) {
        var iniD = a.inicio ? paraData(a.inicio) : new Date(antigo.inicio);
        var fimD = a.fim ? paraData(a.fim) : new Date(antigo.fim);
        if (a.inicio && !a.fim && !novo.dia_inteiro) {
          var dur = new Date(antigo.fim).getTime() - new Date(antigo.inicio).getTime();
          fimD = new Date(iniD.getTime() + (dur > 0 ? dur : 3600000));
        }
        if (novo.dia_inteiro) {
          iniD = new Date(iniD); iniD.setHours(0, 0, 0, 0);
          fimD = new Date(fimD); fimD.setHours(23, 59, 0, 0);
        }
        if (fimD.getTime() <= iniD.getTime()) fimD = new Date(iniD.getTime() + 3600000);
        novo.inicio = iniD.toISOString();
        novo.fim = fimD.toISOString();
      }
      var antes = corpoEvento(antigo);
      antes.id = a.id;
      await salvarEvento(novo);
      U.eventos = true;
      U.desfazer.push(function () { return salvarEvento(antes); });
      var d = new Date(novo.inicio);
      return 'Evento atualizado: ' + aspas(novo.titulo) + ', ' + fmtData(d, !novo.dia_inteiro) + '.';
    },
    async evento_excluir(a, U) {
      var antigo = cacheEventos[a.id];
      if (!antigo) throw new Error('Não encontrei esse evento para excluir.');
      await excluirEventoApi(a.id);
      U.eventos = true;
      var copia = corpoEvento(antigo);
      U.desfazer.push(function () { return salvarEvento(copia); });
      return 'Evento excluído: ' + aspas(antigo.titulo) + '.';
    },
    async tarefa_criar(a, U) {
      var proj = a.projeto_id ? resolverProjeto(a.projeto_id) : null;
      if (a.projeto_id && !proj) throw new Error('Não encontrei o projeto ' + aspas(a.projeto_id) + ' para a tarefa ' + aspas(a.texto) + '.');
      var item = {
        id: novoIdItem(), texto: a.texto, tipo: proj ? proj.tipo : (a.tipo || ambiente()), projetoId: proj ? proj.id : null,
        origem: 'assistente', status: a.status || 'afazer', urgente: !!a.urgente, importante: !!a.importante,
        prazo: a.prazo || null, analiseIA: null, criadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString()
      };
      dados.itens.unshift(item);
      U.local = true;
      U.desfazer.push(function () { dados.itens = dados.itens.filter(function (i) { return i.id !== item.id; }); U.local = true; });
      return 'Tarefa criada: ' + aspas(a.texto) + (proj ? ' no projeto ' + aspas(proj.nome) : ' (sem projeto)') + (item.prazo ? ', prazo ' + fmtPrazo(item.prazo) : '') + '.';
    },
    async tarefa_editar(a, U) {
      var item = acharItem(a.id);
      if (!item) throw new Error('Não encontrei essa tarefa para editar.');
      var antes = JSON.parse(JSON.stringify(item));
      if (a.texto) item.texto = a.texto;
      if (a.tipo) item.tipo = a.tipo;
      if (a.prazo !== undefined) item.prazo = a.prazo;
      if (a.urgente !== undefined) item.urgente = !!a.urgente;
      if (a.importante !== undefined) item.importante = !!a.importante;
      if (a.projeto_id !== undefined) {
        if (a.projeto_id === null) item.projetoId = null;
        else {
          var p = resolverProjeto(a.projeto_id);
          if (!p) { Object.assign(item, antes); throw new Error('Não encontrei o projeto ' + aspas(a.projeto_id) + '.'); }
          item.projetoId = p.id;
          item.tipo = p.tipo;
        }
      }
      item.atualizadoEm = new Date().toISOString();
      U.local = true;
      U.desfazer.push(function () { var i = acharItem(a.id); if (i) { Object.keys(i).forEach(function (k) { delete i[k]; }); Object.assign(i, antes); } U.local = true; });
      return 'Tarefa atualizada: ' + aspas(item.texto) + '.';
    },
    async tarefa_mover(a, U) {
      var item = acharItem(a.id);
      if (!item) throw new Error('Não encontrei essa tarefa para mover.');
      var antes = { status: item.status, atualizadoEm: item.atualizadoEm };
      item.status = a.status;
      item.atualizadoEm = new Date().toISOString();
      U.local = true;
      U.desfazer.push(function () { var i = acharItem(a.id); if (i) { i.status = antes.status; i.atualizadoEm = antes.atualizadoEm; } U.local = true; });
      return aspas(item.texto) + ' foi para ' + STATUS_NOMES[a.status] + '.';
    },
    async tarefa_excluir(a, U) {
      var idx = dados.itens.findIndex(function (i) { return i.id === a.id; });
      if (idx < 0) throw new Error('Não encontrei essa tarefa para excluir.');
      var item = dados.itens.splice(idx, 1)[0];
      U.local = true;
      U.desfazer.push(function () { dados.itens.splice(Math.min(idx, dados.itens.length), 0, item); U.local = true; });
      return 'Tarefa excluída: ' + aspas(item.texto) + '.';
    },
    async projeto_criar(a, U) {
      var existente = resolverProjeto(a.nome);
      if (existente) return 'O projeto ' + aspas(existente.nome) + ' já existe. Não criei de novo.';
      var p = { id: 'p' + Date.now() + pad(as.seq = (as.seq + 1) % 100), nome: a.nome, tipo: a.tipo || ambiente(), objetivo: a.objetivo || '', criadoEm: new Date().toISOString() };
      dados.projetos.unshift(p);
      U.local = true;
      U.desfazer.push(function () { dados.projetos = dados.projetos.filter(function (x) { return x.id !== p.id; }); U.local = true; });
      return 'Projeto criado: ' + aspas(a.nome) + '.';
    },
    async projeto_renomear(a, U) {
      var p = acharProjeto(a.id);
      if (!p) throw new Error('Não encontrei esse projeto para renomear.');
      var antes = p.nome;
      p.nome = a.nome;
      U.local = true;
      U.desfazer.push(function () { var x = acharProjeto(a.id); if (x) x.nome = antes; U.local = true; });
      return 'Projeto ' + aspas(antes) + ' agora se chama ' + aspas(a.nome) + '.';
    },
    async projeto_excluir(a, U) {
      var p = acharProjeto(a.id);
      if (!p) throw new Error('Não encontrei esse projeto para excluir.');
      var idx = dados.projetos.indexOf(p);
      var soltas = [];
      dados.itens.forEach(function (i) { if (i.projetoId === p.id) { soltas.push(i.id); i.projetoId = null; } });
      dados.projetos.splice(idx, 1);
      if (typeof listarArquivos === 'function' && typeof pedido === 'function') {
        listarArquivos(p.id).then(function (l) {
          return Promise.all(l.map(function (ar) { return pedido('readwrite', function (s) { return s.delete(ar.id); }); }));
        }).catch(function () {});
      }
      U.local = true;
      U.desfazer.push(function () {
        dados.projetos.splice(Math.min(idx, dados.projetos.length), 0, p);
        soltas.forEach(function (id) { var i = acharItem(id); if (i) i.projetoId = p.id; });
        U.local = true;
      });
      return 'Projeto excluído: ' + aspas(p.nome) + (soltas.length ? '. As ' + soltas.length + ' tarefas ficaram sem projeto' : '') + '.';
    },
    async nota_criar(a, U) {
      var n = {
        id: 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), titulo: a.titulo, html: textoParaHtml(a.texto || ''),
        criadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString()
      };
      if (!Array.isArray(dados.notas)) dados.notas = [];
      dados.notas.unshift(n);
      U.local = true;
      U.desfazer.push(function () { dados.notas = (dados.notas || []).filter(function (x) { return x.id !== n.id; }); U.local = true; });
      return 'Anotação criada: ' + aspas(a.titulo) + '.';
    },
    async nota_editar(a, U) {
      var n = (dados.notas || []).filter(function (x) { return x.id === a.id; })[0];
      if (!n) throw new Error('Não encontrei essa anotação para editar.');
      var antes = { titulo: n.titulo, html: n.html, atualizadoEm: n.atualizadoEm };
      if (a.titulo) n.titulo = a.titulo;
      if (a.texto !== undefined) n.html = textoParaHtml(a.texto);
      if (a.acrescentar) n.html = (n.html || '') + textoParaHtml(a.acrescentar);
      n.atualizadoEm = new Date().toISOString();
      U.local = true;
      U.desfazer.push(function () { var x = (dados.notas || []).filter(function (y) { return y.id === a.id; })[0]; if (x) Object.assign(x, antes); U.local = true; });
      return 'Anotação atualizada: ' + aspas(n.titulo || 'Sem título') + '.';
    },
    async nota_excluir(a, U) {
      var idx = (dados.notas || []).findIndex(function (x) { return x.id === a.id; });
      if (idx < 0) throw new Error('Não encontrei essa anotação para excluir.');
      var n = dados.notas.splice(idx, 1)[0];
      U.local = true;
      U.desfazer.push(function () { dados.notas.splice(Math.min(idx, dados.notas.length), 0, n); U.local = true; });
      return 'Anotação excluída: ' + aspas(n.titulo || 'Sem título') + '.';
    },
    async avulso_criar(a, U) {
      var r = await apiBruta('', 'POST', { nome: a.nome, tipo: 'projeto' });
      if (!r.j || !r.j.ok) throw new Error((r.j && r.j.erro) || 'Não foi possível criar o projeto avulso.');
      var eid = r.j.espaco.id;
      var pid = 'pj' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      var d = { id: pid, nome: a.nome, objetivo: '', criadoPor: typeof meuId === 'function' ? meuId() : '', atualizadoEm: new Date().toISOString(), tarefas: [], removidas: [] };
      var r2 = await apiBruta('/projetos', 'POST', { espaco_id: eid, projeto_id: pid, conteudo: JSON.stringify(d), versao: 0 });
      if (!r2.j || !r2.j.ok) {
        await apiBruta('/excluir', 'POST', { espaco_id: eid });
        throw new Error((r2.j && r2.j.erro) || 'Não foi possível criar o projeto avulso.');
      }
      avulsosCriados[norm(a.nome)] = eid;
      U.avulsos = true;
      U.desfazer.push(function () { return apiBruta('/excluir', 'POST', { espaco_id: eid }); });
      return 'Projeto avulso criado: ' + aspas(a.nome) + '.';
    },
    async avulso_renomear(a, U) {
      var eid = await resolverAvulso(a.id);
      if (!eid) throw new Error('Não encontrei esse projeto avulso para renomear.');
      var lista = await listaAvulsos();
      var antigo = (lista.filter(function (e) { return e.id === eid; })[0] || {}).nome || '';
      var r = await apiBruta('/renomear', 'POST', { espaco_id: eid, nome: a.nome });
      if (!r.j || !r.j.ok) throw new Error((r.j && r.j.erro) || 'Não foi possível renomear o projeto avulso.');
      try { await alterarAvulso(eid, function (d) { d.nome = a.nome; }); } catch (e) {}
      U.avulsos = true;
      U.desfazer.push(async function () {
        await apiBruta('/renomear', 'POST', { espaco_id: eid, nome: antigo });
        try { await alterarAvulso(eid, function (d) { d.nome = antigo; }); } catch (e) {}
      });
      return 'Projeto avulso ' + aspas(antigo) + ' agora se chama ' + aspas(a.nome) + '.';
    },
    async avulso_excluir(a, U) {
      var eid = await resolverAvulso(a.id);
      if (!eid) throw new Error('Não encontrei esse projeto avulso para excluir.');
      var r = await apiBruta('/excluir', 'POST', { espaco_id: eid });
      if (!r.j || !r.j.ok) throw new Error((r.j && r.j.erro) || 'Só o dono pode excluir este projeto avulso.');
      U.avulsos = true;
      U.semDesfazer = true;
      return 'Projeto avulso excluído (não dá para desfazer).';
    },
    async avulso_tarefa_criar(a, U) {
      var eid = await resolverAvulso(a.projeto_id);
      if (!eid) throw new Error('Não encontrei o projeto avulso ' + aspas(a.projeto_id) + '.');
      var tid = 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      await alterarAvulso(eid, function (d) {
        d.tarefas.push({
          id: tid, texto: a.texto, descricao: '', status: 'afazer', prazo: a.prazo || null, prioridade: 'geral',
          responsaveis: typeof meuId === 'function' ? [meuId()] : [], criadoPor: typeof meuId === 'function' ? meuId() : '',
          criadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString()
        });
      });
      U.avulsos = true;
      U.desfazer.push(function () { return alterarAvulso(eid, function (d) { d.tarefas = d.tarefas.filter(function (t) { return t.id !== tid; }); }); });
      return 'Tarefa criada no projeto avulso: ' + aspas(a.texto) + '.';
    },
    async avulso_tarefa_mover(a, U) {
      var eid = await resolverAvulso(a.projeto_id);
      if (!eid) throw new Error('Não encontrei esse projeto avulso.');
      var antes = null;
      var nome = '';
      await alterarAvulso(eid, function (d) {
        var t = d.tarefas.filter(function (x) { return x.id === a.tarefa_id; })[0];
        if (!t) throw new Error('Não encontrei essa tarefa no projeto avulso.');
        antes = t.status;
        nome = t.texto;
        t.status = a.status;
        t.atualizadoEm = new Date().toISOString();
      });
      U.avulsos = true;
      U.desfazer.push(function () { return alterarAvulso(eid, function (d) { var t = d.tarefas.filter(function (x) { return x.id === a.tarefa_id; })[0]; if (t) t.status = antes; }); });
      return aspas(nome) + ' foi para ' + STATUS_NOMES[a.status] + ' (projeto avulso).';
    }
  };

  async function executarLista(acoes, pai) {
    var U = { desfazer: [], local: false, eventos: false, avulsos: false, semDesfazer: false };
    var ok = 0;
    for (var i = 0; i < acoes.length; i++) {
      var a = acoes[i];
      try {
        var fn = EXEC[a.t];
        if (!fn) throw new Error('Não sei fazer isso ainda.');
        var texto = await fn(a, U);
        linha(pai, true, texto);
        ok++;
      } catch (e) {
        linha(pai, false, e && e.message ? e.message : 'Não consegui executar uma das ações.');
      }
    }
    if (U.local) {
      salvarDados();
      renderizar();
    }
    if (U.eventos && typeof carregarEventosHome === 'function') carregarEventosHome();
    if (U.avulsos && typeof carregarEspacos === 'function') { try { carregarEspacos(); } catch (e) {} }
    return { ok: ok, U: U };
  }
  function botaoDesfazer(pai, U) {
    if (!U.desfazer.length) return;
    var barra = h('div', 'nf-as-acoes');
    var b = h('button');
    b.type = 'button';
    b.innerHTML = ICO.voltar;
    b.appendChild(document.createTextNode('Desfazer'));
    b.addEventListener('click', async function () {
      b.disabled = true;
      var falhou = 0;
      for (var i = U.desfazer.length - 1; i >= 0; i--) {
        try { await U.desfazer[i](); } catch (e) { falhou++; }
      }
      if (U.local) { salvarDados(); renderizar(); }
      if (typeof carregarEventosHome === 'function') carregarEventosHome();
      barra.remove();
      linha(pai, !falhou, falhou ? 'Desfiz o que foi possível. ' + falhou + ' item(ns) não voltaram ao que eram.' : 'Pronto, desfiz tudo.');
    });
    barra.appendChild(b);
    pai.appendChild(barra);
  }

  /* descrição das ações que pedem confirmação */
  function descreverExclusao(a) {
    if (a.t === 'evento_excluir') { var e = cacheEventos[a.id]; return e ? 'Evento ' + aspas(e.titulo) + ' (' + fmtData(new Date(e.inicio), Number(e.dia_inteiro) !== 1) + ')' : 'Um evento que não encontrei'; }
    if (a.t === 'tarefa_excluir') { var t = acharItem(a.id); return t ? 'Tarefa ' + aspas(t.texto) : 'Uma tarefa que não encontrei'; }
    if (a.t === 'projeto_excluir') { var p = acharProjeto(a.id); return p ? 'Projeto ' + aspas(p.nome) + ' (as tarefas ficam sem projeto)' : 'Um projeto que não encontrei'; }
    if (a.t === 'nota_excluir') { var n = (dados.notas || []).filter(function (x) { return x.id === a.id; })[0]; return n ? 'Anotação ' + aspas(n.titulo || 'Sem título') : 'Uma anotação que não encontrei'; }
    if (a.t === 'avulso_excluir') return 'Projeto avulso ' + aspas(a.id) + ' e todas as tarefas dele, para todos os participantes (não dá para desfazer)';
    return 'Uma exclusão';
  }
  function pedirConfirmacao(destrutivas) {
    var c = h('div', 'nf-as-resultados nf-as-confirma');
    c.appendChild(h('b', null, destrutivas.length === 1 ? 'Confirma a exclusão?' : 'Confirma as ' + destrutivas.length + ' exclusões?'));
    destrutivas.forEach(function (a) {
      var l = h('div', 'nf-as-linha erro');
      var i = document.createElement('span');
      i.innerHTML = ICO.aviso;
      l.appendChild(i.firstChild);
      l.appendChild(h('span', null, descreverExclusao(a)));
      c.appendChild(l);
    });
    var acoes = h('div', 'nf-as-acoes');
    var sim = h('button', 'perigo', 'Excluir');
    sim.type = 'button';
    var nao = h('button', null, 'Cancelar');
    nao.type = 'button';
    acoes.appendChild(sim);
    acoes.appendChild(nao);
    c.appendChild(acoes);
    msgs.appendChild(c);
    rolarFim();
    sim.addEventListener('click', async function () {
      sim.disabled = true;
      nao.disabled = true;
      acoes.remove();
      var r = await executarLista(destrutivas, c);
      if (!r.U.semDesfazer || r.U.desfazer.length) botaoDesfazer(c, r.U);
    });
    nao.addEventListener('click', function () {
      c.remove();
      mensagem('ia', 'Certo, não excluí nada.');
    });
  }

  /* ---------- conversa ---------- */
  async function enviarPedido(texto) {
    if (as.ocupado) return;
    if (semLogin()) { mensagem('ia', 'Entre na sua conta para usar o assistente.'); return; }
    as.ocupado = true;
    btnEnviar.disabled = true;
    mensagem('eu', texto);
    var pensando = mensagem('ia pensando', 'Pensando...');
    try {
      var contexto = await montarContexto();
      var r = await fetch(URL_CONTA + '/ia/assistente', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tokenAtual() },
        body: JSON.stringify({ mensagem: texto, historico: as.historico.slice(-6), contexto: contexto })
      });
      var j = {};
      try { j = await r.json(); } catch (e) {}
      pensando.remove();
      if (!r.ok || !j.ok) {
        mensagem('ia', j.erro || 'Não consegui falar com o assistente agora. Tente de novo.');
        return;
      }
      var fala = [j.resposta, j.pergunta].filter(Boolean).join(' ');
      if (fala) mensagem('ia encontrei', fala);
      as.historico.push({ r: 'u', t: texto });
      as.historico.push({ r: 'a', t: fala || 'Ok.' });
      var acoes = j.acoes || [];
      if (!acoes.length) {
        if (!fala) mensagem('ia', 'Não encontrei nada para fazer com esse pedido.');
        return;
      }
      var seguras = acoes.filter(function (a) { return !DESTRUTIVAS[a.t]; });
      var destrutivas = acoes.filter(function (a) { return DESTRUTIVAS[a.t]; });
      if (seguras.length) {
        var pai = bloco();
        var res = await executarLista(seguras, pai);
        botaoDesfazer(pai, res.U);
      }
      if (destrutivas.length) pedirConfirmacao(destrutivas);
    } catch (e) {
      pensando.remove();
      mensagem('ia', 'Não consegui falar com o assistente agora. Verifique a internet e tente de novo.');
    } finally {
      as.ocupado = false;
      ajustarCampo();
    }
  }

  /* ---------- voz ---------- */
  function tempoTxt(s) { return Math.floor(s / 60) + ':' + pad(s % 60); }
  function pararFluxo() {
    if (as.fluxo) { as.fluxo.getTracks().forEach(function (t) { t.stop(); }); as.fluxo = null; }
    clearInterval(as.timer);
    as.timer = null;
  }
  function fimGravacao() {
    as.gravando = false;
    btnMic.classList.remove('gravando');
    btnMic.innerHTML = ICO.mic;
    btnMic.setAttribute('aria-label', 'Falar com o assistente');
    faixaVoz.classList.remove('ativo');
    pararFluxo();
  }
  async function transcrever(blob) {
    vozTxt.textContent = 'Entendendo o que você disse...';
    faixaVoz.classList.add('ativo');
    btnCancelaVoz.hidden = true;
    try {
      var r = await fetch(NOWFIND_IA_URL + '/api/audio', {
        method: 'POST',
        headers: { 'Content-Type': blob.type || 'application/octet-stream', 'X-NowFind-Tipo': ambiente(), 'Authorization': 'Bearer ' + tokenAtual() },
        body: blob
      });
      var j = {};
      try { j = await r.json(); } catch (e) {}
      if (!r.ok || !j.ok) throw new Error(j.erro || 'Não consegui entender o áudio.');
      var t = String(j.transcricao || '').trim();
      if (!t) throw new Error('Não ouvi nada. Tente falar de novo, mais perto do microfone.');
      faixaVoz.classList.remove('ativo');
      btnCancelaVoz.hidden = false;
      enviarPedido(t);
    } catch (e) {
      faixaVoz.classList.remove('ativo');
      btnCancelaVoz.hidden = false;
      mensagem('ia', e.message || 'Não consegui entender o áudio.');
    }
  }
  async function comecarGravacao() {
    if (as.ocupado) return;
    if (semLogin()) { mensagem('ia', 'Entre na sua conta para usar o assistente.'); return; }
    if (!navigator.mediaDevices || !window.MediaRecorder) {
      mensagem('ia', 'Este navegador não permite gravar áudio. Escreva o pedido no campo.');
      return;
    }
    try {
      as.fluxo = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      mensagem('ia', 'Não consegui usar o microfone. Libere a permissão do microfone no navegador e tente de novo.');
      return;
    }
    var partes = [];
    var gravador;
    try { gravador = new MediaRecorder(as.fluxo); } catch (e) { pararFluxo(); mensagem('ia', 'Não consegui iniciar a gravação neste aparelho.'); return; }
    as.gravador = gravador;
    as.cancelar = false;
    gravador.ondataavailable = function (e) { if (e.data && e.data.size) partes.push(e.data); };
    gravador.onstop = function () {
      var cancelado = as.cancelar;
      var tipo = gravador.mimeType || 'audio/webm';
      fimGravacao();
      if (cancelado) return;
      var blob = new Blob(partes, { type: tipo });
      if (!blob.size) { mensagem('ia', 'Não captei áudio. Tente de novo.'); return; }
      transcrever(blob);
    };
    gravador.start();
    as.gravando = true;
    as.segundos = 0;
    btnMic.classList.add('gravando');
    btnMic.innerHTML = ICO.parar;
    btnMic.setAttribute('aria-label', 'Parar e enviar');
    vozTxt.textContent = 'Ouvindo... 0:00 (toque no quadrado para enviar)';
    faixaVoz.classList.add('ativo');
    as.timer = setInterval(function () {
      as.segundos++;
      vozTxt.textContent = 'Ouvindo... ' + tempoTxt(as.segundos) + ' (toque no quadrado para enviar)';
      if (as.segundos >= MAX_GRAVACAO) pararGravacao(false);
    }, 1000);
  }
  function pararGravacao(cancelar) {
    as.cancelar = !!cancelar;
    if (as.gravador && as.gravador.state !== 'inactive') as.gravador.stop();
    else fimGravacao();
  }
  btnMic.addEventListener('click', function () {
    if (as.gravando) pararGravacao(false);
    else comecarGravacao();
  });
  btnCancelaVoz.addEventListener('click', function () { pararGravacao(true); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && as.gravando) pararGravacao(true);
  });

  ajustarCampo();
  window.NowFindAssistente = { enviar: enviarPedido };
})();
/* ===== AJUSTES 44 - FIM ===== */
/* ===== AJUSTES 45 - VISÕES DO PROJETO: BASE, ABAS E QUADRO COM COLUNAS E LIMITE (WIP) ===== */
(function () {
  if (window.NFV || typeof STATUS_ESP === 'undefined' || typeof renderProjeto !== 'function' || !document.getElementById('abasProj')) return;

  var PADRAO = STATUS_ESP.map(function (s) { return [s[0], s[1], s[2]]; });
  var NFV = window.NFV = { versao: 1 };

  /* ---------- utilidades compartilhadas pelas visões ---------- */
  function h(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function data(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  }
  function soma(d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; }
  function dif(a, b) { return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000); }
  function hojeD() { var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function fmt(s) { var d = data(s); return d ? pad(d.getDate()) + '/' + pad(d.getMonth() + 1) : ''; }
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var DIAS_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  function svg(corpo) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + corpo + '</svg>';
  }
  var ICO = {
    quadro: svg('<rect x="3.5" y="4" width="5" height="16" rx="1.6"/><rect x="10.5" y="4" width="5" height="10" rx="1.6"/><rect x="17.5" y="4" width="3" height="13" rx="1.4"/>'),
    lista: svg('<path d="M8 6.5h12M8 12h12M8 17.5h12"/><path d="M4 6.5h.01M4 12h.01M4 17.5h.01" stroke-width="2.6"/>'),
    linha: svg('<rect x="3.5" y="5" width="9" height="3.6" rx="1.4"/><rect x="8" y="10.2" width="11" height="3.6" rx="1.4"/><rect x="5.5" y="15.4" width="7.5" height="3.6" rx="1.4"/>'),
    cal: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
    painel: svg('<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>'),
    detalhes: svg('<path d="M14 3H7.5A2.5 2.5 0 0 0 5 5.5v13A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>'),
    ref: svg('<path d="M20.2 11.3l-8.1 8.1a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4l7.9-7.9"/>'),
    colunas: svg('<path d="M4 7h16M4 12h16M4 17h10"/><circle cx="18" cy="17" r="2.2"/>'),
    x: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
    mais: svg('<path d="M12 5v14M5 12h14"/>'),
    esq: svg('<path d="M14.5 6l-6 6 6 6"/>'),
    dir: svg('<path d="M9.5 6l6 6-6 6"/>'),
    lixo: svg('<path d="M4 7h16"/><path d="M9 7V4.5h6V7"/><path d="M6.5 7l1 13h9l1-13"/><path d="M10 11v5M14 11v5"/>'),
    alca: svg('<circle cx="9" cy="6.5" r="1.1" fill="currentColor"/><circle cx="15" cy="6.5" r="1.1" fill="currentColor"/><circle cx="9" cy="12" r="1.1" fill="currentColor"/><circle cx="15" cy="12" r="1.1" fill="currentColor"/><circle cx="9" cy="17.5" r="1.1" fill="currentColor"/><circle cx="15" cy="17.5" r="1.1" fill="currentColor"/>'),
    elo: svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
    losango: svg('<path d="M12 3.5l8 8.5-8 8.5L4 12z"/>'),
    pessoas: svg('<circle cx="9" cy="8.5" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><circle cx="17" cy="9.5" r="2.4"/><path d="M16.5 14.6c2.6.1 4.5 1.9 4.5 4.4"/>'),
    filtro: svg('<path d="M4 5h16l-6 7.5V19l-4-2v-4.5z"/>'),
    ok: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    aviso: svg('<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17.5h.01"/>')
  };
  NFV.u = { h: h, pad: pad, ymd: ymd, data: data, soma: soma, dif: dif, hoje: hojeD, fmt: fmt, ICO: ICO, svg: svg, MESES: MESES, MESES_CURTOS: MESES_CURTOS, DIAS_CURTOS: DIAS_CURTOS };

  function ehLocal() { return typeof modoLocal === 'function' && modoLocal(); }
  NFV.ehLocal = ehLocal;
  function pidAberto() { return (typeof projEspAberto !== 'undefined') ? projEspAberto : null; }
  NFV.pid = pidAberto;
  function regDe(pid) { return typeof projEsp !== 'undefined' ? projEsp[pid] : null; }

  /* ---------- camada de dados: o mesmo código serve ao Pessoal, Profissional e Compartilhado ---------- */
  NFV.tarefas = function (pid) {
    var r = regDe(pid);
    return r ? r.dados.tarefas : [];
  };
  NFV.nomeProjeto = function (pid) {
    var r = regDe(pid);
    return r ? nomeProj(pid, r.dados) : '';
  };
  NFV.membros = function () {
    return (typeof espMembros !== 'undefined' && !ehLocal()) ? espMembros : [];
  };
  function itemLocal(id) { return acharItem(id); }
  function aplicarLocal(item, m) {
    if (m.texto !== undefined) item.texto = m.texto;
    if (m.status !== undefined) item.status = m.status;
    if (m.prazo !== undefined) item.prazo = m.prazo;
    if (m.prioridade !== undefined) { item.urgente = m.prioridade === 'urgente'; item.importante = m.prioridade === 'importante'; }
    if (m.inicio !== undefined) item.inicio = m.inicio;
    if (m.deps !== undefined) item.deps = m.deps;
    if (m.marco !== undefined) item.marco = !!m.marco;
    if (m.ordem !== undefined) item.ordem = m.ordem;
    item.atualizadoEm = new Date().toISOString();
  }
  function aplicarNuvem(t, m) {
    Object.keys(m).forEach(function (k) { t[k] = m[k]; });
    t.atualizadoEm = new Date().toISOString();
  }
  /* ids: lista de tarefas; mudanca: {campo: valor} ou função(tarefa) que devolve o objeto de mudanças */
  NFV.editar = function (pid, ids, mudanca, semRender) {
    ids = Array.isArray(ids) ? ids : [ids];
    var local = ehLocal();
    ids.forEach(function (id) {
      var t = achaTarefa(pid, id);
      if (!t) return;
      var m = typeof mudanca === 'function' ? mudanca(t) : mudanca;
      if (!m) return;
      if (local) { var it = itemLocal(id); if (it) aplicarLocal(it, m); }
      else aplicarNuvem(t, m);
    });
    NFV.salvar(pid, semRender);
  };
  NFV.salvar = function (pid, semRender) {
    if (ehLocal()) {
      salvarDados();
      reconstruirLocal();
      if (!semRender) renderEsp();
    } else {
      var r = regDe(pid);
      if (r) r.dados.atualizadoEm = new Date().toISOString();
      if (!semRender) renderEsp();
      gravarProjEsp(pid);
    }
  };
  NFV.criar = function (pid, extra) {
    var id;
    var agoraISO = new Date().toISOString();
    extra = extra || {};
    if (ehLocal()) {
      id = String(Date.now()) + Math.floor(Math.random() * 1000);
      var it = { id: id, texto: extra.texto || 'Nova tarefa', tipo: ambiente, projetoId: pid === 'avulsas' ? null : pid, origem: 'texto', status: 'afazer', urgente: false, importante: false, prazo: null, criadoEm: agoraISO, atualizadoEm: agoraISO };
      aplicarLocal(it, extra);
      it.atualizadoEm = agoraISO;
      dados.itens.unshift(it);
    } else {
      var reg = regDe(pid);
      if (!reg) return null;
      id = novoId('t');
      var t = { id: id, texto: extra.texto || 'Nova tarefa', descricao: '', status: 'afazer', prazo: null, prioridade: 'geral', responsaveis: (typeof soMinhas !== 'undefined' && soMinhas) ? [meuId()] : [], criadoPor: meuId(), criadoEm: agoraISO, atualizadoEm: agoraISO };
      Object.keys(extra).forEach(function (k) { t[k] = extra[k]; });
      reg.dados.tarefas.push(t);
    }
    NFV.salvar(pid);
    return id;
  };
  NFV.excluir = function (pid, ids) {
    ids = Array.isArray(ids) ? ids : [ids];
    var mapa = {};
    ids.forEach(function (i) { mapa[i] = true; });
    function limparDeps(lista, aplicar) {
      lista.forEach(function (t) {
        var d = Array.isArray(t.deps) ? t.deps : [];
        if (d.some(function (x) { return mapa[x]; })) aplicar(t, d.filter(function (x) { return !mapa[x]; }));
      });
    }
    if (ehLocal()) {
      limparDeps(dados.itens, function (t, d) { t.deps = d; t.atualizadoEm = new Date().toISOString(); });
      dados.itens = dados.itens.filter(function (i) { return !mapa[i.id]; });
    } else {
      var reg = regDe(pid);
      if (!reg) return;
      limparDeps(reg.dados.tarefas, function (t, d) { t.deps = d; t.atualizadoEm = new Date().toISOString(); });
      reg.dados.tarefas = reg.dados.tarefas.filter(function (t) { return !mapa[t.id]; });
      reg.dados.removidas = (reg.dados.removidas || []).concat(ids);
    }
    NFV.salvar(pid);
  };
  /* dependências: ligar "pred" antes de "id" cria um ciclo? (pred já depende, direta ou indiretamente, de id) */
  NFV.criaCiclo = function (pid, id, pred) {
    if (id === pred) return true;
    var mapa = {};
    NFV.tarefas(pid).forEach(function (t) { mapa[t.id] = t; });
    var visto = {};
    function visita(x) {
      if (x === id) return true;
      if (visto[x]) return false;
      visto[x] = true;
      var t = mapa[x];
      var d = t && Array.isArray(t.deps) ? t.deps : [];
      for (var i = 0; i < d.length; i++) if (visita(d[i])) return true;
      return false;
    }
    return visita(pred);
  };
  /* "Sem projeto" e "projeto" aparecem no mesmo mecanismo */
  NFV.prioridadeDe = function (t) { return t.prioridade === 'urgente' || t.prioridade === 'importante' ? t.prioridade : 'geral'; };
  NFV.statusInfo = function (id) { return infoStatus(id); };

  /* as tarefas locais passam a levar os campos novos para as visões */
  var paraTarefaLocalBase = paraTarefaLocal;
  paraTarefaLocal = function (i) {
    var t = paraTarefaLocalBase(i);
    t.inicio = prazoValido(i.inicio) ? i.inicio : null;
    t.deps = Array.isArray(i.deps) ? i.deps.slice() : [];
    t.marco = !!i.marco;
    t.ordem = typeof i.ordem === 'number' ? i.ordem : null;
    return t;
  };
  /* na nuvem, a mesclagem de conflitos precisa guardar também a configuração das colunas */
  var mesclarBase = mesclarProjEsp;
  mesclarProjEsp = function (a, b) {
    var r = mesclarBase(a, b);
    var maisNovo = ((a.atualizadoEm || '') >= (b.atualizadoEm || '')) ? a : b;
    if (maisNovo.colunas) r.colunas = maisNovo.colunas;
    else if (a.colunas || b.colunas) r.colunas = a.colunas || b.colunas;
    return r;
  };

  /* ---------- botão "Organizar com IA" não faz sentido ao abrir uma tarefa existente ---------- */
  var abrirCapturaBase = abrirCaptura;
  abrirCaptura = function (id, pid) {
    abrirCapturaBase.apply(this, arguments);
    var b = document.getElementById('btnOrganizarIA');
    if (b) b.classList.toggle('oculto', !!(typeof editandoId !== 'undefined' && editandoId));
  };

  /* ---------- estilo comum ---------- */
  var estilo = document.createElement('style');
  estilo.id = 'nfEstiloVisoes';
  estilo.textContent = [
    '#abasProj{overflow-x:auto;flex-wrap:nowrap;scrollbar-width:none}',
    '#abasProj::-webkit-scrollbar{display:none}',
    '#abasProj button{flex:none;white-space:nowrap;display:inline-flex;align-items:center;gap:7px}',
    '#abasProj button svg{width:17px;height:17px;flex:none}',
    '#abasProj button em{font-size:10px;opacity:.7}',
    '.nf-v-barra{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 12px}',
    '.nf-v-barra .nf-v-esp{flex:1}',
    '.nf-v-btn{display:inline-flex;align-items:center;gap:6px;padding:8px 13px;border-radius:12px;border:1px solid var(--borda,#DDDDE8);background:var(--card,#fff);color:var(--tx,#14172B);font:inherit;font-size:13px;font-weight:700;cursor:pointer}',
    '.nf-v-btn svg{width:16px;height:16px}',
    '.nf-v-btn.nf-v-prim{background:var(--grad-acento,var(--azul,#2F5BFF));color:var(--on-acento,#fff);border-color:transparent}',
    '.nf-v-btn.nf-v-perigo{color:#D93A3A;border-color:#D93A3A}',
    '.nf-v-btn:disabled{opacity:.45;cursor:default}',
    '.nf-v-seg{display:inline-flex;padding:3px;gap:2px;border-radius:12px;background:rgba(127,127,127,.15)}',
    '.nf-v-seg button{padding:6px 12px;border:none;border-radius:9px;background:transparent;color:inherit;font:inherit;font-size:12.5px;font-weight:700;opacity:.75;cursor:pointer}',
    '.nf-v-seg button.nf-sel{background:var(--card,#fff);opacity:1;box-shadow:0 1px 4px rgba(0,0,0,.18)}',
    '.nf-v-modal{position:fixed;inset:0;z-index:100050;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(5,8,20,.6)}',
    '.nf-v-folha{width:100%;max-width:560px;max-height:92vh;overflow:auto;padding:20px;border-radius:22px;background:var(--card,#fff);color:var(--tx,#14172B);border:1px solid var(--borda,#E2E5F0);box-shadow:0 30px 80px rgba(0,0,0,.45)}',
    '.nf-v-folha h3{margin:0 0 4px;font-size:19px}',
    '.nf-v-folha .nf-dica{margin:0 0 14px;font-size:13px;opacity:.75;line-height:1.4}',
    '.nf-v-col-linha{display:grid;grid-template-columns:44px minmax(0,1fr) 92px 70px;gap:8px;align-items:center;margin:0 0 8px}',
    '.nf-v-col-linha.nf-cab{font-size:11px;font-weight:800;letter-spacing:.6px;text-transform:uppercase;opacity:.65;margin-bottom:4px}',
    '.nf-v-col-linha input[type=text],.nf-v-col-linha input[type=number]{width:100%;padding:9px 10px;border-radius:11px;border:1px solid var(--borda,#DDDDE8);background:transparent;color:inherit;font:inherit;font-size:14px}',
    '.nf-v-col-linha input[type=color]{width:40px;height:36px;padding:2px;border-radius:10px;border:1px solid var(--borda,#DDDDE8);background:transparent;cursor:pointer}',
    '.nf-v-col-linha .nf-mostrar{display:flex;align-items:center;justify-content:center;gap:6px;font-size:12px}',
    '.nf-v-acoes{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;margin-top:14px}',
    /* quadro: contador e limite de trabalho em andamento */
    '#aba-quadro .col-n.nf-wip{padding:2px 8px;border-radius:999px;background:rgba(127,127,127,.2);font-weight:800}',
    '#aba-quadro .col-n.nf-wip-cheia{background:#FFB300;color:#2b2100}',
    '#aba-quadro .col-n.nf-wip-estourou{background:#E5202E;color:#fff}',
    '#aba-quadro .col-esp.nf-wip-estourou{box-shadow:inset 0 0 0 2px #E5202E}',
    '.nf-v-aviso-wip{margin:0 0 10px;padding:9px 12px;border-radius:12px;border-left:4px solid #E5202E;background:rgba(229,32,46,.1);font-size:13px}',
    '.nf-v-ocultas{margin:0 0 10px;font-size:12px;opacity:.75}'
  ].join('\n');
  document.head.appendChild(estilo);

  /* ---------- abas com ícones e as visões novas ---------- */
  var abas = document.getElementById('abasProj');
  function rotuloAba(botao, icone, texto) {
    botao.innerHTML = icone;
    botao.appendChild(document.createTextNode(texto));
  }
  var bQuadro = abas.querySelector('[data-aba="quadro"]');
  var bLista = abas.querySelector('[data-aba="lista"]');
  var bPainel = abas.querySelector('[data-aba="painel"]');
  var bDet = abas.querySelector('[data-aba="detalhes"]');
  if (bQuadro) rotuloAba(bQuadro, ICO.quadro, 'Quadro');
  if (bLista) rotuloAba(bLista, ICO.lista, 'Lista');
  if (bPainel) rotuloAba(bPainel, ICO.painel, 'Painel');
  if (bDet) rotuloAba(bDet, ICO.detalhes, 'Detalhes');
  abas.querySelectorAll('button[disabled]').forEach(function (b) {
    var em = b.querySelector('em');
    var txt = (b.textContent || '').replace(/em breve/, '').replace(/^[^\p{L}]+/u, '').trim();
    var ia = b.querySelector('.ico-ia');
    b.innerHTML = ia ? ia.outerHTML : ICO.ref;
    b.appendChild(document.createTextNode(txt + ' '));
    if (em) b.appendChild(em);
  });
  /* qualquer outro botão da barra que ainda use emoji (ex.: "Arquivos do projeto", criado depois) */
  function padronizarAbas() {
    abas.querySelectorAll('button').forEach(function (b) {
      if (b.querySelector('svg') || b.querySelector('.ico-ia')) return;
      var t = (b.textContent || '').trim();
      if (!t || /^[\p{L}\p{N}]/u.test(t)) return;
      b.innerHTML = ICO.ref;
      b.appendChild(document.createTextNode(t.replace(/^[^\p{L}\p{N}]+/u, '').trim()));
    });
  }
  padronizarAbas();
  /* outros blocos mudam o texto dos botões depois; volta ao padrão sempre que isso acontecer */
  new MutationObserver(function () { padronizarAbas(); }).observe(abas, { childList: true, subtree: true, characterData: true });
  function novaAba(chave, icone, texto, depoisDe) {
    var b = h('button');
    b.type = 'button';
    b.setAttribute('data-aba', chave);
    rotuloAba(b, icone, texto);
    b.addEventListener('click', function () { mostrarAba(chave); });
    if (depoisDe && depoisDe.nextSibling) abas.insertBefore(b, depoisDe.nextSibling);
    else abas.appendChild(b);
    return b;
  }
  var bLinha = novaAba('linha', ICO.linha, 'Linha do tempo', bLista);
  var bAgenda = novaAba('agenda', ICO.cal, 'Calendário', bLinha);
  var contLinha = h('div', 'oculto');
  contLinha.id = 'aba-linha';
  var contAgenda = h('div', 'oculto');
  contAgenda.id = 'aba-agenda';
  var refPainel = document.getElementById('aba-painel');
  refPainel.parentNode.insertBefore(contLinha, refPainel);
  refPainel.parentNode.insertBefore(contAgenda, refPainel);

  var mostrarAbaBase = mostrarAba;
  mostrarAba = function (a) {
    contLinha.classList.toggle('oculto', a !== 'linha');
    contAgenda.classList.toggle('oculto', a !== 'agenda');
    mostrarAbaBase(a);
  };

  /* ---------- colunas do quadro: nome, cor, limite e visibilidade, por projeto ---------- */
  function projetoLocal(pid) { return (dados.projetos || []).filter(function (p) { return p.id === pid; })[0] || null; }
  function cfgDe(pid) {
    if (!pid || pid === 'avulsas') return {};
    if (ehLocal()) { var p = projetoLocal(pid); return (p && p.colunas) || {}; }
    var r = regDe(pid);
    return (r && r.dados.colunas) || {};
  }
  NFV.config = cfgDe;
  function salvarCfg(pid, cfg) {
    if (ehLocal()) {
      var p = projetoLocal(pid);
      if (!p) return;
      p.colunas = cfg;
      p.atualizadoEm = new Date().toISOString();
      NFV.salvar(pid);
    } else {
      var r = regDe(pid);
      if (!r) return;
      r.dados.colunas = cfg;
      NFV.salvar(pid);
    }
  }
  function aplicarConfig(pid) {
    var cfg = cfgDe(pid);
    STATUS_ESP.forEach(function (s, i) {
      var c = cfg[s[0]] || {};
      s[1] = c.nome ? c.nome : PADRAO[i][1];
      s[2] = c.cor ? c.cor : PADRAO[i][2];
    });
  }
  function restaurarPadrao() {
    STATUS_ESP.forEach(function (s, i) { s[1] = PADRAO[i][1]; s[2] = PADRAO[i][2]; });
  }
  function contarStatus(pid, st) {
    return NFV.tarefas(pid).filter(function (t) { return t.status === st; }).length;
  }
  function limiteDe(pid, st) {
    var c = cfgDe(pid)[st];
    var n = c && Number(c.wip);
    return n > 0 ? Math.floor(n) : 0;
  }
  NFV.limite = limiteDe;

  var renderEspBase = renderEsp;
  renderEsp = function () {
    var aberto = pidAberto();
    if (!aberto || !regDe(aberto) || (typeof espNaHub !== 'undefined' && espNaHub && !ehLocal())) restaurarPadrao();
    renderEspBase.apply(this, arguments);
  };

  var renderProjetoBase = renderProjeto;
  renderProjeto = function () {
    var pid = pidAberto();
    aplicarConfig(pid);
    padronizarAbas();
    var quadro = abaProj === 'quadro';
    if (btnColunas) btnColunas.classList.toggle('oculto', !quadro || pid === 'avulsas');
    if (abaProj === 'linha' || abaProj === 'agenda') {
      var reg = regDe(pid);
      if (!reg) return;
      var esp = typeof espacoSelecionado === 'function' ? espacoSelecionado() : null;
      document.getElementById('projEspaco').textContent = esp ? (typeof ehAvulso === 'function' && ehAvulso() ? 'PROJETO AVULSO' : String(esp.nome).toUpperCase()) : 'ESPAÇO';
      document.getElementById('projTitulo').textContent = nomeProj(pid, reg.dados);
      var fn = abaProj === 'linha' ? NFV.renderLinha : NFV.renderAgenda;
      var caixa = abaProj === 'linha' ? contLinha : contAgenda;
      if (typeof fn === 'function') fn(caixa, pid);
      else caixa.textContent = 'Esta visão ainda não foi instalada.';
      return;
    }
    renderProjetoBase.apply(this, arguments);
  };

  /* quadro: contador com limite e coluna destacada quando estoura */
  var renderKanbanBase = renderKanban;
  renderKanban = function () {
    var pid = pidAberto();
    aplicarConfig(pid);
    renderKanbanBase.apply(this, arguments);
    var caixa = document.getElementById('aba-quadro');
    if (!caixa || !pid) return;
    var cfg = cfgDe(pid);
    var ocultas = 0;
    var estourou = [];
    caixa.querySelectorAll('.col-esp').forEach(function (col) {
      var area = col.querySelector('.cards-esp');
      var st = area && area.getAttribute('data-status');
      if (!st) return;
      var c = cfg[st] || {};
      if (c.oculta) { col.style.display = 'none'; ocultas++; return; }
      var lim = limiteDe(pid, st);
      var total = contarStatus(pid, st);
      var n = col.querySelector('.col-n');
      if (lim && n) {
        n.textContent = total + '/' + lim;
        n.classList.add('nf-wip');
        n.title = 'Limite de trabalho em andamento: ' + lim;
        if (total > lim) { n.classList.add('nf-wip-estourou'); col.classList.add('nf-wip-estourou'); estourou.push(infoStatus(st)[1] + ' (' + total + '/' + lim + ')'); }
        else if (total === lim) n.classList.add('nf-wip-cheia');
      }
    });
    var antes = caixa.parentNode.querySelector('.nf-v-avisos');
    if (antes) antes.remove();
    if (estourou.length || ocultas) {
      var av = h('div', 'nf-v-avisos');
      if (estourou.length) av.appendChild(h('div', 'nf-v-aviso-wip', 'Limite de trabalho em andamento ultrapassado em: ' + estourou.join(', ') + '. Termine algo antes de começar mais.'));
      if (ocultas) av.appendChild(h('div', 'nf-v-ocultas', ocultas + (ocultas === 1 ? ' coluna oculta' : ' colunas ocultas') + '. Use "Colunas" para mostrar de novo.'));
      caixa.parentNode.insertBefore(av, caixa);
    }
  };

  /* mover para uma coluna cheia pede confirmação (também usado pela lista e pela linha do tempo) */
  NFV.checarWip = function (pid, tid, status) {
    var t = achaTarefa(pid, tid);
    var lim = limiteDe(pid, status);
    if (t && lim && t.status !== status) {
      var total = contarStatus(pid, status);
      if (total >= lim) {
        var nome = infoStatus(status)[1];
        return confirm('A coluna "' + nome + '" já está no limite de trabalho em andamento (' + total + '/' + lim + ').\n\nMover mesmo assim?');
      }
    }
    return true;
  };
  var moverBase = moverTarefa;
  moverTarefa = function (tid, status) {
    var pid = pidAberto();
    if (!NFV.checarWip(pid, tid, status)) {
      renderEsp();
      return;
    }
    return moverBase.apply(this, arguments);
  };

  /* janela "Colunas" */
  var btnColunas = null;
  (function () {
    var acoes = document.querySelector('#espProjeto .pv-acoes');
    if (!acoes) return;
    btnColunas = h('button', 'nf-v-btn oculto');
    btnColunas.type = 'button';
    btnColunas.id = 'btnColunasQuadro';
    btnColunas.innerHTML = ICO.colunas + '<span>Colunas</span>';
    btnColunas.addEventListener('click', abrirColunas);
    acoes.insertBefore(btnColunas, acoes.firstChild);
  })();
  function abrirColunas() {
    var pid = pidAberto();
    if (!pid || pid === 'avulsas') return;
    var cfg = JSON.parse(JSON.stringify(cfgDe(pid)));
    var fundo = h('div', 'nf-v-modal');
    var folha = h('div', 'nf-v-folha');
    folha.setAttribute('role', 'dialog');
    folha.setAttribute('aria-label', 'Colunas do quadro');
    folha.appendChild(h('h3', null, 'Colunas do quadro'));
    folha.appendChild(h('p', 'nf-dica', 'Renomeie, escolha a cor, defina o limite de trabalho em andamento (WIP) ou oculte colunas. Vale só para este projeto. Limite 0 significa sem limite.'));
    var cab = h('div', 'nf-v-col-linha nf-cab');
    ['Cor', 'Nome', 'Limite', 'Mostrar'].forEach(function (t) { cab.appendChild(h('span', null, t)); });
    folha.appendChild(cab);
    var campos = {};
    PADRAO.forEach(function (p) {
      var c = cfg[p[0]] || {};
      var l = h('div', 'nf-v-col-linha');
      l.setAttribute('data-status', p[0]);
      var cor = document.createElement('input');
      cor.type = 'color';
      cor.value = c.cor || p[2];
      cor.setAttribute('aria-label', 'Cor da coluna ' + p[1]);
      var nome = document.createElement('input');
      nome.type = 'text';
      nome.maxLength = 30;
      nome.value = c.nome || p[1];
      nome.placeholder = p[1];
      nome.setAttribute('aria-label', 'Nome da coluna ' + p[1]);
      var wip = document.createElement('input');
      wip.type = 'number';
      wip.min = '0';
      wip.max = '99';
      wip.value = c.wip ? String(c.wip) : '0';
      wip.setAttribute('aria-label', 'Limite da coluna ' + p[1]);
      var m = h('label', 'nf-mostrar');
      var ck = document.createElement('input');
      ck.type = 'checkbox';
      ck.checked = !c.oculta;
      ck.setAttribute('aria-label', 'Mostrar a coluna ' + p[1]);
      m.appendChild(ck);
      l.appendChild(cor); l.appendChild(nome); l.appendChild(wip); l.appendChild(m);
      folha.appendChild(l);
      campos[p[0]] = { cor: cor, nome: nome, wip: wip, mostrar: ck };
    });
    var acoes = h('div', 'nf-v-acoes');
    var restaurar = h('button', 'nf-v-btn', 'Restaurar padrão');
    restaurar.type = 'button';
    var cancelar = h('button', 'nf-v-btn', 'Cancelar');
    cancelar.type = 'button';
    var salvar = h('button', 'nf-v-btn nf-v-prim', 'Salvar');
    salvar.type = 'button';
    acoes.appendChild(restaurar); acoes.appendChild(cancelar); acoes.appendChild(salvar);
    folha.appendChild(acoes);
    fundo.appendChild(folha);
    document.body.appendChild(fundo);
    function fechar() { fundo.remove(); document.removeEventListener('keydown', tecla, true); }
    function tecla(e) { if (e.key === 'Escape') { e.stopPropagation(); fechar(); } }
    document.addEventListener('keydown', tecla, true);
    fundo.addEventListener('click', function (e) { if (e.target === fundo) fechar(); });
    cancelar.addEventListener('click', fechar);
    restaurar.addEventListener('click', function () {
      PADRAO.forEach(function (p) {
        var f = campos[p[0]];
        f.cor.value = p[2]; f.nome.value = p[1]; f.wip.value = '0'; f.mostrar.checked = true;
      });
    });
    salvar.addEventListener('click', function () {
      var novo = {};
      PADRAO.forEach(function (p) {
        var f = campos[p[0]];
        var c = {};
        var nome = f.nome.value.trim();
        if (nome && nome !== p[1]) c.nome = nome.slice(0, 30);
        if (f.cor.value && f.cor.value.toLowerCase() !== String(p[2]).toLowerCase()) c.cor = f.cor.value;
        var w = Math.max(0, Math.min(99, Math.floor(Number(f.wip.value) || 0)));
        if (w) c.wip = w;
        if (!f.mostrar.checked) c.oculta = true;
        if (Object.keys(c).length) novo[p[0]] = c;
      });
      fechar();
      salvarCfg(pid, novo);
      if (typeof toast === 'function') toast('Colunas atualizadas.', false);
    });
    var primeiro = fundo.querySelector('input[type=text]');
    if (primeiro) primeiro.focus();
  }
  NFV.abrirColunas = abrirColunas;
})();
/* ===== AJUSTES 45 - FIM ===== */
/* ===== AJUSTES 46 - LISTA TIPO PLANILHA (agrupar, filtrar, editar em massa e arrastar) ===== */
(function () {
  if (!window.NFV || NFV.tabela || typeof renderListaProj !== 'function') return;
  NFV.tabela = true;
  var U = NFV.u, h = U.h, ICO = U.ICO;

  var est = {
    pid: null, agrupar: 'status', ordem: 'manual', desc: false, busca: '', fStatus: '', fPrio: '', fResp: '',
    soAtrasadas: false, marcadas: {}, colapsados: {}
  };
  var PRIOS = [['urgente', 'Urgente', '#E5202E'], ['importante', 'Importante', '#FFB300'], ['geral', 'Geral', '#8E96B5']];
  var ORDEM_PRIO = { urgente: 0, importante: 1, geral: 2 };

  var estilo = document.createElement('style');
  estilo.id = 'nfEstiloTabela';
  estilo.textContent = [
    '.nf-tb{display:block}',
    '.nf-tb-barra{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 12px}',
    '.nf-tb-barra input[type=search],.nf-tb-barra select{padding:8px 11px;border-radius:11px;border:1px solid var(--borda,#DDDDE8);background:var(--card,#fff);color:var(--tx,#14172B);font:inherit;font-size:13px}',
    '.nf-tb-barra input[type=search]{min-width:170px;flex:1 1 170px;max-width:280px;width:auto}',
    '.nf-tb-barra select{width:auto;flex:none;max-width:220px;margin:0}',
    '.nf-tb-linha input[type=checkbox],.nf-tb-cab input[type=checkbox],.nf-tb-barra input[type=checkbox]{accent-color:var(--azul,#2F5BFF)}',
    '.nf-tb-barra label{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:700;opacity:.85}',
    '.nf-tb-info{font-size:12px;opacity:.7;margin-left:auto}',
    '.nf-tb-rolagem{overflow-x:auto;border:1px solid var(--borda,#E2E5F0);border-radius:16px;background:var(--card,#fff)}',
    '.nf-tb-tabela{min-width:1060px}',
    '.nf-tb-tabela.nf-sem-resp{min-width:900px}',
    '.nf-tb-linha,.nf-tb-cab{display:grid;grid-template-columns:30px 30px minmax(230px,1fr) 138px 112px 116px 118px 118px 112px 44px 64px;align-items:center;gap:6px;padding:5px 10px}',
    '.nf-sem-resp .nf-tb-linha,.nf-sem-resp .nf-tb-cab{grid-template-columns:30px 30px minmax(230px,1fr) 138px 112px 118px 118px 112px 44px 64px}',
    '.nf-tb-cab{position:sticky;top:0;z-index:3;padding-top:9px;padding-bottom:9px;border-bottom:1px solid var(--borda,#E2E5F0);background:var(--card,#fff);font-size:11px;font-weight:800;letter-spacing:.5px;text-transform:uppercase;opacity:.9}',
    '.nf-tb-cab button{border:none;background:transparent;color:inherit;font:inherit;font-size:11px;font-weight:800;letter-spacing:.5px;text-transform:uppercase;text-align:left;cursor:pointer;padding:0;display:inline-flex;align-items:center;gap:4px}',
    '.nf-tb-cab .nf-seta{opacity:.9;font-size:10px}',
    '.nf-tb-grupo-cab{display:flex;align-items:center;gap:9px;padding:9px 12px;background:color-mix(in srgb,var(--c,#8E96B5) 10%,var(--card,#fff));border-top:1px solid var(--borda,#E2E5F0);border-left:4px solid var(--c,#8E96B5);cursor:pointer;user-select:none}',
    '.nf-tb-grupo-cab b{font-size:13px}',
    '.nf-tb-grupo-cab .nf-n{padding:1px 8px;border-radius:999px;background:rgba(127,127,127,.2);font-size:11px;font-weight:800}',
    '.nf-tb-grupo-cab .nf-wip{padding:1px 8px;border-radius:999px;background:#E5202E;color:#fff;font-size:11px;font-weight:800}',
    '.nf-tb-grupo-cab svg{width:15px;height:15px;transition:transform .15s}',
    '.nf-tb-grupo.nf-fechado .nf-tb-grupo-cab svg{transform:rotate(-90deg)}',
    '.nf-tb-grupo.nf-fechado .nf-tb-grupo-corpo,.nf-tb-grupo.nf-fechado .nf-tb-rodape{display:none}',
    '.nf-tb-linha{border-top:1px solid var(--borda,#E2E5F0);min-height:46px;background:var(--card,#fff)}',
    '.nf-tb-linha:hover{background:color-mix(in srgb,var(--azul,#2F5BFF) 5%,var(--card,#fff))}',
    '.nf-tb-linha.nf-marcada{background:color-mix(in srgb,var(--azul,#2F5BFF) 12%,var(--card,#fff))}',
    '.nf-tb-linha.nf-arrastando{opacity:.35}',
    '.nf-tb-linha.nf-alvo-acima{box-shadow:0 -3px 0 0 var(--azul,#2F5BFF)}',
    '.nf-tb-linha.nf-alvo-abaixo{box-shadow:0 3px 0 0 var(--azul,#2F5BFF)}',
    '.nf-tb-grupo-corpo.nf-alvo-vazio{box-shadow:inset 0 0 0 2px var(--azul,#2F5BFF)}',
    '.nf-tb-fantasma{position:fixed;z-index:100060;pointer-events:none;border-radius:12px;box-shadow:0 12px 30px rgba(0,0,0,.35);opacity:.95;border:1px solid var(--azul,#2F5BFF)}',
    '.nf-tb-alca{width:26px;height:30px;display:grid;place-items:center;border:none;border-radius:8px;background:transparent;color:inherit;opacity:.45;cursor:grab;touch-action:none;padding:0}',
    '.nf-tb-alca:hover,.nf-tb-alca:focus-visible{opacity:1;background:rgba(127,127,127,.18);outline:none}',
    '.nf-tb-alca svg{width:16px;height:16px}',
    '.nf-tb-linha input[type=checkbox]{width:17px;height:17px;margin:0 auto;display:block}',
    '.nf-tb-linha input[type=text],.nf-tb-linha input[type=date],.nf-tb-linha select{width:100%;min-width:0;padding:7px 8px;border-radius:9px;border:1px solid transparent;background:transparent;color:inherit;font:inherit;font-size:13px;outline:none}',
    '.nf-tb-linha input[type=text]{font-weight:700;font-size:14px}',
    '.nf-tb-linha input:hover,.nf-tb-linha select:hover{border-color:var(--borda,#DDDDE8)}',
    '.nf-tb-linha input:focus,.nf-tb-linha select:focus{border-color:var(--azul,#2F5BFF);background:var(--card,#fff)}',
    '.nf-tb-linha select option{color:#14172B;background:#fff}',
    '.nf-tb-linha input[type=date].nf-atrasada{color:#E5202E;font-weight:700}',
    '.nf-tb-st{display:flex;align-items:center;gap:6px}',
    '.nf-tb-st i{flex:none;width:9px;height:9px;border-radius:50%;background:var(--c)}',
    '.nf-tb-chip{display:inline-flex;align-items:center;gap:6px;max-width:100%;padding:6px 9px;border-radius:9px;border:1px solid var(--borda,#DDDDE8);background:transparent;color:inherit;font:inherit;font-size:12.5px;cursor:pointer}',
    '.nf-tb-chip svg{width:14px;height:14px;flex:none}',
    '.nf-tb-chip.nf-vazio{opacity:.55;border-style:dashed}',
    '.nf-tb-linha .nf-tb-marco{display:grid;place-items:center}',
    '.nf-tb-marco label{display:grid;place-items:center;width:30px;height:30px;border-radius:9px;cursor:pointer}',
    '.nf-tb-marco input{position:absolute;opacity:0;width:0;height:0}',
    '.nf-tb-marco svg{width:18px;height:18px;opacity:.35}',
    '.nf-tb-marco input:checked + svg{opacity:1;color:#FFB300;fill:currentColor}',
    '.nf-tb-acoes{display:flex;gap:2px;justify-content:flex-end}',
    '.nf-tb-icone{width:28px;height:28px;display:grid;place-items:center;border:none;border-radius:8px;background:transparent;color:inherit;opacity:.55;cursor:pointer;padding:0}',
    '.nf-tb-icone:hover{opacity:1;background:rgba(127,127,127,.18)}',
    '.nf-tb-icone svg{width:16px;height:16px}',
    '.nf-tb-rodape{padding:6px 10px 8px 52px;border-top:1px solid var(--borda,#E2E5F0)}',
    '.nf-tb-novo{display:flex;gap:8px}',
    '.nf-tb-novo input{flex:1;max-width:420px;padding:7px 10px;border-radius:10px;border:1px solid var(--azul,#2F5BFF);background:var(--card,#fff);color:inherit;font:inherit;font-size:13px}',
    '.nf-tb-fantasmabtn{border:none;background:transparent;color:inherit;opacity:.6;font:inherit;font-size:13px;font-weight:700;cursor:pointer;padding:5px 2px}',
    '.nf-tb-fantasmabtn:hover{opacity:1}',
    '.nf-tb-vazio{padding:18px;text-align:center;font-size:13px;opacity:.6}',
    '.nf-tb-massa{position:sticky;bottom:12px;z-index:5;display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:12px 0 0;padding:10px 14px;border-radius:16px;background:var(--grad-acento,var(--azul,#2F5BFF));color:var(--on-acento,#fff);box-shadow:0 10px 30px rgba(0,0,0,.3)}',
    '.nf-tb-massa b{margin-right:4px}',
    '.nf-tb-massa select,.nf-tb-massa input[type=date]{width:auto;flex:none;margin:0;padding:7px 10px;border-radius:10px;border:none;background:rgba(255,255,255,.95);color:#14172B;font:inherit;font-size:13px}',
    '.nf-tb-massa button{padding:7px 12px;border:none;border-radius:10px;background:rgba(255,255,255,.22);color:inherit;font:inherit;font-size:13px;font-weight:700;cursor:pointer}',
    '.nf-tb-massa button.nf-perigo{background:#E5202E;color:#fff}',
    '.nf-tb-pop{position:fixed;z-index:100055;min-width:230px;max-width:320px;max-height:320px;overflow:auto;padding:8px;border-radius:14px;border:1px solid var(--borda,#E2E5F0);background:var(--card,#fff);color:var(--tx,#14172B);box-shadow:0 16px 40px rgba(0,0,0,.35)}',
    '.nf-tb-pop input[type=search]{width:100%;margin:0 0 6px;padding:7px 10px;border-radius:9px;border:1px solid var(--borda,#DDDDE8);background:transparent;color:inherit;font:inherit;font-size:13px}',
    '.nf-tb-pop label{display:flex;align-items:center;gap:9px;padding:7px 8px;border-radius:9px;font-size:13px;cursor:pointer}',
    '.nf-tb-pop label:hover{background:rgba(127,127,127,.15)}',
    '.nf-tb-pop label.nf-bloq{opacity:.4;cursor:not-allowed}',
    '.nf-tb-pop .nf-tit{padding:4px 8px 6px;font-size:11px;font-weight:800;letter-spacing:.5px;text-transform:uppercase;opacity:.65}',
    '.nf-tb-pop .nf-av{flex:none;width:22px;height:22px;border-radius:50%;display:grid;place-items:center;color:#fff;font-size:11px;font-weight:800}'
  ].join('\n');
  document.head.appendChild(estilo);

  /* ---------- utilidades ---------- */
  function valida(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''; }
  function atrasada(t) {
    return !!(valida(t.prazo) && t.status !== 'validado' && t.status !== 'realizado' && U.data(t.prazo) < U.hoje());
  }
  function nomeMembro(id) {
    var m = NFV.membros().filter(function (x) { return x.id === id; })[0];
    return m ? m.nome : 'Ex-participante';
  }
  function sigla(id) { var n = nomeMembro(id).trim(); return n ? n.charAt(0).toUpperCase() : '?'; }
  function corMembro(id) { return typeof corDe === 'function' ? corDe(id) : '#4F46E5'; }
  var popAberto = null;
  function fecharPop() {
    if (popAberto) { popAberto.remove(); popAberto = null; document.removeEventListener('mousedown', foraPop, true); document.removeEventListener('keydown', teclaPop, true); }
  }
  function foraPop(e) { if (popAberto && !popAberto.contains(e.target)) fecharPop(); }
  function teclaPop(e) { if (e.key === 'Escape') { e.stopPropagation(); fecharPop(); } }
  function abrirPop(ancora, montar) {
    fecharPop();
    var p = h('div', 'nf-tb-pop');
    montar(p);
    document.body.appendChild(p);
    var r = ancora.getBoundingClientRect();
    var l = Math.min(r.left, window.innerWidth - p.offsetWidth - 8);
    var t = r.bottom + 4;
    if (t + p.offsetHeight > window.innerHeight - 8) t = Math.max(8, r.top - p.offsetHeight - 4);
    p.style.left = Math.max(8, l) + 'px';
    p.style.top = t + 'px';
    popAberto = p;
    setTimeout(function () {
      document.addEventListener('mousedown', foraPop, true);
      document.addEventListener('keydown', teclaPop, true);
    }, 0);
    return p;
  }

  /* ---------- filtros, grupos e ordem ---------- */
  function visiveis(pid) {
    var q = est.busca.trim().toLowerCase();
    return NFV.tarefas(pid).filter(function (t) {
      if (q && String(t.texto || '').toLowerCase().indexOf(q) < 0) return false;
      if (est.fStatus && t.status !== est.fStatus) return false;
      if (est.fPrio && NFV.prioridadeDe(t) !== est.fPrio) return false;
      if (est.fResp === '__nenhum' && (t.responsaveis || []).length) return false;
      if (est.fResp && est.fResp !== '__nenhum' && (t.responsaveis || []).indexOf(est.fResp) < 0) return false;
      if (est.soAtrasadas && !atrasada(t)) return false;
      return true;
    });
  }
  function comparar(a, b) {
    var r = 0;
    var o = est.ordem;
    if (o === 'prazo') r = cmpData(a.prazo, b.prazo);
    else if (o === 'inicio') r = cmpData(a.inicio, b.inicio);
    else if (o === 'nome') r = String(a.texto || '').localeCompare(String(b.texto || ''), 'pt-BR');
    else if (o === 'status') r = ordemStatus(a.status) - ordemStatus(b.status);
    else if (o === 'prioridade') r = ORDEM_PRIO[NFV.prioridadeDe(a)] - ORDEM_PRIO[NFV.prioridadeDe(b)];
    else {
      var oa = typeof a.ordem === 'number' ? a.ordem : Infinity;
      var ob = typeof b.ordem === 'number' ? b.ordem : Infinity;
      r = oa === ob ? 0 : (oa < ob ? -1 : 1);
    }
    if (est.desc && o !== 'manual') r = -r;
    return r || String(a.criadoEm || '').localeCompare(String(b.criadoEm || ''));
  }
  function cmpData(a, b) {
    var va = valida(a), vb = valida(b);
    if (!va && !vb) return 0;
    if (!va) return 1;
    if (!vb) return -1;
    return va < vb ? -1 : (va > vb ? 1 : 0);
  }
  function grupos(pid, lista) {
    var g = [];
    function g1(chave, nome, cor, extra) { var x = { chave: chave, nome: nome, cor: cor || '#8E96B5', tarefas: [], extra: extra || {} }; g.push(x); return x; }
    var mapa = {};
    if (est.agrupar === 'status') {
      STATUS_ESP.forEach(function (s) { mapa[s[0]] = g1(s[0], s[1], s[2], { status: s[0] }); });
      lista.forEach(function (t) { (mapa[t.status] || mapa.afazer).tarefas.push(t); });
    } else if (est.agrupar === 'prioridade') {
      PRIOS.forEach(function (p) { mapa[p[0]] = g1(p[0], p[1], p[2], { prioridade: p[0] }); });
      lista.forEach(function (t) { mapa[NFV.prioridadeDe(t)].tarefas.push(t); });
    } else if (est.agrupar === 'prazo') {
      var hj = U.hoje();
      var fimSemana = U.soma(hj, 7 - ((hj.getDay() + 6) % 7) - 1);
      [['atrasadas', 'Atrasadas', '#E5202E'], ['hoje', 'Hoje', '#FFB300'], ['semana', 'Esta semana', '#2F5BFF'], ['depois', 'Depois', '#8E96B5'], ['sem', 'Sem prazo', '#8E96B5']].forEach(function (x) { mapa[x[0]] = g1(x[0], x[1], x[2]); });
      lista.forEach(function (t) {
        var d = valida(t.prazo) ? U.data(t.prazo) : null;
        var k = !d ? 'sem' : (atrasada(t) ? 'atrasadas' : (U.dif(hj, d) === 0 ? 'hoje' : (d <= fimSemana ? 'semana' : 'depois')));
        mapa[k].tarefas.push(t);
      });
      g = g.filter(function (x) { return x.tarefas.length; });
    } else if (est.agrupar === 'resp') {
      NFV.membros().forEach(function (m) { mapa[m.id] = g1(m.id, m.nome, corMembro(m.id), { responsavel: m.id }); });
      mapa.__nenhum = g1('__nenhum', 'Sem responsável', '#8E96B5', {});
      lista.forEach(function (t) {
        var r = (t.responsaveis || []);
        if (!r.length) mapa.__nenhum.tarefas.push(t);
        r.forEach(function (id) { (mapa[id] || (mapa[id] = g1(id, 'Ex-participante', '#8E96B5', {}))).tarefas.push(t); });
      });
      g = g.filter(function (x) { return x.tarefas.length || x.chave !== '__nenhum'; });
    } else {
      g1('todas', 'Todas as tarefas', 'var(--azul,#2F5BFF)', {}).tarefas = lista.slice();
    }
    g.forEach(function (x) { x.tarefas.sort(comparar); });
    return g;
  }

  /* ---------- desenho ---------- */
  var caixa = null;
  var focoPendente = null;
  function selecionarOpcao(sel, opcoes, atual) {
    opcoes.forEach(function (o) {
      var op = h('option', null, o[1]);
      op.value = o[0];
      if (o[0] === atual) op.selected = true;
      sel.appendChild(op);
    });
    return sel;
  }
  function renderLista() {
    var pid = NFV.pid();
    var reg = pid && projEsp[pid];
    caixa = document.getElementById('aba-lista');
    if (!caixa || !reg) return;
    if (est.pid !== pid) { est.pid = pid; est.marcadas = {}; est.colapsados = {}; est.busca = ''; est.fStatus = ''; est.fPrio = ''; est.fResp = ''; est.soAtrasadas = false; }
    fecharPop();
    var nuvem = !NFV.ehLocal();
    if (!nuvem && est.agrupar === 'resp') est.agrupar = 'status';
    var todas = NFV.tarefas(pid);
    var lista = visiveis(pid);
    Object.keys(est.marcadas).forEach(function (id) { if (!todas.some(function (t) { return t.id === id; })) delete est.marcadas[id]; });
    caixa.textContent = '';
    caixa.className = 'nf-tb';

    /* barra de filtros */
    var barra = h('div', 'nf-tb-barra');
    var busca = document.createElement('input');
    busca.type = 'search';
    busca.placeholder = 'Buscar tarefa...';
    busca.value = est.busca;
    busca.setAttribute('aria-label', 'Buscar tarefa');
    busca.addEventListener('input', function () { est.busca = busca.value; clearTimeout(busca.__t); busca.__t = setTimeout(function () { focoPendente = { busca: true }; desenhar(); }, 220); });
    barra.appendChild(busca);
    var selAgr = document.createElement('select');
    selAgr.setAttribute('aria-label', 'Agrupar por');
    selecionarOpcao(selAgr, [['status', 'Agrupar: Status'], ['prioridade', 'Agrupar: Prioridade'], ['prazo', 'Agrupar: Prazo']].concat(nuvem ? [['resp', 'Agrupar: Responsável']] : []).concat([['nenhum', 'Sem agrupamento']]), est.agrupar);
    selAgr.addEventListener('change', function () { est.agrupar = selAgr.value; desenhar(); });
    barra.appendChild(selAgr);
    var selOrd = document.createElement('select');
    selOrd.setAttribute('aria-label', 'Ordenar por');
    selecionarOpcao(selOrd, [['manual', 'Ordem: manual (arrastar)'], ['prazo', 'Ordem: prazo'], ['inicio', 'Ordem: início'], ['nome', 'Ordem: nome'], ['status', 'Ordem: status'], ['prioridade', 'Ordem: prioridade']], est.ordem);
    selOrd.addEventListener('change', function () { est.ordem = selOrd.value; est.desc = false; desenhar(); });
    barra.appendChild(selOrd);
    var selSt = document.createElement('select');
    selSt.setAttribute('aria-label', 'Filtrar por status');
    selecionarOpcao(selSt, [['', 'Todos os status']].concat(STATUS_ESP.map(function (s) { return [s[0], s[1]]; })), est.fStatus);
    selSt.addEventListener('change', function () { est.fStatus = selSt.value; desenhar(); });
    barra.appendChild(selSt);
    var selPr = document.createElement('select');
    selPr.setAttribute('aria-label', 'Filtrar por prioridade');
    selecionarOpcao(selPr, [['', 'Todas as prioridades']].concat(PRIOS.map(function (p) { return [p[0], p[1]]; })), est.fPrio);
    selPr.addEventListener('change', function () { est.fPrio = selPr.value; desenhar(); });
    barra.appendChild(selPr);
    if (nuvem) {
      var selRe = document.createElement('select');
      selRe.setAttribute('aria-label', 'Filtrar por responsável');
      selecionarOpcao(selRe, [['', 'Todos os responsáveis'], ['__nenhum', 'Sem responsável']].concat(NFV.membros().map(function (m) { return [m.id, m.nome]; })), est.fResp);
      selRe.addEventListener('change', function () { est.fResp = selRe.value; desenhar(); });
      barra.appendChild(selRe);
    }
    var lab = h('label');
    var ckA = document.createElement('input');
    ckA.type = 'checkbox';
    ckA.checked = est.soAtrasadas;
    ckA.addEventListener('change', function () { est.soAtrasadas = ckA.checked; desenhar(); });
    lab.appendChild(ckA);
    lab.appendChild(document.createTextNode('Atrasadas'));
    barra.appendChild(lab);
    barra.appendChild(h('span', 'nf-tb-info', lista.length + (lista.length === todas.length ? '' : ' de ' + todas.length) + (lista.length === 1 ? ' tarefa' : ' tarefas')));
    caixa.appendChild(barra);

    /* tabela */
    var rolagem = h('div', 'nf-tb-rolagem');
    var tabela = h('div', 'nf-tb-tabela' + (nuvem ? '' : ' nf-sem-resp'));
    var cab = h('div', 'nf-tb-cab');
    cab.appendChild(h('span'));
    var tudo = document.createElement('input');
    tudo.type = 'checkbox';
    tudo.setAttribute('aria-label', 'Selecionar todas as tarefas visíveis');
    tudo.checked = lista.length > 0 && lista.every(function (t) { return est.marcadas[t.id]; });
    tudo.addEventListener('change', function () { lista.forEach(function (t) { if (tudo.checked) est.marcadas[t.id] = true; else delete est.marcadas[t.id]; }); desenhar(); });
    cab.appendChild(tudo);
    function cabBotao(rotulo, chave) {
      var b = h('button');
      b.type = 'button';
      b.appendChild(document.createTextNode(rotulo));
      if (chave && est.ordem === chave) b.appendChild(h('span', 'nf-seta', est.desc ? '▼' : '▲'));
      if (chave) b.addEventListener('click', function () {
        if (est.ordem === chave) est.desc = !est.desc; else { est.ordem = chave; est.desc = false; }
        desenhar();
      });
      return b;
    }
    var cols = [['Tarefa', 'nome'], ['Status', 'status'], ['Prioridade', 'prioridade']].concat(nuvem ? [['Responsável', null]] : []).concat([['Início', 'inicio'], ['Prazo', 'prazo'], ['Depende de', null], ['Marco', null], ['', null]]);
    cols.forEach(function (c) { var s = h('span'); if (c[0]) s.appendChild(cabBotao(c[0], c[1])); cab.appendChild(s); });
    tabela.appendChild(cab);

    var gs = grupos(pid, lista);
    gs.forEach(function (g) { tabela.appendChild(desenharGrupo(pid, g, nuvem)); });
    if (!lista.length) tabela.appendChild(h('div', 'nf-tb-vazio', todas.length ? 'Nenhuma tarefa com esses filtros.' : 'Nenhuma tarefa ainda. Use "+ Adicionar" no grupo abaixo.'));
    rolagem.appendChild(tabela);
    caixa.appendChild(rolagem);
    ativarArraste(tabela, pid);

    /* barra de edição em massa */
    var ids = Object.keys(est.marcadas);
    if (ids.length) caixa.appendChild(barraMassa(pid, ids, nuvem));

    if (focoPendente) {
      var f = focoPendente;
      focoPendente = null;
      if (f.busca) { var b2 = caixa.querySelector('input[type=search]'); if (b2) { b2.focus(); b2.setSelectionRange(b2.value.length, b2.value.length); } }
      else if (f.id) { var el = caixa.querySelector('[data-id="' + f.id + '"] [data-campo="' + f.campo + '"]'); if (el) el.focus(); }
      else if (f.novo) { var n = caixa.querySelector('[data-grupo="' + f.novo + '"] .nf-tb-novo input'); if (n) n.focus(); }
    }
  }
  function desenhar() { renderLista(); }

  function desenharGrupo(pid, g, nuvem) {
    var raiz = h('div', 'nf-tb-grupo' + (est.colapsados[g.chave] ? ' nf-fechado' : ''));
    raiz.setAttribute('data-grupo', g.chave);
    var cab = h('div', 'nf-tb-grupo-cab');
    cab.style.setProperty('--c', g.cor);
    var seta = document.createElement('span');
    seta.innerHTML = ICO.esq.replace('M14.5 6l-6 6 6 6', 'M6 9.5l6 6 6-6');
    cab.appendChild(seta.firstChild);
    cab.appendChild(h('b', null, g.nome));
    cab.appendChild(h('span', 'nf-n', String(g.tarefas.length)));
    if (est.agrupar === 'status') {
      var lim = NFV.limite(pid, g.chave);
      if (lim) {
        var total = NFV.tarefas(pid).filter(function (t) { return t.status === g.chave; }).length;
        if (total > lim) cab.appendChild(h('span', 'nf-wip', 'limite ' + total + '/' + lim));
      }
    }
    cab.addEventListener('click', function () { est.colapsados[g.chave] = !est.colapsados[g.chave]; raiz.classList.toggle('nf-fechado'); });
    raiz.appendChild(cab);
    var corpo = h('div', 'nf-tb-grupo-corpo');
    g.tarefas.forEach(function (t) { corpo.appendChild(desenharLinha(pid, t, nuvem)); });
    raiz.appendChild(corpo);
    var rodape = h('div', 'nf-tb-rodape');
    var ghost = h('button', 'nf-tb-fantasmabtn', '+ Adicionar');
    ghost.type = 'button';
    ghost.addEventListener('click', function () {
      rodape.textContent = '';
      var f = h('div', 'nf-tb-novo');
      var inp = document.createElement('input');
      inp.type = 'text';
      inp.placeholder = 'Título da tarefa e Enter';
      inp.maxLength = 200;
      inp.setAttribute('aria-label', 'Título da nova tarefa em ' + g.nome);
      f.appendChild(inp);
      rodape.appendChild(f);
      inp.focus();
      var enviado = false;
      inp.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { desenhar(); return; }
        if (e.key !== 'Enter' || enviado) return;
        e.preventDefault();
        var t = inp.value.trim();
        if (!t) { desenhar(); return; }
        enviado = true;
        var extra = { texto: t };
        if (g.extra.status) extra.status = g.extra.status;
        if (g.extra.prioridade) extra.prioridade = g.extra.prioridade;
        if (g.extra.responsavel && !NFV.ehLocal()) extra.responsaveis = [g.extra.responsavel];
        focoPendente = { novo: g.chave };
        NFV.criar(pid, extra);
      });
    });
    rodape.appendChild(ghost);
    raiz.appendChild(rodape);
    return raiz;
  }

  function campo(el, nome) { el.setAttribute('data-campo', nome); return el; }
  function desenharLinha(pid, t, nuvem) {
    var l = h('div', 'nf-tb-linha' + (est.marcadas[t.id] ? ' nf-marcada' : ''));
    l.setAttribute('data-id', t.id);
    var alca = h('button', 'nf-tb-alca');
    alca.type = 'button';
    alca.innerHTML = ICO.alca;
    alca.title = 'Arraste para reordenar (ou use as setas ↑ ↓ com o botão em foco)';
    alca.setAttribute('aria-label', 'Reordenar: ' + t.texto);
    campo(alca, 'alca');
    l.appendChild(alca);
    var ck = document.createElement('input');
    ck.type = 'checkbox';
    ck.checked = !!est.marcadas[t.id];
    ck.setAttribute('aria-label', 'Selecionar: ' + t.texto);
    ck.addEventListener('change', function () { if (ck.checked) est.marcadas[t.id] = true; else delete est.marcadas[t.id]; l.classList.toggle('nf-marcada', ck.checked); atualizarMassa(pid, nuvem); });
    l.appendChild(ck);
    var txt = document.createElement('input');
    txt.type = 'text';
    txt.value = t.texto || '';
    txt.maxLength = 200;
    txt.setAttribute('aria-label', 'Título da tarefa');
    campo(txt, 'texto');
    txt.addEventListener('change', function () {
      var v = txt.value.trim();
      if (!v) { txt.value = t.texto; return; }
      t.texto = v;
      NFV.editar(pid, t.id, { texto: v }, true);
    });
    txt.addEventListener('keydown', function (e) { if (e.key === 'Enter') txt.blur(); });
    l.appendChild(txt);
    /* status */
    var cs = h('div', 'nf-tb-st');
    var info = infoStatus(t.status);
    cs.style.setProperty('--c', info[2]);
    cs.appendChild(document.createElement('i'));
    var ss = document.createElement('select');
    ss.setAttribute('aria-label', 'Status');
    selecionarOpcao(ss, STATUS_ESP.map(function (s) { return [s[0], s[1]]; }), t.status);
    campo(ss, 'status');
    ss.addEventListener('change', function () { focoPendente = { id: t.id, campo: 'status' }; moverTarefa(t.id, ss.value); });
    cs.appendChild(ss);
    l.appendChild(cs);
    /* prioridade */
    var sp = document.createElement('select');
    sp.setAttribute('aria-label', 'Prioridade');
    selecionarOpcao(sp, PRIOS.map(function (p) { return [p[0], p[1]]; }), NFV.prioridadeDe(t));
    campo(sp, 'prioridade');
    sp.addEventListener('change', function () { t.prioridade = sp.value; NFV.editar(pid, t.id, { prioridade: sp.value }, true); });
    l.appendChild(sp);
    /* responsáveis (só nos espaços compartilhados) */
    if (nuvem) {
      var rb = h('button', 'nf-tb-chip' + ((t.responsaveis || []).length ? '' : ' nf-vazio'));
      rb.type = 'button';
      campo(rb, 'resp');
      rb.setAttribute('aria-label', 'Responsáveis');
      var rs = t.responsaveis || [];
      rb.innerHTML = ICO.pessoas;
      rb.appendChild(document.createTextNode(rs.length ? (rs.length === 1 ? nomeMembro(rs[0]).split(' ')[0] : rs.length + ' pessoas') : 'Atribuir'));
      rb.addEventListener('click', function () { escolherResponsaveis(pid, t, rb); });
      l.appendChild(rb);
    }
    /* datas */
    var di = document.createElement('input');
    di.type = 'date';
    di.value = valida(t.inicio);
    di.setAttribute('aria-label', 'Início');
    campo(di, 'inicio');
    var dp = document.createElement('input');
    dp.type = 'date';
    dp.value = valida(t.prazo);
    dp.setAttribute('aria-label', 'Prazo');
    campo(dp, 'prazo');
    if (atrasada(t)) dp.classList.add('nf-atrasada');
    di.addEventListener('change', function () {
      var m = { inicio: di.value || null };
      if (di.value && dp.value && dp.value < di.value) { m.prazo = di.value; dp.value = di.value; }
      Object.assign(t, m);
      NFV.editar(pid, t.id, m, true);
      dp.classList.toggle('nf-atrasada', atrasada(t));
    });
    dp.addEventListener('change', function () {
      var m = { prazo: dp.value || null };
      if (dp.value && di.value && dp.value < di.value) { m.inicio = dp.value; di.value = dp.value; }
      Object.assign(t, m);
      NFV.editar(pid, t.id, m, true);
      dp.classList.toggle('nf-atrasada', atrasada(t));
    });
    l.appendChild(di);
    l.appendChild(dp);
    /* dependências */
    var deps = Array.isArray(t.deps) ? t.deps : [];
    var db = h('button', 'nf-tb-chip' + (deps.length ? '' : ' nf-vazio'));
    db.type = 'button';
    campo(db, 'deps');
    db.setAttribute('aria-label', 'Depende de');
    db.innerHTML = ICO.elo;
    db.appendChild(document.createTextNode(deps.length ? deps.length + (deps.length === 1 ? ' tarefa' : ' tarefas') : 'Nenhuma'));
    db.addEventListener('click', function () { escolherDeps(pid, t, db); });
    l.appendChild(db);
    /* marco */
    var mc = h('div', 'nf-tb-marco');
    var ml = h('label');
    ml.title = 'Marco (milestone)';
    var mk = document.createElement('input');
    mk.type = 'checkbox';
    mk.checked = !!t.marco;
    mk.setAttribute('aria-label', 'Marco');
    campo(mk, 'marco');
    mk.addEventListener('change', function () { t.marco = mk.checked; NFV.editar(pid, t.id, { marco: mk.checked }, true); });
    ml.appendChild(mk);
    var sv = document.createElement('span');
    sv.innerHTML = ICO.losango;
    ml.appendChild(sv.firstChild);
    mc.appendChild(ml);
    l.appendChild(mc);
    /* ações */
    var ac = h('div', 'nf-tb-acoes');
    var abrir = h('button', 'nf-tb-icone');
    abrir.type = 'button';
    abrir.title = 'Abrir a tarefa';
    abrir.setAttribute('aria-label', 'Abrir: ' + t.texto);
    abrir.innerHTML = ICO.detalhes;
    abrir.addEventListener('click', function () { abrirTarefaEsp(t.id, pid); });
    var del = h('button', 'nf-tb-icone');
    del.type = 'button';
    del.title = 'Excluir a tarefa';
    del.setAttribute('aria-label', 'Excluir: ' + t.texto);
    del.innerHTML = ICO.lixo;
    del.addEventListener('click', function () {
      if (!confirm('Excluir a tarefa "' + t.texto + '"?')) return;
      NFV.excluir(pid, [t.id]);
    });
    ac.appendChild(abrir);
    ac.appendChild(del);
    l.appendChild(ac);
    return l;
  }

  /* ---------- seletores em balão: responsáveis e dependências ---------- */
  function escolherResponsaveis(pid, t, ancora) {
    abrirPop(ancora, function (p) {
      p.appendChild(h('div', 'nf-tit', 'Responsáveis'));
      var membros = NFV.membros();
      if (!membros.length) p.appendChild(h('div', 'nf-tit', 'Nenhum participante neste espaço.'));
      membros.forEach(function (m) {
        var lab = h('label');
        var ck = document.createElement('input');
        ck.type = 'checkbox';
        ck.checked = (t.responsaveis || []).indexOf(m.id) >= 0;
        ck.addEventListener('change', function () {
          var atual = (t.responsaveis || []).slice();
          var i = atual.indexOf(m.id);
          if (ck.checked && i < 0) atual.push(m.id);
          if (!ck.checked && i >= 0) atual.splice(i, 1);
          t.responsaveis = atual;
          NFV.editar(pid, t.id, { responsaveis: atual }, true);
          ancora.textContent = '';
          ancora.innerHTML = ICO.pessoas;
          ancora.appendChild(document.createTextNode(atual.length ? (atual.length === 1 ? nomeMembro(atual[0]).split(' ')[0] : atual.length + ' pessoas') : 'Atribuir'));
          ancora.classList.toggle('nf-vazio', !atual.length);
        });
        var av = h('span', 'nf-av', sigla(m.id));
        av.style.background = corMembro(m.id);
        lab.appendChild(ck);
        lab.appendChild(av);
        lab.appendChild(document.createTextNode(m.nome + (m.id === meuId() ? ' (eu)' : '')));
        p.appendChild(lab);
      });
    });
  }
  function escolherDeps(pid, t, ancora) {
    abrirPop(ancora, function (p) {
      p.appendChild(h('div', 'nf-tit', 'Esta tarefa só começa depois de...'));
      var busca = document.createElement('input');
      busca.type = 'search';
      busca.placeholder = 'Buscar tarefa';
      p.appendChild(busca);
      var lista = h('div');
      p.appendChild(lista);
      function atual() { return Array.isArray(t.deps) ? t.deps.slice() : []; }
      function desenharLista() {
        lista.textContent = '';
        var q = busca.value.trim().toLowerCase();
        var outras = NFV.tarefas(pid).filter(function (o) { return o.id !== t.id && (!q || String(o.texto).toLowerCase().indexOf(q) >= 0); });
        if (!outras.length) lista.appendChild(h('div', 'nf-tit', 'Nenhuma outra tarefa.'));
        outras.forEach(function (o) {
          var ja = atual().indexOf(o.id) >= 0;
          var ciclo = !ja && NFV.criaCiclo(pid, t.id, o.id);
          var lab = h('label', ciclo ? 'nf-bloq' : '');
          if (ciclo) lab.title = 'Ligar essa tarefa criaria um ciclo (ela já depende desta).';
          var ck = document.createElement('input');
          ck.type = 'checkbox';
          ck.checked = ja;
          ck.disabled = ciclo;
          ck.setAttribute('data-dep', o.id);
          ck.addEventListener('change', function () {
            var d = atual();
            var i = d.indexOf(o.id);
            if (ck.checked && i < 0) d.push(o.id);
            if (!ck.checked && i >= 0) d.splice(i, 1);
            t.deps = d;
            NFV.editar(pid, t.id, { deps: d }, true);
            ancora.textContent = '';
            ancora.innerHTML = ICO.elo;
            ancora.appendChild(document.createTextNode(d.length ? d.length + (d.length === 1 ? ' tarefa' : ' tarefas') : 'Nenhuma'));
            ancora.classList.toggle('nf-vazio', !d.length);
            desenharLista();
          });
          lab.appendChild(ck);
          lab.appendChild(document.createTextNode(o.texto));
          lista.appendChild(lab);
        });
      }
      busca.addEventListener('input', desenharLista);
      desenharLista();
    });
  }

  /* ---------- edição em massa ---------- */
  function barraMassa(pid, ids, nuvem) {
    var b = h('div', 'nf-tb-massa');
    b.appendChild(h('b', null, ids.length + (ids.length === 1 ? ' selecionada' : ' selecionadas')));
    var ss = document.createElement('select');
    ss.setAttribute('aria-label', 'Mudar status das selecionadas');
    selecionarOpcao(ss, [['', 'Mudar status...']].concat(STATUS_ESP.map(function (s) { return [s[0], s[1]]; })), '');
    ss.addEventListener('change', function () {
      if (!ss.value) return;
      var st = ss.value;
      var lim = NFV.limite(pid, st);
      var jaNaColuna = NFV.tarefas(pid).filter(function (t) { return t.status === st; }).length;
      var entram = ids.filter(function (id) { var t = achaTarefa(pid, id); return t && t.status !== st; }).length;
      if (lim && jaNaColuna + entram > lim && !confirm('Isso deixa a coluna "' + infoStatus(st)[1] + '" acima do limite (' + (jaNaColuna + entram) + '/' + lim + ').\n\nMover mesmo assim?')) { ss.value = ''; return; }
      NFV.editar(pid, ids, { status: st });
    });
    b.appendChild(ss);
    var sp = document.createElement('select');
    sp.setAttribute('aria-label', 'Mudar prioridade das selecionadas');
    selecionarOpcao(sp, [['', 'Prioridade...']].concat(PRIOS.map(function (p) { return [p[0], p[1]]; })), '');
    sp.addEventListener('change', function () { if (sp.value) NFV.editar(pid, ids, { prioridade: sp.value }); });
    b.appendChild(sp);
    var dp = document.createElement('input');
    dp.type = 'date';
    dp.setAttribute('aria-label', 'Definir prazo das selecionadas');
    dp.addEventListener('change', function () {
      if (!dp.value) return;
      var v = dp.value;
      NFV.editar(pid, ids, function (t) { var m = { prazo: v }; if (valida(t.inicio) && t.inicio > v) m.inicio = v; return m; });
    });
    b.appendChild(dp);
    if (nuvem) {
      var sr = document.createElement('select');
      sr.setAttribute('aria-label', 'Atribuir as selecionadas a');
      selecionarOpcao(sr, [['', 'Atribuir a...']].concat(NFV.membros().map(function (m) { return [m.id, m.nome]; })), '');
      sr.addEventListener('change', function () {
        if (!sr.value) return;
        var quem = sr.value;
        NFV.editar(pid, ids, function (t) { var r = (t.responsaveis || []).slice(); if (r.indexOf(quem) < 0) r.push(quem); return { responsaveis: r }; });
      });
      b.appendChild(sr);
    }
    var ex = h('button', 'nf-perigo', 'Excluir');
    ex.type = 'button';
    ex.addEventListener('click', function () {
      if (!confirm('Excluir ' + ids.length + (ids.length === 1 ? ' tarefa' : ' tarefas') + '? Isso não pode ser desfeito.')) return;
      est.marcadas = {};
      NFV.excluir(pid, ids);
    });
    b.appendChild(ex);
    var lp = h('button', null, 'Limpar seleção');
    lp.type = 'button';
    lp.addEventListener('click', function () { est.marcadas = {}; desenhar(); });
    b.appendChild(lp);
    return b;
  }
  function atualizarMassa(pid, nuvem) {
    var antiga = caixa.querySelector('.nf-tb-massa');
    if (antiga) antiga.remove();
    var ids = Object.keys(est.marcadas);
    if (ids.length) caixa.appendChild(barraMassa(pid, ids, nuvem));
    var tudo = caixa.querySelector('.nf-tb-cab input[type=checkbox]');
    if (tudo) { var vis = caixa.querySelectorAll('.nf-tb-linha'); tudo.checked = vis.length > 0 && Array.prototype.every.call(vis, function (x) { return est.marcadas[x.getAttribute('data-id')]; }); }
  }

  /* ---------- arrastar para reordenar (mouse, caneta e toque) ---------- */
  function idsDoGrupo(grupoEl) {
    return Array.prototype.map.call(grupoEl.querySelectorAll('.nf-tb-linha'), function (x) { return x.getAttribute('data-id'); });
  }
  function soltarNoGrupo(pid, id, chaveDestino, indice) {
    var grupo = caixa.querySelector('.nf-tb-grupo[data-grupo="' + chaveDestino + '"]');
    if (!grupo) return;
    var linhaOrigem = caixa.querySelector('.nf-tb-linha[data-id="' + id + '"]');
    var chaveOrigem = linhaOrigem ? linhaOrigem.closest('.nf-tb-grupo').getAttribute('data-grupo') : chaveDestino;
    var ids = idsDoGrupo(grupo).filter(function (x) { return x !== id; });
    ids.splice(Math.max(0, Math.min(indice, ids.length)), 0, id);
    var extra = {};
    if (chaveOrigem !== chaveDestino) {
      if (est.agrupar === 'status') extra.status = chaveDestino;
      else if (est.agrupar === 'prioridade') extra.prioridade = chaveDestino;
      else { if (typeof toast === 'function') toast('Para mudar de grupo, edite o campo da tarefa.', true); desenhar(); return; }
      if (extra.status && !NFV.checarWip(pid, id, extra.status)) { desenhar(); return; }
    }
    est.ordem = 'manual';
    est.desc = false;
    var posicao = {};
    ids.forEach(function (x, i) { posicao[x] = (i + 1) * 1000; });
    NFV.editar(pid, ids, function (t) {
      var m = { ordem: posicao[t.id] };
      if (t.id === id) Object.keys(extra).forEach(function (k) { m[k] = extra[k]; });
      return m;
    });
  }
  function ativarArraste(tabela, pid) {
    tabela.addEventListener('pointerdown', function (e) {
      var alca = e.target.closest && e.target.closest('.nf-tb-alca');
      if (!alca || (e.pointerType === 'mouse' && e.button !== 0)) return;
      var linha = alca.closest('.nf-tb-linha');
      var id = linha.getAttribute('data-id');
      e.preventDefault();
      var rect = linha.getBoundingClientRect();
      var desloc = e.clientY - rect.top;
      var fantasma = linha.cloneNode(true);
      fantasma.classList.add('nf-tb-fantasma');
      fantasma.style.width = rect.width + 'px';
      fantasma.style.left = rect.left + 'px';
      fantasma.style.top = rect.top + 'px';
      document.body.appendChild(fantasma);
      linha.classList.add('nf-arrastando');
      var alvo = null;
      function limparMarcas() {
        tabela.querySelectorAll('.nf-alvo-acima,.nf-alvo-abaixo,.nf-alvo-vazio').forEach(function (x) { x.classList.remove('nf-alvo-acima', 'nf-alvo-abaixo', 'nf-alvo-vazio'); });
      }
      function mover(ev) {
        fantasma.style.top = (ev.clientY - desloc) + 'px';
        if (ev.clientY < 90) window.scrollBy(0, -14);
        else if (ev.clientY > window.innerHeight - 90) window.scrollBy(0, 14);
        fantasma.style.display = 'none';
        var sob = document.elementFromPoint(ev.clientX, ev.clientY);
        fantasma.style.display = '';
        limparMarcas();
        alvo = null;
        if (!sob) return;
        var l2 = sob.closest('.nf-tb-linha');
        if (l2 && l2 !== linha) {
          var r = l2.getBoundingClientRect();
          var antes = ev.clientY < r.top + r.height / 2;
          l2.classList.add(antes ? 'nf-alvo-acima' : 'nf-alvo-abaixo');
          var g = l2.closest('.nf-tb-grupo');
          var irmaos = idsDoGrupo(g).filter(function (x) { return x !== id; });
          var pos = irmaos.indexOf(l2.getAttribute('data-id')) + (antes ? 0 : 1);
          alvo = { chave: g.getAttribute('data-grupo'), indice: pos };
          return;
        }
        var gr = sob.closest('.nf-tb-grupo');
        if (gr && !gr.classList.contains('nf-fechado')) {
          var corpo = gr.querySelector('.nf-tb-grupo-corpo');
          var rc = corpo.getBoundingClientRect();
          var ultimas = idsDoGrupo(gr).filter(function (x) { return x !== id; });
          if (!ultimas.length || ev.clientY >= rc.bottom - 4 || sob.closest('.nf-tb-rodape')) {
            corpo.classList.add('nf-alvo-vazio');
            alvo = { chave: gr.getAttribute('data-grupo'), indice: ultimas.length };
          }
        }
      }
      function soltar() {
        document.removeEventListener('pointermove', mover, true);
        document.removeEventListener('pointerup', soltar, true);
        document.removeEventListener('pointercancel', soltar, true);
        fantasma.remove();
        linha.classList.remove('nf-arrastando');
        limparMarcas();
        if (alvo) soltarNoGrupo(pid, id, alvo.chave, alvo.indice);
      }
      document.addEventListener('pointermove', mover, true);
      document.addEventListener('pointerup', soltar, true);
      document.addEventListener('pointercancel', soltar, true);
      mover(e);
    });
    /* teclado: com o botão de arrastar em foco, as setas sobem e descem a tarefa */
    tabela.addEventListener('keydown', function (e) {
      var alca = e.target.closest && e.target.closest('.nf-tb-alca');
      if (!alca || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
      e.preventDefault();
      var linha = alca.closest('.nf-tb-linha');
      var id = linha.getAttribute('data-id');
      var g = linha.closest('.nf-tb-grupo');
      var ids = idsDoGrupo(g);
      var i = ids.indexOf(id);
      var j = e.key === 'ArrowUp' ? i - 1 : i + 1;
      if (j < 0 || j >= ids.length) return;
      focoPendente = { id: id, campo: 'alca' };
      soltarNoGrupo(pid, id, g.getAttribute('data-grupo'), j);
    });
  }

  /* troca a lista antiga por esta */
  renderListaProj = function () { renderLista(); };
  NFV.renderLista = renderLista;
})();
/* ===== AJUSTES 46 - FIM ===== */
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
    /* ===== AJUSTES 48 - CALENDÁRIO: PRINCIPAL, PROJETOS E ESPAÇOS (substitui o AJUSTES 42) ===== */
(function () {
  if (window.NowFindCalendario) { try { console.warn('Calendário: apague o bloco AJUSTES 42 antigo antes de colar este.'); } catch (e) {} return; }
  if (!window.NFV || typeof apiEventosHome !== 'function' || document.getElementById('nfCal')) return;
  var U = NFV.u, h = U.h, ICO = U.ICO;

  var HH = 52;
  var MESES = U.MESES, MESES_CURTOS = U.MESES_CURTOS;
  var DIAS_CURTOS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
  var DIAS_LONGOS = ['segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado', 'domingo'];
  var COR_PRINCIPAL = '#2F5BFF';
  var PALETA = ['#E5742F', '#1FA97A', '#9B5DE5', '#D6336C', '#0E9AA7', '#C9A227', '#6C7A89', '#3F8F29', '#B5446E', '#7C4DFF', '#C2410C', '#0F766E',
    '#B45309', '#4D7C0F', '#A21CAF', '#0369A1', '#BE123C', '#047857', '#6D28D9', '#CA8A04', '#9A3412', '#115E59', '#86198F', '#475569'];

  /* ---------- datas ---------- */
  var pad = U.pad;
  function iniDia(d) { var x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
  function somaDias(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function iniSemana(d) { var x = iniDia(d); return somaDias(x, -((x.getDay() + 6) % 7)); }
  function iniMes(d) { return new Date(d.getFullYear(), d.getMonth(), 1); }
  function mesmoDia(a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
  function ymd(d) { return U.ymd(d); }
  function hhmm(d) { return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function diaSemana(d) { return (d.getDay() + 6) % 7; }
  function hoje() { return iniDia(new Date()); }
  function maiuscula(t) { return String(t).charAt(0).toUpperCase() + String(t).slice(1); }
  function svgIco(nome) { var s = document.createElement('span'); s.innerHTML = ICO[nome] || ''; return s.firstChild; }

  /* ---------- cores e etiquetas ---------- */
  /* cada projeto tem a sua cor: começa por um cálculo fixo e, se já houver outro projeto com a mesma, pega a próxima livre; fica guardado neste aparelho */
  var mapaCores = null;
  function lerCores() {
    if (mapaCores) return mapaCores;
    try { mapaCores = JSON.parse(localStorage.getItem('nowfind_cores_projetos') || '{}') || {}; } catch (e) { mapaCores = {}; }
    return mapaCores;
  }
  function corProjeto(id) {
    var chave = String(id || '');
    var m = lerCores();
    if (m[chave] !== undefined) return PALETA[m[chave] % PALETA.length];
    var x = 7;
    for (var i = 0; i < chave.length; i++) x = (x * 31 + chave.charCodeAt(i)) % 9973;
    var usadas = {};
    Object.keys(m).forEach(function (k) { usadas[m[k]] = true; });
    var idx = x % PALETA.length;
    for (var t = 0; t < PALETA.length && usadas[idx]; t++) idx = (idx + 1) % PALETA.length;
    m[chave] = idx;
    try { localStorage.setItem('nowfind_cores_projetos', JSON.stringify(m)); } catch (e) {}
    return PALETA[idx];
  }
  /* "Espaço-projeto": o nome do espaço, um traço e o nome do projeto */
  function rotuloProj(espaco, projeto, ambiente) {
    if (espaco === '__avulso') return projeto;
    if (espaco) return espaco + '-' + projeto;
    return (ambiente === 'profissional' ? 'Profissional' : 'Pessoal') + '-' + projeto;
  }
  NFV.cores = { principal: COR_PRINCIPAL, projeto: corProjeto, rotulo: rotuloProj };

  /* ---------- eventos: de onde vêm e como se gravam ---------- */
  function boolInt(v) { return v === true || Number(v) === 1; }
  function dePessoal(ev, vinc) {
    var ini = new Date(ev.inicio), fim = new Date(ev.fim);
    if (isNaN(ini.getTime())) return null;
    if (isNaN(fim.getTime()) || fim <= ini) fim = new Date(ini.getTime() + 3600000);
    var proj = vinc || null;
    return {
      chave: 'p:' + ev.id, id: ev.id, origem: 'pessoal', titulo: ev.titulo, ini: ini, fim: fim, inteiro: boolInt(ev.dia_inteiro),
      fonteId: proj ? 'proj:' + proj.projeto_id : 'principal',
      cor: proj ? corProjeto(proj.projeto_id) : COR_PRINCIPAL,
      rotulo: proj ? rotuloProj('', proj.projeto_nome, proj.ambiente) : '',
      local: ev.local || '', descricao: ev.descricao || '', participantes: [], convite: ev.convite || null,
      editavel: !ev.convite, projetoId: proj ? proj.projeto_id : '', projetoNome: proj ? proj.projeto_nome : '',
      ambiente: proj ? proj.ambiente : (ev.tipo === 'profissional' ? 'profissional' : 'pessoal'), tipo: ev.tipo, bruto: ev
    };
  }
  var papeis = {};      /* espaço -> papel do usuário, quando já se sabe */
  function souDonoDe(espacoId) {
    if (papeis[espacoId]) return papeis[espacoId] === 'dono';
    var lista = typeof espacos !== 'undefined' ? espacos : [];
    for (var i = 0; i < lista.length; i++) if (lista[i].id === espacoId) return lista[i].papel === 'dono';
    return false;
  }
  function doEspaco(a) {
    var ini = new Date(a.inicio), fim = new Date(a.fim);
    if (isNaN(ini.getTime())) return null;
    if (isNaN(fim.getTime()) || fim <= ini) fim = new Date(ini.getTime() + 3600000);
    var avulso = a.espaco_tipo === 'projeto';
    var temProj = !!a.projeto_id;
    var nomeEsp = a.espaco_nome || (typeof espacoSelecionado === 'function' && espacoSelecionado() && espacoSelecionado().id === a.espaco_id ? espacoSelecionado().nome : '');
    var rotulo = temProj ? (avulso ? a.projeto_nome : (nomeEsp ? rotuloProj(nomeEsp, a.projeto_nome, '') : a.projeto_nome)) : nomeEsp;
    return {
      chave: 'a:' + a.id, id: a.id, origem: 'espaco', titulo: a.titulo, ini: ini, fim: fim, inteiro: boolInt(a.dia_inteiro),
      fonteId: temProj ? 'proj:' + a.projeto_id : 'esp:' + a.espaco_id,
      cor: corProjeto(temProj ? a.projeto_id : 'esp:' + a.espaco_id),
      rotulo: rotulo, local: a.local || '', descricao: a.descricao || '', participantes: Array.isArray(a.participantes) ? a.participantes : [],
      convite: null, editavel: a.criado_por === meuId() || souDonoDe(a.espaco_id), espacoId: a.espaco_id, espacoNome: nomeEsp,
      projetoId: a.projeto_id || '', projetoNome: a.projeto_nome || '', criadoPorNome: a.criado_por_nome || '', ambiente: 'pessoal', bruto: a
    };
  }
  function enc(x) { return encodeURIComponent(x); }
  function janelaQS(ini, fim) { return '?inicio=' + enc(ini.toISOString()) + '&fim=' + enc(fim.toISOString()); }

  async function eventosPessoais(ini, fim) {
    var qs = janelaQS(ini, fim) + '&tipo=todos';
    var r = await apiEventosHome(qs, 'GET');
    var lista = (r.dados && r.dados.ok && r.dados.eventos) ? r.dados.eventos : [];
    var vinc = {};
    try { var v = await apiEventosHome('/projetos' + qs, 'GET'); if (v.dados && v.dados.ok) vinc = v.dados.vinculos || {}; } catch (e) {}
    try {
      var c = await apiEventosHome('/convidados' + qs, 'GET');
      if (c.dados && c.dados.ok) {
        lista.forEach(function (ev) { var g = c.dados.doMeu && c.dados.doMeu[ev.id]; if (g) ev.convidados = g; });
        (c.dados.recebidos || []).forEach(function (ev) { if (!lista.some(function (x) { return x.id === ev.id; })) lista.push(ev); });
      }
    } catch (e) {}
    return lista.map(function (ev) { return dePessoal(ev, vinc[ev.id]); }).filter(Boolean);
  }
  async function eventosDeTodosOsEspacos(ini, fim) {
    try {
      var r = await apiBruta('/agenda/todos' + janelaQS(ini, fim), 'GET');
      if (r.j && r.j.ok) return (r.j.eventos || []).map(doEspaco).filter(Boolean);
    } catch (e) {}
    return [];
  }
  async function eventosDoEspaco(espacoId, ini, fim, projetoId) {
    try {
      var r = await apiBruta('/agenda' + janelaQS(ini, fim) + '&id=' + enc(espacoId) + (projetoId ? '&projeto=' + enc(projetoId) : ''), 'GET');
      if (r.j && r.j.ok) return (r.j.eventos || []).map(function (a) { a.espaco_id = a.espaco_id || espacoId; return doEspaco(a); }).filter(Boolean);
    } catch (e) {}
    return [];
  }
  /* grava um evento onde ele deve ficar: no calendário pessoal (com ou sem projeto) ou no espaço */
  async function salvarEvento(destino, d, existente) {
    var ini = d.ini.toISOString(), fim = d.fim.toISOString();
    if (destino.kind === 'espaco') {
      var manter = existente && existente.origem === 'espaco' && existente.espacoId === destino.espacoId && !destino.projetoId;
      var corpo = { espaco_id: destino.espacoId, projeto_id: manter ? (existente.projetoId || '') : (destino.projetoId || ''), projeto_nome: manter ? (existente.projetoNome || '') : (destino.projetoNome || ''), titulo: d.titulo, inicio: ini, fim: fim, dia_inteiro: !!d.inteiro, local: d.local || '', descricao: d.descricao || '', participantes: d.participantes || [] };
      if (existente) corpo.id = existente.id;
      var r = await apiBruta('/agenda/salvar', 'POST', corpo);
      if (!r.j || !r.j.ok) throw new Error((r.j && r.j.erro) || 'Não foi possível salvar o evento.');
      return r.j.evento;
    }
    var tipo = destino.projetoId ? (destino.ambiente === 'profissional' ? 'profissional' : 'pessoal') : (existente ? existente.tipo : (d.tipo || 'pessoal'));
    var c2 = { titulo: d.titulo, tipo: tipo, inicio: ini, fim: fim, dia_inteiro: !!d.inteiro, local: d.local || '', descricao: d.descricao || '', lembrete_minutos: null, repeticao: 'nenhuma' };
    if (existente) {
      var b = existente.bruto || {};
      c2.id = existente.id;
      c2.lembrete_minutos = b.lembrete_minutos == null ? null : b.lembrete_minutos;
      c2.repeticao = b.repeticao || 'nenhuma';
      c2.repeticao_config = b.repeticao_config || null;
    }
    var r2 = await apiEventosHome('/salvar', 'POST', c2);
    if (!r2.dados || !r2.dados.ok) throw new Error((r2.dados && r2.dados.erro) || 'Não foi possível salvar o evento.');
    var salvo = r2.dados.evento;
    var mudouLigacao = !existente || (existente.projetoId || '') !== (destino.projetoId || '');
    if (salvo && salvo.id && mudouLigacao && (destino.projetoId || existente)) {
      try { await apiEventosHome('/projeto', 'POST', { evento_id: salvo.id, projeto_id: destino.projetoId || '', projeto_nome: destino.projetoNome || '', ambiente: destino.ambiente || 'pessoal' }); } catch (e) {}
    }
    return salvo;
  }
  async function excluirEvento(E) {
    if (E.origem === 'espaco') {
      var r = await apiBruta('/agenda/excluir', 'POST', { espaco_id: E.espacoId, id: E.id });
      if (!r.j || !r.j.ok) throw new Error((r.j && r.j.erro) || 'Não foi possível excluir o evento.');
      return;
    }
    var r2 = await apiEventosHome('/excluir', 'POST', { id: E.id });
    if (!r2.dados || !r2.dados.ok) throw new Error((r2.dados && r2.dados.erro) || 'Não foi possível excluir o evento.');
  }
  var membrosCache = {};
  async function membrosDe(espacoId) {
    if (membrosCache[espacoId] && Date.now() - membrosCache[espacoId].t < 60000) return membrosCache[espacoId].l;
    var lista = [];
    if (typeof espacoAtual !== 'undefined' && espacoAtual === espacoId && typeof espMembros !== 'undefined' && espMembros.length) lista = espMembros;
    else {
      try { var r = await apiBruta('/membros?id=' + enc(espacoId), 'GET'); if (r.j && r.j.ok) lista = r.j.membros || []; } catch (e) {}
    }
    membrosCache[espacoId] = { t: Date.now(), l: lista };
    return lista;
  }
  NFV.ev = { dePessoal: dePessoal, doEspaco: doEspaco, eventosPessoais: eventosPessoais, eventosDeTodosOsEspacos: eventosDeTodosOsEspacos, eventosDoEspaco: eventosDoEspaco, salvar: salvarEvento, excluir: excluirEvento, membrosDe: membrosDe, janelaQS: janelaQS };

  /* tarefas com prazo dos projetos locais (Pessoal e Profissional) */
  function tarefasLocais(ini, fim) {
    var projs = {};
    (dados.projetos || []).forEach(function (p) { projs[p.id] = p; });
    var out = [];
    (dados.itens || []).forEach(function (i) {
      if (typeof prazoEhData !== 'function' || !prazoEhData(i.prazo) || i.status === 'validado') return;
      var d = U.data(i.prazo);
      if (!d || d < iniDia(ini) || d >= fim) return;
      var p = i.projetoId ? projs[i.projetoId] : null;
      out.push({
        chave: 'tl:' + i.id, id: i.id, titulo: i.texto, data: String(i.prazo).slice(0, 10), marco: !!i.marco, status: i.status,
        fonteId: p ? 'proj:' + p.id : 'principal', cor: p ? corProjeto(p.id) : COR_PRINCIPAL,
        rotulo: p ? rotuloProj('', p.nome, p.tipo) : '', responsaveis: [], concluida: i.status === 'realizado',
        atrasada: i.status !== 'realizado' && d < hoje(), projetoId: p ? p.id : '', local: true, tipo: i.tipo
      });
    });
    return out;
  }
  NFV.tarefasLocais = tarefasLocais;

  /* ======================================================================
     COMPONENTE DE CALENDÁRIO (usado no principal, nos projetos e nos espaços)
     ====================================================================== */
  var estiloId = 'nfEstiloCalV2';
  var estilo = document.createElement('style');
  estilo.id = estiloId;
  estilo.textContent = [
    'body.nf-cal-aberto{overflow:hidden}',
    'body.nf-cal-aberto .modal{z-index:100010}',
    'body.nf-cal-aberto .toast{z-index:100020}',
    '.nf-cal,.nf-ct{color:var(--tx,#14172B);font-size:14px}',
    '.nf-cal{position:fixed;inset:0;z-index:99990;display:none;flex-direction:column;background:var(--bg,#F5F6FB)}',
    '.nf-cal.nf-aberto{display:flex}',
    '.nf-cal button,.nf-ct button{font:inherit;color:inherit;cursor:pointer}',
    '.nf-cal svg,.nf-ct svg{width:20px;height:20px;display:block}',
    '.nf-cal-topo{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:calc(12px + env(safe-area-inset-top,0px)) 18px 10px;border-bottom:1px solid var(--borda,#E2E5F0);background:var(--card,#fff)}',
    '.nf-cal-voltar{display:inline-flex;align-items:center;gap:6px;padding:8px 14px 8px 8px;border-radius:12px;border:1px solid var(--borda,#E2E5F0);background:transparent;font-weight:700}',
    '.nf-cal-titulo{flex:1;min-width:150px}',
    '.nf-cal-titulo small{display:block;font-size:10px;font-weight:800;letter-spacing:1.2px;opacity:.7;color:inherit}',
    '.nf-cal-titulo h2{margin:0;font-size:20px;line-height:1.25}',
    '.nf-cal-rapido{display:flex;align-items:center;gap:10px;padding:10px 18px;border-bottom:1px solid var(--borda,#E2E5F0);background:var(--card,#fff);flex-wrap:wrap}',
    '.nf-cal-rapido input{flex:1;min-width:200px;padding:11px 16px;border-radius:14px;border:1px solid var(--borda,#DDDDE8);background:transparent;color:inherit;font:inherit;outline:none}',
    '.nf-cal-rapido input:focus{border-color:var(--azul,#2F5BFF)}',
    '.nf-cal-rapido button{padding:10px 18px;border-radius:13px;border:1px solid var(--borda,#DDDDE8);background:transparent;font-weight:700}',
    '.nf-cal-msg{flex-basis:100%;font-size:12px;opacity:.8}',
    '.nf-cal-msg.nf-erro{color:#E5202E;opacity:1}',
    '.nf-cal-corpo{flex:1;min-height:0;display:flex}',
    /* componente */
    '.nf-ct{display:flex;flex-direction:column;min-width:0;min-height:0;flex:1}',
    '.nf-ct-barra{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 12px}',
    '.nf-ct-titulo{flex:1;min-width:140px;font-size:18px;font-weight:800;line-height:1.25}',
    '.nf-ct-nav{display:flex;align-items:center;gap:6px}',
    '.nf-ct-icone{width:36px;height:36px;display:grid;place-items:center;border-radius:12px;border:1px solid var(--borda,#E2E5F0);background:transparent}',
    '.nf-ct-hoje{padding:8px 14px;border-radius:12px;border:1px solid var(--borda,#E2E5F0);background:transparent;font-weight:700}',
    '.nf-ct-seg{display:inline-flex;padding:3px;gap:2px;border-radius:13px;background:rgba(127,127,127,.14)}',
    '.nf-ct-seg button{padding:7px 13px;border:none;border-radius:10px;background:transparent;font-weight:700;font-size:13px;opacity:.75}',
    '.nf-ct-seg button.nf-sel{background:var(--card,#fff);opacity:1;box-shadow:0 1px 4px rgba(0,0,0,.18)}',
    '.nf-ct-novo{display:inline-flex;align-items:center;gap:6px;padding:9px 16px 9px 12px;border:none;border-radius:13px;font-weight:800;background:var(--grad-acento,var(--azul,#2F5BFF));color:var(--on-acento,#fff)}',
    '.nf-ct-novo svg{width:18px;height:18px}',
    '.nf-ct-area{flex:1;min-height:0;display:flex;gap:16px}',
    '.nf-ct-principal{flex:1;min-width:0;overflow:auto}',
    '.nf-ct-lateral{width:290px;flex:none;overflow:auto}',
    '@media (max-width:980px){.nf-ct-area{flex-direction:column;overflow:auto}.nf-ct-principal{overflow:visible;flex:none}.nf-ct-lateral{width:auto;overflow:visible}}',
    '@media (max-width:700px){.nf-ct-novo span{display:none}.nf-ct-novo{padding:9px}}',
    /* chips e blocos */
    '.nf-ct-chip{display:flex;align-items:center;gap:6px;max-width:100%;padding:3px 7px;border-radius:7px;border:none;border-left:3px solid var(--c);background:color-mix(in srgb,var(--c) 18%,var(--card,#fff));font-size:11.5px;font-weight:600;text-align:left;overflow:hidden;white-space:nowrap}',
    '.nf-ct-chip span{overflow:hidden;text-overflow:ellipsis}',
    '.nf-ct-chip.nf-tar{border-left-style:dashed;background:transparent;border:1px dashed var(--c);border-left-width:3px}',
    '.nf-ct-chip.nf-feita span{text-decoration:line-through;opacity:.6}',
    '.nf-ct-chip.nf-atrasada{box-shadow:0 0 0 1px #E5202E}',
    '.nf-ct-chip svg{width:12px;height:12px;flex:none;fill:var(--c);stroke:var(--c)}',
    '.nf-ct-diatodo{display:flex;flex-wrap:wrap;gap:5px;margin:0 0 8px}',
    '.nf-ct-diatodo .nf-ct-chip{width:auto;max-width:260px;padding:5px 10px;border-radius:999px;font-size:12px}',
    /* grade de horas */
    '.nf-ct-grade{position:relative;display:flex;border:1px solid var(--borda,#E2E5F0);border-radius:18px;background:var(--card,#fff);overflow:hidden}',
    '.nf-ct-gutter{flex:none;width:52px;position:relative;border-right:1px solid var(--borda,#E2E5F0)}',
    '.nf-ct-gutter .nf-h{position:absolute;right:8px;transform:translateY(-50%);font-size:11px;opacity:.65;font-weight:600}',
    '.nf-ct-cols{flex:1;display:flex;min-width:0}',
    '.nf-ct-col{position:relative;flex:1;min-width:0;border-left:1px solid var(--borda,#E2E5F0);cursor:cell}',
    '.nf-ct-col:first-child{border-left:none}',
    '.nf-ct-col .nf-linha{position:absolute;left:0;right:0;border-top:1px solid var(--borda,#E2E5F0);opacity:.7;pointer-events:none}',
    '.nf-ct-col.nf-hoje{background:color-mix(in srgb,var(--azul,#2F5BFF) 5%,transparent)}',
    '.nf-ct-ev{position:absolute;overflow:hidden;padding:4px 8px;text-align:left;border:none;border-left:4px solid var(--c);border-radius:9px;background:color-mix(in srgb,var(--c) 20%,var(--card,#fff));box-shadow:0 1px 3px rgba(0,0,0,.14);line-height:1.25}',
    '.nf-ct-ev:hover{z-index:3;box-shadow:0 4px 12px rgba(0,0,0,.25)}',
    '.nf-ct-ev b{display:block;font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.nf-ct-ev small{display:block;font-size:11px;opacity:.78;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.nf-ct-ev.nf-conv{border-left-style:dashed}',
    '.nf-ct-agora{position:absolute;left:0;right:0;height:0;border-top:2px solid #E5202E;z-index:4;pointer-events:none}',
    '.nf-ct-agora::before{content:"";position:absolute;left:-5px;top:-6px;width:10px;height:10px;border-radius:50%;background:#E5202E}',
    '.nf-ct-pill{position:absolute;left:4px;transform:translateY(-50%);z-index:5;padding:2px 7px;border-radius:999px;background:#E5202E;color:#fff;font-size:11px;font-weight:800;pointer-events:none}',
    '.nf-ct-inline{position:absolute;left:4px;right:4px;z-index:6;display:flex;gap:6px;padding:5px;border-radius:12px;background:var(--card,#fff);border:2px solid var(--azul,#2F5BFF);box-shadow:0 8px 22px rgba(0,0,0,.3)}',
    '.nf-ct-inline input{flex:1;min-width:0;border:none;background:transparent;color:inherit;font:inherit;outline:none;padding:4px 6px}',
    '.nf-ct-inline small{align-self:center;opacity:.65;font-weight:700;white-space:nowrap}',
    '.nf-ct-semana-cab{display:flex;margin:0 0 6px 52px;position:sticky;top:0;z-index:7;background:var(--bg,#F5F6FB)}',
    '.nf-ct-semana-cab>div{flex:1;min-width:0;padding:8px 4px;text-align:center;border-radius:12px;cursor:pointer}',
    '.nf-ct-semana-cab>div small{display:block;font-size:10px;font-weight:800;letter-spacing:.8px;text-transform:uppercase;opacity:.65}',
    '.nf-ct-semana-cab>div b{font-size:19px}',
    '.nf-ct-semana-cab>div.nf-hoje{background:var(--grad-acento,var(--azul,#2F5BFF));color:var(--on-acento,#fff)}',
    '.nf-ct-semana-dt{display:flex;margin:0 0 8px 52px}',
    '.nf-ct-semana-dt>div{flex:1;min-width:0;padding:0 3px;display:flex;flex-direction:column;gap:3px}',
    /* mês */
    '.nf-ct-mes{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));border:1px solid var(--borda,#E2E5F0);border-radius:18px;overflow:hidden;background:var(--card,#fff)}',
    '.nf-ct-mes .nf-cabm{padding:8px 4px;text-align:center;font-size:10px;font-weight:800;letter-spacing:.8px;text-transform:uppercase;opacity:.65;border-bottom:1px solid var(--borda,#E2E5F0)}',
    '.nf-ct-cel{min-height:104px;padding:6px 6px 4px;border-top:1px solid var(--borda,#E2E5F0);border-left:1px solid var(--borda,#E2E5F0);background:transparent;border-right:none;border-bottom:none;text-align:left;display:flex;flex-direction:column;gap:3px;cursor:pointer;min-width:0}',
    '.nf-ct-cel:nth-child(7n+8){border-left:none}',
    '.nf-ct-cel.nf-fora{opacity:.45}',
    '.nf-ct-cel .nf-n{align-self:flex-start;min-width:26px;height:26px;display:grid;place-items:center;border-radius:50%;font-weight:700;font-size:13px}',
    '.nf-ct-cel.nf-hoje .nf-n{background:var(--grad-acento,var(--azul,#2F5BFF));color:var(--on-acento,#fff)}',
    '.nf-ct-cel .nf-mais{font-size:11px;opacity:.7;font-weight:700}',
    '@media (max-width:700px){.nf-ct-cel{min-height:62px}.nf-ct-cel .nf-ct-chip span{display:none}.nf-ct-cel .nf-ct-chip{padding:3px;border-radius:50%;width:10px;height:10px;border-left-width:0;background:var(--c)}}',
    /* equipe */
    '.nf-eq-semana{display:flex;gap:6px;margin:0 0 10px;overflow-x:auto}',
    '.nf-eq-semana button{flex:1;min-width:70px;padding:8px 6px;border-radius:12px;border:1px solid var(--borda,#E2E5F0);background:var(--card,#fff);text-align:center}',
    '.nf-eq-semana button small{display:block;font-size:10px;font-weight:800;letter-spacing:.6px;text-transform:uppercase;opacity:.65}',
    '.nf-eq-semana button b{font-size:17px}',
    '.nf-eq-semana button.nf-sel{background:var(--grad-acento,var(--azul,#2F5BFF));color:var(--on-acento,#fff);border-color:transparent}',
    '.nf-eq-semana button i{display:block;font-style:normal;font-size:10.5px;opacity:.8;margin-top:2px}',
    '.nf-eq-livre{margin:0 0 10px;padding:10px 14px;border-radius:14px;border:1px solid var(--borda,#E2E5F0);background:var(--card,#fff);font-size:13px;line-height:1.5}',
    '.nf-eq-livre b{font-weight:800}',
    '.nf-eq-rolagem{overflow:auto;border:1px solid var(--borda,#E2E5F0);border-radius:16px;background:var(--card,#fff)}',
    '.nf-eq{display:grid;min-width:880px}',
    '.nf-eq .nf-eq-cab{padding:8px 0;text-align:left;font-size:10.5px;font-weight:700;border-bottom:1px solid var(--borda,#E2E5F0);border-left:1px solid var(--borda,#E2E5F0);opacity:.8;padding-left:4px}',
    '.nf-eq .nf-eq-nome{padding:10px 12px;border-bottom:1px solid var(--borda,#E2E5F0);position:sticky;left:0;background:var(--card,#fff);z-index:3;display:flex;flex-direction:column;gap:2px;font-size:13px;font-weight:700}',
    '.nf-eq .nf-eq-nome small{font-weight:500;opacity:.7;font-size:11px}',
    '.nf-eq .nf-eq-trilha{position:relative;border-bottom:1px solid var(--borda,#E2E5F0);border-left:1px solid var(--borda,#E2E5F0);background-image:repeating-linear-gradient(to right,transparent 0,transparent calc(var(--hp) - 1px),var(--borda,#E2E5F0) calc(var(--hp) - 1px),var(--borda,#E2E5F0) var(--hp))}',
    '.nf-eq .nf-eq-bloco{position:absolute;height:26px;display:flex;align-items:center;padding:0 8px;border-radius:8px;border-left:4px solid var(--c);background:color-mix(in srgb,var(--c) 24%,var(--card,#fff));font-size:11.5px;font-weight:700;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;border-top:none;border-right:none;border-bottom:none;text-align:left}',
    '.nf-eq .nf-eq-prazo{position:absolute;right:6px;top:6px;font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;border:1px dashed var(--c,#8E96B5)}',
    '.nf-eq .nf-eq-agora{position:absolute;top:0;bottom:0;width:2px;background:#E5202E;pointer-events:none;z-index:2}',
    /* lateral */
    '.nf-ct-card{margin:0 0 14px;padding:14px;border:1px solid var(--borda,#E2E5F0);border-radius:18px;background:var(--card,#fff)}',
    '.nf-ct-card h4{margin:0 0 10px;font-size:11px;font-weight:800;letter-spacing:1px;text-transform:uppercase;opacity:.7}',
    '.nf-ct-mini-cab{display:flex;align-items:center;justify-content:space-between;margin:0 0 8px}',
    '.nf-ct-mini-cab b{font-size:14px}',
    '.nf-ct-mini-cab button{width:28px;height:28px;display:grid;place-items:center;border:none;border-radius:9px;background:transparent}',
    '.nf-ct-mini-cab button svg{width:16px;height:16px}',
    '.nf-ct-mini{display:grid;grid-template-columns:repeat(7,1fr);gap:2px;text-align:center}',
    '.nf-ct-mini .nf-s{font-size:10px;font-weight:800;opacity:.55;padding:2px 0}',
    '.nf-ct-mini button{position:relative;height:32px;border:none;border-radius:10px;background:transparent;font-size:12.5px;font-weight:600}',
    '.nf-ct-mini button.nf-fora{opacity:.35}',
    '.nf-ct-mini button.nf-hoje{background:var(--grad-acento,var(--azul,#2F5BFF));color:var(--on-acento,#fff);font-weight:800}',
    '.nf-ct-mini button.nf-sel:not(.nf-hoje){box-shadow:inset 0 0 0 2px var(--azul,#2F5BFF)}',
    '.nf-ct-mini button i{position:absolute;left:50%;bottom:3px;width:5px;height:5px;margin-left:-2.5px;border-radius:50%;background:var(--azul,#2F5BFF)}',
    '.nf-ct-leg{display:flex;flex-direction:column;gap:2px}',
    '.nf-ct-leg .nf-grupo{margin:8px 0 2px;font-size:10.5px;font-weight:800;letter-spacing:.6px;text-transform:uppercase;opacity:.55}',
    '.nf-ct-leg label{display:flex;align-items:center;gap:9px;padding:5px 4px;border-radius:9px;font-size:13px;cursor:pointer;width:auto;margin:0}',
    '.nf-ct-leg label:hover{background:rgba(127,127,127,.12)}',
    '.nf-ct-leg input{accent-color:var(--c);flex:none;width:16px;height:16px;margin:0}',
    '.nf-ct-leg i{flex:none;width:11px;height:11px;border-radius:4px;background:var(--c)}',
    '.nf-ct-leg span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.nf-ct-lista{display:flex;flex-direction:column;gap:7px}',
    '.nf-ct-item{display:flex;align-items:center;gap:10px;width:100%;padding:8px 10px;border-radius:12px;border:1px solid var(--borda,#E2E5F0);background:var(--card,#fff);text-align:left;border-left:5px solid var(--c,#999)}',
    '.nf-ct-item .nf-hora{flex:none;width:64px;font-size:11.5px;font-weight:800;opacity:.85}',
    '.nf-ct-item .nf-t{flex:1;min-width:0}',
    '.nf-ct-item .nf-t b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px}',
    '.nf-ct-item .nf-t small{display:block;opacity:.7;font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.nf-ct-item.nf-tar{border-style:dashed;border-left-style:solid}',
    '.nf-ct-item.nf-feita .nf-t b{text-decoration:line-through;opacity:.6}',
    '.nf-ct-vazio{padding:18px;text-align:center;opacity:.65;font-size:13px;border:1px dashed var(--borda,#DDD);border-radius:14px}',
    '.nf-ct-carregando{opacity:.55;transition:opacity .15s}',
    /* janela de evento */
    '.nf-ev-campo{display:block;margin:0 0 12px}',
    '.nf-ev-campo>span{display:block;margin:0 0 5px;font-size:12px;font-weight:800;letter-spacing:.3px;opacity:.75}',
    '.nf-ev-campo input[type=text],.nf-ev-campo input[type=date],.nf-ev-campo input[type=time],.nf-ev-campo select,.nf-ev-campo textarea{width:100%;padding:10px 12px;border-radius:12px;border:1px solid var(--borda,#DDDDE8);background:transparent;color:inherit;font:inherit;font-size:14px;box-sizing:border-box}',
    '.nf-ev-campo select option{color:#14172B;background:#fff}',
    '.nf-ev-campo textarea{min-height:70px;resize:vertical}',
    '.nf-ev-par{display:grid;grid-template-columns:1fr 1fr;gap:10px}',
    '.nf-ev-chk{display:flex;align-items:center;gap:8px;margin:0 0 12px;font-size:14px;font-weight:600;cursor:pointer;width:auto}',
    '.nf-ev-pessoas{display:flex;flex-wrap:wrap;gap:6px}',
    '.nf-ev-pessoas label{display:inline-flex;align-items:center;gap:6px;padding:6px 11px;border-radius:999px;border:1px solid var(--borda,#DDDDE8);font-size:13px;cursor:pointer;width:auto;margin:0}',
    '.nf-ev-pessoas label.nf-on{background:var(--azul,#2F5BFF);color:var(--on-acento,#fff);border-color:transparent}',
    '.nf-ev-pessoas input{display:none}',
    '.nf-ev-aviso{margin:0 0 12px;padding:9px 12px;border-radius:12px;border-left:4px solid #FFB300;background:rgba(255,179,0,.14);font-size:13px;line-height:1.4}',
    '.nf-ev-erro{margin:0 0 12px;padding:9px 12px;border-radius:12px;border-left:4px solid #E5202E;background:rgba(229,32,46,.12);font-size:13px}',
    '.nf-ev-mais{border:none;background:transparent;color:var(--azul,#2F5BFF);font:inherit;font-size:13px;font-weight:700;text-decoration:underline;padding:0;margin:0 0 12px;cursor:pointer}',
    /* folha do dia, como uma folha de calendário */
    '.nf-ct-folha{position:relative;display:flex;align-items:center;gap:18px;padding:20px 24px;margin:0 0 14px;border-radius:22px;color:var(--on-acento,#fff);background:var(--grad-acento,var(--azul,#2F5BFF));box-shadow:0 14px 34px rgba(0,0,0,.2);overflow:visible}',
    '.nf-ct-folha::before,.nf-ct-folha::after{content:"";position:absolute;top:-10px;width:13px;height:28px;border-radius:8px;background:rgba(255,255,255,.85);box-shadow:0 2px 5px rgba(0,0,0,.3)}',
    '.nf-ct-folha::before{left:34px}.nf-ct-folha::after{right:34px}',
    '.nf-ct-folha .nf-num{font-size:58px;font-weight:800;line-height:1;min-width:72px;text-align:center}',
    '.nf-ct-folha .nf-txt h3{margin:0 0 4px;font-size:22px}',
    '.nf-ct-folha .nf-txt p{margin:0;font-size:13.5px;opacity:.92;line-height:1.45}',
    '@media (max-width:700px){.nf-ct-folha{padding:16px;gap:12px}.nf-ct-folha .nf-num{font-size:44px;min-width:54px}.nf-ct-folha .nf-txt h3{font-size:18px}}',
    /* painéis laterais: semana, projetos e meses */
    '.nf-sem{display:flex;align-items:flex-end;gap:6px;height:84px;margin-top:4px}',
    '.nf-sem>div{flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;justify-content:flex-end}',
    '.nf-sem .nf-b{width:100%;min-height:3px;border-radius:6px 6px 3px 3px;background:var(--azul,#2F5BFF);opacity:.85}',
    '.nf-sem .nf-b.nf-hoje{background:#E5202E}',
    '.nf-sem small{font-size:10px;font-weight:700;opacity:.65}',
    '.nf-sem-res{margin:8px 0 0;font-size:12px;opacity:.8}',
    '.nf-pm-linha{margin:0 0 9px}',
    '.nf-pm-nome{display:flex;align-items:center;gap:7px;margin:0 0 3px;font-size:12px;font-weight:700}',
    '.nf-pm-nome i{flex:none;width:9px;height:9px;border-radius:3px;background:var(--c)}',
    '.nf-pm-nome span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.nf-pm-trilho{position:relative;height:16px;border-radius:6px;background:rgba(127,127,127,.12)}',
    '.nf-pm-barra{position:absolute;top:2px;bottom:2px;border-radius:5px;background:var(--c);opacity:.85}',
    '.nf-pm-ponto{position:absolute;top:1px;width:8px;height:14px;margin-left:-4px;border-radius:3px;background:var(--c);border:1px solid var(--card,#fff)}',
    '.nf-pm-hoje{position:absolute;top:-3px;bottom:-3px;width:2px;background:#E5202E}',
    '.nf-pm-eixo{display:flex;justify-content:space-between;font-size:10px;opacity:.6;margin:2px 0 8px}',
    '.nf-ct-mini.nf-compacto button{height:24px;font-size:11px;border-radius:7px}',
    '.nf-ct-mini.nf-compacto button i{bottom:1px}',
    '.nf-ct-meses-tit{margin:10px 0 6px;font-size:13px;font-weight:800}',
    /* entrada para o calendário completo na tela inicial */
    '.nf-cal-abrir{display:inline-flex;align-items:center;gap:7px;padding:8px 14px;border-radius:12px;border:none;background:var(--grad-acento,var(--azul,#2F5BFF));color:var(--on-acento,#fff);font:inherit;font-size:13px;font-weight:800;cursor:pointer;box-shadow:0 6px 16px rgba(0,0,0,.25)}',
    '.nf-cal-abrir svg{width:17px;height:17px}',
    '@media (max-width:700px){.nf-cal-abrir span{display:none}.nf-cal-abrir{padding:8px 10px}}',
    '.nf-cal-titulo-link{cursor:pointer;border-radius:12px;transition:background .15s}',
    '.nf-cal-titulo-link:hover,.nf-cal-titulo-link:focus-visible{background:rgba(127,127,127,.14);outline:none}',
    '.nf-cal-titulo-link small::after{content:"  ·  abrir calendário completo";color:var(--tx,#fff);opacity:.85;font-weight:700;letter-spacing:.3px;text-transform:none}'
  ].join('\n');
  document.head.appendChild(estilo);

  var tarefaIcone = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  var marcoIcone = '<svg viewBox="0 0 24 24" aria-hidden="true" stroke-width="1.5" stroke-linejoin="round"><path d="M12 3.5l8 8.5-8 8.5L4 12z"/></svg>';

  function tituloExibido(E) { return E.rotulo ? E.rotulo + ' · ' + E.titulo : E.titulo; }
  NFV.tituloEvento = tituloExibido;

  NFV.criarCalendario = function (cfg) {
    var st = {
      modo: cfg.modo || (cfg.modos && cfg.modos[0] && cfg.modos[0][0]) || 'mes', ref: cfg.ref ? iniDia(cfg.ref) : hoje(),
      ocultas: {}, eventos: [], tarefas: [], membros: [], carregando: false, diaEquipe: null, inline: null, seq: 0
    };
    var raiz = h('div', 'nf-ct');
    var barra = h('div', 'nf-ct-barra');
    var area = h('div', 'nf-ct-area');
    var principal = h('div', 'nf-ct-principal');
    var lateral = h('div', 'nf-ct-lateral');
    area.appendChild(principal);
    if (cfg.lateral !== false) area.appendChild(lateral);
    raiz.appendChild(barra);
    raiz.appendChild(area);

    var tit = h('div', 'nf-ct-titulo');
    var nav = h('div', 'nf-ct-nav');
    var bAnt = h('button', 'nf-ct-icone'); bAnt.type = 'button'; bAnt.setAttribute('aria-label', 'Anterior'); bAnt.appendChild(svgIco('esq'));
    var bHoje = h('button', 'nf-ct-hoje', 'Hoje'); bHoje.type = 'button';
    var bProx = h('button', 'nf-ct-icone'); bProx.type = 'button'; bProx.setAttribute('aria-label', 'Próximo'); bProx.appendChild(svgIco('dir'));
    nav.appendChild(bAnt); nav.appendChild(bHoje); nav.appendChild(bProx);
    var seg = h('div', 'nf-ct-seg');
    seg.setAttribute('role', 'tablist');
    (cfg.modos || [['mes', 'Mês']]).forEach(function (m) {
      var b = h('button', null, m[1]);
      b.type = 'button';
      b.setAttribute('data-modo', m[0]);
      b.setAttribute('role', 'tab');
      b.addEventListener('click', function () { st.modo = m[0]; fecharInline(); desenhar(); recarregar(); rolarAgora(); });
      seg.appendChild(b);
    });
    barra.appendChild(tit);
    barra.appendChild(nav);
    if ((cfg.modos || []).length > 1) barra.appendChild(seg);
    if (cfg.extrasBarra) cfg.extrasBarra(barra);
    if (cfg.aoCriar) {
      var bNovo = h('button', 'nf-ct-novo');
      bNovo.type = 'button';
      bNovo.setAttribute('data-acao', 'novo-evento');
      bNovo.appendChild(svgIco('mais'));
      bNovo.appendChild(h('span', null, 'Evento'));
      bNovo.addEventListener('click', function () { cfg.aoCriar({ dia: st.ref, minutos: null }); });
      barra.appendChild(bNovo);
    }

    /* ---------- dados visíveis ---------- */
    function visiveis(lista) { return lista.filter(function (x) { return !st.ocultas[x.fonteId]; }); }
    function eventosDoDia(dia) {
      var a = iniDia(dia).getTime(), b = somaDias(iniDia(dia), 1).getTime();
      var inteiros = [], horarios = [];
      visiveis(st.eventos).forEach(function (n) {
        if (!(n.ini.getTime() < b && n.fim.getTime() > a)) return;
        if (n.inteiro) { inteiros.push(n); return; }
        var i = Math.max(n.ini.getTime(), a), f = Math.min(n.fim.getTime(), b);
        var mi = Math.round((i - a) / 60000);
        horarios.push({ n: n, ini: mi, fim: Math.max(Math.round((f - a) / 60000), mi + 20) });
      });
      horarios.sort(function (x, y) { return x.ini - y.ini || y.fim - x.fim; });
      return { inteiros: inteiros, horarios: horarios };
    }
    function tarefasDoDia(dia) {
      var k = ymd(dia);
      return visiveis(st.tarefas).filter(function (t) { return t.data === k; });
    }
    function indice() {
      var mapa = {};
      function ao(k) { return mapa[k] || (mapa[k] = { ev: 0, tar: 0, min: 0 }); }
      visiveis(st.eventos).forEach(function (n) {
        var d = iniDia(n.ini);
        for (var k = 0; k < 40 && d.getTime() < n.fim.getTime(); k++) {
          var r = ao(ymd(d)); r.ev++;
          if (!n.inteiro) { var a = Math.max(n.ini.getTime(), d.getTime()), b = Math.min(n.fim.getTime(), somaDias(d, 1).getTime()); r.min += Math.max(0, Math.round((b - a) / 60000)); }
          d = somaDias(d, 1);
        }
      });
      visiveis(st.tarefas).forEach(function (t) { ao(t.data).tar++; });
      return mapa;
    }
    function periodo() {
      var base = st.ref;
      var a = iniSemana(iniMes(base));
      var b = somaDias(iniSemana(new Date(base.getFullYear(), base.getMonth() + 1, 0)), 7);
      var s = iniSemana(base);
      var fimMax = Math.max(b.getTime(), somaDias(s, 28).getTime());
      if (cfg.tresMeses) fimMax = Math.max(fimMax, somaDias(iniSemana(new Date(base.getFullYear(), base.getMonth() + 3, 0)), 7).getTime());
      return [new Date(Math.min(a.getTime(), s.getTime())), new Date(fimMax)];
    }
    async function recarregar() {
      var meu = ++st.seq;
      st.carregando = true;
      raiz.classList.add('nf-ct-carregando');
      try {
        var p = periodo();
        var r = await cfg.carregar(p[0], p[1]);
        if (meu !== st.seq) return;
        st.eventos = r.eventos || [];
        st.tarefas = r.tarefas || [];
        st.membros = r.membros || [];
      } catch (e) {
        /* sem internet: mantém o que já tinha */
      } finally {
        if (meu === st.seq) { st.carregando = false; raiz.classList.remove('nf-ct-carregando'); if (!st.inline) desenhar(); }
      }
    }

    /* ---------- peças de desenho ---------- */
    function chipEvento(n, curto) {
      var c = h('button', 'nf-ct-chip');
      c.type = 'button';
      c.style.setProperty('--c', n.cor);
      c.setAttribute('data-chave', n.chave);
      c.title = tituloExibido(n) + (n.inteiro ? '' : ' (' + hhmm(n.ini) + ' – ' + hhmm(n.fim) + ')');
      c.appendChild(h('span', null, (n.inteiro || curto === false ? '' : hhmm(n.ini) + ' ') + n.titulo));
      c.addEventListener('click', function (e) { e.stopPropagation(); cfg.aoAbrirEvento && cfg.aoAbrirEvento(n); });
      return c;
    }
    function chipTarefa(t) {
      var c = h('button', 'nf-ct-chip nf-tar' + (t.concluida ? ' nf-feita' : '') + (t.atrasada ? ' nf-atrasada' : ''));
      c.type = 'button';
      c.style.setProperty('--c', t.cor);
      c.setAttribute('data-chave', t.chave);
      c.title = (t.marco ? 'Marco: ' : 'Prazo: ') + t.titulo + (t.rotulo ? ' (' + t.rotulo + ')' : '');
      var i = document.createElement('span');
      i.innerHTML = t.marco ? marcoIcone : tarefaIcone;
      c.appendChild(i.firstChild);
      c.appendChild(h('span', null, t.titulo));
      c.addEventListener('click', function (e) { e.stopPropagation(); cfg.aoAbrirTarefa && cfg.aoAbrirTarefa(t); });
      return c;
    }
    function colunaDoDia(dia) {
      var col = h('div', 'nf-ct-col' + (mesmoDia(dia, new Date()) ? ' nf-hoje' : ''));
      col.style.height = (24 * HH) + 'px';
      col.setAttribute('data-dia', ymd(dia));
      for (var k = 1; k < 24; k++) { var l = h('div', 'nf-linha'); l.style.top = (k * HH) + 'px'; col.appendChild(l); }
      var info = eventosDoDia(dia);
      var grupos = [], atual = [], fimG = -1;
      info.horarios.forEach(function (x) {
        if (atual.length && x.ini >= fimG) { grupos.push(atual); atual = []; fimG = -1; }
        atual.push(x); fimG = Math.max(fimG, x.fim);
      });
      if (atual.length) grupos.push(atual);
      grupos.forEach(function (g) {
        var cols = [];
        g.forEach(function (x) { var c = 0; while (cols[c] !== undefined && cols[c] > x.ini) c++; cols[c] = x.fim; x.col = c; });
        g.forEach(function (x) { x.cols = cols.length; });
      });
      info.horarios.forEach(function (x) {
        var b = h('button', 'nf-ct-ev' + (x.n.convite ? ' nf-conv' : ''));
        b.type = 'button';
        b.setAttribute('data-chave', x.n.chave);
        b.style.setProperty('--c', x.n.cor);
        b.style.top = (x.ini / 60 * HH) + 'px';
        b.style.height = Math.max(22, (x.fim - x.ini) / 60 * HH - 2) + 'px';
        b.style.left = (x.col / x.cols * 100) + '%';
        b.style.width = 'calc(' + (100 / x.cols) + '% - 4px)';
        b.appendChild(h('b', null, x.n.rotulo && (x.fim - x.ini) >= 40 ? x.n.rotulo + ' · ' + x.n.titulo : x.n.titulo));
        if ((x.fim - x.ini) >= 40) b.appendChild(h('small', null, hhmm(x.n.ini) + ' – ' + hhmm(x.n.fim) + (x.n.local ? ' · ' + x.n.local : '')));
        b.title = tituloExibido(x.n) + ' (' + hhmm(x.n.ini) + ' – ' + hhmm(x.n.fim) + ')';
        b.addEventListener('click', function (e) { e.stopPropagation(); fecharInline(); cfg.aoAbrirEvento && cfg.aoAbrirEvento(x.n); });
        col.appendChild(b);
      });
      if (mesmoDia(dia, new Date())) { var ag = h('div', 'nf-ct-agora'); ag.setAttribute('data-agora', '1'); col.appendChild(ag); }
      if (cfg.aoCriar) col.addEventListener('click', function (e) {
        if (e.target !== col && !e.target.classList.contains('nf-linha')) return;
        var y = e.clientY - col.getBoundingClientRect().top;
        abrirInline(col, dia, Math.max(0, Math.min(23 * 60 + 30, Math.floor(y / HH * 2) * 30)));
      });
      return col;
    }
    function gutter() {
      var g = h('div', 'nf-ct-gutter');
      g.style.height = (24 * HH) + 'px';
      for (var k = 1; k < 24; k++) { var t = h('span', 'nf-h', pad(k) + ':00'); t.style.top = (k * HH) + 'px'; g.appendChild(t); }
      var pill = h('span', 'nf-ct-pill', hhmm(new Date()));
      pill.setAttribute('data-pill', '1');
      pill.style.display = 'none';
      g.appendChild(pill);
      return g;
    }
    function atualizarAgora() {
      var agora = new Date();
      var top = (agora.getHours() * 60 + agora.getMinutes()) / 60 * HH;
      raiz.querySelectorAll('[data-agora]').forEach(function (a) { a.style.top = top + 'px'; });
      var pill = raiz.querySelector('[data-pill]');
      if (pill) { pill.style.display = raiz.querySelector('[data-agora]') ? 'block' : 'none'; pill.style.top = top + 'px'; pill.textContent = hhmm(agora); }
    }
    function rolarAgora() {
      if (st.modo !== 'dia' && st.modo !== 'semana') return;
      var grade = principal.querySelector('.nf-ct-grade');
      if (!grade) return;
      var agora = new Date();
      var hojeNaTela = st.modo === 'dia' ? mesmoDia(st.ref, agora) : iniSemana(st.ref).getTime() === iniSemana(agora).getTime();
      var rol = cfg.rolagem ? cfg.rolagem() : principal;
      /* a linha do agora aparece mais ou menos no meio da tela; de manhã cedo nada rola e a "folha" do dia continua visível */
      var agoraY = (agora.getHours() * 60 + agora.getMinutes()) / 60 * HH;
      var alvo = hojeNaTela ? agoraY - (rol.clientHeight || 600) * 0.55 : 7 * HH - (rol.clientHeight || 600) * 0.2;
      var topo = rol === grade ? 0 : grade.getBoundingClientRect().top - rol.getBoundingClientRect().top + rol.scrollTop;
      rol.scrollTop = Math.max(0, topo + alvo);
    }
    function fecharInline() { if (st.inline && st.inline.parentNode) st.inline.parentNode.removeChild(st.inline); st.inline = null; }
    function abrirInline(col, dia, min) {
      fecharInline();
      var box = h('div', 'nf-ct-inline');
      box.style.top = (min / 60 * HH + 2) + 'px';
      var inp = document.createElement('input');
      inp.type = 'text'; inp.maxLength = 200; inp.placeholder = 'Escreva neste horário (Enter) ou Tab para mais opções';
      inp.setAttribute('aria-label', 'Novo evento às ' + pad(Math.floor(min / 60)) + ':' + pad(min % 60));
      box.appendChild(h('small', null, pad(Math.floor(min / 60)) + ':' + pad(min % 60)));
      box.appendChild(inp);
      var enviado = false;
      inp.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { e.stopPropagation(); fecharInline(); return; }
        if (e.key === 'Tab') { e.preventDefault(); var t = inp.value.trim(); fecharInline(); cfg.aoCriar({ dia: dia, minutos: min, titulo: t, detalhar: true }); return; }
        if (e.key !== 'Enter' || enviado) return;
        e.preventDefault();
        var t2 = inp.value.trim();
        if (!t2) { fecharInline(); return; }
        enviado = true;
        fecharInline();
        cfg.aoCriar({ dia: dia, minutos: min, titulo: t2 });
      });
      box.addEventListener('click', function (e) { e.stopPropagation(); });
      col.appendChild(box);
      st.inline = box;
      setTimeout(function () { inp.focus(); }, 20);
    }

    /* ---------- visões ---------- */
    function visaoHoras(dias) {
      var ini = dias === 1 ? iniDia(st.ref) : iniSemana(st.ref);
      if (dias === 7) {
        var cab = h('div', 'nf-ct-semana-cab');
        var dt = h('div', 'nf-ct-semana-dt');
        var haDt = false;
        for (var k = 0; k < 7; k++) {
          (function (dia) {
            var c = h('div', mesmoDia(dia, new Date()) ? 'nf-hoje' : '');
            c.appendChild(h('small', null, DIAS_CURTOS[diaSemana(dia)]));
            c.appendChild(h('b', null, String(dia.getDate())));
            c.addEventListener('click', function () { if ((cfg.modos || []).some(function (m) { return m[0] === 'dia'; })) { st.ref = dia; st.modo = 'dia'; desenhar(); recarregar(); rolarAgora(); } });
            cab.appendChild(c);
            var info = eventosDoDia(dia), tar = tarefasDoDia(dia);
            var cel = h('div');
            info.inteiros.forEach(function (n) { cel.appendChild(chipEvento(n, false)); haDt = true; });
            tar.forEach(function (t) { cel.appendChild(chipTarefa(t)); haDt = true; });
            dt.appendChild(cel);
          })(somaDias(ini, k));
        }
        principal.appendChild(cab);
        if (haDt) principal.appendChild(dt);
      } else {
        var info1 = eventosDoDia(ini), tar1 = tarefasDoDia(ini);
        if (cfg.folhaDia) {
          var folha = h('div', 'nf-ct-folha');
          folha.setAttribute('data-folha', '1');
          folha.appendChild(h('div', 'nf-num', String(ini.getDate())));
          var tx = h('div', 'nf-txt');
          var ehHoje = mesmoDia(ini, new Date());
          tx.appendChild(h('h3', null, ehHoje ? 'Seu dia, hora por hora' : maiuscula(DIAS_LONGOS[diaSemana(ini)])));
          var totalEv = info1.inteiros.length + info1.horarios.length;
          tx.appendChild(h('p', null,
            (totalEv ? totalEv + (totalEv === 1 ? ' evento' : ' eventos') : 'Nenhum evento') +
            (tar1.length ? ' · ' + tar1.length + (tar1.length === 1 ? ' prazo ou marco' : ' prazos ou marcos') : '') +
            '. Toque em um horário para escrever nele.' + (ehHoje ? ' A linha vermelha mostra onde você está agora.' : '')));
          folha.appendChild(tx);
          principal.appendChild(folha);
        }
        if (info1.inteiros.length || tar1.length) {
          var dd = h('div', 'nf-ct-diatodo');
          info1.inteiros.forEach(function (n) { dd.appendChild(chipEvento(n, false)); });
          tar1.forEach(function (t) { dd.appendChild(chipTarefa(t)); });
          principal.appendChild(dd);
        }
      }
      var grade = h('div', 'nf-ct-grade');
      grade.appendChild(gutter());
      var cols = h('div', 'nf-ct-cols');
      for (var j = 0; j < dias; j++) cols.appendChild(colunaDoDia(somaDias(ini, j)));
      grade.appendChild(cols);
      principal.appendChild(grade);
    }
    function visaoMes() {
      var mes = st.ref.getMonth();
      var ini = iniSemana(iniMes(st.ref));
      var g = h('div', 'nf-ct-mes');
      DIAS_CURTOS.forEach(function (n) { g.appendChild(h('div', 'nf-cabm', n)); });
      for (var k = 0; k < 42; k++) {
        (function (dia) {
          var c = h('div', 'nf-ct-cel' + (dia.getMonth() !== mes ? ' nf-fora' : '') + (mesmoDia(dia, new Date()) ? ' nf-hoje' : ''));
          c.setAttribute('role', 'button');
          c.setAttribute('tabindex', '0');
          c.setAttribute('data-dia', ymd(dia));
          c.appendChild(h('span', 'nf-n', String(dia.getDate())));
          var info = eventosDoDia(dia);
          var itens = [];
          info.inteiros.forEach(function (n) { itens.push(chipEvento(n, false)); });
          info.horarios.forEach(function (x) { itens.push(chipEvento(x.n, true)); });
          tarefasDoDia(dia).forEach(function (t) { itens.push(chipTarefa(t)); });
          itens.slice(0, 3).forEach(function (x) { c.appendChild(x); });
          if (itens.length > 3) c.appendChild(h('div', 'nf-mais', '+' + (itens.length - 3) + ' mais'));
          function ir() {
            st.ref = dia;
            var temDia = (cfg.modos || []).some(function (m) { return m[0] === 'dia'; });
            var temSem = (cfg.modos || []).some(function (m) { return m[0] === 'semana'; });
            if (temDia) st.modo = 'dia'; else if (temSem) st.modo = 'semana';
            desenhar(); recarregar(); rolarAgora();
          }
          c.addEventListener('click', ir);
          c.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ir(); } });
          g.appendChild(c);
        })(somaDias(ini, k));
      }
      principal.appendChild(g);
    }
    /* disponibilidade da equipe: quem está ocupado em cada horário do dia */
    function visaoEquipe() {
      var dia = st.diaEquipe ? iniDia(st.diaEquipe) : iniDia(st.ref);
      st.diaEquipe = dia;
      var H0 = 7, H1 = 21, HP = 62;
      var membros = st.membros.length ? st.membros : [];
      var idx = indice();
      var sem = h('div', 'nf-eq-semana');
      var ini = iniSemana(dia);
      for (var k = 0; k < 7; k++) {
        (function (d) {
          var b = h('button', mesmoDia(d, dia) ? 'nf-sel' : '');
          b.type = 'button';
          b.setAttribute('data-dia', ymd(d));
          b.appendChild(h('small', null, DIAS_CURTOS[diaSemana(d)]));
          b.appendChild(h('b', null, String(d.getDate())));
          var r = idx[ymd(d)];
          b.appendChild(h('i', null, r && (r.ev || r.tar) ? (r.ev + (r.ev === 1 ? ' evento' : ' eventos')) : 'livre'));
          b.addEventListener('click', function () { st.diaEquipe = d; st.ref = d; desenhar(); });
          sem.appendChild(b);
        })(somaDias(ini, k));
      }
      principal.appendChild(sem);
      if (!membros.length) { principal.appendChild(h('div', 'nf-ct-vazio', 'Nenhum participante para mostrar.')); return; }
      var info = eventosDoDia(dia);
      var todos = info.horarios;
      var diaTodo = info.inteiros;
      function doMembro(x, id) { return !x.n.participantes.length || x.n.participantes.indexOf(id) >= 0; }
      void idx;
      /* horários em que TODOS estão livres (entre 8h e 18h) */
      var ocupados = [];
      todos.forEach(function (x) { ocupados.push([x.ini, x.fim]); });
      ocupados.sort(function (a, b) { return a[0] - b[0]; });
      var livres = [], cursor = 8 * 60;
      ocupados.forEach(function (o) { if (o[0] > cursor) livres.push([cursor, Math.min(o[0], 18 * 60)]); cursor = Math.max(cursor, o[1]); });
      if (cursor < 18 * 60) livres.push([cursor, 18 * 60]);
      livres = livres.filter(function (l) { return l[1] - l[0] >= 60 && l[0] < 18 * 60; });
      var fmtM = function (m) { return pad(Math.floor(m / 60)) + ':' + pad(m % 60); };
      var li = h('div', 'nf-eq-livre');
      li.appendChild(h('b', null, 'Horário livre para todos: '));
      li.appendChild(document.createTextNode(livres.length ? livres.slice(0, 4).map(function (l) { return fmtM(l[0]) + ' às ' + fmtM(l[1]); }).join(' · ') : 'não há uma janela de 1 hora entre 8h e 18h neste dia.'));
      principal.appendChild(li);
      var roll = h('div', 'nf-eq-rolagem');
      var g = h('div', 'nf-eq');
      var larg = (H1 - H0) * HP;
      g.style.gridTemplateColumns = '170px ' + larg + 'px';
      g.appendChild(h('div', 'nf-eq-cab', 'Pessoa'));
      var cabH = h('div', 'nf-eq-cab');
      cabH.style.position = 'relative';
      cabH.style.height = '30px';
      for (var hh = H0; hh < H1; hh++) { var s = h('span', null, pad(hh) + ':00'); s.style.cssText = 'position:absolute;top:8px;left:' + ((hh - H0) * HP + 4) + 'px'; cabH.appendChild(s); }
      g.appendChild(cabH);
      var tarefasDia = tarefasDoDia(dia);
      membros.forEach(function (m) {
        var meus = todos.filter(function (x) { return doMembro(x, m.id); });
        var nome = h('div', 'nf-eq-nome');
        nome.appendChild(h('span', null, m.nome + (m.id === meuId() ? ' (eu)' : '')));
        var prazosM = tarefasDia.filter(function (t) { return (t.responsaveis || []).indexOf(m.id) >= 0; });
        var meusDt = diaTodo.filter(function (n) { return !n.participantes.length || n.participantes.indexOf(m.id) >= 0; });
        nome.appendChild(h('small', null, (meus.length ? meus.length + (meus.length === 1 ? ' compromisso' : ' compromissos') : 'livre') + (meusDt.length ? ' · ' + meusDt.length + ' dia todo' : '')));
        g.appendChild(nome);
        var tr = h('div', 'nf-eq-trilha');
        tr.style.setProperty('--hp', HP + 'px');
        /* faixas (cada evento em uma linha própria quando se sobrepõe) */
        var lanes = [];
        meus.sort(function (a, b) { return a.ini - b.ini; }).forEach(function (x) {
          var l = 0; while (lanes[l] !== undefined && lanes[l] > x.ini) l++;
          lanes[l] = x.fim;
          var ini2 = Math.max(x.ini, H0 * 60), fim2 = Math.min(x.fim, H1 * 60);
          if (fim2 <= ini2) return;
          var b = h('button', 'nf-eq-bloco', tituloExibido(x.n));
          b.type = 'button';
          b.style.setProperty('--c', x.n.cor);
          b.style.left = ((ini2 - H0 * 60) / 60 * HP) + 'px';
          b.style.width = Math.max(24, (fim2 - ini2) / 60 * HP - 2) + 'px';
          b.style.top = (8 + l * 30) + 'px';
          b.title = tituloExibido(x.n) + ' (' + (x.n.inteiro ? 'dia todo' : hhmm(x.n.ini) + ' – ' + hhmm(x.n.fim)) + ')';
          b.addEventListener('click', function () { cfg.aoAbrirEvento && cfg.aoAbrirEvento(x.n); });
          tr.appendChild(b);
        });
        tr.style.height = Math.max(46, 16 + Math.max(1, lanes.length) * 30) + 'px';
        if (prazosM.length) {
          var pz = h('span', 'nf-eq-prazo', prazosM.length + (prazosM.length === 1 ? ' prazo hoje' : ' prazos hoje'));
          pz.title = prazosM.map(function (t) { return t.titulo; }).join(', ');
          tr.appendChild(pz);
        }
        if (mesmoDia(dia, new Date())) {
          var a = new Date(); var x2 = ((a.getHours() * 60 + a.getMinutes()) - H0 * 60) / 60 * HP;
          if (x2 >= 0 && x2 <= larg) { var ag = h('div', 'nf-eq-agora'); ag.style.left = x2 + 'px'; tr.appendChild(ag); }
        }
        g.appendChild(tr);
      });
      roll.appendChild(g);
      principal.appendChild(roll);
    }

    /* ---------- painel lateral ---------- */
    function legenda() {
      var fontes = cfg.legenda ? cfg.legenda(st) : [];
      if (!fontes.length) return null;
      var c = h('div', 'nf-ct-card');
      c.appendChild(h('h4', null, 'Calendários'));
      var box = h('div', 'nf-ct-leg');
      var grupoAtual = null;
      fontes.forEach(function (f) {
        if (f.grupo !== grupoAtual) { grupoAtual = f.grupo; if (f.grupo) box.appendChild(h('div', 'nf-grupo', f.grupo)); }
        var l = h('label');
        l.style.setProperty('--c', f.cor);
        var ck = document.createElement('input');
        ck.type = 'checkbox';
        ck.checked = !st.ocultas[f.id];
        ck.setAttribute('data-fonte', f.id);
        ck.addEventListener('change', function () { if (ck.checked) delete st.ocultas[f.id]; else st.ocultas[f.id] = true; desenhar(); });
        l.appendChild(ck);
        l.appendChild(document.createElement('i'));
        var s = h('span', null, f.rotulo);
        s.title = f.rotulo;
        l.appendChild(s);
        box.appendChild(l);
      });
      c.appendChild(box);
      return c;
    }
    function itemLista(n) {
      var b = h('button', 'nf-ct-item');
      b.type = 'button';
      b.style.setProperty('--c', n.cor);
      b.appendChild(h('span', 'nf-hora', n.inteiro ? 'Dia todo' : hhmm(n.ini) + ' – ' + hhmm(n.fim)));
      var t = h('span', 'nf-t');
      t.appendChild(h('b', null, n.titulo));
      var sub = [];
      if (n.rotulo) sub.push(n.rotulo);
      if (n.local) sub.push(n.local);
      if (n.convite) sub.push('convite de ' + String(n.convite.organizador_nome || n.convite.organizador_email || '').split(' ')[0]);
      if (sub.length) t.appendChild(h('small', null, sub.join(' · ')));
      b.appendChild(t);
      b.addEventListener('click', function () { cfg.aoAbrirEvento && cfg.aoAbrirEvento(n); });
      return b;
    }
    function itemTarefa(t) {
      var b = h('button', 'nf-ct-item nf-tar' + (t.concluida ? ' nf-feita' : ''));
      b.type = 'button';
      b.style.setProperty('--c', t.cor);
      b.appendChild(h('span', 'nf-hora', t.marco ? 'Marco' : 'Prazo'));
      var x = h('span', 'nf-t');
      x.appendChild(h('b', null, t.titulo));
      if (t.rotulo) x.appendChild(h('small', null, t.rotulo));
      b.appendChild(x);
      b.addEventListener('click', function () { cfg.aoAbrirTarefa && cfg.aoAbrirTarefa(t); });
      return b;
    }
    function desenharLateral() {
      lateral.textContent = '';
      if (cfg.lateral === false) return;
      var idx = indice();
      var c1 = h('div', 'nf-ct-card');
      var cab = h('div', 'nf-ct-mini-cab');
      var bA = h('button'); bA.type = 'button'; bA.setAttribute('aria-label', 'Mês anterior'); bA.appendChild(svgIco('esq'));
      var bP = h('button'); bP.type = 'button'; bP.setAttribute('aria-label', 'Próximo mês'); bP.appendChild(svgIco('dir'));
      bA.addEventListener('click', function () { st.ref = new Date(st.ref.getFullYear(), st.ref.getMonth() - 1, 1); fecharInline(); desenhar(); recarregar(); });
      bP.addEventListener('click', function () { st.ref = new Date(st.ref.getFullYear(), st.ref.getMonth() + 1, 1); fecharInline(); desenhar(); recarregar(); });
      cab.appendChild(bA); cab.appendChild(h('b', null, maiuscula(MESES[st.ref.getMonth()]) + ' de ' + st.ref.getFullYear())); cab.appendChild(bP);
      c1.appendChild(cab);
      var mini = h('div', 'nf-ct-mini');
      DIAS_CURTOS.forEach(function (n) { mini.appendChild(h('div', 'nf-s', n.charAt(0).toUpperCase())); });
      var ini = iniSemana(iniMes(st.ref));
      for (var k = 0; k < 42; k++) {
        (function (dia) {
          var b = h('button', (dia.getMonth() !== st.ref.getMonth() ? 'nf-fora ' : '') + (mesmoDia(dia, new Date()) ? 'nf-hoje ' : '') + (mesmoDia(dia, st.ref) ? 'nf-sel' : ''), String(dia.getDate()));
          b.type = 'button';
          var r = idx[ymd(dia)];
          if (r && (r.ev || r.tar)) b.appendChild(document.createElement('i'));
          b.addEventListener('click', function () {
            st.ref = dia;
            if (st.modo === 'mes') { var m = (cfg.modos || []).filter(function (x) { return x[0] === 'dia' || x[0] === 'semana'; })[0]; if (m) st.modo = m[0]; }
            fecharInline(); desenhar(); recarregar(); rolarAgora();
          });
          mini.appendChild(b);
        })(somaDias(ini, k));
      }
      c1.appendChild(mini);
      lateral.appendChild(c1);
      var leg = legenda();
      if (leg) lateral.appendChild(leg);
      var c2 = h('div', 'nf-ct-card');
      c2.appendChild(h('h4', null, mesmoDia(st.ref, new Date()) ? 'Hoje' : DIAS_LONGOS[diaSemana(st.ref)] + ', ' + st.ref.getDate() + ' ' + MESES_CURTOS[st.ref.getMonth()]));
      var lista = h('div', 'nf-ct-lista');
      var info = eventosDoDia(st.ref), tars = tarefasDoDia(st.ref);
      info.inteiros.forEach(function (n) { lista.appendChild(itemLista(n)); });
      info.horarios.forEach(function (x) { lista.appendChild(itemLista(x.n)); });
      tars.forEach(function (t) { lista.appendChild(itemTarefa(t)); });
      if (!lista.childNodes.length) lista.appendChild(h('div', 'nf-ct-vazio', 'Nada marcado para este dia.'));
      c2.appendChild(lista);
      lateral.appendChild(c2);
      if (cfg.painelSemana) lateral.appendChild(cardSemana(idx));
      if (cfg.painelProjetos) { var cpj = cardProjetos(); if (cpj) lateral.appendChild(cpj); }
      if (cfg.tresMeses) lateral.appendChild(cardMeses(idx));
    }
    /* horas agendadas em cada dia da semana (como no resumo da semana das suas imagens) */
    function cardSemana(idx) {
      var c = h('div', 'nf-ct-card');
      c.setAttribute('data-card', 'semana');
      c.appendChild(h('h4', null, 'Esta semana'));
      var ini = iniSemana(st.ref);
      var sem = h('div', 'nf-sem');
      var maxMin = 60, total = 0, nEv = 0;
      for (var d = 0; d < 7; d++) { var r = idx[ymd(somaDias(ini, d))] || { ev: 0, min: 0 }; maxMin = Math.max(maxMin, r.min); total += r.min; nEv += r.ev; }
      for (var d2 = 0; d2 < 7; d2++) {
        var dd = somaDias(ini, d2), rg = idx[ymd(dd)] || { ev: 0, min: 0 };
        var col = h('div');
        var b = h('div', 'nf-b' + (mesmoDia(dd, new Date()) ? ' nf-hoje' : ''));
        b.style.height = Math.max(3, Math.round(rg.min / maxMin * 56)) + 'px';
        b.title = (rg.min / 60).toFixed(1).replace('.', ',') + ' h agendadas';
        col.appendChild(b);
        col.appendChild(h('small', null, DIAS_CURTOS[d2].charAt(0).toUpperCase()));
        sem.appendChild(col);
      }
      c.appendChild(sem);
      c.appendChild(h('p', 'nf-sem-res', (total / 60).toFixed(1).replace('.', ',') + ' h agendadas · ' + nEv + (nEv === 1 ? ' evento' : ' eventos')));
      return c;
    }
    /* linha do tempo compacta dos projetos: do primeiro ao último prazo nas próximas 4 semanas */
    function cardProjetos() {
      var ini = iniSemana(st.ref), DIAS = 28;
      var porFonte = {};
      visiveis(st.tarefas).forEach(function (t) {
        var d = U.data(t.data);
        if (!d) return;
        var pos = U.dif(ini, d);
        if (pos < 0 || pos >= DIAS) return;
        (porFonte[t.fonteId] = porFonte[t.fonteId] || { cor: t.cor, rotulo: t.rotulo || 'Tarefas', itens: [] }).itens.push(pos);
      });
      var chaves = Object.keys(porFonte).slice(0, 6);
      if (!chaves.length) return null;
      var c = h('div', 'nf-ct-card');
      c.setAttribute('data-card', 'projetos');
      c.appendChild(h('h4', null, 'Projetos · próximas 4 semanas'));
      chaves.forEach(function (k) {
        var f = porFonte[k];
        var menor = Math.min.apply(null, f.itens), maior = Math.max.apply(null, f.itens);
        var linha = h('div', 'nf-pm-linha');
        linha.style.setProperty('--c', f.cor);
        var nome = h('div', 'nf-pm-nome');
        nome.appendChild(document.createElement('i'));
        nome.appendChild(h('span', null, f.rotulo));
        linha.appendChild(nome);
        var tr = h('div', 'nf-pm-trilho');
        if (maior > menor) { var br = h('div', 'nf-pm-barra'); br.style.left = (menor / DIAS * 100) + '%'; br.style.width = ((maior - menor + 1) / DIAS * 100) + '%'; tr.appendChild(br); }
        f.itens.forEach(function (p) { var pt = h('div', 'nf-pm-ponto'); pt.style.left = ((p + .5) / DIAS * 100) + '%'; tr.appendChild(pt); });
        var ph = U.dif(ini, hoje());
        if (ph >= 0 && ph < DIAS) { var lh = h('div', 'nf-pm-hoje'); lh.style.left = ((ph + .5) / DIAS * 100) + '%'; tr.appendChild(lh); }
        linha.appendChild(tr);
        c.appendChild(linha);
      });
      var eixo = h('div', 'nf-pm-eixo');
      eixo.appendChild(h('span', null, ini.getDate() + ' ' + MESES_CURTOS[ini.getMonth()]));
      var fimE = somaDias(ini, DIAS - 1);
      eixo.appendChild(h('span', null, fimE.getDate() + ' ' + MESES_CURTOS[fimE.getMonth()]));
      c.appendChild(eixo);
      return c;
    }
    /* os dois meses seguintes, em miniatura */
    function cardMeses(idx) {
      var c = h('div', 'nf-ct-card');
      c.setAttribute('data-card', 'meses');
      c.appendChild(h('h4', null, 'Próximos meses'));
      [1, 2].forEach(function (n) {
        var m = new Date(st.ref.getFullYear(), st.ref.getMonth() + n, 1);
        c.appendChild(h('div', 'nf-ct-meses-tit', maiuscula(MESES[m.getMonth()]) + ' de ' + m.getFullYear()));
        var mini = h('div', 'nf-ct-mini nf-compacto');
        DIAS_CURTOS.forEach(function (x) { mini.appendChild(h('div', 'nf-s', x.charAt(0).toUpperCase())); });
        var ini = iniSemana(m);
        for (var k = 0; k < 42; k++) {
          (function (dia) {
            if (dia.getMonth() !== m.getMonth()) { mini.appendChild(h('span')); return; }
            var b = h('button', mesmoDia(dia, new Date()) ? 'nf-hoje' : '', String(dia.getDate()));
            b.type = 'button';
            var r = idx[ymd(dia)];
            if (r && (r.ev || r.tar)) b.appendChild(document.createElement('i'));
            b.addEventListener('click', function () { st.ref = dia; fecharInline(); desenhar(); recarregar(); });
            mini.appendChild(b);
          })(somaDias(ini, k));
        }
        c.appendChild(mini);
      });
      return c;
    }

    /* ---------- tela ---------- */
    function rotuloTitulo() {
      var d = st.ref;
      if (st.modo === 'dia') return maiuscula(DIAS_LONGOS[diaSemana(d)] + ', ' + d.getDate() + ' de ' + MESES[d.getMonth()]);
      if (st.modo === 'semana') {
        var a = iniSemana(d), b = somaDias(a, 6);
        return a.getMonth() === b.getMonth() ? a.getDate() + ' a ' + b.getDate() + ' de ' + MESES[a.getMonth()] + ' de ' + a.getFullYear() : a.getDate() + ' ' + MESES_CURTOS[a.getMonth()] + ' a ' + b.getDate() + ' ' + MESES_CURTOS[b.getMonth()] + ' de ' + b.getFullYear();
      }
      if (st.modo === 'equipe') { var e = st.diaEquipe || d; return 'Disponibilidade · ' + DIAS_LONGOS[diaSemana(e)] + ', ' + e.getDate() + ' de ' + MESES[e.getMonth()]; }
      return maiuscula(MESES[d.getMonth()] + ' de ' + d.getFullYear());
    }
    function desenhar() {
      var rol = cfg.rolagem ? cfg.rolagem() : principal;
      var chave = st.modo + '|' + ymd(st.ref) + '|' + (st.diaEquipe ? ymd(st.diaEquipe) : '');
      var mesma = st.ultimaChave === chave;
      st.ultimaChave = chave;
      var yAntes = mesma ? rol.scrollTop : 0;
      tit.textContent = rotuloTitulo();
      seg.querySelectorAll('button').forEach(function (b) { var s = b.getAttribute('data-modo') === st.modo; b.classList.toggle('nf-sel', s); b.setAttribute('aria-selected', s ? 'true' : 'false'); });
      principal.textContent = '';
      if (st.modo === 'dia') visaoHoras(1);
      else if (st.modo === 'semana') visaoHoras(7);
      else if (st.modo === 'equipe') visaoEquipe();
      else visaoMes();
      desenharLateral();
      atualizarAgora();
      var rol2 = cfg.rolagem ? cfg.rolagem() : principal;
      if (rol2) rol2.scrollTop = yAntes;
      if (cfg.aoDesenhar) cfg.aoDesenhar(st);
    }
    function passo(s) {
      fecharInline();
      if (st.modo === 'dia') st.ref = somaDias(st.ref, s);
      else if (st.modo === 'semana') st.ref = somaDias(st.ref, 7 * s);
      else if (st.modo === 'equipe') { st.diaEquipe = somaDias(st.diaEquipe || st.ref, s); st.ref = st.diaEquipe; }
      else st.ref = new Date(st.ref.getFullYear(), st.ref.getMonth() + s, 1);
      desenhar(); recarregar(); rolarAgora();
    }
    bAnt.addEventListener('click', function () { passo(-1); });
    bProx.addEventListener('click', function () { passo(1); });
    bHoje.addEventListener('click', function () { st.ref = hoje(); st.diaEquipe = null; fecharInline(); desenhar(); recarregar(); rolarAgora(); });
    var timer = null;
    function iniciar() { clearInterval(timer); timer = setInterval(atualizarAgora, 30000); }
    function parar() { clearInterval(timer); }
    return {
      el: raiz, estado: st, desenhar: desenhar, recarregar: recarregar, rolarAgora: rolarAgora, passo: passo, iniciar: iniciar, parar: parar, fecharInline: fecharInline,
      definir: function (o) { if (o.modo) st.modo = o.modo; if (o.ref) st.ref = iniDia(o.ref); st.ultimaChave = null; }
    };
  };

  /* ======================================================================
     JANELA ÚNICA DE EVENTO (criar e editar, em qualquer calendário)
     ====================================================================== */
  /* op: { evento?, dia?, minutos?, titulo?, destinos:[{id,rotulo,kind,...}], destinoId?, conflitos?(ini,fim,participantes,ignorarChave), aoSalvar() } */
  NFV.abrirModalEvento = async function (op) {
    var ev = op.evento || null;
    var destinos = op.destinos || [];
    var fundo = h('div', 'nf-v-modal');
    var folha = h('div', 'nf-v-folha');
    folha.setAttribute('role', 'dialog');
    folha.setAttribute('aria-label', ev ? 'Editar evento' : 'Novo evento');
    folha.appendChild(h('h3', null, ev ? (ev.editavel === false ? 'Evento' : 'Editar evento') : 'Novo evento'));
    var aviso = h('div');
    function campo(rotulo, el) { var l = h('label', 'nf-ev-campo'); l.appendChild(h('span', null, rotulo)); l.appendChild(el); return l; }
    function input(tipo, valor, max) { var i = document.createElement('input'); i.type = tipo; if (valor != null) i.value = valor; if (max) i.maxLength = max; return i; }
    var base = ev ? ev.ini : (op.dia ? new Date(op.dia) : new Date());
    if (!ev) { if (op.minutos == null) base.setHours(9, 0, 0, 0); else base.setHours(Math.floor(op.minutos / 60), op.minutos % 60, 0, 0); }
    var fimBase = ev ? ev.fim : new Date(base.getTime() + 3600000);
    var inTitulo = input('text', ev ? ev.titulo : (op.titulo || ''), 200);
    inTitulo.setAttribute('aria-label', 'Título do evento');
    folha.appendChild(campo('Título', inTitulo));
    var selDest = document.createElement('select');
    selDest.setAttribute('aria-label', 'Calendário');
    destinos.forEach(function (d) { var o = h('option', null, d.rotulo); o.value = d.id; selDest.appendChild(o); });
    var destinoIni = op.destinoId || (ev ? (ev.fonteId) : (destinos[0] && destinos[0].id));
    if (destinos.some(function (d) { return d.id === destinoIni; })) selDest.value = destinoIni;
    if (destinos.length > 1 || (ev && destinos.length)) folha.appendChild(campo('Calendário', selDest));
    var ckInteiro = document.createElement('input');
    ckInteiro.type = 'checkbox';
    ckInteiro.checked = ev ? ev.inteiro : false;
    var lInt = h('label', 'nf-ev-chk');
    lInt.appendChild(ckInteiro);
    lInt.appendChild(document.createTextNode('Dia inteiro'));
    folha.appendChild(lInt);
    var par1 = h('div', 'nf-ev-par');
    var inDataI = input('date', ymd(base)), inHoraI = input('time', hhmm(base));
    var inDataF = input('date', ymd(fimBase)), inHoraF = input('time', hhmm(fimBase));
    inDataI.setAttribute('aria-label', 'Data de início'); inHoraI.setAttribute('aria-label', 'Hora de início');
    inDataF.setAttribute('aria-label', 'Data de término'); inHoraF.setAttribute('aria-label', 'Hora de término');
    par1.appendChild(campo('Início', inDataI)); par1.appendChild(campo('Hora', inHoraI));
    var par2 = h('div', 'nf-ev-par');
    par2.appendChild(campo('Término', inDataF)); par2.appendChild(campo('Hora', inHoraF));
    folha.appendChild(par1); folha.appendChild(par2);
    folha.appendChild(aviso);
    var inLocal = input('text', ev ? ev.local : '', 300);
    inLocal.setAttribute('aria-label', 'Local');
    folha.appendChild(campo('Local', inLocal));
    var inDesc = document.createElement('textarea');
    inDesc.value = ev ? ev.descricao : '';
    inDesc.setAttribute('aria-label', 'Descrição');
    folha.appendChild(campo('Descrição', inDesc));
    var boxPessoas = h('div');
    var rotPessoas = h('span', null, 'Participantes');
    var wrapPessoas = h('div', 'nf-ev-campo');
    var listaPessoas = h('div', 'nf-ev-pessoas');
    wrapPessoas.appendChild(rotPessoas);
    wrapPessoas.appendChild(listaPessoas);
    boxPessoas.appendChild(wrapPessoas);
    folha.appendChild(boxPessoas);
    var erro = h('div', 'nf-ev-erro');
    erro.hidden = true;
    folha.appendChild(erro);
    var maisOp = null;
    if (ev && ev.origem === 'pessoal' && typeof abrirEditarEventoHome === 'function') {
      maisOp = h('button', 'nf-ev-mais', 'Mais opções (lembrete, repetição e convidados)');
      maisOp.type = 'button';
      maisOp.addEventListener('click', function () { fechar(); if (typeof homeEventos !== 'undefined' && !(typeof eventoHomePorId === 'function' && eventoHomePorId(ev.id))) homeEventos.push(ev.bruto); abrirEditarEventoHome(ev.id); });
      folha.appendChild(maisOp);
    }
    var acoes = h('div', 'nf-v-acoes');
    var bExcluir = h('button', 'nf-v-btn nf-v-perigo', 'Excluir');
    bExcluir.type = 'button';
    var bCancelar = h('button', 'nf-v-btn', 'Cancelar');
    bCancelar.type = 'button';
    var bSalvar = h('button', 'nf-v-btn nf-v-prim', 'Salvar');
    bSalvar.type = 'button';
    var somenteLeitura = !!(ev && ev.editavel === false);
    if (ev && !somenteLeitura) acoes.appendChild(bExcluir);
    acoes.appendChild(bCancelar);
    if (!somenteLeitura) acoes.appendChild(bSalvar);
    folha.appendChild(acoes);
    fundo.appendChild(folha);
    document.body.appendChild(fundo);
    function fechar() { fundo.remove(); document.removeEventListener('keydown', tecla, true); }
    function tecla(e) { if (e.key === 'Escape') { e.stopPropagation(); fechar(); } }
    document.addEventListener('keydown', tecla, true);
    fundo.addEventListener('click', function (e) { if (e.target === fundo) fechar(); });
    bCancelar.addEventListener('click', fechar);
    inTitulo.focus();

    function destinoAtual() { return destinos.filter(function (d) { return d.id === selDest.value; })[0] || destinos[0]; }
    var membros = [];
    var escolhidos = ev ? ev.participantes.slice() : null;
    async function atualizarPessoas() {
      var d = destinoAtual();
      boxPessoas.hidden = !(d && d.kind === 'espaco');
      listaPessoas.textContent = '';
      if (boxPessoas.hidden) { membros = []; return; }
      membros = d.membros || (await NFV.ev.membrosDe(d.espacoId));
      if (escolhidos === null) escolhidos = membros.map(function (m) { return m.id; });
      membros.forEach(function (m) {
        var l = h('label', escolhidos.indexOf(m.id) >= 0 ? 'nf-on' : '');
        var ck = document.createElement('input');
        ck.type = 'checkbox';
        ck.checked = escolhidos.indexOf(m.id) >= 0;
        ck.setAttribute('data-pessoa', m.id);
        ck.disabled = somenteLeitura;
        ck.addEventListener('change', function () {
          var i = escolhidos.indexOf(m.id);
          if (ck.checked && i < 0) escolhidos.push(m.id);
          if (!ck.checked && i >= 0) escolhidos.splice(i, 1);
          l.classList.toggle('nf-on', ck.checked);
          verConflitos();
        });
        l.appendChild(ck);
        l.appendChild(document.createTextNode(m.nome + (m.id === meuId() ? ' (eu)' : '')));
        listaPessoas.appendChild(l);
      });
      verConflitos();
    }
    function lerDatas() {
      var inteiro = ckInteiro.checked;
      var di = U.data(inDataI.value), df = U.data(inDataF.value);
      if (!di || !df) return null;
      var hi = (inHoraI.value || '09:00').split(':'), hf = (inHoraF.value || '10:00').split(':');
      var ini = new Date(di.getFullYear(), di.getMonth(), di.getDate(), inteiro ? 0 : +hi[0], inteiro ? 0 : +hi[1], 0, 0);
      var fim = new Date(df.getFullYear(), df.getMonth(), df.getDate(), inteiro ? 23 : +hf[0], inteiro ? 59 : +hf[1], 0, 0);
      return { ini: ini, fim: fim, inteiro: inteiro };
    }
    function verConflitos() {
      aviso.textContent = '';
      aviso.className = '';
      var d = lerDatas();
      if (!d || !op.conflitos || boxPessoas.hidden || d.fim <= d.ini) return;
      var nomes = op.conflitos(d.ini, d.fim, escolhidos || [], ev ? ev.chave : null);
      if (nomes && nomes.length) {
        aviso.className = 'nf-ev-aviso';
        aviso.textContent = 'Atenção: ' + nomes.join(', ') + (nomes.length === 1 ? ' já tem' : ' já têm') + ' compromisso neste horário.';
      }
    }
    function atualizarHoras() { [inHoraI, inHoraF].forEach(function (i) { i.disabled = ckInteiro.checked || somenteLeitura; }); }
    ckInteiro.addEventListener('change', function () { atualizarHoras(); verConflitos(); });
    [inDataI, inHoraI, inDataF, inHoraF].forEach(function (i) { i.addEventListener('change', verConflitos); });
    inDataI.addEventListener('change', function () { if (inDataF.value < inDataI.value) inDataF.value = inDataI.value; });
    inHoraI.addEventListener('change', function () {
      var d = lerDatas();
      if (d && d.fim <= d.ini) { var n = new Date(d.ini.getTime() + 3600000); inDataF.value = ymd(n); inHoraF.value = hhmm(n); }
    });
    selDest.addEventListener('change', function () { escolhidos = null; atualizarPessoas(); });
    if (somenteLeitura) { [inTitulo, selDest, ckInteiro, inLocal, inDesc].forEach(function (i) { i.disabled = true; }); [inDataI, inDataF].forEach(function (i) { i.disabled = true; }); }
    atualizarHoras();
    await atualizarPessoas();

    bSalvar.addEventListener('click', async function () {
      erro.hidden = true;
      var titulo = inTitulo.value.trim();
      var d = lerDatas();
      if (!titulo) { erro.textContent = 'Digite o título do evento.'; erro.hidden = false; return; }
      if (!d) { erro.textContent = 'Informe as datas de início e término.'; erro.hidden = false; return; }
      if (d.fim <= d.ini) { erro.textContent = 'O término precisa ser posterior ao início.'; erro.hidden = false; return; }
      bSalvar.disabled = true;
      bSalvar.textContent = 'Salvando...';
      try {
        var dest = destinoAtual();
        var salvo = await NFV.ev.salvar(dest, { titulo: titulo, ini: d.ini, fim: d.fim, inteiro: d.inteiro, local: inLocal.value.trim(), descricao: inDesc.value.trim(), participantes: dest.kind === 'espaco' ? (escolhidos || []) : [], tipo: dest.tipo }, ev);
        if (ev && ev.origem !== (dest.kind === 'espaco' ? 'espaco' : 'pessoal')) { try { await NFV.ev.excluir(ev); } catch (e2) {} }
        fechar();
        if (typeof toast === 'function') toast(ev ? 'Evento atualizado.' : 'Evento criado.', false);
        if (op.aoSalvar) op.aoSalvar(salvo);
      } catch (e) {
        erro.textContent = e.message || 'Não foi possível salvar.';
        erro.hidden = false;
        bSalvar.disabled = false;
        bSalvar.textContent = 'Salvar';
      }
    });
    bExcluir.addEventListener('click', async function () {
      if (!confirm('Excluir o evento "' + ev.titulo + '"?')) return;
      bExcluir.disabled = true;
      try {
        await NFV.ev.excluir(ev);
        fechar();
        if (typeof toast === 'function') toast('Evento excluído.', false);
        if (op.aoSalvar) op.aoSalvar(null);
      } catch (e) {
        erro.textContent = e.message || 'Não foi possível excluir.';
        erro.hidden = false;
        bExcluir.disabled = false;
      }
    });
  };

  /* ======================================================================
     CALENDÁRIO PRINCIPAL (tela cheia) com todos os projetos de que participo
     ====================================================================== */
  /* "Reunião amanhã 14h", "Dentista sexta 9:30", "Pagar boleto hoje" */
  function interpretarRapido(texto, base) {
    var t = ' ' + String(texto || '').trim() + ' ';
    var dia = iniDia(base || new Date());
    var minutos = null, m;
    if (/\sdepois de amanh[ãa]\s/i.test(t)) { dia = somaDias(hoje(), 2); t = t.replace(/\sdepois de amanh[ãa]\s/i, ' '); }
    else if (/\samanh[ãa]\s/i.test(t)) { dia = somaDias(hoje(), 1); t = t.replace(/\samanh[ãa]\s/i, ' '); }
    else if (/\shoje\s/i.test(t)) { dia = hoje(); t = t.replace(/\shoje\s/i, ' '); }
    else {
      var nomes = [/segunda/i, /ter[çc]a/i, /quarta/i, /quinta/i, /sexta/i, /s[áa]bado/i, /domingo/i];
      for (var i = 0; i < nomes.length; i++) {
        var re = new RegExp('\\s(?:na |no |para |pra )?(' + nomes[i].source + ')(?:-feira)?\\s', 'i');
        if (re.test(t)) { var alvo = hoje(); do { alvo = somaDias(alvo, 1); } while (diaSemana(alvo) !== i); dia = alvo; t = t.replace(re, ' '); break; }
      }
    }
    m = /\s(?:às|as|a)?\s*(\d{1,2})\s*(?:h|:)\s*(\d{2})?(?=\s|$)/i.exec(t);
    if (m) { var hh = +m[1], mm = m[2] ? +m[2] : 0; if (hh <= 23 && mm <= 59) { minutos = hh * 60 + mm; t = t.replace(m[0], ' '); } }
    var titulo = t.replace(/\s+/g, ' ').replace(/^\s*(?:às|as|a|na|no|para|pra)\s+/i, '').trim();
    if (!titulo) return null;
    return { titulo: titulo.charAt(0).toUpperCase() + titulo.slice(1), dia: dia, minutos: minutos };
  }
  window.__nfCalInterpretar = interpretarRapido;

  var tela = h('div', 'nf-cal');
  tela.id = 'nfCal';
  tela.setAttribute('role', 'dialog');
  tela.setAttribute('aria-label', 'Calendário');
  var topo = h('div', 'nf-cal-topo'); /* não usar <header>: o app esconde os botões de qualquer <header> */
  topo.setAttribute('role', 'banner');
  var btnVoltar = h('button', 'nf-cal-voltar');
  btnVoltar.type = 'button';
  btnVoltar.appendChild(svgIco('esq'));
  btnVoltar.appendChild(h('span', null, 'Início'));
  var titBloco = h('div', 'nf-cal-titulo');
  titBloco.appendChild(h('small', null, 'CALENDÁRIO'));
  var titH2 = h('h2', null, 'Todos os seus projetos e eventos');
  titBloco.appendChild(titH2);
  topo.appendChild(btnVoltar);
  topo.appendChild(titBloco);
  var rapido = h('form', 'nf-cal-rapido');
  var inRapido = document.createElement('input');
  inRapido.type = 'text'; inRapido.id = 'nfCalRapido'; inRapido.maxLength = 200; inRapido.autocomplete = 'off';
  inRapido.placeholder = 'Escreva um evento: "Reunião amanhã 14h", "Dentista sexta 9:30"...';
  inRapido.setAttribute('aria-label', 'Escrever um evento');
  var btnRapido = h('button', null, 'Adicionar');
  btnRapido.type = 'submit';
  var msgRapido = h('span', 'nf-cal-msg');
  rapido.appendChild(inRapido); rapido.appendChild(btnRapido); rapido.appendChild(msgRapido);
  var corpoTela = h('div', 'nf-cal-corpo');
  corpoTela.style.padding = '16px 18px 0';
  tela.appendChild(topo); tela.appendChild(rapido); tela.appendChild(corpoTela);
  document.body.appendChild(tela);

  function mostrarMsg(txt, erro) {
    msgRapido.textContent = txt || '';
    msgRapido.className = 'nf-cal-msg' + (erro ? ' nf-erro' : '');
    clearTimeout(mostrarMsg.t);
    if (txt) mostrarMsg.t = setTimeout(function () { msgRapido.textContent = ''; }, 5000);
  }
  var espacosCache = null;
  async function listaEspacos() {
    if (espacosCache && Date.now() - espacosCache.t < 60000) return espacosCache.l;
    var l = [];
    try { var r = await apiBruta('', 'GET'); if (r.j && r.j.ok) l = r.j.espacos || []; } catch (e) {}
    l.forEach(function (e) { papeis[e.id] = e.papel; });
    espacosCache = { t: Date.now(), l: l };
    return l;
  }
  /* destinos onde se pode criar um evento a partir do calendário principal */
  async function destinosPrincipais() {
    var d = [{ id: 'principal', rotulo: 'Calendário principal', kind: 'pessoal', tipo: 'pessoal', projetoId: '', ambiente: 'pessoal' }];
    (dados.projetos || []).forEach(function (p) {
      d.push({ id: 'proj:' + p.id, rotulo: rotuloProj('', p.nome, p.tipo), kind: 'pessoal', projetoId: p.id, projetoNome: p.nome, ambiente: p.tipo === 'profissional' ? 'profissional' : 'pessoal' });
    });
    var esp = await listaEspacos();
    esp.forEach(function (e) {
      d.push({ id: 'esp:' + e.id, rotulo: e.tipo === 'projeto' ? 'Projeto avulso: ' + e.nome : 'Espaço: ' + e.nome, kind: 'espaco', espacoId: e.id, projetoId: '', projetoNome: '', espaco: e });
    });
    return d;
  }
  NFV.destinosPrincipais = destinosPrincipais;

  var principalCal = null;
  var fontesVistas = {};
  function legendaPrincipal() {
    var itens = [{ id: 'principal', rotulo: 'Calendário principal', cor: COR_PRINCIPAL, grupo: 'Principal' }];
    var ja = { principal: true };
    (dados.projetos || []).forEach(function (p) {
      var id = 'proj:' + p.id;
      ja[id] = true;
      itens.push({ id: id, rotulo: rotuloProj('', p.nome, p.tipo), cor: corProjeto(p.id), grupo: p.tipo === 'profissional' ? 'Projetos profissionais' : 'Projetos pessoais' });
    });
    Object.keys(fontesVistas).forEach(function (id) { if (!ja[id]) itens.push(Object.assign({ grupo: 'Espaços' }, fontesVistas[id])); });
    var ordem = { 'Principal': 0, 'Projetos pessoais': 1, 'Projetos profissionais': 2, 'Espaços': 3 };
    itens.sort(function (a, b) { return (ordem[a.grupo] - ordem[b.grupo]) || String(a.rotulo).localeCompare(String(b.rotulo), 'pt-BR'); });
    return itens;
  }
  async function carregarPrincipal(ini, fim) {
    var partes = await Promise.all([eventosPessoais(ini, fim), eventosDeTodosOsEspacos(ini, fim)]);
    var eventos = partes[0].concat(partes[1]);
    var locais = {};
    (dados.projetos || []).forEach(function (p) { locais['proj:' + p.id] = true; });
    eventos.forEach(function (e) {
      if (e.fonteId === 'principal' || locais[e.fonteId]) return;
      fontesVistas[e.fonteId] = { id: e.fonteId, rotulo: e.rotulo || 'Espaço', cor: e.cor };
    });
    return { eventos: eventos, tarefas: tarefasLocais(ini, fim), membros: [] };
  }
  /* para um evento de projeto compartilhado, o calendário dele aparece como opção (Espaço-projeto) */
  function destinosDoEvento(destinos, E) {
    if (E.origem === 'espaco' && E.projetoId) {
      destinos = [{ id: E.fonteId, rotulo: E.rotulo, kind: 'espaco', espacoId: E.espacoId, projetoId: E.projetoId, projetoNome: E.projetoNome }].concat(destinos);
    }
    return destinos;
  }
  NFV.destinosDoEvento = destinosDoEvento;
  function abrirEventoPrincipal(E) {
    destinosPrincipais().then(function (destinos) {
      NFV.abrirModalEvento({ evento: E, destinos: destinosDoEvento(destinos, E), destinoId: E.origem === 'espaco' ? E.fonteId : E.fonteId, aoSalvar: function () { principalCal.recarregar(); if (typeof carregarEventosHome === 'function') carregarEventosHome(); } });
    });
  }
  async function criarNoPrincipal(info) {
    if (info.titulo && !info.detalhar) {
      var ini = iniDia(info.dia); ini.setHours(0, info.minutos || 0, 0, 0);
      try {
        await NFV.ev.salvar({ kind: 'pessoal', projetoId: '', tipo: 'pessoal' }, { titulo: info.titulo, ini: ini, fim: new Date(ini.getTime() + 3600000), inteiro: false }, null);
        if (typeof toast === 'function') toast('Evento criado.', false);
        principalCal.recarregar();
        if (typeof carregarEventosHome === 'function') carregarEventosHome();
      } catch (e) { mostrarMsg(e.message, true); }
      return;
    }
    var destinos = await destinosPrincipais();
    NFV.abrirModalEvento({ dia: info.dia, minutos: info.minutos, titulo: info.titulo || '', destinos: destinos, destinoId: 'principal', aoSalvar: function () { principalCal.recarregar(); if (typeof carregarEventosHome === 'function') carregarEventosHome(); } });
  }
  function abrirTarefaPrincipal(t) {
    if (typeof abrirCaptura === 'function' && t.local) abrirCaptura(t.id);
  }
  principalCal = NFV.criarCalendario({
    modos: [['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês']], modo: 'dia', lateral: true,
    folhaDia: true, painelSemana: true, painelProjetos: true, tresMeses: true,
    carregar: carregarPrincipal, legenda: legendaPrincipal,
    aoCriar: criarNoPrincipal, aoAbrirEvento: abrirEventoPrincipal, aoAbrirTarefa: abrirTarefaPrincipal,
    rolagem: function () { return principalCal.el.querySelector(window.matchMedia('(max-width:980px)').matches ? '.nf-ct-area' : '.nf-ct-principal'); }
  });
  corpoTela.appendChild(principalCal.el);
  principalCal.el.style.flex = '1';

  var aberto = false;
  function aoTeclar(e) {
    if (!aberto) return;
    if (document.querySelector('.nf-v-modal') || document.querySelector('.modal:not(.oculto)')) return;
    var emCampo = /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '');
    if (e.key === 'Escape') { if (principalCal.estado.inline) { principalCal.fecharInline(); return; } fechar(); return; }
    if (emCampo) return;
    if (e.key === 'ArrowLeft') { principalCal.passo(-1); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { principalCal.passo(1); e.preventDefault(); }
  }
  function abrir(o) {
    if (typeof tokenAtual !== 'function' || !tokenAtual()) return;
    if (typeof o === 'string') o = { modo: o };
    o = o || {};
    aberto = true;
    principalCal.definir({ modo: o.modo || 'dia', ref: o.ref || hoje() });
    var sobre = document.documentElement.style.getPropertyValue('--on-acento');
    if (sobre) tela.style.setProperty('--on-acento', sobre.trim());
    tela.classList.add('nf-aberto');
    document.body.classList.add('nf-cal-aberto');
    document.addEventListener('keydown', aoTeclar);
    principalCal.desenhar();
    principalCal.rolarAgora();
    principalCal.recarregar();
    principalCal.iniciar();
  }
  function fechar() {
    aberto = false;
    principalCal.fecharInline();
    principalCal.parar();
    tela.classList.remove('nf-aberto');
    document.body.classList.remove('nf-cal-aberto');
    document.removeEventListener('keydown', aoTeclar);
    if (typeof carregarEventosHome === 'function') carregarEventosHome();
  }
  btnVoltar.addEventListener('click', fechar);
  rapido.addEventListener('submit', async function (e) {
    e.preventDefault();
    var r = interpretarRapido(inRapido.value, principalCal.estado.ref);
    if (!r) { mostrarMsg('Escreva o título do evento.', true); return; }
    btnRapido.disabled = true;
    try {
      var ini = iniDia(r.dia); var inteiro = r.minutos == null;
      if (!inteiro) ini.setHours(0, r.minutos, 0, 0);
      var fim = inteiro ? new Date(ini.getFullYear(), ini.getMonth(), ini.getDate(), 23, 59) : new Date(ini.getTime() + 3600000);
      await NFV.ev.salvar({ kind: 'pessoal', projetoId: '', tipo: 'pessoal' }, { titulo: r.titulo, ini: ini, fim: fim, inteiro: inteiro }, null);
      inRapido.value = '';
      mostrarMsg('Evento "' + r.titulo + '" criado para ' + r.dia.getDate() + ' de ' + MESES[r.dia.getMonth()] + (inteiro ? ' (dia todo).' : ' às ' + pad(Math.floor(r.minutos / 60)) + ':' + pad(r.minutos % 60) + '.'), false);
      principalCal.definir({ ref: r.dia });
      principalCal.desenhar();
      principalCal.recarregar();
      if (typeof carregarEventosHome === 'function') carregarEventosHome();
    } catch (er) { mostrarMsg(er.message, true); }
    finally { btnRapido.disabled = false; }
  });
  window.NowFindCalendario = { abrir: abrir, fechar: fechar, v2: true };

  /* o app redesenha: mantém a tela em dia */
  var renderizarBase = renderizar;
  renderizar = function () { renderizarBase.apply(this, arguments); if (aberto) principalCal.desenhar(); };

  /* ---------- menu: atalho para o calendário ---------- */
  function botaoNoMenu() {
    var nav = document.querySelector('nav');
    if (!nav || document.getElementById('navCalendario')) return;
    var ref = nav.querySelector('#btnMais') || nav.querySelector('button[data-view="projetos"]');
    var b = document.createElement('button');
    b.type = 'button'; b.id = 'navCalendario'; b.className = 'nf-nav-cal';
    var ico = h('span', 'nav-ico nf-ico-svg'); ico.appendChild(svgIco('cal'));
    var rot = h('span', 'nav-rot', 'Calendário');
    b.appendChild(ico); b.appendChild(rot);
    b.setAttribute('data-tip', 'Calendário');
    b.addEventListener('click', function () { abrir('dia'); });
    if (ref && ref.nextSibling) nav.insertBefore(b, ref.nextSibling); else nav.appendChild(b);
  }
  botaoNoMenu();
  new MutationObserver(function () { botaoNoMenu(); }).observe(document.body, { childList: true, subtree: true });

  /* ======================================================================
     TELA INICIAL: o calendário da frente mostra os eventos dos projetos
     ====================================================================== */
  /* a entrada para o calendário completo é a linha do título do calendário da tela inicial */
  (function () {
    var cab = document.querySelector('.home-calendario-card .home-card-topo > div:first-child');
    if (!cab || cab.getAttribute('data-nf-link')) return;
    cab.setAttribute('data-nf-link', '1');
    cab.classList.add('nf-cal-titulo-link');
    cab.setAttribute('role', 'button');
    cab.setAttribute('tabindex', '0');
    cab.setAttribute('aria-label', 'Abrir o calendário completo');
    function ir() {
      /* abre no dia de hoje ("Seu dia, hora por hora"); se a tela inicial estiver em outro mês, abre no dia 1 dele */
      var m = typeof homeMesExibido !== 'undefined' ? homeMesExibido : hoje();
      var h0 = hoje();
      abrir({ modo: 'dia', ref: (m.getFullYear() === h0.getFullYear() && m.getMonth() === h0.getMonth()) ? h0 : m });
    }
    cab.addEventListener('click', ir);
    cab.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ir(); } });
    /* botão bem visível na faixa do cabeçalho, ao lado de ‹ Hoje › */
    var acoesCab = document.querySelector('.home-calendario-card .home-card-topo .cal-acoes');
    if (acoesCab && !acoesCab.querySelector('.nf-cal-abrir')) {
      /* não pode ser <button>: o app esconde os botões de dentro de qualquer <header> */
      var bAbrir = document.createElement('div');
      bAbrir.setAttribute('role', 'button');
      bAbrir.setAttribute('tabindex', '0');
      bAbrir.className = 'nf-cal-abrir';
      bAbrir.setAttribute('data-acao', 'abrir-calendario');
      bAbrir.title = 'Abrir o calendário completo: dia a dia, semana, mês e todos os projetos';
      bAbrir.appendChild(svgIco('cal'));
      bAbrir.appendChild(h('span', null, 'Abrir calendário'));
      bAbrir.addEventListener('click', ir);
      bAbrir.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ir(); } });
      acoesCab.insertBefore(bAbrir, acoesCab.firstChild);
    }
  })();

  function corHome(ev) { return ev._proj ? ev._proj.cor : COR_PRINCIPAL; }
  function colorirHome() {
    try {
      document.querySelectorAll('#homeCalendario .cal-dia[data-data]').forEach(function (cel) {
        var p = String(cel.getAttribute('data-data')).split('-');
        var evs = eventosHomeDoDia(new Date(+p[0], +p[1] - 1, +p[2]));
        var chips = cel.querySelectorAll('.cal-evento');
        chips.forEach(function (c, i) {
          var ev = evs[i];
          if (!ev) return;
          var cor = corHome(ev);
          c.style.setProperty('background', 'color-mix(in srgb, ' + cor + ' 26%, transparent)', 'important');
          c.style.setProperty('border-left-color', cor, 'important');
          c.setAttribute('data-cor', cor);
          c.title = ev._proj ? ev._proj.rotulo + ' · ' + ev.titulo : ev.titulo;
        });
      });
    } catch (e) {}
  }
  var renderCalBase = renderizarCalendarioHome;
  renderizarCalendarioHome = function () { renderCalBase.apply(this, arguments); colorirHome(); };

  /* lista "Agenda do dia" da tela inicial */
  var criarItemBase = criarItemAgendaHome;
  criarItemAgendaHome = function (evento) {
    var item = criarItemBase(evento);
    var cor = corHome(evento);
    var barra = item.querySelector('.agenda-evento-barra');
    if (barra) { barra.style.setProperty('background', cor, 'important'); }
    if (evento._proj) {
      var forte = item.querySelector('.agenda-evento-info strong');
      if (forte) forte.textContent = evento._proj.rotulo + ' · ' + evento.titulo;
    }
    if (evento._agenda) {
      var lix = item.querySelector('.nf-ev-lixeira');
      if (lix) lix.remove();
      item.classList.remove('nf-com-lixeira');
    }
    return item;
  };
  /* eventos de espaço abrem a janela única, não a janela antiga do app */
  var abrirEditarBase = abrirEditarEventoHome;
  abrirEditarEventoHome = function (id) {
    var ev = typeof eventoHomePorId === 'function' ? eventoHomePorId(id) : null;
    if (ev && ev._agenda) {
      var E = doEspaco(ev._agenda);
      destinosPrincipais().then(function (destinos) {
        NFV.abrirModalEvento({ evento: E, destinos: destinosDoEvento(destinos, E), destinoId: E.fonteId, aoSalvar: function () { if (typeof carregarEventosHome === 'function') carregarEventosHome(); } });
      });
      return;
    }
    return abrirEditarBase.apply(this, arguments);
  };
  /* a janela de eventos junta os de todos os projetos aos do calendário principal */
  var carregarBase = carregarEventosHome;
  carregarEventosHome = async function () {
    await carregarBase.apply(this, arguments);
    try {
      var primeiro = iniSemana(iniMes(homeMesExibido));
      var ultimo = somaDias(iniSemana(new Date(homeMesExibido.getFullYear(), homeMesExibido.getMonth() + 1, 0)), 7);
      var qs = janelaQS(primeiro, ultimo) + '&tipo=todos';
      var vinc = {};
      try { var v = await apiEventosHome('/projetos' + qs, 'GET'); if (v.dados && v.dados.ok) vinc = v.dados.vinculos || {}; } catch (e) {}
      homeEventos = homeEventos.filter(function (e) { return !e._agenda; });
      homeEventos.forEach(function (ev) {
        var v1 = vinc[ev.id];
        ev._proj = v1 ? { cor: corProjeto(v1.projeto_id), rotulo: rotuloProj('', v1.projeto_nome, v1.ambiente), id: v1.projeto_id } : null;
      });
      var compart = await eventosDeTodosOsEspacos(primeiro, ultimo);
      compart.forEach(function (E) {
        homeEventos.push({
          id: 'ag:' + E.id, titulo: E.titulo, tipo: 'profissional', inicio: E.ini.toISOString(), fim: E.fim.toISOString(), dia_inteiro: E.inteiro ? 1 : 0,
          local: E.local, descricao: E.descricao, lembrete_minutos: null, repeticao: 'nenhuma', repeticao_config: null,
          _agenda: E.bruto, _proj: { cor: E.cor, rotulo: E.rotulo, id: E.projetoId || E.espacoId }
        });
      });
      renderizarCalendarioHome();
      renderizarAgendaHome();
    } catch (e) {}
  };
})();
/* ===== AJUSTES 48 - FIM ===== */

/* ===== AJUSTES 49 - CALENDÁRIO DE CADA PROJETO E AGENDA DE CADA ESPAÇO ===== */
(function () {
  if (!window.NFV || !NFV.criarCalendario || NFV.agendaProjeto) return;
  NFV.agendaProjeto = true;
  var U = NFV.u, h = U.h, ICO = U.ICO;
  var rotuloProj = NFV.cores.rotulo, corProjeto = NFV.cores.projeto;

  var estilo = document.createElement('style');
  estilo.id = 'nfEstiloAgProj';
  estilo.textContent = [
    '.nf-ct-embutido{display:block}',
    '.nf-ct-embutido .nf-ct-area{display:flex;gap:16px;overflow:visible;align-items:flex-start}',
    '.nf-ct-embutido .nf-ct-principal{overflow:visible}',
    '.nf-ct-embutido .nf-ct-grade{max-height:600px;overflow-y:auto}',
    '.nf-ct-embutido .nf-ct-lateral{overflow:visible}',
    '@media (max-width:980px){.nf-ct-embutido .nf-ct-area{flex-direction:column;align-items:stretch}}',
    '.nf-ag-nota{margin:0 0 12px;padding:9px 12px;border-radius:12px;border-left:4px solid var(--azul,#2F5BFF);background:rgba(47,91,255,.1);font-size:13px;line-height:1.4}',
    '.nf-ae-btn{display:inline-flex;align-items:center;gap:8px;padding:8px 14px 8px 11px}',
    '.nf-ae-btn .nf-ico{display:inline-grid;place-items:center;width:22px;height:22px}',
    '.nf-ae-btn .nf-ico svg{width:22px;height:22px}'
  ].join('\n');
  document.head.appendChild(estilo);

  function valida(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''; }
  function projLocal(pid) { return (dados.projetos || []).filter(function (p) { return p.id === pid; })[0] || null; }

  /* quem é o projeto aberto: nome, etiqueta "Espaço-projeto" e onde os eventos dele ficam */
  function infoProjeto(pid) {
    var reg = projEsp[pid];
    var nome = reg ? nomeProj(pid, reg.dados) : '';
    if (NFV.ehLocal()) {
      var p = projLocal(pid);
      var amb = p && p.tipo === 'profissional' ? 'profissional' : 'pessoal';
      return { pid: pid, nome: nome, kind: 'pessoal', ambiente: amb, rotulo: rotuloProj('', nome, amb), espacoId: '' };
    }
    var esp = typeof espacoSelecionado === 'function' ? espacoSelecionado() : null;
    var avulso = !!(esp && esp.tipo === 'projeto');
    return { pid: pid, nome: nome, kind: 'espaco', espacoId: esp ? esp.id : '', espacoNome: esp ? esp.nome : '', avulso: avulso, rotulo: avulso ? nome : (esp ? esp.nome + '-' + nome : nome) };
  }
  function destinoDe(inf) {
    return { id: 'proj:' + inf.pid, rotulo: inf.rotulo, kind: inf.kind, projetoId: inf.pid, projetoNome: inf.nome, ambiente: inf.ambiente, espacoId: inf.espacoId, tipo: inf.ambiente };
  }
  function tarefasParaCalendario(pid, inf, fonteId, cor, rotulo) {
    var hj = U.hoje();
    return NFV.tarefas(pid).filter(function (t) { return valida(t.prazo) && t.status !== 'validado'; }).map(function (t) {
      var d = U.data(t.prazo);
      return {
        chave: 't:' + pid + ':' + t.id, id: t.id, titulo: t.texto, data: t.prazo, marco: !!t.marco, status: t.status,
        fonteId: fonteId, cor: cor, rotulo: rotulo, responsaveis: t.responsaveis || [], concluida: t.status === 'realizado',
        atrasada: t.status !== 'realizado' && d < hj, projetoId: pid
      };
    });
  }
  function conflitosPara(getCal, getMembros) {
    return function (ini, fim, participantes, ignorar) {
      var nomes = [];
      var evs = getCal().estado.eventos;
      getMembros().forEach(function (m) {
        if (participantes.length && participantes.indexOf(m.id) < 0) return;
        if (!participantes.length) return;
        var ocupado = evs.some(function (e) {
          return e.chave !== ignorar && !e.inteiro && e.ini < fim && e.fim > ini && (!e.participantes.length || e.participantes.indexOf(m.id) >= 0);
        });
        if (ocupado) nomes.push(m.nome.split(' ')[0]);
      });
      return nomes;
    };
  }

  /* ======================================================================
     ABA "CALENDÁRIO" DE CADA PROJETO (todos os ambientes)
     ====================================================================== */
  NFV.renderAgenda = function (caixa, pid) {
    var inf = infoProjeto(pid);
    var semProjeto = pid === 'avulsas';
    var chave = pid + '|' + (inf.espacoId || 'local');
    if (!caixa.__cal || caixa.__chave !== chave) {
      caixa.textContent = '';
      var cal;
      var nuvem = inf.kind === 'espaco';
      var modos = [['mes', 'Mês'], ['semana', 'Semana']].concat(nuvem ? [['equipe', 'Time']] : []);
      var membros = function () { return NFV.membros(); };
      cal = NFV.criarCalendario({
        modos: modos, modo: 'mes', lateral: true, embutido: true,
        carregar: async function (ini, fim) {
          var eventos = [];
          if (semProjeto) eventos = [];
          else if (nuvem) eventos = await NFV.ev.eventosDoEspaco(inf.espacoId, ini, fim, pid);
          else eventos = (await NFV.ev.eventosPessoais(ini, fim)).filter(function (e) { return e.projetoId === pid; });
          var info = infoProjeto(pid);
          return { eventos: eventos, tarefas: tarefasParaCalendario(pid, info, 'proj:' + pid, corProjeto(pid), info.rotulo), membros: nuvem ? membros() : [] };
        },
        aoCriar: semProjeto ? null : function (o) {
          var info = infoProjeto(pid);
          if (o.titulo && !o.detalhar) {
            var ini = new Date(o.dia); ini.setHours(0, o.minutos || 0, 0, 0);
            NFV.ev.salvar(destinoDe(info), { titulo: o.titulo, ini: ini, fim: new Date(ini.getTime() + 3600000), inteiro: false, participantes: nuvem ? membros().map(function (m) { return m.id; }) : [] }, null)
              .then(function () { if (typeof toast === 'function') toast('Evento criado neste projeto.', false); cal.recarregar(); if (typeof carregarEventosHome === 'function') carregarEventosHome(); })
              .catch(function (e) { if (typeof toast === 'function') toast(e.message, true); });
            return;
          }
          NFV.abrirModalEvento({ dia: o.dia, minutos: o.minutos, titulo: o.titulo || '', destinos: [destinoDe(info)], destinoId: 'proj:' + pid, conflitos: conflitosPara(function () { return cal; }, membros), aoSalvar: function () { cal.recarregar(); if (typeof carregarEventosHome === 'function') carregarEventosHome(); } });
        },
        aoAbrirEvento: function (E) {
          var info = infoProjeto(pid);
          NFV.abrirModalEvento({ evento: E, destinos: [destinoDe(info)], destinoId: 'proj:' + pid, conflitos: conflitosPara(function () { return cal; }, membros), aoSalvar: function () { cal.recarregar(); if (typeof carregarEventosHome === 'function') carregarEventosHome(); } });
        },
        aoAbrirTarefa: function (t) { abrirTarefaEsp(t.id, pid); },
        rolagem: function () { return cal.el.querySelector('.nf-ct-grade') || cal.el.querySelector('.nf-ct-principal'); }
      });
      cal.el.classList.add('nf-ct-embutido');
      caixa.__cal = cal;
      caixa.__chave = chave;
      var nota = h('div', 'nf-ag-nota', semProjeto
        ? 'Aqui aparecem os prazos das tarefas sem projeto. Crie um projeto para ter um calendário só dele.'
        : (nuvem
          ? 'Calendário só deste projeto: os eventos ficam visíveis apenas para quem participa de "' + inf.espacoNome + '". Prazos e marcos vêm das tarefas.'
          : 'Calendário só deste projeto: mostra os eventos ligados a ele, mais os prazos e marcos das tarefas. Eventos criados aqui não aparecem em outros projetos.'));
      caixa.appendChild(nota);
      caixa.appendChild(cal.el);
      cal.definir({ modo: 'mes', ref: U.hoje() });
      cal.desenhar();
      cal.recarregar();
    } else {
      var c = caixa.__cal;
      c.estado.tarefas = tarefasParaCalendario(pid, inf, 'proj:' + pid, corProjeto(pid), inf.rotulo);
      c.estado.membros = inf.kind === 'espaco' ? NFV.membros() : [];
      c.desenhar();
      c.recarregar();
    }
  };

  /* ======================================================================
     AGENDA DO ESPAÇO: só para quem participa dele
     ====================================================================== */
  var botaoAg = null;
  var tela = null;
  var calEsp = null;
  var abertaPara = null;

  function dadosDoEspaco() {
    var esp = espacoSelecionado();
    return esp ? { id: esp.id, nome: esp.nome, avulso: esp.tipo === 'projeto' } : null;
  }
  function projetosDoEspaco() {
    var esp = dadosDoEspaco();
    if (!esp) return [];
    return Object.keys(projEsp).filter(function (id) { return id !== 'avulsas'; }).map(function (id) {
      var nome = nomeProj(id, projEsp[id].dados);
      return { id: id, nome: nome, rotulo: esp.avulso ? nome : esp.nome + '-' + nome };
    }).sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome), 'pt-BR'); });
  }
  function destinosDoEspaco() {
    var esp = dadosDoEspaco();
    var d = [{ id: 'esp:' + esp.id, rotulo: esp.avulso ? 'Evento do projeto (' + esp.nome + ')' : 'Evento do espaço (todos os projetos)', kind: 'espaco', espacoId: esp.id, projetoId: '', projetoNome: '' }];
    if (!esp.avulso || true) projetosDoEspaco().forEach(function (p) {
      if (esp.avulso) return;
      d.push({ id: 'proj:' + p.id, rotulo: p.rotulo, kind: 'espaco', espacoId: esp.id, projetoId: p.id, projetoNome: p.nome });
    });
    if (esp.avulso) {
      var ps = projetosDoEspaco();
      if (ps.length) d = [{ id: 'proj:' + ps[0].id, rotulo: ps[0].rotulo, kind: 'espaco', espacoId: esp.id, projetoId: ps[0].id, projetoNome: ps[0].nome }];
    }
    return d;
  }
  function legendaEspaco(st) {
    var esp = dadosDoEspaco();
    var itens = [];
    var ja = {};
    if (!esp.avulso) { itens.push({ id: 'esp:' + esp.id, rotulo: esp.nome + ' (geral)', cor: corProjeto('esp:' + esp.id), grupo: 'Espaço' }); ja['esp:' + esp.id] = true; }
    projetosDoEspaco().forEach(function (p) { itens.push({ id: 'proj:' + p.id, rotulo: p.rotulo, cor: corProjeto(p.id), grupo: 'Projetos' }); ja['proj:' + p.id] = true; });
    /* projetos que só aparecem pelos eventos (ainda não carregados na tela) */
    ((st && st.eventos) || []).forEach(function (e) {
      if (ja[e.fonteId]) return;
      ja[e.fonteId] = true;
      itens.push({ id: e.fonteId, rotulo: e.rotulo || e.projetoNome || 'Projeto', cor: e.cor, grupo: 'Projetos' });
    });
    return itens;
  }
  async function carregarEspaco(ini, fim) {
    var esp = dadosDoEspaco();
    var eventos = await NFV.ev.eventosDoEspaco(esp.id, ini, fim, '');
    var tarefas = [];
    projetosDoEspaco().forEach(function (p) {
      tarefas = tarefas.concat(tarefasParaCalendario(p.id, null, 'proj:' + p.id, corProjeto(p.id), p.rotulo));
    });
    return { eventos: eventos, tarefas: tarefas, membros: NFV.membros() };
  }
  function abrirTarefaDoEspaco(t) {
    fechar();
    if (typeof abrirProjEsp === 'function') abrirProjEsp(t.projetoId, 'quadro');
    setTimeout(function () { abrirTarefaEsp(t.id, t.projetoId); }, 60);
  }
  function montarTela() {
    tela = h('div', 'nf-cal');
    tela.id = 'nfAgEsp';
    tela.setAttribute('role', 'dialog');
    tela.setAttribute('aria-label', 'Agenda do espaço');
    var topo = h('div', 'nf-cal-topo');
    topo.setAttribute('role', 'banner');
    var voltar = h('button', 'nf-cal-voltar');
    voltar.type = 'button';
    var seta = document.createElement('span');
    seta.innerHTML = ICO.esq;
    voltar.appendChild(seta.firstChild);
    voltar.appendChild(h('span', null, 'Voltar'));
    voltar.addEventListener('click', fechar);
    var tit = h('div', 'nf-cal-titulo');
    tit.appendChild(h('small', null, 'AGENDA DO ESPAÇO'));
    var h2 = h('h2', null, '');
    h2.id = 'nfAgEspNome';
    tit.appendChild(h2);
    topo.appendChild(voltar);
    topo.appendChild(tit);
    var corpo = h('div', 'nf-cal-corpo');
    corpo.style.padding = '16px 18px 0';
    var nota = h('div', 'nf-ag-nota');
    nota.id = 'nfAgEspNota';
    nota.style.margin = '0 18px';
    tela.appendChild(topo);
    tela.appendChild(nota);
    tela.appendChild(corpo);
    document.body.appendChild(tela);
    return corpo;
  }
  function abrir() {
    var esp = dadosDoEspaco();
    if (!esp || NFV.ehLocal()) return;
    var corpo = tela ? tela.querySelector('.nf-cal-corpo') : montarTela();
    if (!calEsp || abertaPara !== esp.id) {
      corpo.textContent = '';
      var membros = function () { return NFV.membros(); };
      calEsp = NFV.criarCalendario({
        modos: [['semana', 'Semana'], ['mes', 'Mês'], ['equipe', 'Time']], modo: 'semana', lateral: true,
        carregar: carregarEspaco, legenda: legendaEspaco,
        aoCriar: function (o) {
          var destinos = destinosDoEspaco();
          if (o.titulo && !o.detalhar) {
            var ini = new Date(o.dia); ini.setHours(0, o.minutos || 0, 0, 0);
            NFV.ev.salvar(destinos[0], { titulo: o.titulo, ini: ini, fim: new Date(ini.getTime() + 3600000), inteiro: false, participantes: membros().map(function (m) { return m.id; }) }, null)
              .then(function () { if (typeof toast === 'function') toast('Evento criado.', false); calEsp.recarregar(); })
              .catch(function (e) { if (typeof toast === 'function') toast(e.message, true); });
            return;
          }
          NFV.abrirModalEvento({ dia: o.dia, minutos: o.minutos, titulo: o.titulo || '', destinos: destinos, destinoId: destinos[0].id, conflitos: conflitosPara(function () { return calEsp; }, membros), aoSalvar: function () { calEsp.recarregar(); } });
        },
        aoAbrirEvento: function (E) {
          var destinos = destinosDoEspaco();
          NFV.abrirModalEvento({ evento: E, destinos: destinos, destinoId: E.fonteId, conflitos: conflitosPara(function () { return calEsp; }, membros), aoSalvar: function () { calEsp.recarregar(); } });
        },
        aoAbrirTarefa: abrirTarefaDoEspaco,
        rolagem: function () { return calEsp.el.querySelector(window.matchMedia('(max-width:980px)').matches ? '.nf-ct-area' : '.nf-ct-principal'); }
      });
      corpo.appendChild(calEsp.el);
      calEsp.el.style.flex = '1';
      abertaPara = esp.id;
    }
    document.getElementById('nfAgEspNome').textContent = esp.nome;
    document.getElementById('nfAgEspNota').textContent = 'Só quem participa de "' + esp.nome + '" vê esta agenda. Aparecem os eventos do espaço e de todos os projetos dele, além dos prazos e marcos das tarefas. Na visão Equipe você vê quem está livre em cada horário.';
    var sobre = document.documentElement.style.getPropertyValue('--on-acento');
    if (sobre) tela.style.setProperty('--on-acento', sobre.trim());
    calEsp.definir({ modo: 'semana', ref: U.hoje() });
    tela.classList.add('nf-aberto');
    document.body.classList.add('nf-cal-aberto');
    document.addEventListener('keydown', aoTeclar);
    calEsp.desenhar();
    calEsp.rolarAgora();
    calEsp.recarregar();
    calEsp.iniciar();
  }
  function fechar() {
    if (!tela) return;
    if (calEsp) { calEsp.fecharInline(); calEsp.parar(); }
    tela.classList.remove('nf-aberto');
    if (!(window.NowFindCalendario && document.getElementById('nfCal') && document.getElementById('nfCal').classList.contains('nf-aberto'))) document.body.classList.remove('nf-cal-aberto');
    document.removeEventListener('keydown', aoTeclar);
  }
  function aoTeclar(e) {
    if (!tela || !tela.classList.contains('nf-aberto')) return;
    if (document.querySelector('.nf-v-modal') || document.querySelector('.modal:not(.oculto)')) return;
    if (e.key === 'Escape') { if (calEsp.estado.inline) { calEsp.fecharInline(); return; } fechar(); return; }
    if (/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '')) return;
    if (e.key === 'ArrowLeft') { calEsp.passo(-1); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { calEsp.passo(1); e.preventDefault(); }
  }

  /* botão "Agenda" ao lado do Chat, dentro de cada espaço */
  (function () {
    var barra = document.querySelector('#espPainel .esp-direita');
    var antes = document.getElementById('btnChatEsp') || document.getElementById('btnPessoas');
    if (!barra || !antes || document.getElementById('btnAgendaEsp')) return;
    botaoAg = h('button', 'chip-filtro nf-ae-btn');
    botaoAg.type = 'button';
    botaoAg.id = 'btnAgendaEsp';
    botaoAg.title = 'Agenda do espaço: eventos, prazos e disponibilidade do Time';
    var ic = h('span', 'nf-ico');
    ic.innerHTML = ICO.cal;
    botaoAg.appendChild(ic);
    botaoAg.appendChild(document.createTextNode('Agenda'));
    botaoAg.addEventListener('click', abrir);
    barra.insertBefore(botaoAg, antes);
  })();
  NFV.abrirAgendaEspaco = abrir;
})();
/* ===== AJUSTES 49 - FIM ===== */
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
  var SEV_COR = { baixa: '#22B573', media: '#E0A800', alta: '#FF8A1F', critica: '#E5202E' };
  NFD.sevCor = function (s) { return SEV_COR[s] || SEV_COR.media; };

  var S = NFD.S = { espacos: [], espacoId: '', aba: 'painel', filtro: '', ctx: { membros: [], registros: [], tarefas: [], projetos: [], hist: [] }, editor: null, carregando: false, erroCarga: '' };
  var tela = null, corpo = null, selEsp = null, cartao = null;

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
    '.nf-dg-tit{flex:1;min-width:200px}',
    '.nf-dg-tit small{display:block;font-size:10px;font-weight:800;letter-spacing:1.2px;opacity:.7}',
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
    '@media (max-width:1000px){.nf-dg-ed{grid-template-columns:1fr}}',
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
    '@media (max-width:860px){.nf-dg-kanban{grid-template-columns:1fr}}',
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
        return { id: t.id, texto: t.texto || '', status: t.status || 'afazer', prazo: /^\d{4}-\d{2}-\d{2}$/.test(t.prazo || '') ? t.prazo : '', inicio: /^\d{4}-\d{2}-\d{2}$/.test(t.inicio || '') ? t.inicio : '', deps: Array.isArray(t.deps) ? t.deps : [], responsaveis: Array.isArray(t.responsaveis) ? t.responsaveis : [], marco: !!t.marco, descricao: t.descricao || '' };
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
      var r = await Promise.all([apiDiag('/lista?espaco=' + encodeURIComponent(id)), apiDiag('/tarefas?espaco=' + encodeURIComponent(id)), apiBruta('/projetos?id=' + encodeURIComponent(id), 'GET')]);
      if (id !== S.espacoId) return;
      if (!r[0].j.ok) throw new Error(r[0].j.erro || 'Não foi possível carregar o diagnóstico.');
      S.ctx.registros = r[0].j.registros || [];
      S.ctx.membros = r[0].j.membros || [];
      S.ctx.tarefas = (r[1].j && r[1].j.tarefas) || [];
      S.ctx.projetos = resumirProjetos((r[2].j && r[2].j.projetos) || []);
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
  NFD.regras = function (par) {
    par = Object.assign({}, NFD.PARAMS, par || {});
    var hj = hoje(), out = [], hm = {};
    S.ctx.hist.forEach(function (x) { hm[x.projeto_id + '|' + x.tarefa_id] = x; });
    function al(regra, sev, p, t, txt, dias) { return { id: regra + ':' + p.id + ':' + (t ? t.id : '-'), regra: regra, sev: sev, projeto_id: p.id, projeto_nome: p.nome, tarefa_id: t ? t.id : '', tarefa_titulo: t ? t.texto : '', texto: txt, dias: dias || 0 }; }
    S.ctx.projetos.forEach(function (p) {
      var mapa = {};
      p.tarefas.forEach(function (t) { mapa[t.id] = t; });
      var cargas = {};
      p.tarefas.forEach(function (t) {
        var hi = hm[p.id + '|' + t.id] || {};
        var ativa = !feita(t);
        if (ativa && t.prazo && U.data(t.prazo) < hj) { var d = U.dif(U.data(t.prazo), hj); out.push(al('atrasada', d >= 7 ? 'alta' : 'media', p, t, '"' + t.texto + '" está atrasada há ' + d + (d === 1 ? ' dia' : ' dias') + ' (prazo ' + fmtData(t.prazo) + ').', d)); }
        if ((hi.mudancas_prazo || 0) >= par.adiamentos) out.push(al('adiada', hi.mudancas_prazo >= 3 ? 'alta' : 'media', p, t, 'O prazo de "' + t.texto + '" foi alterado ' + hi.mudancas_prazo + ' vezes desde que o diagnóstico passou a acompanhar.', hi.mudancas_prazo));
        if ((hi.reaberturas || 0) >= 1) out.push(al('retrabalho', 'media', p, t, '"' + t.texto + '" voltou de feita para aberta ' + hi.reaberturas + (hi.reaberturas === 1 ? ' vez.' : ' vezes.'), hi.reaberturas));
        if (ativa) (t.deps || []).forEach(function (did) {
          var pr = mapa[did];
          if (pr && !feita(pr) && pr.prazo && U.data(pr.prazo) < hj) { var dd = U.dif(U.data(pr.prazo), hj); if (dd > par.dias_bloqueio) out.push(al('bloqueio', 'alta', p, t, 'A predecessora "' + pr.texto + '" está atrasada há ' + dd + ' dias e bloqueia "' + t.texto + '".', dd)); }
        });
        if (ativa && !(t.responsaveis || []).length && t.prazo && U.dif(hj, U.data(t.prazo)) <= 7) out.push(al('sem_responsavel', 'media', p, t, '"' + t.texto + '" vence em até 7 dias e não tem responsável.', 0));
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
  NFD.copiar = function (txt) { try { navigator.clipboard.writeText(txt); msg('Copiado.'); } catch (e) { msg('Não foi possível copiar.', true); } };
  NFD.projetoNome = function (id) { for (var i = 0; i < S.ctx.projetos.length; i++) if (S.ctx.projetos[i].id === id) return S.ctx.projetos[i].nome; return ''; };
  NFD.projeto = function (id) { for (var i = 0; i < S.ctx.projetos.length; i++) if (S.ctx.projetos[i].id === id) return S.ctx.projetos[i]; return null; };

  /* ---------- cartão na tela inicial (só para quem participa de um espaço) ---------- */
  function injetarCartao() {
    var linha = document.querySelector('.home-ambientes');
    if (!linha || document.getElementById('homeDiagnostico')) return;
    cartao = document.createElement('button');
    cartao.type = 'button';
    cartao.id = 'homeDiagnostico';
    cartao.className = 'home-ambiente diagnostico';
    cartao.hidden = true;
    cartao.setAttribute('data-home-diag', '1');
    cartao.innerHTML = '<span class="home-amb-icone"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6z"/><path d="M12 8v5"/><path d="M12 16.2v.3"/></svg></span><span class="home-amb-texto"><small>AMBIENTE</small><strong>Diagnóstico de riscos</strong><span>Antes e depois do evento, com as tarefas</span></span><span class="home-amb-seta">›</span>';
    cartao.addEventListener('click', abrir);
    linha.appendChild(cartao);
    cartao.hidden = !S.espacos.length;
    linha.classList.toggle('nf-com-diag', S.espacos.length > 0);
  }
  async function verificarAcesso() {
    injetarCartao();
    if (typeof tokenAtual !== 'function' || !tokenAtual()) { if (cartao) cartao.hidden = true; return; }
    try {
      var r = await apiBruta('', 'GET');
      S.espacos = (r.j && r.j.ok && r.j.espacos) || [];
    } catch (e) { return; }
    var linha = document.querySelector('.home-ambientes');
    if (cartao) cartao.hidden = !S.espacos.length;
    if (linha) linha.classList.toggle('nf-com-diag', S.espacos.length > 0);
  }
  NFD.verificarAcesso = verificarAcesso;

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
    voltar.appendChild(h('span', null, 'Início'));
    voltar.addEventListener('click', fechar);
    var tit = h('div', 'nf-dg-tit');
    tit.appendChild(h('small', null, 'DIAGNÓSTICO DE RISCOS E IMPACTOS'));
    tit.appendChild(h('h2', null, 'Prever o que vai furar e aprender com o que furou'));
    selEsp = document.createElement('select');
    selEsp.className = 'nf-dg-sel';
    selEsp.id = 'nfDgEspaco';
    selEsp.setAttribute('aria-label', 'Espaço');
    selEsp.addEventListener('change', function () { S.espacoId = selEsp.value; S.editor = null; S.aba = 'painel'; recarregar(); });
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
  async function abrir() {
    if (!tela) montarTela();
    if (!S.espacos.length) await verificarAcesso();
    if (!S.espacos.length) { msg('O diagnóstico é para quem participa de um projeto compartilhado.', true); return; }
    selEsp.textContent = '';
    S.espacos.forEach(function (e) { var o = h('option', null, (e.tipo === 'projeto' ? 'Projeto: ' : 'Espaço: ') + e.nome); o.value = e.id; selEsp.appendChild(o); });
    if (!S.espacoId || !S.espacos.some(function (e) { return e.id === S.espacoId; })) S.espacoId = S.espacos[0].id;
    selEsp.value = S.espacoId;
    var sobre = document.documentElement.style.getPropertyValue('--on-acento');
    if (sobre) tela.style.setProperty('--on-acento', sobre.trim());
    S.aba = 'painel'; S.editor = null;
    tela.classList.add('nf-aberto');
    document.body.classList.add('nf-dg-aberto');
    document.addEventListener('keydown', aoTeclar);
    await recarregar();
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
    corpo.appendChild(h('div', 'nf-dg-vazio', 'Carregando o diagnóstico do espaço...'));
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
    '.nf-dg-corpo{background:radial-gradient(1200px 400px at 80% -10%,rgba(47,91,255,.07),transparent 60%)}',
    /* hero do painel */
    '.nf-dg-hero{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));margin:0 0 16px}',
    '.nf-dg-hero button{position:relative;text-align:left;border:none;border-radius:22px;padding:22px;color:#fff;overflow:hidden;min-height:132px;box-shadow:0 14px 34px rgba(0,0,0,.22)}',
    '.nf-dg-hero button::after{content:"";position:absolute;right:-40px;top:-40px;width:170px;height:170px;border-radius:50%;background:rgba(255,255,255,.12)}',
    '.nf-dg-hero .nf-a{background:linear-gradient(135deg,#E5742F,#C2410C)}',
    '.nf-dg-hero .nf-d{background:linear-gradient(135deg,#4F46E5,#2F5BFF)}',
    '.nf-dg-hero b{display:block;font-size:19px;margin:10px 0 4px}',
    '.nf-dg-hero span.nf-sub{font-size:13px;opacity:.92;line-height:1.45;display:block;max-width:340px}',
    '.nf-dg-hero .nf-dg-ico svg{width:30px;height:30px}',
    '.nf-dg-kpis{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin:0 0 6px}',
    '.nf-dg-kpi{padding:14px 16px;border-radius:16px;border:1px solid var(--borda,#E2E5F0);background:var(--card,#fff)}',
    '.nf-dg-kpi small{display:block;font-size:11px;font-weight:700;opacity:.65}',
    '.nf-dg-kpi b{font-size:26px;line-height:1.2}',
    '.nf-dg-cols{display:grid;gap:18px;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr)}',
    '@media (max-width:980px){.nf-dg-cols{grid-template-columns:1fr}}',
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
    '.nf-dg-larga button:not(.nf-v-btn):not(.nf-prim){color:inherit;font:inherit}',
    '.nf-dg-larga .nf-dg-btn.nf-prim,.nf-dg-larga .nf-dg-sits button.nf-sel{color:var(--on-acento,#fff)}',
    '.nf-dg-larga .nf-dg-btn{font-size:13px;font-weight:700}',
    '.nf-dg-sits{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px}',
    '.nf-dg-sits button{padding:9px 14px;border-radius:999px;border:1px solid var(--borda,#DDDDE8);background:transparent;font-size:13px;font-weight:600;text-align:left}',
    '.nf-dg-sits button.nf-sel{background:var(--azul,#2F5BFF);color:var(--on-acento,#fff);border-color:transparent}',
    '.nf-dg-ferrs{grid-template-columns:repeat(auto-fit,minmax(290px,1fr))}',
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
    '.nf-dg-alerta-reg{display:flex;align-items:center;gap:12px}',
    '@media print{.nf-dg-gaveta,.nf-dg-ia-painel{display:none}}'
  ].join('\n');
  document.head.appendChild(estilo2);

  /* ---------- painel ---------- */
  function tileHero(cls, icone, titulo, sub, fn, extra) {
    var b = h('button', cls); b.type = 'button'; b.appendChild(ico(icone)); b.appendChild(h('b', null, titulo)); b.appendChild(h('span', 'nf-sub', sub));
    b.addEventListener('click', fn); if (extra) b.setAttribute(extra[0], extra[1]); return b;
  }
  function renderPainel() {
    var rs = S.ctx.registros, ts = S.ctx.tarefas;
    var rasc = rs.filter(function (r) { return r.estado !== 'concluido'; }).length, conc = rs.length - rasc;
    var abertas = ts.filter(function (t) { return t.status !== 'feita'; });
    var atras = abertas.filter(function (t) { return t.prazo && U.data(t.prazo) < hoje(); }).length;
    var hero = h('div', 'nf-dg-hero');
    hero.appendChild(tileHero('nf-a', 'antes', 'Antes do evento', 'Prever o que pode furar: registro de riscos com IA e simulação do prazo.', function () { abrirNovo({ tipo: 'preditivo' }); }, ['data-hero', 'preditivo']));
    hero.appendChild(tileHero('nf-d', 'depois', 'Depois do evento', 'Entender por que aconteceu: 5 Porquês, Ishikawa e árvore de falhas.', function () { abrirNovo({ tipo: 'evento' }); }, ['data-hero', 'evento']));
    corpo.appendChild(hero);
    var k = h('div', 'nf-dg-kpis');
    [['Concluídos', conc], ['Em rascunho', rasc], ['Tarefas abertas', abertas.length], ['Atrasadas', atras]].forEach(function (c) { var d = h('div', 'nf-dg-kpi'); d.appendChild(h('small', null, c[0])); d.appendChild(h('b', null, String(c[1]))); k.appendChild(d); });
    corpo.appendChild(k);
    var colunas = h('div', 'nf-dg-cols'); corpo.appendChild(colunas);
    var esq = h('div'), dir = h('div'); colunas.appendChild(esq); colunas.appendChild(dir);

    var s2 = h('div', 'nf-dg-secao'); s2.appendChild(h('h3', null, 'Alertas de agora')); s2.appendChild(h('span', 'nf-dg-sub', 'lidos dos projetos do espaço')); esq.appendChild(s2);
    var alertas = NFD.regras().slice(0, 7);
    if (!alertas.length) esq.appendChild(h('div', 'nf-dg-vazio', S.ctx.projetos.length ? 'Nenhum alerta com os dados de hoje. O histórico de prazos passa a ser anotado a partir de agora e deixa os alertas mais precisos com o tempo.' : 'Este espaço ainda não tem projetos com tarefas para analisar.'));
    var ul = h('div', 'nf-dg-lista');
    alertas.forEach(function (a) {
      var it = h('div', 'nf-dg-item'); it.style.setProperty('--c', NFD.sevCor(a.sev)); it.setAttribute('data-alerta', a.id);
      var t = h('div', 'nf-t'); t.appendChild(h('b', null, NFD.REGRAS[a.regra])); var sm = h('small', null, a.projeto_nome + ' · ' + a.texto); sm.style.whiteSpace = 'normal'; t.appendChild(sm);
      var pas = NFD.blocoPassado(a.texto, a.regra === 'sobrecarga' || a.regra === 'sem_responsavel' ? 'capacidade' : (a.regra === 'bloqueio' ? 'dependencia' : (a.regra === 'retrabalho' ? 'qualidade' : 'estimativa')));
      if (pas) { pas.style.margin = '6px 0 0'; t.appendChild(pas); }
      it.appendChild(t);
      var bt = h('div'); bt.style.cssText = 'display:flex;flex-direction:column;gap:6px';
      bt.appendChild(NFD.btn('Registrar risco', 'nf-peq', function () { abrirNovo({ tipo: 'preditivo', ferramenta: 'riscos_ia', titulo: NFD.REGRAS[a.regra] + ': ' + (a.tarefa_titulo || a.projeto_nome), projeto_id: a.projeto_id, opts: { risco: { titulo: a.texto, categoria: a.regra === 'sobrecarga' || a.regra === 'sem_responsavel' ? 'capacidade' : (a.regra === 'bloqueio' ? 'dependencia' : (a.regra === 'retrabalho' ? 'qualidade' : 'estimativa')) } } }); }));
      bt.appendChild(NFD.btn('Investigar causas', 'nf-peq', function () { abrirNovo({ tipo: 'evento', ferramenta: 'porques', titulo: NFD.REGRAS[a.regra] + ': ' + (a.tarefa_titulo || a.projeto_nome), projeto_id: a.projeto_id, opts: { gatilho: { texto: a.texto, ref: a.projeto_id + ':' + a.tarefa_id } } }); }));
      it.appendChild(bt); ul.appendChild(it);
    });
    esq.appendChild(ul);

    var s3 = h('div', 'nf-dg-secao'); s3.appendChild(h('h3', null, 'Padrões que se repetem')); dir.appendChild(s3);
    var cont = {};
    rs.forEach(function (r) { if (r.tipo !== 'evento' || r.estado !== 'concluido') return; ((r.dados && r.dados.causas) || []).forEach(function (c) { if (!c || !(c.evidencias || []).length) return; var k2 = NFD.normCat(c.categoria); (cont[k2] = cont[k2] || { casos: {}, dias: 0, n: 0 }); cont[k2].n++; cont[k2].dias += Number(c.peso_dias) || 0; cont[k2].casos[r.id] = 1; }); });
    var pad = Object.keys(cont).filter(function (c) { return Object.keys(cont[c].casos).length >= 2; }).sort(function (a, b) { return cont[b].dias - cont[a].dias; });
    if (!pad.length) dir.appendChild(h('div', 'nf-dg-vazio', 'Ainda não há uma categoria de causa que apareça em 2 ou mais diagnósticos concluídos. Os padrões aparecem aqui conforme vocês concluem diagnósticos.'));
    pad.forEach(function (c) {
      var it = h('div', 'nf-dg-item'); it.style.setProperty('--c', NFD.catCor[c] || '#7C4DFF'); it.style.marginBottom = '8px';
      var t = h('div', 'nf-t'); t.appendChild(h('b', null, NFD.catNome(c))); t.appendChild(h('small', null, 'Em ' + Object.keys(cont[c].casos).length + ' diagnósticos · ' + cont[c].n + ' causas com evidência · ' + cont[c].dias + ' dias de atraso')); it.appendChild(t); dir.appendChild(it);
    });
    var s4 = h('div', 'nf-dg-secao'); s4.appendChild(h('h3', null, 'Relatório do espaço')); dir.appendChild(s4);
    dir.appendChild(h('div', 'nf-dg-sub', 'Um documento com os alertas, os padrões e todos os diagnósticos concluídos, com os desenhos e as tarefas.'));
    var br = NFD.btn('Gerar relatório do espaço', 'nf-prim', function () { if (NFD.relatorioEspaco) NFD.relatorioEspaco(); else msg('O relatório ainda não está instalado.', true); }); br.style.marginTop = '8px'; br.setAttribute('data-acao', 'relatorio-espaco'); dir.appendChild(br);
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
      var linha = h('div'); linha.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap'; linha.appendChild(h('span', 'nf-dg-chip', r.estado === 'concluido' ? 'Concluído' : 'Rascunho')); var cs = h('span', 'nf-dg-chip'); cs.style.setProperty('--c', NFD.sevCor(r.severidade)); cs.appendChild(document.createElement('i')); cs.appendChild(document.createTextNode('Severidade ' + r.severidade)); linha.appendChild(cs); b.appendChild(linha);
      if (ts.length) { var bar = h('div', 'nf-dg-barra'); var i = document.createElement('i'); i.style.width = Math.round(fe / ts.length * 100) + '%'; bar.appendChild(i); b.appendChild(bar); b.appendChild(h('small', null, fe + ' de ' + ts.length + ' tarefas feitas')); }
      b.addEventListener('click', function () { abrirRegistro(r); });
      box.appendChild(b);
    });
    corpo.appendChild(box);
  }

  /* ---------- novo diagnóstico: escolha guiada ---------- */
  var SITUACOES = {
    preditivo: [['riscos_ia', 'Quero um registro de riscos já montado, com plano de mitigação'], ['montecarlo', 'Preciso saber a chance de cumprir o prazo e onde proteger o cronograma']],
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
        var g = h('div', 'nf-dg-hero');
        g.appendChild(tileHero('nf-a', 'antes', 'Antes do evento', 'Prever o que pode furar.', function () { est.tipo = 'preditivo'; pintar(); }, ['data-tipo', 'preditivo']));
        g.appendChild(tileHero('nf-d', 'depois', 'Depois do evento', 'Entender por que aconteceu.', function () { est.tipo = 'evento'; pintar(); }, ['data-tipo', 'evento']));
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
        var opP = [['', 'Todo o espaço']]; S.ctx.projetos.forEach(function (p) { opP.push([p.id, p.nome]); });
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
    fim.appendChild(ex); barra.appendChild(fim); corpo.appendChild(barra);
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
    folha.appendChild(h('p', 'nf-dg-sub', 'As tarefas ficam na aba Tarefas deste ambiente, ligadas ao diagnóstico. Elas não entram nos projetos.'));
    var linhas = [], box = h('div', 'nf-dg-lista');
    function add(s) {
      var li = h('div', 'nf-dg-item'); li.style.alignItems = 'flex-start'; li.setAttribute('data-linha', '1');
      var ck = document.createElement('input'); ck.type = 'checkbox'; ck.checked = true; ck.setAttribute('aria-label', 'Criar esta tarefa');
      var col = h('div', 'nf-t'); col.style.minWidth = '0';
      var tt = NFD.inp('text', s.titulo, 'Título da tarefa', 200); tt.setAttribute('aria-label', 'Título da tarefa');
      var l2 = h('div', 'nf-dg-linha'); l2.style.marginTop = '6px';
      var opR = [['', 'Sem responsável']]; S.ctx.membros.forEach(function (m) { opR.push([m.id, m.nome]); });
      var rs = NFD.sel(opR, s.responsavel_id || ''); rs.setAttribute('aria-label', 'Responsável');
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
      fundo.remove(); msg(r.j.criadas + (r.j.criadas === 1 ? ' tarefa criada' : ' tarefas criadas') + '. Veja na aba Tarefas.');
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
    sec.appendChild(fil);
    corpo.appendChild(sec);
    corpo.appendChild(h('div', 'nf-dg-info', 'Estas tarefas nascem dos diagnósticos concluídos e ficam só aqui, separadas dos projetos. Para criar mais, abra um diagnóstico concluído e use "Gerar tarefas".'));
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
        c.appendChild(h('small', null, (t.responsavel_id ? nomeMembro(t.responsavel_id) || 'Responsável' : 'Sem responsável') + (t.prazo ? ' · prazo ' + fmtData(t.prazo) + (atras ? ' (atrasada)' : '') : '')));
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
    var l = h('div', 'nf-dg-linha'); l.appendChild(NFD.campo('Responsável', rs)); l.appendChild(NFD.campo('Prazo', pz)); folha.appendChild(l);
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

  /* ---------- início ---------- */
  injetarCartao();
  setTimeout(verificarAcesso, 1500);
  window.addEventListener('focus', function () { verificarAcesso(); });
  new MutationObserver(function () { if (!document.getElementById('homeDiagnostico')) injetarCartao(); }).observe(document.body, { childList: true, subtree: true });
  window.NowFindDiagnostico = { abrir: abrir, fechar: fechar };
})();
/* ===== AJUSTES 50 - FIM ===== */
/* ===== AJUSTES 51 - DIAGNÓSTICO: AS 5 FERRAMENTAS (canvas visual) ===== */
(function () {
  if (!window.NFD || NFD.ferrOk) return;
  NFD.ferrOk = true;
  var U = NFD.U, h = U.h, S = NFD.S, ex = NFD.ex, quebra = NFD.quebra, txt = NFD.txt, CC = NFD.catCor;
  var DES = NFD.desenhos = {};
  function novoId(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function sa(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  function hoje() { return U.hoje(); }
  function fmt(d) { return U.pad(d.getDate()) + '/' + U.pad(d.getMonth() + 1) + '/' + d.getFullYear(); }
  function somaDias(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function curto(t, n) { t = String(t || ''); return t.length > n ? t.slice(0, n - 1) + '…' : t; }
  var INK = '#1B1F3A', SUAVE = '#6B7194';
  function doc(w, hh, inner) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + hh + '" width="' + w + '" height="' + hh + '" font-family="Inter,Segoe UI,Arial,sans-serif"><rect width="' + w + '" height="' + hh + '" fill="#F7F8FC"/>' + inner + '</svg>';
  }
  function seta(x1, y1, x2, y2, cor) {
    return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + (y2 - 7) + '" stroke="' + cor + '" stroke-width="2.5"/><polygon points="' + (x2 - 7) + ',' + (y2 - 8) + ' ' + (x2 + 7) + ',' + (y2 - 8) + ' ' + x2 + ',' + y2 + '" fill="' + cor + '"/>';
  }
  function causasDe(lista) {
    return lista.filter(function (c) { return String(c.texto || '').trim(); }).map(function (c, i) {
      return { id: c.id, texto: String(c.texto).trim(), categoria: NFD.normCat(c.categoria), nivel: c.nivel || (i + 1), evidencias: (c.evidencias || []).map(function (e) { return { id: e.id, tipo: e.tipo, resumo: e.resumo, ref: e.ref || '' }; }), peso_dias: Math.max(0, Math.min(999, Number(c.peso_dias) || 0)), opiniao: !(c.evidencias || []).length };
    });
  }
  /* liga o clique (e Enter) aos elementos do desenho */
  function ativar(raiz, seletor, fn) {
    raiz.querySelectorAll(seletor).forEach(function (el) {
      el.setAttribute('tabindex', '0'); el.setAttribute('role', 'button');
      el.addEventListener('click', function (e) { e.stopPropagation(); fn(el, e); });
      el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(el, e); } });
    });
  }
  function papel(svgTxt) {
    var p = h('div', 'nf-dg-papel'); p.innerHTML = svgTxt;
    var s = p.firstChild, m = /viewBox="0 0 (\d+(?:\.\d+)?)/.exec(svgTxt);
    if (s && m) { s.style.width = '100%'; s.style.maxWidth = m[1] + 'px'; s.style.height = 'auto'; }
    return p;
  }
  function barraFerr(box) { var b = h('div', 'nf-dg-tools'); box.appendChild(b); return b; }
  function seg(opcoes, valor, fn) {
    var s = h('div', 'nf-dg-seg');
    opcoes.forEach(function (o) { var b = h('button', o[0] === valor ? 'nf-sel' : '', o[1]); b.type = 'button'; b.setAttribute('data-seg', o[0]); b.addEventListener('click', function () { fn(o[0]); }); s.appendChild(b); });
    return s;
  }
  function campoTexto(rotulo, valor, aoMudar, linhas, max) {
    var el = linhas ? document.createElement('textarea') : NFD.inp('text', valor, '', max || 200);
    if (linhas) { el.className = 'nf-dg-in'; el.value = valor || ''; el.style.minHeight = (linhas * 24) + 'px'; }
    el.setAttribute('aria-label', rotulo);
    el.addEventListener('input', function () { aoMudar(el.value, false); }); el.addEventListener('change', function () { aoMudar(el.value, true); });
    return NFD.campo(rotulo, el);
  }
  function avisoPessoa(box, st, texto) {
    box.textContent = '';
    var p = NFD.achaPessoa(texto);
    if (p) { var e = h('div', 'nf-dg-erro', 'O texto cita "' + p + '". Descreva a condição (capacidade, clareza de papel, fluxo de decisão, prazo, informação), não a pessoa.'); box.appendChild(e); }
    return !!p;
  }
  function botaoImagem(st, getSvg, nome) {
    var b = NFD.btn('Baixar imagem', 'nf-peq', function () { NFD.baixarImagem(getSvg(), nome); }); b.setAttribute('data-acao', 'baixar-imagem'); b.setAttribute('data-ro-ok', '1'); return b;
  }
  function categoriaSel(valor, aoMudar, rot) {
    var s = NFD.sel(NFD.CATS.map(function (c) { return [c[0], rot ? rot(c[0]) : c[1]]; }), NFD.normCat(valor)); s.setAttribute('aria-label', 'Categoria'); s.addEventListener('change', function () { aoMudar(s.value); }); return s;
  }

  /* ======================================================================
     5 PORQUÊS
     ====================================================================== */
  DES.porques = function (d, opc) {
    opc = opc || {};
    var W = 860, X = 120, CW = 640, y = 24, partes = [], niveis = d.niveis || [];
    var g = d.gatilho || { texto: '' };
    var l0 = quebra(g.texto || (opc.edit ? 'Clique para descrever o sintoma' : '(sem sintoma descrito)'), 66, 3), h0 = 40 + l0.length * 17;
    partes.push('<g data-click="1" data-sintoma="1"><rect x="' + X + '" y="' + y + '" width="' + CW + '" height="' + h0 + '" rx="16" fill="#FDECEC" stroke="#E5202E" stroke-width="2"/><text x="' + (X + 18) + '" y="' + (y + 20) + '" font-size="10.5" font-weight="800" letter-spacing="1" fill="#C11B27">SINTOMA</text>' + txt(X + CW / 2, y + 30 + l0.length * 8.5 + 6, l0, { 'font-size': 13.5, 'line-height': 17 }) + '</g>');
    var yAtual = y + h0, ultimo = null;
    niveis.forEach(function (n, i) {
      var tem = (n.evidencias || []).length, cor = CC[NFD.normCat(n.categoria)] || '#0E9AA7';
      var ls = quebra(n.texto || (opc.edit ? 'Clique para escrever o porquê' : '(vazio)'), 66, 3), hh = 68 + ls.length * 17;
      partes.push(seta(X + CW / 2, yAtual, X + CW / 2, yAtual + 40, SUAVE));
      var ty = yAtual + 40;
      partes.push('<g data-click="1" data-nivel="' + (i + 1) + '"><rect x="' + X + '" y="' + ty + '" width="' + CW + '" height="' + hh + '" rx="16" fill="#fff" stroke="' + cor + '" stroke-width="2.5"' + (tem ? '' : ' stroke-dasharray="7 5"') + '/>' +
        '<rect x="' + X + '" y="' + ty + '" width="8" height="' + hh + '" rx="4" fill="' + cor + '"/>' +
        '<circle cx="' + (X - 42) + '" cy="' + (ty + hh / 2) + '" r="20" fill="' + cor + '"/><text x="' + (X - 42) + '" y="' + (ty + hh / 2 + 6) + '" text-anchor="middle" font-size="18" font-weight="800" fill="#fff">' + (i + 1) + '</text>' +
        '<text x="' + (X + 22) + '" y="' + (ty + 20) + '" font-size="10.5" font-weight="800" letter-spacing="1" fill="' + cor + '">POR QUÊ? · ' + ex(NFD.catNome(NFD.normCat(n.categoria)).toUpperCase()) + '</text>' +
        txt(X + CW / 2 + 6, ty + 32 + ls.length * 8.5 + 6, ls, { 'font-size': 13.5, 'line-height': 17 }) +
        '<text x="' + (X + CW - 16) + '" y="' + (ty + hh - 12) + '" text-anchor="end" font-size="11.5" font-weight="700" fill="' + (tem ? '#1B8F5A' : '#D98200') + '">' + (tem ? n.evidencias.length + ' evidência' + (n.evidencias.length > 1 ? 's' : '') + ' ligada' + (n.evidencias.length > 1 ? 's' : '') : 'opinião (sem evidência)') + (n.peso_dias ? '  ·  ' + n.peso_dias + ' dias' : '') + '</text></g>');
      yAtual = ty + hh; ultimo = { n: n, y: ty, hh: hh, tem: tem };
    });
    if (d.encerrada && ultimo && ultimo.tem) {
      partes.push(seta(X + CW / 2, yAtual, X + CW / 2, yAtual + 34, '#1B8F5A'));
      var ry = yAtual + 34;
      partes.push('<g data-raiz="1"><rect x="' + X + '" y="' + ry + '" width="' + CW + '" height="54" rx="16" fill="#1B8F5A"/><text x="' + (X + CW / 2) + '" y="' + (ry + 24) + '" text-anchor="middle" font-size="10.5" font-weight="800" letter-spacing="1.5" fill="#CFF3E0">CAUSA RAIZ</text>' + txt(X + CW / 2, ry + 40, quebra(ultimo.n.texto, 72, 1), { 'font-size': 13, fill: '#fff', 'font-weight': 700 }) + '</g>');
      yAtual = ry + 54;
    } else if (opc.edit && niveis.length < 5) {
      partes.push(seta(X + CW / 2, yAtual, X + CW / 2, yAtual + 34, '#B8BED6'));
      var ay = yAtual + 34;
      partes.push('<g data-click="1" data-add="1"><rect x="' + (X + CW / 2 - 120) + '" y="' + ay + '" width="240" height="42" rx="21" fill="none" stroke="#9AA3C4" stroke-width="2" stroke-dasharray="6 5"/><text x="' + (X + CW / 2) + '" y="' + (ay + 26) + '" text-anchor="middle" font-size="13" font-weight="700" fill="#6B7194">+ ' + (niveis.length ? 'próximo porquê' : 'primeiro porquê') + '</text></g>');
      yAtual = ay + 42;
    }
    var H = yAtual + 28;
    return { svg: doc(W, H, partes.join('')), w: W, h: H };
  };
  NFD.registrar({
    id: 'porques', tipo: 'evento', nome: '5 Porquês com evidência', origem: 'Cadeia de causas, cada elo ligado a um fato real',
    resumo: 'Parte do sintoma e pergunta "por quê?" até chegar a uma condição do trabalho. Cada elo aponta para um fato real (mudança de prazo, bloqueio, atraso) ou fica marcado como opinião.',
    usar: ['Foi uma tarefa ou um fato específico', 'A causa parece seguir uma cadeia', 'Quer uma análise rápida e fácil de explicar'],
    evitar: ['Vários fatores atuaram ao mesmo tempo (use Ishikawa)', 'Você quer culpar alguém: aqui a análise para em condições'],
    precisa: 'O sintoma e evidências. O app oferece as que já conhece: atrasos, prazos alterados, retrabalho, bloqueios e lacunas.',
    ia: 'A cada elo, critica se a causa repete o nível anterior ou parou no sintoma, e sugere onde procurar evidência.',
    dica: 'Toque no sintoma e em cada "por quê" para escrever e ligar evidências reais. Máximo de 5 níveis. Sem evidência, o elo vira opinião e não conta para concluir. Quando o último nível tiver evidência, encerre a cadeia.',
    vazio: function (o) { return { gatilho: o && o.gatilho ? { texto: o.gatilho.texto, ref: o.gatilho.ref || '' } : { texto: '', ref: '' }, niveis: [], encerrada: false, causas: [] }; },
    render: function (box, st) {
      var d = st.dados; d.niveis = d.niveis || []; d.gatilho = d.gatilho || { texto: '', ref: '' };
      var ro = st.readonly, banco = st.banco();
      function sync() { d.causas = causasDe(d.niveis.map(function (n, i) { return Object.assign({}, n, { nivel: i + 1 }); })); }
      function invalidos(i) {
        var n = d.niveis[i], t = sa(n.texto), p = [];
        if (i > 0 && t && (t === sa(d.niveis[i - 1].texto) || NFD.similar(n.texto, d.niveis[i - 1].texto) >= 0.85)) p.push('rep');
        if (t && NFD.achaPessoa(n.texto)) p.push('pessoa');
        return p;
      }
      function podeEncerrar() { var u = d.niveis[d.niveis.length - 1]; return !!(u && u.texto.trim() && (u.evidencias || []).length && !d.niveis.some(function (x, i) { return invalidos(i).length; })); }
      var tools = barraFerr(box), cv = h('div'); box.appendChild(cv);
      var bAdd = NFD.btn('+ Próximo porquê', 'nf-prim nf-peq', function () { if (d.niveis.length >= 5) return; d.niveis.push({ id: novoId('pq'), texto: '', categoria: 'processo', evidencias: [], peso_dias: 0 }); d.encerrada = false; sync(); st.mudou(); pintar(); abrirNivel(d.niveis.length - 1); });
      bAdd.setAttribute('data-acao', 'proximo-porque'); tools.appendChild(bAdd);
      var bEnc = NFD.btn('Encerrar cadeia', 'nf-peq', function () { d.encerrada = true; st.mudou(); pintar(); st.etapa('cadeia encerrada'); }); bEnc.setAttribute('data-acao', 'encerrar-cadeia'); tools.appendChild(bEnc);
      var bTx = NFD.btn('Ver em texto', 'nf-peq', function () { abrirTexto(); }); bTx.setAttribute('data-ro-ok', '1'); bTx.setAttribute('data-acao', 'texto-corrido'); tools.appendChild(bTx);
      var fim = h('span', 'nf-fim'); fim.appendChild(botaoImagem(st, function () { return DES.porques(d, {}).svg; }, 'cinco-porques')); tools.appendChild(fim);
      function pintar() {
        sync(); bAdd.disabled = d.niveis.length >= 5 || !(!d.niveis.length || (d.niveis[d.niveis.length - 1].texto.trim() && !invalidos(d.niveis.length - 1).length)); bEnc.disabled = !podeEncerrar() || !!d.encerrada; bEnc.textContent = d.encerrada ? 'Cadeia encerrada' : 'Encerrar cadeia';
        cv.textContent = ''; var r = DES.porques(d, { edit: !ro }); var p = papel(r.svg); cv.appendChild(p);
        ativar(p, '[data-sintoma]', function () { abrirSintoma(); });
        ativar(p, '[data-nivel]', function (el) { abrirNivel(Number(el.getAttribute('data-nivel')) - 1); });
        ativar(p, '[data-add]', function () { bAdd.click(); });
        d.niveis.forEach(function (n, i) { var inv = invalidos(i); if (inv.length) { var g = p.querySelector('[data-nivel="' + (i + 1) + '"] rect'); if (g) g.setAttribute('stroke', '#E5202E'); } });
        p.querySelectorAll('[data-nivel]').forEach(function (g, i) { if (invalidos(i).indexOf('rep') >= 0) g.setAttribute('data-invalido', 'rep'); if (invalidos(i).indexOf('pessoa') >= 0) g.setAttribute('data-invalido', 'pessoa'); });
      }
      function abrirSintoma() {
        var c = h('div'); var av = h('div');
        c.appendChild(campoTexto('Sintoma (o que aconteceu)', d.gatilho.texto, function (v, fimEd) { d.gatilho.texto = v; st.mudou(); if (fimEd) pintar(); }, 4));
        var opT = [['', 'Ligar a uma tarefa (opcional)']]; var pj = NFD.projeto(st.reg.projeto_id); (pj ? [pj] : S.ctx.projetos).forEach(function (p) { p.tarefas.forEach(function (t) { opT.push([p.id + ':' + t.id, t.texto.slice(0, 70)]); }); });
        var sl = NFD.sel(opT.slice(0, 200), d.gatilho.ref || ''); sl.setAttribute('aria-label', 'Tarefa do sintoma'); sl.addEventListener('change', function () { d.gatilho.ref = sl.value; st.mudou(); }); c.appendChild(NFD.campo('Tarefa ligada', sl)); c.appendChild(av);
        st.gaveta('Sintoma', c); if (ro) travarGav();
      }
      function travarGav() { var g = document.getElementById('nfDgGaveta'); if (g) g.querySelectorAll('input,select,textarea,button').forEach(function (x) { if (!x.hasAttribute('data-ro-ok') && x.getAttribute('data-acao') !== 'fechar-gaveta') x.disabled = true; }); }
      function abrirNivel(i) {
        var n = d.niveis[i]; if (!n) return; n.evidencias = n.evidencias || [];
        var c = h('div'), av = h('div');
        var ta = campoTexto('Por quê? (nível ' + (i + 1) + ')', n.texto, function (v, fimEd) { n.texto = v; d.encerrada = false; sync(); st.mudou(); mostrarAv(); if (fimEd) { pintar(); st.etapa('porquê do nível ' + (i + 1)); } }, 4);
        c.appendChild(ta); c.appendChild(av);
        function mostrarAv() {
          av.textContent = ''; var inv = invalidos(i);
          if (inv.indexOf('rep') >= 0) av.appendChild(h('div', 'nf-dg-erro', 'Isso repete o nível anterior. Qual condição permitiu que isso acontecesse?'));
          if (inv.indexOf('pessoa') >= 0) av.appendChild(h('div', 'nf-dg-erro', 'O texto cita uma pessoa. Descreva a condição: capacidade, clareza de papel, fluxo de decisão, prazo ou informação.'));
          if (n.texto && sa(n.texto) === sa(d.gatilho.texto)) av.appendChild(h('div', 'nf-dg-aviso', 'Esta resposta é igual ao sintoma: a análise parou no sintoma.'));
        }
        mostrarAv();
        var l = h('div', 'nf-dg-linha');
        l.appendChild(NFD.campo('Categoria da causa', categoriaSel(n.categoria, function (v) { n.categoria = v; sync(); st.mudou(); pintar(); })));
        var pd = NFD.inp('number', n.peso_dias || 0); pd.min = 0; pd.max = 999; pd.setAttribute('aria-label', 'Dias de atraso atribuídos'); pd.addEventListener('change', function () { n.peso_dias = Math.max(0, Number(pd.value) || 0); sync(); st.mudou(); pintar(); });
        l.appendChild(NFD.campo('Dias de atraso atribuídos', pd)); c.appendChild(l);
        var ev = h('div', 'nf-dg-campo'); ev.appendChild(h('span', null, 'Evidências reais'));
        ev.appendChild(NFD.pickerEv(banco, n.evidencias, function () { d.encerrada = false; sync(); st.mudou(); pintar(); }, { externas: (d.evidencias_externas = d.evidencias_externas || []) })); c.appendChild(ev);
        var pas = NFD.blocoPassado(n.texto, n.categoria, st.reg.id); if (pas) c.appendChild(pas);
        var rm = NFD.btn('Remover este nível', 'nf-peq nf-perigo', function () { d.niveis.splice(i, 1); d.encerrada = false; sync(); st.mudou(); st.fecharGaveta(); pintar(); }); rm.style.marginTop = '10px'; c.appendChild(rm);
        st.gaveta('Por quê? · nível ' + (i + 1), c); if (ro) travarGav();
      }
      function abrirTexto() {
        var t = d.gatilho.texto + '\n' + d.niveis.map(function (n, i) { return '  '.repeat(i) + '→ Por quê? ' + n.texto + ((n.evidencias || []).length ? '  [evidência: ' + n.evidencias.map(function (e) { return e.resumo; }).join('; ') + ']' : '  [opinião]'); }).join('\n');
        var c = h('div'); var pre = h('pre', null, t); pre.style.cssText = 'white-space:pre-wrap;font:inherit;font-size:13px;margin:0 0 10px'; c.appendChild(pre);
        var cp = NFD.btn('Copiar', 'nf-peq', function () { NFD.copiar(t); }); cp.setAttribute('data-ro-ok', '1'); c.appendChild(cp); st.gaveta('Cadeia em texto corrido', c);
      }
      pintar();
    },
    pronto: function (d) { var n = d.niveis || []; if (!n.length) return { ok: false, motivo: 'Registre ao menos um "por quê".' }; if (!d.encerrada) return { ok: false, motivo: 'Encerre a cadeia (o último nível precisa ter evidência).' }; return { ok: true }; },
    itens: function (d) { return (d.niveis || []).filter(function (x) { return (x.evidencias || []).length && x.texto.trim(); }).slice(-3).reverse().map(function (x) { return { titulo: 'Prevenir: ' + x.texto.slice(0, 120), descricao: 'Ação preventiva sobre a causa registrada. Se a causa já apareceu em outros diagnósticos, atue na classe de falha, não só neste caso.', origem: 'Cadeia de porquês (' + NFD.catNome(NFD.normCat(x.categoria)) + ')' }; }); },
    criticas: function (d) {
      var c = [], n = d.niveis || [];
      if (n.length === 1) c.push('A cadeia tem só 1 nível. A causa sistêmica costuma aparecer em 3 ou mais.');
      if (n.length >= 2 && n.some(function (x) { return x.texto && sa(x.texto) === sa((d.gatilho || {}).texto); })) c.push('Algum nível é igual ao sintoma: a análise parou nele.');
      var sem = n.filter(function (x) { return x.texto && !(x.evidencias || []).length; }).length; if (sem) c.push(sem + ' nível(is) sem evidência: ficam como opinião e não entram nos padrões.');
      return c;
    }
  });

  /* ======================================================================
     ISHIKAWA
     ====================================================================== */
  var PERFIL_B = { estimativa: 'Medida', dependencia: 'Meio ambiente', escopo: 'Material', capacidade: 'Máquina', processo: 'Método', qualidade: 'Mão de obra' };
  var ORDEM_ISH = ['estimativa', 'escopo', 'dependencia', 'capacidade', 'qualidade', 'processo'];
  function rotCat(d, c) { return d.perfil === 'B' ? PERFIL_B[c] : NFD.catNome(c); }
  DES.ishikawa = function (d, titulo, opc) {
    opc = opc || {};
    var fat = d.fatores || [], ROW = 46, NW = 178, NH = 38, W = 1120;
    function dosCat(c) { return fat.filter(function (f) { return NFD.normCat(f.categoria) === c && (f.texto || opc.edit); }); }
    var topN = Math.max(3, Math.max.apply(null, [0, 1, 2].map(function (i) { return dosCat(ORDEM_ISH[i]).length + (opc.edit ? 1 : 0); })));
    var botN = Math.max(3, Math.max.apply(null, [3, 4, 5].map(function (i) { return dosCat(ORDEM_ISH[i]).length + (opc.edit ? 1 : 0); })));
    var spineY = 70 + topN * ROW + 24, H = spineY + 24 + 70 + botN * ROW;
    var xs = [290, 570, 850], partes = [];
    partes.push('<line x1="30" y1="' + spineY + '" x2="' + (W - 232) + '" y2="' + spineY + '" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/><polygon points="' + (W - 232) + ',' + (spineY - 13) + ' ' + (W - 208) + ',' + spineY + ' ' + (W - 232) + ',' + (spineY + 13) + '" fill="' + INK + '"/>');
    ORDEM_ISH.forEach(function (c, i) {
      var top = i < 3, xs1 = xs[i % 3], xt = xs1 - 100, cor = CC[c], lista = dosCat(c);
      var y0 = top ? 52 : H - 52;
      partes.push('<g data-cat-drop="' + c + '"><rect x="' + (xt - 230) + '" y="' + (top ? 0 : spineY + 12) + '" width="' + (260 + 120) + '" height="' + (top ? spineY - 12 : H - spineY - 12) + '" fill="transparent"/></g>');
      partes.push('<line x1="' + xt + '" y1="' + y0 + '" x2="' + xs1 + '" y2="' + spineY + '" stroke="' + cor + '" stroke-width="3.5" stroke-linecap="round"/>');
      partes.push('<g data-click="1" data-cabeca="' + c + '"><rect x="' + (xt - 98) + '" y="' + (top ? 10 : H - 50) + '" width="196" height="40" rx="12" fill="' + cor + '"/>' + txt(xt, (top ? 10 : H - 50) + 20, quebra(rotCat(d, c), 22, 2), { fill: '#fff', 'font-size': 12.5, 'font-weight': 800, 'line-height': 14 }) + '</g>');
      lista.forEach(function (f, k) {
        var ny = top ? 66 + k * ROW : H - 66 - NH - k * ROW, mid = ny + NH / 2, t = top ? (mid - y0) / (spineY - y0) : (y0 - mid) / (y0 - spineY), bx = xt + t * (xs1 - xt), nx = bx - NW - 12, tem = (f.evidencias || []).length;
        var ls = quebra(f.texto || 'Dê um nome', 29, 2);
        partes.push('<line x1="' + (nx + NW) + '" y1="' + mid + '" x2="' + bx + '" y2="' + mid + '" stroke="' + cor + '" stroke-width="2"/>');
        partes.push('<g data-click="1" data-fator="' + f.id + '"><rect x="' + nx + '" y="' + ny + '" width="' + NW + '" height="' + NH + '" rx="9" fill="' + cor + '22" stroke="' + cor + '" stroke-width="1.8"' + (tem ? '' : ' stroke-dasharray="5 4"') + '/><rect x="' + nx + '" y="' + ny + '" width="6" height="' + NH + '" rx="3" fill="' + cor + '"/>' + txt(nx + NW / 2 + 3, mid, ls, { 'font-size': 11.5, 'line-height': 13.5, fill: f.texto ? INK : SUAVE }) + (f.peso_dias ? '<rect x="' + (nx + NW - 30) + '" y="' + (ny - 8) + '" width="34" height="16" rx="8" fill="' + cor + '"/><text x="' + (nx + NW - 13) + '" y="' + (ny + 4) + '" text-anchor="middle" font-size="10" font-weight="800" fill="#fff">' + f.peso_dias + 'd</text>' : '') + '</g>');
      });
      if (opc.edit) {
        var k2 = lista.length, ay = top ? 66 + k2 * ROW : H - 66 - NH - k2 * ROW, amid = ay + NH / 2, t2 = top ? (amid - y0) / (spineY - y0) : (y0 - amid) / (y0 - spineY), abx = xt + t2 * (xs1 - xt);
        partes.push('<g data-click="1" data-add-cat="' + c + '"><rect x="' + (abx - NW - 12) + '" y="' + ay + '" width="' + NW + '" height="' + NH + '" rx="9" fill="none" stroke="' + cor + '" stroke-width="1.6" stroke-dasharray="4 4" opacity=".75"/><text x="' + (abx - NW / 2 - 12) + '" y="' + (amid + 5) + '" text-anchor="middle" font-size="12" font-weight="700" fill="' + cor + '">+ fator</text></g>');
      }
    });
    var pl = quebra(titulo || 'Problema', 22, 4);
    partes.push('<rect x="' + (W - 224) + '" y="' + (spineY - 56) + '" width="204" height="112" rx="18" fill="#1F2547"/><text x="' + (W - 122) + '" y="' + (spineY - 34) + '" text-anchor="middle" font-size="10" font-weight="800" letter-spacing="1.5" fill="#9AA3C4">PROBLEMA</text>' + txt(W - 122, spineY + 8, pl, { fill: '#fff', 'font-size': 13.5, 'font-weight': 700, 'line-height': 17 }));
    return { svg: doc(W, H, partes.join('')), w: W, h: H };
  };
  NFD.registrar({
    id: 'ishikawa', tipo: 'evento', nome: 'Diagrama de Ishikawa', origem: 'Espinha de peixe com 6 categorias de entrega',
    resumo: 'Organiza vários fatores contribuintes em categorias (estimativa, escopo, dependência, capacidade, qualidade, processo) num diagrama colorido. Cada fator precisa de evidência.',
    usar: ['Vários fatores atuaram ao mesmo tempo', 'Severidade média, alta ou crítica', 'Projeto, espaço ou equipe inteira envolvidos'],
    evitar: ['A causa é uma cadeia simples (use 5 Porquês)', 'Há poucas evidências: o diagrama fica vazio'],
    precisa: 'Evidências reais ou externas. Arraste da bandeja para uma categoria ou ligue dentro de cada fator (funciona pelo teclado).',
    ia: 'Aponta categorias que ninguém olhou, fatores sem evidência e hipóteses alternativas para o fator mais pesado.',
    dica: 'Toque em "+ fator" numa categoria para criar um fator, ou abra a bandeja de evidências e arraste uma evidência para a categoria. Toque num fator para nomear, ligar evidências e informar os dias de atraso. Tracejado = sem evidência. Use a visão Lista para navegar pelo teclado.',
    vazio: function () { return { perfil: 'A', fatores: [], causas: [] }; },
    render: function (box, st) {
      var d = st.dados; d.fatores = d.fatores || []; d.perfil = d.perfil || 'A'; var ro = st.readonly, banco = st.banco(), modo = 'visual', bandeja = false;
      function sync() { d.causas = causasDe(d.fatores); }
      var tools = barraFerr(box);
      var cv = h('div'), tray = h('div', 'nf-dg-card'); tray.hidden = true; tray.setAttribute('data-banco', '1'); tray.style.marginBottom = '10px';
      var sg = seg([['A', 'Entrega'], ['B', '6M clássico']], d.perfil, function (v) { d.perfil = v; st.mudou(); st.redesenhar(); });
      var sv = seg([['visual', 'Visual'], ['lista', 'Lista']], modo, function (v) { modo = v; pintar(); atualizarSeg(); });
      function atualizarSeg() { sv.querySelectorAll('button').forEach(function (b) { b.classList.toggle('nf-sel', b.getAttribute('data-seg') === modo); }); }
      tools.appendChild(sg); tools.appendChild(sv);
      var bb = NFD.btn('Bandeja de evidências (' + Math.min(banco.length, 30) + ')', 'nf-peq', function () { bandeja = !bandeja; tray.hidden = !bandeja; }); bb.setAttribute('data-acao', 'bandeja'); bb.setAttribute('data-ro-ok', '1'); tools.appendChild(bb);
      var semEv = h('span', 'nf-dg-chip'); semEv.setAttribute('data-sem-evidencia', '1'); tools.appendChild(semEv);
      var fim = h('span', 'nf-fim'); fim.appendChild(botaoImagem(st, function () { return DES.ishikawa(d, st.reg.titulo, {}).svg; }, 'ishikawa')); tools.appendChild(fim);
      if (d.perfil === 'B') box.appendChild(h('div', 'nf-dg-info', '"Mão de obra" aceita só condições de trabalho: competência necessária, disponibilidade e clareza de papel. Nunca o nome de uma pessoa.'));
      tray.appendChild(h('h4', null, 'Arraste uma evidência para uma categoria'));
      var chips = h('div', 'nf-ev-chips');
      banco.slice(0, 30).forEach(function (e) { var c = h('span', 'nf-ev-chip'); c.draggable = !ro; c.setAttribute('data-ev', e.id); c.appendChild(h('span', null, (NFD.tipoEvNome[e.tipo] || e.tipo) + ': ' + e.resumo)); c.title = e.resumo; c.style.cursor = 'grab'; c.addEventListener('dragstart', function (ev) { ev.dataTransfer.setData('text/plain', e.id); ev.dataTransfer.effectAllowed = 'copy'; }); chips.appendChild(c); });
      if (!banco.length) chips.appendChild(h('span', 'nf-dg-sub', 'Nenhuma evidência real encontrada para este escopo. Adicione uma evidência externa dentro de um fator.'));
      tray.appendChild(chips); box.appendChild(tray); box.appendChild(cv);
      function achar(id) { for (var i = 0; i < banco.length; i++) if (banco[i].id === id) return banco[i]; return null; }
      function novoFator(cat, evId) {
        var f = { id: novoId('fx'), texto: '', categoria: cat, evidencias: [], peso_dias: 0, novo: true }; var e = evId && achar(evId); if (e) f.evidencias.push({ id: e.id, tipo: e.tipo, resumo: e.resumo, ref: e.ref || '' });
        d.fatores.push(f); sync(); st.mudou(); pintar(); abrirFator(f.id);
      }
      function pintar() {
        sync(); cv.textContent = '';
        var n = d.fatores.filter(function (f) { return !(f.evidencias || []).length; }).length; semEv.textContent = n ? n + ' sem evidência' : ''; semEv.hidden = !n;
        if (modo === 'lista') {
          ORDEM_ISH.forEach(function (c) {
            var sec = h('div', 'nf-dg-card'); sec.style.marginBottom = '10px'; sec.setAttribute('data-cat', c); sec.style.borderLeft = '6px solid ' + CC[c];
            var fs = d.fatores.filter(function (f) { return NFD.normCat(f.categoria) === c; });
            sec.appendChild(h('h4', null, rotCat(d, c) + ' · ' + fs.length + ' fator(es) · ' + fs.reduce(function (a, f) { return a + (Number(f.peso_dias) || 0); }, 0) + ' dias'));
            fs.forEach(function (f) { var b = NFD.btn((f.texto || 'Fator sem nome') + ((f.evidencias || []).length ? '' : ' (sem evidência)'), 'nf-peq', function () { abrirFator(f.id); }); b.style.cssText = 'display:block;width:100%;text-align:left;margin:0 0 6px'; b.setAttribute('data-fator-lista', f.id); b.setAttribute('data-ro-ok', '1'); sec.appendChild(b); });
            if (!ro) { var add = NFD.btn('+ Fator', 'nf-peq', function () { novoFator(c); }); add.setAttribute('data-acao', 'add-fator-' + c); sec.appendChild(add); }
            cv.appendChild(sec);
          }); return;
        }
        var r = DES.ishikawa(d, st.reg.titulo, { edit: !ro }); var p = papel(r.svg); cv.appendChild(p); p.firstChild.style.minWidth = '860px';
        ativar(p, '[data-fator]', function (el) { abrirFator(el.getAttribute('data-fator')); });
        ativar(p, '[data-add-cat]', function (el) { novoFator(el.getAttribute('data-add-cat')); });
        ativar(p, '[data-cabeca]', function (el) { if (!ro) novoFator(el.getAttribute('data-cabeca')); });
        if (!ro) p.querySelectorAll('[data-cat-drop]').forEach(function (z) {
          z.addEventListener('dragover', function (e) { e.preventDefault(); z.firstChild.setAttribute('fill', CC[z.getAttribute('data-cat-drop')] + '22'); });
          z.addEventListener('dragleave', function () { z.firstChild.setAttribute('fill', 'transparent'); });
          z.addEventListener('drop', function (e) { e.preventDefault(); z.firstChild.setAttribute('fill', 'transparent'); var id = e.dataTransfer.getData('text/plain'); if (id) novoFator(z.getAttribute('data-cat-drop'), id); });
        });
      }
      function abrirFator(id) {
        var f = d.fatores.filter(function (x) { return x.id === id; })[0]; if (!f) return; f.evidencias = f.evidencias || [];
        var c = h('div'), av = h('div');
        var ta = campoTexto('Fator contribuinte', f.texto, function (v, fimEd) { f.texto = v; f.novo = false; sync(); st.mudou(); avisoPessoa(av, st, v); if (fimEd) { pintar(); st.etapa('fator em ' + rotCat(d, NFD.normCat(f.categoria))); } }, 3); c.appendChild(ta); c.appendChild(av);
        var l = h('div', 'nf-dg-linha');
        l.appendChild(NFD.campo('Categoria', categoriaSel(f.categoria, function (v) { f.categoria = v; sync(); st.mudou(); pintar(); }, function (k) { return rotCat(d, k); })));
        var pd = NFD.inp('number', f.peso_dias || 0); pd.min = 0; pd.setAttribute('aria-label', 'Dias de atraso deste fator'); pd.addEventListener('change', function () { f.peso_dias = Math.max(0, Number(pd.value) || 0); sync(); st.mudou(); pintar(); });
        l.appendChild(NFD.campo('Dias de atraso atribuídos', pd)); c.appendChild(l);
        var ev = h('div', 'nf-dg-campo'); ev.appendChild(h('span', null, 'Evidências reais')); ev.appendChild(NFD.pickerEv(banco, f.evidencias, function () { sync(); st.mudou(); pintar(); }, { externas: (d.evidencias_externas = d.evidencias_externas || []) })); c.appendChild(ev);
        var pas = NFD.blocoPassado(f.texto, f.categoria, st.reg.id); if (pas) c.appendChild(pas);
        var rm = NFD.btn('Remover fator', 'nf-peq nf-perigo', function () { d.fatores = d.fatores.filter(function (x) { return x.id !== id; }); sync(); st.mudou(); st.fecharGaveta(); pintar(); }); rm.style.marginTop = '10px'; c.appendChild(rm);
        st.gaveta('Fator · ' + rotCat(d, NFD.normCat(f.categoria)), c); var g = document.getElementById('nfDgGaveta');
        if (ro && g) g.querySelectorAll('input,select,textarea,button').forEach(function (x) { if (x.getAttribute('data-acao') !== 'fechar-gaveta') x.disabled = true; });
        else { var t0 = g && g.querySelector('textarea'); if (t0 && !f.texto) t0.focus(); }
      }
      pintar();
    },
    pronto: function (d) {
      var f = (d.fatores || []).filter(function (x) { return x.texto && (x.evidencias || []).length; });
      if (!f.length) return { ok: false, motivo: 'Registre ao menos um fator com nome e evidência.' };
      if ((d.fatores || []).some(function (x) { return !x.texto; })) return { ok: false, motivo: 'Há fatores sem nome. Dê um nome ou remova.' };
      return { ok: true };
    },
    itens: function (d) { return (d.fatores || []).filter(function (f) { return f.texto && (f.evidencias || []).length; }).sort(function (a, b) { return (Number(b.peso_dias) || 0) - (Number(a.peso_dias) || 0); }).slice(0, 12).map(function (f) { return { titulo: 'Reduzir: ' + f.texto.slice(0, 120), descricao: 'Fator de ' + NFD.catNome(NFD.normCat(f.categoria)) + (f.peso_dias ? ' (' + f.peso_dias + ' dias de atraso atribuídos).' : '.'), origem: 'Ishikawa · ' + NFD.catNome(NFD.normCat(f.categoria)) }; }); },
    criticas: function (d) {
      var c = [], f = d.fatores || [], usadas = {}; f.forEach(function (x) { if (x.texto) usadas[NFD.normCat(x.categoria)] = 1; });
      if (f.length >= 3 && Object.keys(usadas).length === 1) c.push('Todos os fatores estão em uma categoria. Vale perguntar o que há nas outras cinco.');
      var vazias = NFD.CATS.filter(function (x) { return !usadas[x[0]]; });
      if (f.length >= 2 && vazias.length && vazias.length < 6) c.push('Ninguém olhou: ' + vazias.map(function (x) { return x[1]; }).join(', ') + '.');
      var sem = f.filter(function (x) { return !(x.evidencias || []).length; }).length; if (sem) c.push(sem + ' fator(es) sem evidência.');
      return c;
    }
  });

  /* ======================================================================
     ÁRVORE DE FALHAS
     ====================================================================== */
  function filhos(nos, id) { return nos.filter(function (n) { return n.pai === id; }); }
  function conjuntos(nos, no) {
    var fs = filhos(nos, no.id); if (!fs.length) return [[no.id]];
    var sub = fs.map(function (f) { return conjuntos(nos, f); });
    if (no.porta === 'E') { var r = [[]]; sub.forEach(function (s) { var n = []; r.forEach(function (a) { s.forEach(function (b) { n.push(a.concat(b)); }); }); r = n; }); return r; }
    return [].concat.apply([], sub);
  }
  function minimos(sets) {
    var u = sets.map(function (s) { return s.filter(function (x, i) { return s.indexOf(x) === i; }).sort(); });
    return u.filter(function (s, i) { return !u.some(function (o, j) { return (j !== i && o.length < s.length && o.every(function (x) { return s.indexOf(x) >= 0; })) || (j < i && o.length === s.length && o.join() === s.join()); }); });
  }
  NFD.cortesArvore = function (d) { return minimos(conjuntos(d.nos || [], { id: 'topo', porta: (d.topo || {}).porta || 'OU' })).sort(function (a, b) { return a.length - b.length; }); };
  DES.arvore = function (d, opc) {
    opc = opc || {}; var nos = d.nos || [], NW = 168, NH = 66, HG = 26, LH = 170, M = 40;
    var raiz = { id: 'topo', texto: (d.topo || {}).texto || (opc.edit ? 'Clique para escrever o evento-topo' : '(sem evento-topo)'), porta: (d.topo || {}).porta || 'OU' }, pos = {}, maxY = 0;
    function larg(n) { var fs = filhos(nos, n.id); if (!fs.length) return NW + HG; var s = 0; fs.forEach(function (f) { s += larg(f); }); return Math.max(s, NW + HG); }
    function coloca(n, esq, nivel) { var w = larg(n), fs = filhos(nos, n.id), x = esq + w / 2; pos[n.id] = { x: x, y: M + nivel * LH, nivel: nivel }; maxY = Math.max(maxY, M + nivel * LH); var e = esq; fs.forEach(function (f) { coloca(f, e, nivel + 1); e += larg(f); }); }
    var W = Math.max(larg(raiz) + M * 2, 640); coloca(raiz, M + (W - M * 2 - larg(raiz)) / 2, 0);
    var H = maxY + NH + 90, partes = [];
    function gate(x, y, tipo) {
      var c = tipo === 'E' ? '#5B6B8C' : '#8E5BD9';
      var forma = tipo === 'E' ? '<path d="M -21 16 L -21 -4 Q -21 -22 0 -22 Q 21 -22 21 -4 L 21 16 Z" fill="' + c + '"/>' : '<path d="M -21 16 Q -21 -8 0 -24 Q 21 -8 21 16 Q 0 8 -21 16 Z" fill="' + c + '"/>';
      return '<g transform="translate(' + x + ',' + y + ')">' + forma + '<text x="0" y="8" text-anchor="middle" font-size="11" font-weight="800" fill="#fff">' + (tipo === 'E' ? 'E' : 'OU') + '</text></g>';
    }
    function desenhaNo(n) {
      var p = pos[n.id], fs = filhos(nos, n.id), topo = n.id === 'topo', tem = (n.evidencias || []).length, folha = !fs.length;
      var cor = topo ? '#1F2547' : (CC[NFD.normCat(n.categoria)] || '#2F5BFF'), ls = quebra(n.texto || (opc.edit ? 'Clique para escrever' : '(vazio)'), 23, 3);
      var x0 = p.x - NW / 2, y0 = p.y;
      if (fs.length) {
        var gy = y0 + NH + 40; partes.push('<line x1="' + p.x + '" y1="' + (y0 + NH) + '" x2="' + p.x + '" y2="' + (gy - 22) + '" stroke="#8E96B5" stroke-width="2.2"/>' + gate(p.x, gy, n.porta));
        var by = gy + 36; partes.push('<line x1="' + p.x + '" y1="' + (gy + 16) + '" x2="' + p.x + '" y2="' + by + '" stroke="#8E96B5" stroke-width="2.2"/>');
        var xsf = fs.map(function (f) { return pos[f.id].x; }); partes.push('<line x1="' + Math.min.apply(null, xsf) + '" y1="' + by + '" x2="' + Math.max.apply(null, xsf) + '" y2="' + by + '" stroke="#8E96B5" stroke-width="2.2"/>');
        fs.forEach(function (f) { partes.push('<line x1="' + pos[f.id].x + '" y1="' + by + '" x2="' + pos[f.id].x + '" y2="' + pos[f.id].y + '" stroke="#8E96B5" stroke-width="2.2"/>'); });
      }
      var atr = 'data-click="1" ' + (topo ? 'data-topo="1"' : 'data-no="' + n.id + '" data-nivel="' + p.nivel + '"');
      var fill = topo || !folha ? cor : '#fff', tc = topo || !folha ? '#fff' : INK;
      partes.push('<g ' + atr + '><rect x="' + x0 + '" y="' + y0 + '" width="' + NW + '" height="' + NH + '" rx="' + (folha && !topo ? 33 : 12) + '" fill="' + fill + '" stroke="' + (topo ? '#1F2547' : cor) + '" stroke-width="3"' + (folha && !topo && !tem ? ' stroke-dasharray="6 4"' : '') + '/>' + txt(p.x, y0 + NH / 2, ls, { fill: tc, 'font-size': 11.5, 'font-weight': 600, 'line-height': 13.5 }) +
        (folha && !topo ? '<circle cx="' + (x0 + NW - 10) + '" cy="' + (y0 + 6) + '" r="9" fill="' + (tem ? '#22B573' : '#E0A800') + '"/><text x="' + (x0 + NW - 10) + '" y="' + (y0 + 10) + '" text-anchor="middle" font-size="12" font-weight="800" fill="#fff">' + (tem ? '✓' : '!') + '</text>' : '') + '</g>');
      if (opc.edit && p.nivel < 3) partes.push('<g data-click="1" data-add-filho="' + n.id + '"><circle cx="' + p.x + '" cy="' + (y0 + NH + (fs.length ? 0 : 16)) + '" r="' + (fs.length ? 0 : 12) + '" fill="#fff" stroke="#8E96B5" stroke-width="2" stroke-dasharray="3 3"/>' + (fs.length ? '' : '<text x="' + p.x + '" y="' + (y0 + NH + 21) + '" text-anchor="middle" font-size="16" font-weight="700" fill="#6B7194">+</text>') + '</g>');
      fs.forEach(desenhaNo);
    }
    desenhaNo(raiz);
    return { svg: doc(W, H, partes.join('')), w: W, h: H };
  };
  NFD.registrar({
    id: 'arvore', tipo: 'evento', nome: 'Árvore de falhas', origem: 'Árvore com portas E/OU e caminhos mínimos de corte',
    resumo: 'Parte do evento-topo e abre até 3 níveis de causas com portas E/OU. Calcula os caminhos mínimos de corte: as menores combinações de falhas que levam ao problema, incluindo pontos únicos de falha.',
    usar: ['A falha depende de combinações de problemas', 'Há dependências entre tarefas envolvidas', 'Quer achar pontos únicos de falha'],
    evitar: ['A causa é simples e linear (use 5 Porquês)', 'Você ainda não conhece as dependências'],
    precisa: 'Um evento-topo e evidências. O app sugere a primeira camada a partir das dependências, atrasos e histórico da tarefa.',
    ia: 'Confere se as portas E/OU fazem sentido, se falta algum ramo e se há combinações que a árvore ainda não considerou.',
    dica: 'Toque no evento-topo para descrevê-lo. Use o "+" abaixo de um quadro para abrir uma causa. Porta OU: qualquer filho basta. Porta E: só acontece se todos ocorrerem. As pontas (círculos) são as falhas básicas e precisam de evidência (✓). Máximo de 3 níveis.',
    vazio: function (o) { return { topo: { texto: o && o.gatilho ? o.gatilho.texto : '', ref: o && o.gatilho ? o.gatilho.ref : '', porta: 'OU' }, nos: [], causas: [] }; },
    render: function (box, st) {
      var d = st.dados; d.nos = d.nos || []; d.topo = d.topo || { texto: '', ref: '', porta: 'OU' }; d.nos.forEach(function (n) { n.porta = n.porta || 'OU'; });
      var ro = st.readonly, banco = st.banco(), modo = 'visual';
      function sync() { var folhas = d.nos.filter(function (n) { return !filhos(d.nos, n.id).length; }); d.causas = causasDe(folhas.map(function (n) { return { id: n.id, texto: n.texto, categoria: n.categoria, evidencias: n.evidencias, peso_dias: 0 }; })); }
      var tools = barraFerr(box), cv = h('div'), cortes = h('div'); box.appendChild(cv); box.appendChild(cortes);
      var sv = seg([['visual', 'Visual'], ['lista', 'Lista']], modo, function (v) { modo = v; pintar(); sv.querySelectorAll('button').forEach(function (b) { b.classList.toggle('nf-sel', b.getAttribute('data-seg') === modo); }); }); tools.appendChild(sv);
      var b1 = NFD.btn('+ Causa no primeiro nível', 'nf-prim nf-peq', function () { adicionar('topo'); }); b1.setAttribute('data-acao', 'add-nivel1'); tools.appendChild(b1);
      var b2 = NFD.btn('Sugerir pelas dependências', 'nf-peq', function () { abrirSugestao(); }); b2.setAttribute('data-acao', 'sugerir-camada'); tools.appendChild(b2);
      var fim = h('span', 'nf-fim'); fim.appendChild(botaoImagem(st, function () { return DES.arvore(d, {}).svg; }, 'arvore-de-falhas')); tools.appendChild(fim);
      function nivelDe(n) { var k = 1, x = n; while (x && x.pai && x.pai !== 'topo') { x = d.nos.filter(function (y) { return y.id === x.pai; })[0]; k++; } return k; }
      function adicionar(pai) {
        var pn = d.nos.filter(function (n) { return n.id === pai; })[0]; if (pn && nivelDe(pn) >= 3) return;
        var n = { id: novoId('nd'), pai: pai, texto: '', categoria: pn ? pn.categoria : 'processo', evidencias: [], porta: 'OU' }; d.nos.push(n); sync(); st.mudou(); pintar(); abrirNo(n.id);
      }
      function pintar() {
        sync(); cv.textContent = ''; cortes.textContent = '';
        if (modo === 'lista') {
          var ul = h('div', 'nf-dg-card'); ul.setAttribute('data-lista-arvore', '1');
          var bt = NFD.btn('TOPO: ' + (d.topo.texto || '(escreva o evento-topo)'), 'nf-peq', function () { abrirTopo(); }); bt.setAttribute('data-ro-ok', '1'); bt.style.cssText = 'display:block;width:100%;text-align:left;margin:0 0 8px'; ul.appendChild(bt);
          (function lista(pai, nv) { filhos(d.nos, pai).forEach(function (n) { var b = NFD.btn('Nível ' + nv + (filhos(d.nos, n.id).length ? ' (' + n.porta + ')' : ' · falha básica') + ': ' + (n.texto || 'sem texto'), 'nf-peq', function () { abrirNo(n.id); }); b.style.cssText = 'display:block;width:calc(100% - ' + (nv * 22) + 'px);margin:0 0 6px ' + (nv * 22) + 'px;text-align:left'; b.setAttribute('data-ro-ok', '1'); b.setAttribute('data-no-lista', n.id); ul.appendChild(b); lista(n.id, nv + 1); }); })('topo', 1);
          cv.appendChild(ul);
        } else {
          var r = DES.arvore(d, { edit: !ro }), p = papel(r.svg); cv.appendChild(p);
          ativar(p, '[data-topo]', function () { abrirTopo(); }); ativar(p, '[data-no]', function (el) { abrirNo(el.getAttribute('data-no')); });
          if (!ro) ativar(p, '[data-add-filho]', function (el) { adicionar(el.getAttribute('data-add-filho')); });
        }
        if (!d.nos.length) return;
        var sets = NFD.cortesArvore(d), nm = function (id) { var n = d.nos.filter(function (x) { return x.id === id; })[0]; return n ? (n.texto || '(sem texto)') : id; };
        var c = h('div', 'nf-dg-card'); c.style.marginTop = '12px'; c.setAttribute('data-cortes', '1'); c.appendChild(h('h4', null, 'Caminhos mínimos de corte (' + sets.length + ')'));
        c.appendChild(h('div', 'nf-dg-sub', 'Cada linha é a menor combinação de falhas básicas que leva ao evento-topo. Quanto menor, mais frágil.'));
        sets.slice(0, 10).forEach(function (s) { var li = h('div', 'nf-dg-item'); li.style.margin = '6px 0'; li.style.setProperty('--c', s.length === 1 ? '#E5202E' : '#E0A800'); var t = h('div', 'nf-t'); t.appendChild(h('b', null, s.length === 1 ? 'Ponto único de falha' : 'Combinação de ' + s.length + ' falhas')); var sm = h('small', null, s.map(nm).join('  +  ')); sm.style.whiteSpace = 'normal'; t.appendChild(sm); li.appendChild(t); c.appendChild(li); });
        cortes.appendChild(c);
      }
      function travarGav() { var g = document.getElementById('nfDgGaveta'); if (g) g.querySelectorAll('input,select,textarea,button').forEach(function (x) { if (x.getAttribute('data-acao') !== 'fechar-gaveta') x.disabled = true; }); }
      function abrirTopo() {
        var c = h('div'), av = h('div');
        c.appendChild(campoTexto('Evento-topo (o problema a explicar)', d.topo.texto, function (v, fimEd) { d.topo.texto = v; st.mudou(); avisoPessoa(av, st, v); if (fimEd) pintar(); }, 3)); c.appendChild(av);
        if (filhos(d.nos, 'topo').length) { var ps = NFD.sel([['OU', 'Porta OU: qualquer filho causa o evento'], ['E', 'Porta E: só se todos ocorrerem']], d.topo.porta || 'OU'); ps.setAttribute('aria-label', 'Porta do topo'); ps.addEventListener('change', function () { d.topo.porta = ps.value; st.mudou(); pintar(); }); c.appendChild(NFD.campo('Porta', ps)); }
        st.gaveta('Evento-topo', c); if (ro) travarGav();
      }
      function abrirNo(id) {
        var n = d.nos.filter(function (x) { return x.id === id; })[0]; if (!n) return; n.evidencias = n.evidencias || []; var tem = filhos(d.nos, n.id).length;
        var c = h('div'), av = h('div');
        c.appendChild(campoTexto('Causa', n.texto, function (v, fimEd) { n.texto = v; sync(); st.mudou(); avisoPessoa(av, st, v); if (fimEd) { pintar(); st.etapa('causa no nível ' + nivelDe(n)); } }, 3)); c.appendChild(av);
        var l = h('div', 'nf-dg-linha'); l.appendChild(NFD.campo('Categoria', categoriaSel(n.categoria, function (v) { n.categoria = v; sync(); st.mudou(); pintar(); })));
        if (tem) { var po = NFD.sel([['OU', 'Porta OU'], ['E', 'Porta E']], n.porta); po.setAttribute('aria-label', 'Porta'); po.addEventListener('change', function () { n.porta = po.value; st.mudou(); pintar(); }); l.appendChild(NFD.campo('Porta dos filhos', po)); }
        c.appendChild(l);
        if (!tem) { var ev = h('div', 'nf-dg-campo'); ev.appendChild(h('span', null, 'Evidências reais (falha básica)')); ev.appendChild(NFD.pickerEv(banco, n.evidencias, function () { sync(); st.mudou(); pintar(); }, { externas: (d.evidencias_externas = d.evidencias_externas || []) })); c.appendChild(ev); }
        var ac = h('div', 'nf-dg-botoes'); ac.style.marginTop = '10px';
        if (nivelDe(n) < 3) { var add = NFD.btn('+ Causa abaixo', 'nf-peq', function () { adicionar(n.id); }); add.setAttribute('data-acao', 'add-filho'); ac.appendChild(add); }
        ac.appendChild(NFD.btn('Remover', 'nf-peq nf-perigo', function () { var rem = {}; (function col(i2) { rem[i2] = 1; filhos(d.nos, i2).forEach(function (f) { col(f.id); }); })(n.id); d.nos = d.nos.filter(function (x) { return !rem[x.id]; }); sync(); st.mudou(); st.fecharGaveta(); pintar(); }));
        c.appendChild(ac); st.gaveta('Causa · nível ' + nivelDe(n), c); if (ro) travarGav();
      }
      function abrirSugestao() {
        var c = h('div'); c.appendChild(h('p', 'nf-dg-sub', 'O app lê as dependências, os atrasos e o histórico da tarefa escolhida e propõe a primeira camada de causas, já com evidências. Você revisa e edita.'));
        var pj = NFD.projeto(st.reg.projeto_id), opT = [['', 'Escolha a tarefa do problema...']]; (pj ? [pj] : S.ctx.projetos).forEach(function (p) { p.tarefas.filter(function (t) { return !NFD.feita(t) || t.deps.length; }).forEach(function (t) { opT.push([p.id + ':' + t.id, t.texto.slice(0, 70)]); }); });
        var sg = NFD.sel(opT.slice(0, 200), ''); sg.setAttribute('aria-label', 'Tarefa para sugerir causas'); c.appendChild(NFD.campo('Tarefa', sg));
        var bs = NFD.btn('Sugerir camada 1', 'nf-prim', function () {
          if (!sg.value) return;
          var pid = sg.value.split(':')[0], tid = sg.value.slice(pid.length + 1), p = NFD.projeto(pid), t = p.tarefas.filter(function (x) { return x.id === tid; })[0]; if (!t) return;
          d.topo.ref = sg.value; if (!d.topo.texto) d.topo.texto = 'Problema em "' + t.texto + '"';
          var bn = NFD.banco(pid, d.evidencias_externas), sug = [];
          function E1(e) { return [{ id: e.id, tipo: e.tipo, resumo: e.resumo, ref: e.ref }]; }
          t.deps.forEach(function (did) { var pr = p.tarefas.filter(function (x) { return x.id === did; })[0]; if (pr && !NFD.feita(pr)) { var ev = bn.filter(function (e) { return e.tarefa_id === did && (e.tipo === 'atraso' || e.tipo === 'bloqueio'); })[0]; sug.push({ texto: 'A predecessora "' + pr.texto + '" não foi concluída a tempo', categoria: 'dependencia', evidencias: ev ? E1(ev) : [] }); } });
          bn.filter(function (e) { return e.tarefa_id === tid; }).forEach(function (e) { if (e.tipo === 'mudanca_data') sug.push({ texto: 'O prazo foi alterado várias vezes sem replanejamento', categoria: 'estimativa', evidencias: E1(e) }); if (e.tipo === 'reabertura') sug.push({ texto: 'O trabalho voltou para ajustes depois de entregue', categoria: 'qualidade', evidencias: E1(e) }); if (e.tipo === 'sem_responsavel') sug.push({ texto: 'A tarefa ficou sem responsável definido', categoria: 'capacidade', evidencias: E1(e) }); if (e.tipo === 'lacuna') sug.push({ texto: 'O atraso não gerou aviso nem registro', categoria: 'processo', evidencias: E1(e) }); });
          if (!sug.length) { st.msg('Não encontrei causas pelas dependências e pelo histórico desta tarefa. Adicione os ramos à mão.', true); return; }
          sug.forEach(function (s) { d.nos.push({ id: novoId('nd'), pai: 'topo', texto: s.texto, categoria: s.categoria, evidencias: s.evidencias, porta: 'OU' }); });
          sync(); st.mudou(); st.fecharGaveta(); pintar(); st.etapa('camada 1 sugerida');
        });
        bs.setAttribute('data-acao', 'executar-sugestao'); c.appendChild(bs); st.gaveta('Sugerir pelas dependências', c); if (ro) travarGav();
      }
      pintar();
    },
    pronto: function (d) {
      if (!String((d.topo || {}).texto || '').trim()) return { ok: false, motivo: 'Escreva o evento-topo.' };
      var folhas = (d.nos || []).filter(function (n) { return !filhos(d.nos, n.id).length && n.texto && (n.evidencias || []).length; });
      return folhas.length ? { ok: true } : { ok: false, motivo: 'Ao menos uma falha básica (ponta da árvore) precisa ter texto e evidência.' };
    },
    itens: function (d) {
      var nos = d.nos || [], nm = function (id) { var n = nos.filter(function (x) { return x.id === id; })[0]; return n ? n.texto : ''; }, sets = NFD.cortesArvore(d), out = [];
      sets.filter(function (s) { return s.length === 1; }).slice(0, 5).forEach(function (s) { out.push({ titulo: 'Eliminar ponto único de falha: ' + nm(s[0]).slice(0, 100), descricao: 'Esta falha sozinha leva ao evento-topo.', origem: 'Árvore de falhas (ponto único)' }); });
      sets.filter(function (s) { return s.length === 2; }).slice(0, 4).forEach(function (s) { out.push({ titulo: 'Quebrar a combinação: ' + s.map(nm).join(' + ').slice(0, 110), descricao: 'Basta neutralizar uma das duas falhas para quebrar este caminho.', origem: 'Árvore de falhas (combinação de 2)' }); });
      return out;
    },
    criticas: function (d) {
      var c = [], nos = d.nos || [], folhas = nos.filter(function (n) { return !filhos(nos, n.id).length; });
      var sem = folhas.filter(function (n) { return !(n.evidencias || []).length; }).length; if (sem) c.push(sem + ' falha(s) básica(s) sem evidência: não entram nos padrões.');
      if (nos.length >= 3 && nos.every(function (n) { return n.pai === 'topo'; })) c.push('Todas as causas estão no primeiro nível. Pergunte "por quê?" de cada uma para abrir o segundo nível.');
      if (nos.length >= 4 && !nos.some(function (n) { return n.porta === 'E'; })) c.push('Só há portas OU. Existe alguma falha que só acontece se duas coisas acontecerem juntas?');
      return c;
    }
  });

  /* ======================================================================
     REGISTRO DE RISCOS PELA IA
     ====================================================================== */
  function corRisco(p, i) { var s = p * i; return s >= 15 ? '#E5202E' : (s >= 8 ? '#FF8A1F' : (s >= 4 ? '#E0A800' : '#22B573')); }
  DES.matriz = function (riscos, opc) {
    opc = opc || {}; var CW = 78, CH = 64, X0 = 70, Y0 = 20, W = X0 + CW * 5 + 24, H = Y0 + CH * 5 + 58, partes = [];
    for (var p = 5; p >= 1; p--) {
      partes.push('<text x="' + (X0 - 14) + '" y="' + (Y0 + (5 - p) * CH + CH / 2 + 4) + '" text-anchor="end" font-size="12" font-weight="700" fill="' + SUAVE + '">' + p + '</text>');
      for (var im = 1; im <= 5; im++) {
        var x = X0 + (im - 1) * CW, y = Y0 + (5 - p) * CH, lista = riscos.filter(function (r) { return r.probabilidade === p && r.impacto === im; });
        partes.push('<rect x="' + (x + 2) + '" y="' + (y + 2) + '" width="' + (CW - 4) + '" height="' + (CH - 4) + '" rx="10" fill="' + corRisco(p, im) + '" opacity="' + (lista.length ? 0.95 : 0.3) + '" data-p="' + p + '" data-i="' + im + '"/>');
        lista.slice(0, 6).forEach(function (r, k) { var idx = riscos.indexOf(r) + 1, cx = x + 20 + (k % 3) * 22, cy = y + 20 + Math.floor(k / 3) * 24; partes.push('<g data-click="1" data-risco-m="' + r.id + '"><circle cx="' + cx + '" cy="' + cy + '" r="10" fill="#fff"/><text x="' + cx + '" y="' + (cy + 4) + '" text-anchor="middle" font-size="11" font-weight="800" fill="' + INK + '">R' + idx + '</text></g>'); });
      }
    }
    for (var i2 = 1; i2 <= 5; i2++) partes.push('<text x="' + (X0 + (i2 - 1) * CW + CW / 2) + '" y="' + (Y0 + CH * 5 + 20) + '" text-anchor="middle" font-size="12" font-weight="700" fill="' + SUAVE + '">' + i2 + '</text>');
    partes.push('<text x="' + (X0 + CW * 2.5) + '" y="' + (Y0 + CH * 5 + 44) + '" text-anchor="middle" font-size="12" font-weight="800" fill="' + INK + '">IMPACTO</text><text transform="translate(16,' + (Y0 + CH * 2.5) + ') rotate(-90)" text-anchor="middle" font-size="12" font-weight="800" fill="' + INK + '">PROBABILIDADE</text>');
    return { svg: doc(W, H, partes.join('')), w: W, h: H };
  };
  NFD.registrar({
    id: 'riscos_ia', tipo: 'preditivo', nome: 'Registro de riscos pela IA', origem: 'Registro de riscos com matriz e plano de mitigação',
    resumo: 'A IA lê as tarefas, prazos, dependências e o histórico do projeto e propõe um registro de riscos com justificativa e plano de mitigação. Você aceita, edita ou rejeita cada risco, e a matriz mostra o que priorizar.',
    usar: ['Quer um primeiro registro de riscos sem começar do zero', 'O projeto tem tarefas, datas e dependências cadastradas', 'Precisa de plano de mitigação para cada risco'],
    evitar: ['O projeto ainda não tem tarefas', 'Você precisa de uma probabilidade estatística do prazo (use a simulação)'],
    precisa: 'Tarefas do projeto escolhido. A IA recebe um resumo sem os nomes das pessoas.',
    ia: 'É a própria ferramenta: propõe os riscos com a justificativa dos dados. Cada um só entra se você aceitar.',
    dica: 'Escolha o projeto e toque em "Identificar riscos com IA". Aceite ou rejeite cada proposta. Toque num risco (ou na bolinha da matriz) para editar probabilidade, impacto e o plano de mitigação. Riscos descrevem condições do projeto, nunca pessoas.',
    vazio: function (o) { return { riscos: o && o.risco ? [{ id: novoId('rk'), titulo: String(o.risco.titulo || '').slice(0, 160), categoria: NFD.normCat(o.risco.categoria), probabilidade: 3, impacto: 3, justificativa: '', mitigacao: '', origem: 'manual' }] : [], candidatos: [] }; },
    render: function (box, st) {
      var d = st.dados; d.riscos = d.riscos || []; d.candidatos = d.candidatos || []; var ro = st.readonly;
      var opP = []; S.ctx.projetos.forEach(function (p) { opP.push([p.id, p.nome]); });
      var tools = barraFerr(box);
      var sp = opP.length ? NFD.sel(opP, st.reg.projeto_id || opP[0][0]) : null; if (sp) { sp.setAttribute('aria-label', 'Projeto a analisar'); sp.style.width = 'auto'; tools.appendChild(sp); }
      var go = NFD.btn('Identificar riscos com IA', 'nf-prim nf-peq', identificar); go.setAttribute('data-acao', 'riscos-ia'); go.disabled = !sp; tools.appendChild(go);
      var man = NFD.btn('+ Registrar à mão', 'nf-peq', function () { var r = { id: novoId('rk'), titulo: '', categoria: 'processo', probabilidade: 3, impacto: 3, justificativa: '', mitigacao: '', origem: 'manual' }; d.riscos.push(r); st.mudou(); pintar(); abrir(r.id); }); man.setAttribute('data-acao', 'risco-manual'); tools.appendChild(man);
      var fim = h('span', 'nf-fim'); fim.appendChild(botaoImagem(st, function () { return DES.matriz(d.riscos, {}).svg; }, 'matriz-de-riscos')); tools.appendChild(fim);
      var grade = h('div'); grade.style.cssText = 'display:grid;gap:16px;grid-template-columns:minmax(0,520px) minmax(0,1fr);align-items:start'; box.appendChild(grade);
      var esq = h('div'), dir = h('div'); grade.appendChild(esq); grade.appendChild(dir);
      if (window.matchMedia && window.matchMedia('(max-width:900px)').matches) grade.style.gridTemplateColumns = '1fr';
      async function identificar() {
        var p = NFD.projeto(sp.value), hm = {}; S.ctx.hist.forEach(function (x) { hm[x.projeto_id + '|' + x.tarefa_id] = x; });
        var abertas = p.tarefas.filter(function (t) { return !NFD.feita(t); }).slice(0, 60).map(function (t) { var hi = hm[p.id + '|' + t.id] || {}; return { t: t.texto.slice(0, 90), s: t.status, prazo: t.prazo || null, inicio: t.inicio || null, deps: (t.deps || []).length, responsavel: (t.responsaveis || []).length ? 'sim' : 'nao', adiamentos: hi.mudancas_prazo || 0, reaberturas: hi.reaberturas || 0 }; });
        if (!abertas.length) { st.msg('Este projeto não tem tarefas abertas.', true); return; }
        go.disabled = true; go.textContent = 'Analisando...';
        var r = await NFD.pedirIA({ tarefa: 'riscos', contexto: { projeto: p.nome, hoje: U.ymd(hoje()), total_tarefas: p.tarefas.length, tarefas_abertas: abertas, alertas: NFD.regras().filter(function (a) { return a.projeto_id === p.id; }).slice(0, 12).map(function (a) { return { regra: a.regra, texto: a.texto.replace(/"[^"]*"/g, '"tarefa"') }; }) } });
        go.disabled = false; go.textContent = 'Identificar riscos com IA';
        if (!r.ok) { st.msg(r.erro, true); return; }
        st.reg.projeto_id = p.id; st.reg.projeto_nome = p.nome;
        d.candidatos = (r.riscos || []).map(function (x) { return { id: novoId('rk'), titulo: x.titulo, categoria: NFD.normCat(x.categoria), probabilidade: x.probabilidade, impacto: x.impacto, justificativa: x.justificativa, mitigacao: x.mitigacao, origem: 'ia' }; });
        if (!d.candidatos.length) st.msg('A IA não encontrou riscos claros nos dados. Registre à mão se preferir.');
        st.mudou(); pintar(); st.etapa('riscos propostos pela IA');
      }
      function pintar() {
        esq.textContent = ''; dir.textContent = '';
        var r = DES.matriz(d.riscos, {}), p = papel(r.svg); esq.appendChild(p); ativar(p, '[data-risco-m]', function (el) { abrir(el.getAttribute('data-risco-m')); });
        if (d.candidatos.length) {
          dir.appendChild(h('h4', 'nf-dg-sub', 'Propostas da IA: aceite ou rejeite (' + d.candidatos.length + ')'));
          d.candidatos.forEach(function (c, i) {
            var it = h('div', 'nf-dg-item'); it.style.alignItems = 'flex-start'; it.style.marginBottom = '8px'; it.style.setProperty('--c', corRisco(c.probabilidade, c.impacto)); it.setAttribute('data-candidato', c.id);
            var t = h('div', 'nf-t'); t.style.whiteSpace = 'normal'; var b = h('b', null, c.titulo); b.style.whiteSpace = 'normal'; t.appendChild(b);
            t.appendChild(h('small', null, NFD.catNome(c.categoria) + ' · probabilidade ' + c.probabilidade + ' · impacto ' + c.impacto)); t.appendChild(h('small', null, 'Por quê: ' + c.justificativa)); t.appendChild(h('small', null, 'Mitigação sugerida: ' + c.mitigacao)); it.appendChild(t);
            var col = h('div'); col.style.cssText = 'display:flex;flex-direction:column;gap:6px';
            var ac = NFD.btn('Aceitar', 'nf-peq nf-prim', function () { d.riscos.push({ id: novoId('rk'), titulo: c.titulo, categoria: c.categoria, probabilidade: c.probabilidade, impacto: c.impacto, justificativa: c.justificativa, mitigacao: c.mitigacao, origem: 'ia' }); d.candidatos.splice(i, 1); st.mudou(); pintar(); st.etapa('risco aceito'); if (NFD.achaPessoa(c.titulo + ' ' + c.mitigacao)) st.msg('O risco cita uma pessoa. Edite o texto para descrever a condição.', true); });
            var rj = NFD.btn('Rejeitar', 'nf-peq', function () { d.candidatos.splice(i, 1); d.rejeitados = (d.rejeitados || 0) + 1; st.mudou(); pintar(); }); ac.setAttribute('data-ro-ok', '1'); rj.setAttribute('data-ro-ok', '1');
            col.appendChild(ac); col.appendChild(rj); it.appendChild(col); dir.appendChild(it);
          });
        }
        dir.appendChild(h('h4', 'nf-dg-sub', 'Riscos registrados (' + d.riscos.length + ')'));
        if (!d.riscos.length) dir.appendChild(h('div', 'nf-dg-vazio', 'Nenhum risco aceito ainda.'));
        d.riscos.forEach(function (rk, i) {
          var it = h('button', 'nf-dg-item'); it.type = 'button'; it.style.marginBottom = '8px'; it.style.setProperty('--c', corRisco(rk.probabilidade, rk.impacto)); it.setAttribute('data-risco', rk.id); it.setAttribute('data-ro-ok', '1');
          var t = h('div', 'nf-t'); t.appendChild(h('b', null, 'R' + (i + 1) + ' · ' + (rk.titulo || 'Sem título'))); t.appendChild(h('small', null, NFD.catNome(NFD.normCat(rk.categoria)) + ' · P' + rk.probabilidade + ' × I' + rk.impacto + ' = ' + rk.probabilidade * rk.impacto + (rk.mitigacao ? '' : ' · sem plano de mitigação'))); it.appendChild(t); it.addEventListener('click', function () { abrir(rk.id); }); dir.appendChild(it);
        });
      }
      function abrir(id) {
        var rk = d.riscos.filter(function (x) { return x.id === id; })[0]; if (!rk) return;
        var c = h('div'), av = h('div');
        c.appendChild(campoTexto('Risco (uma frase)', rk.titulo, function (v, fimEd) { rk.titulo = v; st.mudou(); avisoPessoa(av, st, v); if (fimEd) pintar(); }, 2, 160)); c.appendChild(av);
        var l = h('div', 'nf-dg-linha'); l.appendChild(NFD.campo('Categoria', categoriaSel(rk.categoria, function (v) { rk.categoria = v; st.mudou(); pintar(); })));
        var sp2 = NFD.sel([['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5']], String(rk.probabilidade)); sp2.setAttribute('aria-label', 'Probabilidade'); sp2.addEventListener('change', function () { rk.probabilidade = Number(sp2.value); st.mudou(); pintar(); });
        var si = NFD.sel([['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5']], String(rk.impacto)); si.setAttribute('aria-label', 'Impacto'); si.addEventListener('change', function () { rk.impacto = Number(si.value); st.mudou(); pintar(); });
        l.appendChild(NFD.campo('Probabilidade (1-5)', sp2)); l.appendChild(NFD.campo('Impacto (1-5)', si)); c.appendChild(l);
        var mi = document.createElement('textarea'); mi.className = 'nf-dg-in'; mi.value = rk.mitigacao || ''; mi.setAttribute('aria-label', 'Plano de mitigação'); mi.addEventListener('input', function () { rk.mitigacao = mi.value; st.mudou(); }); mi.addEventListener('change', function () { avisoPessoa(av, st, rk.titulo + ' ' + rk.mitigacao); pintar(); }); c.appendChild(NFD.campo('Plano de mitigação (vira tarefa)', mi));
        if (rk.justificativa) c.appendChild(h('div', 'nf-dg-sub', 'Por quê: ' + rk.justificativa));
        var pas = NFD.blocoPassado(rk.titulo, rk.categoria, st.reg.id); if (pas) { pas.style.marginTop = '8px'; c.appendChild(pas); }
        var rm = NFD.btn('Remover risco', 'nf-peq nf-perigo', function () { d.riscos = d.riscos.filter(function (x) { return x.id !== id; }); st.mudou(); st.fecharGaveta(); pintar(); }); rm.style.marginTop = '10px'; c.appendChild(rm);
        st.gaveta('Risco', c); var g = document.getElementById('nfDgGaveta'); if (ro && g) g.querySelectorAll('input,select,textarea,button').forEach(function (x) { if (x.getAttribute('data-acao') !== 'fechar-gaveta') x.disabled = true; });
      }
      pintar();
    },
    pronto: function (d) { return (d.riscos || []).length ? { ok: true } : { ok: false, motivo: 'Aceite ou registre ao menos um risco para concluir.' }; },
    itens: function (d) { return (d.riscos || []).slice().sort(function (a, b) { return b.probabilidade * b.impacto - a.probabilidade * a.impacto; }).slice(0, 12).map(function (r) { return { titulo: 'Mitigar: ' + r.titulo.slice(0, 120), descricao: r.mitigacao || '', origem: 'Risco (probabilidade ' + r.probabilidade + ' x impacto ' + r.impacto + ')' }; }); },
    criticas: function (d) { var c = [], r = d.riscos || []; if (!r.length) return c; var sem = r.filter(function (x) { return !(x.mitigacao || '').trim(); }).length; if (sem) c.push(sem + ' risco(s) sem plano de mitigação: sem ele, a tarefa gerada fica vazia.'); if (r.length >= 4 && r.every(function (x) { return x.probabilidade * x.impacto >= 15; })) c.push('Todos os riscos estão no vermelho: confira se a escala está calibrada, senão nada fica priorizado.'); return c; }
  });

  /* ======================================================================
     SIMULAÇÃO DO PRAZO
     ====================================================================== */
    function montarRede(proj) {
    var ab = proj.tarefas.filter(function (t) { return !NFD.feita(t); });
    var mapa = {}, hj = hoje(), semDatas = 0;
    ab.forEach(function (t) {
      var d = 3, estimada = true;
      if (t.inicio && t.prazo) { d = Math.max(1, U.dif(U.data(t.inicio), U.data(t.prazo)) + 1); estimada = false; }
      else if (t.prazo) { d = 3; }
      if (estimada) semDatas++;
      mapa[t.id] = { id: t.id, texto: t.texto, d: d, estimada: estimada, ini: t.inicio ? Math.max(0, U.dif(hj, U.data(t.inicio))) : 0, deps: (t.deps || []).filter(function (x) { return !!ab.filter(function (y) { return y.id === x; }).length; }), marco: t.marco, t: t };
    });
    var ordem = [], estado = {}, ciclo = false;
    function visita(id) { if (estado[id] === 2) return; if (estado[id] === 1) { ciclo = true; return; } estado[id] = 1; mapa[id].deps.forEach(visita); estado[id] = 2; ordem.push(id); }
    Object.keys(mapa).forEach(visita);
    return { mapa: mapa, ordem: ordem, ciclo: ciclo, semDatas: semDatas, total: ab.length };
  }
  function cpm(rede) {
    var es = {}, ef = {}, fim = 0;
    rede.ordem.forEach(function (id) { var n = rede.mapa[id]; var s = n.ini; n.deps.forEach(function (x) { s = Math.max(s, ef[x]); }); es[id] = s; ef[id] = s + n.d; fim = Math.max(fim, ef[id]); });
    var suc = {}; rede.ordem.forEach(function (id) { rede.mapa[id].deps.forEach(function (x) { (suc[x] = suc[x] || []).push(id); }); });
    var lf = {}, ls = {};
    rede.ordem.slice().reverse().forEach(function (id) { var f = fim; (suc[id] || []).forEach(function (y) { f = Math.min(f, ls[y]); }); lf[id] = f; ls[id] = f - rede.mapa[id].d; });
    var folga = {}; rede.ordem.forEach(function (id) { folga[id] = ls[id] - es[id]; });
    return { fim: fim, folga: folga, suc: suc };
  }
  function simular(rede, par) {
    var N = par.iteracoes, ordem = rede.ordem, resultados = new Array(N), crit = {};
    ordem.forEach(function (id) { crit[id] = 0; });
    function tri(a, c, b) { var u = Math.random(), f = (c - a) / (b - a || 1); return u < f ? a + Math.sqrt(u * (b - a) * (c - a)) : b - Math.sqrt((1 - u) * (b - a) * (b - c)); }
    for (var it = 0; it < N; it++) {
      var ef = {}, via = {}, fim = 0, ultimo = null;
      for (var k = 0; k < ordem.length; k++) {
        var n = rede.mapa[ordem[k]], dur = tri(n.d * (1 - par.otimista / 100), n.d, n.d * (1 + par.pessimista / 100));
        var s = n.ini, v = null;
        for (var j = 0; j < n.deps.length; j++) if (ef[n.deps[j]] > s) { s = ef[n.deps[j]]; v = n.deps[j]; }
        ef[n.id] = s + dur; via[n.id] = v;
        if (ef[n.id] > fim) { fim = ef[n.id]; ultimo = n.id; }
      }
      resultados[it] = fim;
      var c = ultimo; while (c) { crit[c]++; c = via[c]; }
    }
    resultados.sort(function (a, b) { return a - b; });
    return { resultados: resultados, crit: crit };
  }

  DES.histograma = function (s, opc) {
    var W = 800, H = 330, X0 = 40, X1 = W - 30, Y0 = 30, Y1 = H - 50, mx = Math.max.apply(null, s.hist), bw = (X1 - X0) / s.hist.length, partes = [];
    function xDe(dias) { return X0 + (dias - s.min) / ((s.max - s.min) || 1) * (X1 - X0); }
    function dt(dias) { return fmt(somaDias(hoje(), Math.ceil(dias) - 1)); }
    s.hist.forEach(function (v, i) { var dias = s.min + (s.max - s.min) * (i + 0.5) / s.hist.length, cor = dias <= s.p50 ? '#2F5BFF' : (dias <= s.p80 ? '#9B5DE5' : (dias <= s.p95 ? '#E5742F' : '#E5202E')), bh = Math.max(2, v / mx * (Y1 - Y0)); partes.push('<rect x="' + (X0 + i * bw + 1.5) + '" y="' + (Y1 - bh) + '" width="' + (bw - 3) + '" height="' + bh + '" rx="3" fill="' + cor + '"/>'); });
    partes.push('<line x1="' + X0 + '" y1="' + Y1 + '" x2="' + X1 + '" y2="' + Y1 + '" stroke="#8E96B5" stroke-width="1.5"/>');
    [[s.p50, 'P50', '#2F5BFF'], [s.p80, 'P80', '#9B5DE5'], [s.p95, 'P95', '#E5742F']].forEach(function (m) { var x = xDe(m[0]); partes.push('<line x1="' + x + '" y1="' + (Y0 - 6) + '" x2="' + x + '" y2="' + Y1 + '" stroke="' + m[2] + '" stroke-width="2" stroke-dasharray="4 3"/><text x="' + x + '" y="' + (Y0 - 12) + '" text-anchor="middle" font-size="11.5" font-weight="800" fill="' + m[2] + '">' + m[1] + ' · ' + dt(m[0]) + '</text>'); });
    if (s.alvo) { var dd = U.dif(hoje(), U.data(s.alvo)) + 1; if (dd >= s.min - 2 && dd <= s.max + 2) { var xa = xDe(dd); partes.push('<line x1="' + xa + '" y1="' + (Y0 + 6) + '" x2="' + xa + '" y2="' + Y1 + '" stroke="#1B1F3A" stroke-width="2.5"/><text x="' + xa + '" y="' + (Y1 + 18) + '" text-anchor="middle" font-size="11.5" font-weight="800" fill="#1B1F3A">Prazo-alvo ' + fmt(U.data(s.alvo)) + '</text>'); } }
    partes.push('<text x="' + X0 + '" y="' + (Y1 + 38) + '" font-size="11" fill="' + SUAVE + '">' + dt(s.min) + '</text><text x="' + X1 + '" y="' + (Y1 + 38) + '" text-anchor="end" font-size="11" fill="' + SUAVE + '">' + dt(s.max) + '</text>');
    return { svg: doc(W, H, partes.join('')), w: W, h: H };
  };
  NFD.registrar({
    id: 'montecarlo', tipo: 'preditivo', nome: 'Simulação do prazo', origem: 'Simulação de Monte Carlo e checagens do cronograma',
    resumo: 'Simula o cronograma milhares de vezes com incerteza nas durações, mostra a chance de cumprir o prazo, as tarefas que mais ficam no caminho crítico e verifica a qualidade do cronograma.',
    usar: ['Precisa de uma chance de cumprir o prazo, não só uma data', 'O projeto tem dependências entre tarefas', 'Quer saber onde colocar buffer'],
    evitar: ['As tarefas quase não têm datas nem dependências', 'O projeto é muito curto (poucas tarefas)'],
    precisa: 'Tarefas com início, prazo e dependências. Tarefas sem datas entram com duração padrão de 3 dias e o resultado indica isso.',
    ia: 'Comenta o resultado: se a incerteza assumida é razoável, onde proteger o cronograma e o que pode estar subestimado.',
    dica: 'Escolha o projeto e toque em Simular. O gráfico mostra quando o projeto termina em metade (P50), 80% (P80) e 95% (P95) das simulações. Em "Parâmetros" você ajusta a incerteza e o prazo-alvo. É um simulador próprio do NowFind, inspirado na técnica; não é o programa RiskyProject.',
    vazio: function () { return { simulacao: null, parametros: { otimista: 10, pessimista: 40, iteracoes: 2000 } }; },
    render: function (box, st) {
      var d = st.dados; d.parametros = Object.assign({ otimista: 10, pessimista: 40, iteracoes: 2000 }, d.parametros || {}); var ro = st.readonly;
      var opP = []; S.ctx.projetos.forEach(function (p) { opP.push([p.id, p.nome]); });
      if (!opP.length) { box.appendChild(h('div', 'nf-dg-vazio', 'Este espaço não tem projetos com tarefas para simular.')); return; }
      var tools = barraFerr(box);
      var sp = NFD.sel(opP, st.reg.projeto_id || opP[0][0]); sp.setAttribute('aria-label', 'Projeto a simular'); sp.style.width = 'auto'; tools.appendChild(sp);
      var go = NFD.btn('Simular', 'nf-prim nf-peq', rodar); go.setAttribute('data-acao', 'simular'); tools.appendChild(go);
      var pr = NFD.btn('Parâmetros', 'nf-peq', abrirParams); pr.setAttribute('data-ro-ok', '1'); tools.appendChild(pr);
      var fim = h('span', 'nf-fim'); fim.appendChild(botaoImagem(st, function () { return d.simulacao ? DES.histograma(d.simulacao, {}).svg : ''; }, 'simulacao-do-prazo')); tools.appendChild(fim);
      var res = h('div'); box.appendChild(res);
      function abrirParams() {
        var c = h('div'), i1 = NFD.inp('number', d.parametros.otimista), i2 = NFD.inp('number', d.parametros.pessimista), i3 = NFD.sel([['1000', '1.000'], ['2000', '2.000'], ['5000', '5.000']], String(d.parametros.iteracoes)), al = NFD.inp('date', d.parametros.alvo || '');
        i1.min = 0; i1.max = 60; i2.min = 0; i2.max = 300;
        [[i1, 'otimista'], [i2, 'pessimista'], [i3, 'iteracoes'], [al, 'alvo']].forEach(function (x) { x[0].addEventListener('change', function () { d.parametros[x[1]] = x[1] === 'alvo' ? x[0].value : Number(x[0].value); st.mudou(); }); });
        c.appendChild(NFD.campo('A duração pode ser menor em (%)', i1)); c.appendChild(NFD.campo('A duração pode ser maior em (%)', i2)); c.appendChild(NFD.campo('Número de simulações', i3)); c.appendChild(NFD.campo('Prazo-alvo (vazio = último prazo do projeto)', al));
        c.appendChild(h('div', 'nf-dg-sub', 'As durações usam uma distribuição triangular entre o mínimo, o previsto e o máximo.'));
        st.gaveta('Parâmetros da simulação', c); var g = document.getElementById('nfDgGaveta'); if (ro && g) g.querySelectorAll('input,select').forEach(function (x) { x.disabled = true; });
      }
      function rodar() {
        var proj = NFD.projeto(sp.value), rede = montarRede(proj);
        if (rede.total < 3) { st.msg('Este projeto tem poucas tarefas abertas para simular (mínimo 3).', true); return; }
        if (rede.ciclo) { st.msg('As dependências formam um ciclo: corrija antes de simular.', true); return; }
        var c = cpm(rede), sim = simular(rede, d.parametros), r = sim.resultados, N = r.length, hj = hoje();
        function pct(p) { return r[Math.min(N - 1, Math.floor(p * N))]; }
        var alvoData = d.parametros.alvo ? U.data(d.parametros.alvo) : null;
        if (!alvoData) proj.tarefas.forEach(function (t) { var x = U.data(t.prazo); if (x && !NFD.feita(t) && (!alvoData || x > alvoData)) alvoData = x; });
        var alvoDias = alvoData ? U.dif(hj, alvoData) + 1 : null, ok = alvoDias == null ? null : r.filter(function (x) { return x <= alvoDias; }).length / N;
        var crit = Object.keys(sim.crit).map(function (id) { return { id: id, texto: rede.mapa[id].texto, pct: Math.round(sim.crit[id] / N * 100) }; }).sort(function (a, b) { return b.pct - a.pct; }).slice(0, 8);
        var ab = rede.ordem.map(function (id) { return rede.mapa[id]; }), n = ab.length, checks = [];
        var semLig = ab.filter(function (x) { return !x.marco && !x.deps.length && !(c.suc[x.id] || []).length; }).length;
        checks.push({ id: 'logica', nome: 'Lógica ausente (sem predecessora nem sucessora)', valor: Math.round(semLig / n * 100), limite: 5, ok: semLig / n <= 0.05, nota: semLig + ' de ' + n + ' tarefas soltas.' });
        var longas = ab.filter(function (x) { return x.d > 44; }).length; checks.push({ id: 'duracao', nome: 'Duração alta (mais de 44 dias)', valor: Math.round(longas / n * 100), limite: 5, ok: longas / n <= 0.05, nota: longas + ' tarefas muito longas: quebre em partes.' });
        var folgaAlta = ab.filter(function (x) { return c.folga[x.id] > 44; }).length; checks.push({ id: 'folga', nome: 'Folga alta (mais de 44 dias)', valor: Math.round(folgaAlta / n * 100), limite: 5, ok: folgaAlta / n <= 0.05, nota: folgaAlta + ' tarefas com folga excessiva: pode faltar ligação entre tarefas.' });
        var inval = proj.tarefas.filter(function (t) { return !NFD.feita(t) && t.inicio && t.prazo && U.data(t.prazo) < U.data(t.inicio); }).length; checks.push({ id: 'datas', nome: 'Datas inválidas (prazo antes do início)', valor: inval, limite: 0, ok: inval === 0, nota: inval + ' tarefas com datas trocadas.' });
        var atrasadas = ab.filter(function (x) { return x.t.prazo && U.data(x.t.prazo) < hj; }).length; checks.push({ id: 'atrasadas', nome: 'Tarefas atrasadas', valor: Math.round(atrasadas / n * 100), limite: 5, ok: atrasadas / n <= 0.05, nota: atrasadas + ' de ' + n + ' abertas passaram do prazo.' });
        var semResp = ab.filter(function (x) { return !(x.t.responsaveis || []).length; }).length; checks.push({ id: 'recursos', nome: 'Sem responsável', valor: Math.round(semResp / n * 100), limite: 10, ok: semResp / n <= 0.1, nota: semResp + ' tarefas sem responsável.' });
        if (alvoDias != null && c.fim > 0) { var cpli = (c.fim + (alvoDias - c.fim)) / c.fim; checks.push({ id: 'cpli', nome: 'Índice do caminho crítico (CPLI)', valor: Math.round(cpli * 100) / 100, limite: 0.95, ok: cpli >= 0.95, nota: 'Caminho crítico de ' + c.fim + ' dias contra ' + alvoDias + ' dias até o alvo.' }); }
        var bins = 24, min = r[0], max = r[N - 1], hist = []; for (var b = 0; b < bins; b++) hist.push(0);
        r.forEach(function (x) { hist[Math.min(bins - 1, Math.floor((x - min) / ((max - min) || 1) * bins))]++; });
        d.simulacao = { projeto_id: proj.id, projeto_nome: proj.nome, n: N, p50: pct(0.5), p80: pct(0.8), p95: pct(0.95), min: min, max: max, nominal: c.fim, alvo: alvoData ? U.ymd(alvoData) : '', prob: ok, criticas: crit, checks: checks, hist: hist, sem_datas: rede.semDatas, total: rede.total, executado_em: new Date().toISOString() };
        st.reg.projeto_id = proj.id; st.reg.projeto_nome = proj.nome; st.mudou(); pintar(); st.etapa('simulação executada');
      }
      function pintar() {
        res.textContent = ''; var s = d.simulacao;
        if (!s) { var v = h('div', 'nf-dg-vazio', 'Escolha o projeto e toque em Simular. O resultado aparece aqui, com o gráfico de datas prováveis.'); res.appendChild(v); return; }
        function dt(dias) { return fmt(somaDias(hoje(), Math.ceil(dias) - 1)); }
        var g = h('div', 'nf-dg-kpis');
        [['P50 · metade das simulações termina até', dt(s.p50), '#2F5BFF'], ['P80 · 80% terminam até', dt(s.p80), '#9B5DE5'], ['P95 · 95% terminam até', dt(s.p95), '#E5742F']].forEach(function (c) { var k = h('div', 'nf-dg-kpi'); k.style.borderTop = '4px solid ' + c[2]; k.appendChild(h('small', null, c[0])); k.appendChild(h('b', null, c[1])); g.appendChild(k); });
        if (s.prob != null) { var k2 = h('div', 'nf-dg-kpi'); k2.setAttribute('data-prob', '1'); k2.style.borderTop = '4px solid ' + (s.prob >= 0.8 ? '#22B573' : (s.prob >= 0.5 ? '#E0A800' : '#E5202E')); k2.appendChild(h('small', null, 'Chance de cumprir o prazo-alvo (' + fmt(U.data(s.alvo)) + ')')); k2.appendChild(h('b', null, Math.round(s.prob * 100) + '%')); g.appendChild(k2); }
        res.appendChild(g);
        if (s.sem_datas) { var av = h('div', 'nf-dg-aviso', s.sem_datas + ' de ' + s.total + ' tarefas não têm início e prazo: entraram com duração padrão de 3 dias. O resultado é indicativo.'); av.style.marginTop = '10px'; res.appendChild(av); }
        var gr = h('div'); gr.style.marginTop = '12px'; gr.appendChild(papel(DES.histograma(s, {}).svg)); res.appendChild(gr);
        var cols = h('div'); cols.style.cssText = 'display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));margin-top:12px'; res.appendChild(cols);
        var cc = h('div', 'nf-dg-card'); cc.appendChild(h('h4', null, 'Tarefas que mais ficam no caminho crítico'));
        s.criticas.forEach(function (c) { var li = h('div'); li.style.cssText = 'display:flex;gap:10px;align-items:center;margin:6px 0;font-size:13px'; var bar = h('div'); bar.style.cssText = 'flex:0 0 110px;height:10px;border-radius:5px;background:rgba(127,127,127,.2);overflow:hidden'; var f = h('div'); f.style.cssText = 'height:100%;background:#E5202E;width:' + c.pct + '%'; bar.appendChild(f); li.appendChild(bar); li.appendChild(h('b', null, c.pct + '%')); li.appendChild(h('span', null, c.texto)); cc.appendChild(li); });
        cols.appendChild(cc);
        var ck = h('div', 'nf-dg-card'); ck.appendChild(h('h4', null, 'Qualidade do cronograma'));
        s.checks.forEach(function (c) { var li = h('div', 'nf-dg-item'); li.style.margin = '6px 0'; li.style.setProperty('--c', c.ok ? '#22B573' : '#E5202E'); li.setAttribute('data-check', c.id); var t = h('div', 'nf-t'); t.appendChild(h('b', null, (c.ok ? 'Passou' : 'Atenção') + ': ' + c.nome)); var sm = h('small', null, c.nota); sm.style.whiteSpace = 'normal'; t.appendChild(sm); li.appendChild(t); ck.appendChild(li); });
        ck.appendChild(h('div', 'nf-dg-sub', 'Subconjunto das checagens DCMA que os dados do NowFind permitem. Simulador próprio, não é o programa RiskyProject.')); cols.appendChild(ck);
      }
      pintar();
    },
    pronto: function (d) { return d.simulacao ? { ok: true } : { ok: false, motivo: 'Execute a simulação para concluir.' }; },
    itens: function (d) {
      var s = d.simulacao; if (!s) return []; var out = [];
      s.criticas.filter(function (c) { return c.pct >= 60; }).slice(0, 5).forEach(function (c) { out.push({ titulo: 'Proteger a tarefa crítica: ' + c.texto.slice(0, 100), descricao: 'Aparece no caminho crítico em ' + c.pct + '% das simulações. Avalie buffer, antecipação ou reforço.', origem: 'Simulação do prazo (' + s.projeto_nome + ')' }); });
      s.checks.filter(function (c) { return !c.ok; }).slice(0, 5).forEach(function (c) { out.push({ titulo: 'Corrigir o cronograma: ' + c.nome, descricao: c.nota, origem: 'Checagem de qualidade do cronograma' }); });
      if (s.prob != null && s.prob < 0.5) out.push({ titulo: 'Replanejar: chance de cumprir o prazo é de ' + Math.round(s.prob * 100) + '%', descricao: 'Decidir entre renegociar o prazo, reduzir escopo ou reforçar a equipe.', origem: 'Simulação do prazo' });
      return out;
    },
    criticas: function (d) { var c = [], s = d.simulacao; if (!s) return c; if (s.sem_datas / s.total > 0.3) c.push('Mais de 30% das tarefas estão sem datas: a simulação está usando muitos valores padrão.'); if (s.prob != null && s.prob >= 0.95) c.push('A chance está muito alta. Confira se a incerteza assumida não está otimista demais.'); return c; }
  });
})();
/* ===== AJUSTES 51 - FIM ===== */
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
      if (s.prob != null) r.push('Chance de cumprir o prazo-alvo (' + fmtP(s.alvo) + '): ' + Math.round(s.prob * 100) + '%.');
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
    h.push('<p class="meta">' + chip(nomeFerr, NFD.ferrCor(reg.ferramenta)) + ' ' + chip('Severidade ' + reg.severidade, NFD.sevCor(reg.severidade)) + ' ' + chip(reg.estado === 'concluido' ? 'Concluído' : 'Rascunho') + (reg.projeto_nome ? ' ' + chip('Projeto: ' + reg.projeto_nome) : '') + '</p>');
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
    return abrirJanela(documento('Relatório do espaço ' + espacoNome(), 'Visão geral dos diagnósticos', h.join('')), 'relatorio-do-espaco.html');
  };
})();
/* ===== AJUSTES 52 - FIM ===== */

/* ===== AJUSTES 53 - CELULAR: LEMBRETES COM A TELA FECHADA E AGENDA NO CELULAR ===== */
(function () {
  if (window.NowFindCelular || typeof URL_CONTA === 'undefined' || !window.NFV) return;
  var U = NFV.u, h = U.h;
  var estilo = document.createElement('style');
  estilo.id = 'nfEstiloCelular';
  estilo.textContent = [
    '.nf-cel-folha{width:min(720px,96vw);max-width:96vw;max-height:92vh;overflow:auto}',
    '.nf-cel-sec{margin:0 0 16px;padding:16px;border:1px solid var(--borda,#E2E5F0);border-radius:18px;background:var(--card,#fff)}',
    '.nf-cel-sec h4{margin:0 0 4px;font-size:15px}',
    '.nf-cel-sec p{margin:0 0 10px;font-size:13px;opacity:.8;line-height:1.5}',
    '.nf-cel-folha small{color:inherit}',
    '.nf-cel-linha{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:8px 0}',
    '.nf-cel-linha>label{flex:1;min-width:180px;font-size:13px;font-weight:700;margin:0;width:auto}',
    '.nf-cel-linha select,.nf-cel-linha input[type=text]{padding:8px 10px;border-radius:10px;border:1px solid var(--borda,#DDDDE8);background:transparent;color:inherit;font:inherit;font-size:13px;min-width:150px}',
    '.nf-cel-linha select option{color:#14172B;background:#fff}',
    '.nf-cel-url{flex:1;min-width:220px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:11.5px}',
    '.nf-cel-botao{display:inline-flex;align-items:center;gap:6px;padding:9px 15px;border-radius:12px;border:1px solid var(--borda,#DDDDE8);background:transparent;color:inherit;font:inherit;font-weight:700;font-size:13px;cursor:pointer;text-decoration:none}',
    '.nf-cel-botao.nf-prim{border:none;background:var(--grad-acento,var(--azul,#2F5BFF));color:var(--on-acento,#fff)}',
    '.nf-cel-botao.nf-perigo{color:#E5202E;border-color:rgba(229,32,46,.5)}',
    '.nf-cel-botao:disabled{opacity:.5;cursor:default}',
    '.nf-cel-chip{display:inline-flex;align-items:center;gap:6px;padding:4px 11px;border-radius:999px;font-size:12px;font-weight:800;background:rgba(127,127,127,.18)}',
    '.nf-cel-chip.nf-on{background:#1B8F5A;color:#fff}.nf-cel-chip.nf-off{background:#E0A800;color:#1B1F3A}',
    '.nf-cel-aviso{margin:8px 0;padding:10px 12px;border-radius:12px;border-left:4px solid #FFB300;background:rgba(255,179,0,.14);font-size:13px;line-height:1.5}',
    '.nf-cel-erro{margin:8px 0;padding:10px 12px;border-radius:12px;border-left:4px solid #E5202E;background:rgba(229,32,46,.12);font-size:13px}',
    '.nf-cel-info{margin:8px 0;padding:10px 12px;border-radius:12px;border-left:4px solid var(--azul,#2F5BFF);background:rgba(47,91,255,.1);font-size:13px;line-height:1.5}',
    '.nf-cel-folha ol,.nf-cel-folha ul{margin:6px 0 0;padding-left:20px;font-size:13px;line-height:1.55}'
  ].join('\n');
  document.head.appendChild(estilo);

  var URL_PUSH = URL_CONTA + '/push', URL_FEED = URL_CONTA + '/agenda/feed';
  async function api(base, caminho, metodo, corpo) {
    var r = await fetch(base + caminho, { method: metodo || 'GET', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tokenAtual() }, body: corpo ? JSON.stringify(corpo) : undefined });
    var j = {};
    try { j = await r.json(); } catch (e) {}
    return { status: r.status, j: j };
  }
  /* no computador os textos falam de "computador" e "outros aplicativos"; só no celular aparece "celular" */
  var MOVEL = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) || !!(window.matchMedia && window.matchMedia('(max-width:760px)').matches);
  var T = MOVEL
    ? { secao: 'Celular', item: 'Lembretes e agenda no celular', itemSub: 'Avisos com a tela fechada e a agenda no aplicativo de calendário', titulo: 'Lembretes e agenda no celular',
        avisosTit: 'Lembretes com a tela fechada', avisosDesc: 'O NowFind avisa no celular na hora dos seus eventos, mesmo com o aplicativo fechado e a tela apagada.',
        onde: 'neste aparelho', statusAtivo: 'Avisos com a tela fechada: ativos neste aparelho', statusOff: 'Avisos com a tela fechada: desligados neste aparelho',
        agendaTit: 'Agenda no celular', agendaDesc: 'Mostra os seus eventos, os dos espaços de que você participa e os prazos das tarefas direto no aplicativo de calendário do celular, com os alarmes. O celular passa a avisar sozinho, mesmo sem o NowFind.',
        semNav: 'Este navegador não permite avisos com a tela fechada. Use o Chrome (Android) ou o Safari com o app instalado na tela de início (iPhone).', dicaTeste: 'Dica: bloqueie a tela e espere.', tipoLeitura: 'o celular' }
    : { secao: 'Lembretes e agenda', item: 'Lembretes e agenda externa', itemSub: 'Avisos do NowFind neste computador e a agenda no Google Agenda, Apple ou Outlook', titulo: 'Lembretes e agenda externa',
        avisosTit: 'Lembretes neste computador', avisosDesc: 'O NowFind avisa neste computador na hora dos seus eventos, mesmo com a aba fechada (o navegador precisa estar aberto).',
        onde: 'neste computador', statusAtivo: 'Avisos neste computador: ativos', statusOff: 'Avisos neste computador: desligados',
        agendaTit: 'Agenda em outros aplicativos', agendaDesc: 'Mostra os seus eventos, os dos espaços de que você participa e os prazos das tarefas no Google Agenda, no Calendário da Apple ou no Outlook, com os alarmes.',
        semNav: 'Este navegador não permite avisos fora do aplicativo. Use o Chrome, o Edge ou o Firefox atualizados.', dicaTeste: 'Dica: troque de aba e espere.', tipoLeitura: 'o aplicativo de calendário' };
  function ehIOS() { return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function instalado() { return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true; }
  /* o aparelho consegue receber avisos com a tela fechada? */
  function suporte() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      return { ok: false, motivo: ehIOS() && !instalado() ? 'ios' : 'navegador' };
    }
    if (ehIOS() && !instalado()) return { ok: false, motivo: 'ios' };
    return { ok: true };
  }
  function chaveParaBytes(b64) {
    var pad = '='.repeat((4 - b64.length % 4) % 4), base = (b64 + pad).replace(/-/g, '+').replace(/_/g, '/'), raw = atob(base), out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }
  async function registro() {
    var r = await navigator.serviceWorker.getRegistration();
    if (!r) r = await navigator.serviceWorker.register('/sw.js');
    try { await r.update(); } catch (e) {}
    return await navigator.serviceWorker.ready;
  }
  var estado = { ativo: false, permissao: 'default' };
  NowFindEstado();
  async function NowFindEstado() {
    try {
      if (!suporte().ok) return estado;
      var reg = await navigator.serviceWorker.getRegistration();
      var sub = reg ? await reg.pushManager.getSubscription() : null;
      estado.ativo = !!sub && Notification.permission === 'granted';
      estado.permissao = Notification.permission;
    } catch (e) {}
    return estado;
  }

  function abrir() {
    if (typeof tokenAtual !== 'function' || !tokenAtual()) return;
    var fundo = h('div', 'nf-v-modal'), folha = h('div', 'nf-v-folha nf-cel-folha');
    folha.setAttribute('role', 'dialog'); folha.setAttribute('aria-label', T.titulo);
    fundo.appendChild(folha); document.body.appendChild(fundo);
    function fechar() { fundo.remove(); document.removeEventListener('keydown', tecla, true); }
    function tecla(e) { if (e.key === 'Escape') { e.stopPropagation(); fechar(); } }
    document.addEventListener('keydown', tecla, true);
    fundo.addEventListener('click', function (e) { if (e.target === fundo) fechar(); });
    folha.appendChild(h('h3', null, T.titulo));

    /* ---------- 1. lembretes com a tela fechada ---------- */
    var s1 = h('div', 'nf-cel-sec'); s1.setAttribute('data-sec', 'avisos');
    s1.appendChild(h('h4', null, T.avisosTit));
    s1.appendChild(h('p', null, T.avisosDesc));
    var status = h('div', 'nf-cel-linha'); s1.appendChild(status);
    var msg = h('div'); s1.appendChild(msg);
    var diagBox = h('div'); diagBox.setAttribute('data-sec', 'diagnostico'); s1.appendChild(diagBox);
    var prefsBox = h('div'); s1.appendChild(prefsBox);
    folha.appendChild(s1);
    function mostrar(tipo, texto) { msg.textContent = ''; if (texto) { var d = h('div', tipo === 'erro' ? 'nf-cel-erro' : (tipo === 'ok' ? 'nf-cel-info' : 'nf-cel-aviso'), texto); msg.appendChild(d); } }
    function botao(txt, cls, fn) { var b = h('button', 'nf-cel-botao ' + (cls || ''), txt); b.type = 'button'; b.addEventListener('click', fn); return b; }
    var sup = suporte();
    var sub = null, prefs = null;
    async function atualizarEstado() {
      status.textContent = '';
      if (!sup.ok) {
        var av = sup.motivo === 'ios'
          ? 'No iPhone e no iPad os avisos só funcionam com o NowFind instalado na tela de início. Abra o NowFind no Safari, toque em Compartilhar e depois em "Adicionar à Tela de Início". Abra o NowFind por esse ícone e volte aqui.'
          : T.semNav;
        status.appendChild(h('span', 'nf-cel-chip nf-off', 'Indisponível neste aparelho'));
        mostrar('aviso', av); prefsBox.textContent = ''; return;
      }
      var reg = null;
      try { reg = await registro(); sub = await reg.pushManager.getSubscription(); }
      catch (er) {
        status.appendChild(h('span', 'nf-cel-chip nf-off', 'Não foi possível preparar os avisos'));
        mostrar('erro', 'Não consegui preparar o serviço de avisos neste aparelho. Atualize a página e tente de novo. Se continuar, confira se o arquivo sw.js do NowFind está no ar.');
        prefsBox.textContent = ''; return;
      }
      var e = await api(URL_PUSH, '/estado' + (sub ? '?endpoint=' + encodeURIComponent(sub.endpoint) : ''), 'GET');
      prefs = e.j && e.j.prefs;
      var ativo = !!(sub && e.j && e.j.este_aparelho && Notification.permission === 'granted');
      estado.ativo = ativo; if (window.NFHomeAtualizar) window.NFHomeAtualizar();
      var chip = h('span', 'nf-cel-chip ' + (ativo ? 'nf-on' : 'nf-off'), ativo ? 'Ativo ' + T.onde : 'Desligado ' + T.onde); chip.setAttribute('data-estado', ativo ? 'ativo' : 'desligado'); status.appendChild(chip);
      if (e.j && e.j.aparelhos > 0) status.appendChild(h('span', null, e.j.aparelhos + (e.j.aparelhos === 1 ? ' aparelho com avisos' : ' aparelhos com avisos')));
      if (Notification.permission === 'denied') mostrar('erro', 'As notificações estão bloqueadas para este site. Libere nas configurações do navegador e tente de novo.');
      var acoes = h('div', 'nf-cel-linha');
      if (!ativo) { var b1 = botao('Ativar ' + T.onde, 'nf-prim', ativar); b1.setAttribute('data-acao', 'ativar-avisos'); acoes.appendChild(b1); }
      else {
        var b2 = botao('Enviar um teste agora', '', testar); b2.setAttribute('data-acao', 'testar-avisos'); acoes.appendChild(b2);
        var b4 = botao(MOVEL ? 'Testar com a tela bloqueada (em 1 minuto)' : 'Enviar teste em 1 minuto', 'nf-prim', testarDepois); b4.setAttribute('data-acao', 'testar-bloqueado'); acoes.appendChild(b4);
        var b3 = botao('Desativar ' + T.onde, 'nf-perigo', desativar); b3.setAttribute('data-acao', 'desativar-avisos'); acoes.appendChild(b3);
      }
      var bvf = botao('Verificar avisos', '', diagnosticar); bvf.setAttribute('data-acao', 'verificar-avisos'); acoes.appendChild(bvf);
      status.appendChild(acoes);
      if (ativo) {
        var det = document.createElement('details'); det.setAttribute('data-sec', 'ajuda-bloqueio'); det.style.margin = '6px 0 0';
        var sm = h('summary', null, MOVEL ? 'Não apareceu com a tela bloqueada?' : 'Não apareceu o aviso?'); sm.style.cssText = 'cursor:pointer;font-weight:700;font-size:13px'; det.appendChild(sm);
        var ajuda = h('div');
        ajuda.innerHTML = MOVEL
          ? '<ul><li><b>iPhone:</b> em Ajustes &gt; Notificações &gt; NowFind (o ícone da tela de início), ative "Tela Bloqueada" e "Alertas". Desligue o modo Foco ou Não Perturbe. O NowFind precisa estar instalado na tela de início e o iPhone com iOS 16.4 ou mais novo.</li><li><b>Android:</b> em Configurações &gt; Apps &gt; Chrome (ou NowFind) &gt; Notificações, permita e ative "Mostrar na tela de bloqueio". Em Bateria, deixe o app "Sem restrições" e desligue a economia de bateria agressiva.</li><li>Com o celular no silencioso, o aviso aparece, mas sem som.</li></ul>'
          : '<ul><li>O navegador precisa estar aberto (pode estar em segundo plano).</li><li>Confira se este site tem permissão de notificações no navegador e se o modo Não Perturbe do sistema está desligado.</li></ul>';
        det.appendChild(ajuda); status.appendChild(det);
      }
      desenharPrefs();
    }
    async function ativar() {
      mostrar('', '');
      try {
        var perm = await Notification.requestPermission();
        if (perm !== 'granted') { mostrar('erro', 'Sem a permissão do navegador não dá para avisar. Toque em "Permitir" quando o navegador perguntar.'); return atualizarEstado(); }
        var k = await api(URL_PUSH, '/chave', 'GET');
        if (!k.j.ok) throw new Error(k.j.erro || 'Não consegui a chave de segurança.');
        var reg = await registro();
        var s = await reg.pushManager.getSubscription();
        if (!s) s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveParaBytes(k.j.chave) });
        var js = s.toJSON();
        var r = await api(URL_PUSH, '/inscrever', 'POST', { endpoint: js.endpoint, keys: js.keys, agente: navigator.userAgent.slice(0, 150), tz: (Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo') });
        if (!r.j.ok) throw new Error(r.j.erro || 'Não foi possível ativar.');
        mostrar('ok', 'Pronto! Os avisos estão ativos ' + T.onde + '. Toque em "Enviar um teste agora" para conferir.');
      } catch (e) { mostrar('erro', 'Não consegui ativar os avisos: ' + (e.message || 'erro desconhecido') + '. Confira se o NowFind está instalado/atualizado e tente de novo.'); }
      await atualizarEstado();
    }
    async function desativar() {
      try { var reg = await registro(); var s = await reg.pushManager.getSubscription(); if (s) { var ep = s.endpoint; await s.unsubscribe(); await api(URL_PUSH, '/cancelar', 'POST', { endpoint: ep }); } } catch (e) {}
      mostrar('ok', 'Avisos desativados ' + T.onde + '.'); await atualizarEstado();
    }
    async function testar() {
      var r = await api(URL_PUSH, '/testar', 'POST');
      if (!r.j.ok) { mostrar('erro', r.j.erro || 'Não foi possível enviar o teste.'); return; }
      var det = r.j.detalhes || [];
      if (!det.length) { mostrar('ok', r.j.enviados ? 'Teste enviado. Em alguns segundos deve aparecer uma notificação. ' + T.dicaTeste : 'O serviço de avisos do aparelho não aceitou o envio agora. Tente ativar de novo.'); return; }
      msg.textContent = '';
      det.forEach(function (d) { var e = explicar(d); msg.appendChild(h('div', e.ok ? 'nf-cel-info' : 'nf-cel-erro', e.texto + (e.ok ? ' ' + T.dicaTeste : ''))); });
      diagnosticar();
    }
    function hora(iso) { var d = new Date(iso); return isNaN(d.getTime()) ? '' : ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
    function nomeServico(host) { host = String(host || ''); if (/apple/.test(host)) return 'A Apple'; if (/google|fcm/.test(host)) return 'O Google'; if (/mozilla/.test(host)) return 'O Firefox'; if (/windows|microsoft|notify/.test(host)) return 'A Microsoft'; return host ? 'O serviço ' + host : 'O serviço de avisos'; }
    /* traduz a resposta do serviço de avisos (Apple, Google...) para uma frase clara */
    function explicar(d) {
      var nome = nomeServico(d.host), st = Number(d.status), mot = d.motivo ? ' (' + String(d.motivo).replace(/[{}"]/g, '').slice(0, 120) + ')' : '';
      if (st >= 200 && st < 300) return { ok: true, texto: nome + ' aceitou o aviso (código ' + st + '). Se não apareceu no aparelho, o problema está nele: confira as permissões e se o sw.js novo está ativo (veja a verificação abaixo).' };
      if (st === 404 || st === 410) return { ok: false, texto: nome + ' diz que esta inscrição não existe mais (código ' + st + '). Desative e ative os avisos de novo neste aparelho.' };
      if (st === 401 || st === 403) return { ok: false, texto: nome + ' recusou a assinatura de segurança do NowFind (código ' + st + mot + '). Desative e ative os avisos de novo; se continuar, me mande este texto.' };
      if (st === 413) return { ok: false, texto: 'O aviso ficou grande demais para o serviço (código 413).' };
      if (st === 429) return { ok: false, texto: nome + ' limitou os envios por enquanto (código 429). Espere alguns minutos.' };
      if (st === 0) return { ok: false, texto: 'O servidor do NowFind não conseguiu falar com ' + nome.toLowerCase() + mot + '.' };
      return { ok: false, texto: nome + ' respondeu com o código ' + st + mot + '.' };
    }
    /* passo a passo: onde a cadeia dos avisos quebra */
    async function diagnosticar() {
      diagBox.textContent = '';
      var lista = h('div', 'nf-cel-sec'); lista.style.margin = '10px 0'; lista.appendChild(h('h4', null, 'Verificação dos avisos'));
      function item(ok, titulo, detalhe) {
        var d = h('div', 'nf-cel-linha'); d.style.alignItems = 'flex-start'; d.setAttribute('data-diag', ok === true ? 'ok' : (ok === false ? 'atencao' : 'info'));
        var m = h('span', 'nf-cel-chip ' + (ok === true ? 'nf-on' : (ok === false ? 'nf-off' : '')), ok === true ? 'OK' : (ok === false ? 'Atenção' : 'Info')); m.style.flex = 'none'; d.appendChild(m);
        var t = h('div'); t.style.flex = '1'; t.appendChild(h('b', null, titulo));
        if (detalhe) { var x = h('div', null, detalhe); x.style.cssText = 'font-size:12.5px;opacity:.85;line-height:1.45'; t.appendChild(x); }
        d.appendChild(t); lista.appendChild(d);
      }
      diagBox.appendChild(lista);
      var inst = instalado();
      if (ehIOS()) item(inst, 'NowFind aberto pelo ícone da tela de início', inst ? 'Sim.' : 'Não. No iPhone os avisos só funcionam com o NowFind aberto pelo ícone da tela de início (Safari > Compartilhar > Adicionar à Tela de Início).');
      var perm = Notification.permission;
      item(perm === 'granted', 'Permissão de notificações', perm === 'granted' ? 'Concedida.' : (perm === 'denied' ? 'Negada. No iPhone: Ajustes > Notificações > NowFind. No computador: configurações do site no navegador.' : 'Ainda não concedida. Toque em "Ativar".'));
      var reg = null; try { reg = await navigator.serviceWorker.getRegistration(); } catch (e) {}
      if (!reg) item(false, 'Serviço de avisos (sw.js)', 'Não está registrado neste aparelho. Recarregue o NowFind.');
      else {
        item(!!reg.active, 'Serviço de avisos (sw.js) ativo', reg.active ? 'Ativo.' : 'Ainda instalando. Espere um pouco e verifique de novo.');
        if (reg.waiting) item(false, 'Existe uma atualização do sw.js esperando', 'Feche o NowFind por completo (no iPhone, deslize para cima e solte) e abra de novo pelo ícone. Depois verifique outra vez.');
      }
      try {
        var rr = await fetch('/sw.js?v=' + Date.now(), { cache: 'no-store' });
        var tx = rr.ok ? await rr.text() : '';
        var tem = /showNotification/.test(tx) && /addEventListener\(\s*['"]push['"]/.test(tx);
        item(rr.ok ? tem : false, 'O arquivo sw.js publicado tem o bloco de avisos', !rr.ok ? 'Não consegui ler o arquivo /sw.js.' : (tem ? 'Sim.' : 'Não. Cole o bloco de avisos no final do sw.js (passo 3 do pacote) e salve (commit).'));
      } catch (e) { item(null, 'O arquivo sw.js publicado tem o bloco de avisos', 'Não consegui conferir agora.'); }
      var sub = null; try { sub = reg ? await reg.pushManager.getSubscription() : null; } catch (e) {}
      var hostSub = ''; try { hostSub = sub ? new URL(sub.endpoint).host : ''; } catch (e) {}
      item(!!sub, 'Inscrição de avisos neste aparelho', sub ? 'Sim, pelo serviço ' + nomeServico(hostSub).toLowerCase().replace(/^(a|o) /, '') + '.' : 'Não. Toque em "Ativar".');
      var e = await api(URL_PUSH, '/estado' + (sub ? '?endpoint=' + encodeURIComponent(sub.endpoint) : ''), 'GET'); var ej = e.j || {};
      item(!!ej.este_aparelho, 'Este aparelho está registrado no servidor', ej.este_aparelho ? 'Sim.' : 'Não. Desative e ative os avisos de novo.');
      var idade = ej.cron_ultima ? (Date.now() - new Date(ej.cron_ultima).getTime()) / 60000 : null;
      item(idade !== null && idade < 3, 'Verificador de cada minuto (gatilho da Cloudflare)', idade === null ? 'Nunca rodou. Falta criar o gatilho: Cloudflare > nowfind-ia > Settings > Triggers > Cron Triggers > Add > * * * * *' : (idade < 3 ? 'Rodando (última vez há ' + Math.max(0, Math.round(idade)) + ' min).' : 'Parou há ' + Math.round(idade) + ' min. Confira o gatilho * * * * * na Cloudflare.'));
      var ult = ej.ultimos || [];
      if (!ult.length) item(null, 'Últimos envios do servidor', 'Ainda nenhum. Toque em "Enviar um teste agora".');
      else ult.slice(0, 3).forEach(function (x) { var ex = explicar({ host: x.host, status: x.status, motivo: x.motivo }); item(ex.ok, 'Envio (' + (x.origem || 'aviso') + ') às ' + hora(x.quando), ex.texto); });
    }
    async function testarDepois() {
      var r = await api(URL_PUSH, '/testar', 'POST', { em_minutos: 1 });
      if (!r.j.ok) mostrar('erro', r.j.erro || 'Não foi possível agendar o teste.');
      else mostrar('ok', MOVEL ? 'Agendado! Agora bloqueie o celular e espere até 2 minutos. O aviso deve aparecer na tela de bloqueio.' : 'Agendado! Troque de aba ou minimize o navegador e espere até 2 minutos.');
    }
    function linhaPref(rotulo, controle, dica) { var l = h('div', 'nf-cel-linha'); var lb = h('label', null, rotulo); if (dica) { var s = h('small', null, dica); s.style.cssText = 'display:block;font-weight:500;opacity:.7'; lb.appendChild(s); } l.appendChild(lb); l.appendChild(controle); return l; }
    function sel(opcoes, valor, aoMudar, rotulo) { var s = document.createElement('select'); s.setAttribute('aria-label', rotulo); opcoes.forEach(function (o) { var x = h('option', null, o[1]); x.value = o[0]; s.appendChild(x); }); s.value = valor == null ? '' : String(valor); s.addEventListener('change', function () { aoMudar(s.value); }); return s; }
    function salvarPref(corpo) { return api(URL_PUSH, '/prefs', 'POST', corpo).then(function (r) { if (!r.j.ok) mostrar('erro', r.j.erro || 'Não foi possível salvar.'); else { prefs = r.j.prefs; mostrar('', ''); } }); }
    function desenharPrefs() {
      prefsBox.textContent = ''; if (!prefs) return;
      var tit = h('h4', null, 'Quando avisar'); tit.style.marginTop = '14px'; prefsBox.appendChild(tit);
      var ant = [['', 'Não avisar'], ['0', 'Na hora'], ['5', '5 minutos antes'], ['10', '10 minutos antes'], ['15', '15 minutos antes'], ['30', '30 minutos antes'], ['60', '1 hora antes']];
      var ck = document.createElement('input'); ck.type = 'checkbox'; ck.checked = !!prefs.eventos; ck.setAttribute('aria-label', 'Avisar dos meus eventos'); ck.addEventListener('change', function () { salvarPref({ eventos: ck.checked }); });
      prefsBox.appendChild(linhaPref('Meus eventos (usa o lembrete de cada evento)', ck));
      prefsBox.appendChild(linhaPref('Evento sem lembrete próprio', sel(ant, prefs.padrao_min, function (v) { salvarPref({ padrao_min: v }); }, 'Evento sem lembrete'), 'Avisar mesmo assim, com esta antecedência'));
      prefsBox.appendChild(linhaPref('Eventos dos Espaços', sel(ant.map(function (a) { return a[0] === '' ? ['0', 'Não avisar'] : a; }).filter(function (a, i) { return !(a[0] === '0' && a[1] === 'Na hora'); }), prefs.espaco_min, function (v) { salvarPref({ espaco_min: v }); }, 'Eventos dos espaços'), 'Só os que você participa'));
      var horas = [['', 'Desligado']]; for (var i = 6; i <= 11; i++) horas.push([('0' + i).slice(-2) + ':00', ('0' + i).slice(-2) + ':00']);
      prefsBox.appendChild(linhaPref('Resumo do dia', sel(horas, prefs.resumo_hora, function (v) { salvarPref({ resumo_hora: v || null, tz: (Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo') }); }, 'Resumo do dia'), 'Compromissos, prazos de hoje e atrasadas'));
    }
    atualizarEstado();

    /* ---------- 2. agenda no celular ---------- */
    var s2 = h('div', 'nf-cel-sec'); s2.setAttribute('data-sec', 'agenda');
    s2.appendChild(h('h4', null, T.agendaTit));
    s2.appendChild(h('p', null, T.agendaDesc));
    var feedBox = h('div'); s2.appendChild(feedBox); folha.appendChild(s2);
    async function pintarFeed(dados) {
      feedBox.textContent = '';
      if (!dados.existe) {
        var g = botao('Criar o link da minha agenda', 'nf-prim', async function () { var r = await api(URL_FEED, '', 'POST', { acao: 'gerar' }); if (r.j.ok) pintarFeed(r.j); }); g.setAttribute('data-acao', 'gerar-link'); feedBox.appendChild(g); return;
      }
      var u = dados.url, web = u.replace(/^https:/, 'webcal:');
      var l = h('div', 'nf-cel-linha'); var inp = document.createElement('input'); inp.type = 'text'; inp.readOnly = true; inp.value = u; inp.className = 'nf-cel-url'; inp.setAttribute('aria-label', 'Link da agenda'); inp.id = 'nfCelUrl'; l.appendChild(inp);
      var cp = botao('Copiar link', '', function () { try { navigator.clipboard.writeText(u); cp.textContent = 'Copiado!'; setTimeout(function () { cp.textContent = 'Copiar link'; }, 1800); } catch (e) { inp.select(); } }); cp.setAttribute('data-acao', 'copiar-link'); l.appendChild(cp); feedBox.appendChild(l);
      var l2 = h('div', 'nf-cel-linha');
      var a1 = h('a', 'nf-cel-botao nf-prim', MOVEL ? 'Adicionar no iPhone (Calendário)' : 'Adicionar no Calendário da Apple'); a1.href = web; a1.setAttribute('data-acao', 'webcal'); l2.appendChild(a1);
      var a2 = h('a', 'nf-cel-botao', 'Adicionar no Google Agenda'); a2.href = 'https://calendar.google.com/calendar/u/0/r?cid=' + encodeURIComponent(web); a2.target = '_blank'; a2.rel = 'noopener'; a2.setAttribute('data-acao', 'google'); l2.appendChild(a2); feedBox.appendChild(l2);
      var det = document.createElement('details'); det.style.margin = '8px 0';
      var sm = h('summary', null, 'Como adicionar passo a passo'); sm.style.cssText = 'cursor:pointer;font-weight:700;font-size:13px'; det.appendChild(sm);
      var ol = h('div');
      ol.innerHTML = MOVEL
        ? '<p><b>iPhone:</b> toque em "Adicionar no iPhone". O Calendário abre e pergunta se você quer assinar: confirme.</p><p><b>Android / Google Agenda:</b> toque em "Adicionar no Google Agenda" (abre no navegador, entre com a sua conta do Google e confirme). Depois o calendário "NowFind" aparece no aplicativo Google Agenda. Se não aparecer, abra o Google Agenda no computador, vá em Outras agendas, "De um URL", e cole o link.</p>'
        : '<p><b>Google Agenda:</b> clique em "Adicionar no Google Agenda" e confirme com a sua conta. O calendário "NowFind" aparece em Outras agendas.</p><p><b>Calendário da Apple (Mac):</b> clique em "Adicionar no Calendário da Apple" e confirme a assinatura.</p><p><b>Outlook e outros:</b> copie o link e use a opção "Assinar calendário da Internet" ou "Adicionar por URL".</p>';
      det.appendChild(ol); feedBox.appendChild(det);
      feedBox.appendChild(h('div', 'nf-cel-info', 'Atenção: o link é secreto, quem tiver o link vê a sua agenda. A agenda no outro aplicativo é só de leitura (eventos criados lá não voltam para o NowFind) e pode demorar de alguns minutos até algumas horas para atualizar, conforme o aplicativo de calendário.'));
      var l3 = h('div', 'nf-cel-linha');
      l3.appendChild(botao('Gerar um novo link', '', async function () { if (!confirm('O link atual para de funcionar. Quem assinou precisa adicionar o novo. Continuar?')) return; var r = await api(URL_FEED, '', 'POST', { acao: 'gerar' }); if (r.j.ok) pintarFeed(r.j); }));
      var bd = botao('Desativar o link', 'nf-perigo', async function () { if (!confirm('Desativar o link da agenda? A agenda deixa de receber os eventos.')) return; var r = await api(URL_FEED, '', 'POST', { acao: 'revogar' }); if (r.j.ok) pintarFeed(r.j); }); bd.setAttribute('data-acao', 'desativar-link'); l3.appendChild(bd);
      feedBox.appendChild(l3);
    }
    api(URL_FEED, '', 'GET').then(function (r) { pintarFeed(r.j && r.j.ok ? r.j : { existe: false }); });

    var ac = h('div', 'nf-v-acoes'); var bf = h('button', 'nf-v-btn nf-v-prim', 'Fechar'); bf.type = 'button'; bf.addEventListener('click', fechar); ac.appendChild(bf); folha.appendChild(ac);
  }
  window.NowFindCelular = { movel: MOVEL, abrir: abrir, estado: function () { return estado; }, atualizarEstado: NowFindEstado, suporte: suporte };

  /* seção "Celular" dentro das Configurações */
  (function () {
    var f = document.querySelector('#modalConfig .folha');
    if (!f || document.getElementById('cfgCelularSec')) return;
    var sec = document.createElement('div'); sec.id = 'cfgCelularSec';
    var rot = document.createElement('label'); rot.textContent = T.secao; sec.appendChild(rot);
    var b = document.createElement('button'); b.type = 'button'; b.id = 'btnCelularCfg';
    b.style.cssText = 'display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:12px 14px;border-radius:14px;border:1px solid var(--borda,#DDDDE8);background:transparent;color:inherit;font:inherit;cursor:pointer';
    var t = document.createElement('span'); t.style.cssText = 'flex:1;min-width:0';
    var t1 = document.createElement('b'); t1.style.display = 'block'; t1.textContent = T.item;
    var t2 = document.createElement('small'); t2.id = 'cfgCelularStatus'; t2.style.cssText = 'display:block;color:inherit;opacity:.75;margin-top:2px;font-size:12.5px'; t2.textContent = T.itemSub;
    t.appendChild(t1); t.appendChild(t2); b.appendChild(t);
    var seta = document.createElement('span'); seta.textContent = '›'; seta.style.cssText = 'font-size:22px;opacity:.5'; b.appendChild(seta);
    b.addEventListener('click', function () { var x = document.getElementById('modalConfig'); if (x) x.classList.add('oculto'); abrir(); });
    sec.appendChild(b);
    var ref = f.querySelector('p.dica');
    if (ref) f.insertBefore(sec, ref); else f.appendChild(sec);
    function status() {
      var el = document.getElementById('cfgCelularStatus'); if (!el) return;
      NowFindEstado().then(function (e) { el.textContent = suporte().ok ? (e.ativo ? T.statusAtivo : T.statusOff) : T.itemSub; });
    }
    ['btnConfigHome', 'btnConfigLateral', 'btnConfig'].forEach(function (id) { var x = document.getElementById(id); if (x) x.addEventListener('click', function () { setTimeout(status, 50); }); });
    status();
  })();
})();
/* ===== AJUSTES 53 - FIM ===== */

/* ===== AJUSTES 54 - TELA INICIAL MODERNA (sem o clima) ===== */
(function () {
  if (window.NFHome || !document.getElementById('view-home')) return;
  window.NFHome = true;
  var estilo = document.createElement('style');
  estilo.id = 'nfEstiloHome';
  estilo.textContent = [
    '.home-clima{display:none!important}',
    '.home-coluna-lateral{display:flex;flex-direction:column;gap:16px}',
    /* faixa principal */
    '#view-home .home-cabecalho{position:relative;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:14px 22px;align-items:center;padding:26px 28px;margin:0 0 16px;border-radius:28px;color:var(--on-acento,#fff);background:var(--grad-acento,linear-gradient(135deg,#4F46E5,#2F5BFF));box-shadow:0 20px 48px rgba(0,0,0,.28);overflow:hidden}',
    '#view-home .home-cabecalho::before{content:"";position:absolute;right:-70px;top:-90px;width:300px;height:300px;border-radius:50%;background:rgba(255,255,255,.12);pointer-events:none}',
    '#view-home .home-cabecalho::after{content:"";position:absolute;right:120px;bottom:-120px;width:240px;height:240px;border-radius:50%;background:rgba(255,255,255,.08);pointer-events:none}',
    '#view-home .home-saudacao,#view-home .home-cab-acoes,#view-home .nf-hero-linha{position:relative;z-index:1}',
    '#view-home .home-saudacao small,#view-home .home-saudacao h1,#view-home .home-saudacao p{color:inherit}',
    '#view-home .home-saudacao small{opacity:.8;letter-spacing:1.5px}',
    '#view-home .home-saudacao p{opacity:.92}',
    '#view-home .home-cab-acoes{display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end}',
    '#view-home .home-cab-acoes button{display:inline-flex;align-items:center;gap:7px;padding:10px 16px;border-radius:14px;color:inherit;background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.38);font-weight:700;box-shadow:none;backdrop-filter:blur(6px)}',
    '#view-home .home-cab-acoes button.btn-prim{background:#fff;color:#14172B;border-color:#fff}',
    '#view-home .home-cab-acoes button svg{width:17px;height:17px;flex:none}',
    '.nf-hero-linha{grid-column:1/-1;display:flex;gap:10px;flex-wrap:wrap;align-items:stretch}',
    '.nf-hero-chip{display:inline-flex;align-items:center;gap:8px;padding:9px 15px;border-radius:999px;background:rgba(255,255,255,.2);border:1px solid rgba(255,255,255,.3);font-weight:700;font-size:13px}',
    '.nf-hero-chip b{font-size:17px}',
    '.nf-hero-chip.nf-alerta{background:rgba(229,32,46,.9);border-color:transparent}',
    /* atalhos para os ambientes */
    '#view-home .home-ambientes{grid-template-columns:repeat(auto-fit,minmax(190px,1fr))!important}',
    '#view-home .home-ambiente{padding:12px 14px;border-radius:20px;box-shadow:0 6px 18px rgba(0,0,0,.1)}',
    '#view-home .home-ambiente:hover{transform:translateY(-2px)}',
    '#view-home .home-amb-texto>span{display:none}',
    '#view-home .home-amb-seta{opacity:.45}',
    /* cartões */
    '#view-home .home-card{border-radius:26px;box-shadow:0 12px 34px rgba(0,0,0,.14)}',
    '#view-home .home-card-topo{background:transparent!important;border-bottom:1px solid var(--borda,rgba(127,127,127,.25))}',
    /* próximo compromisso */
    '.nf-prox{padding:20px 22px;position:relative;overflow:hidden}',
    '.nf-prox small{display:block;font-size:10.5px;font-weight:800;letter-spacing:1.4px;opacity:.65}',
    '.nf-prox h3{margin:6px 0 4px;font-size:20px;line-height:1.25}',
    '.nf-prox .nf-prox-qdo{font-size:14px;opacity:.85}',
    '.nf-prox .nf-prox-cont{display:inline-block;margin-top:10px;padding:5px 13px;border-radius:999px;font-weight:800;font-size:13px;background:var(--grad-acento,var(--azul,#2F5BFF));color:var(--on-acento,#fff)}',
    /* iPhone: o app já põe uma engrenagem no botão; aqui ficam só um ícone, sem duplicar e sem texto */
    '@media (max-width:760px){',
    '#view-home .home-cabecalho{grid-template-columns:1fr;padding:20px}',
    '#view-home .home-cab-acoes{justify-content:flex-start;flex-wrap:nowrap}',
    'body.home-aberta #view-home #btnConfigHome{width:44px!important;height:44px!important;padding:0!important;justify-content:center!important;border-radius:14px!important;font-size:0!important}',
    'body.home-aberta #view-home #btnConfigHome::before{content:none!important;display:none!important}',
    'body.home-aberta #view-home #btnConfigHome span{display:none!important}',
    'body.home-aberta #view-home #btnConfigHome svg{width:20px;height:20px}',
    '}'
  ].join('\n');
  document.head.appendChild(estilo);

  function svg(c) { return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + c + '</svg>'; }
  var ICO = {
    engrenagem: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.9l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.9-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.9.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.9 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.9l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.9.3h0a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.9-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.9v0a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>'),
    mais: svg('<path d="M12 5v14M5 12h14"/>')
  };
  var cab = document.querySelector('#view-home .home-cabecalho');
  var acoes = cab && cab.querySelector('.home-cab-acoes');
  if (!cab || !acoes) return;
  /* ícones no lugar dos emojis */
  var bCfg = document.getElementById('btnConfigHome');
  if (bCfg) bCfg.innerHTML = ICO.engrenagem + '<span>Configurações</span>';
  var bNovo = document.getElementById('btnNovoEventoHome');
  if (bNovo) bNovo.innerHTML = ICO.mais + '<span>Evento</span>';
  var linha = document.createElement('div'); linha.className = 'nf-hero-linha'; linha.id = 'nfHeroResumo';
  cab.appendChild(linha);
  var aside = document.querySelector('.home-coluna-lateral');
  var prox = null;
  if (aside) {
    prox = document.createElement('section'); prox.className = 'home-card nf-prox'; prox.id = 'nfProximo';
    aside.insertBefore(prox, aside.firstChild);
  }

  function fmtHora(d) { return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function mesmoDia(a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
  function cont(ms) {
    var m = Math.round(ms / 60000);
    if (m <= 0) return 'agora';
    if (m < 60) return 'em ' + m + ' min';
    var hh = Math.floor(m / 60), mm = m % 60;
    if (hh < 24) return 'em ' + hh + ' h' + (mm ? ' ' + mm + ' min' : '');
    return 'em ' + Math.round(hh / 24) + (Math.round(hh / 24) === 1 ? ' dia' : ' dias');
  }
  function tituloDe(ev) { return ev._proj && ev._proj.rotulo ? ev._proj.rotulo + ' · ' + ev.titulo : ev.titulo; }
  function contagens() {
    var hoje = new Date(), n = { eventos: 0, prazos: 0, atrasadas: 0 };
    (typeof homeEventos !== 'undefined' ? homeEventos : []).forEach(function (ev) {
      var i = new Date(ev.inicio), f = new Date(ev.fim);
      if (isNaN(i.getTime()) || isNaN(f.getTime())) return;
      var iniDia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()), fimDia = new Date(iniDia.getTime() + 86400000 - 1);
      if (i <= fimDia && f >= iniDia) n.eventos++;
    });
    var ymd = hoje.getFullYear() + '-' + ('0' + (hoje.getMonth() + 1)).slice(-2) + '-' + ('0' + hoje.getDate()).slice(-2);
    try {
      (dados.itens || []).forEach(function (i) {
        var p = String(i.prazo || '').slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(p) || i.status === 'validado' || i.status === 'realizado') return;
        if (p === ymd) n.prazos++; else if (p < ymd) n.atrasadas++;
      });
    } catch (e) {}
    return n;
  }
  function chip(html, cls) { var c = document.createElement('span'); c.className = 'nf-hero-chip' + (cls ? ' ' + cls : ''); c.innerHTML = html; return c; }
  function pintarHero() {
    var n = contagens();
    linha.textContent = '';
    linha.appendChild(chip('<b>' + n.eventos + '</b> ' + (n.eventos === 1 ? 'compromisso hoje' : 'compromissos hoje')));
    linha.appendChild(chip('<b>' + n.prazos + '</b> ' + (n.prazos === 1 ? 'prazo hoje' : 'prazos hoje')));
    if (n.atrasadas) linha.appendChild(chip('<b>' + n.atrasadas + '</b> ' + (n.atrasadas === 1 ? 'tarefa atrasada' : 'tarefas atrasadas'), 'nf-alerta'));
  }
  function pintarProximo() {
    if (!prox) return;
    var agora = new Date();
    var lista = (typeof homeEventos !== 'undefined' ? homeEventos : []).filter(function (ev) {
      return !Number(ev.dia_inteiro) && new Date(ev.fim) > agora && !isNaN(new Date(ev.inicio).getTime());
    }).sort(function (a, b) { return new Date(a.inicio) - new Date(b.inicio); });
    var ev = lista[0];
    prox.textContent = '';
    var peq = document.createElement('small'); peq.textContent = 'PRÓXIMO COMPROMISSO'; prox.appendChild(peq);
    var t = document.createElement('h3');
    if (!ev) {
      t.textContent = 'Nada marcado por enquanto'; prox.appendChild(t);
      var q0 = document.createElement('div'); q0.className = 'nf-prox-qdo'; q0.textContent = 'Use "+ Evento" para marcar o próximo compromisso.'; prox.appendChild(q0);
    } else {
      var ini = new Date(ev.inicio), fim = new Date(ev.fim), rolando = ini <= agora;
      t.textContent = tituloDe(ev); prox.appendChild(t);
      var q = document.createElement('div'); q.className = 'nf-prox-qdo';
      var dia = mesmoDia(ini, agora) ? 'hoje' : (mesmoDia(ini, new Date(agora.getTime() + 86400000)) ? 'amanhã' : ini.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }));
      q.textContent = dia + ', ' + fmtHora(ini) + ' às ' + fmtHora(fim) + (ev.local ? ' · ' + ev.local : ''); prox.appendChild(q);
      var c = document.createElement('span'); c.className = 'nf-prox-cont'; c.textContent = rolando ? 'Acontecendo agora' : cont(ini - agora); prox.appendChild(c);
    }
  }
  function pintar() { try { pintarHero(); pintarProximo(); } catch (e) {} }
  /* atualiza quando os eventos mudam e a cada minuto */
  if (typeof renderizarAgendaHome === 'function') { var rBase = renderizarAgendaHome; renderizarAgendaHome = function () { var r = rBase.apply(this, arguments); pintar(); return r; }; }
  window.NFHomeAtualizar = pintar;
  setInterval(pintar, 60000);
  pintar();
})();
/* ===== AJUSTES 54 - FIM ===== */
/* ===== AJUSTES 55 - LISTAS DO DIA A DIA (compras etc.) COM VOZ ===== */
(function () {
  if (window.NFListas) return;
  var aside = document.querySelector('#view-home .home-coluna-lateral');
  if (!aside) return;
  window.NFListas = true;
  if (typeof LISTAS_SYNC !== 'undefined' && LISTAS_SYNC.indexOf('listas') < 0) LISTAS_SYNC.push('listas');

  var MAX_GRAVACAO = 60;
  var st = { ativa: null, modo: '', gravando: false, fluxo: null, grav: null, timer: null, seg: 0, cancelar: false, ocupado: false, desfazer: null, tdesf: null };

  var estilo = document.createElement('style');
  estilo.textContent = [
    '.nf-ls{padding:18px 18px 16px}',
    '.nf-ls-topo{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}',
    '.nf-ls-topo small{font-size:10.5px;font-weight:800;letter-spacing:1.4px;opacity:.65}',
    '.nf-ls-topo h3{margin:2px 0 0;font-size:18px}',
    '.nf-ls-prog{font-size:12px;font-weight:800;opacity:.75;white-space:nowrap}',
    '.nf-ls-abas{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 10px}',
    '.nf-ls-aba{padding:6px 12px;border-radius:999px;border:1px solid var(--borda,rgba(127,127,127,.3));background:transparent;color:inherit;font:inherit;font-size:13px;font-weight:700;cursor:pointer}',
    '.nf-ls-aba.on{background:var(--azul,#2F5BFF);border-color:transparent;color:#fff}',
    '.nf-ls-entrada{display:flex;gap:8px;align-items:center;margin-bottom:8px}',
    '.nf-ls-entrada input{flex:1;min-width:0;padding:11px 13px;border-radius:14px;border:1px solid var(--borda,rgba(127,127,127,.3));background:transparent;color:inherit;font:inherit;font-size:15px}',
    '.nf-ls-bt{flex:none;width:42px;height:42px;border-radius:14px;border:1px solid var(--borda,rgba(127,127,127,.3));background:transparent;color:inherit;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0}',
    '.nf-ls-bt svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}',
    '.nf-ls-bt.prim{background:var(--azul,#2F5BFF);border-color:transparent;color:#fff}',
    '.nf-ls-bt.gravando{background:#E5202E;border-color:transparent;color:#fff;animation:nfLsPulso 1.1s infinite}',
    '@keyframes nfLsPulso{0%,100%{box-shadow:0 0 0 0 rgba(229,32,46,.5)}50%{box-shadow:0 0 0 8px rgba(229,32,46,0)}}',
    '.nf-ls-voz{display:none;align-items:center;justify-content:space-between;gap:8px;padding:8px 12px;margin-bottom:8px;border-radius:12px;background:color-mix(in srgb,var(--azul,#2F5BFF) 14%,transparent);font-size:13px;font-weight:700}',
    '.nf-ls-voz.on{display:flex}',
    '.nf-ls-voz button{background:none;border:0;color:inherit;font:inherit;font-weight:800;text-decoration:underline;cursor:pointer}',
    '.nf-ls-itens{list-style:none;margin:0;padding:0}',
    '.nf-ls-item{display:flex;align-items:center;gap:10px;padding:9px 2px;border-top:1px solid var(--borda,rgba(127,127,127,.18))}',
    '.nf-ls-item:first-child{border-top:0}',
    '.nf-ls-chk{flex:none;width:26px;height:26px;border-radius:9px;border:2px solid var(--borda,rgba(127,127,127,.55));background:transparent;color:#fff;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0}',
    '.nf-ls-chk svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round;opacity:0}',
    '.nf-ls-item.feito .nf-ls-chk{background:#22B573;border-color:#22B573}',
    '.nf-ls-item.feito .nf-ls-chk svg{opacity:1}',
    '.nf-ls-txt{flex:1;min-width:0;font-size:15px;line-height:1.3;word-break:break-word;cursor:text}',
    '.nf-ls-item.feito .nf-ls-txt{text-decoration:line-through;opacity:.5}',
    '.nf-ls-edit{flex:1;min-width:0;padding:6px 8px;border-radius:10px;border:1px solid var(--azul,#2F5BFF);background:transparent;color:inherit;font:inherit;font-size:15px}',
    '.nf-ls-x{flex:none;width:30px;height:30px;border:0;background:transparent;color:inherit;opacity:.45;font-size:18px;cursor:pointer;border-radius:8px}',
    '.nf-ls-x:hover{opacity:.9}',
    '.nf-ls-vazio{padding:12px 4px;font-size:14px;opacity:.7}',
    '.nf-ls-rodape{display:flex;gap:14px;flex-wrap:wrap;margin-top:10px}',
    '.nf-ls-rodape button,.nf-ls-vazio button{background:none;border:0;padding:4px 0;color:var(--azul,#2F5BFF);font:inherit;font-size:13px;font-weight:700;cursor:pointer}',
    '.nf-ls-aviso{margin-top:10px;padding:9px 12px;border-radius:12px;background:rgba(34,181,115,.16);font-size:13px;font-weight:700;display:flex;justify-content:space-between;gap:10px}',
    '.nf-ls-aviso.erro{background:rgba(229,32,46,.16)}',
    '.nf-ls-aviso button{background:none;border:0;color:inherit;font:inherit;font-weight:800;text-decoration:underline;cursor:pointer}'
  ].join('\n');
  document.head.appendChild(estilo);

  function svg(c) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + c + '</svg>'; }
  var ICO = {
    mic: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/>'),
    parar: svg('<rect x="6" y="6" width="12" height="12" rx="2"/>'),
    mais: svg('<path d="M12 5v14M5 12h14"/>'),
    ok: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>')
  };

  function novoId(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function listas() { if (!Array.isArray(dados.listas)) dados.listas = []; return dados.listas; }
  function acharLista(id) { return listas().filter(function (l) { return l.id === id; })[0] || null; }
  function atual() { var l = acharLista(st.ativa); if (!l && listas().length) { l = listas()[0]; st.ativa = l.id; } return l; }
  function limpo(t) { return String(t || '').replace(/\s+/g, ' ').trim(); }
  function chave(t) { return limpo(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function capital(t) { t = limpo(t); return t ? t.charAt(0).toUpperCase() + t.slice(1) : t; }
  function gravar() { try { salvarDados(); } catch (e) {} }

  /* separa uma fala ou texto em itens: "leite, pão e ovos" -> 3 itens */
  function separar(txt, falado) {
    var t = String(txt || '').replace(/\r/g, '\n');
    t = t.replace(/\s+e\s+/gi, ',');
    if (falado) {
      t = t.replace(/^\s*(por favor[, ]*)?(adicion(a|ar|e)|coloc(a|ar|e)|anota(r)?|p(õ|o)e|preciso (de )?comprar|preciso de|vou comprar|comprar|inclui(r)?)\s+/i, '');
      t = t.replace(/\s+(na|à|a|em minha|na minha)\s+lista( de [a-zçãé ]+)?\s*\.?\s*$/i, '');
      t = t.replace(/[.!?]+\s+/g, ',').replace(/[.!?]+$/g, '');
      t = t.replace(/\s+(e|mais|também|tamb[eé]m|al[eé]m disso|depois)\s+/gi, ',');
    }
    return t.split(/[,;\n]+/).map(function (x) {
      return capital(x.replace(/^[\s\-–•*]+/, '').replace(/^(e|mais|tamb[eé]m|depois)\s+/i, ''));
    }).filter(function (x) { return x && x.length <= 120; });
  }

  function adicionar(partes, origem) {
    var l = atual(); if (!l) return 0;
    var ja = {}; l.itens.forEach(function (i) { ja[chave(i.t)] = true; });
    var novos = [];
    partes.forEach(function (p) {
      var k = chave(p); if (!k || ja[k]) return; ja[k] = true;
      novos.push({ id: novoId('li'), t: p, f: false });
    });
    if (!novos.length) return 0;
    l.itens = novos.concat(l.itens);
    l.atualizadoEm = new Date().toISOString();
    gravar();
    st.desfazer = { lista: l.id, ids: novos.map(function (n) { return n.id; }) };
    return novos.length;
  }

  var secao = document.createElement('section');
  secao.className = 'home-card nf-ls'; secao.id = 'nfListas';
  var prox = document.getElementById('nfProximo');
  if (prox && prox.nextSibling) aside.insertBefore(secao, prox.nextSibling); else aside.appendChild(secao);

  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function aviso(msg, erro, comDesfazer) {
    var a = secao.querySelector('.nf-ls-aviso'); if (a) a.remove();
    a = el('div', 'nf-ls-aviso' + (erro ? ' erro' : ''));
    a.appendChild(el('span', '', msg));
    if (comDesfazer) {
      var b = el('button', '', 'Desfazer'); b.type = 'button';
      b.onclick = function () {
        var d = st.desfazer, l = d && acharLista(d.lista);
        if (l) { l.itens = l.itens.filter(function (i) { return d.ids.indexOf(i.id) < 0; }); gravar(); }
        st.desfazer = null; pintar();
      };
      a.appendChild(b);
    }
    secao.appendChild(a);
    clearTimeout(st.tdesf);
    st.tdesf = setTimeout(function () { if (a.parentNode) a.remove(); }, 9000);
  }

  function pintar() {
    if (st.gravando || st.ocupado) return;
    secao.textContent = '';
    var l = atual();
    var topo = el('div', 'nf-ls-topo');
    var tt = el('div'); tt.appendChild(el('small', '', 'LEMBRETES E TAREFAS')); tt.appendChild(el('h3', '', l ? l.nome : 'Listas'));
    topo.appendChild(tt);
    if (l && l.itens.length) {
      var f = l.itens.filter(function (i) { return i.f; }).length;
      topo.appendChild(el('span', 'nf-ls-prog', f + ' de ' + l.itens.length));
    }
    secao.appendChild(topo);

    /* abas */
    var abas = el('div', 'nf-ls-abas');
    listas().forEach(function (x) {
      var b = el('button', 'nf-ls-aba' + (l && x.id === l.id ? ' on' : ''), x.nome); b.type = 'button';
      b.onclick = function () { st.ativa = x.id; st.modo = ''; pintar(); };
      abas.appendChild(b);
    });
    var nova = el('button', 'nf-ls-aba', '+ Lista'); nova.type = 'button';
    nova.onclick = function () { st.modo = 'nova'; pintar(); };
    abas.appendChild(nova);
    if (listas().length) secao.appendChild(abas);

    /* nome da lista (nova ou renomear) */
    if (st.modo === 'nova' || st.modo === 'renomear') {
      var linhaN = el('div', 'nf-ls-entrada');
      var inN = el('input'); inN.type = 'text'; inN.maxLength = 40;
      inN.placeholder = st.modo === 'nova' ? 'Nome da lista (ex.: Compras, Casa)' : 'Novo nome';
      if (st.modo === 'renomear' && l) inN.value = l.nome;
      var ok = el('button', 'nf-ls-bt prim'); ok.type = 'button'; ok.innerHTML = ICO.ok; ok.setAttribute('aria-label', 'Salvar nome');
      var salvarNome = function () {
        var nome = limpo(inN.value); if (!nome) return;
        if (st.modo === 'nova') {
          var n = { id: novoId('ls'), nome: nome, itens: [], criadoEm: new Date().toISOString() };
          listas().push(n); st.ativa = n.id;
        } else if (l) { l.nome = nome; }
        st.modo = ''; gravar(); pintar();
      };
      ok.onclick = salvarNome;
      inN.addEventListener('keydown', function (e) { if (e.key === 'Enter') salvarNome(); if (e.key === 'Escape') { st.modo = ''; pintar(); } });
      linhaN.appendChild(inN); linhaN.appendChild(ok); secao.appendChild(linhaN);
      setTimeout(function () { try { inN.focus(); } catch (e) {} }, 30);
    }

    if (!l) {
      var vz = el('div', 'nf-ls-vazio', 'Anote seus lembretes e tarefas do dia e marque conforme for resolvendo.');
      vz.appendChild(document.createElement('br'));
      var bc = el('button', '', 'Criar minha lista de tarefas'); bc.type = 'button';
      bc.onclick = function () { var n = { id: novoId('ls'), nome: 'Tarefas do dia', itens: [], criadoEm: new Date().toISOString() }; listas().push(n); st.ativa = n.id; gravar(); pintar(); };
      vz.appendChild(bc);
      secao.appendChild(vz);
      return;
    }

    /* entrada de itens: texto + voz */
    var entrada = el('div', 'nf-ls-entrada');
    var inp = el('input'); inp.type = 'text'; inp.placeholder = 'Novo lembrete ou tarefa (ou fale vários)';
    inp.setAttribute('enterkeyhint', 'done'); inp.setAttribute('autocomplete', 'off');
    var add = el('button', 'nf-ls-bt prim'); add.type = 'button'; add.innerHTML = ICO.mais; add.setAttribute('aria-label', 'Adicionar');
    var mic = el('button', 'nf-ls-bt'); mic.type = 'button'; mic.innerHTML = ICO.mic; mic.id = 'nfListaMic'; mic.setAttribute('aria-label', 'Falar os lembretes');
    var enviar = function () {
      var partes = separar(inp.value, false);
      if (!partes.length) return;
      inp.value = '';
      adicionar(partes); pintar();
      var i2 = secao.querySelector('.nf-ls-entrada input'); if (i2) i2.focus();
    };
    add.onclick = enviar;
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') enviar(); });
    mic.onclick = function () { comecarVoz(); };
    entrada.appendChild(inp); entrada.appendChild(mic); entrada.appendChild(add);
    secao.appendChild(entrada);
    var faixa = el('div', 'nf-ls-voz'); faixa.id = 'nfListaVoz'; secao.appendChild(faixa);

    /* itens: pendentes primeiro, marcados no fim */
    var ord = l.itens.filter(function (i) { return !i.f; }).concat(l.itens.filter(function (i) { return i.f; }));
    if (!ord.length) {
      secao.appendChild(el('div', 'nf-ls-vazio', 'Nada por aqui. Digite, ou toque no microfone e fale: "ligar para o banco, pagar a conta de luz e buscar encomenda".'));
    } else {
      var ul = el('ul', 'nf-ls-itens');
      ord.forEach(function (i) {
        var li = el('li', 'nf-ls-item' + (i.f ? ' feito' : ''));
        var c = el('button', 'nf-ls-chk'); c.type = 'button'; c.innerHTML = ICO.ok;
        c.setAttribute('role', 'checkbox'); c.setAttribute('aria-checked', i.f ? 'true' : 'false'); c.setAttribute('aria-label', 'Marcar ' + i.t);
        c.onclick = function () { i.f = !i.f; l.atualizadoEm = new Date().toISOString(); gravar(); pintar(); };
        var tx = el('span', 'nf-ls-txt', i.t);
        tx.onclick = function () {
          var ed = el('input', 'nf-ls-edit'); ed.type = 'text'; ed.value = i.t; ed.maxLength = 120;
          li.replaceChild(ed, tx); ed.focus(); ed.select();
          var fim = false;
          var sair = function (salva) {
            if (fim) return; fim = true;
            var v = capital(ed.value);
            if (salva && v && v !== i.t) { i.t = v; l.atualizadoEm = new Date().toISOString(); gravar(); }
            pintar();
          };
          ed.addEventListener('keydown', function (e) { if (e.key === 'Enter') sair(true); if (e.key === 'Escape') sair(false); });
          ed.addEventListener('blur', function () { sair(true); });
        };
        var x = el('button', 'nf-ls-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Remover ' + i.t);
        x.onclick = function () { l.itens = l.itens.filter(function (y) { return y.id !== i.id; }); l.atualizadoEm = new Date().toISOString(); gravar(); pintar(); };
        li.appendChild(c); li.appendChild(tx); li.appendChild(x); ul.appendChild(li);
      });
      secao.appendChild(ul);
    }

    var rod = el('div', 'nf-ls-rodape');
    function rb(txt, fn) { var b = el('button', '', txt); b.type = 'button'; b.onclick = fn; rod.appendChild(b); }
    if (l.itens.some(function (i) { return i.f; })) {
      rb('Limpar concluídos', function () { l.itens = l.itens.filter(function (i) { return !i.f; }); l.atualizadoEm = new Date().toISOString(); gravar(); pintar(); });
      rb('Desmarcar todos', function () { l.itens.forEach(function (i) { i.f = false; }); l.atualizadoEm = new Date().toISOString(); gravar(); pintar(); });
    }
    rb('Renomear', function () { st.modo = 'renomear'; pintar(); });
    rb('Excluir lista', function () {
      if (l.itens.length && !confirm('Excluir a lista "' + l.nome + '" com ' + l.itens.length + ' item(ns)?')) return;
      dados.listas = listas().filter(function (x) { return x.id !== l.id; });
      st.ativa = null; gravar(); pintar();
    });
    secao.appendChild(rod);
  }

  /* ---------- voz ---------- */
  function faixaTxt(t, cancelavel) {
    var f = document.getElementById('nfListaVoz'); if (!f) return;
    f.textContent = ''; f.classList.add('on');
    f.appendChild(el('span', '', t));
    if (cancelavel) { var b = el('button', '', 'Cancelar'); b.type = 'button'; b.onclick = function () { pararVoz(true); }; f.appendChild(b); }
  }
  function fimVoz() {
    st.gravando = false;
    if (st.fluxo) { st.fluxo.getTracks().forEach(function (t) { t.stop(); }); st.fluxo = null; }
    clearInterval(st.timer); st.timer = null;
  }
  function pararVoz(cancelar) {
    st.cancelar = !!cancelar;
    if (st.grav && st.grav.state !== 'inactive') st.grav.stop(); else { fimVoz(); pintar(); }
  }
  async function transcrever(blob) {
    st.ocupado = true;
    var mic = document.getElementById('nfListaMic'); if (mic) { mic.classList.remove('gravando'); mic.innerHTML = ICO.mic; }
    faixaTxt('Entendendo o que você disse...', false);
    var msg = '', erro = false, n = 0;
    try {
      var amb = (typeof ambienteAtual === 'function' && ambienteAtual() === 'profissional') ? 'profissional' : 'pessoal';
      var r = await fetch(NOWFIND_IA_URL + '/api/audio', {
        method: 'POST',
        headers: { 'Content-Type': blob.type || 'application/octet-stream', 'X-NowFind-Tipo': amb, 'Authorization': 'Bearer ' + tokenAtual() },
        body: blob
      });
      var j = {}; try { j = await r.json(); } catch (e) {}
      if (!r.ok || !j.ok) throw new Error(j.erro || 'Não consegui entender o áudio.');
      var t = limpo(j.transcricao);
      if (!t) throw new Error('Não ouvi nada. Tente de novo, mais perto do microfone.');
      var partes = separar(t, true);
      n = adicionar(partes, 'voz');
      msg = n ? (n + (n === 1 ? ' lembrete adicionado' : ' lembretes adicionados') + ' por voz.') : 'Isso já estava na lista.';
    } catch (e) { msg = e.message || 'Não consegui entender o áudio.'; erro = true; }
    st.ocupado = false;
    pintar();
    aviso(msg, erro, !erro && n > 0);
  }
  async function comecarVoz() {
    if (st.gravando || st.ocupado) { if (st.gravando) pararVoz(false); return; }
    if (typeof tokenAtual !== 'function' || !tokenAtual()) { aviso('Entre na sua conta para usar a voz.', true); return; }
    if (!navigator.mediaDevices || !window.MediaRecorder) { aviso('Este navegador não grava áudio. Digite os lembretes.', true); return; }
    try { st.fluxo = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch (e) { aviso('Não consegui usar o microfone. Libere a permissão no navegador.', true); return; }
    var partes = [], g;
    try { g = new MediaRecorder(st.fluxo); } catch (e) { fimVoz(); aviso('Não consegui iniciar a gravação neste aparelho.', true); return; }
    st.grav = g; st.cancelar = false;
    g.ondataavailable = function (e) { if (e.data && e.data.size) partes.push(e.data); };
    g.onstop = function () {
      var canc = st.cancelar, tipo = g.mimeType || 'audio/webm';
      fimVoz();
      if (canc) { pintar(); return; }
      var blob = new Blob(partes, { type: tipo });
      if (!blob.size) { pintar(); aviso('Não captei áudio. Tente de novo.', true); return; }
      transcrever(blob);
    };
    g.start();
    st.gravando = true; st.seg = 0;
    var mic = document.getElementById('nfListaMic');
    if (mic) { mic.classList.add('gravando'); mic.innerHTML = ICO.parar; mic.setAttribute('aria-label', 'Parar e adicionar'); mic.onclick = function () { pararVoz(false); }; }
    faixaTxt('Ouvindo... 0:00 · fale os itens e toque no quadrado', true);
    st.timer = setInterval(function () {
      st.seg++;
      faixaTxt('Ouvindo... ' + Math.floor(st.seg / 60) + ':' + ('0' + (st.seg % 60)).slice(-2) + ' · fale os itens e toque no quadrado', true);
      if (st.seg >= MAX_GRAVACAO) pararVoz(false);
    }, 1000);
  }

  /* atualiza quando os dados chegam de outro aparelho */
  if (typeof renderizar === 'function') {
    var rBase = renderizar;
    renderizar = function () { var r = rBase.apply(this, arguments); try { var foco = document.activeElement; if (!(foco && secao.contains(foco))) pintar(); } catch (e) {} return r; };
  }
  window.NFListasAtualizar = pintar;
  pintar();
})();
/* ===== AJUSTES 55 - FIM ===== */

/* ===== AJUSTES 56 - TELA INICIAL MAIS ORGANIZADA ===== */
(function () {
  if (window.NFHomeOrg || !document.getElementById('view-home')) return;
  window.NFHomeOrg = true;
  var estilo = document.createElement('style');
  estilo.textContent = [
    /* atalhos dos ambientes: faixa baixa, só nome e seta */
    '#view-home .home-ambientes{gap:10px!important;margin-bottom:14px!important}',
    '#view-home .home-ambiente{padding:8px 12px!important;border-radius:16px!important;min-height:0!important}',
    '#view-home .home-amb-icone{width:32px!important;height:32px!important;border-radius:10px!important;font-size:14px!important}',
    /* próximo compromisso: quando não há nada, vira uma linha */
    '.nf-prox.nf-vazio{padding:12px 18px}',
    '.nf-prox.nf-vazio h3{font-size:15px;margin:2px 0 0}',
    '.nf-prox.nf-vazio .nf-prox-qdo{display:none}',
    /* coluna lateral: ordem fixa */
    '#nfProximo{order:1}#nfListas{order:2}.home-coluna-lateral .home-agenda{order:3}',
    /* anotações vazias não ocupam um paredão */
    '.home-notas.nf-sem-paginas{min-height:0}',
    '.home-notas.nf-sem-paginas .nota-editor,.home-notas.nf-sem-paginas .nota-pagina-area{min-height:150px!important}',
    /* celular: o que se usa todo dia vem primeiro, o calendário depois */
    '@media (max-width:760px){',
    '#view-home .home-grade-principal{display:flex!important;flex-direction:column;gap:0}',
    '#view-home .home-grade-principal>.home-coluna-lateral{display:contents}',
    '#view-home .home-grade-principal>.home-calendario-card{order:3}',
    '#view-home .home-ambientes{grid-template-columns:1fr 1fr!important}',
    '}'
  ].join('\n');
  document.head.appendChild(estilo);

  function ajustar() {
    try {
      /* "Limpar" repetido solto no cabeçalho da IA */
      var topo = document.querySelector('.home-ia .home-card-topo');
      if (topo) {
        Array.prototype.slice.call(topo.childNodes).forEach(function (n) {
          if (n.nodeType === 3 && /^\s*Limpar\s*$/.test(n.nodeValue)) n.parentNode.removeChild(n);
        });
      }
      var prox = document.getElementById('nfProximo');
      if (prox) prox.classList.toggle('nf-vazio', /Nada marcado/.test(prox.textContent));
      var notas = document.querySelector('.home-notas');
      if (notas) notas.classList.toggle('nf-sem-paginas', /Nenhuma página criada/.test(notas.textContent));
    } catch (e) {}
  }
  if (typeof renderizarAgendaHome === 'function') {
    var base = renderizarAgendaHome;
    renderizarAgendaHome = function () { var r = base.apply(this, arguments); ajustar(); return r; };
  }
  setInterval(ajustar, 5000);
  ajustar();
})();
/* ===== AJUSTES 56 - FIM ===== */
/* ===== AJUSTES 57 - PAINEL DO PROJETO COMPLETO (Burnup/Burndown, Controle, Fluxo, Marcos, Pareto) ===== */
(function () {
  if (window.NFPainel || typeof renderPainelProj !== 'function' || !document.getElementById('aba-painel') || typeof STATUS_ESP === 'undefined') return;
  window.NFPainel = true;
  var DIA = 86400000;
  var FEITO = { realizado: 1, validado: 1 };
  var EMCURSO = { andamento: 1, aguardando: 1 };
  var est = { modo: 'burnup' };

  /* ---------- histórico de status (começa a ser guardado a partir de agora) ---------- */
  function ms(iso) { var t = Date.parse(iso || ''); return isNaN(t) ? null : t; }
  function brutoInicial(x) {
    var c = x.criadoEm || x.atualizadoEm || new Date().toISOString();
    var h = [['afazer', c, 1]];
    if (x.status && x.status !== 'afazer') h.push([x.status, x.atualizadoEm || c, 1]);
    return h;
  }
  function registrar(lista) {
    (lista || []).forEach(function (x) {
      if (!x || !x.id || !x.status) return;
      if (!Array.isArray(x.hist) || !x.hist.length) { x.hist = brutoInicial(x); return; }
      if (x.hist[x.hist.length - 1][0] !== x.status) {
        x.hist.push([x.status, new Date().toISOString()]);
        if (x.hist.length > 60) x.hist = x.hist.slice(-60);
      }
    });
  }
  if (typeof salvarDados === 'function') {
    var sdBase = salvarDados;
    salvarDados = function () { try { registrar(dados.itens); } catch (e) {} return sdBase.apply(this, arguments); };
  }
  if (typeof gravarProjEsp === 'function') {
    var gpBase = gravarProjEsp;
    gravarProjEsp = function (id) { try { if (projEsp[id]) registrar(projEsp[id].dados.tarefas); } catch (e) {} return gpBase.apply(this, arguments); };
  }
  if (typeof paraTarefaLocal === 'function') {
    var ptBase = paraTarefaLocal;
    paraTarefaLocal = function (i) { var t = ptBase(i); if (Array.isArray(i.hist)) t.hist = i.hist; return t; };
  }

  /* ---------- métricas por tarefa ---------- */
  function metricas(t) {
    var raw = (Array.isArray(t.hist) && t.hist.length) ? t.hist : brutoInicial(t);
    var h = raw.map(function (e) { return { s: e[0], m: ms(e[1]), est: !!e[2] }; }).filter(function (e) { return e.m != null; });
    if (!h.length) return null;
    var r = { h: h, criada: h[0].m, inicio: null, concl: null, reab: 0, semInicio: false };
    for (var i = 0; i < h.length; i++) {
      if (r.inicio == null && EMCURSO[h[i].s]) r.inicio = h[i].m;
      if (i && FEITO[h[i - 1].s] && !FEITO[h[i].s]) r.reab++;
    }
    if (FEITO[t.status]) {
      var k = h.length - 1;
      if (!FEITO[h[k].s]) r.concl = ms(t.atualizadoEm) || h[k].m;
      else { while (k > 0 && FEITO[h[k - 1].s]) k--; r.concl = h[k].m; }
    }
    return r;
  }
  function estadoEm(m, limite) {
    var s = null;
    for (var i = 0; i < m.h.length; i++) { if (m.h[i].m <= limite) s = m.h[i].s; else break; }
    return s;
  }
  function inicioDia(x) { var d = new Date(x); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); }
  function fimDia(x) { return inicioDia(x) + DIA - 1; }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function fmtD(x) { var d = new Date(x); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1); }
  function paraMs(p) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(p || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]).getTime() : null; }
  function fmtN(n) { return (Math.round(n * 10) / 10).toString().replace('.', ','); }

  /* ---------- estilo ---------- */
  var estilo = document.createElement('style');
  estilo.textContent = [
    '.nf-pn-topo{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin:22px 0 10px}',
    '.nf-pn-topo h3{margin:0;font-size:18px}',
    '.nf-pn-seg{display:inline-flex;padding:3px;border-radius:12px;background:rgba(127,127,127,.18)}',
    '.nf-pn-seg button{border:0;background:transparent;color:inherit;font:inherit;font-size:13px;font-weight:700;padding:7px 14px;border-radius:9px;cursor:pointer;opacity:.7}',
    '.nf-pn-seg button.on{background:var(--card,#fff);opacity:1;box-shadow:0 1px 4px rgba(0,0,0,.2)}',
    '.nf-pn-grade{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:14px}',
    '.nf-pn-cart{padding:16px;border-radius:20px;border:1px solid var(--borda,rgba(127,127,127,.25));background:var(--card,#fff);min-width:0}',
    '.nf-pn-cart.larga{grid-column:1/-1}',
    '.nf-pn-cart.larga svg.nf-gr{max-width:860px;margin:0 auto}',
    '.nf-pn-cart h4{margin:0 0 2px;font-size:15px}',
    '.nf-pn-sub{margin:0 0 10px;font-size:12.5px;opacity:.72;line-height:1.4}',
    '.nf-pn-cart svg.nf-gr{display:block;width:100%;height:auto;overflow:visible}',
    '.nf-gr text{fill:currentColor;font-size:10.5px;opacity:.7}',
    '.nf-gr .eixo{stroke:currentColor;opacity:.2}',
    '.nf-pn-leg{display:flex;flex-wrap:wrap;gap:6px 14px;margin:8px 0 0;font-size:12px}',
    '.nf-pn-leg i{display:inline-block;width:14px;height:0;border-top:3px solid;vertical-align:middle;margin-right:5px}',
    '.nf-pn-leg i.trac{border-top-style:dashed}',
    '.nf-pn-leg i.pt{width:9px;height:9px;border:0;border-radius:50%}',
    '.nf-pn-leitura{margin:10px 0 0;padding:9px 12px;border-radius:12px;border-left:4px solid var(--azul,#2F5BFF);background:rgba(47,91,255,.1);font-size:13px;line-height:1.45}',
    '.nf-pn-leitura.ruim{border-left-color:#E5202E;background:rgba(229,32,46,.1)}',
    '.nf-pn-leitura.bom{border-left-color:#22B573;background:rgba(34,181,115,.12)}',
    '.nf-pn-vazio{padding:14px 4px;font-size:13px;opacity:.7}',
    '.nf-pn-nota{margin:14px 0 0;font-size:12px;opacity:.65;line-height:1.4}',
    '.nf-pn-marco{display:flex;align-items:center;gap:10px;padding:8px 2px;border-top:1px solid var(--borda,rgba(127,127,127,.2));font-size:14px;cursor:pointer}',
    '.nf-pn-marco:first-of-type{border-top:0}',
    '.nf-pn-marco svg{width:18px;height:18px;flex:none}',
    '.nf-pn-marco b{flex:1;min-width:0;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.nf-pn-marco span{font-size:12.5px;opacity:.8;white-space:nowrap}',
    '.nf-pn-marco.atraso span{color:#E5202E;font-weight:800;opacity:1}',
    '.nf-pn-par{display:grid;grid-template-columns:110px 1fr 34px;gap:8px;align-items:center;margin:6px 0;font-size:13px}',
    '.nf-pn-par .tr{height:14px;border-radius:8px;background:rgba(127,127,127,.18);overflow:hidden}',
    '.nf-pn-par .tr div{height:100%;border-radius:8px}',
    '.nf-pn-par .acum{grid-column:2/4;font-size:11.5px;opacity:.6;margin-top:-4px}'
  ].join('\n');
  document.head.appendChild(estilo);

  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function cartao(titulo, sub, larga) {
    var c = el('section', 'nf-pn-cart' + (larga ? ' larga' : ''));
    c.appendChild(el('h4', '', titulo));
    if (sub) c.appendChild(el('p', 'nf-pn-sub', sub));
    return c;
  }
  function leitura(txt, tipo) { return el('div', 'nf-pn-leitura' + (tipo ? ' ' + tipo : ''), txt); }
  function legenda(itens) {
    var l = el('div', 'nf-pn-leg');
    itens.forEach(function (i) {
      var s = el('span');
      var m = el('i', i[2] === 'trac' ? 'trac' : (i[2] === 'pt' ? 'pt' : ''));
      m.style.borderColor = i[1]; if (i[2] === 'pt') m.style.background = i[1];
      s.appendChild(m); s.appendChild(document.createTextNode(i[0])); l.appendChild(s);
    });
    return l;
  }

  /* ---------- desenho SVG ---------- */
  var NS = 'http://www.w3.org/2000/svg';
  var L = 620, A = 250, ME = 38, MD = 14, MT = 12, MB = 26;
  function nova() { var s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 ' + L + ' ' + A); s.setAttribute('class', 'nf-gr'); s.setAttribute('role', 'img'); return s; }
  function no(s, tag, at, txt) { var e = document.createElementNS(NS, tag); Object.keys(at || {}).forEach(function (k) { e.setAttribute(k, at[k]); }); if (txt != null) e.textContent = txt; s.appendChild(e); return e; }
  function escalas(x0, x1, ymax) {
    if (x1 <= x0) x1 = x0 + DIA;
    ymax = Math.max(1, ymax);
    return {
      X: function (v) { return ME + (v - x0) / (x1 - x0) * (L - ME - MD); },
      Y: function (v) { return A - MB - v / ymax * (A - MB - MT); },
      x0: x0, x1: x1, ymax: ymax
    };
  }
  function eixos(s, E, ytitulo) {
    var passo = E.ymax <= 6 ? 1 : E.ymax <= 12 ? 2 : E.ymax <= 30 ? 5 : E.ymax <= 60 ? 10 : Math.ceil(E.ymax / 5 / 10) * 10;
    for (var v = 0; v <= E.ymax; v += passo) {
      no(s, 'line', { x1: ME, x2: L - MD, y1: E.Y(v), y2: E.Y(v), class: 'eixo' });
      no(s, 'text', { x: ME - 6, y: E.Y(v) + 3.5, 'text-anchor': 'end' }, String(v));
    }
    var n = 5;
    for (var i = 0; i <= n; i++) {
      var t = E.x0 + (E.x1 - E.x0) * i / n;
      no(s, 'text', { x: E.X(t), y: A - 8, 'text-anchor': i === 0 ? 'start' : (i === n ? 'end' : 'middle') }, fmtD(t));
    }
  }
  function linha(s, E, pts, cor, tracejada, larg) {
    if (pts.length < 2) return;
    no(s, 'polyline', { points: pts.map(function (p) { return E.X(p[0]).toFixed(1) + ',' + E.Y(p[1]).toFixed(1); }).join(' '), fill: 'none', stroke: cor, 'stroke-width': larg || 2.4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'stroke-dasharray': tracejada ? '6 5' : 'none' });
  }
  function vertical(s, E, x, cor, rotulo) {
    if (x < E.x0 || x > E.x1) return;
    no(s, 'line', { x1: E.X(x), x2: E.X(x), y1: MT, y2: A - MB, stroke: cor, 'stroke-width': 1.4, 'stroke-dasharray': '3 4' });
    if (rotulo) var fimD = E.X(x) > L - 70; no(s, 'text', { x: E.X(x) + (fimD ? -4 : 4), y: MT + 9, 'text-anchor': fimD ? 'end' : 'start', style: 'fill:' + cor + ';opacity:1;font-weight:700' }, rotulo);
  }

  /* ---------- dados do projeto ---------- */
  function preparar(tarefas) {
    var itens = [];
    tarefas.forEach(function (t) { var m = metricas(t); if (m) itens.push({ t: t, m: m }); });
    return itens;
  }

  /* ---------- Burnup / Burndown ---------- */
  function graficoBurn(itens, tarefas) {
    var c = cartao(est.modo === 'burnup' ? 'Burnup: entregue × escopo' : 'Burndown: o que falta',
      est.modo === 'burnup' ? 'Mostra o que já foi concluído e, separado, o quanto o escopo cresceu. Se o prazo estourar, dá para ver se foi ritmo ou pedido extra.' : 'Mostra quantas tarefas ainda faltam até o prazo. A linha tracejada é o ritmo ideal.', true);
    if (!itens.length) { c.appendChild(el('div', 'nf-pn-vazio', 'Crie tarefas para ver este gráfico.')); return c; }
    var hoje = inicioDia(Date.now());
    var prazoMax = null;
    tarefas.forEach(function (t) { var p = paraMs(t.prazo); if (p != null && (prazoMax == null || p > prazoMax)) prazoMax = p; });
    var ini = Math.min.apply(null, itens.map(function (i) { return inicioDia(i.m.criada); }));
    var fim = Math.max(hoje, prazoMax || hoje);
    if ((fim - ini) / DIA > 220) ini = fim - 220 * DIA;
    function escopo(d) { return itens.filter(function (i) { return i.m.criada <= fimDia(d); }).length; }
    function feito(d) { return itens.filter(function (i) { return i.m.concl != null && i.m.concl <= fimDia(d); }).length; }
    var esc0 = Math.max(1, escopo(ini)), escH = escopo(hoje), feH = feito(hoje), falta = escH - feH;
    var ritmo = (feH - feito(hoje - 14 * DIA)) / 14;
    var fimPrev = null;
    if (falta > 0 && ritmo > 0) fimPrev = hoje + Math.ceil(falta / ritmo) * DIA;
    var xmax = Math.max(fim, fimPrev || 0);
    var ymax = Math.max(escH, esc0) + (est.modo === 'burnup' ? 1 : 0);
    var E = escalas(ini, xmax, ymax), s = nova();
    eixos(s, E, 'tarefas');
    var serieEsc = [], serieFe = [], serieRest = [];
    for (var d = ini; d <= hoje; d += DIA) { serieEsc.push([d, escopo(d)]); serieFe.push([d, feito(d)]); serieRest.push([d, escopo(d) - feito(d)]); }
    var azul = '#2F5BFF', verde = '#22B573', ambar = '#E69A00', cinza = '#8E96B5';
    if (est.modo === 'burnup') {
      if (prazoMax != null) linha(s, E, [[ini, 0], [prazoMax, escH]], cinza, true, 1.8);
      linha(s, E, serieEsc, azul, false, 2.2);
      linha(s, E, serieFe, verde, false, 2.8);
      if (fimPrev) linha(s, E, [[hoje, feH], [fimPrev, escH]], ambar, true, 2);
    } else {
      if (prazoMax != null) linha(s, E, [[ini, esc0], [prazoMax, 0]], cinza, true, 1.8);
      linha(s, E, serieRest, azul, false, 2.8);
      if (fimPrev) linha(s, E, [[hoje, falta], [fimPrev, 0]], ambar, true, 2);
    }
    vertical(s, E, hoje, cinza, 'hoje');
    if (prazoMax != null) vertical(s, E, prazoMax, '#E5202E', 'prazo');
    c.appendChild(s);
    c.appendChild(legenda(est.modo === 'burnup'
      ? [['Escopo total', azul], ['Concluído', verde], ['Ritmo ideal até o prazo', cinza, 'trac'], ['Previsão no ritmo atual', ambar, 'trac']]
      : [['Tarefas restantes', azul], ['Ritmo ideal até o prazo', cinza, 'trac'], ['Previsão no ritmo atual', ambar, 'trac']]));
    /* leitura em linguagem simples */
    var cresc = escH - esc0, txt = [], tipo = '';
    if (!falta) { txt.push('Todas as ' + escH + ' tarefas estão concluídas.'); tipo = 'bom'; }
    else {
      txt.push('Faltam ' + falta + ' de ' + escH + ' tarefas.');
      if (ritmo > 0) txt.push('Nos últimos 14 dias o ritmo foi de ' + fmtN(ritmo * 7) + ' tarefa(s) por semana, o que leva ao fim por volta de ' + fmtD(fimPrev) + '.');
      else txt.push('Nenhuma tarefa foi concluída nos últimos 14 dias, então não há previsão.');
      if (prazoMax != null) {
        var diasPrazo = Math.round((prazoMax - hoje) / DIA);
        if (diasPrazo < 0) { txt.push('O prazo mais distante (' + fmtD(prazoMax) + ') já passou há ' + (-diasPrazo) + ' dia(s).'); tipo = 'ruim'; }
        else {
          var preciso = falta / Math.max(1, diasPrazo) * 7;
          txt.push('Para fechar em ' + fmtD(prazoMax) + ' é preciso concluir cerca de ' + fmtN(preciso) + ' por semana.');
          if (fimPrev && fimPrev > prazoMax) tipo = 'ruim'; else if (fimPrev) tipo = 'bom';
        }
      } else txt.push('Defina prazos nas tarefas para aparecer a linha do prazo e o ritmo ideal.');
    }
    if (cresc > 0) txt.push('Desde o começo foram adicionadas ' + cresc + ' tarefa(s)' + (esc0 >= 5 ? ' (' + Math.round(cresc / esc0 * 100) + '% a mais de escopo)' : '') + '.');
    c.appendChild(leitura(txt.join(' '), tipo));
    return c;
  }

  /* ---------- Fluxo cumulativo ---------- */
  function graficoFluxo(itens) {
    var c = cartao('Fluxo cumulativo', 'Quantas tarefas estão em cada fase, dia a dia. Faixa do meio crescendo = trabalho acumulando em andamento.');
    if (itens.length < 2) { c.appendChild(el('div', 'nf-pn-vazio', 'Precisa de pelo menos 2 tarefas.')); return c; }
    var hoje = inicioDia(Date.now());
    var ini = Math.min.apply(null, itens.map(function (i) { return inicioDia(i.m.criada); }));
    if ((hoje - ini) / DIA > 120) ini = hoje - 120 * DIA;
    if (hoje === ini) ini = hoje - DIA;
    var pts = [];
    for (var d = ini; d <= hoje; d += DIA) {
      var f = 0, m = 0, a = 0;
      itens.forEach(function (i) {
        var s = estadoEm(i.m, fimDia(d));
        if (s == null) return;
        if (FEITO[s]) f++; else if (EMCURSO[s]) m++; else a++;
      });
      pts.push([d, f, m, a]);
    }
    var ymax = Math.max.apply(null, pts.map(function (p) { return p[1] + p[2] + p[3]; }));
    var E = escalas(ini, hoje, ymax), s = nova();
    eixos(s, E, 'tarefas');
    function faixa(base, topo, cor) {
      var sup = pts.map(function (p) { return E.X(p[0]).toFixed(1) + ',' + E.Y(topo(p)).toFixed(1); });
      var inf = pts.slice().reverse().map(function (p) { return E.X(p[0]).toFixed(1) + ',' + E.Y(base(p)).toFixed(1); });
      no(s, 'polygon', { points: sup.concat(inf).join(' '), fill: cor, 'fill-opacity': .85 });
    }
    faixa(function () { return 0; }, function (p) { return p[1]; }, '#22B573');
    faixa(function (p) { return p[1]; }, function (p) { return p[1] + p[2]; }, '#E6B800');
    faixa(function (p) { return p[1] + p[2]; }, function (p) { return p[1] + p[2] + p[3]; }, '#8E96B5');
    c.appendChild(s);
    c.appendChild(legenda([['Concluído', '#22B573'], ['Em andamento / aguardando', '#E6B800'], ['A fazer', '#8E96B5']]));
    c.appendChild(el('p', 'nf-pn-nota', 'Antes de hoje, a fase de cada tarefa é estimada pela criação e pela última edição. A partir de agora o app guarda cada mudança de status e o gráfico fica exato.'));
    return c;
  }

  /* ---------- Gráfico de controle (tempo de ciclo) ---------- */
  function percentil(v, p) { var a = v.slice().sort(function (x, y) { return x - y; }); var k = (a.length - 1) * p, f = Math.floor(k), r = k - f; return a[f] + (a[Math.min(f + 1, a.length - 1)] - a[f]) * r; }
  function graficoControle(itens) {
    var c = cartao('Gráfico de controle: tempo de ciclo', 'Quantos dias cada tarefa levou do início até concluir. Serve para prever prazos com dados reais, e não com palpite.');
    var pts = itens.filter(function (i) { return i.m.concl != null; }).map(function (i) {
      var de = i.m.inicio != null ? i.m.inicio : i.m.criada;
      return { x: i.m.concl, y: Math.max(0, (i.m.concl - de) / DIA), sem: i.m.inicio == null, nome: i.t.texto };
    }).sort(function (a, b) { return a.x - b.x; });
    if (pts.length < 5) { c.appendChild(el('div', 'nf-pn-vazio', 'Precisa de pelo menos 5 tarefas concluídas (hoje: ' + pts.length + ').')); return c; }
    var ys = pts.map(function (p) { return p.y; });
    var med = percentil(ys, .5), p85 = percentil(ys, .85);
    var media = ys.reduce(function (a, b) { return a + b; }, 0) / ys.length;
    var dp = Math.sqrt(ys.reduce(function (a, b) { return a + (b - media) * (b - media); }, 0) / ys.length);
    var lim = media + 2 * dp;
    var E = escalas(pts[0].x - DIA, pts[pts.length - 1].x + DIA, Math.ceil(Math.max(lim, Math.max.apply(null, ys)) + 1)), s = nova();
    eixos(s, E, 'dias');
    no(s, 'line', { x1: ME, x2: L - MD, y1: E.Y(med), y2: E.Y(med), stroke: '#22B573', 'stroke-width': 1.8 });
    no(s, 'line', { x1: ME, x2: L - MD, y1: E.Y(p85), y2: E.Y(p85), stroke: '#E69A00', 'stroke-width': 1.6, 'stroke-dasharray': '6 5' });
    var fora = 0;
    pts.forEach(function (p) {
      var out = p.y > lim; if (out) fora++;
      var cc = no(s, 'circle', { cx: E.X(p.x), cy: E.Y(p.y), r: 4.6, fill: out ? '#E5202E' : '#2F5BFF', 'fill-opacity': .85 });
      no(cc, 'title', {}, p.nome + ': ' + fmtN(p.y) + ' dia(s)');
    });
    c.appendChild(s);
    c.appendChild(legenda([['Tarefa concluída', '#2F5BFF', 'pt'], ['Fora do esperado', '#E5202E', 'pt'], ['Mediana', '#22B573'], ['85% terminam até aqui', '#E69A00', 'trac']]));
    var sem = pts.filter(function (p) { return p.sem; }).length;
    c.appendChild(leitura('Metade das tarefas termina em até ' + fmtN(med) + ' dia(s) e 85% em até ' + fmtN(p85) + ' dia(s). ' + (fora ? fora + ' tarefa(s) levaram bem mais que o normal; vale olhar o que as travou.' : 'Nenhuma tarefa fugiu muito do padrão.')));
    if (sem) c.appendChild(el('p', 'nf-pn-nota', sem + ' de ' + pts.length + ' tarefas não tinham o início registrado e foram contadas desde a criação. Daqui para frente o início é guardado quando a tarefa entra em andamento.'));
    return c;
  }

  /* ---------- Marcos ---------- */
  function graficoMarcos(tarefas) {
    var c = cartao('Marcos e entregas-chave', 'Só as grandes datas, sem as dezenas de tarefas. Marque uma tarefa como marco na Linha do tempo.');
    var lista = tarefas.filter(function (t) { return t.marco; }).sort(function (a, b) { return String(a.prazo || '9').localeCompare(String(b.prazo || '9')); });
    if (!lista.length) { c.appendChild(el('div', 'nf-pn-vazio', 'Nenhum marco ainda.')); return c; }
    var hoje = inicioDia(Date.now());
    lista.forEach(function (t) {
      var feito = !!FEITO[t.status], p = paraMs(t.prazo), dias = p != null ? Math.round((p - hoje) / DIA) : null;
      var atraso = !feito && dias != null && dias < 0;
      var l = el('div', 'nf-pn-marco' + (atraso ? ' atraso' : ''));
      l.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l9.5 9.5-9.5 9.5L2.5 12z" fill="' + (feito ? '#22B573' : (atraso ? '#E5202E' : '#2F5BFF')) + '"/></svg>';
      l.appendChild(el('b', '', t.texto));
      l.appendChild(el('span', '', feito ? 'concluído' : (dias == null ? 'sem prazo' : (dias < 0 ? 'atrasado ' + (-dias) + ' d' : (dias === 0 ? 'hoje' : fmtD(p) + ' · em ' + dias + ' d')))));
      l.addEventListener('click', function () { if (typeof abrirTarefaEsp === 'function') abrirTarefaEsp(t.id, projEspAberto); });
      c.appendChild(l);
    });
    return c;
  }

  /* ---------- Pareto dos atrasos (por fase, nunca por pessoa) ---------- */
  function graficoPareto(tarefas) {
    var c = cartao('Onde os atrasos estão parados', 'As fases que concentram mais tarefas atrasadas. Ataque primeiro a maior barra.');
    var at = tarefas.filter(function (t) { return typeof atrasadaEsp === 'function' && atrasadaEsp(t); });
    if (!at.length) { c.appendChild(el('div', 'nf-pn-vazio', 'Nenhuma tarefa atrasada.')); return c; }
    var cont = {};
    at.forEach(function (t) { cont[t.status] = (cont[t.status] || 0) + 1; });
    var ordem = Object.keys(cont).sort(function (a, b) { return cont[b] - cont[a]; });
    var acum = 0;
    ordem.forEach(function (k) {
      var info = STATUS_ESP.filter(function (s) { return s[0] === k; })[0] || [k, k, '#8E96B5'];
      acum += cont[k];
      var l = el('div', 'nf-pn-par');
      l.appendChild(el('span', '', info[1]));
      var tr = el('div', 'tr'), b = el('div'); b.style.width = Math.round(cont[k] / cont[ordem[0]] * 100) + '%'; b.style.background = info[2]; tr.appendChild(b); l.appendChild(tr);
      l.appendChild(el('b', '', String(cont[k])));
      l.appendChild(el('div', 'acum', 'acumulado: ' + Math.round(acum / at.length * 100) + '%'));
      c.appendChild(l);
    });
    c.appendChild(leitura(at.length + ' tarefa(s) atrasada(s); ' + (cont[ordem[0]] === at.length ? 'todas estão em "' + ((STATUS_ESP.filter(function (s) { return s[0] === ordem[0]; })[0] || [0, ordem[0]])[1]) + '".' : 'a maior parte está em "' + ((STATUS_ESP.filter(function (s) { return s[0] === ordem[0]; })[0] || [0, ordem[0]])[1]) + '".')));
    return c;
  }

  /* ---------- montagem ---------- */
  function montar() {
    var box = document.getElementById('aba-painel');
    var reg = (typeof projEsp !== 'undefined') ? projEsp[projEspAberto] : null;
    if (!box || !reg) return;
    var velho = box.querySelector('.nf-pn-raiz'); if (velho) velho.remove();
    var raiz = el('div', 'nf-pn-raiz');
    var topo = el('div', 'nf-pn-topo');
    topo.appendChild(el('h3', '', 'Acompanhamento do projeto'));
    var seg = el('div', 'nf-pn-seg');
    [['burnup', 'Burnup'], ['burndown', 'Burndown']].forEach(function (m) {
      var b = el('button', est.modo === m[0] ? 'on' : '', m[1]); b.type = 'button';
      b.onclick = function () { est.modo = m[0]; montar(); };
      seg.appendChild(b);
    });
    topo.appendChild(seg);
    raiz.appendChild(topo);
    var tarefas = reg.dados.tarefas || [];
    var itens = preparar(tarefas);
    var grade = el('div', 'nf-pn-grade');
    grade.appendChild(graficoBurn(itens, tarefas));
    grade.appendChild(graficoFluxo(itens));
    grade.appendChild(graficoControle(itens));
    grade.appendChild(graficoMarcos(tarefas));
    grade.appendChild(graficoPareto(tarefas));
    raiz.appendChild(grade);
    var gantt = el('p', 'nf-pn-nota', 'O Gantt (quem depende de quem e o caminho crítico) está na aba Linha do tempo.');
    raiz.appendChild(gantt);
    box.appendChild(raiz);
  }
  var rpBase = renderPainelProj;
  renderPainelProj = function () {
    var r = rpBase.apply(this, arguments);
    try { montar(); } catch (e) { if (window.console) console.error('Painel', e); }
    return r;
  };
  window.NFPainelRegistrar = registrar;
})();
/* ===== AJUSTES 57 - FIM ===== */
/* ===== AJUSTES 58 - BOTÃO FLUTUANTE DO ASSISTENTE EM QUALQUER TELA ===== */
(function () {
  var raiz = document.getElementById('nfAssist');
  if (!raiz || document.getElementById('nfFab')) return;
  var origem = raiz.parentNode, depois = raiz.nextSibling;

  var estilo = document.createElement('style');
  estilo.textContent = [
    '#nfFab{position:fixed;right:max(16px,env(safe-area-inset-right));bottom:max(18px,calc(env(safe-area-inset-bottom) + 12px));z-index:9000;width:58px;height:58px;border:0;border-radius:50%;padding:0;display:none;align-items:center;justify-content:center;cursor:pointer;color:var(--on-acento,#fff);background:var(--grad-acento,linear-gradient(135deg,#4F46E5,#2F5BFF));box-shadow:0 12px 30px rgba(0,0,0,.4)}',
    '#nfFab.on{display:inline-flex}',
    '#nfFab svg{width:26px;height:26px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}',
    '#nfFab:active{transform:scale(.94)}',
    '#nfFabFundo{position:fixed;inset:0;z-index:100060;background:rgba(5,8,20,.55);display:flex;align-items:flex-end;justify-content:center}',
    '@media (min-width:700px){#nfFabFundo{align-items:center}}',
    '#nfFabFolha{width:100%;max-width:560px;max-height:88vh;display:flex;flex-direction:column;gap:10px;padding:16px 16px calc(16px + env(safe-area-inset-bottom));border-radius:24px 24px 0 0;color:var(--on-acento,#fff);background:var(--grad-acento,linear-gradient(135deg,#4F46E5,#2F5BFF));box-shadow:0 -10px 50px rgba(0,0,0,.45);overflow:auto}',
    '@media (min-width:700px){#nfFabFolha{border-radius:24px;max-height:82vh}}',
    '#nfFabFolha .nf-fab-topo{display:flex;align-items:center;justify-content:space-between;gap:10px}',
    '#nfFabFolha .nf-fab-topo b{font-size:17px}',
    '#nfFabFolha .nf-fab-topo button{border:0;border-radius:10px;padding:7px 11px;background:rgba(255,255,255,.2);color:inherit;font:inherit;font-size:13px;font-weight:700;cursor:pointer}',
    '#nfFabFolha .nf-as-msgs{max-height:42vh}'
  ].join('\n');
  document.head.appendChild(estilo);

  var fab = document.createElement('button');
  fab.type = 'button'; fab.id = 'nfFab';
  fab.setAttribute('aria-label', 'Abrir o assistente');
  fab.title = 'Assistente';
  fab.innerHTML = '<span class="nf-robo nf-robo-parado" aria-hidden="true"></span>';
  document.body.appendChild(fab);

  var fundo = null;
  function visivel(id) { var e = document.getElementById(id); return !!e && !e.classList.contains('oculto') && e.offsetParent !== null; }
  function logado() { return typeof tokenAtual === 'function' && !!tokenAtual(); }
  function atualizar() {
    var mostrar = logado() && !fundo && !visivel('view-entrada') && !visivel('view-hoje');
    fab.classList.toggle('on', mostrar);
  }
  function abrir() {
    if (fundo) return;
    fundo = document.createElement('div'); fundo.id = 'nfFabFundo';
    var folha = document.createElement('div'); folha.id = 'nfFabFolha';
    folha.setAttribute('role', 'dialog'); folha.setAttribute('aria-label', 'Assistente');
    var topo = document.createElement('div'); topo.className = 'nf-fab-topo';
    var t = document.createElement('b'); t.textContent = 'Assistente'; topo.appendChild(t);
    var dir = document.createElement('div'); dir.style.cssText = 'display:flex;gap:8px';
    var lim = document.createElement('button'); lim.type = 'button'; lim.textContent = 'Limpar';
    lim.onclick = function () { var o = document.querySelector('.nf-as-limpar'); if (o && !o.hidden) o.click(); };
    var x = document.createElement('button'); x.type = 'button'; x.textContent = 'Fechar'; x.onclick = fechar;
    dir.appendChild(lim); dir.appendChild(x); topo.appendChild(dir);
    folha.appendChild(topo);
    folha.appendChild(raiz);          /* o mesmo assistente (texto, voz, histórico) muda de lugar */
    fundo.appendChild(folha);
    fundo.addEventListener('click', function (e) { if (e.target === fundo) fechar(); });
    document.body.appendChild(fundo);
    atualizar();
    setTimeout(function () { var c = document.getElementById('nfAssistCampo'); if (c) c.focus(); }, 80);
  }
  function fechar() {
    if (!fundo) return;
    if (origem) origem.insertBefore(raiz, depois && depois.parentNode === origem ? depois : null);
    fundo.remove(); fundo = null;
    atualizar();
  }
  fab.addEventListener('click', abrir);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && fundo) { var g = document.querySelector('#nfAssist .nf-as-voz.ativo'); if (!g) fechar(); } });
  setInterval(atualizar, 700);
  atualizar();
  window.NFAssistenteFlutuante = { abrir: abrir, fechar: fechar };
})();
/* ===== AJUSTES 58 - FIM ===== */
/* ===== AJUSTES 59 - COLUNAS NOVAS NO QUADRO (além das 5 padrão) ===== */
(function () {
  if (window.NFColExtra || !window.NFV || typeof STATUS_ESP === 'undefined' || typeof renderProjeto !== 'function') return;
  window.NFColExtra = true;
  var U = NFV.u, h = U.h;
  var BASE = STATUS_ESP.length;           /* as colunas padrão (5) */
  var MAX_EXTRAS = 6;

  /* ---------- onde ficam as colunas novas de cada projeto ---------- */
  function regLocal(pid) { return (dados.projetos || []).filter(function (p) { return p.id === pid; })[0] || null; }
  function dono(pid) {
    if (!pid || pid === 'avulsas') return null;
    if (NFV.ehLocal()) return regLocal(pid);
    return (typeof projEsp !== 'undefined' && projEsp[pid]) ? projEsp[pid].dados : null;
  }
  function extrasDe(pid) { var d = dono(pid); return (d && Array.isArray(d.colunasExtras)) ? d.colunasExtras : []; }
  function gravarExtras(pid, lista) {
    var d = dono(pid); if (!d) return;
    d.colunasExtras = lista;
    if (NFV.ehLocal()) d.atualizadoEm = new Date().toISOString();
    sincronizar(pid);
    NFV.salvar(pid);
  }
  function todosExtras() {
    var mapa = {};
    (dados.projetos || []).forEach(function (p) { (p.colunasExtras || []).forEach(function (e) { mapa[e.id] = e; }); });
    if (typeof projEsp !== 'undefined') Object.keys(projEsp).forEach(function (k) { ((projEsp[k].dados || {}).colunasExtras || []).forEach(function (e) { mapa[e.id] = e; }); });
    return Object.keys(mapa).map(function (k) { return mapa[k]; });
  }

  /* ---------- a lista de status do app acompanha o projeto aberto ---------- */
  function tirarExtras() { while (STATUS_ESP.length > BASE) STATUS_ESP.pop(); }
  function colocar(lista) { lista.forEach(function (e) { STATUS_ESP.push([e.id, e.nome, e.cor, true]); }); }
  function sincronizar(pid) {
    tirarExtras();
    var lista = extrasDe(pid);
    colocar(lista);
    /* o código das colunas padrão lê nome, cor, limite e visibilidade daqui */
    var d = dono(pid);
    if (d && lista.length) {
      if (!d.colunas || typeof d.colunas !== 'object') d.colunas = {};
      lista.forEach(function (e) {
        d.colunas[e.id] = { nome: e.nome, cor: e.cor };
        if (e.wip) d.colunas[e.id].wip = e.wip;
        if (e.oculta) d.colunas[e.id].oculta = true;
      });
    }
  }
  function ordemFluxo() {
    var ex = STATUS_ESP.slice(BASE).map(function (s) { return s[0]; });
    return ['afazer', 'andamento', 'aguardando'].concat(ex, ['realizado', 'validado']);
  }

  var renderEspBase = renderEsp;
  renderEsp = function () {
    var pid = NFV.pid();
    var semProjeto = !pid || typeof projEsp === 'undefined' || !projEsp[pid] || (typeof espNaHub !== 'undefined' && espNaHub && !NFV.ehLocal());
    if (semProjeto) tirarExtras();
    return renderEspBase.apply(this, arguments);
  };
  var renderProjetoBase = renderProjeto;
  renderProjeto = function () {
    sincronizar(NFV.pid());
    return renderProjetoBase.apply(this, arguments);
  };
  if (typeof reconstruirLocal === 'function') {
    var recBase = reconstruirLocal;
    reconstruirLocal = function () {
      tirarExtras(); colocar(todosExtras());     /* para nenhuma tarefa sumir ao reconstruir */
      return recBase.apply(this, arguments);
    };
  }
  if (typeof proximoStatus === 'function') {
    proximoStatus = function (s) {
      var o = ordemFluxo(), i = o.indexOf(s);
      return (i >= 0 && i < o.length - 1) ? infoStatus(o[i + 1]) : null;
    };
  }
  /* a janela de editar tarefa tem a lista de status fixa no HTML */
  if (typeof abrirTarefaEsp === 'function') {
    var abrirBase = abrirTarefaEsp;
    abrirTarefaEsp = function () {
      var sel = document.getElementById('teStatus');
      if (sel) {
        sel.textContent = '';
        ordemFluxo().forEach(function (id) { var inf = infoStatus(id); var o = document.createElement('option'); o.value = id; o.textContent = inf[1]; sel.appendChild(o); });
      }
      return abrirBase.apply(this, arguments);
    };
  }
  /* na nuvem, a mesclagem de conflitos guarda também as colunas novas */
  if (typeof mesclarProjEsp === 'function') {
    var mesBase = mesclarProjEsp;
    mesclarProjEsp = function (a, b) {
      var r = mesBase(a, b);
      var novo = ((a.atualizadoEm || '') >= (b.atualizadoEm || '')) ? a : b;
      var ex = novo.colunasExtras || a.colunasExtras || b.colunasExtras;
      if (ex) r.colunasExtras = ex;
      return r;
    };
  }
  /* quadro: as colunas novas ficam entre "Aguardando" e "Realizado" */
  var kanbanBase = renderKanban;
  renderKanban = function () {
    sincronizar(NFV.pid());
    var r = kanbanBase.apply(this, arguments);
    try {
      var caixa = document.getElementById('aba-quadro');
      if (caixa && STATUS_ESP.length > BASE) {
        var cols = {};
        caixa.querySelectorAll('.col-esp').forEach(function (c) { var a = c.querySelector('.cards-esp'); if (a) cols[a.getAttribute('data-status')] = c; });
        var alvo = cols.realizado;
        STATUS_ESP.slice(BASE).forEach(function (s) { if (cols[s[0]] && alvo) caixa.insertBefore(cols[s[0]], alvo); });
      }
    } catch (e) {}
    return r;
  };

  /* ---------- botão e janela ---------- */
  var acoes = document.querySelector('#espProjeto .pv-acoes');
  if (!acoes) return;
  var btn = h('button', 'nf-v-btn oculto'); btn.type = 'button'; btn.id = 'btnColunaNova';
  btn.innerHTML = U.ICO.mais + '<span>Nova coluna</span>';
  var ref = document.getElementById('btnColunasQuadro');
  if (ref && ref.parentNode === acoes) acoes.insertBefore(btn, ref.nextSibling); else acoes.insertBefore(btn, acoes.firstChild);
  btn.addEventListener('click', abrir);
  function mostrarBotao() {
    var pid = NFV.pid();
    var quadro = (typeof abaProj !== 'undefined' && abaProj === 'quadro');
    btn.classList.toggle('oculto', !quadro || !pid || pid === 'avulsas' || !dono(pid));
  }
  var rpBase = renderProjeto;
  renderProjeto = function () { var r = rpBase.apply(this, arguments); mostrarBotao(); return r; };

  var PALETA = ['#8E44AD', '#E67E22', '#16A085', '#C0392B', '#2980B9', '#7F8C8D'];
  function abrir() {
    var pid = NFV.pid(); if (!pid || !dono(pid)) return;
    var lista = JSON.parse(JSON.stringify(extrasDe(pid)));
    var fundo = h('div', 'nf-v-modal'), folha = h('div', 'nf-v-folha');
    folha.setAttribute('role', 'dialog'); folha.setAttribute('aria-label', 'Colunas novas');
    folha.appendChild(h('h3', null, 'Colunas novas do quadro'));
    folha.appendChild(h('p', 'nf-dica', 'Crie etapas além das padrão, como "Em revisão" ou "Bloqueado". Elas ficam entre "Aguardando" e "Realizado" e valem só para este projeto. Ao remover uma coluna, as tarefas dela voltam para "A fazer".'));
    var caixa = h('div'); folha.appendChild(caixa);
    var msg = h('div', 'nf-dica'); folha.appendChild(msg);
    var ac = h('div', 'nf-v-acoes');
    var add = h('button', 'nf-v-btn', '+ Adicionar coluna'); add.type = 'button';
    var cancelar = h('button', 'nf-v-btn', 'Cancelar'); cancelar.type = 'button';
    var salvar = h('button', 'nf-v-btn nf-v-prim', 'Salvar'); salvar.type = 'button';
    ac.appendChild(add); ac.appendChild(cancelar); ac.appendChild(salvar); folha.appendChild(ac);
    fundo.appendChild(folha); document.body.appendChild(fundo);
    function fechar() { fundo.remove(); }
    fundo.addEventListener('click', function (e) { if (e.target === fundo) fechar(); });
    cancelar.onclick = fechar;
    function pintar() {
      caixa.textContent = '';
      if (!lista.length) caixa.appendChild(h('div', 'nf-dica', 'Nenhuma coluna nova ainda.'));
      lista.forEach(function (e, i) {
        var l = h('div', 'nf-v-col-linha'); l.style.gridTemplateColumns = '44px minmax(0,1fr) 70px 38px';
        var cor = document.createElement('input'); cor.type = 'color'; cor.value = e.cor; cor.setAttribute('aria-label', 'Cor');
        cor.oninput = function () { e.cor = cor.value; };
        var nome = document.createElement('input'); nome.type = 'text'; nome.maxLength = 30; nome.value = e.nome; nome.setAttribute('aria-label', 'Nome da coluna');
        nome.oninput = function () { e.nome = nome.value; };
        var wip = document.createElement('input'); wip.type = 'number'; wip.min = '0'; wip.max = '99'; wip.value = e.wip || 0; wip.title = 'Limite de trabalho em andamento (0 = sem limite)';
        wip.oninput = function () { e.wip = Math.max(0, Math.min(99, Math.floor(Number(wip.value) || 0))); };
        var rm = h('button', 'nf-v-btn', '×'); rm.type = 'button'; rm.setAttribute('aria-label', 'Remover coluna');
        rm.onclick = function () { lista.splice(i, 1); e._remover = true; removidas.push(e); pintar(); };
        l.appendChild(cor); l.appendChild(nome); l.appendChild(wip); l.appendChild(rm); caixa.appendChild(l);
      });
    }
    var removidas = [];
    add.onclick = function () {
      if (lista.length >= MAX_EXTRAS) { msg.textContent = 'No máximo ' + MAX_EXTRAS + ' colunas novas.'; return; }
      lista.push({ id: 'x_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), nome: 'Nova coluna', cor: PALETA[lista.length % PALETA.length], wip: 0 });
      pintar();
    };
    salvar.onclick = function () {
      var vistos = {};
      for (var k = 0; k < lista.length; k++) {
        var n = String(lista[k].nome || '').trim();
        if (!n) { msg.textContent = 'Dê um nome a todas as colunas.'; return; }
        if (vistos[n.toLowerCase()]) { msg.textContent = 'Há duas colunas com o nome "' + n + '".'; return; }
        vistos[n.toLowerCase()] = 1; lista[k].nome = n.slice(0, 30);
      }
      /* tarefas das colunas removidas voltam para "A fazer" */
      var ids = removidas.map(function (r) { return r.id; });
      var afetadas = NFV.tarefas(pid).filter(function (t) { return ids.indexOf(t.status) >= 0; }).map(function (t) { return t.id; });
      if (afetadas.length) NFV.editar(pid, afetadas, { status: 'afazer' }, true);
      var d = dono(pid);
      if (d && d.colunas) ids.forEach(function (id) { delete d.colunas[id]; });
      fechar();
      gravarExtras(pid, lista.map(function (e) { var o = { id: e.id, nome: e.nome, cor: e.cor }; if (e.wip) o.wip = e.wip; if (e.oculta) o.oculta = true; return o; }));
      if (typeof toast === 'function') toast('Colunas atualizadas.', false);
    };
    pintar();
  }
  window.NFColExtraAbrir = abrir;
  mostrarBotao();
})();
/* ===== AJUSTES 59 - FIM ===== */
/* ===== AJUSTES 60 - AGENDA DO CELULAR / EXTERNA (SÓ LEITURA) NO CALENDÁRIO ===== */
(function () {
  if (window.NFAgExt || typeof URL_CONTA === 'undefined' || typeof carregarEventosHome !== 'function') return;
  window.NFAgExt = true;
  var MOVEL = !!(window.NowFindCelular && window.NowFindCelular.movel);
  var NOME = MOVEL ? 'Agenda do celular' : 'Agenda externa';
  var URL_AX = URL_CONTA + '/agenda-externa';
  var cache = { chave: '', quando: 0, eventos: [] };

  async function api(caminho, metodo, corpo) {
    var r = await fetch(URL_AX + caminho, { method: metodo || 'GET', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tokenAtual() }, body: corpo ? JSON.stringify(corpo) : undefined });
    var j = {}; try { j = await r.json(); } catch (e) {}
    return { status: r.status, j: j };
  }
  function h(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }

  /* traz os eventos de fora junto com os do NowFind, sempre marcados como somente leitura */
  var base = carregarEventosHome;
  carregarEventosHome = async function () {
    var r = await base.apply(this, arguments);
    try { await juntar(); } catch (e) {}
    return r;
  };
  async function juntar() {
    if (typeof tokenAtual !== 'function' || !tokenAtual() || typeof homeEventos === 'undefined') return;
    var m = (typeof homeMesExibido !== 'undefined' && homeMesExibido) ? homeMesExibido : new Date();
    var ini = new Date(m.getFullYear(), m.getMonth(), 1 - 14), fim = new Date(m.getFullYear(), m.getMonth() + 1, 1 + 14);
    var chave = ini.toISOString().slice(0, 10) + '|' + fim.toISOString().slice(0, 10);
    var lista;
    if (cache.chave === chave && Date.now() - cache.quando < 120000) lista = cache.eventos;
    else {
      var x = await api('/eventos?inicio=' + encodeURIComponent(ini.toISOString()) + '&fim=' + encodeURIComponent(fim.toISOString()), 'GET');
      if (!x.j.ok) return;
      lista = x.j.eventos || [];
      cache = { chave: chave, quando: Date.now(), eventos: lista };
      if ((x.j.erros || []).length && typeof toast === 'function') toast('Não consegui ler: ' + x.j.erros.join(', ') + '.', true);
    }
    if (!lista.length) return;
    var tem = {}; homeEventos.forEach(function (e) { tem[e.id] = 1; });
    var novos = lista.filter(function (e) { return !tem[e.id]; }).map(function (e) {
      var c = Object.assign({}, e); c.editavel = false; c.somenteLeitura = true; c.descricao = 'Vem da sua ' + NOME.toLowerCase() + ' (' + (e.fonte || '') + '). Só leitura aqui: para mudar, edite no aplicativo de origem.'; return c;
    });
    if (!novos.length) return;
    homeEventos = homeEventos.concat(novos);
    if (typeof renderizarCalendarioHome === 'function') renderizarCalendarioHome();
    if (typeof renderizarAgendaHome === 'function') renderizarAgendaHome();
    if (window.NFHomeAtualizar) window.NFHomeAtualizar();
  }

  /* ---------- janela para conectar ---------- */
  function abrir() {
    var fundo = h('div', 'nf-v-modal'), folha = h('div', 'nf-v-folha');
    folha.setAttribute('role', 'dialog'); folha.setAttribute('aria-label', NOME);
    folha.appendChild(h('h3', null, NOME + ' (só leitura)'));
    folha.appendChild(h('p', 'nf-dica', 'Mostra no calendário do NowFind os compromissos que você já tem em ' + (MOVEL ? 'outro aplicativo do celular' : 'outra agenda') + ' (Apple, Google, Outlook). Eles não podem ser editados aqui. Nada é enviado de volta.'));
    var lista = h('div'); folha.appendChild(lista);
    var passos = h('div', 'nf-dica');
    passos.innerHTML = '<b>No iPhone (app Calendário):</b> toque em "Calendários", no (i) ao lado do calendário, ative <b>Calendário Público</b>, toque em <b>Compartilhar Link</b> e copie.<br><b>No Google Agenda (computador):</b> Configurações do calendário &gt; <b>Endereço secreto no formato iCal</b>.<br><b>Dica:</b> use um calendário só para isso. Quem tiver o link consegue ler os eventos dele.';
    folha.appendChild(passos);
    var nome = document.createElement('input'); nome.type = 'text'; nome.maxLength = 40; nome.placeholder = 'Nome (ex.: Família)';
    var link = document.createElement('input'); link.type = 'text'; link.placeholder = 'Cole o link (webcal://... ou https://...)';
    [nome, link].forEach(function (i) { i.style.cssText = 'width:100%;margin:0 0 8px;padding:11px 12px;border-radius:12px;border:1px solid var(--borda,#DDDDE8);background:transparent;color:inherit;font:inherit;font-size:14px'; folha.appendChild(i); });
    var msg = h('div', 'nf-dica'); folha.appendChild(msg);
    var ac = h('div', 'nf-v-acoes');
    var fe = h('button', 'nf-v-btn', 'Fechar'); fe.type = 'button';
    var ad = h('button', 'nf-v-btn nf-v-prim', 'Conectar'); ad.type = 'button';
    ac.appendChild(fe); ac.appendChild(ad); folha.appendChild(ac);
    fundo.appendChild(folha); document.body.appendChild(fundo);
    function fechar() { fundo.remove(); }
    fe.onclick = fechar; fundo.addEventListener('click', function (e) { if (e.target === fundo) fechar(); });
    async function pintar() {
      lista.textContent = '';
      var x = await api('/lista', 'GET');
      (x.j.agendas || []).forEach(function (a) {
        var l = h('div'); l.style.cssText = 'display:flex;align-items:center;gap:10px;padding:9px 12px;margin:0 0 8px;border-radius:12px;border:1px solid var(--borda,#DDDDE8)';
        var t = h('div'); t.style.cssText = 'flex:1;min-width:0';
        var b1 = h('b', null, a.nome); b1.style.display = 'block';
        var b2 = h('small', null, a.ultimo_erro ? 'Erro: ' + a.ultimo_erro : (a.ultimo_ok_em ? 'Lida com sucesso' : 'Aguardando')); b2.style.cssText = 'opacity:.7;' + (a.ultimo_erro ? 'color:#E5202E;opacity:1' : '');
        t.appendChild(b1); t.appendChild(b2);
        var rm = h('button', 'nf-v-btn', 'Remover'); rm.type = 'button';
        rm.onclick = async function () { if (!confirm('Remover "' + a.nome + '" do NowFind? A agenda original não é afetada.')) return; await api('/remover', 'POST', { id: a.id }); cache.chave = ''; await pintar(); await recarregar(); };
        l.appendChild(t); l.appendChild(rm); lista.appendChild(l);
      });
      if (!(x.j.agendas || []).length) lista.appendChild(h('div', 'nf-dica', 'Nenhuma agenda conectada ainda.'));
    }
    ad.onclick = async function () {
      if (!link.value.trim()) { msg.textContent = 'Cole o link da agenda.'; return; }
      ad.disabled = true; msg.textContent = 'Lendo a agenda...';
      var x = await api('/adicionar', 'POST', { nome: nome.value, url: link.value });
      ad.disabled = false;
      if (!x.j.ok) { msg.textContent = x.j.erro || 'Não consegui conectar.'; return; }
      msg.textContent = 'Conectada. ' + x.j.proximos60dias + ' compromisso(s) nos próximos 60 dias.';
      link.value = ''; nome.value = ''; cache.chave = '';
      await pintar(); await recarregar();
    };
    pintar();
  }
  async function recarregar() { try { await carregarEventosHome(); } catch (e) {} }

  /* ---------- item nas Configurações ---------- */
  (function () {
    var f = document.querySelector('#modalConfig .folha');
    if (!f || document.getElementById('cfgAgExtSec')) return;
    var sec = document.createElement('div'); sec.id = 'cfgAgExtSec';
    var rot = document.createElement('label'); rot.textContent = NOME; sec.appendChild(rot);
    var b = document.createElement('button'); b.type = 'button';
    b.style.cssText = 'display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:12px 14px;border-radius:14px;border:1px solid var(--borda,#DDDDE8);background:transparent;color:inherit;font:inherit;cursor:pointer';
    var t = document.createElement('span'); t.style.cssText = 'flex:1;min-width:0';
    var t1 = document.createElement('b'); t1.style.display = 'block'; t1.textContent = 'Ver compromissos de outra agenda aqui';
    var t2 = document.createElement('small'); t2.style.cssText = 'display:block;opacity:.75;margin-top:2px;font-size:12.5px'; t2.textContent = 'Só leitura: Apple, Google ou Outlook por link';
    t.appendChild(t1); t.appendChild(t2); b.appendChild(t);
    var seta = document.createElement('span'); seta.textContent = '›'; seta.style.cssText = 'font-size:22px;opacity:.5'; b.appendChild(seta);
    b.addEventListener('click', function () { var x = document.getElementById('modalConfig'); if (x) x.classList.add('oculto'); abrir(); });
    sec.appendChild(b);
    var ref = document.getElementById('cfgCelularSec');
    if (ref && ref.nextSibling) f.insertBefore(sec, ref.nextSibling);
    else { var d = f.querySelector('p.dica'); if (d) f.insertBefore(sec, d); else f.appendChild(sec); }
  })();
  window.NFAgExtAbrir = abrir;
  setTimeout(recarregar, 1500);
})();
/* ===== AJUSTES 60 - FIM ===== */


carregarSortable();
restaurarSessao();


/* ===== AJUSTES 61 - ESQUECI A SENHA E ACEITE DOS TERMOS ===== */
(function () {
  var btnAuth = document.getElementById('btnAuth');
  var blocoNome = document.getElementById('blocoNome');
  var blocoConfirmar = document.getElementById('blocoConfirmar');
  if (!btnAuth || !blocoNome || !blocoConfirmar || document.getElementById('blocoAceite')) return;

  /* ---- caixa de aceite (só no cadastro) ---- */
  var aceite = document.createElement('label');
  aceite.id = 'blocoAceite';
  aceite.className = 'oculto';
  aceite.style.cssText = 'display:flex;gap:8px;align-items:flex-start;margin:12px 0;font-size:13px;line-height:1.4';
  var caixa = document.createElement('input');
  caixa.type = 'checkbox';
  caixa.id = 'inAceite';
  caixa.style.cssText = 'width:auto;margin-top:2px;flex:none';
  aceite.appendChild(caixa);
  var sp = document.createElement('span');
  sp.appendChild(document.createTextNode('Tenho 18 anos ou mais e li e aceito os '));
  var a1 = document.createElement('a'); a1.href = 'termos.html'; a1.target = '_blank'; a1.rel = 'noopener'; a1.textContent = 'Termos de Uso';
  sp.appendChild(a1);
  sp.appendChild(document.createTextNode(' e a '));
  var a2 = document.createElement('a'); a2.href = 'privacidade.html'; a2.target = '_blank'; a2.rel = 'noopener'; a2.textContent = 'Política de Privacidade';
  sp.appendChild(a2);
  sp.appendChild(document.createTextNode('.'));
  aceite.appendChild(sp);
  var msg = document.getElementById('authMsg');
  msg.parentNode.insertBefore(aceite, msg);

  /* ---- link "Esqueci minha senha" (só no login) ---- */
  var esq = document.createElement('button');
  esq.id = 'btnEsqueci';
  esq.type = 'button';
  esq.className = 'link';
  esq.textContent = 'Esqueci minha senha';
  esq.style.cssText = 'display:block;margin:10px auto 0';
  btnAuth.parentNode.insertBefore(esq, btnAuth.nextSibling);

  function sincronizar() {
    var cadastro = !blocoNome.classList.contains('oculto');
    aceite.classList.toggle('oculto', !cadastro);
    aceite.style.display = cadastro ? 'flex' : 'none';
    esq.style.display = cadastro ? 'none' : 'block';
  }
  new MutationObserver(sincronizar).observe(blocoNome, { attributes: true, attributeFilter: ['class'] });
  sincronizar();

  esq.addEventListener('click', async function () {
    var email = (document.getElementById('inEmail').value || '').trim().toLowerCase();
    if (!email) { msgAuth('Digite o seu e-mail no campo acima e toque de novo.', true); return; }
    esq.disabled = true;
    try {
      var r = await fetch(URL_CONTA + '/esqueci', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email })
      });
      var j = await r.json();
      msgAuth(j.mensagem || j.erro || 'Pedido enviado.', !j.ok);
    } catch (e) {
      msgAuth('Sem conexão com o servidor. Tente de novo.', true);
    } finally { esq.disabled = false; }
  });

  /* ---- envia o aceite junto com o cadastro ---- */
  var fetchAntes = window.fetch.bind(window);
  window.fetch = function (entrada, opcoes) {
    try {
      var texto = typeof entrada === 'string' ? entrada : ((entrada && entrada.url) || '');
      var caminho = new URL(texto, location.href).pathname;
      if (/\/api\/conta\/cadastro$/.test(caminho) && opcoes && typeof opcoes.body === 'string') {
        var corpo = JSON.parse(opcoes.body);
        corpo.aceite = !!caixa.checked;
        opcoes = Object.assign({}, opcoes, { body: JSON.stringify(corpo) });
      }
    } catch (e) {}
    return fetchAntes(entrada, opcoes);
  };

  /* ---- tela de nova senha (link do e-mail: /?redefinir=TOKEN) ---- */
  var token = '';
  try { token = new URLSearchParams(location.search).get('redefinir') || ''; } catch (e) {}
  if (!/^[0-9a-f]{64}$/.test(token)) return;

  var ov = document.createElement('div');
  ov.style.cssText = 'position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.6)';
  var cx = document.createElement('div');
  cx.style.cssText = 'width:100%;max-width:400px;padding:20px;border-radius:18px;background:#fff;color:#14172B;font:15px/1.4 system-ui,sans-serif';
  cx.innerHTML = '<h2 style="margin:0 0 6px;font-size:19px">Criar nova senha</h2>' +
    '<p style="margin:0 0 10px;font-size:13px;color:#5B6078">Escolha uma senha com pelo menos 8 caracteres.</p>' +
    '<input id="nfRedSenha" type="password" placeholder="Nova senha" autocomplete="new-password" style="width:100%;box-sizing:border-box;padding:11px 12px;margin-bottom:8px;border-radius:10px;border:1px solid #DDDDE8;font:inherit">' +
    '<input id="nfRedConf" type="password" placeholder="Repita a nova senha" autocomplete="new-password" style="width:100%;box-sizing:border-box;padding:11px 12px;border-radius:10px;border:1px solid #DDDDE8;font:inherit">' +
    '<div id="nfRedMsg" style="margin-top:10px;font-size:13px"></div>' +
    '<button id="nfRedOk" style="width:100%;margin-top:14px;padding:12px;border:none;border-radius:12px;background:#0000ff;color:#fff;font:inherit;font-weight:700;cursor:pointer">Salvar nova senha</button>';
  ov.appendChild(cx);
  document.body.appendChild(ov);
  var m = cx.querySelector('#nfRedMsg');
  cx.querySelector('#nfRedOk').addEventListener('click', async function () {
    var b = this; b.disabled = true;
    try {
      var r = await fetch(URL_CONTA + '/redefinir', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: token, senha: cx.querySelector('#nfRedSenha').value, confirmar: cx.querySelector('#nfRedConf').value })
      });
      var j = await r.json();
      if (j.ok) {
        try { history.replaceState(null, '', location.pathname); } catch (e) {}
        ov.remove();
        try { localStorage.removeItem('nowfind_token'); localStorage.removeItem('nowfind_usuario'); } catch (e) {}
        msgAuth(j.mensagem || 'Senha alterada. Entre com a nova senha.', false);
        return;
      }
      m.style.color = '#E5202E'; m.textContent = j.erro || 'Não foi possível alterar.';
    } catch (e) {
      m.style.color = '#E5202E'; m.textContent = 'Sem conexão com o servidor. Tente de novo.';
    } finally { b.disabled = false; }
  });
})();
/* ===== AJUSTES 61 - FIM ===== */
/* ===== AJUSTES 62 - PÁGINA DE VENDAS ANTES DO LOGIN ===== */
(function () {
  var corpo = document.documentElement;
  function ir(modo) {
    corpo.classList.remove('nf-land');
    window.scrollTo(0, 0);
    var t = document.getElementById('authTitulo');
    var emEntrar = !!t && t.textContent.trim() === 'Entrar';
    var troca = document.getElementById('btnTroca');
    if (troca && ((modo === 'cadastro' && emEntrar) || (modo === 'entrar' && !emEntrar))) troca.click();
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-lp]'), function (b) {
    b.addEventListener('click', function () { ir(b.getAttribute('data-lp')); });
  });
  var voltar = document.getElementById('lpVoltar');
  if (voltar) voltar.addEventListener('click', function () {
    corpo.classList.add('nf-land');
    window.scrollTo(0, 0);
  });
  /* identificação de quem mantém o serviço (rodapé), vinda de contato.js */
  var c = window.NOWFIND_CONTATO, r = document.getElementById('lpResp');
  if (c && r && c.responsavel && c.responsavel.indexOf('COLOQUE') < 0) {
    r.textContent = 'NowFind é mantido por ' + c.responsavel + (c.cidade && c.cidade.indexOf('COLOQUE') < 0 ? ', ' + c.cidade : '') +
      (c.email && c.email.indexOf('COLOQUE') < 0 ? ' · ' + c.email : '') + '.';
  }
})();
/* ===== AJUSTES 62 - FIM ===== */
/* AJUSTES 63 - layout do protótipo: barra superior com busca e blocos do painel */
(function(){
  var NOMES_TELA = { hoje:'Painel', projetos:'Projetos', espaco:'Projetos', ia:'IA', revisao:'Revisão semanal', entrada:'Entrada' };
  var SVG = 'http://www.w3.org/2000/svg';

  function svgEl(tag, attrs){
    var n = document.createElementNS(SVG, tag);
    Object.keys(attrs || {}).forEach(function(k){ n.setAttribute(k, attrs[k]); });
    return n;
  }
  function anel(pct, tam){
    var r = (tam - 8) / 2, c = 2 * Math.PI * r;
    var s = svgEl('svg', { width: tam, height: tam, viewBox: '0 0 ' + tam + ' ' + tam, 'aria-hidden': 'true', 'class': 'nf-anel' });
    s.appendChild(svgEl('circle', { cx: tam/2, cy: tam/2, r: r, fill: 'none', 'class': 'nf-anel-fundo', 'stroke-width': 5 }));
    s.appendChild(svgEl('circle', { cx: tam/2, cy: tam/2, r: r, fill: 'none', 'class': 'nf-anel-valor', 'stroke-width': 5,
      'stroke-linecap': 'round', 'stroke-dasharray': (c * Math.max(0, Math.min(100, pct)) / 100).toFixed(1) + ' ' + c.toFixed(1),
      transform: 'rotate(-90 ' + tam/2 + ' ' + tam/2 + ')' }));
    return s;
  }
  function tempoDe(i){ return new Date(i.atualizadoEm || i.criadoEm).getTime(); }
  function ehFeita(i){ return i.status === 'realizado' || i.status === 'validado'; }

  /* ---------- barra superior ---------- */
  var topo = null, caixaBusca = null, campo = null, sino = null, trilha = null;
  var telaAtual = 'hoje';

  function montarTopo(){
    if (topo || !$('app')) return;
    var main = document.querySelector('#app > main');
    if (!main) return;
    topo = el('div', 'nf-topo');
    trilha = el('div', 'nf-trilha');
    topo.appendChild(trilha);

    var busca = el('div', 'nf-busca');
    campo = el('input');
    campo.type = 'search';
    campo.placeholder = 'Buscar tarefas e projetos...';
    campo.setAttribute('aria-label', 'Buscar tarefas e projetos');
    caixaBusca = el('div', 'nf-busca-res oculto');
    busca.appendChild(campo);
    busca.appendChild(caixaBusca);
    topo.appendChild(busca);

    var nova = el('button', 'nf-topo-nova', '+ Tarefa');
    nova.type = 'button';
    nova.addEventListener('click', function(){ abrirCaptura(); });
    topo.appendChild(nova);

    sino = el('button', 'nf-sino');
    sino.type = 'button';
    sino.setAttribute('aria-label', 'Tarefas atrasadas');
    sino.addEventListener('click', function(){
      if (document.body.classList.contains('home-aberta')){
        try { abrirAmbientePelaHome('pessoal'); } catch (e) {}
        setTimeout(function(){ try { trocarTela('hoje'); } catch (e) {} }, 250);
      } else trocarTela('hoje');
    });
    topo.appendChild(sino);

    main.insertBefore(topo, main.firstChild);

    campo.addEventListener('input', buscar);
    campo.addEventListener('focus', buscar);
    document.addEventListener('click', function(e){
      if (!busca.contains(e.target)) caixaBusca.classList.add('oculto');
    });
    document.addEventListener('keydown', function(e){
      if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')){
        e.preventDefault(); campo.focus();
      }
      if (e.key === 'Escape') caixaBusca.classList.add('oculto');
    });
    atualizarTopo();
  }

  function buscar(){
    var q = (campo.value || '').trim().toLowerCase();
    caixaBusca.innerHTML = '';
    if (q.length < 2){ caixaBusca.classList.add('oculto'); return; }
    var achados = [];
    (dados.projetos || []).forEach(function(p){
      if ((p.nome || '').toLowerCase().indexOf(q) >= 0) achados.push({ t: p.nome, s: 'Projeto', f: function(){ trocarTela('projetos'); abrirDetalhe(p.id); } });
    });
    (dados.itens || []).forEach(function(i){
      if ((i.texto || '').toLowerCase().indexOf(q) >= 0){
        var p = i.projetoId ? acharProjeto(i.projetoId) : null;
        achados.push({ t: i.texto, s: (NOMES[i.status] || i.status) + (p ? ' · ' + p.nome : ''), f: function(){ abrirCaptura(i.id); } });
      }
    });
    if (!achados.length) caixaBusca.appendChild(el('div', 'nf-busca-vazio', 'Nada encontrado.'));
    achados.slice(0, 8).forEach(function(a){
      var b = el('button', 'nf-busca-item');
      b.type = 'button';
      b.appendChild(el('b', null, a.t));
      b.appendChild(el('small', null, a.s));
      b.addEventListener('click', function(){ caixaBusca.classList.add('oculto'); campo.value = ''; a.f(); });
      caixaBusca.appendChild(b);
    });
    caixaBusca.classList.remove('oculto');
  }

  function atualizarTopo(){
    if (!topo) return;
    var amb = (typeof ambiente !== 'undefined' && ambiente) ? ambiente : 'pessoal';
    var nomeAmb = { pessoal:'Pessoal', profissional:'Profissional', compartilhado:'Espaços' }[amb] || 'NowFind';
    trilha.innerHTML = '';
    var noInicio = document.body.classList.contains('home-aberta') || document.body.classList.contains('na-home');
    trilha.appendChild(el('span', null, noInicio ? 'NowFind' : nomeAmb));
    trilha.appendChild(el('i', null, '/'));
    trilha.appendChild(el('b', null, noInicio ? 'Início' : (NOMES_TELA[telaAtual] || 'Painel')));
    var atrasadas = (dados.itens || []).filter(function(i){
      return !ehFeita(i) && prazoEhData(i.prazo) && i.prazo < new Date().toISOString().slice(0, 10);
    }).length;
    sino.innerHTML = '';
    sino.appendChild(svgIcone());
    if (atrasadas){
      sino.appendChild(el('span', 'nf-sino-n', String(atrasadas > 9 ? '9+' : atrasadas)));
      sino.title = atrasadas + (atrasadas === 1 ? ' tarefa atrasada' : ' tarefas atrasadas');
    } else sino.title = 'Nada atrasado';
  }
  function svgIcone(){
    var s = svgEl('svg', { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' });
    s.appendChild(svgEl('path', { d: 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9' }));
    s.appendChild(svgEl('path', { d: 'M13.7 21a2 2 0 0 1-3.4 0' }));
    return s;
  }

  var trocarTelaAntes = trocarTela;
  trocarTela = function(nome){
    telaAtual = nome;
    var r = trocarTelaAntes.apply(this, arguments);
    montarTopo();
    atualizarTopo();
    return r;
  };

  /* ---------- painel: anéis, próximo compromisso, semana e velocidade ---------- */
  function blocoCard(titulo, extra){
    var c = el('section', 'nf-card' + (extra ? ' ' + extra : ''));
    c.appendChild(el('h3', null, titulo));
    return c;
  }

  function montarExtras(){
    var raiz = $('painelHoje');
    if (!raiz) return;

    /* anéis nos cartões de números */
    var cards = raiz.querySelectorAll('.stats div[data-alvo]');
    var soma = 0, vals = [];
    cards.forEach(function(d){ var n = parseInt(d.querySelector('strong').textContent, 10) || 0; vals.push(n); soma += n; });
    cards.forEach(function(d, k){
      var velho = d.querySelector('.nf-anel'); if (velho) velho.remove();
      if (!d.querySelector('.nf-txt')){
        var cx = el('div', 'nf-txt');
        while (d.firstChild) cx.appendChild(d.firstChild);
        d.appendChild(cx);
      }
      var pct = soma ? Math.round(vals[k] * 100 / soma) : 0;
      d.appendChild(anel(pct, 48));
    });

    /* blocos novos acima da grade */
    var antigo = raiz.querySelector('.nf-extras'); if (antigo) antigo.remove();
    var extras = el('div', 'nf-extras');

    /* próximo compromisso */
    var agora = Date.now();
    var prox = (typeof homeEventos !== 'undefined' ? homeEventos : [])
      .filter(function(e){ return new Date(e.inicio).getTime() >= agora; })
      .sort(function(a, b){ return new Date(a.inicio) - new Date(b.inicio); })[0];
    var pc = el('section', 'nf-card nf-prox');
    if (prox){
      var d = new Date(prox.inicio);
      var hoje = d.toDateString() === new Date().toDateString();
      pc.appendChild(el('small', null, 'PRÓXIMO COMPROMISSO'));
      pc.appendChild(el('strong', null, d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })));
      pc.appendChild(el('span', null, (prox.titulo || 'Evento') + (hoje ? '' : ' · ' + d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }))));
    } else {
      pc.appendChild(el('small', null, 'PRÓXIMO COMPROMISSO'));
      pc.appendChild(el('span', null, 'Agenda livre por enquanto.'));
    }
    pc.addEventListener('click', function(){ var b = document.querySelector('nav [data-view="calendario"], #btnCalendario'); if (b) b.click(); });
    extras.appendChild(pc);

    /* sua semana */
    var dias = [], hojeZero = new Date(); hojeZero.setHours(0, 0, 0, 0);
    for (var k = 6; k >= 0; k--) dias.push(new Date(hojeZero.getTime() - k * 86400000));
    var porDia = dias.map(function(di){
      var ini = di.getTime(), fim = ini + 86400000;
      return (dados.itens || []).filter(function(i){ return ehFeita(i) && tempoDe(i) >= ini && tempoDe(i) < fim; }).length;
    });
    var totalSem = porDia.reduce(function(a, b){ return a + b; }, 0);
    var sem = blocoCard('Sua semana');
    sem.appendChild(el('span', 'nf-card-nota', totalSem + (totalSem === 1 ? ' feita' : ' feitas')));
    var barras = el('div', 'nf-barras');
    var max = Math.max.apply(null, porDia.concat([1]));
    porDia.forEach(function(n, k){
      var col = el('div', 'nf-barra-col');
      var b = el('div', 'nf-barra' + (k === 6 ? ' hoje' : ''));
      b.style.height = Math.max(6, Math.round(n * 100 / max)) + '%';
      b.title = n + (n === 1 ? ' feita' : ' feitas');
      col.appendChild(b);
      col.appendChild(el('small', null, ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'][dias[k].getDay()]));
      barras.appendChild(col);
    });
    sem.appendChild(barras);
    extras.appendChild(sem);

    /* velocidade: concluídas por semana, 5 semanas */
    var sems = [];
    for (var w = 4; w >= 0; w--){
      var fim = hojeZero.getTime() + 86400000 - w * 7 * 86400000, ini = fim - 7 * 86400000;
      sems.push((dados.itens || []).filter(function(i){ return ehFeita(i) && tempoDe(i) >= ini && tempoDe(i) < fim; }).length);
    }
    var vel = blocoCard('Velocidade');
    var mx = Math.max.apply(null, sems.concat([1]));
    var W = 220, Hh = 84, pts = sems.map(function(n, k){ return [10 + k * (W - 20) / 4, Hh - 8 - (Hh - 22) * n / mx]; });
    var sv = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + (Hh + 16), width: '100%', role: 'img', 'aria-label': 'Tarefas concluídas por semana: ' + sems.join(', ') });
    sv.appendChild(svgEl('polygon', { 'class': 'nf-vel-area', points: '10,' + (Hh - 8) + ' ' + pts.map(function(p){ return p.join(','); }).join(' ') + ' ' + (W - 10) + ',' + (Hh - 8) }));
    sv.appendChild(svgEl('polyline', { 'class': 'nf-vel-linha', fill: 'none', points: pts.map(function(p){ return p.join(','); }).join(' ') }));
    var u = pts[pts.length - 1];
    sv.appendChild(svgEl('circle', { 'class': 'nf-vel-ponto', cx: u[0], cy: u[1], r: 4.5 }));
    sems.forEach(function(n, k){
      var t = svgEl('text', { x: pts[k][0], y: Hh + 10, 'text-anchor': 'middle', 'class': 'nf-vel-rot' });
      t.textContent = 'S' + (k + 1);
      sv.appendChild(t);
    });
    vel.appendChild(el('span', 'nf-card-nota', 'últimas 5 semanas'));
    vel.appendChild(sv);
    extras.appendChild(vel);

    var grade = raiz.querySelector('.grade-hoje');
    raiz.insertBefore(extras, grade);

    /* títulos do protótipo */
    var h = raiz.querySelector('#listaFoco') && raiz.querySelector('#listaFoco').parentNode.querySelector('.secao h3');
    if (h){
      var feitasHoje = (dados.itens || []).filter(function(i){ return ehFeita(i) && tempoDe(i) >= hojeZero.getTime(); }).length;
      var ativas = (dados.itens || []).filter(function(i){ return i.status === 'afazer' || i.status === 'andamento'; }).length;
      h.textContent = 'Foco do dia';
      var pill = h.parentNode.querySelector('.nf-pill');
      if (!pill){ pill = el('span', 'nf-pill'); h.parentNode.appendChild(pill); }
      pill.textContent = feitasHoje + ' de ' + (feitasHoje + ativas) + ' feitas';
    }
  }

  var renderAntes = renderPainelHoje;
  renderPainelHoje = function(){
    renderAntes.apply(this, arguments);
    try { montarExtras(); atualizarTopo(); } catch (e) {}
  };

  /* o menu chama a tela de hoje de Painel, como no protótipo */
  function renomearMenu(){
    document.querySelectorAll('nav button[data-view="hoje"]').forEach(function(b){
      var r = b.querySelector('.nav-rot'); if (r && r.textContent !== 'Painel') r.textContent = 'Painel';
      if (b.getAttribute('data-tip') !== 'Painel') b.setAttribute('data-tip', 'Painel');
    });
    var ativo = document.body.classList.contains('home-aberta') || document.body.classList.contains('na-home');
    if (ativo !== renomearMenu.antes){ renomearMenu.antes = ativo; atualizarTopo(); }
  }
  setInterval(renomearMenu, 150);

  try { montarTopo(); atualizarTopo(); } catch (e) {}

  /* o topo aparece já na primeira tela que o app mostrar */
  var tenta = setInterval(function(){
    var app = $('app');
    if (app && !app.classList.contains('oculto')){ montarTopo(); atualizarTopo(); clearInterval(tenta); }
  }, 400);
})();
/* AJUSTES 65 - tela de Relatórios (todos os ambientes) e tela do Time (Espaços) */
(function(){
  var modo = 'relatorios';
  var view = null, nomeMenu = { relatorios: 'Relatórios', time: 'Time' };
  var ICONE = {
    relatorios: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
    time: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17.5" cy="9" r="2.4"/><path d="M17 14.3c2.5.2 4.5 2.2 4.5 4.7"/></svg>'
  };

  function ambAtual(){ return (typeof ambiente !== 'undefined' && ambiente) ? ambiente : 'pessoal'; }
  function feita(t){ return t.status === 'realizado' || t.status === 'validado'; }
  function hojeISO(){ return new Date().toISOString().slice(0, 10); }
  function quando(t){ return new Date(t.concluidoEm || t.atualizadoEm || t.criadoEm || 0).getTime(); }

  /* junta as tarefas do ambiente aberto */
  function coletar(){
    var amb = ambAtual(), tarefas = [], projetos = [];
    if (amb === 'compartilhado'){
      Object.keys(projEsp || {}).forEach(function(id){
        var reg = projEsp[id]; if (!reg || !reg.dados) return;
        var nome = nomeProj(id, reg.dados), lista = reg.dados.tarefas || [];
        projetos.push({ nome: nome, tarefas: lista });
        lista.forEach(function(t){ tarefas.push({ t: t, projeto: nome, resp: t.responsaveis || [], texto: t.titulo || t.texto || t.nome || 'Tarefa' }); });
      });
    } else {
      var ps = (dados.projetos || []).filter(function(p){ return !p.tipo || p.tipo === amb; });
      var ids = {}; ps.forEach(function(p){ ids[p.id] = p; });
      var its = (dados.itens || []).filter(function(i){ return i.status !== 'entrada' && i.status !== 'conhecimento' && (!i.tipo || i.tipo === amb); });
      ps.forEach(function(p){ projetos.push({ nome: p.nome, tarefas: its.filter(function(i){ return i.projetoId === p.id; }) }); });
      its.forEach(function(i){ tarefas.push({ t: i, projeto: ids[i.projetoId] ? ids[i.projetoId].nome : 'Sem projeto', resp: [], texto: i.texto }); });
    }
    return { tarefas: tarefas, projetos: projetos, amb: amb };
  }

  function card(titulo, nota){
    var c = el('section', 'nf-card');
    c.appendChild(el('h3', null, titulo));
    if (nota) c.appendChild(el('span', 'nf-card-nota', nota));
    return c;
  }
  function kpi(valor, rot, cor){
    var k = el('div', 'rel-kpi');
    if (cor) k.style.setProperty('--c', cor);
    k.appendChild(el('strong', null, String(valor)));
    k.appendChild(el('span', null, rot));
    return k;
  }
  function barraH(rot, n, max, cor){
    var l = el('div', 'rel-linha');
    l.appendChild(el('span', 'rel-rot', rot));
    var tr = el('div', 'rel-trilho'), b = el('i');
    b.style.width = (max ? Math.max(n ? 4 : 0, Math.round(n * 100 / max)) : 0) + '%';
    if (cor) b.style.background = cor;
    tr.appendChild(b);
    l.appendChild(tr);
    l.appendChild(el('b', 'rel-n', String(n)));
    return l;
  }

  function secaoTime(raiz, d){
    var membros = (typeof espMembros !== 'undefined' ? espMembros : []) || [];
    var c = card('Carga do Time', membros.length + (membros.length === 1 ? ' pessoa' : ' pessoas'));
    if (!membros.length){
      c.appendChild(el('p', 'dica', 'Abra um Espaço para ver as pessoas do Time e a carga de cada uma.'));
      raiz.appendChild(c); return;
    }
    var linhas = membros.map(function(m){
      var minhas = d.tarefas.filter(function(x){ return x.resp.indexOf(m.id) >= 0; });
      var abertas = minhas.filter(function(x){ return !feita(x.t); }).length;
      var feitas = minhas.length - abertas;
      var atras = minhas.filter(function(x){ return !feita(x.t) && x.t.prazo && x.t.prazo < hojeISO(); }).length;
      return { m: m, abertas: abertas, feitas: feitas, atras: atras };
    });
    var max = Math.max.apply(null, linhas.map(function(x){ return x.abertas + x.feitas; }).concat([1]));
    linhas.forEach(function(x){
      var l = el('div', 'time-linha');
      var av = el('span', 'time-av', inicial(x.m.nome)); l.appendChild(av);
      var meio = el('div', 'time-meio');
      meio.appendChild(el('b', null, x.m.nome + (x.m.id === meuId() ? ' (eu)' : '')));
      var tr = el('div', 'time-barra');
      var a = el('i', 'ab'), f = el('i', 'ok');
      a.style.width = Math.round(x.abertas * 100 / max) + '%';
      f.style.width = Math.round(x.feitas * 100 / max) + '%';
      tr.appendChild(a); tr.appendChild(f);
      meio.appendChild(tr);
      l.appendChild(meio);
      var n = el('div', 'time-n');
      n.appendChild(el('span', null, x.abertas + ' abertas · ' + x.feitas + ' feitas'));
      if (x.atras) n.appendChild(el('em', null, x.atras + (x.atras === 1 ? ' atrasada' : ' atrasadas')));
      l.appendChild(n);
      c.appendChild(l);
    });
    raiz.appendChild(c);
  }

  function renderizar(){
    if (!view) return;
    view.innerHTML = '';
    var d = coletar();
    var nomeAmb = { pessoal: 'Pessoal', profissional: 'Profissional', compartilhado: 'Espaços' }[d.amb];
    var cab = el('div', 'rel-cab');
    var h = el('div');
    h.appendChild(el('small', null, nomeAmb.toUpperCase()));
    h.appendChild(el('h2', null, modo === 'time' ? 'Time' : 'Relatórios'));
    cab.appendChild(h);
    view.appendChild(cab);

    if (modo === 'time'){ secaoTime(view, d); return; }

    var hoje = hojeISO(), agora = Date.now();
    var abertas = d.tarefas.filter(function(x){ return !feita(x.t); });
    var atras = abertas.filter(function(x){ return x.t.prazo && x.t.prazo < hoje; });
    var feitas30 = d.tarefas.filter(function(x){ return feita(x.t) && agora - quando(x.t) < 30 * 86400000; });
    var total = d.tarefas.length;
    var pctFeitas = total ? Math.round((total - abertas.length) * 100 / total) : 0;

    var kp = el('div', 'rel-kpis');
    kp.appendChild(kpi(abertas.length, 'Tarefas abertas', '#00638E'));
    kp.appendChild(kpi(feitas30.length, 'Feitas em 30 dias', '#153A4C'));
    kp.appendChild(kpi(atras.length, 'Atrasadas', '#E5484D'));
    kp.appendChild(kpi(pctFeitas + '%', 'Do total concluído', '#00065F'));
    view.appendChild(kp);

    var linha = el('div', 'rel-grade');

    /* concluídas por semana */
    var semanas = [], z = new Date(); z.setHours(0, 0, 0, 0);
    for (var w = 7; w >= 0; w--){
      var fim = z.getTime() + 86400000 - w * 7 * 86400000, ini = fim - 7 * 86400000;
      semanas.push(d.tarefas.filter(function(x){ var q = quando(x.t); return feita(x.t) && q >= ini && q < fim; }).length);
    }
    var cs = card('Concluídas por semana', 'últimas 8 semanas');
    var mx = Math.max.apply(null, semanas.concat([1]));
    var bars = el('div', 'nf-barras rel-barras');
    semanas.forEach(function(n, k){
      var col = el('div', 'nf-barra-col'), b = el('div', 'nf-barra' + (k === 7 ? ' hoje' : ''));
      b.style.height = Math.max(6, Math.round(n * 100 / mx)) + '%';
      b.title = n + (n === 1 ? ' feita' : ' feitas');
      col.appendChild(el('small', 'rel-val', String(n)));
      col.appendChild(b);
      col.appendChild(el('small', null, 'S' + (k + 1)));
      bars.appendChild(col);
    });
    cs.appendChild(bars);
    linha.appendChild(cs);

    /* por situação */
    var st = card('Por situação');
    var cores = { afazer: '#9AA7B0', andamento: '#4F8CFF', aguardando: '#8B5CF6', realizado: '#22B573', validado: '#4F5FFF' };
    var cont = {}; d.tarefas.forEach(function(x){ cont[x.t.status] = (cont[x.t.status] || 0) + 1; });
    var mxs = Math.max.apply(null, Object.keys(cores).map(function(k){ return cont[k] || 0; }).concat([1]));
    Object.keys(cores).forEach(function(k){ st.appendChild(barraH(NOMES[k] || k, cont[k] || 0, mxs, cores[k])); });
    linha.appendChild(st);
    view.appendChild(linha);

    /* projetos */
    var pj = card('Progresso por projeto');
    if (!d.projetos.length) pj.appendChild(el('p', 'dica', 'Nenhum projeto ainda.'));
    d.projetos.forEach(function(p){
      var tt = p.tarefas.length, ok = p.tarefas.filter(feita).length;
      var l = barraH(p.nome, tt ? Math.round(ok * 100 / tt) : 0, 100, '#00638E');
      l.lastChild.textContent = (tt ? Math.round(ok * 100 / tt) : 0) + '% · ' + ok + '/' + tt;
      pj.appendChild(l);
    });
    view.appendChild(pj);

    /* atrasadas */
    var at = card('Atrasadas', atras.length ? atras.length + ' para resolver' : 'tudo em dia');
    atras.sort(function(a, b){ return a.t.prazo < b.t.prazo ? -1 : 1; }).slice(0, 8).forEach(function(x){
      var l = el('div', 'rel-atraso');
      l.appendChild(el('b', null, x.texto));
      l.appendChild(el('small', null, x.projeto + ' · prazo ' + x.t.prazo.split('-').reverse().join('/')));
      at.appendChild(l);
    });
    view.appendChild(at);

    if (d.amb === 'compartilhado') secaoTime(view, d);
  }

  function montar(){
    if (view) return true;
    var ref = $('view-revisao');
    if (!ref) return false;
    view = el('div', 'oculto');
    view.id = 'view-relatorios';
    ref.parentNode.insertBefore(view, ref.nextSibling);
    return true;
  }

  function novoBotao(chave, depoisDe){
    var nav = document.querySelector('nav');
    if (!nav || nav.querySelector('[data-view="' + chave + '"]')) return;
    var ref = nav.querySelector('button[data-view="' + depoisDe + '"]');
    if (!ref) return;
    var b = el('button', 'nav-item');
    b.type = 'button';
    b.setAttribute('data-view', chave);
    b.setAttribute('data-tip', nomeMenu[chave]);
    b.innerHTML = '<span class="nav-ico">' + ICONE[chave] + '</span><span class="nav-rot">' + nomeMenu[chave] + '</span>';
    b.addEventListener('click', function(){ trocarTela(chave); });
    ref.parentNode.insertBefore(b, ref.nextSibling);
  }

  var antes = trocarTela;
  trocarTela = function(nome){
    montar();
    if (view && (nome === 'relatorios' || nome === 'time')){
      modo = nome;
      var r = antes.call(this, 'revisao');
      var rv = $('view-revisao'); if (rv) rv.classList.add('oculto');
      view.classList.remove('oculto');
      document.querySelectorAll('nav [data-view]').forEach(function(b){ b.classList.toggle('ativo', b.getAttribute('data-view') === nome); });
      var tr = document.querySelector('.nf-trilha b'); if (tr) tr.textContent = nomeMenu[nome];
      renderizar();
      return r;
    }
    if (view) view.classList.add('oculto');
    return antes.apply(this, arguments);
  };

  setInterval(function(){
    if (!montar()) return;
    novoBotao('relatorios', 'projetos');
    novoBotao('time', 'relatorios');
    var t = document.querySelector('nav [data-view="time"]');
    if (t) t.classList.toggle('nf-fora', ambAtual() !== 'compartilhado');
    if (view && !view.classList.contains('oculto')) {
      var chave = ambAtual() + '|' + (typeof espMembros !== 'undefined' ? espMembros.length : 0) + '|' + Object.keys(projEsp || {}).length + '|' + (dados.itens || []).length;
      if (chave !== renderizar.chave){ renderizar.chave = chave; renderizar(); }
    }
  }, 400);
})();
/* AJUSTES 66 - "Meu plano" nas Configurações: ver o plano, assinar e cancelar */
(function(){
  var NOME = { gratis: 'Grátis', equipe: 'Time', pro: 'Pro' };
  var caixa = null, estado = null, ocupado = false;

  function api(caminho, metodo, corpo){
    return fetch(URL_CONTA + caminho, {
      method: metodo || 'GET',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tokenAtual() },
      body: corpo ? JSON.stringify(corpo) : undefined
    }).then(function(r){ return r.json().catch(function(){ return {}; }); });
  }
  function dinheiro(n){ return 'R$ ' + String(n).replace('.', ','); }
  function dataBR(iso){ var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('pt-BR'); }

  function montar(){
    if (caixa) return true;
    var topo = document.querySelector('#modalConfig .folha-topo');
    if (!topo) return false;
    caixa = el('section', 'nf-plano');
    topo.parentNode.insertBefore(caixa, topo.nextSibling);
    return true;
  }

  function msg(texto, erro){
    var m = caixa.querySelector('.nf-plano-msg');
    if (!m){ m = el('p', 'nf-plano-msg'); caixa.appendChild(m); }
    m.textContent = texto || '';
    m.className = 'nf-plano-msg' + (erro ? ' erro' : '');
  }

  function formulario(plano, ciclo, rotulo){
    var f = el('form', 'nf-plano-form');
    f.appendChild(el('b', null, 'Assinar ' + NOME[plano] + ' · ' + rotulo));
    var lab = el('label', null, 'Seu CPF (exigido para emitir a cobrança)');
    var inp = el('input'); inp.type = 'text'; inp.inputMode = 'numeric'; inp.placeholder = '000.000.000-00'; inp.maxLength = 14;
    inp.autocomplete = 'off';
    inp.addEventListener('input', function(){
      var d = inp.value.replace(/\D/g, '').slice(0, 11);
      inp.value = d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');
    });
    lab.appendChild(inp); f.appendChild(lab);
    var bt = el('button', 'nf-plano-btn', 'Ir para o pagamento'); bt.type = 'submit';
    var vo = el('button', 'nf-plano-link', 'Voltar'); vo.type = 'button';
    vo.addEventListener('click', function(){ desenhar(); });
    f.appendChild(bt); f.appendChild(vo);
    f.addEventListener('submit', function(e){
      e.preventDefault();
      if (ocupado) return;
      ocupado = true; bt.disabled = true; bt.textContent = 'Abrindo...';
      api('/assinar', 'POST', { plano: plano, ciclo: ciclo, cpf: inp.value }).then(function(r){
        ocupado = false;
        if (r.ok && r.url){ window.location.href = r.url; return; }
        bt.disabled = false; bt.textContent = 'Ir para o pagamento';
        msg(r.erro || 'Não foi possível abrir o pagamento agora.', true);
      }).catch(function(){ ocupado = false; bt.disabled = false; bt.textContent = 'Ir para o pagamento'; msg('Sem conexão. Tente de novo.', true); });
    });
    return f;
  }

  function opcao(plano, ciclo, titulo, preco, extra){
    var o = el('div', 'nf-plano-op');
    o.appendChild(el('b', null, titulo));
    o.appendChild(el('strong', null, dinheiro(preco) + (ciclo === 'anual' ? '/ano' : '/mês')));
    if (extra) o.appendChild(el('small', null, extra));
    var bt = el('button', 'nf-plano-btn', 'Assinar'); bt.type = 'button';
    if (!estado.pagamento_ligado){ bt.disabled = true; bt.textContent = 'Em breve'; }
    bt.addEventListener('click', function(){
      caixa.innerHTML = '';
      caixa.appendChild(el('h3', null, 'Meu plano'));
      caixa.appendChild(formulario(plano, ciclo, dinheiro(preco) + (ciclo === 'anual' ? ' por ano' : ' por mês')));
    });
    o.appendChild(bt);
    return o;
  }

  function desenhar(){
    if (!caixa) return;
    caixa.innerHTML = '';
    caixa.appendChild(el('h3', null, 'Meu plano'));
    if (!estado){ caixa.appendChild(el('p', 'dica', 'Carregando...')); return; }
    var topo = el('div', 'nf-plano-atual');
    topo.appendChild(el('strong', null, NOME[estado.plano] || estado.plano));
    var st = estado.assinatura && estado.assinatura.status;
    var linha = estado.valido_ate ? ('válido até ' + dataBR(estado.valido_ate)) : (estado.plano === 'gratis' ? 'sem IA e sem Espaços' : 'sem data de vencimento');
    if (st === 'cancelada' && estado.valido_ate) linha += ' · renovação cancelada';
    if (st === 'aguardando') linha = 'aguardando a confirmação do pagamento';
    if (st === 'atrasada') linha += ' · pagamento em atraso';
    topo.appendChild(el('span', null, linha));
    caixa.appendChild(topo);

    var opcoes = el('div', 'nf-plano-ops');
    if (estado.plano !== 'equipe') opcoes.appendChild(opcao('equipe', 'mensal', 'Time', estado.precos.equipe.mensal, 'IA limitada e 1 Espaço'));
    if (estado.plano !== 'pro'){
      opcoes.appendChild(opcao('pro', 'mensal', 'Pro', estado.precos.pro.mensal, 'IA ampliada e Espaços ilimitados'));
      opcoes.appendChild(opcao('pro', 'anual', 'Pro anual', estado.precos.pro.anual, 'Sai a R$ 29,17/mês'));
    }
    if (opcoes.children.length) caixa.appendChild(opcoes);

    if (st === 'ativa' || st === 'atrasada'){
      var c = el('button', 'nf-plano-link', 'Cancelar renovação'); c.type = 'button';
      c.addEventListener('click', function(){
        if (!window.confirm('Cancelar a renovação? Seu plano continua valendo até a data acima.')) return;
        api('/cancelar-assinatura', 'POST', {}).then(function(r){
          if (r.ok){ carregar(); } else msg(r.erro || 'Não foi possível cancelar agora.', true);
        });
      });
      caixa.appendChild(c);
    }
    if (!estado.pagamento_ligado) caixa.appendChild(el('p', 'dica', 'O pagamento online chega em breve.'));
    caixa.appendChild(el('p', 'dica', 'Você paga por cartão, Pix ou boleto, em página segura do Asaas. O NowFind não guarda dados do seu cartão.'));
  }

  function carregar(){
    if (!montar()) return;
    desenhar();
    api('/assinatura').then(function(r){
      if (r && r.ok){ estado = r; desenhar(); }
      else if (caixa) { caixa.innerHTML = ''; }
    }).catch(function(){ if (caixa) caixa.innerHTML = ''; });
  }

  var abrir = document.getElementById('btnConfig');
  if (abrir) abrir.addEventListener('click', carregar);
})();
/* AJUSTES 66 - tema NowFind Noite: menu lateral, próximos eventos e cartões de números na tela inicial */
(function(){
  var SVG = 'http://www.w3.org/2000/svg';
  var ICONES = {
    cal: '<rect x="3" y="4.5" width="18" height="16" rx="3"/><path d="M8 3v3M16 3v3M3 10h18"/>',
    tar: '<rect x="4" y="3.5" width="16" height="17" rx="3"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
    proj: '<rect x="3.5" y="4" width="17" height="16" rx="3"/><path d="M9 4v16M15 4v9"/>',
    esp: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
    busca: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    cfg: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    alvo: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>'
  };
  function ico(k){
    var s = document.createElementNS(SVG, 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = ICONES[k];
    return s;
  }
  function mk(tag, cls, txt){ var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  var CORES = ['#4F5FFF', '#8B5CF6', '#22C55E', '#8B5CF6', '#06B6D4'];

  var menu = null, proximos = null, stats = null;

  function entrar(tipo, tela){
    try { abrirAmbientePelaHome(tipo); } catch (e) { return; }
    if (tela) setTimeout(function(){ try { trocarTela(tela); } catch (e) {} }, 250);
  }

  function fecharEscolha(){ var o = document.getElementById('nnEscolha'); if (o) o.remove(); }
  function escolher(botao, tela){
    var aberto = document.getElementById('nnEscolha');
    fecharEscolha();
    if (aberto && aberto.getAttribute('data-tela') === tela) return;
    var box = mk('div', null); box.id = 'nnEscolha'; box.setAttribute('data-tela', tela);
    box.appendChild(mk('small', null, 'Em qual ambiente?'));
    [['pessoal', 'Pessoal', '#8B5CF6'], ['profissional', 'Profissional', '#2F7DF6']].forEach(function(a){
      var b = mk('button', null); b.type = 'button';
      var d = mk('i'); d.style.background = a[2]; b.appendChild(d); b.appendChild(document.createTextNode(a[1]));
      b.addEventListener('click', function(){ fecharEscolha(); entrar(a[0], tela); });
      box.appendChild(b);
    });
    var r = botao.getBoundingClientRect();
    box.style.top = Math.round(r.top) + 'px'; box.style.left = Math.round(r.right + 8) + 'px';
    document.body.appendChild(box);
    setTimeout(function(){ document.addEventListener('click', function f(ev){ if (!box.contains(ev.target)){ fecharEscolha(); document.removeEventListener('click', f); } }); }, 0);
  }

  function montarMenu(){
    if (menu) return;
    menu = mk('div', null); menu.id = 'nnMenu'; menu.setAttribute('role', 'navigation'); menu.setAttribute('aria-label', 'Menu principal');
    var logo = mk('div', 'nn-logo');
    var im = document.createElement('img'); im.src = '/assets/brand/nowfind-wordmark.svg'; im.alt = 'NowFind'; logo.appendChild(im);
    menu.appendChild(logo);
    var itens = [
      ['cal', 'Calendário', function(){ var c = document.querySelector('.home-calendario-card'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, true],
      ['tar', 'Tarefas', function(e){ escolher(e.currentTarget, 'hoje'); }],
      ['proj', 'Projetos', function(e){ escolher(e.currentTarget, 'projetos'); }],
      ['esp', 'Espaços', function(){ entrar('compartilhado'); }],
      ['busca', 'Busca', function(){ var i = document.querySelector('.nf-busca input'); if (i) i.focus(); }],
      ['cfg', 'Configurações', function(){ var b = document.getElementById('btnConfigHome'); if (b) b.click(); }]
    ];
    itens.forEach(function(it){
      var b = mk('button', 'nn-item' + (it[3] ? ' on' : '')); b.type = 'button';
      b.appendChild(ico(it[0])); b.appendChild(mk('span', null, it[1]));
      b.addEventListener('click', it[2]);
      menu.appendChild(b);
    });
    var promo = mk('div', 'nn-promo');
    promo.appendChild(mk('b', null, 'Seu foco, nossa missão.'));
    promo.appendChild(mk('span', null, 'Encontre. Organize. Conquiste mais.'));
    var pb = mk('button', null, 'Saiba mais →'); pb.type = 'button';
    pb.addEventListener('click', function(){ var b = document.getElementById('btnConfigHome'); if (b) b.click(); });
    promo.appendChild(pb);
    menu.appendChild(promo);
    var u = mk('div', 'nn-user'); u.id = 'nnUser';
    u.appendChild(mk('span', 'nn-av', 'R'));
    var tx = mk('div'); tx.appendChild(mk('b', null, 'Você')); tx.appendChild(mk('small', null, 'nowfind.dev'));
    u.appendChild(tx);
    menu.appendChild(u);
    document.body.appendChild(menu);
  }

  function nomeUsuario(){
    try { var n = (typeof homePrimeiroNome === 'function') ? homePrimeiroNome() : ''; return n || ''; } catch (e) { return ''; }
  }

  function montarCards(){
    var lateral = document.querySelector('#view-home .home-coluna-lateral');
    if (lateral && !proximos){
      proximos = mk('section', 'home-card'); proximos.id = 'nnProximos';
      var agenda = lateral.querySelector('.home-agenda');
      if (agenda) lateral.insertBefore(proximos, agenda); else lateral.appendChild(proximos);
    }
    var grade = document.querySelector('#view-home .home-grade-principal');
    if (grade && !stats){
      stats = mk('div', null); stats.id = 'nnStats';
      grade.parentNode.insertBefore(stats, grade.nextSibling);
    }
  }

  function dataCurta(d){
    var s = d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', '').replace(',', '');
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function pintar(){
    var familia = document.body.classList.contains('tema-noite') || document.body.classList.contains('tema-nowfind');
    if (!familia) return;
    montarMenu(); montarCards();
    var nome = nomeUsuario();
    var us = document.getElementById('nnUser');
    if (us && nome && us.getAttribute('data-n') !== nome){ us.setAttribute('data-n', nome); us.querySelector('b').textContent = nome; us.querySelector('.nn-av').textContent = nome.charAt(0).toUpperCase(); }

    var evs = (typeof homeEventos !== 'undefined' ? homeEventos : []).filter(function(e){ return !isNaN(new Date(e.inicio).getTime()); });
    var zero = new Date(); zero.setHours(0, 0, 0, 0);
    if (proximos){
      var lista = evs.filter(function(e){ return new Date(e.fim || e.inicio) >= new Date() || new Date(e.inicio) >= zero; })
        .sort(function(a, b){ return new Date(a.inicio) - new Date(b.inicio); }).slice(0, 3);
      var chave = lista.map(function(e){ return (e.id || '') + e.inicio + (e.titulo || ''); }).join('|');
      if (proximos.getAttribute('data-k') !== chave){
        proximos.setAttribute('data-k', chave);
        proximos.textContent = '';
        proximos.appendChild(mk('h2', null, 'Próximos Eventos'));
        if (!lista.length) proximos.appendChild(mk('div', 'nn-vazio', 'Nenhum evento à vista. Use "+ Evento" para marcar.'));
        lista.forEach(function(e, k){
          var d = new Date(e.inicio), linha = mk('div', 'nn-ev');
          var cor = mk('i', 'nn-cor'); cor.style.setProperty('--c', CORES[k % CORES.length]); linha.appendChild(cor);
          var tx = mk('div');
          var quando = Number(e.dia_inteiro) ? 'Dia todo' : d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
          tx.appendChild(mk('small', null, dataCurta(d) + ' • ' + quando));
          tx.appendChild(mk('b', null, e.titulo || e.title || 'Evento'));
          linha.appendChild(tx);
          proximos.appendChild(linha);
        });
      }
    }
    if (stats){
      var itens = (typeof dados !== 'undefined' && dados.itens) ? dados.itens.length : 0;
      var projs = (typeof dados !== 'undefined' && dados.projetos) ? dados.projetos.filter(function(p){ return !p.arquivado; }).length : 0;
      var mes = new Date();
      var doMes = evs.filter(function(e){ var d = new Date(e.inicio); return d.getMonth() === mes.getMonth() && d.getFullYear() === mes.getFullYear(); }).length;
      var k = [itens, doMes, projs].join(',');
      if (stats.getAttribute('data-k') !== k){
        stats.setAttribute('data-k', k);
        stats.textContent = '';
        [['check', '#6C5CE7', itens, 'Tarefas no total'], ['cal', '#2563EB', doMes, 'Eventos este mês'], ['alvo', '#10B981', projs, 'Projetos ativos']].forEach(function(c){
          var card = mk('div', 'nn-st');
          var ic = mk('span', 'nn-ic'); ic.style.setProperty('--c', c[1]); ic.appendChild(ico(c[0])); card.appendChild(ic);
          var tx = mk('div'); tx.appendChild(mk('strong', null, String(c[2]))); tx.appendChild(mk('span', null, c[3]));
          card.appendChild(tx);
          stats.appendChild(card);
        });
      }
    }
  }
  setInterval(function(){ try { pintar(); } catch (e) {} }, 700);
})();
/* AJUSTES 64 - o app terminou de montar a primeira tela: tira a tela de espera */
(function(){
  function liberar(){ document.documentElement.classList.add('nf-pronto'); }
  liberar();
})();
})();
