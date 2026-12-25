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
  item.prioridade = item.urgente ? 'urgente' : item.importante ? 'importante' : item.prioridade === 'baixa' ? 'baixa' : 'geral';
  item.atualizadoEm = agora();
  salvarDados();
  renderizar();
}

function renderRevisao(){
  if (!NFCalculo) return;
  var itens = nfSoAtivas(dados.itens).filter(function(i){ return (i.tipo || 'pessoal') === ambiente; });
  function contar(st){ return itens.filter(function(i){ return i.status === st; }).length; }
  $('rvEntrada').textContent = contar('afazer');
  $('rvRealizados').textContent = contar('realizado');
  $('rvAndamento').textContent = contar('andamento');
  $('rvAguardando').textContent = contar('aguardando');
  $('rvValidados').textContent = contar('validado');

  var q = { q1: [], q2: [], q3: [], q4: [] };
  itens.filter(function(i){ return ['afazer','andamento','aguardando'].includes(i.status); }).forEach(function(i){
    var k = i.urgente ? (i.importante ? 'q1' : 'q3') : (i.importante ? 'q2' : 'q4');
    q[k].push(i);
  });

  ['q1','q2','q3','q4'].forEach(function(k){
    var box = $(k);
    box.innerHTML = '';
    $(k + 'n').textContent = q[k].length;
    if (!q[k].length) box.appendChild(el('div', 'vazio-mini', 'Nenhuma tarefa aqui.'));
    q[k].forEach(function(i){
      var m = el('div', 'mini'), p = i.projetoId ? acharProjeto(i.projetoId) : null, tx = el('button', 'mini-tx', i.texto || 'Tarefa sem título'), r = el('div', 'mini-acoes');
      tx.type = 'button'; tx.addEventListener('click', function(){ abrirCaptura(i.id); }); m.appendChild(tx);
      if (p || NFCalculo.num(i.prazo) != null){ var pe = el('div', 'ce-rodape'); if (NFCalculo.num(i.prazo) != null) pe.appendChild(etiquetaDia(NFCalculo.num(i.prazo))); if (p) pe.appendChild(comIcone('span', 'ce-proj', 'pasta', p.nome)); m.appendChild(pe); }
      [['urgente', 'Urgente', 'mini-urg'], ['importante', 'Importante', 'mini-imp']].forEach(function(x){
        var b = comIcone('button', x[2], i[x[0]] ? 'ok' : 'prioridade', x[1]); b.type = 'button'; b.setAttribute('aria-pressed', String(!!i[x[0]])); b.addEventListener('click', function(){ alternar(i, x[0]); }); r.appendChild(b);
      });
      if (k === 'q4') r.appendChild(botao('Arquivar', 'arq-mini', function(){ mover(i.id, 'arquivado'); }));
      m.appendChild(r);
      box.appendChild(m);
    });
  });
}

function renderCartaoRevisao(){
  var dias = dados.ultimaRevisao ? Math.floor((Date.now() - new Date(dados.ultimaRevisao).getTime()) / 86400000) : null;
  $('txtRevisao').textContent = dias === null ? 'Você ainda não fez nenhuma revisão.' :
    (dias === 0 ? 'Última revisão: hoje.' : 'Última revisão há ' + dias + (dias === 1 ? ' dia.' : ' dias.'));
  $('cardRevisao').classList.toggle('alerta', dias === null || dias >= 7);
}

function concluirRevisao(){
  dados.ultimaRevisao = agora();
  salvarDados();
  trocarTela('hoje');
  renderizar();
  nfAviso('Revisão concluída. Até a próxima semana.');
}

/* MONTAGEM DOS CARTÕES */
function botao(texto, classe, acao){
  var b = el('button', classe, texto);
  b.addEventListener('click', function(e){ e.stopPropagation(); acao(); });
  return b;
}

function linhaTags(item){
  var d = el('div', 'tags');
  if (!nfEscopoAmbiente()){
    d.appendChild(el('span', 'tag ' + classeTipo(item.tipo), rotuloTipo(item.tipo)));
  }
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
  c.setAttribute('data-fase', item.status);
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
    leg.appendChild(el('span', null, pr.feitos + '/' + pr.total + ' concluídas · ' + pr.pct + '%'));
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

/* PAINEL HOJE */

/* tarefa fora do quadro, com o mesmo cartão: prioridade, prazo, o que mais importar ali e o projeto */
function prioridadeDaTarefa(i){ return i.urgente || i.prioridade === 'urgente' ? 'urgente' : i.importante || i.prioridade === 'importante' ? 'importante' : ''; }
function cartaoSolto(i, extra){
  var C = NFCalculo, c = el('div', 'card-esp nf-solto'), r = el('div', 'ce-rodape'), p = i.projetoId ? acharProjeto(i.projetoId) : null, pr = prioridadeDaTarefa(i), dia = C.num(i.prazo), feita = C.feita(i), em = feita && NFEficacia.concluidaEm(i);
  c.tabIndex = 0; c.setAttribute('role', 'button'); c.appendChild(el('div', 'ce-titulo', i.texto || 'Tarefa sem título'));
  if (pr && !feita) r.appendChild(comIcone('span', pr === 'urgente' ? 'ce-pri-urg' : 'ce-pri-imp', 'prioridade', pr === 'urgente' ? 'Urgente' : 'Importante'));
  if (feita && em != null) r.appendChild(comIcone('span', 'ce-feita', 'ok', 'Concluída em ' + C.br(em)));
  else if (!feita && dia != null) r.appendChild(etiquetaDia(dia));
  if (extra) r.appendChild(comIcone('span', '', extra[0], extra[1]));
  if (p) r.appendChild(comIcone('span', 'ce-proj', 'pasta', p.nome));
  c.appendChild(r);
  function abrir(){ abrirCaptura(i.id); }
  c.addEventListener('click', abrir); c.addEventListener('keydown', function(e){ if (e.target === c && (e.key === 'Enter' || e.key === ' ')){ e.preventDefault(); abrir(); } });
  return c;
}

function vazioHoje(box, msg){
  box.appendChild(el('div', 'vazio', msg));
}

/* dia em que a tarefa entrou na etapa em que está */
function diaDaEtapa(i){ var h = Array.isArray(i.hist) && i.hist.length ? i.hist[i.hist.length - 1] : null; return NFCalculo.diaDe(h && h[0] === i.status && h[1] || i.atualizadoEm || i.criadoEm); }
/* a mesma lista serve ao número e à janela que ele abre */
function tarefasDaEtapa(st){
  var semana = NFCalculo.hojeN() - 7;
  return nfSoAtivas(dados.itens).filter(function(i){ return i.status === st && (i.tipo || 'pessoal') === ambiente && (st !== 'validado' || diaDaEtapa(i) > semana); });
}
function renderPainelHoje(){
  if (!NFCalculo) return; /* a tela é montada de novo assim que o resto do app termina de carregar */
  document.querySelectorAll('#painelHoje .stats [data-alvo]').forEach(function(c){ c.querySelector('strong').textContent = tarefasDaEtapa(c.dataset.alvo).length; });
  var hoje = NFCalculo.hojeN(), prazo = function(i){ var d = NFCalculo.num(i.prazo); return d == null ? 1e9 : d; };

  /* FOCO AGORA: urgente e vencido primeiro, depois o que é para hoje, o importante e o que já começou */
  var peso = function(i){
    var d = prazo(i), pr = prioridadeDaTarefa(i);
    return (pr === 'urgente' ? 4 : pr === 'importante' ? 2 : 0) + (d < hoje ? 4 : d === hoje ? 3 : d === hoje + 1 ? 1 : 0) + (i.status === 'andamento' ? 1 : 0);
  };
  var foco = dados.itens
    .filter(function(i){ return i.status === 'afazer' || i.status === 'andamento'; })
    .sort(function(a, b){ return peso(b) - peso(a) || prazo(a) - prazo(b); })
    .slice(0, 5);

  var boxFoco = $('listaFoco');
  boxFoco.innerHTML = '';
  if (!foco.length) vazioHoje(boxFoco, 'Nenhuma tarefa aberta neste ambiente.');
  foco.forEach(function(i){ boxFoco.appendChild(cartaoSolto(i, i.status === 'andamento' ? ['relogio', 'Em andamento'] : null)); });

  /* AGUARDANDO: quem espera há mais tempo primeiro */
  var aguardando = tarefasDaEtapa('aguardando').sort(function(a, b){ return diaDaEtapa(a) - diaDaEtapa(b); }), boxAg = $('listaAguardandoHoje');
  boxAg.innerHTML = '';
  aguardando.slice(0, 5).forEach(function(i){ var n = hoje - diaDaEtapa(i); boxAg.appendChild(cartaoSolto(i, ['relogio', n > 0 ? 'Esperando há ' + NFCalculo.plural(n, 'dia', 'dias') : 'Esperando desde hoje'])); });

  $('nfPainelAguardando').hidden = !aguardando.length;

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
