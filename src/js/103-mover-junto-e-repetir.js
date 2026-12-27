/* ===== JANELA E AVISO USADOS PELAS TELAS DO PLANO ===== */
/* Janela nativa: prende o foco, fecha com Esc e devolve o foco a quem abriu. */
function nfJanela(titulo, classe){
  var d = document.createElement('dialog'), topo = el('div', 'nf-dialog-head'), corpo = el('div', 'nf-jan-corpo'), x = el('button', null, '×');
  var id = 'nfJan' + Math.random().toString(36).slice(2, 8), volta = document.activeElement;
  d.className = 'nf-jan ' + (classe || ''); d.setAttribute('aria-labelledby', id);
  var t = el('strong', null, titulo); t.id = id; t.tabIndex = -1; x.type = 'button'; x.setAttribute('aria-label', 'Fechar');
  topo.append(t, x); d.append(topo, corpo); document.body.appendChild(d);
  x.onclick = function(){ d.close(); };
  d.addEventListener('click', function(e){ if (e.target === d) d.close(); });
  d.addEventListener('close', function(){ d.remove(); if (volta && volta.isConnected) volta.focus({ preventScroll: true }); if (r.aoFechar) r.aoFechar(); });
  var r = { d: d, corpo: corpo, titulo: t, fechar: function(){ if (d.open) d.close(); }, abrir: function(){ d.showModal(); t.focus({ preventScroll: true }); return r; } };
  return r;
}
function nfBotao(rotulo, classe, fn){ var b = el('button', 'nf-bt ' + (classe || ''), rotulo); b.type = 'button'; if (fn) b.onclick = fn; return b; }
/* ===== AVISOS NO RODAPÉ =====
   nfAviso tem ações, como Desfazer; toast só informa. Ficam empilhados no mesmo lugar, um não cobre o outro,
   e aparecem por cima da janela que estiver aberta. */
function nfOndeAvisar(){ return [].slice.call(document.querySelectorAll('dialog[open]')).pop() || document.body; }
function nfRecado(id, classe){
  var c = $('nfRecados'), onde = nfOndeAvisar(), a = $(id);
  if (!c){ c = el('div', 'nf-recados'); c.id = 'nfRecados'; }
  if (c.parentNode !== onde) onde.appendChild(c);
  if (!a){ a = el('div'); a.id = id; c.appendChild(a); }
  a.className = 'nf-aviso ' + (classe || ''); a.hidden = false;
  return a;
}
/* ao fechar uma janela, o que estava avisando nela volta para a tela */
document.addEventListener('close', function(e){
  if (e.target.tagName === 'DIALOG') e.target.querySelectorAll('#nfRecados,#homeLembretes').forEach(function(x){ nfOndeAvisar().appendChild(x); });
}, true);
var nfAvisoTempo = null;
/* tempo em milissegundos; 0 fica até a pessoa escolher */
function nfAviso(texto, acoes, tempo){
  var a = nfRecado('nfAviso'); a.setAttribute('role', 'status');
  a.replaceChildren(el('span', null, texto));
  (acoes || []).forEach(function(x){ a.appendChild(nfBotao(x[0], '', function(){ a.hidden = true; x[1](); })); });
  clearTimeout(nfAvisoTempo); if (tempo !== 0) nfAvisoTempo = setTimeout(function(){ a.hidden = true; }, tempo || (acoes && acoes.length ? 9000 : 4500));
}

/* ===== MOVER JUNTO: quem depende de uma tarefa anda com ela, depois de perguntar ===== */
var NFJunto = window.NFJunto = (function(){
  var PREF = 'nowfind_mover_junto', aplicando = false;
  function sempre(v){ try { if (v === undefined) return localStorage.getItem(PREF) === 'sempre'; if (v) localStorage.setItem(PREF, 'sempre'); else localStorage.removeItem(PREF); } catch(e){} return !!v; }
  function lista(c){
    if (!c.local) return projEsp[c.pid] && espacoAtual === c.esp ? projEsp[c.pid].dados.tarefas : [];
    return nfDadosParaSalvar().itens.filter(function(i){ return (i.tipo || 'pessoal') === c.tipo && (i.projetoId || null) === c.pid && STATUS_ESP.some(function(s){ return s[0] === i.status; }); });
  }
  function foto(c){ var f = {}; lista(c).forEach(function(t){ f[t.id] = { inicio: t.inicio, prazo: t.prazo }; }); return { c: c, f: f }; }
  function gravar(c, porId, motivo){
    var mexeu = false, quando = agora();
    lista(c).forEach(function(t){
      var m = porId[t.id], de = NFDatas.par(t); if (!m) return;
      Object.keys(m).forEach(function(k){ if (k === 'prazo') nfGuardarPrazo(t, m.prazo); t[k] = m[k]; }); NFDatas.registrar(t, de, motivo); t.atualizadoEm = quando; mexeu = true;
    });
    if (!mexeu) return;
    aplicando = true;
    try { if (c.local){ salvarDados(); renderizar(); } else { renderEsp(); gravarProjEsp(c.pid); } } finally { aplicando = false; }
  }
  function aplicar(c, r, automatico){
    var ida = {}, volta = {}; r.mudancas.forEach(function(m){ ida[m.id] = m.para; volta[m.id] = m.de; });
    var q = lista(c).find(function(t){ return t.id === r.culpadas[0]; }), por = NFDatas.ultimo(q);
    gravar(c, ida, q ? 'Acompanhou “' + q.texto + '”' + (por ? ': ' + por : '') : 'Acompanhou uma tarefa de que depende');
    var acoes = [['Desfazer', function(){
      var atuais = {}; lista(c).forEach(function(t){ atuais[t.id] = t; });
      Object.keys(volta).forEach(function(id){ if (!atuais[id] || (atuais[id].prazo || null) !== (ida[id].prazo || volta[id].prazo)) delete volta[id]; });
      gravar(c, volta, false);
    }]];
    if (automatico) acoes.push(['Voltar a perguntar', function(){ sempre(false); }]);
    nfAviso(NFCalculo.plural(r.mudancas.length, 'tarefa foi junto.', 'tarefas foram junto.'), acoes);
  }
  function perguntar(c, r){
    var n = r.mudancas.length, vai = r.empurra, j = nfJanela(vai ? 'Mover junto?' : 'Adiantar junto?', 'nf-junto'), nomes = {};
    lista(c).forEach(function(t){ nomes[t.id] = t; });
    var q = r.culpadas.length === 1 && nomes[r.culpadas[0]];
    j.corpo.appendChild(el('p', null, (q ? '“' + q.texto + '” agora termina em ' + NFCalculo.br(NFCalculo.fim(q)) + '. ' : 'As datas mudaram. ') + (vai ? (n === 1 ? 'Esta tarefa depende disso e começaria antes da hora:' : 'Estas ' + n + ' dependem disso e começariam antes da hora:') : (n === 1 ? 'Esta vinha logo depois e já pode começar antes:' : 'Estas ' + n + ' vinham logo depois e já podem começar antes:'))));
    var ul = el('ul', 'nf-junto-lista');
    r.mudancas.slice(0, 6).forEach(function(m){
      var li = el('li'), k = m.para.prazo ? 'prazo' : 'inicio', s = el('span', 'nf-junto-datas');
      s.append(el('s', null, NFCalculo.br(NFCalculo.num(m.de[k]))), document.createTextNode(' → '), el('b', null, NFCalculo.br(NFCalculo.num(m.para[k]))));
      s.setAttribute('aria-label', 'de ' + NFCalculo.br(NFCalculo.num(m.de[k])) + ' para ' + NFCalculo.br(NFCalculo.num(m.para[k])));
      li.append(el('span', null, m.texto || 'Tarefa sem título'), s); ul.appendChild(li);
    });
    if (n > 6) ul.appendChild(el('li', null, 'e mais ' + (n - 6)));
    j.corpo.appendChild(ul);
    if (c.pid && c.pid !== 'avulsas' && r.fimDepois != null) j.corpo.appendChild(el('p', 'nf-junto-fim', r.fimAntes === r.fimDepois ? 'O fim do projeto continua em ' + NFCalculo.br(r.fimDepois) + '.' : 'O fim do projeto passa de ' + NFCalculo.br(r.fimAntes) + ' para ' + NFCalculo.br(r.fimDepois) + '.'));
    var ck = el('input'), lab = el('label', 'nf-junto-sempre'); ck.type = 'checkbox'; lab.append(ck, el('span', null, 'Da próxima vez, mover sem perguntar')); j.corpo.appendChild(lab);
    var pe = el('div', 'nf-jan-pe');
    pe.append(nfBotao(vai ? 'Mover junto' : 'Adiantar junto', 'prim', function(){ if (ck.checked) sempre(true); j.fechar(); aplicar(c, r); }), nfBotao('Deixar como está', '', j.fechar));
    j.corpo.appendChild(pe); j.abrir();
  }
  /* compara com a foto tirada antes da edição */
  function conferir(antes){
    if (!antes || aplicando) return;
    var r = NFCalculo.mover(lista(antes.c), antes.f, NFCalculo.hojeN());
    if (!r.mudancas.length) return;
    if (sempre()) aplicar(antes.c, r, true); else perguntar(antes.c, r);
  }
  function doProjeto(pid){ return NFV.ehLocal() ? { local: true, tipo: ambiente, pid: pid === 'avulsas' ? null : pid } : { local: false, esp: espacoAtual, pid: pid }; }
  function doItem(i){ return { local: true, tipo: i.tipo || 'pessoal', pid: i.projetoId || null }; }
  var base = NFV.editar;
  NFV.editar = function(pid, ids, m, semRender){
    var antes = aplicando ? null : foto(doProjeto(pid)), r = base.apply(this, arguments);
    conferir(antes); return r;
  };
  return { projeto: function(pid){ return foto(doProjeto(pid)); }, item: function(i){ return i ? foto(doItem(i)) : null; }, conferir: conferir };
})();
/* Guarda o primeiro prazo combinado, para comparar o planejado com o real no fim do projeto. */
function nfGuardarPrazo(t, novo){
  if (t.prazo0 || !NFCalculo.num(t.prazo) || t.prazo === novo || NFCalculo.diaDe(t.criadoEm) >= NFCalculo.hojeN()) return;
  t.prazo0 = t.prazo;
}

/* ===== TAREFA QUE SE REPETE: ao concluir, nasce a próxima ===== */
function nfAbrirRepete(prefixo, t){
  var s = $(prefixo + 'Repete'); if (!s) return;
  if (!s.options.length) NFCalculo.REPETE.forEach(function(r){ s.add(new Option(r[1], r[0])); });
  s.value = t && NFCalculo.nomeRepete(t.repete) ? t.repete : '';
}
/* devolve o prazo a usar: repetição sem data começa hoje */
function nfSalvarRepete(prefixo, t){
  var v = $(prefixo + 'Repete') ? $(prefixo + 'Repete').value : '';
  if (!v){ delete t.repete; delete t.repeteDia; return; }
  if (!prazoValido(t.prazo)) t.prazo = NFCalculo.iso(NFCalculo.hojeN());
  if (v !== t.repete || !t.repeteDia) t.repeteDia = +t.prazo.slice(8, 10);
  t.repete = v;
}
(function(){
  function seguir(lista, novo, tirar, ocupado){
    lista.slice().forEach(function(t){
      if (!t || !t.repete) return;
      var feita = NFCalculo.feita(t), prox = t.repetiu && lista.find(function(x){ return x.id === t.repetiu; });
      if (feita && !t.repetiu){
        var n = NFCalculo.repetir(t, NFCalculo.hojeN(), agora()); if (!n) return;
        if (ocupado(n.id)) n.id = novoId('t');
        t.repetiu = n.id;
        if (lista.some(function(x){ return x.id === n.id; })) return;
        novo(n);
        setTimeout(function(){ toast('Feito. A próxima ficou para ' + NFCalculo.br(NFCalculo.num(n.prazo)) + '.'); }, 60);
      } else if (!feita && t.repetiu){
        /* reaberta: a próxima só sai se ninguém mexeu nela */
        if (prox && prox.status === 'afazer' && prox.atualizadoEm === prox.criadoEm) tirar(prox);
        delete t.repetiu;
      }
    });
  }
  var sd = salvarDados;
  salvarDados = function(){
    try { seguir(dados.itens || [], function(n){ dados.itens.unshift(n); }, function(p){ dados.itens = dados.itens.filter(function(x){ return x !== p; }); }, function(){ return false; }); } catch(e){ console.error('Repetição', e); }
    return sd.apply(this, arguments);
  };
  var gp = gravarProjEsp;
  gravarProjEsp = function(id){
    var d = !modoLocal() && projEsp[id] && projEsp[id].dados;
    if (d) try {
      seguir(d.tarefas, function(n){ d.tarefas.push(n); }, function(p){ d.tarefas = d.tarefas.filter(function(x){ return x !== p; }); (d.removidas = d.removidas || []).push(p.id); }, function(i){ return (d.removidas || []).indexOf(i) >= 0; });
      renderEsp();
    } catch(e){ console.error('Repetição', e); }
    return gp.apply(this, arguments);
  };
})();
/* ===== MOVER JUNTO E REPETIR - FIM ===== */
