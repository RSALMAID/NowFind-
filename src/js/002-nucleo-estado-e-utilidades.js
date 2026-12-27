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
var nfDadosCarregados = false;
function carregarDados(){
  nfDadosCarregados = true;
  try { dados = JSON.parse(localStorage.getItem(chaveDados())) || {}; } catch(e){ dados = {}; }
  dados.itens = dados.itens || [];
  dados.projetos = dados.projetos || [];
  dados.ultimaRevisao = dados.ultimaRevisao || null;
  dados.itens.forEach(function(i){ if (!i.tipo) i.tipo = 'pessoal'; });
}
/* Durante o desenho de um ambiente, dados.itens/projetos ficam filtrados de propósito.
   Qualquer gravação nesse intervalo precisa levar a lista completa, senão os outros ambientes somem. */
var nfDadosCompletos = null;
function nfUnirLista(completa, filtrada){
  if (!Array.isArray(completa)) return filtrada;
  var porId = {};
  (filtrada || []).forEach(function(x){ if (x && x.id) porId[x.id] = x; });
  var vistos = {};
  var saida = completa.map(function(x){ if (x && x.id && porId[x.id]) { vistos[x.id] = 1; return porId[x.id]; } return x; });
  (filtrada || []).forEach(function(x){ if (x && x.id && !vistos[x.id] && completa.indexOf(x) < 0) saida.push(x); });
  return saida;
}
function nfDadosParaSalvar(){
  if (!nfDadosCompletos) return dados;
  return Object.assign({}, dados, {
    itens: nfUnirLista(nfDadosCompletos.itens, dados.itens),
    projetos: nfUnirLista(nfDadosCompletos.projetos, dados.projetos)
  });
}
function salvarDados(){ if (!nfDadosCarregados || !usuario) return; localStorage.setItem(chaveDados(), JSON.stringify(nfDadosParaSalvar())); }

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
    .then(function(l){ return l.filter(function(a){ return a.usuario === usuario.email && !a.tarefaId; }); });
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


/* A navegação dispara uma atualização depois que todos os wrappers visuais terminam. */
var nfTelaAgendada = false;
function nfAvisarTela(){
  if (nfTelaAgendada) return;
  nfTelaAgendada = true;
  queueMicrotask(function(){
    nfTelaAgendada = false;
    document.dispatchEvent(new Event('nf:tela'));
  });
}

/* de onde a central do sino tira os itens: {itens(), atualizar()?}. Cada parte do app acrescenta a sua. */
var nfFontesDeAviso = [];
/* "Amanhã, 09:00", "qua, 30 de dez, 09:00": quando é um compromisso que não é hoje */
function nfDiaCurto(iso){
  var d = new Date(iso), a = new Date(); a.setDate(a.getDate() + 1);
  return d.toDateString() === a.toDateString() ? 'Amanhã' : d.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '');
}

/* Consultas de fundo não se sobrepõem. O atraso variável distribui retornos de muitas abas. */
function nfAgendarConsulta(consultar, periodo, ativa, antecipar){
  var timer = null, emCurso = false, realizada = false;
  function pode(){
    return document.visibilityState === 'visible' && !!tokenAtual() && ativa();
  }
  function programar(entrada){
    if (!pode()){
      clearTimeout(timer);
      timer = null;
      realizada = false;
      return;
    }
    if (timer !== null || emCurso) return;
    var atraso = entrada && !realizada && antecipar !== false ? 2500 + Math.random() * 4500 : periodo * (.85 + Math.random() * .3);
    timer = setTimeout(async function(){
      timer = null;
      if (!pode()) return;
      emCurso = true;
      realizada = true;
      try { await consultar(); }
      catch (erro) { console.debug('Consulta em segundo plano indisponível.', erro); }
      finally { emCurso = false; programar(false); }
    }, atraso);
  }
  function reavaliar(){ programar(true); }
  document.addEventListener('nf:tela', reavaliar);
  document.addEventListener('visibilitychange', reavaliar);
  reavaliar();
}
