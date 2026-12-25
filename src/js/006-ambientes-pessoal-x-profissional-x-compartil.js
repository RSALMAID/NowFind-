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

function nfEscopoAmbiente(){
  return $('view-home').classList.contains('oculto') ? ambiente : null;
}

function nfItemDoAmbiente(item, escopo){
  return (item.tipo || 'pessoal') === escopo;
}

var abrirAudioBase = abrirAudio;
abrirAudio = function(){
  if (ambiente === 'compartilhado'){
    alert('O áudio no Espaço chega na próxima etapa.');
    return;
  }
  abrirAudioBase();
  definirSegmento('audioTipo', ambiente);
};
/* mostra só o ambiente aberto */
function renderizar(){
  var todosItens = dados.itens;
  var todosProjetos = dados.projetos;
  dados.itens = todosItens.filter(function(i){ return (i.tipo || 'pessoal') === ambiente; });
  dados.projetos = todosProjetos.filter(function(p){ return (p.tipo || 'pessoal') === ambiente; });
  var completosAntes = nfDadosCompletos;
  nfDadosCompletos = { itens: todosItens, projetos: todosProjetos };
  try {
    renderizarTudo();
  } finally {
    dados.itens = nfUnirLista(todosItens, dados.itens);
    dados.projetos = nfUnirLista(todosProjetos, dados.projetos);
    nfDadosCompletos = completosAntes;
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
    'Avulsa (sem projeto)'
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
$('btnSalvarCaptura').textContent = 'Salvar tarefa';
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
        'afazer',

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
/* [id, nome, cor, cor mais escura, saiu da lista]: as que saíram continuam valendo para quem já usava */
var LISTA_CORES = [
  ['noite','Azul','#4F5FFF','#3340D8'],
  ['ac_violeta','Violeta','#7C3AED','#5B21B6'],
  ['ac_lilas','Lilás','#A678B9','#83589A'],
  ['ac_uva','Uva','#522B5B','#3B1C43'],
  ['ac_malva','Malva','#854F6C','#663A52'],
  ['ac_rosa','Rosa','#DB2777','#9D174D'],
  ['ac_vermelho','Vermelho','#DC2626','#991B1B'],
  ['ac_laranja','Laranja','#EA580C','#9A3412'],
  ['ac_ambar','Âmbar','#F4A62A','#CF8412'],
  ['ac_argila','Argila','#9E6752','#7D4D3B'],
  ['ac_cacau','Cacau','#534145','#3B2D30'],
  ['ac_oliva','Oliva','#73766A','#585B50'],
  ['ac_verde','Verde','#16A34A','#166534'],
  ['ac_petroleo','Petróleo','#0F766E','#115E59'],
  ['ac_turquesa','Turquesa','#0891B2','#155E75'],
  ['ac_oceano','Oceano','#2D4354','#1D2E3B'],
  ['ac_indigo','Índigo','#2D2B55','#1D1B3D'],
  ['ac_grafite','Grafite','#1A1A1F','#0C0C10'],
  ['ac_ameixa','Ameixa','#93336A','#70224F',1],
  ['ac_terra','Terracota','#B45432','#81371D',1],
  ['ac_ardosia','Ardósia','#475569','#334155',1]
];
/* fundos com tom próprio: [id, nome, tom, cor, par no outro tom]. O par entra quando a pessoa troca Dia e Noite. */
var FUNDOS_FIXOS = [
  ['c_azul','Azul claro','nowfind','#D5D9FB','e_indigo'],
  ['c_lilas','Lilás claro','nowfind','#E5DEEE','e_roxo'],
  ['c_rosa','Rosa claro','nowfind','#EFCFE1','e_vinho'],
  ['c_rose','Rosé','nowfind','#DFB6B2','e_uva'],
  ['c_creme','Creme','nowfind','#FBE4D8','e_berinjela'],
  ['c_areia','Areia','nowfind','#F0D9B5','e_cacau'],
  ['c_verde','Verde claro','nowfind','#CAE6D9','e_verde'],
  ['c_turquesa','Turquesa claro','nowfind','#C7E3EC','e_oceano'],
  ['c_cinza','Cinza claro','nowfind','#D3D7DE','e_grafite'],
  ['e_grafite','Grafite','noite','#20212B','c_cinza'],
  ['e_berinjela','Berinjela','noite','#190019','c_creme'],
  ['e_roxo','Roxo profundo','noite','#2B124C','c_lilas'],
  ['e_indigo','Índigo','noite','#2D2B55','c_azul'],
  ['e_uva','Uva','noite','#522B5B','c_rose'],
  ['e_vinho','Vinho','noite','#48141B','c_rosa'],
  ['e_cacau','Cacau','noite','#534145','c_areia'],
  ['e_bronze','Bronze','noite','#503B1C','c_areia'],
  ['e_verde','Verde-escuro','noite','#0D3A26','c_verde'],
  ['e_petroleo','Petróleo','noite','#0B2C30','c_turquesa'],
  ['e_oceano','Oceano','noite','#2D4354','c_turquesa']
];
function fundoFixo(id){ return FUNDOS_FIXOS.find(function(f){ return f[0] === id; }) || null; }
/* Dia e Noite valem para o app inteiro; um fundo com tom próprio dá lugar ao par dele, e volta quando a pessoa volta */
function trocarTemaGeral(novo){
  lerConfig();
  dados.configs.home.tema = novo;
  Object.keys(dados.configs).forEach(function(k){
    var c = dados.configs[k], f = c && fundoFixo(c.fundo), outro;
    if (!f || f[2] === novo) return;
    outro = fundoFixo(c.fundoPar);
    c.fundoPar = f[0];
    c.fundo = outro && outro[2] === novo ? outro[0] : f[4];
  });
}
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

var GRUPOS_CFG = [
  ['cfgAcento','acento'],
  ['cfgFundo','fundo'],
  ['cfgTema','tema'],
  ['cfgEstilo','estilo'],
  ['cfgAcab','acabamento'],
  ['cfgFonte','fonte']
];

function configPadrao(){
  return { fundo:'neutro', acento:'noite', tema:'noite', estilo:'cartao', acabamento:'liso', fonte:'padrao' };
}

function ambienteAtual(){
  return (typeof ambiente === 'undefined') ? 'pessoal' : ambiente;
}

function acentoDoAmbiente(amb){
  var acento = dados.configs?.[amb]?.acento;
  return LISTA_CORES.some(x => x[0] === acento) ? acento : configPadrao().acento;
}

function corDoEspaco(id){
  return PALETA[acentoDoAmbiente('equipe:' + id)].a;
}

function pintarIconeEspaco(icone, espaco){
  if (espaco.tipo === 'projeto') {
    icone.style.background = corDe(espaco.id);
    icone.style.color = '';
    return;
  }
  var cor = corDoEspaco(espaco.id);
  icone.style.background = cor;
  icone.style.color = luz(cor) > 0.179 ? '#000000' : '#ffffff';
}

function chaveVisual(){
  var escopo = nfEscopoAmbiente();
  if (escopo === 'compartilhado' && typeof espacoAtual !== 'undefined' && espacoAtual && !espNaHub)
    return 'equipe:' + espacoAtual;
  return escopo || 'home';
}
var visualAplicado;
function lerConfig(){
  var padrao = configPadrao();
  var amb = chaveVisual();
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
    if (dados.configs.home) Object.assign(base, dados.configs.home, {fundo:'neutro',acento:'noite'});
    dados.configs[amb] = base;
  }
  var c = dados.configs[amb];
  if (amb !== 'home') {
    if (!dados.configs.home) dados.configs.home = configPadrao();
    c.tema = dados.configs.home.tema;
  }
  Object.keys(padrao).forEach(function(k){
    if(!c[k]) c[k] = padrao[k];
  });
  if(c.tema === 'escuro') c.tema = 'fosco';
  if(c.tema === 'royal') c.tema = 'azul';
  if(!PALETA[c.tema]) c.tema = 'branco';
  if(LISTA_FUNDOS.indexOf(c.tema) < 0) c.tema = 'noite';
  c.acento = acentoDoAmbiente(amb);
  if(!FONTES_MAP[c.fonte]) c.fonte = 'padrao';
  var fixo = fundoFixo(c.fundo);
  return fixo ? Object.assign({}, c, { tema: fixo[2] }) : c;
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
function amostraCor(id, nome, fundo){
  var b = document.createElement('button'), bola = document.createElement('span'), rot = document.createElement('span');
  b.type = 'button'; b.className = 'cfg-cor'; b.setAttribute('data-v', id); b.title = nome;
  bola.className = 'cfg-bola'; bola.style.background = fundo[0]; bola.style.setProperty('--marca', fundo[1]); bola.innerHTML = '<b>✓</b>';
  rot.textContent = nome; b.append(bola, rot); return b;
}
function montarPaletas(){
  var cor = $('cfgAcento'), fundos = $('cfgFundo');
  cor.className = 'cfg-cores'; cor.replaceChildren();
  LISTA_CORES.forEach(function(c){
    var b = amostraCor(c[0], c[1], ['linear-gradient(135deg,' + c[2] + ',' + c[3] + ')', NFCores.sobre(c[2])]);
    if (c[4]) b.dataset.antiga = '1'; cor.appendChild(b);
  });
  fundos.className = 'cfg-grupos'; fundos.replaceChildren();
  [['Claros', 'nowfind'], ['Escuros', 'noite']].forEach(function(g){
    var s = document.createElement('div'), t = document.createElement('small'), l = document.createElement('div');
    t.textContent = g[0]; l.className = 'cfg-cores'; s.setAttribute('role', 'group'); s.setAttribute('aria-label', 'Fundos ' + g[0].toLowerCase()); s.append(t, l); fundos.appendChild(s);
    if (g[1] === 'nowfind') l.appendChild(amostraCor('neutro', 'Neutro, acompanha Dia e Noite', ['linear-gradient(135deg,#F4F6FA 50%,#0F1626 50%)', '#2D7BFF']));
    FUNDOS_FIXOS.filter(function(f){ return f[2] === g[1]; }).forEach(function(f){ l.appendChild(amostraCor(f[0], f[1], [f[3], f[2] === 'noite' ? '#FFFFFF' : '#14213D'])); });
    /* tons antigos que acompanham o tema: só aparecem para quem ainda usa um deles */
    if (g[1] === 'nowfind') LISTA_CORES.forEach(function(c){ var b = amostraCor(c[0], c[1] + ', acompanha Dia e Noite', ['color-mix(in srgb,' + c[2] + ' 19%,var(--n-bg))', 'var(--n-tx)']); b.dataset.antiga = '1'; l.appendChild(b); });
  });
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
      nome.textContent = k === 'noite' ? 'Noite' : 'Dia';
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
  visualAplicado = chaveVisual();
  if (visualAplicado.startsWith('equipe:') && $('espAvatar')) {
    var atual = espacoSelecionado();
    if (atual) pintarIconeEspaco($('espAvatar'), atual);
  }
  var rotulos = {home:'Início', pessoal:'Pessoal', profissional:'Profissional', compartilhado:'Equipes'};
  $('cfgAmbiente').textContent = 'Ambiente · ' + (rotulos[visualAplicado] || 'Equipe atual');
  var fixo = fundoFixo(c.fundo), sup = fixo && NFCores.superficies(fixo[3], fixo[2] === 'noite');
  var tinta = !fixo && LISTA_CORES.find(x => x[0] === c.fundo);
  if (fixo || tinta) document.body.style.setProperty('--nf-fundo', fixo ? fixo[3] : 'color-mix(in srgb,'+tinta[2]+' 19%,var(--n-bg))');
  else document.body.style.removeProperty('--nf-fundo');
  document.body.classList.toggle('fundo-personalizado', !!(fixo || tinta));
  var VARS = { '--n-bg':'bg', '--n-side1':'side', '--n-side2':'side', '--n-card':'card', '--n-card2':'card2', '--n-borda':'borda', '--n-linha':'linha', '--n-tx':'tx', '--n-mut':'mut', '--n-sub':'sub', '--n-item':'item', '--n-in':'in', '--n-hover':'hover', '--n-sel-bg':'selBg', '--n-sel-tx':'selTx', '--n-ico':'ico' };
  Object.keys(VARS).forEach(function(v){ if (sup) document.body.style.setProperty(v, sup[VARS[v]]); else document.body.style.removeProperty(v); });
  var temaRapido = $('nfTemaRapido');
  if (usuario && document.documentElement.dataset.nfTema !== c.tema){
    document.documentElement.dataset.nfTema = c.tema;
    try { localStorage.setItem('nowfind_tema_visivel', c.tema); } catch(e){}
  }
  if (temaRapido && temaRapido.dataset.tema !== c.tema) {
    temaRapido.dataset.tema = c.tema;
    var escuro = c.tema === 'noite';
    temaRapido.innerHTML = escuro
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M21 13A9 9 0 0 1 11 3 9 9 0 1 0 21 13Z"/></svg>';
    temaRapido.setAttribute('aria-label', escuro ? 'Ativar tema Dia' : 'Ativar tema Noite');
  }
  var cor = PALETA[c.acento];
  var fundo = PALETA[c.tema];
  var raiz = document.documentElement.style;

  ['pessoal','profissional'].forEach(function(tipo){
    var destaque = PALETA[acentoDoAmbiente(tipo)].a;
    raiz.setProperty('--evento-' + tipo, destaque);
    raiz.setProperty('--texto-evento-' + tipo, luz(destaque) > 0.179 ? '#000' : '#fff');
  });
  /* a mesma cor escolhida, ajustada só quando sumiria no cartão ou não daria para ler como texto */
  var dq = NFCores.destaque(cor.a, cor.b, sup ? [sup.card, sup.bg, sup.card2] : fundo.esc ? ['#141D30', '#090D16', '#1E293B'] : ['#FFFFFF', '#F4F6FA', '#EEF2F7'], !!fundo.esc);
  raiz.setProperty('--azul', dq.a);
  raiz.setProperty('--azul2', dq.b);
  raiz.setProperty('--azul-tx', dq.tx);
  raiz.setProperty('--sobre-destaque', dq.sobre);
  raiz.setProperty('--on-acento', dq.sobre);
  raiz.setProperty('--nav-tx', dq.sobre);
  raiz.setProperty('--nav-pill', dq.sobre);
  raiz.setProperty('--nav-pill-tx', dq.sobre === '#FFFFFF' ? dq.b : '#FFFFFF');
  document.body.style.setProperty('--on-acento', dq.sobre);
  if (c.acento === 'noite') document.body.style.removeProperty('--n-az2'); else document.body.style.setProperty('--n-az2', dq.b);

  /* troca só as classes de aparência; as outras (home-aberta, na-home...) ficam, sem piscar */
  var novas = ['tema-' + (c.tema === 'azul' ? 'royal' : c.tema)];
  if (fundo.esc) novas.push('tema-escuro');
  novas.push('acab-' + c.acabamento, 'fonte-' + c.fonte, 'estilo-' + c.estilo);
  var manter = document.body.className.split(/\s+/).filter(function(x){ return x && !/^(tema-|acab-|fonte-|estilo-)/.test(x); });
  var final = novas.concat(manter).join(' ');
  if (document.body.className !== final) document.body.className = final;

  var st = document.body.style;
  st.setProperty('--bg', sup ? sup.bg : fundo.bg);
  st.setProperty('--coluna', sup ? sup.card2 : fundo.col);
  st.setProperty('--card', sup ? sup.card : fundo.card);
  st.setProperty('--borda', sup ? sup.borda : fundo.borda);
  st.setProperty('--tx', sup ? sup.tx : fundo.esc ? '#EEF0F8' : '#14172B');
  st.setProperty('--texto', sup ? sup.mut : fundo.texto);

  aplicarFonte(c.fonte);

  var meta = document.querySelector('meta[name="theme-color"]');
  if(meta) meta.setAttribute('content', dq.a);

  GRUPOS_CFG.forEach(function(par){
    var caixa = $(par[0]);
    if(!caixa) return;
    caixa.querySelectorAll('button').forEach(function(b){
      var selecionado = b.getAttribute('data-v') === c[par[1]];
      b.classList.toggle('sel', selecionado);
      b.setAttribute('aria-pressed', String(selecionado));
      if (b.dataset.antiga) b.hidden = !selecionado;
      if (par[1] === 'acento' || par[1] === 'fundo'){
        b.setAttribute('aria-label', b.title);
        if (selecionado) $(par[1] === 'acento' ? 'nomeAcento' : 'nomeFundo').textContent = b.title.split(',')[0];
      }
    });
  });

}

montarPaletas();

var temaRapidoHome = $('nfTemaRapido');
if (temaRapidoHome) temaRapidoHome.addEventListener('click', function(){
  trocarTemaGeral(lerConfig().tema === 'noite' ? 'nowfind' : 'noite');
  salvarDados();
  aplicarConfig();
});

GRUPOS_CFG.forEach(function(par){
  var caixa = $(par[0]);
  if(!caixa) return;
  caixa.querySelectorAll('button').forEach(function(b){
    b.addEventListener('click', function(){
      var v = b.getAttribute('data-v');
      lerConfig();
      if (par[1] === 'tema') trocarTemaGeral(v);
      else dados.configs[chaveVisual()][par[1]] = v;
      salvarDados();
      aplicarConfig();
    });
  });
});

$('btnConfig').addEventListener('click', function(){
  aplicarConfig();
  mostrar('modalConfig');
});

$('btnFecharConfig').addEventListener('click', function(){
  esconder('modalConfig');
});

$('btnRestaurarConfig').addEventListener('click', function(){
  lerConfig();
  dados.configs[chaveVisual()] = configPadrao();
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

new MutationObserver(function(){
  if (usuario && chaveVisual() !== visualAplicado) aplicarConfig();
}).observe($('view-home'), {attributes:true, attributeFilter:['class']});
