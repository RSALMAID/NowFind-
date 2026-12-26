/* ===== MOVER O PROJETO PARA OUTRO AMBIENTE =====
   O projeto e as tarefas mantêm os mesmos números em qualquer lugar: voltar traz arquivos, notas e eventos de volta.
   Regra: primeiro o projeto chega ao destino, só depois sai da origem. Se a conexão cair no meio, ele existe nos dois, nunca em nenhum. */
var NFMover = window.NFMover = (function(){
  var BASE = ['afazer', 'andamento', 'aguardando', 'realizado', 'validado'], NOME = { pessoal: 'Pessoal', profissional: 'Profissional' }, ocupado = false;
  function esperar(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }
  function ehLocal(k){ return !!NOME[k]; }
  function pode(pid){ return pid && pid !== 'avulsas' && !!nfProjeto(pid) && (modoLocal() || souDono()); }
  function lista(l){ return l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1]; }
  function nomes(l){ var n = l.map(function(m){ return String(m.nome || '').split(' ')[0]; }); return lista(n.length > 4 ? n.slice(0, 3).concat('mais ' + (n.length - 3)) : n); }
  function erro(j, padrao){ var e = new Error(j && j.erro || padrao || 'Não foi possível mover agora.'); e.j = j || {}; return e; }
  function tarefasLocais(pid){ return (dados.itens || []).filter(function(i){ return i.projetoId === pid; }); }
  async function info(de, pid){ var r = await apiBruta('/projetos/mover?de=' + encodeURIComponent(de) + '&projeto_id=' + encodeURIComponent(pid)); if (!r.j.ok) throw erro(r.j); return r.j; }
  async function mandar(c){ var r = await apiBruta('/projetos/mover', 'POST', c); if (!r.j.ok) throw erro(r.j); return r.j; }

  /* espera o que ainda está sendo gravado neste aparelho */
  async function gravado(esp, pid){ var c = JSON.stringify([tokenAtual(), esp, pid]); while (filaGravacao.get(c)) await filaGravacao.get(c); }
  async function naNuvem(){
    for (var i = 0; i < 40; i++){
      if (!localStorage.getItem(chavePendente())) return;
      if (!syncOcupado){ clearTimeout(timerSync); await enviarParaNuvem(); }
      if (!localStorage.getItem(chavePendente())) return;
      await esperar(400);
    }
    throw new Error('Não consegui guardar a cópia na sua conta. Confira a conexão e tente de novo. O projeto continua onde estava.');
  }

  /* ---------- a mesma tarefa nos dois formatos; o que um lado não mostra continua guardado ---------- */
  function paraEspaco(i){
    var t = Object.assign({}, i, { prioridade: i.urgente ? 'urgente' : i.importante ? 'importante' : i.prioridade === 'baixa' ? 'baixa' : 'geral', prazo: prazoValido(i.prazo) ? i.prazo : null, descricao: i.descricao || '', responsaveis: Array.isArray(i.responsaveis) ? i.responsaveis : [], criadoPor: i.criadoPor || meuId() });
    ['tipo', 'projetoId', '_m'].forEach(function(k){ delete t[k]; }); return t;
  }
  function paraLocal(t, pid, tipo){ return Object.assign({}, t, { tipo: tipo, projetoId: pid, origem: t.origem || 'projeto', urgente: t.prioridade === 'urgente', importante: t.prioridade === 'importante' }); }
  function pacote(pid){
    var p = acharProjeto(pid), st = BASE.concat((p.colunasExtras || []).map(function(c){ return c.id; })), d = Object.assign({}, p, { cor: CORES_PROJETO[distribuirCores(projetosDoTipo(p.tipo || 'pessoal'))[pid]][0], criadoPor: p.criadoPor || meuId(), atualizadoEm: agora(), removidas: [] });
    delete d.tipo; delete d._m; d.tarefas = tarefasLocais(pid).filter(function(i){ return st.indexOf(i.status) >= 0; }).map(paraEspaco); return d;
  }
  function tirarLocal(pid, ids){
    dados.projetos = dados.projetos.filter(function(p){ return p.id !== pid; });
    dados.itens = dados.itens.filter(function(i){ return i.projetoId !== pid || (ids && ids.indexOf(i.id) < 0); });
    salvarDados();
  }
  function porLocal(j, pid, tipo, nome){
    var d = normalizarProj(JSON.parse(j.conteudo)), p = Object.assign({}, d, { id: pid, tipo: tipo, nome: nome || d.nome, criadoEm: d.criadoEm || agora(), atualizadoEm: agora() }), ids = {};
    delete p.tarefas; delete p.removidas;
    if (j.pontos.length) p.falta = { itens: j.pontos.slice(-80).map(function(x){ return { id: x.id, texto: x.texto, porque: x.porque, tarefa: x.tarefa, origem: x.origem === 'ia' ? 'ia' : 'eu', estado: x.estado, tarefaId: x.tarefa_id, em: agora() }; }) };
    d.tarefas.forEach(function(t){ ids[t.id] = 1; });
    dados.projetos = [p].concat(dados.projetos.filter(function(x){ return x.id !== pid; }));
    dados.itens = d.tarefas.map(function(t){ return paraLocal(t, pid, tipo); }).concat(dados.itens.filter(function(i){ return i.projetoId !== pid && !ids[i.id]; }));
    salvarDados();
  }

  /* ---------- os três caminhos ---------- */
  async function entreLocais(pid, de, para){
    await mandar({ de: de, para: para, projeto_id: pid, nome: acharProjeto(pid).nome });
    var q = agora(), p = acharProjeto(pid); p.tipo = para; p.atualizadoEm = q; tarefasLocais(pid).forEach(function(i){ i.tipo = para; i.atualizadoEm = q; }); salvarDados();
  }
  async function novoEspaco(nome){ var r = await apiBruta('', 'POST', { nome: nome, tipo: 'projeto' }); if (!r.j.ok) throw erro(r.j); return r.j.espaco.id; }
  async function paraOEspaco(pid, de, para){
    var arqs = await doAparelho(pid); await sincronizarAoAbrir(); if (!acharProjeto(pid)) throw new Error('Este projeto mudou em outro aparelho. Abra a lista de novo.');
    var d = pacote(pid), ids = d.tarefas.map(function(t){ return t.id; });
    try { await mandar({ de: de, para: para, projeto_id: pid, conteudo: JSON.stringify(d) }); }
    catch(e){
      /* sem resposta do servidor: só sai daqui se ele confirmar que o projeto chegou, com todas as tarefas em dia */
      if (e.j && !e.j.ja) throw e;
      var r = await apiBruta('/projetos?id=' + encodeURIComponent(para)), la = {}, x = (r.j.projetos || []).find(function(y){ return y.id === pid; });
      if (x) normalizarProj(JSON.parse(x.conteudo)).tarefas.forEach(function(t){ la[t.id] = t.atualizadoEm || ' '; });
      if (!x || !d.tarefas.every(function(t){ return la[t.id] && la[t.id] >= (t.atualizadoEm || ''); })) throw e;
    }
    tirarLocal(pid, ids);
    return NFArquivos.paraEspaco(arqs, para, pid);
  }
  async function doEspaco(pid, de, para, apagar){
    var local = ehLocal(para), avulso = ehAvulso(), nome = avulso && espacoSelecionado().nome, i, j;
    await gravado(de, pid);
    for (i = 0; ; i++){
      j = await info(de, pid);
      if (local){ porLocal(j, pid, para, nome); }
      try {
        if (local){ await NFArquivos.paraAparelho(j.arquivos, pid); await naNuvem(); }
        await mandar({ de: de, para: para, projeto_id: pid, versao: j.versao, arquivos: j.arquivos.length, apagar_conversa: !!apagar }); return;
      } catch(e){
        var r = e.j || {};
        if ((r.conflito || r.espere || r.arquivos) && i < 4){ await esperar(r.espere ? 1500 : 200); continue; }
        /* sem resposta: se a origem ainda tem o projeto, desfaz a cópia; se não tem mais, a mudança deu certo */
        var ficou = true; if (!e.j || r.sumiu) try { await info(de, pid); } catch(x){ if (x.j && /não encontrado|não participa/.test(x.j.erro)) return; ficou = false; }
        if (local && ficou){ tirarLocal(pid); j.arquivos.forEach(function(a){ NFArquivos.apagarDaqui(a.id).catch(function(){}); }); }
        throw ficou ? e : new Error('A conexão caiu no meio da mudança. Quando ela voltar, confira ' + (local ? 'os dois lugares: o projeto pode ter ficado repetido.' : 'onde o projeto está.') + ' Nada foi perdido.');
      }
    }
  }

  async function abrir(pid, para){
    if (ehLocal(para)){ abrirAmbientePelaHome(para); trocarTela('projetos'); renderizar(); abrirProjEsp(pid, 'quadro'); return; }
    abrirAmbientePelaHome('compartilhado'); await carregarEspacos(); await entrarEspaco(para); if (projEsp[pid]) abrirProjEsp(pid, 'quadro');
  }
  async function mover(pid, de, d, apagar){
    if (ocupado) return; ocupado = true;
    var para = d.id, criado = null, avulso = !ehLocal(de) && ehAvulso(), nome = NFV.nomeProjeto(pid), ficaram = 0;
    try {
      if (para === 'novo') para = criado = await novoEspaco(nome);
      try { ficaram = await (ehLocal(de) && ehLocal(para) ? entreLocais(pid, de, para) : ehLocal(de) ? paraOEspaco(pid, de, para) : doEspaco(pid, de, para, apagar)); }
      catch(e){
        /* o espaço recém-criado só é desfeito se estiver mesmo vazio */
        if (criado) try { var v = await apiBruta('/projetos?id=' + criado); if (v.j.ok && !v.j.projetos.length) await apiBruta('/excluir', 'POST', { espaco_id: criado }); } catch(x){}
        throw e;
      }
      projEspAberto = null;
      if (ehLocal(de)) renderizar();
      else if (avulso){ limparEstadoEspaco(); carregarEspacos(); }
      else { delete projEsp[pid]; renderEsp(); }
      if (modoLocal()){ reconstruirLocal(); renderEsp(); }
    } finally { ocupado = false; }
    var acoes = [['Abrir', function(){ abrir(pid, para); }]];
    if (ehLocal(de) && ehLocal(para)) acoes.push(['Desfazer', function(){ entreLocais(pid, para, de).then(function(){ renderizar(); nfAviso('Projeto de volta em ' + NOME[de] + '.'); }).catch(falhou); }]);
    return function(){ nfAviso('“' + nome + '” agora está em ' + (criado ? 'Compartilhado' : d.nome) + '.' + (ficaram ? ' ' + NFCalculo.plural(ficaram, 'arquivo não foi enviado e continua', 'arquivos não foram enviados e continuam') + ' neste aparelho.' : ''), acoes); };
  }
  function falhou(e){ nfAviso(e && e.j ? e.message : e && !(e instanceof TypeError) && e.message || 'Sem conexão. O projeto continua onde estava.'); }

  /* conversa do projeto avulso em um arquivo de texto */
  async function baixarConversa(esp, pid, nome){
    var tudo = [];
    for (var c of ['', pid]){ var antes = 0, mais = true; while (mais){ var r = await apiBruta('/chat?id=' + encodeURIComponent(esp) + '&canal=' + encodeURIComponent(c) + (antes ? '&antes=' + antes : '')); if (!r.j.ok) throw erro(r.j); tudo = tudo.concat(r.j.mensagens); mais = r.j.tem_mais; if (r.j.mensagens.length) antes = r.j.mensagens[0].id; else mais = false; } }
    var tx = tudo.sort(function(a, b){ return a.id - b.id; }).map(function(m){ return new Date(m.criado_em).toLocaleString('pt-BR') + '  ' + m.nome + ': ' + (m.texto || '') + (m.anexo ? ' [arquivo: ' + m.anexo.nome + ']' : ''); }).join('\r\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + tx], { type: 'text/plain;charset=utf-8' })); a.download = 'Conversa - ' + nome.replace(/[\\/:*?"<>|]+/g, ' ').trim() + '.txt'; a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); }, 5000);
  }
  function doAparelho(pid){ var ids = {}; tarefasLocais(pid).forEach(function(i){ ids[i.id] = i.texto; }); return NFArquivos.doAparelho(pid, ids).catch(function(){ return []; }); }

  /* ---------- janela: para onde e o que muda ---------- */
  function escolher(pid){
    if (!pode(pid) || ocupado) return;
    var local = modoLocal(), de = local ? ambiente : espacoAtual, avulso = !local && ehAvulso(), C = NFCalculo, nome = NFV.nomeProjeto(pid), ts = NFV.tarefas(pid), membros = {}, dest = [], sel = null, sabe = null, arq = [];
    var j = nfJanela('Mover “' + nome + '”', 'nf-larga nf-mover'), op = el('div', 'nf-mv-op'), muda = el('div', 'nf-mv-muda'), pe = el('div', 'nf-jan-pe'), ok = nfBotao('Mover', 'prim', ir), nao = nfBotao('Cancelar', '', j.fechar);
    op.setAttribute('role', 'radiogroup'); op.setAttribute('aria-label', 'Para onde vai o projeto'); muda.setAttribute('aria-live', 'polite'); ok.disabled = true;
    var grupo = 'nfMv' + Date.now(); pe.append(ok, nao); j.corpo.append(op, muda, pe); op.appendChild(el('p', null, 'Carregando os ambientes…')); j.abrir();
    async function carregar(){
      var r = await Promise.all([apiBruta(''), info(de, pid), local ? doAparelho(pid) : []]); if (!r[0].j.ok) throw erro(r[0].j);
      sabe = r[1]; arq = r[2];
      dest = ['pessoal', 'profissional'].filter(function(k){ return k !== de; }).map(function(k){ return { id: k, nome: NOME[k], nota: 'Só você vê' }; });
      (r[0].j.espacos || []).filter(function(e){ return e.tipo !== 'projeto' && e.id !== de; }).forEach(function(e){ dest.push({ id: e.id, nome: e.nome, nota: 'Espaço compartilhado' + (e.papel === 'dono' ? '' : ' em que você participa') }); });
      if (!avulso) dest.push({ id: 'novo', nome: 'Novo projeto compartilhado', nota: 'Só este projeto, com quem você convidar' });
      op.replaceChildren(); dest.forEach(function(d){
        var l = el('label'), i = el('input'), t = el('span'); i.type = 'radio'; i.name = grupo; i.value = d.id; t.append(el('b', null, d.nome), el('small', null, d.nota)); l.append(i, t); op.appendChild(l);
        i.onchange = function(){ sel = d; ver(d); };
      });
    }
    async function pessoas(id){ if (!membros[id]){ var r = await apiBruta('/membros?id=' + encodeURIComponent(id)); if (!r.j.ok) throw erro(r.j); membros[id] = r.j.membros || []; } return membros[id]; }
    async function ver(d){
      ok.disabled = true; muda.replaceChildren(el('p', null, 'Conferindo o que muda…'));
      var gente = []; try { if (!ehLocal(d.id) && d.id !== 'novo') gente = await pessoas(d.id); } catch(e){ if (sel === d) muda.replaceChildren(el('p', null, e.j ? e.message : 'Sem conexão. Tente de novo.')); return; }
      if (sel !== d) return;
      var l = [], paraLocalK = ehLocal(d.id), aqui = {}; gente.forEach(function(m){ aqui[m.id] = 1; });
      if (sabe.rodada){ muda.replaceChildren(el('p', 'nf-an-nota', 'Há uma rodada de “O que falta” aberta neste projeto. Termine ou cancele a rodada antes de mover.')); return; }
      var outros = gente.filter(function(m){ return m.id !== meuId(); }), fora = (sabe.pessoas || []).filter(function(m){ return m.id !== meuId() && !aqui[m.id]; }), some = avulso && sabe.mensagens && !(!paraLocalK && gente.every(function(g){ return sabe.pessoas.some(function(m){ return m.id === g.id; }); }));
      l.push((ts.length ? C.plural(ts.length, 'tarefa', 'tarefas') + ', datas, ' : 'Objetivo, ') + 'colunas, riscos, SWOT e reuniões vão junto.');
      if (outros.length) l.push(nomes(outros) + (outros.length === 1 ? ' passa' : ' passam') + ' a ver tudo deste projeto, inclusive os riscos.');
      if (d.id === 'novo') l.push('Só você vê, até convidar alguém.');
      if (fora.length) l.push(nomes(fora) + (fora.length === 1 ? ' deixa' : ' deixam') + ' de ver este projeto.');
      if (local && !paraLocalK){
        var cabem = arq.filter(function(a){ return a.tamanho <= NFArquivos.POR || /^image\/(jpeg|png|webp)$/.test(a.mime); }).length, grandes = arq.length - cabem;
        if (cabem) l.push(C.plural(cabem, 'arquivo sai deste aparelho e vai para o espaço', 'arquivos saem deste aparelho e vão para o espaço') + ', à vista de quem participa.');
        if (grandes) l.push(C.plural(grandes, 'arquivo tem', 'arquivos têm') + ' mais de 5 MB e ' + (grandes === 1 ? 'continua' : 'continuam') + ' só neste aparelho.');
        if (sabe.eventos) l.push(C.plural(sabe.eventos, 'evento ligado a ele continua', 'eventos ligados a ele continuam') + ' só na sua agenda.');
      }
      if (!local){
        if (sabe.arquivos.length && paraLocalK) l.push(C.plural(sabe.arquivos.length, 'arquivo sai do espaço e passa', 'arquivos saem do espaço e passam') + ' a ficar só neste aparelho.');
        if (sabe.eventos && paraLocalK) l.push(C.plural(sabe.eventos, 'evento vai', 'eventos vão') + ' para a sua agenda.');
        if (sabe.mensagens && !avulso) l.push('A conversa do projeto fica em ' + espacoSelecionado().nome + ', junto da conversa “Todos do espaço”.');
        if (paraLocalK && ts.some(function(t){ return textoDoHtml(t.descricao || '') || (t.responsaveis || []).length; })) l.push('Descrições e responsáveis das tarefas só aparecem em espaços. Aqui ficam guardados e voltam se o projeto voltar.');
      }
      l.push('Suas notas continuam só suas.');
      var ul = el('ul', 'nf-lista-simples'); l.forEach(function(x){ ul.appendChild(el('li', null, x)); });
      muda.replaceChildren(el('h4', null, 'O que muda'), ul);
      if (some){
        var a = el('div', 'nf-an-nota'), b = nfBotao('Baixar a conversa', '', function(){ b.disabled = true; baixarConversa(de, pid, nome).then(function(){ nfAviso('Conversa baixada.'); }).catch(falhou).finally(function(){ b.disabled = false; }); });
        a.append(el('p', null, 'A conversa, com ' + C.plural(sabe.mensagens, 'mensagem', 'mensagens') + ' e os arquivos enviados nela, é apagada para todos. ' + (paraLocalK ? NOME[d.id] + ' não tem conversa.' : 'Quem está em ' + d.nome + ' não participava dela.')), b); muda.appendChild(a);
      }
      ok.apaga = some; ok.textContent = some ? 'Mover e apagar a conversa' : d.id === 'novo' ? 'Mover e compartilhar' : 'Mover para ' + d.nome; ok.disabled = false;
    }
    function ir(){
      var d = sel; if (!d) return;
      function vai(){
        ok.disabled = nao.disabled = true; op.querySelectorAll('input').forEach(function(i){ i.disabled = true; }); ok.textContent = 'Movendo…';
        mover(pid, de, d, ok.apaga).then(function(avisar){ j.fechar(); if (avisar) setTimeout(avisar); }, function(e){ falhou(e); nao.disabled = false; op.querySelectorAll('input').forEach(function(i){ i.disabled = false; }); carregarDeNovo(d); });
      }
      if (d.id === 'novo') NFPlano.pedir('equipe', 'Um projeto compartilhado deixa outras pessoas verem e fazerem as tarefas com você.', vai); else vai();
    }
    function carregarDeNovo(d){ info(de, pid).then(function(x){ sabe = x; ver(d); }).catch(function(){ ver(d); }); }
    carregar().catch(function(e){ op.replaceChildren(el('p', null, e.j ? e.message : 'Sem conexão. Para mover um projeto é preciso estar na internet.')); });
  }

  /* ---------- onde aparece ---------- */
  var detAntes = preencherDetalhes;
  preencherDetalhes = function(){
    var r = detAntes.apply(this, arguments), pid = projEspAberto, linha = document.querySelector('#aba-detalhes .nf-ciclo-linha');
    if (linha && pode(pid)) linha.appendChild(nfBotao('Mover para outro ambiente', '', function(){ escolher(pid); })); return r;
  };
  /* o projeto avulso não tem cartão com três pontos dentro dele: a opção fica no menu do alto */
  var menuAntes = menuEspacos;
  menuEspacos = function(){
    var l = menuAntes.apply(this, arguments), pid = projEspAberto;
    if (ehAvulso() && pode(pid)){ var i = l.findIndex(function(x){ return x.perigo; }); l.splice(i < 0 ? l.length : i, 0, { rot: 'Mover para outro ambiente', aoClicar: function(){ escolher(pid); } }); }
    return l;
  };
  return { escolher: escolher, pode: pode };
})();
/* ===== MOVER O PROJETO - FIM ===== */
