/* ===== EFICÁCIA =====
   Concluir é uma coisa; conferir se resolveu é outra. "Realizado" já conta como concluído e nunca atrasa.
   A tarefa guarda: verificarEm (dia marcado para conferir) e eficacia {r: 'sim' | 'nao', em, por, nota}. */
var NFEficacia = window.NFEficacia = (function(){
  var C = NFCalculo;
  function estado(t){ return C.eficacia(t, C.hojeN()); }
  function resumo(tarefas){ return C.resumoEficacia(tarefas, C.hojeN()); }
  function detalhe(r){
    if (!r.concluidas) return 'Aparece quando houver tarefa concluída';
    var l = []; if (r.falta) l.push(r.falta + ' a verificar'); if (r.nao) l.push(r.nao === 1 ? '1 não resolveu' : r.nao + ' não resolveram');
    return l.length ? l.join(' · ') : 'Todas resolveram';
  }
  function concluidaEm(t){ var m = window.NFMedir && NFMedir(t); return m && m.concl != null ? m.concl : null; }
  function rotulo(t){
    var e = estado(t);
    return e === 'sim' ? 'Eficaz' : e === 'nao' ? 'Não resolveu' : e === 'marcada' ? 'Verificar em ' + C.br(C.num(t.verificarEm)) : 'Verificar eficácia';
  }
  function achar(pid, id){ return NFV.tarefas(pid).find(function(x){ return x.id === id; }); }
  function marca(r, nota){ return { r: r, em: agora(), por: typeof meuId === 'function' ? meuId() : null, nota: nota || '' }; }

  function campoData(rot, dias){
    var l = el('label', 'nf-campo'), i = el('input'); i.type = 'date'; i.min = C.iso(C.hojeN()); i.value = C.iso(C.hojeN() + dias);
    l.append(el('span', null, rot), i); l.valor = function(){ return prazoValido(i.value) && i.value >= i.min ? i.value : (i.reportValidity(), null); }; return l;
  }
  function perguntar(pid, id){
    var t = achar(pid, id); if (!t || !C.feita(t)) return;
    var j = nfJanela('Resolveu o que precisava?', 'nf-efi'), dia = concluidaEm(t);
    function inicio(){
      j.corpo.replaceChildren(el('p', null, '“' + t.texto + '” foi concluída' + (dia == null ? '.' : ' em ' + C.br(dia) + '.')));
      if (t.eficacia && t.eficacia.nota) j.corpo.appendChild(el('p', 'nf-efi-nota', 'O que faltou: ' + t.eficacia.nota));
      var pe = el('div', 'nf-jan-pe nf-coluna');
      pe.append(
        nfBotao('Sim, resolveu', 'prim', function(){ j.fechar(); NFV.editar(pid, id, { status: 'validado', eficacia: marca('sim'), verificarEm: null }); nfAviso('Eficácia confirmada. A tarefa foi para “Verificado”.'); }),
        nfBotao('Não resolveu', '', naoResolveu),
        nfBotao('Ainda é cedo para saber', '', depois));
      j.corpo.appendChild(pe);
    }
    function voltar(){ return nfBotao('Voltar', '', inicio); }
    function depois(){
      var d = campoData('Verificar em', 30), pe = el('div', 'nf-jan-pe'), local = NFV.ehLocal();
      pe.append(nfBotao('Marcar', 'prim', function(){ var v = d.valor(); if (!v) return; j.fechar(); NFV.editar(pid, id, { verificarEm: v, eficacia: null }); nfAviso('Marcado para ' + C.br(C.num(v)) + '.' + (local ? ' Nesse dia aparece na Visão geral.' : '')); }), voltar());
      j.corpo.replaceChildren(el('p', null, 'A tarefa continua concluída. Escolha o dia para verificar se resolveu.'), d, pe);
    }
    function naoResolveu(){
      var l = el('label', 'nf-campo'), n = el('textarea'), d = campoData('Novo prazo', 7), pe = el('div', 'nf-jan-pe'); n.rows = 3; n.maxLength = 400; l.append(el('span', null, 'O que faltou? (opcional)'), n);
      pe.append(
        nfBotao('Criar outra tarefa', 'prim', function(){
          var v = d.valor(); if (!v) return; var nota = n.value.trim(); j.fechar();
          var nova = NFV.criar(pid, { texto: ('Resolver de vez: ' + t.texto).slice(0, 200), prazo: v, prioridade: t.prioridade || 'geral' });
          NFV.editar(pid, id, { eficacia: Object.assign(marca('nao', nota), { nova: nova }), verificarEm: null }); nfAviso('Nova tarefa criada para ' + C.br(C.num(v)) + '.');
        }),
        nfBotao('Reabrir esta', '', function(){
          var v = d.valor(), nota = n.value.trim(); if (!v) return;
          if (!nota){ n.setCustomValidity('Escreva o que faltou. Isso fica como o motivo da nova data.'); n.reportValidity(); n.oninput = function(){ n.setCustomValidity(''); }; return; } j.fechar();
          NFV.editar(pid, id, function(x){ return { status: 'afazer', prazo: v, inicio: x.inicio && x.inicio > v ? v : x.inicio, eficacia: null, verificarEm: null, conferencias: (x.conferencias || []).concat([marca('nao', nota)]).slice(-10) }; }, false, 'Reaberta: ' + nota); nfAviso('Tarefa reaberta, com prazo em ' + C.br(C.num(v)) + '.');
        }), voltar());
      j.corpo.replaceChildren(el('p', null, 'Registre o que faltou e dê um novo prazo.'), l, d, pe);
    }
    inicio(); j.abrir();
  }
  function selo(pid, t){
    var e = estado(t), b = comIcone('button', 'ce-efi ce-efi-' + e, e === 'sim' ? 'ok' : e === 'nao' ? 'atento' : e === 'marcada' ? 'dia' : 'lupa', rotulo(t)); b.type = 'button';
    b.title = e === 'sim' ? 'Eficácia confirmada' : 'Verificar se a tarefa resolveu o que precisava';
    b.addEventListener('click', function(ev){ ev.stopPropagation(); if (e === 'sim') abrirTarefaEsp(t.id, pid); else perguntar(pid, t.id); });
    return b;
  }

  /* cartão do quadro: data de conclusão no lugar do prazo, sem prioridade, e o selo da eficácia */
  var base = cardTarefa;
  cardTarefa = function(pid, t, mostrarStatus){
    var c = base(pid, t, mostrarStatus); if (!C.feita(t)) return c;
    var pri = c.querySelector('.ce-pri'), dia = concluidaEm(t), rod = c.querySelector('.ce-rodape');
    if (pri) pri.remove();
    if (dia != null && rod) rod.prepend(comIcone('span', 'ce-feita', 'ok', 'Concluída em ' + C.br(dia)));
    if (rod && !t.marco && pid !== 'avulsas') rod.insertBefore(selo(pid, t), rod.querySelector('.pc-gente'));
    var av = c.querySelector('.ce-avancar');
    if (av && t.status === 'realizado' && !t.marco && pid !== 'avulsas'){
      var novo = av.cloneNode(true); novo.title = 'Verificar eficácia'; novo.addEventListener('click', function(ev){ ev.stopPropagation(); perguntar(pid, t.id); }); av.replaceWith(novo);
    }
    return c;
  };
  /* tarefas pessoais e profissionais com conferência marcada para hoje ou antes */
  function vencidas(){ var h = C.hojeN(); return (dados.itens || []).filter(function(t){ return t.status === 'realizado' && C.num(t.verificarEm) && C.num(t.verificarEm) <= h && estado(t) === 'falta'; }); }
  function abrirDaHome(t){
    abrirAmbientePelaHome(t.tipo || 'pessoal'); trocarTela('projetos'); renderizar(); abrirProjEsp(t.projetoId || 'avulsas', 'quadro');
    perguntar(t.projetoId || 'avulsas', t.id);
  }
  /* linha no topo do formulário de uma tarefa já concluída */
  function linhaForm(modal, pid, t){
    var m = document.getElementById(modal), velha = m.querySelector('.nf-efi-linha'); if (velha) velha.remove();
    if (!t || !C.feita(t) || t.marco || pid === 'avulsas') return;
    var l = el('div', 'nf-efi-linha'), dia = concluidaEm(t), e = estado(t);
    l.append(el('span', null, (dia == null ? 'Tarefa concluída' : 'Concluída em ' + C.br(dia)) + (e === 'sim' ? ' · eficácia confirmada' : e === 'nao' ? ' · não resolveu' : '')));
    if (e !== 'sim') l.appendChild(nfBotao(e === 'marcada' ? rotulo(t) : 'Verificar eficácia', '', function(){
      esconder(modal); if (document.body.classList.contains('home-aberta')) abrirDaHome(t); else perguntar(pid, t.id);
    }));
    m.querySelector('.folha-topo').after(l);
  }
  var ac = abrirCaptura, ate = abrirTarefaEsp;
  abrirCaptura = function(id){ var r = ac.apply(this, arguments), t = id && acharItem(id); linhaForm('modalCaptura', t && t.projetoId || 'avulsas', t); return r; };
  abrirTarefaEsp = function(id, pid){ var r = ate.apply(this, arguments); if (!modoLocal()) linhaForm('modalTarefaEsp', pid, id && achar(pid, id)); return r; };
  return { estado: estado, resumo: resumo, detalhe: detalhe, rotulo: rotulo, perguntar: perguntar, vencidas: vencidas, abrirDaHome: abrirDaHome, concluidaEm: concluidaEm };
})();
/* ===== EFICÁCIA - FIM ===== */
