/* ===== TODOS OS PROJETOS EM UMA TELA, DO MAIOR AO MENOR RISCO ===== */
var NFTodos = window.NFTodos = (function(){
  var C = NFCalculo, VIVOS = ['afazer', 'andamento', 'aguardando', 'realizado', 'validado'];
  function linha(x, j){
    var b = el('button', 'nf-todo'), t = el('span', 'nf-todo-tx'), c = x.c, prox = x.ts.filter(function(t){ return !C.feita(t) && C.fim(t) != null; }).sort(function(a, b){ return C.fim(a) - C.fim(b); })[0];
    b.type = 'button'; b.dataset.nivel = x.estado !== 'ativo' ? 'vazio' : x.parado ? 'atencao' : c.nivel;
    t.append(el('b', null, x.nome), el('small', null, x.onde), el('span', null, x.estado === 'pausado' ? 'Pausado.' : x.estado === 'encerrado' ? 'Encerrado.' : x.parado ? 'Sem movimento há ' + C.plural(x.parado, 'dia', 'dias') + '.' : c.frase));
    b.append(t, el('span', 'nf-todo-n', x.ts.length ? c.feitas + ' de ' + x.ts.length : '')); if (prox && x.estado === 'ativo') t.appendChild(el('small', null, 'Próximo prazo: ' + prox.texto + ', ' + C.br(C.fim(prox))));
    b.onclick = function(){ j.fechar(); x.abrir(); }; return b;
  }
  function montar(nome, onde, p, ts, abrir){
    ts = ts.filter(function(t){ return VIVOS.indexOf(t.status) >= 0; }); var c = NFAnalise.como(ts), e = NFCiclo.estado(p), par = NFCiclo.parado(p, ts);
    return { nome: nome || 'Projeto', onde: onde, ts: ts, c: c, estado: e, parado: par, abrir: abrir, peso: e === 'encerrado' ? -100 : e === 'pausado' ? -50 : Math.max(C.risco(c), par ? 90 : -1) };
  }
  function locais(){
    return (dados.projetos || []).map(function(p){
      var tipo = p.tipo || 'pessoal';
      return montar(p.nome, tipo === 'profissional' ? 'Profissional' : 'Pessoal', p, (dados.itens || []).filter(function(i){ return i.projetoId === p.id; }), function(){ abrirAmbientePelaHome(tipo); trocarTela('projetos'); renderizar(); abrirProjEsp(p.id, 'quadro'); });
    });
  }
  async function dasEquipes(){
    var r = await apiBruta(''); if (!r.j.ok) throw 0;
    var listas = await Promise.all((r.j.espacos || []).slice(0, 30).map(async function(e){
      var q = await apiBruta('/projetos?id=' + encodeURIComponent(e.id), 'GET'); if (!q.j.ok) return [];
      return (q.j.projetos || []).map(function(x){
        var d = {}; try { d = normalizarProj(JSON.parse(x.conteudo)); } catch(er){ return null; }
        return montar(e.tipo === 'projeto' ? e.nome : d.nome, e.tipo === 'projeto' ? 'Projeto avulso' : e.nome, d, d.tarefas, async function(){
          abrirAmbientePelaHome('compartilhado'); await carregarEspacos(); await entrarEspaco(e.id); if (projEsp[x.id]) abrirProjEsp(x.id, 'quadro');
        });
      }).filter(Boolean);
    }));
    return [].concat.apply([], listas);
  }
  function abrir(){
    NFPlano.pedir('pro', 'Mostra os projetos de todos os ambientes e equipes em uma tela só, do maior ao menor risco, com uma frase sobre cada um.', function(){
      var j = nfJanela('Todos os projetos', 'nf-larga nf-todos'), lista = el('div'), nota = el('p', null, 'Do que mais precisa de você ao que está em dia.'), sessao = tokenAtual(), todos = locais();
      j.corpo.append(nota, lista);
      function desenhar(aviso){
        var ativos = todos.filter(function(x){ return x.estado !== 'encerrado'; }).sort(function(a, b){ return b.peso - a.peso || a.nome.localeCompare(b.nome); }), enc = todos.filter(function(x){ return x.estado === 'encerrado'; });
        lista.replaceChildren(); ativos.forEach(function(x){ lista.appendChild(linha(x, j)); });
        if (!ativos.length && !aviso) lista.appendChild(el('p', 'nf-an-nota', 'Nenhum projeto por aqui ainda.'));
        if (enc.length){ var d = el('details', 'nf-atas'); d.appendChild(el('summary', null, C.plural(enc.length, 'projeto encerrado', 'projetos encerrados'))); enc.forEach(function(x){ d.appendChild(linha(x, j)); }); lista.appendChild(d); }
        if (aviso) lista.appendChild(el('p', 'nf-an-nota', aviso));
      }
      desenhar('Buscando os projetos das equipes…'); j.abrir();
      dasEquipes().then(function(l){ if (sessao !== tokenAtual()) return; todos = todos.concat(l); desenhar(); }).catch(function(){ desenhar('Sem conexão: os projetos das equipes não entraram nesta lista.'); });
    });
  }
  return { abrir: abrir };
})();
/* ===== TODOS OS PROJETOS - FIM ===== */
