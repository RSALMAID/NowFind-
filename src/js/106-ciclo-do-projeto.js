/* ===== CICLO DO PROJETO =====
   p.ciclo = {estado: 'ativo' | 'pausado' | 'encerrado', em, por, nota}. Nada é apagado: pausar e encerrar só tiram
   as tarefas abertas das listas do dia. */
function nfSoAtivas(lista){
  var fora = {}, tem = false;
  (nfDadosCompletos ? nfDadosCompletos.projetos : dados.projetos || []).forEach(function(p){ if (p.ciclo && p.ciclo.estado !== 'ativo'){ fora[p.id] = 1; tem = true; } });
  return tem ? lista.filter(function(t){ return !fora[t.projetoId] || NFCalculo.feita(t); }) : lista;
}
var NFCiclo = window.NFCiclo = (function(){
  var C = NFCalculo;
  function estado(p){ return p && p.ciclo && p.ciclo.estado || 'ativo'; }
  function dia(p){ return p && p.ciclo ? C.diaDe(p.ciclo.em) : null; }
  function dias(n){ return C.plural(n, 'dia', 'dias'); }
  function parado(p, ts){ return estado(p) === 'ativo' ? C.parado(ts, C.hojeN(), dia(p)) : 0; }
  function mudar(pid, e, nota){ nfGravarProjeto(pid, { ciclo: { estado: e, em: agora(), por: meuId(), nota: nota || '' } }); }
  function pausar(pid){ var antes = nfProjeto(pid).ciclo || null; mudar(pid, 'pausado'); nfAviso('Projeto pausado. As tarefas dele saíram das listas do dia.', [['Desfazer', function(){ nfGravarProjeto(pid, { ciclo: antes || { estado: 'ativo', em: agora() } }); }]]); }

  function retomar(pid){
    var r = C.reagendar(NFV.tarefas(pid), C.hojeN()), n = r.mudancas.length;
    if (!r.dias){ mudar(pid, 'ativo'); nfAviso('Projeto retomado.'); return; }
    var j = nfJanela('Retomar o projeto'), pe = el('div', 'nf-jan-pe nf-coluna');
    j.corpo.appendChild(el('p', null, 'Os prazos ficaram para trás. Recomeçando hoje, ' + (n === 1 ? 'a tarefa aberta anda ' : 'as ' + n + ' tarefas abertas andam ') + dias(r.dias) + ', na mesma ordem e com os mesmos intervalos.'));
    pe.append(nfBotao('Recomeçar a partir de hoje', 'prim', function(){
      var ida = {}, volta = {}; r.mudancas.forEach(function(m){ ida[m.id] = m.para; volta[m.id] = m.de; }); j.fechar();
      NFV.editar(pid, Object.keys(ida), function(t){ return ida[t.id]; }, true, 'Projeto retomado: as tarefas abertas recomeçaram juntas'); mudar(pid, 'ativo');
      nfAviso('Projeto retomado com as datas novas.', [['Voltar às datas antigas', function(){ NFV.editar(pid, Object.keys(volta), function(t){ return volta[t.id]; }, false, false); }]]);
    }), nfBotao('Manter as datas', '', function(){ j.fechar(); mudar(pid, 'ativo'); nfAviso('Projeto retomado.'); }));
    j.corpo.appendChild(pe); j.abrir();
  }

  /* ---------- encerrar: o que foi planejado e o que aconteceu ---------- */
  function balanco(pid){
    var ts = NFV.tarefas(pid), b = C.balanco(ts, NFMedir), e = NFEficacia.resumo(ts), box = el('div', 'nf-balanco'), g = el('div', 'nf-an-fatos');
    function fato(r, v, n){ var d = el('div', 'nf-an-fato'); d.append(el('span', null, r), el('strong', null, v)); if (n) d.appendChild(el('small', null, n)); g.appendChild(d); }
    fato('Tarefas concluídas', b.feitas + ' de ' + b.total);
    if (b.fimPlano != null && b.fimReal != null && b.feitas === b.total){ var d = b.fimReal - b.fimPlano; fato('Fim', C.br(b.fimReal), 'o plano era ' + C.br(b.fimPlano) + (d ? ', ' + dias(Math.abs(d)) + (d > 0 ? ' depois' : ' antes') : '')); }
    if (b.noPrazo + b.tarde) fato('No prazo', b.noPrazo + ' de ' + (b.noPrazo + b.tarde), b.tarde ? 'as outras atrasaram ' + dias(b.atrasoMedio) + ' em média' : '');
    if (e.concluidas) fato('Eficácia verificada', e.conferidas + ' de ' + e.concluidas, NFEficacia.detalhe(e));
    box.appendChild(g);
    if (b.surpresas.length){
      box.appendChild(el('h4', null, b.surpresas.length === 1 ? '1 tarefa só apareceu no meio do caminho' : b.surpresas.length + ' tarefas só apareceram no meio do caminho'));
      var ul = el('ul', 'nf-lista-simples'); b.surpresas.slice(0, 6).forEach(function(t){ ul.appendChild(el('li', null, t.texto)); }); if (b.surpresas.length > 6) ul.appendChild(el('li', null, 'e mais ' + (b.surpresas.length - 6))); box.appendChild(ul);
    }
    return box;
  }
  function encerrar(pid){
    var ab = NFV.tarefas(pid).filter(function(t){ return !C.feita(t); }).length, j = nfJanela('Encerrar o projeto', 'nf-larga'), l = el('label', 'nf-campo'), n = el('textarea'), pe = el('div', 'nf-jan-pe');
    n.rows = 3; n.maxLength = 1000; l.append(el('span', null, 'O que você faria diferente? (opcional)'), n);
    j.corpo.appendChild(balanco(pid));
    if (ab) j.corpo.appendChild(el('p', 'nf-an-nota', (ab === 1 ? 'Há 1 tarefa aberta. Ela continua' : 'Há ' + ab + ' tarefas abertas. Elas continuam') + ' no projeto, mas ' + (ab === 1 ? 'sai' : 'saem') + ' das listas do dia.'));
    pe.append(nfBotao('Encerrar projeto', 'prim', function(){ var t = n.value.trim(); j.fechar(); mudar(pid, 'encerrado', t); nfAviso('Projeto encerrado. Ele fica no fim da lista de projetos.'); }), nfBotao('Cancelar', '', j.fechar));
    j.corpo.append(l, pe); j.abrir();
  }
  function verBalanco(pid){
    var p = nfProjeto(pid), j = nfJanela('Balanço de “' + NFV.nomeProjeto(pid) + '”', 'nf-larga'); j.corpo.appendChild(balanco(pid));
    if (p.ciclo && p.ciclo.nota) j.corpo.append(el('h4', null, 'O que faria diferente'), el('p', null, p.ciclo.nota)); j.abrir();
  }
  function reabrir(pid){ mudar(pid, 'ativo'); nfAviso('Projeto reaberto.'); }

  function faixa(pid, p, ts){
    var e = estado(p), n;
    if (e === 'encerrado') return { nivel: 'pronto', frase: 'Encerrado em ' + C.br(dia(p)) + '.', acoes: [['Ver balanço', function(){ verBalanco(pid); }], ['Reabrir', function(){ reabrir(pid); }]] };
    if (e === 'pausado') return { nivel: 'vazio', frase: 'Pausado desde ' + C.br(dia(p)) + '. As tarefas daqui não entram nas listas do dia.', acoes: [['Retomar', function(){ retomar(pid); }, 'prim']] };
    if (n = parado(p, ts)) return { nivel: 'atencao', frase: 'Sem movimento há ' + dias(n) + '. O que fazer com este projeto?', acoes: [['Retomar', function(){ retomar(pid); }, 'prim'], ['Pausar', function(){ pausar(pid); }], ['Encerrar', function(){ encerrar(pid); }]] };
    var ult = ts.reduce(function(a, t){ return String(t.atualizadoEm || t.criadoEm || '') > a ? String(t.atualizadoEm || t.criadoEm) : a; }, '');
    if (ts.length && ts.every(C.feita) && !(p.ciclo && p.ciclo.em > ult)) return { nivel: 'pronto', jaNaAnalise: true, frase: 'Tudo concluído. Quer encerrar o projeto?', acoes: [['Encerrar', function(){ encerrar(pid); }, 'prim'], ['Ainda não', function(){ mudar(pid, 'ativo'); }]] };
    return null;
  }

  /* ---------- lista de projetos: ativos primeiro, encerrados recolhidos ---------- */
  var PESO = { ativo: 0, pausado: 1, encerrado: 2 }, verEncerrados = false, ordemAntes = idsOrdenados, homeAntes = renderHome;
  idsOrdenados = function(){ var l = ordemAntes.apply(this, arguments); return l.map(function(id, i){ return [id, PESO[estado(projEsp[id].dados.ciclo ? projEsp[id].dados : nfProjeto(id))], i]; }).sort(function(a, b){ return a[1] - b[1] || a[2] - b[2]; }).map(function(x){ return x[0]; }); };
  renderHome = function(){
    var r = homeAntes.apply(this, arguments), g = $('gradeProj'), n = 0;
    g.querySelectorAll('.proj-card[data-pid]').forEach(function(c){
      var pid = c.dataset.pid, p = nfProjeto(pid); if (!p) return;
      var e = estado(p), d = parado(p, NFV.tarefas(pid)), tx = e === 'encerrado' ? 'Encerrado em ' + C.br(dia(p)) + '.' : e === 'pausado' ? 'Pausado desde ' + C.br(dia(p)) + '.' : d ? 'Sem movimento há ' + dias(d) + '.' : '';
      if (tx) c.querySelector('.pc-sub').textContent = tx.replace(/\.$/, '');
      if (e !== 'ativo'){ c.classList.add('nf-fora'); c.querySelector('.pc-pe').remove(); }
      if (e === 'encerrado'){ n++; c.hidden = !verEncerrados; }
    });
    if (n) g.appendChild((function(){ var b = nfBotao((verEncerrados ? 'Esconder ' : 'Ver ') + C.plural(n, 'projeto encerrado', 'projetos encerrados'), 'nf-ver-enc nf-bt-leve', function(){ verEncerrados = !verEncerrados; renderHome(); }); b.setAttribute('aria-expanded', String(verEncerrados)); return b; })());
    return r;
  };
  var hojeAntes = renderPainelHoje;
  renderPainelHoje = function(){
    var todos = dados.itens, antes = nfDadosCompletos, so = nfSoAtivas(todos); if (so === todos) return hojeAntes.apply(this, arguments);
    nfDadosCompletos = nfDadosCompletos || { itens: todos, projetos: dados.projetos }; dados.itens = so;
    try { return hojeAntes.apply(this, arguments); } finally { dados.itens = nfUnirLista(todos, dados.itens); nfDadosCompletos = antes; }
  };

  /* ---------- detalhes: pausar e encerrar a qualquer momento ---------- */
  var linha = el('div', 'nf-ciclo-linha'); $('btnExcluirProjEsp').before(linha);
  var detAntes = preencherDetalhes;
  preencherDetalhes = function(){
    var r = detAntes.apply(this, arguments), pid = projEspAberto, p = nfProjeto(pid); linha.replaceChildren(); if (!p) return r;
    if (estado(p) === 'ativo') linha.append(nfBotao('Pausar projeto', '', function(){ pausar(pid); }), nfBotao('Encerrar projeto', '', function(){ encerrar(pid); }));
    else linha.append(nfBotao(estado(p) === 'pausado' ? 'Retomar projeto' : 'Reabrir projeto', '', function(){ (estado(nfProjeto(pid)) === 'pausado' ? retomar : reabrir)(pid); }));
    return r;
  };

  /* ---------- começar de um projeto antigo (Pro) ---------- */
  function candidatos(){ return Object.keys(projEsp).filter(function(id){ return id !== 'avulsas' && projEsp[id].dados.tarefas.length >= 3; }); }
  function deAntigo(){
    var j = nfJanela('Começar de um projeto antigo', 'nf-larga'), s = el('select'), nome = el('input'), ini = el('input'), previa = el('div', 'nf-previa'), pe = el('div', 'nf-jan-pe'), plano = [], ok;
    function campo(r, e){ var l = el('label', 'nf-campo'); l.append(el('span', null, r), e); return l; }
    candidatos().sort(function(a, b){ return PESO[estado(nfProjeto(b))] - PESO[estado(nfProjeto(a))]; }).forEach(function(id){ s.add(new Option(NFV.nomeProjeto(id) + (estado(nfProjeto(id)) === 'encerrado' ? ' (encerrado)' : ''), id)); });
    nome.type = 'text'; nome.maxLength = 120; ini.type = 'date'; ini.value = C.iso(C.hojeN());
    function ver(trocou){
      var pid = s.value, ts = NFV.tarefas(pid), p = nfProjeto(pid), d = C.num(ini.value); if (trocou) nome.value = NFV.nomeProjeto(pid); if (d == null) return;
      plano = C.deAntigo(ts, NFMedir, d, function(){ return novoId('t'); });
      var fim = plano.reduce(function(a, t){ return t.prazo > a ? t.prazo : a; }, ''), reais = plano.filter(function(t){ return t.duracaoReal; }).length, sur = C.surpresas(ts);
      previa.replaceChildren(el('p', null, C.plural(plano.length, 'tarefa', 'tarefas') + (fim ? ', terminando em ' + C.br(C.num(fim)) : '') + '. ' + (reais ? (reais === 1 ? '1 entra' : reais + ' entram') + ' com a duração que tiveram de verdade.' : 'As durações são as do plano, porque não há registro de quando cada uma começou.')));
      if (sur.length){ previa.appendChild(el('h4', null, sur.length === 1 ? 'Da última vez, esta só apareceu no meio do caminho' : 'Da última vez, estas ' + sur.length + ' só apareceram no meio do caminho')); var ul = el('ul', 'nf-lista-simples'); sur.slice(0, 6).forEach(function(t){ ul.appendChild(el('li', null, t.texto)); }); previa.append(ul, el('p', null, 'Agora elas já entram no plano desde o começo.')); }
      if (p.ciclo && p.ciclo.nota) previa.append(el('h4', null, 'Você anotou ao encerrar'), el('p', null, p.ciclo.nota));
    }
    s.onchange = function(){ ver(true); }; ini.onchange = function(){ ver(); };
    ok = nfBotao('Criar projeto', 'prim', async function(){
      var n = nome.value.trim(), de = nfProjeto(s.value); if (!n){ nome.focus(); return; } if (!plano.length) return; ok.disabled = true;
      try { await criar(n, de, s.value, plano); j.fechar(); nfAviso('Projeto criado com ' + C.plural(plano.length, 'tarefa', 'tarefas') + '.'); } catch(e){ ok.disabled = false; nfAviso(e.message || 'Não foi possível criar o projeto.'); }
    });
    pe.append(ok, nfBotao('Cancelar', '', j.fechar)); j.corpo.append(campo('Projeto antigo', s), campo('Nome do novo projeto', nome), campo('Começa em', ini), previa, pe); ver(true); j.abrir();
  }
  async function criar(nome, de, dePid, plano){
    var q = agora(), origem = { id: dePid, nome: de.nome, em: q }, id;
    if (modoLocal()){
      id = 'p' + Date.now();
      dados.projetos.unshift({ id: id, nome: nome, tipo: ambiente, objetivo: de.objetivo || '', cor: sugerirCor(), criadoEm: q, atualizadoEm: q, origemDe: origem });
      plano.forEach(function(t){ dados.itens.push({ id: t.id, texto: t.texto, tipo: ambiente, projetoId: id, origem: 'projeto', status: 'afazer', urgente: t.prioridade === 'urgente', importante: t.prioridade === 'importante', prioridade: t.prioridade, prazo: t.prazo, inicio: t.inicio, deps: t.deps, marco: t.marco, repete: t.repete, repeteDia: t.repeteDia, criadoEm: q, atualizadoEm: q }); });
      salvarDados(); reconstruirLocal(); abrirProjEsp(id, 'quadro'); return;
    }
    var esp = espacoSelecionado(); id = novoId('pj');
    var d = { id: id, nome: nome, objetivo: de.objetivo || '', cor: sugerirCor(), criadoPor: meuId(), atualizadoEm: q, removidas: [], origemDe: origem, tarefas: plano.map(function(t){ return { id: t.id, texto: t.texto, descricao: t.descricao, status: 'afazer', prazo: t.prazo, inicio: t.inicio, deps: t.deps, marco: t.marco, repete: t.repete, repeteDia: t.repeteDia, prioridade: t.prioridade, responsaveis: [], criadoPor: meuId(), criadoEm: q, atualizadoEm: q }; }) };
    var r = await apiBruta('/projetos', 'POST', { espaco_id: esp.id, projeto_id: id, conteudo: JSON.stringify(d), versao: 0 });
    if (!r.j.ok) throw new Error(r.j.erro || 'Não foi possível criar o projeto.');
    projEsp[id] = { versao: r.j.versao, dados: d }; abrirProjEsp(id, 'quadro');
  }
  var bAntigo = nfBotao('Começar de um projeto antigo', 'nf-de-antigo', function(){
    esconder('modalNome'); NFPlano.pedir('pro', 'Cria um projeto a partir de outro que você já fez, com a duração que cada tarefa teve de verdade e com o que só apareceu no meio do caminho.', deAntigo);
  });
  $('btnOkNome').after(bAntigo);
  var nomeAntes = pedirNome; pedirNome = function(rotulo){ var r = nomeAntes.apply(this, arguments); bAntigo.hidden = rotulo !== 'NOVO PROJETO' || !candidatos().length; return r; };

  return { estado: estado, parado: parado, faixa: faixa, encerrar: encerrar, pausar: pausar, retomar: retomar, reabrir: reabrir, verBalanco: verBalanco };
})();
/* ===== CICLO DO PROJETO - FIM ===== */
