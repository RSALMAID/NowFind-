/* ===== O QUE FALTA: RODADA EM EQUIPE E IDEIAS DA IA =====
   No espaço, os pontos ficam no servidor. Ele devolve quantas pessoas viram cada um, nunca quem. */
var NFFalta = window.NFFalta = (function(){
  var C = NFCalculo, cache = {};
  async function api(caminho, corpo){
    var r = await fetch(URL_CONTA + '/falta' + caminho, { method: corpo ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tokenAtual() }, body: corpo ? JSON.stringify(corpo) : undefined }), j = {};
    try { j = await r.json(); } catch(e){}
    if (!j.ok){ var er = new Error(j.erro || 'Não foi possível falar com o servidor agora.'); er.plano = j.plano; throw er; }
    return j;
  }
  function chave(pid){ return espacoAtual + '|' + pid; }
  function atualizarTela(k){ if (chave(projEspAberto) !== k) return; NFAnalise.pintarFaixa(); NFAnalise.desenhar(); }
  function guardar(k, j){ cache[k] = { j: j, em: Date.now() }; atualizarTela(k); }
  function carregar(pid, forcar){
    var k = chave(pid), c = cache[k], sessao = tokenAtual();
    if (c && (c.pedindo || (!forcar && Date.now() - c.em < 45000))) return;
    cache[k] = { j: c && c.j, em: c ? c.em : 0, pedindo: true };
    api('?espaco=' + encodeURIComponent(espacoAtual) + '&projeto=' + encodeURIComponent(pid)).then(function(j){ if (tokenAtual() === sessao) guardar(k, j); }).catch(function(){ cache[k] = { j: c && c.j, em: Date.now(), falhou: true }; atualizarTela(k); });
  }
  function dados(pid){ var c = cache[chave(pid)]; return c && c.j; }
  function agir(pid, caminho, corpo, depois){ var k = chave(pid); return api(caminho, corpo).then(function(j){ guardar(k, j); if (depois) depois(j); return j; }).catch(function(e){ nfAviso(e.message); }); }

  function quantos(r){ return r.responderam ? r.responderam + ' de ' + r.pessoas + (r.responderam === 1 ? ' já respondeu.' : ' já responderam.') : 'Ninguém respondeu ainda.'; }
  function responder(pid){
    var r = dados(pid).rodada, aviso = 'Ninguém vê quem escreveu. As respostas aparecem juntas, sem nomes, quando a rodada terminar.' + (r.pessoas <= 3 ? ' Em equipe pequena ainda dá para imaginar quem foi.' : '');
    NFAnalise.imaginar(pid, NFV.tarefas(pid), function(itens, j, ok){
      ok.disabled = true; ok.textContent = 'Enviando…';
      api('/responder', { rodada: r.id, itens: itens }).then(function(x){ j.fechar(); guardar(chave(pid), x); nfAviso(x.rodada ? 'Resposta enviada. Obrigado.' : 'Todos responderam. O mapa está pronto.'); if (!x.rodada) mostrarAba('analise'); })
        .catch(function(e){ ok.disabled = false; ok.textContent = 'Enviar'; nfAviso(e.message); });
    }, { valor: (r.minha || []).join('\n'), aviso: aviso, botao: 'Enviar' });
  }
  function abrir(pid){
    NFPlano.pedir('equipe', 'Cada pessoa responde sozinha o que pode dar errado, e o app mostra o que quase ninguém viu. Quem é convidado responde de graça.', function(){
      var j = nfJanela('Perguntar à equipe'), l = el('label', 'nf-campo'), d = el('input'), av = el('label', 'nf-junto-sempre'), ck = el('input'), pe = el('div', 'nf-jan-pe'), h = C.hojeN(), ok;
      d.type = 'date'; d.min = C.iso(h + 1); d.max = C.iso(h + 14); d.value = C.iso(h + 3); l.append(el('span', null, 'Responder até'), d); ck.type = 'checkbox'; ck.checked = true; av.append(ck, el('span', null, 'Avisar no chat do projeto'));
      j.corpo.append(el('p', null, 'Cada pessoa responde sozinha à mesma pergunta: “imagine que o projeto deu errado. Por quê?”'), el('p', null, 'As respostas só aparecem juntas e sem nomes. O mapa separa o que várias pessoas viram do que só uma percebeu.'), l, av);
      ok = nfBotao('Abrir rodada', 'prim', function(){
        var n = C.num(d.value); if (n == null || n <= h || n > h + 14){ d.reportValidity(); return; } ok.disabled = true;
        api('/abrir', { espaco_id: espacoAtual, projeto_id: pid, dias: n - h }).then(function(x){
          j.fechar(); guardar(chave(pid), x); nfAviso('Rodada aberta. Responda também.');
          if (ck.checked) apiBruta('/chat/enviar', 'POST', { espaco_id: espacoAtual, canal: pid, texto: 'Abri uma rodada de “O que falta” em ' + NFV.nomeProjeto(pid) + '. Cada um responde sozinho, sem nome, até ' + C.br(n) + '. Está no projeto, na aba Análise.' }).catch(function(){});
        }).catch(function(e){ ok.disabled = false; nfAviso(e.message); });
      });
      pe.append(ok, nfBotao('Cancelar', '', j.fechar)); j.corpo.appendChild(pe); j.abrir();
    });
  }
  function confirmar(titulo, texto, rotulo, fn){ var j = nfJanela(titulo), pe = el('div', 'nf-jan-pe'); j.corpo.appendChild(el('p', null, texto)); pe.append(nfBotao(rotulo, 'prim', function(){ j.fechar(); fn(); }), nfBotao('Voltar', '', j.fechar)); j.corpo.appendChild(pe); j.abrir(); }
  function blocoRodada(pid, d){
    var r = d.rodada, b = el('div', 'nf-rodada'), a = el('div', 'nf-rodada-bts'), falta = r.pessoas - r.responderam, tx;
    if (r.venceu && r.responderam < 2) tx = 'O prazo passou com ' + C.plural(r.responderam, 'resposta', 'respostas') + '. Com menos de 2, daria para saber quem escreveu.';
    else tx = r.minha ? 'Você já respondeu. ' + (falta > 0 ? (falta === 1 ? 'Falta 1 pessoa.' : 'Faltam ' + falta + ' pessoas.') : 'Montando o mapa.') : 'Sua vez. ' + quantos(r);
    b.append(el('strong', null, 'Rodada aberta até ' + C.br(C.num(r.ate))), el('p', null, tx), a);
    a.appendChild(nfBotao(r.minha ? 'Mudar minha resposta' : 'Responder', r.minha ? '' : 'prim', function(){ responder(pid); }));
    if (r.cuido){
      if (r.responderam >= 2) a.appendChild(nfBotao('Montar o mapa agora', '', function(){ nfAviso('Montando o mapa…'); agir(pid, '/montar', { rodada: r.id }, function(){ nfAviso('O mapa está pronto.'); }); }));
      if (r.venceu) a.appendChild(nfBotao('Dar mais 3 dias', '', function(){ agir(pid, '/prorrogar', { rodada: r.id }); }));
      a.appendChild(nfBotao('Cancelar rodada', 'nf-bt-leve', function(){ confirmar('Cancelar a rodada?', 'As respostas já enviadas serão apagadas, sem que ninguém as veja.', 'Cancelar rodada', function(){ agir(pid, '/cancelar', { rodada: r.id }, function(){ nfAviso('Rodada cancelada.'); }); }); }));
    }
    return b;
  }
  function juntar(pid, x, outros){
    var j = nfJanela('Falam da mesma coisa?'); j.corpo.appendChild(el('p', null, 'Escolha o ponto que diz o mesmo que “' + x.texto + '”. Os dois viram um só.'));
    outros.forEach(function(o){ var b = el('button', 'nf-an-tarefa'); b.type = 'button'; b.append(el('b', null, o.texto), el('small', null, C.plural(o.vistos, 'pessoa viu', 'pessoas viram'))); b.onclick = function(){ j.fechar(); agir(pid, '/juntar', { fica: x.id, sai: o.id }); }; j.corpo.appendChild(b); }); j.abrir();
  }

  function ideias(pid, ts, bt){
    NFPlano.pedir('equipe', 'A IA lê as tarefas do projeto e aponta o que costuma faltar em trabalhos parecidos, já com a tarefa pronta para criar.', function(){
      var p = nfProjeto(pid), local = NFV.ehLocal(), ja = local ? NFAnalise.meus(pid).map(function(x){ return x.texto; }) : ((dados(pid) || {}).pontos || []).map(function(x){ return x.texto; }), rotulo = bt.textContent, k = chave(pid);
      bt.disabled = true; bt.textContent = 'Lendo o projeto…';
      var pedido = { projeto: { nome: NFV.nomeProjeto(pid), objetivo: p.objetivo || '', tarefas: ts.map(function(t){ return { texto: t.texto, status: t.status, inicio: t.inicio, prazo: t.prazo }; }) }, ja: ja };
      if (!local) Object.assign(pedido, { espaco_id: espacoAtual, projeto_id: pid });
      api('/ideias', pedido).then(function(r){
        var n = r.pontos.length;
        if (local){ if (n) NFAnalise.gravarMeus(pid, function(l){ return l.concat(r.pontos.map(function(x){ return { id: novoId('f'), texto: x.texto, porque: x.porque, tarefa: x.tarefa, origem: 'ia', estado: 'aberto', em: agora() }; })); }); }
        else { n = r.pontos.length - ja.length; guardar(k, r); }
        nfAviso(n > 0 ? 'A IA apontou ' + C.plural(n, 'possível lacuna', 'possíveis lacunas') + '. Confira antes de criar tarefas.' : 'A IA não viu nada além do que já está no plano.');
      }).catch(function(e){ nfAviso(e.message); }).finally(function(){ bt.disabled = false; bt.textContent = rotulo; });
    });
  }
  NFAnalise.extras.push(function(pid, ts, sec, pontos, aberto){
    var local = NFV.ehLocal(), d, c;
    if (!local){
      carregar(pid); d = dados(pid); c = cache[chave(pid)];
      if (!d){ sec.cont.appendChild(el('p', 'nf-an-nota', c && c.falhou ? 'Sem conexão com o servidor. As lacunas da equipe aparecem quando ela voltar.' : 'Carregando as lacunas da equipe…')); return pontos; }
      if (d.rodada) sec.cont.appendChild(blocoRodada(pid, d));
      else { if (aberto) sec.acoes.appendChild(nfBotao('Perguntar à equipe', 'prim', function(){ abrir(pid); })); if (d.ultima) sec.acoes.before(el('p', null, 'Última rodada em ' + C.br(C.diaDe(d.ultima.fechada_em)) + ', com ' + C.plural(d.ultima.respostas, 'resposta', 'respostas') + '.')); }
      var equipe = d.pontos.filter(function(x){ return x.origem === 'equipe' && x.estado !== 'fora' && x.estado !== 'tarefa'; });
      pontos = pontos.concat(d.pontos.map(function(x){
        var ia = x.origem === 'ia', veio = !ia && x.de <= 1, cego = ia || (!veio && x.vistos <= 1), mudar = function(m){ agir(pid, '/ponto', { id: x.id, estado: m.estado, tarefa_id: m.tarefaId }); };
        var y = Object.assign({}, x, { tarefaId: x.tarefa_id, cego: cego, nota: ia ? 'sugestão da IA' : veio ? 'anotado antes de vir para o espaço' : cego ? 'só 1 de ' + x.de + ' pessoas viu' : x.vistos + ' de ' + x.de + ' pessoas viram' }), r = NFAnalise.acoesPonto(pid, y, ts, mudar), outros = equipe.filter(function(o){ return o.id !== x.id; });
        if (!ia && r.grupo !== 'tarefa' && outros.length) r.acoes.push(['Juntar com outro', function(){ juntar(pid, x, outros); }]);
        return Object.assign({ id: x.id, texto: x.texto, porque: x.porque, fora: x.estado === 'fora', volta: function(){ mudar({ estado: 'aberto' }); } }, r);
      }));
    }
    if (ts.length >= 2 && aberto){ var b = nfBotao('Pedir ideias à IA', '', function(){ ideias(pid, ts, b); }); sec.acoes.appendChild(b); }
    return pontos;
  });
  /* no alto do projeto, a vez de quem ainda não respondeu */
  function faixa(pid){
    if (NFV.ehLocal()) return null; carregar(pid); var d = dados(pid), r = d && d.rodada;
    return r && !r.minha && !r.venceu ? { nivel: 'vazio', frase: 'A equipe quer saber: o que pode dar errado aqui? ' + quantos(r), acoes: [['Responder', function(){ responder(pid); }, 'prim']] } : null;
  }
  NFAnalise.ferramenta(2, 'Diagnóstico de riscos', 'Riscos, causas e simulação do prazo', async function(){
    if (!NFV.ehLocal()) return NowFindDiagnostico.abrir(espacoAtual);
    if (tokenAtual() && await NFPlano.ler() === 'gratis'){ /* quem já fez diagnósticos continua vendo os seus */
      try { var l = await NFD.api('/lista?espaco=' + encodeURIComponent('pessoal:' + meuId() + ':' + ambiente)); if (l.j.ok && l.j.registros.length) return NFD.abrirLocal(); } catch(e){}
    }
    NFPlano.pedir('equipe', 'Registro de riscos com IA, simulação do prazo, 5 Porquês, Ishikawa e árvore de falhas, também nos seus projetos pessoais e profissionais.', NFD.abrirLocal);
  }, 'nf-bt-diag');
  return { faixa: faixa, carregar: carregar };
})();
/* ===== O QUE FALTA EM EQUIPE - FIM ===== */
