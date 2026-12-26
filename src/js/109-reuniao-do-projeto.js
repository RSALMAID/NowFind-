/* ===== REUNIÃO DO PROJETO: pauta pronta a partir do que mudou, e decisão que vira tarefa ===== */
(function(){
  var C = NFCalculo;
  function brAno(n){ return C.iso(n).split('-').reverse().join('/'); }
  function nomes(){ return NFV.membros().map(function(m){ return [m.id, String(m.nome || '').split(' ')[0]]; }); }
  function nomeDe(id){ var m = nomes().find(function(x){ return x[0] === id; }); return m ? m[1] : ''; }
  function ata(pid, r){
    var l = ['Reunião: ' + r.projeto + ', ' + brAno(C.diaDe(r.em))];
    if (r.prontas.length) l.push('', 'Ficaram prontas:'); r.prontas.forEach(function(x){ l.push('- ' + x); });
    if (r.atrasadas.length) l.push('', 'Passaram do prazo:'); r.atrasadas.forEach(function(x){ l.push('- ' + x); });
    l.push('', r.decisoes.length ? 'Decisões:' : 'Nenhuma decisão registrada.');
    r.decisoes.forEach(function(d, i){ var e = [nomeDe(d.resp), d.prazo ? 'até ' + C.br(C.num(d.prazo)) : ''].filter(Boolean).join(', '); l.push((i + 1) + '. ' + d.texto + (e ? ' (' + e + ')' : '')); });
    if (r.nota) l.push('', 'Observações: ' + r.nota); return l.join('\n');
  }
  async function levar(texto){ try { if (navigator.share && matchMedia('(pointer:coarse)').matches){ await navigator.share({ text: texto }); return; } await navigator.clipboard.writeText(texto); nfAviso('Ata copiada. É só colar.'); } catch(e){ if (e && e.name !== 'AbortError') nfAviso('Não foi possível copiar. Selecione o texto da ata.'); } }
  function verAta(pid, r){ var j = nfJanela('Ata de ' + brAno(C.diaDe(r.em)), 'nf-larga'), t = ata(pid, r), pe = el('div', 'nf-jan-pe'); j.corpo.appendChild(el('pre', 'nf-ata', t)); pe.append(nfBotao('Copiar ata', 'prim', function(){ levar(t); }), nfBotao('Fechar', '', j.fechar)); j.corpo.appendChild(pe); j.abrir(); }

  function abrir(){
    var pid = projEspAberto, chave = espacoAtual;
    NFPlano.pedir('equipe', 'Monta a pauta com o que mudou desde a última reunião, e cada decisão vira tarefa com responsável e prazo.', function(){
      if (projEspAberto !== pid || espacoAtual !== chave) return;
      var p = nfProjeto(pid), antes = (p.reunioes || []).slice().reverse(), h = C.hojeN(), desde = antes.length ? C.diaDe(antes[0].em) : h - 7, m = C.mudou(NFV.tarefas(pid), desde, h, NFMedir), local = NFV.ehLocal(), decisoes = [], datas = {};
      var j = nfJanela('Reunião do projeto', 'nf-larga nf-reuniao'), pauta = el('div', 'nf-pauta'), n = 0;
      j.corpo.appendChild(el('p', null, antes.length ? 'O que mudou desde a última, em ' + C.br(desde) + '.' : 'O que mudou nos últimos 7 dias.'));
      function grupo(titulo, l, nota, acao){
        if (!l.length) return; n++; var d = el('details'), s = el('summary'), ul = el('ul'); d.open = !!acao; s.append(el('span', null, titulo), el('em', null, String(l.length))); d.appendChild(s);
        l.slice(0, 30).forEach(function(t){ var li = el('li'); li.append(el('span', null, t.texto)); if (acao) li.appendChild(acao(t)); else { var x = nota && nota(t); if (x) li.appendChild(el('small', null, x)); } ul.appendChild(li); }); d.appendChild(ul); pauta.appendChild(d);
      }
      function novoPrazo(t){
        var i = el('input'); i.type = 'date'; i.value = t.prazo || ''; i.setAttribute('aria-label', 'Novo prazo de ' + t.texto); i.title = 'Novo prazo';
        i.onchange = function(){ if (!prazoValido(i.value) || i.value === t.prazo) return; var v = i.value; NFV.editar(pid, t.id, { prazo: v }).then(function(ok){ if (ok) datas[t.id] = v; else i.value = t.prazo || ''; }); }; return i;
      }
      function ate(t){ return C.fim(t) == null ? '' : 'até ' + C.br(C.fim(t)); }
      grupo('Passaram do prazo', m.atrasadas, null, novoPrazo); grupo('Aguardando resposta de alguém', m.esperando, ate); grupo('Vencem nos próximos 7 dias', m.proximas, ate);
      grupo('Ficaram prontas', m.prontas); grupo('Entraram no plano', m.novas, ate); grupo('Mudaram de data', m.remarcadas, function(t){ var m = NFDatas.ultimo(t); return C.br(C.num(t.prazo0)) + ' → ' + C.br(C.num(t.prazo)) + (m ? ': ' + m : ''); });
      if (!n) pauta.appendChild(el('p', 'nf-an-nota', 'Nada mudou no projeto desde então.')); j.corpo.appendChild(pauta);

      var f = el('form', 'nf-decidir'), tx = el('input'), re = el('select'), da = el('input'), ul = el('ol', 'nf-decisoes'), l = el('label', 'nf-campo'), obs = el('textarea'), pe = el('div', 'nf-jan-pe');
      tx.type = 'text'; tx.maxLength = 200; tx.placeholder = 'O que ficou decidido?'; tx.setAttribute('aria-label', 'Decisão'); da.type = 'date'; da.min = C.iso(h); da.setAttribute('aria-label', 'Prazo da decisão');
      re.setAttribute('aria-label', 'Responsável'); re.add(new Option('Quem?', '')); nomes().forEach(function(x){ re.add(new Option(x[1], x[0])); }); re.hidden = local;
      var ad = el('button', 'nf-bt', 'Adicionar'); ad.type = 'submit'; f.append(tx, re, da, ad);
      function pintar(){ ul.replaceChildren(); decisoes.forEach(function(d, i){ var li = el('li'), e = [nomeDe(d.resp), d.prazo ? 'até ' + C.br(C.num(d.prazo)) : ''].filter(Boolean).join(', '); li.append(el('span', null, d.texto + (e ? ' (' + e + ')' : '')), nfBotao('Tirar', 'nf-bt-leve', function(){ decisoes.splice(i, 1); pintar(); })); ul.appendChild(li); }); ok.textContent = decisoes.length ? 'Encerrar e criar ' + C.plural(decisoes.length, 'tarefa', 'tarefas') : 'Encerrar reunião'; }
      function somar(){ var v = tx.value.trim(); if (!v) return false; decisoes.push({ texto: v, resp: re.value || null, prazo: prazoValido(da.value) ? da.value : null }); tx.value = ''; da.value = ''; re.value = ''; pintar(); return true; }
      f.onsubmit = function(e){ e.preventDefault(); somar(); tx.focus(); };
      obs.rows = 2; obs.maxLength = 1500; l.append(el('span', null, 'Observações (opcional)'), obs);
      var ok = nfBotao('Encerrar reunião', 'prim', function(){
        somar(); /* decisão digitada e ainda não adicionada também conta */
        var r = { id: novoId('r'), em: agora(), projeto: NFV.nomeProjeto(pid), prontas: m.prontas.map(function(t){ return t.texto; }).slice(0, 30), atrasadas: m.atrasadas.map(function(t){ return t.texto + (datas[t.id] ? ' (novo prazo: ' + C.br(C.num(datas[t.id])) + ')' : ''); }).slice(0, 30), nota: obs.value.trim(), decisoes: decisoes };
        decisoes.forEach(function(d){ var o = { texto: d.texto, prazo: d.prazo }; if (!local) o.responsaveis = d.resp ? [d.resp] : []; d.tarefaId = NFV.criar(pid, o); });
        nfGravarProjeto(pid, { reunioes: (nfProjeto(pid).reunioes || []).concat([r]).slice(-60) }); j.fechar(); verAta(pid, r);
      });
      pe.append(ok, nfBotao('Cancelar', '', j.fechar)); j.corpo.append(el('h4', null, 'Decisões'), f, ul, l, pe);
      if (antes.length){ var hist = el('details', 'nf-atas'), hs = el('summary', null, 'Atas anteriores'); hist.appendChild(hs); antes.slice(0, 12).forEach(function(r){ var b = el('button', 'nf-an-tarefa'); b.type = 'button'; b.append(el('b', null, brAno(C.diaDe(r.em))), el('small', null, C.plural(r.decisoes.length, 'decisão', 'decisões'))); b.onclick = function(){ verAta(pid, r); }; hist.appendChild(b); }); j.corpo.appendChild(hist); }
      pintar(); j.abrir();
    });
  }
  NFAnalise.ferramenta(1, 'Reunião do projeto', 'Pauta com o que mudou, e decisões que viram tarefa', abrir);
})();
/* ===== REUNIÃO DO PROJETO - FIM ===== */
