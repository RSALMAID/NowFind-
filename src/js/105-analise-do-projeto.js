/* ===== PLANO DA PESSOA E CAMPOS DO PROJETO ===== */
var NFPlano = window.NFPlano = (function(){
  var ORDEM = { gratis: 0, equipe: 1, pro: 2 }, NOME = { equipe: 'Time', pro: 'Pro' }, valor = null, sessao = null, em = 0, pedido = null;
  function ler(){
    var t = tokenAtual(); if (!t) return Promise.resolve('gratis');
    if (sessao !== t){ valor = null; pedido = null; sessao = t; }
    if (valor && Date.now() - em < 6e5) return Promise.resolve(valor);
    if (!pedido) pedido = fetch(URL_CONTA + '/assinatura', { headers: { 'Authorization': 'Bearer ' + t } }).then(function(r){ return r.json(); })
      .then(function(j){ if (!j.ok) throw 0; valor = j.plano; em = Date.now(); return valor; })
      .catch(function(){ return valor || (usuario && usuario.plano) || 'gratis'; }).finally(function(){ pedido = null; });
    return pedido;
  }
  function tem(p){ return (ORDEM[valor] || 0) >= ORDEM[p]; }
  function abrirPlanos(){ $('btnConfigHome').click(); document.querySelector('#cfgMenu [data-painel="plano"]').click(); }
  /* com o plano certo, segue; sem ele, diz o que é e onde assinar */
  function pedir(p, oque, fn){
    ler().then(function(v){
      if ((ORDEM[v] || 0) >= ORDEM[p]) return fn();
      var j = nfJanela('Disponível no plano ' + NOME[p]), pe = el('div', 'nf-jan-pe');
      j.corpo.appendChild(el('p', null, oque));
      pe.append(nfBotao('Ver planos', 'prim', function(){ j.fechar(); abrirPlanos(); }), nfBotao('Agora não', '', j.fechar)); j.corpo.appendChild(pe); j.abrir();
    });
  }
  return { ler: ler, tem: tem, pedir: pedir };
})();
/* registro onde ficam os campos do projeto, nos três ambientes */
function nfProjeto(pid){ return pid === 'avulsas' ? null : NFV.ehLocal() ? acharProjeto(pid) : projEsp[pid] && projEsp[pid].dados; }
function nfGravarProjeto(pid, m){
  var p = nfProjeto(pid); if (!p) return;
  Object.assign(p, m); p.atualizadoEm = agora(); NFV.salvar(pid);
}
/* dois aparelhos ou duas pessoas mudando o mesmo projeto: nada se perde */
mesclarProjEsp = (function(base){
  return function(a, b){
    var r = base(a, b), c = [a.ciclo, b.ciclo].filter(Boolean).sort(function(x, y){ return String(y.em).localeCompare(String(x.em)); })[0], ig = {}, re = {};
    if (c) r.ciclo = c;
    [a.ignoradas, b.ignoradas].forEach(function(l){ Object.keys(l || {}).forEach(function(k){ if (!ig[k] || l[k].em > ig[k].em) ig[k] = l[k]; }); });
    if (Object.keys(ig).length) r.ignoradas = ig;
    (a.reunioes || []).concat(b.reunioes || []).forEach(function(x){ if (!re[x.id] || (x.em || '') > (re[x.id].em || '')) re[x.id] = x; });
    if (Object.keys(re).length) r.reunioes = Object.keys(re).map(function(k){ return re[k]; }).sort(function(x, y){ return String(x.em).localeCompare(String(y.em)); }).slice(-60);
    if (a.origemDe || b.origemDe) r.origemDe = a.origemDe || b.origemDe;
    var novo = String(a.atualizadoEm || '') >= String(b.atualizadoEm || '') ? a : b, cor = novo.cor || a.cor || b.cor; if (cor) r.cor = cor;
    return r;
  };
})(mesclarProjEsp);

/* na equipe, "Projetos" volta para a lista, como já acontecia no Pessoal e no Profissional */
document.querySelector('#app>nav').addEventListener('click', function(e){
  if (e.target.closest('button[data-view="projetos"]') && !modoLocal() && !espNaHub && projEspAberto && !ehAvulso()) fecharProjEsp();
});

/* ===== ANÁLISE DO PROJETO: como está e o que falta ===== */
var NFAnalise = window.NFAnalise = (function(){
  var C = NFCalculo, MINIMO = 5, extras = [];
  function conclusoes(ts){ return ts.map(NFEficacia.concluidaEm).filter(function(d){ return d != null; }); }
  function como(ts){ return C.comoEsta(ts, C.hojeN(), conclusoes(ts)); }
  function tarefa(pid, id){ return NFV.tarefas(pid).find(function(t){ return t.id === id; }); }
  function abrirT(pid, id){ abrirTarefaEsp(id, pid); }
  function dias(n){ return C.plural(n, 'dia', 'dias'); }

  /* ---------- faixa no alto do projeto ---------- */
  var faixa = el('div', 'nf-faixa'); faixa.id = 'nfFaixa'; faixa.hidden = true;
  var tituloProj = document.querySelector('#espProjeto .pv-topo'); tituloProj.after(faixa);
  function pintarFaixa(pid){
    var p = nfProjeto(pid), ts = NFV.tarefas(pid), aviso = p && (window.NFCiclo && NFCiclo.faixa(pid, p, ts) || window.NFFalta && NFFalta.faixa(pid));
    if (tituloProj.nextElementSibling !== faixa) tituloProj.after(faixa);
    if (abaProj === 'analise' && aviso && aviso.jaNaAnalise) aviso = null; /* a mesma frase já está na folha */
    faixa.replaceChildren(); faixa.hidden = !p || (!aviso && (ts.length < MINIMO || abaProj === 'analise')); if (faixa.hidden) return;
    var c = aviso || como(ts), tx = el('p', null, c.frase), bts = el('div', 'nf-faixa-bts');
    faixa.dataset.nivel = c.nivel; faixa.append(tx, bts);
    (aviso ? aviso.acoes : [['Analisar', function(){ mostrarAba('analise'); }]]).forEach(function(a){ if (a[0]) bts.appendChild(nfBotao(a[0], a[2] || '', a[1])); });
    if (!bts.children.length) bts.remove();
  }

  /* ---------- aba ---------- */
  var cont = el('div', 'oculto nf-analise'), grade = el('div', 'nf-an-grade'), folha = el('div', 'nf-an-folha'), area = el('div', 'nf-analise-area'); cont.id = 'aba-analise'; folha.appendChild(area); grade.appendChild(folha); cont.appendChild(grade); $('aba-painel').after(cont);
  var bt = el('button'); bt.type = 'button'; bt.dataset.aba = 'analise';
  bt.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5M8.5 11h5M11 8.5v5"/></svg>'; bt.appendChild(el('span', null, 'Análise'));
  bt.onclick = function(){ mostrarAba('analise'); };
  document.querySelector('#abasProj [data-aba="painel"]').after(bt);
  var maBase = mostrarAba, rpBase = renderProjeto;
  mostrarAba = function(a){
    cont.classList.toggle('oculto', a !== 'analise'); var r = maBase.apply(this, arguments);
    /* no celular as abas rolam de lado: a escolhida fica sempre à vista */
    var fila = $('abasProj'), b = fila.querySelector('[data-aba="' + a + '"]'); if (b) fila.scrollLeft = b.offsetLeft - (fila.clientWidth - b.offsetWidth) / 2;
    return r;
  };
  renderProjeto = function(){
    var r = rpBase.apply(this, arguments), pid = projEspAberto; if (!projEsp[pid]) return r;
    bt.hidden = pid === 'avulsas';
    if (pid === 'avulsas' && abaProj === 'analise'){ mostrarAba('quadro'); return r; }
    pintarFaixa(pid); pintarObjetivo(pid); if (abaProj === 'analise') desenhar(pid);
    return r;
  };

  /* uma folha só: o assunto fica ao lado e o conteúdo à direita; no celular, um embaixo do outro */
  function secao(titulo, texto, classe){
    var s = el('section', 'nf-an-sec ' + (classe || '')), l = el('div', 'nf-an-lado'), c = el('div', 'nf-an-cont');
    l.appendChild(el('h3', null, titulo)); if (texto) l.appendChild(el('p', null, texto)); s.append(l, c); return { s: s, lado: l, cont: c };
  }

  /* ---------- objetivo: o campo fica aqui mesmo ---------- */
  var secObj = secao('Objetivo', '', 'nf-an-obj'), objDe = null; folha.prepend(secObj.s);
  function objetivoTexto(p){ return textoDoHtml(paraHtml(p && p.objetivo).replace(/<\/?(p|div|li|ul|ol|br)\b[^>]*>/gi, ' $&')).replace(/\s+/g, ' ').trim(); }
  function objetivoSimples(p){ return !/<(?!\/?(p|div|br)\b)/i.test(String(p.objetivo || '')); }
  function campoObjetivo(pid, valor, voltar){
    var f = el('form', 'nf-obj-campo'), l = el('label'), x = el('textarea'), pe = el('div', 'nf-obj-pe'), ok = nfBotao('Guardar objetivo', 'prim'); ok.type = 'submit';
    x.rows = 2; x.maxLength = 1500; x.value = valor; x.placeholder = 'Ex.: loja reformada e aberta até 10 de março'; l.append(el('span', null, 'O que precisa estar pronto para você dizer que acabou?'), x); pe.appendChild(ok); if (voltar) pe.appendChild(nfBotao('Cancelar', 'nf-bt-leve', voltar));
    f.onsubmit = function(e){ e.preventDefault(); var v = x.value.trim(); if (!v && !valor){ x.focus(); return; } nfGravarProjeto(pid, { objetivo: textoSimples(v) }); objDe = null; desenharObjetivo(pid); pintarObjetivo(pid); };
    f.append(l, pe); return f;
  }
  function desenharObjetivo(pid){
    var p = nfProjeto(pid), chave = pid + '|' + (p.objetivo || ''); if (objDe === chave) return; /* sem mudança, o que está sendo escrito fica como está */
    objDe = chave; var c = secObj.cont; c.replaceChildren();
    if (!objetivoTexto(p)) return c.appendChild(campoObjetivo(pid, ''));
    var tx = el('div', 'nf-obj-texto desc-html'); tx.innerHTML = limparHtml(paraHtml(p.objetivo));
    c.append(tx, nfBotao('Mudar objetivo', 'nf-bt-leve', function(){
      if (!objetivoSimples(p)) return mostrarAba('detalhes'); /* texto com formatação continua no editor completo */
      var f = campoObjetivo(pid, tx.innerText.trim(), function(){ objDe = null; desenharObjetivo(pid); }); c.replaceChildren(f); f.querySelector('textarea').focus();
    }));
  }
  /* e aparece embaixo do nome do projeto, em qualquer aba */
  var objTopo = el('button', 'pv-objetivo'); objTopo.type = 'button'; objTopo.hidden = true; $('projTitulo').after(objTopo);
  objTopo.onclick = function(){ mostrarAba('analise'); secObj.s.scrollIntoView({ block: 'center' }); };
  function pintarObjetivo(pid){ var t = pid === 'avulsas' ? '' : objetivoTexto(nfProjeto(pid)); objTopo.hidden = !t; if (objTopo.textContent !== t){ objTopo.textContent = t; objTopo.title = t; } }

  /* régua: um bloco por tarefa. Pronta, atrasada, em andamento e a fazer, nessa ordem */
  function regua(ts){
    var h = C.hojeN(), g = [['feita', 'pronta', 'prontas'], ['tarde', 'atrasada', 'atrasadas'], ['anda', 'em andamento', 'em andamento'], ['abre', 'a fazer', 'a fazer']], n = { feita: 0, tarde: 0, anda: 0, abre: 0 }, box = el('div', 'nf-regua'), l = el('div', 'nf-regua-blocos'), leg = el('p');
    ts.forEach(function(t){ n[C.feita(t) ? 'feita' : C.fim(t) != null && C.fim(t) < h ? 'tarde' : t.status === 'andamento' ? 'anda' : 'abre']++; });
    var k = Math.min(1, 60 / (ts.length || 1)); g.forEach(function(x){ var q = n[x[0]]; if (!q) return; for (var i = Math.max(1, Math.round(q * k)); i > 0; i--) l.appendChild(el('i', 'nf-r-' + x[0])); var s = el('span', 'nf-r-' + x[0]); s.append(el('b', null, String(q)), ' ' + x[q === 1 ? 1 : 2]); leg.appendChild(s); });
    l.setAttribute('aria-hidden', 'true'); box.append(l, leg); return box;
  }
  function fato(rotulo, valor, nota){ var d = el('div', 'nf-an-fato'); d.append(el('span', null, rotulo), el('strong', null, valor)); if (nota) d.appendChild(el('small', null, nota)); return d; }
  function linkTarefa(pid, t, nota){ var b = el('button', 'nf-an-tarefa'); b.type = 'button'; b.append(el('b', null, t.texto || 'Tarefa sem título'), el('small', null, nota)); b.onclick = function(){ abrirT(pid, t.id); }; return b; }

  function desenharComo(pid, ts){
    var sec = secao('Como está', '', 'nf-an-como'), s = sec.cont; area.appendChild(sec.s);
    if (ts.length < MINIMO){ s.appendChild(el('p', null, ts.length ? 'Com ' + MINIMO + ' tarefas o app já consegue dizer como o projeto está. Faltam ' + (MINIMO - ts.length) + '.' : 'Crie as tarefas do projeto para ver como ele está.')); return; }
    var c = como(ts), h = C.hojeN(), g = el('div', 'nf-an-fatos'), frase = el('p', 'nf-an-frase', c.frase); s.append(frase, regua(ts));
    if (c.nivel === 'pronto' && NFCiclo.estado(nfProjeto(pid)) === 'ativo') s.appendChild(nfBotao('Encerrar projeto', 'prim', function(){ NFCiclo.encerrar(pid); }));
    if (c.fimPlano != null) g.appendChild(fato('Último prazo do plano', C.br(c.fimPlano), c.semPrazo ? 'sem contar ' + C.plural(c.semPrazo, 'tarefa sem prazo', 'tarefas sem prazo') : ''));
    if (c.fimCadeia != null && c.fimPlano != null && c.fimCadeia !== c.fimPlano){ var d = c.fimCadeia - c.fimPlano; g.appendChild(fato('Seguindo a ordem das tarefas', C.br(c.fimCadeia), dias(Math.abs(d)) + (d > 0 ? ' depois' : ' antes') + ' do último prazo')); }
    if (c.fimRitmo != null) g.appendChild(fato('No ritmo das últimas 4 semanas', C.br(c.fimRitmo), 'cerca de ' + String(Math.round(c.porSemana * 10) / 10).replace('.', ',') + ' por semana'));
    if (g.children.length) s.appendChild(g);
    var l = el('div', 'nf-an-listas');
    var atr = c.atrasadas, d1 = c.destrava && c.destrava.tarefa, atrasoD = d1 && atr.indexOf(d1) >= 0;
    if (d1){ var q = el('div'); q.append(el('h4', null, 'Comece por esta'), linkTarefa(pid, d1, (c.destrava.libera === 1 ? '1 tarefa espera por ela' : c.destrava.libera + ' tarefas esperam por ela') + (atrasoD ? ', atrasada há ' + dias(h - C.fim(d1)) : ''))); l.appendChild(q); if (atrasoD) atr = atr.filter(function(t){ return t !== d1; }); }
    if (atr.length){
      var a = el('div'); a.appendChild(el('h4', null, atrasoD ? 'Outras atrasadas' : 'Atrasadas'));
      atr.slice(0, 3).forEach(function(t){ a.appendChild(linkTarefa(pid, t, 'há ' + dias(h - C.fim(t)))); });
      if (atr.length > 3) a.appendChild(nfBotao('Ver todas as ' + c.atrasadas.length, 'nf-bt-leve', function(){ verTarefas(pid, 'Atrasadas', c.atrasadas); }));
      l.appendChild(a);
    }
    if (l.children.length) s.appendChild(l);
  }
  function verTarefas(pid, titulo, ts){
    var j = nfJanela(titulo); ts.forEach(function(t){ var b = linkTarefa(pid, t, C.fim(t) == null ? 'sem prazo' : 'prazo ' + C.br(C.fim(t))); b.addEventListener('click', j.fechar); j.corpo.appendChild(b); }); j.abrir();
  }

  /* ---------- o que falta ----------
     cada ponto: {id, texto, porque, grupo: 'cego' | 'visto' | 'tarefa', nota, acoes: [[rótulo, fn]]} */
  var FAZER = {
    ordem: ['Ligar as tarefas', function(){ mostrarAba('linha'); }],
    conferir: ['Criar tarefa', function(pid, r){ criarTarefa(pid, 'Conferir e aprovar antes de entregar'); }]
  };
  function doPlano(pid, ts){
    var p = nfProjeto(pid), ig = p.ignoradas || {};
    return C.lacunas({ objetivo: p.objetivo }, ts, C.hojeN(), !NFV.ehLocal()).filter(function(r){ return r.id !== 'objetivo'; }).map(function(r){
      var f = FAZER[r.id];
      return { id: 'plano:' + r.id, texto: r.texto, porque: r.porque, grupo: 'cego', nota: '', fora: !!(ig[r.id] && ig[r.id].fora),
        acoes: [f ? [f[0], function(){ f[1](pid, r); }] : ['Ver tarefas', function(){ verTarefas(pid, r.texto, r.alvos.map(function(i){ return tarefa(pid, i); }).filter(Boolean)); }],
          ['Não se aplica', function(){ ignorar(pid, r.id, true); }]], volta: function(){ ignorar(pid, r.id, false); } };
    });
  }
  function ignorar(pid, regra, fora){ var p = nfProjeto(pid), l = Object.assign({}, p.ignoradas); l[regra] = { fora: fora, em: agora() }; nfGravarProjeto(pid, { ignoradas: l }); }
  function criarTarefa(pid, texto, depois){
    var j = nfJanela('Criar tarefa'), a = el('label', 'nf-campo'), i = el('input'), b = el('label', 'nf-campo'), d = el('input'), pe = el('div', 'nf-jan-pe');
    i.type = 'text'; i.maxLength = 200; i.value = texto; d.type = 'date'; a.append(el('span', null, 'O que precisa ser feito'), i); b.append(el('span', null, 'Prazo'), d);
    pe.append(nfBotao('Criar tarefa', 'prim', function(){
      var tx = i.value.trim(); if (!tx){ i.focus(); return; } j.fechar();
      var id = NFV.criar(pid, { texto: tx, prazo: prazoValido(d.value) ? d.value : null }); if (depois) depois(id);
      nfAviso('Tarefa criada.', [['Abrir', function(){ abrirT(pid, id); }]]);
    }), nfBotao('Cancelar', '', j.fechar)); j.corpo.append(a, b, pe); j.abrir(); i.select();
  }

  /* Projetos pessoais e profissionais guardam os pontos no próprio projeto. */
  function meus(pid){ var p = NFV.ehLocal() && nfProjeto(pid); return p && p.falta && p.falta.itens || []; }
  function gravarMeus(pid, fn){ var l = meus(pid).map(function(x){ return Object.assign({}, x); }); l = fn(l) || l; nfGravarProjeto(pid, { falta: { itens: l.slice(-80) } }); }
  function mudarMeu(pid, id, m){ gravarMeus(pid, function(l){ l.forEach(function(x){ if (x.id === id) Object.assign(x, m, { em: agora() }); }); }); }
  function parecida(ts, texto){ var m = null; ts.forEach(function(t){ var s = C.parecidas(texto, t.texto); if (s >= .5 && (!m || s > m.s)) m = { s: s, t: t }; }); return m && m.t; }
  /* ações comuns a qualquer ponto que não venha das regras do plano */
  function acoesPonto(pid, x, ts, mudar){
    var t = x.estado === 'tarefa' && ts.find(function(y){ return y.id === x.tarefaId; });
    if (t) return { grupo: 'tarefa', nota: t.texto === x.texto || t.texto === x.tarefa ? (C.feita(t) ? 'Já feita' : C.fim(t) == null ? 'Sem prazo' : 'Prazo ' + C.br(C.fim(t))) : (C.feita(t) ? 'Já feita: ' : 'Cuida disso: ') + t.texto, acoes: [['Abrir', function(){ abrirT(pid, t.id); }], ['Não é essa', function(){ mudar({ estado: 'aberto', tarefaId: null, naoEh: t.id }); }]] };
    var cego = x.estado === 'visto' ? false : x.cego, s = !cego && parecida(ts, x.texto), acoes = [];
    if (s && x.naoEh !== s.id) acoes.push(['“' + (s.texto.length > 34 ? s.texto.slice(0, 32) + '…' : s.texto) + '” já cuida', function(){ mudar({ estado: 'tarefa', tarefaId: s.id }); }]);
    acoes.push(['Criar tarefa', function(){ criarTarefa(pid, x.tarefa || x.texto, function(id){ mudar({ estado: 'tarefa', tarefaId: id }); }); }]);
    if (cego) acoes.push(['Já sabíamos', function(){ mudar({ estado: 'visto' }); }]);
    acoes.push(['Não se aplica', function(){ mudar({ estado: 'fora' }); }]);
    return { grupo: cego ? 'cego' : 'visto', nota: x.nota || '', acoes: acoes };
  }
  function pontosMeus(pid, ts){
    return meus(pid).map(function(x){
      var y = Object.assign({}, x, { cego: x.origem === 'ia', nota: x.origem === 'ia' ? 'sugestão da IA' : '' }), mudar = function(m){ mudarMeu(pid, x.id, m); };
      return Object.assign({ id: x.id, texto: x.texto, porque: x.porque, fora: x.estado === 'fora', volta: function(){ mudar({ estado: 'aberto' }); } }, acoesPonto(pid, y, ts, mudar));
    });
  }
  function imaginar(pid, ts, salvar, opc){
    opc = opc || {};
    var fimP = C.projetar(ts, C.hojeN()).fim, j = nfJanela('E se der errado?'), l = el('label', 'nf-campo'), x = el('textarea'), pe = el('div', 'nf-jan-pe'); x.rows = 6; x.maxLength = 3000; x.value = opc.valor || ''; x.placeholder = 'O fornecedor atrasou\nNinguém pediu a autorização\nA pessoa que sabia fazer saiu de férias';
    j.corpo.append(el('p', null, 'Imagine que ' + (fimP == null ? 'o prazo chegou' : 'é ' + C.br(fimP)) + ' e “' + NFV.nomeProjeto(pid) + '” deu errado. O que aconteceu?'));
    if (opc.aviso) j.corpo.appendChild(el('p', 'nf-an-nota', opc.aviso));
    l.append(el('span', null, 'Um motivo por linha'), x); j.corpo.appendChild(l);
    var ok = nfBotao(opc.botao || 'Guardar', 'prim', function(){
      var itens = x.value.split('\n').map(function(s){ return s.replace(/^[\s\-•*\d.)]+/, '').trim().slice(0, 200); }).filter(function(s, i, a){ return s.length > 2 && a.indexOf(s) === i; }).slice(0, 20);
      if (!itens.length){ x.focus(); return; } salvar(itens, j, ok);
    });
    pe.append(ok, nfBotao('Cancelar', '', j.fechar)); j.corpo.appendChild(pe); j.abrir(); x.focus();
  }

  var GRUPOS = [['cego', 'Pontos cegos'], ['visto', 'Visto, sem ninguém cuidando'], ['tarefa', 'Já tem tarefa']], verFora = {};
  function linhaPonto(x){
    var li = el('li', 'nf-ponto'), tx = el('div', 'nf-ponto-tx'), a = el('div', 'nf-ponto-acoes'); tx.appendChild(el('b', null, x.texto)); if (x.porque) tx.appendChild(el('p', null, x.porque)); if (x.nota) tx.appendChild(el('small', null, x.nota));
    (x.fora ? [['Voltar para a lista', x.volta]] : x.acoes).forEach(function(b, i){ a.appendChild(nfBotao(b[0], i ? 'nf-bt-leve' : '', b[1])); }); li.append(tx, a); return li;
  }
  function desenharFalta(pid, ts){
    var sec = secao('O que falta', 'Possíveis lacunas, para resolver antes que virem problema.', 'nf-an-falta'), pontos = doPlano(pid, ts).concat(pontosMeus(pid, ts)), aberto = ts.some(function(t){ return !C.feita(t); }), fora;
    sec.acoes = el('div', 'nf-an-acoes'); sec.lado.appendChild(sec.acoes); area.appendChild(sec.s);
    if (NFV.ehLocal() && (aberto || !ts.length)) sec.acoes.appendChild(nfBotao('O que pode dar errado?', 'prim', function(){
      imaginar(pid, ts, function(itens, j){ j.fechar(); gravarMeus(pid, function(l){ var ja = l.map(function(y){ return y.texto; }); return l.concat(itens.filter(function(i){ return ja.indexOf(i) < 0; }).map(function(i){ return { id: novoId('f'), texto: i, origem: 'voce', estado: 'aberto', em: agora() }; })); }); });
    }));
    extras.forEach(function(f){ pontos = f(pid, ts, sec, pontos, aberto) || pontos; });
    fora = pontos.filter(function(x){ return x.fora; }); pontos = pontos.filter(function(x){ return !x.fora; });
    GRUPOS.forEach(function(d){
      var l = pontos.filter(function(x){ return x.grupo === d[0]; }); if (!l.length) return;
      var c = el('div', 'nf-grupo'), h = el('h4', null, d[1]), ul = el('ul'); c.dataset.grupo = d[0]; h.appendChild(el('span', null, d[0] === 'cego' ? NFV.ehLocal() ? 'o que o plano não mostra' : 'o que o plano não mostra ou só uma pessoa viu' : d[0] === 'visto' ? 'já se sabe, mas não há tarefa' : 'alguém está cuidando'));
      l.forEach(function(x){ ul.appendChild(linhaPonto(x)); }); c.append(h, ul); sec.cont.appendChild(c);
    });
    if (!pontos.length) sec.cont.appendChild(el('p', 'nf-an-vazio', !ts.length ? 'As lacunas aparecem conforme o plano ganha tarefas.' : aberto ? 'Nada faltando à primeira vista.' : 'Todas as tarefas estão prontas. Se algo ficou de fora, crie a tarefa antes de encerrar.'));
    if (fora.length){
      sec.cont.appendChild(nfBotao((verFora[pid] ? 'Esconder ' : 'Ver ') + C.plural(fora.length, 'ponto que não se aplica', 'pontos que não se aplicam'), 'nf-bt-leve nf-ver-fora', function(){ verFora[pid] = !verFora[pid]; desenhar(pid); }));
      if (verFora[pid]){ var uf = el('ul', 'nf-fora-lista'); fora.forEach(function(x){ uf.appendChild(linhaPonto(x)); }); sec.cont.appendChild(uf); }
    }
  }
  /* ---------- outras ferramentas: a SWOT saiu do topo do projeto e mora aqui ---------- */
  var swot = $('swotProjeto'), ferr = el('section', 'nf-an-ferr'), lista = el('div', 'nf-ferr-lista'); ferr.append(el('h3', null, 'Mais deste projeto'), lista); grade.appendChild(ferr);
  function vestir(b, nome, texto){ b.className = 'nf-ferr'; b.type = 'button'; b.replaceChildren(el('b', null, nome), el('small', null, texto)); return b; }
  /* ordem: o que se usa mais fica em cima */
  function por(ordem, b){ b.dataset.ordem = ordem; lista.insertBefore(b, [].find.call(lista.children, function(x){ return +x.dataset.ordem > ordem; }) || null); }
  function ferramenta(ordem, nome, texto, fn, classe){ var b = vestir(el('button'), nome, texto); if (classe) b.classList.add(classe); b.onclick = fn; por(ordem, b); }
  por(3, vestir(swot, 'SWOT', 'Forças, fraquezas, oportunidades e ameaças'));

  function desenhar(pid){
    var ts = NFV.tarefas(pid), alt = area.offsetHeight; area.style.minHeight = alt + 'px'; area.replaceChildren();
    desenharObjetivo(pid); desenharComo(pid, ts); desenharFalta(pid, ts); area.style.minHeight = '';
  }
  return { como: como, conclusoes: conclusoes, extras: extras, ferramenta: ferramenta, regua: regua, imaginar: imaginar, acoesPonto: acoesPonto, criarTarefa: criarTarefa, gravarMeus: gravarMeus, meus: meus, desenhar: function(){ if (abaProj === 'analise' && projEsp[projEspAberto]) desenhar(projEspAberto); }, pintarFaixa: function(){ if (projEsp[projEspAberto]) pintarFaixa(projEspAberto); }, verTarefas: verTarefas, MINIMO: MINIMO };
})();
/* ===== ANÁLISE DO PROJETO - FIM ===== */
