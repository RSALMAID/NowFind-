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
