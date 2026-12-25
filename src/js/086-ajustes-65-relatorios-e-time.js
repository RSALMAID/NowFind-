/* AJUSTES 65 - tela de Relatórios (todos os ambientes) e tela do Time (Espaços) */
(function(){
  var modo = 'relatorios';
  var view = null, nomeMenu = { relatorios: 'Relatórios', time: 'Time' };
  var ICONE = {
    relatorios: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
    time: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17.5" cy="9" r="2.4"/><path d="M17 14.3c2.5.2 4.5 2.2 4.5 4.7"/></svg>'
  };

  function ambAtual(){ return (typeof ambiente !== 'undefined' && ambiente) ? ambiente : 'pessoal'; }
  function feita(t){ return t.status === 'realizado' || t.status === 'validado'; }
  function quando(t){ return new Date(t.concluidoEm || t.atualizadoEm || t.criadoEm || 0).getTime(); }

  /* junta as tarefas do ambiente aberto */
  function coletar(){
    var amb = ambAtual(), tarefas = [], projetos = [];
    if (amb === 'compartilhado'){
      Object.keys(projEsp || {}).forEach(function(id){
        var reg = projEsp[id]; if (!reg || !reg.dados) return;
        var nome = nomeProj(id, reg.dados), lista = reg.dados.tarefas || [];
        if (reg.dados.ciclo && reg.dados.ciclo.estado !== 'ativo') lista = lista.filter(feita);
        projetos.push({ nome: nome, tarefas: lista });
        lista.forEach(function(t){ tarefas.push({ t: t, projeto: nome, resp: t.responsaveis || [], texto: t.titulo || t.texto || t.nome || 'Tarefa' }); });
      });
    } else {
      var ps = (dados.projetos || []).filter(function(p){ return !p.tipo || p.tipo === amb; });
      var ids = {}; ps.forEach(function(p){ ids[p.id] = p; });
      var its = nfSoAtivas(dados.itens || []).filter(function(i){ return i.status !== 'entrada' && i.status !== 'conhecimento' && (!i.tipo || i.tipo === amb); });
      ps.forEach(function(p){ projetos.push({ nome: p.nome, tarefas: its.filter(function(i){ return i.projetoId === p.id; }) }); });
      its.forEach(function(i){ tarefas.push({ t: i, projeto: ids[i.projetoId] ? ids[i.projetoId].nome : 'Sem projeto', resp: [], texto: i.texto }); });
    }
    return { tarefas: tarefas, projetos: projetos, amb: amb };
  }

  function card(titulo, nota){
    var c = el('section', 'nf-card');
    c.appendChild(el('h3', null, titulo));
    if (nota) c.appendChild(el('span', 'nf-card-nota', nota));
    return c;
  }
  function kpi(valor, rot, cor){
    var k = el('div', 'rel-kpi');
    if (cor) k.style.setProperty('--c', cor);
    k.appendChild(el('strong', null, String(valor)));
    k.appendChild(el('span', null, rot));
    return k;
  }
  function barraH(rot, n, max, cor){
    var l = el('div', 'rel-linha');
    l.appendChild(el('span', 'rel-rot', rot));
    var tr = el('div', 'rel-trilho'), b = el('i');
    b.style.width = (max ? Math.max(n ? 4 : 0, Math.round(n * 100 / max)) : 0) + '%';
    if (cor) b.style.background = cor;
    tr.appendChild(b);
    l.appendChild(tr);
    l.appendChild(el('b', 'rel-n', String(n)));
    return l;
  }

  function secaoTime(raiz, d){
    var membros = (typeof espMembros !== 'undefined' ? espMembros : []) || [];
    var c = card('Carga do Time', membros.length + (membros.length === 1 ? ' pessoa' : ' pessoas'));
    if (!membros.length){
      c.appendChild(el('p', 'dica', 'Abra um Espaço para ver as pessoas do Time e a carga de cada uma.'));
      raiz.appendChild(c); return;
    }
    var hoje = homeDataLocalISO(new Date());
    var linhas = membros.map(function(m){
      var minhas = d.tarefas.filter(function(x){ return x.resp.indexOf(m.id) >= 0; });
      var abertas = minhas.filter(function(x){ return !feita(x.t); }).length;
      var feitas = minhas.length - abertas;
      var atras = minhas.filter(function(x){ return !feita(x.t) && prazoEhData(x.t.prazo) && x.t.prazo < hoje; }).length;
      return { m: m, abertas: abertas, feitas: feitas, atras: atras };
    });
    var max = Math.max.apply(null, linhas.map(function(x){ return x.abertas + x.feitas; }).concat([1]));
    linhas.forEach(function(x){
      var l = el('div', 'time-linha');
      var av = el('span', 'time-av', inicial(x.m.nome)); l.appendChild(av);
      var meio = el('div', 'time-meio');
      meio.appendChild(el('b', null, x.m.nome + (x.m.id === meuId() ? ' (eu)' : '')));
      var tr = el('div', 'time-barra');
      var a = el('i', 'ab'), f = el('i', 'ok');
      a.style.width = Math.round(x.abertas * 100 / max) + '%';
      f.style.width = Math.round(x.feitas * 100 / max) + '%';
      tr.appendChild(a); tr.appendChild(f);
      meio.appendChild(tr);
      l.appendChild(meio);
      var n = el('div', 'time-n');
      n.appendChild(el('span', null, x.abertas + ' abertas · ' + x.feitas + ' feitas'));
      if (x.atras) n.appendChild(el('em', null, x.atras + (x.atras === 1 ? ' atrasada' : ' atrasadas')));
      l.appendChild(n);
      c.appendChild(l);
    });
    raiz.appendChild(c);
  }

  function renderizarRelatorio(){
    if (!view) return;
    view.innerHTML = '';
    var d = coletar();
    var nomeAmb = { pessoal: 'Pessoal', profissional: 'Profissional', compartilhado: 'Espaços' }[d.amb];
    var cab = el('div', 'rel-cab');
    var h = el('div');
    h.appendChild(el('small', null, nomeAmb.toUpperCase()));
    h.appendChild(el('h2', null, modo === 'time' ? 'Time' : 'Relatórios'));
    cab.appendChild(h);
    view.appendChild(cab);

    if (modo === 'time'){ secaoTime(view, d); return; }

    var hoje = homeDataLocalISO(new Date()), agora = Date.now();
    var abertas = d.tarefas.filter(function(x){ return !feita(x.t); });
    var atras = abertas.filter(function(x){ return prazoEhData(x.t.prazo) && x.t.prazo < hoje; });
    var feitas30 = d.tarefas.filter(function(x){ return feita(x.t) && agora - quando(x.t) < 30 * 86400000; });
    var total = d.tarefas.length;
    var pctFeitas = total ? Math.round((total - abertas.length) * 100 / total) : 0;

    var kp = el('div', 'rel-kpis');
    kp.appendChild(kpi(abertas.length, 'Tarefas abertas', '#00638E'));
    kp.appendChild(kpi(feitas30.length, 'Feitas em 30 dias', '#153A4C'));
    kp.appendChild(kpi(atras.length, 'Atrasadas', '#E5484D'));
    kp.appendChild(kpi(pctFeitas + '%', 'Do total concluído', '#00065F'));
    var efi = NFEficacia.resumo(d.tarefas.filter(function(x){ return x.t.projetoId || d.amb === 'compartilhado'; }).map(function(x){ return x.t; }));
    if (efi.concluidas) kp.appendChild(kpi(efi.conferidas + ' de ' + efi.concluidas, 'Eficácia verificada', '#1F6FEB'));
    view.appendChild(kp);

    var linha = el('div', 'rel-grade');

    /* concluídas por semana */
    var semanas = [], z = new Date(); z.setHours(0, 0, 0, 0);
    for (var w = 7; w >= 0; w--){
      var fim = z.getTime() + 86400000 - w * 7 * 86400000, ini = fim - 7 * 86400000;
      semanas.push(d.tarefas.filter(function(x){ var q = quando(x.t); return feita(x.t) && q >= ini && q < fim; }).length);
    }
    var cs = card('Concluídas por semana', 'últimas 8 semanas');
    var mx = Math.max.apply(null, semanas.concat([1]));
    var bars = el('div', 'nf-barras rel-barras');
    semanas.forEach(function(n, k){
      var col = el('div', 'nf-barra-col'), b = el('div', 'nf-barra' + (k === 7 ? ' hoje' : ''));
      b.style.height = Math.max(6, Math.round(n * 100 / mx)) + '%';
      b.title = n + (n === 1 ? ' feita' : ' feitas');
      col.appendChild(el('small', 'rel-val', String(n)));
      col.appendChild(b);
      col.appendChild(el('small', null, 'S' + (k + 1)));
      bars.appendChild(col);
    });
    cs.appendChild(bars);
    linha.appendChild(cs);

    /* por situação */
    var st = card('Por situação');
    var cores = { afazer: '#9AA7B0', andamento: '#EAB308', aguardando: '#F97316', realizado: '#22C55E', validado: '#3B82F6' };
    var cont = {}; d.tarefas.forEach(function(x){ cont[x.t.status] = (cont[x.t.status] || 0) + 1; });
    var mxs = Math.max.apply(null, Object.keys(cores).map(function(k){ return cont[k] || 0; }).concat([1]));
    Object.keys(cores).forEach(function(k){ st.appendChild(barraH(NOMES[k] || k, cont[k] || 0, mxs, cores[k])); });
    linha.appendChild(st);
    view.appendChild(linha);

    /* projetos */
    var pj = card('Progresso por projeto');
    if (!d.projetos.length) pj.appendChild(el('p', 'dica', 'Nenhum projeto ainda.'));
    d.projetos.forEach(function(p){
      var tt = p.tarefas.length, ok = p.tarefas.filter(feita).length;
      var l = barraH(p.nome, tt ? Math.round(ok * 100 / tt) : 0, 100, '#00638E');
      l.lastChild.textContent = (tt ? Math.round(ok * 100 / tt) : 0) + '% · ' + ok + '/' + tt;
      pj.appendChild(l);
    });
    view.appendChild(pj);

    /* atrasadas */
    var at = card('Atrasadas', atras.length ? atras.length + ' para resolver' : 'tudo em dia');
    atras.sort(function(a, b){ return a.t.prazo < b.t.prazo ? -1 : 1; }).slice(0, 8).forEach(function(x){
      var l = el('div', 'rel-atraso');
      l.appendChild(el('b', null, x.texto));
      l.appendChild(el('small', null, x.projeto + ' · prazo ' + x.t.prazo.split('-').reverse().join('/')));
      at.appendChild(l);
    });
    view.appendChild(at);

    if (d.amb === 'compartilhado') secaoTime(view, d);
  }

  function montar(){
    if (view) return true;
    var ref = $('view-revisao');
    if (!ref) return false;
    view = el('div', 'oculto');
    view.id = 'view-relatorios';
    ref.parentNode.insertBefore(view, ref.nextSibling);
    return true;
  }

  function novoBotao(chave, depoisDe){
    var nav = document.querySelector('nav');
    if (!nav || nav.querySelector('[data-view="' + chave + '"]')) return;
    var ref = nav.querySelector('button[data-view="' + depoisDe + '"]');
    if (!ref) return;
    var b = el('button', 'nav-item');
    b.type = 'button';
    b.setAttribute('data-view', chave);
    b.setAttribute('data-tip', nomeMenu[chave]);
    b.innerHTML = '<span class="nav-ico">' + ICONE[chave] + '</span><span class="nav-rot">' + nomeMenu[chave] + '</span>';
    b.addEventListener('click', function(){ trocarTela(chave); });
    ref.parentNode.insertBefore(b, ref.nextSibling);
  }

  var antes = trocarTela;
  trocarTela = function(nome){
    montar();
    if (view && (nome === 'relatorios' || nome === 'time')){
      modo = 'relatorios';
      nome = 'relatorios';
      var r = antes.call(this, 'revisao');
      var rv = $('view-revisao'); if (rv) rv.classList.add('oculto');
      view.classList.remove('oculto');
      document.querySelectorAll('nav [data-view]').forEach(function(b){ b.classList.toggle('ativo', b.getAttribute('data-view') === nome); });
      var tr = document.querySelector('.nf-trilha b'); if (tr) tr.textContent = nomeMenu[nome];
      renderizarRelatorio();
      return r;
    }
    if (view) view.classList.add('oculto');
    return antes.apply(this, arguments);
  };

  function atualizarMenu(){
    if (!montar()) return;
    novoBotao('relatorios', 'projetos');
    var t = document.querySelector('nav [data-view="time"]');
    if (t) t.remove();
  }
  atualizarMenu();
  document.addEventListener('nf:tela', atualizarMenu);
  var atualizaRelatorio = function(){
    if (view && !view.classList.contains('oculto') && !document.body.classList.contains('home-aberta')) renderizarRelatorio();
  };
  var renderDadosAntes = renderizar;
  renderizar = function(){
    var resultado = renderDadosAntes.apply(this, arguments);
    atualizaRelatorio();
    return resultado;
  };
  var renderEspAntes = renderEsp;
  renderEsp = function(){
    var resultado = renderEspAntes.apply(this, arguments);
    atualizaRelatorio();
    return resultado;
  };
})();
