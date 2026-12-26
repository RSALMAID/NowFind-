/* ===== SINCRONIZAÇÃO COM A NUVEM (mescla em vez de sobrescrever) ===== */
var URL_DADOS = URL_CONTA + '/dados';
var timerSync = null;
var syncOcupado = false;
var syncDeNovo = false;
var versaoLocal = 0;
var LISTAS_SYNC = ['itens', 'projetos', 'adesivos'];
var fotoSync = { itens: {}, projetos: {}, adesivos: {} };
 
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
  var base = nfDadosParaSalvar();
  LISTAS_SYNC.forEach(function(nome){
    var mapa = {};
    (base[nome] || []).forEach(function(reg){
      if (reg && reg.id) mapa[reg.id] = semMarca(reg);
    });
    fotoSync[nome] = mapa;
  });
}
/* carimba o que foi alterado e anota o que foi excluído */
function marcarMudancas(){
  var quando = agora();
  dados.excluidos = dados.excluidos || {};
  /* compara sempre a lista completa: durante o desenho, dados.itens mostra só um ambiente */
  var base = nfDadosParaSalvar();
  LISTAS_SYNC.forEach(function(nome){
    var antes = fotoSync[nome] || {};
    var vivos = {};
    (base[nome] || []).forEach(function(reg){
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
 
  // A Library sincroniza o acervo separadamente. O NowFind não edita essa chave.
  if (Object.prototype.hasOwnProperty.call(remoto, 'library')) final.library = remoto.library;
  else delete final.library;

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
      var escolhido = outro && dataRegistro(outro) > dataRegistro(reg) ? outro : reg;
      // As observações diárias são independentes dos demais metadados do projeto.
      if (nome === 'projetos' && outro && window.NFHistoricoPainel &&
          (Array.isArray(reg.historicoPainel) || Array.isArray(outro.historicoPainel))) {
        escolhido = Object.assign({}, escolhido, {
          historicoPainel: window.NFHistoricoPainel.mesclar(reg.historicoPainel, outro.historicoPainel)
        });
      }
      /* os motivos de mudança de data dos dois aparelhos ficam */
      if (nome === 'itens' && outro && reg.datas && outro.datas && window.NFDatas) escolhido = Object.assign({}, escolhido, { datas: NFDatas.unir(reg.datas, outro.datas) });
      lista.push(escolhido);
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
    var final = JSON.stringify(mesclar ? mesclarDados(dados, remoto) : remoto);
    if (final !== atual){
      localStorage.setItem(chaveDados(), final);
      carregarDados();
      renderizar();
    }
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
          conteudo: JSON.stringify(nfDadosParaSalvar()),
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
      if (LISTAS_SYNC.some(nome => (dados[nome] || []).length)){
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
 
