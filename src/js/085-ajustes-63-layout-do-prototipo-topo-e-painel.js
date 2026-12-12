/* AJUSTES 63 - layout do protótipo: barra superior com busca e blocos do painel */
(function(){
  var NOMES_TELA = { hoje:'Painel', projetos:'Projetos', espaco:'Projetos', ia:'IA', revisao:'Revisão semanal', entrada:'Entrada' };
  var SVG = 'http://www.w3.org/2000/svg';

  function svgEl(tag, attrs){
    var n = document.createElementNS(SVG, tag);
    Object.keys(attrs || {}).forEach(function(k){ n.setAttribute(k, attrs[k]); });
    return n;
  }
  function anel(pct, tam){
    var r = (tam - 8) / 2, c = 2 * Math.PI * r;
    var s = svgEl('svg', { width: tam, height: tam, viewBox: '0 0 ' + tam + ' ' + tam, 'aria-hidden': 'true', 'class': 'nf-anel' });
    s.appendChild(svgEl('circle', { cx: tam/2, cy: tam/2, r: r, fill: 'none', 'class': 'nf-anel-fundo', 'stroke-width': 5 }));
    s.appendChild(svgEl('circle', { cx: tam/2, cy: tam/2, r: r, fill: 'none', 'class': 'nf-anel-valor', 'stroke-width': 5,
      'stroke-linecap': 'round', 'stroke-dasharray': (c * Math.max(0, Math.min(100, pct)) / 100).toFixed(1) + ' ' + c.toFixed(1),
      transform: 'rotate(-90 ' + tam/2 + ' ' + tam/2 + ')' }));
    return s;
  }
  function tempoDe(i){ return new Date(i.atualizadoEm || i.criadoEm).getTime(); }
  function ehFeita(i){ return i.status === 'realizado' || i.status === 'validado'; }

  /* ---------- barra superior ---------- */
  var topo = null, caixaBusca = null, campo = null, sino = null, trilha = null;
  var telaAtual = 'hoje';

  function montarTopo(){
    if (topo || !$('app')) return;
    var main = document.querySelector('#app > main');
    if (!main) return;
    topo = el('div', 'nf-topo');
    trilha = el('div', 'nf-trilha');
    topo.appendChild(trilha);

    var busca = el('div', 'nf-busca');
    campo = el('input');
    campo.type = 'search';
    campo.placeholder = 'Buscar tarefas, projetos, compromissos ou notas...';
    campo.setAttribute('aria-label', 'Buscar tarefas, projetos, compromissos ou notas');
    caixaBusca = el('div', 'nf-busca-res oculto');
    busca.appendChild(campo);
    busca.appendChild(caixaBusca);
    topo.appendChild(busca);

    var nova = el('button', 'nf-topo-nova', '+ Nova tarefa');
    nova.type = 'button';
    nova.addEventListener('click', function(){ abrirCaptura(); });


    sino = el('button', 'nf-sino');
    sino.type = 'button';
    sino.setAttribute('aria-label', 'Tarefas atrasadas');
    sino.addEventListener('click', function(){
      if (document.body.classList.contains('home-aberta')){
        try { abrirAmbientePelaHome('pessoal'); } catch (e) {}
        setTimeout(function(){ try { trocarTela('hoje'); } catch (e) {} }, 250);
      } else trocarTela('hoje');
    });
    var tema = $('nfTemaRapido'), config = $('btnConfigHome');
    if (tema) { tema.classList.add('nf-topo-acao','nf-topo-home'); topo.appendChild(tema); }
    if (config) {
      config.classList.add('nf-topo-acao','nf-topo-home');
      config.replaceChildren(svgEl('svg', {viewBox:'0 0 24 24', fill:'none', stroke:'currentColor','stroke-width':1.7,'aria-hidden':'true'}));
      var paleta = config.firstChild;
      paleta.appendChild(svgEl('path',{d:'M12 3a9 9 0 1 0 0 18h1.3a1.7 1.7 0 0 0 1.2-2.9 1.7 1.7 0 0 1 1.2-2.9h2.1c2 0 3.2-1.4 3.2-3.2A9 9 0 0 0 12 3Z'}));
      [[7,11],[10,7],[15,7],[18,11]].forEach(function(p){paleta.appendChild(svgEl('circle',{cx:p[0],cy:p[1],r:1,fill:'currentColor',stroke:'none'}));});
      topo.appendChild(config);
    }
    topo.appendChild(sino);
    topo.appendChild(nova);

    main.insertBefore(topo, main.firstChild);

    campo.addEventListener('input', buscar);
    campo.addEventListener('focus', buscar);
    document.addEventListener('click', function(e){
      if (!busca.contains(e.target)) caixaBusca.classList.add('oculto');
    });
    document.addEventListener('keydown', function(e){
      if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')){
        e.preventDefault(); campo.focus();
      }
      if (e.key === 'Escape') caixaBusca.classList.add('oculto');
    });
    atualizarTopo();
  }

  function buscar(){
    var q = (campo.value || '').trim().toLowerCase();
    caixaBusca.innerHTML = '';
    if (q.length < 2){ caixaBusca.classList.add('oculto'); return; }
    var achados = [];
    (dados.projetos || []).forEach(function(p){
      if ((p.nome || '').toLowerCase().indexOf(q) >= 0) achados.push({ t: p.nome, s: 'Projeto', f: function(){ trocarTela('projetos'); abrirDetalhe(p.id); } });
    });
    (dados.itens || []).forEach(function(i){
      if ((i.texto || '').toLowerCase().indexOf(q) >= 0){
        var p = i.projetoId ? acharProjeto(i.projetoId) : null;
        achados.push({ t: i.texto, s: (NOMES[i.status] || i.status) + (p ? ' · ' + p.nome : ''), f: function(){ abrirCaptura(i.id); } });
      }
    });
    (typeof homeEventos !== 'undefined' ? homeEventos : []).forEach(function(ev){
      if (String(ev.titulo || '').toLowerCase().includes(q)) achados.push({t:ev.titulo,s:'Compromisso',f:function(){ criarItemAgendaHome(ev).click(); }});
    });
    (dados.notas || []).forEach(function(nota){
      if (String(nota.titulo || '').toLowerCase().includes(q)) achados.push({t:nota.titulo,s:'Nota',f:function(){
        abrirHomeGeral();
        if (window.NFNotasSelecionar) window.NFNotasSelecionar(nota.id);
        document.querySelector('.home-notas').scrollIntoView({block:'start'});
      }});
    });
    if (!achados.length) caixaBusca.appendChild(el('div', 'nf-busca-vazio', 'Nada encontrado.'));
    achados.slice(0, 8).forEach(function(a){
      var b = el('button', 'nf-busca-item');
      b.type = 'button';
      b.appendChild(el('b', null, a.t));
      b.appendChild(el('small', null, a.s));
      b.addEventListener('click', function(){ caixaBusca.classList.add('oculto'); campo.value = ''; a.f(); });
      caixaBusca.appendChild(b);
    });
    caixaBusca.classList.remove('oculto');
  }

  function atualizarTopo(){
    if (!topo) return;
    var amb = (typeof ambiente !== 'undefined' && ambiente) ? ambiente : 'pessoal';
    var nomeAmb = { pessoal:'Pessoal', profissional:'Profissional', compartilhado:'Espaços' }[amb] || 'NowFind';
    trilha.innerHTML = '';
    var noInicio = document.body.classList.contains('home-aberta') || document.body.classList.contains('na-home');
    trilha.appendChild(el('span', null, noInicio ? 'NowFind' : nomeAmb));
    trilha.appendChild(el('i', null, '/'));
    trilha.appendChild(el('b', null, noInicio ? 'Início' : (NOMES_TELA[telaAtual] || 'Painel')));
    var hoje = homeDataLocalISO(new Date());
    var atrasadas = (dados.itens || []).filter(function(i){
      return !ehFeita(i) && prazoEhData(i.prazo) && i.prazo < hoje;
    }).length;
    sino.innerHTML = '';
    sino.appendChild(svgIcone());
    if (atrasadas){
      sino.appendChild(el('span', 'nf-sino-n', String(atrasadas > 9 ? '9+' : atrasadas)));
      sino.title = atrasadas + (atrasadas === 1 ? ' tarefa atrasada' : ' tarefas atrasadas');
    } else sino.title = 'Nada atrasado';
  }
  function svgIcone(){
    var s = svgEl('svg', { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' });
    s.appendChild(svgEl('path', { d: 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9' }));
    s.appendChild(svgEl('path', { d: 'M13.7 21a2 2 0 0 1-3.4 0' }));
    return s;
  }

  var trocarTelaAntes = trocarTela;
  trocarTela = function(nome){
    telaAtual = nome;
    var r = trocarTelaAntes.apply(this, arguments);
    montarTopo();
    atualizarTopo();
    return r;
  };

  /* ---------- painel: anéis, próximo compromisso, semana e velocidade ---------- */
  function blocoCard(titulo, extra){
    var c = el('section', 'nf-card' + (extra ? ' ' + extra : ''));
    c.appendChild(el('h3', null, titulo));
    return c;
  }

  function montarExtras(){
    var raiz = $('painelHoje');
    if (!raiz) return;

    /* anéis nos cartões de números */
    var cards = raiz.querySelectorAll('.stats div[data-alvo]');
    var soma = 0, vals = [];
    cards.forEach(function(d){ var n = parseInt(d.querySelector('strong').textContent, 10) || 0; vals.push(n); soma += n; });
    cards.forEach(function(d, k){
      var velho = d.querySelector('.nf-anel'); if (velho) velho.remove();
      if (!d.querySelector('.nf-txt')){
        var cx = el('div', 'nf-txt');
        while (d.firstChild) cx.appendChild(d.firstChild);
        d.appendChild(cx);
      }
      var pct = soma ? Math.round(vals[k] * 100 / soma) : 0;
      d.appendChild(anel(pct, 48));
    });

    /* blocos novos acima da grade */
    var antigo = raiz.querySelector('.nf-extras'); if (antigo) antigo.remove();
    var extras = el('div', 'nf-extras');

    /* próximo compromisso */
    var agora = Date.now();
    var prox = (typeof homeEventos !== 'undefined' ? homeEventos : [])
      .filter(function(e){ return new Date(e.inicio).getTime() >= agora; })
      .sort(function(a, b){ return new Date(a.inicio) - new Date(b.inicio); })[0];
    var pc = el('section', 'nf-card nf-prox');
    if (prox){
      var d = new Date(prox.inicio);
      var hoje = d.toDateString() === new Date().toDateString();
      pc.appendChild(el('small', null, 'PRÓXIMO COMPROMISSO'));
      pc.appendChild(el('strong', null, d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })));
      pc.appendChild(el('span', null, (prox.titulo || 'Evento') + (hoje ? '' : ' · ' + d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }))));
    } else {
      pc.appendChild(el('small', null, 'PRÓXIMO COMPROMISSO'));
      pc.appendChild(el('span', null, 'Agenda livre por enquanto.'));
    }
    pc.addEventListener('click', function(){ var b = document.querySelector('nav [data-view="calendario"], #btnCalendario'); if (b) b.click(); });
    extras.appendChild(pc);

    /* sua semana */
    var dias = [], hojeZero = new Date(); hojeZero.setHours(0, 0, 0, 0);
    for (var k = 6; k >= 0; k--) dias.push(new Date(hojeZero.getTime() - k * 86400000));
    var porDia = dias.map(function(di){
      var ini = di.getTime(), fim = ini + 86400000;
      return (dados.itens || []).filter(function(i){ return ehFeita(i) && tempoDe(i) >= ini && tempoDe(i) < fim; }).length;
    });
    var totalSem = porDia.reduce(function(a, b){ return a + b; }, 0);
    var sem = blocoCard('Sua semana');
    sem.appendChild(el('span', 'nf-card-nota', totalSem + (totalSem === 1 ? ' feita' : ' feitas')));
    var barras = el('div', 'nf-barras');
    var max = Math.max.apply(null, porDia.concat([1]));
    porDia.forEach(function(n, k){
      var col = el('div', 'nf-barra-col');
      var b = el('div', 'nf-barra' + (k === 6 ? ' hoje' : ''));
      b.style.height = Math.max(6, Math.round(n * 100 / max)) + '%';
      b.title = n + (n === 1 ? ' feita' : ' feitas');
      col.appendChild(b);
      col.appendChild(el('small', null, ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'][dias[k].getDay()]));
      barras.appendChild(col);
    });
    sem.appendChild(barras);
    extras.appendChild(sem);

    /* velocidade: concluídas por semana, 5 semanas */
    var sems = [];
    for (var w = 4; w >= 0; w--){
      var fim = hojeZero.getTime() + 86400000 - w * 7 * 86400000, ini = fim - 7 * 86400000;
      sems.push((dados.itens || []).filter(function(i){ return ehFeita(i) && tempoDe(i) >= ini && tempoDe(i) < fim; }).length);
    }
    var vel = blocoCard('Velocidade');
    var mx = Math.max.apply(null, sems.concat([1]));
    var W = 220, Hh = 84, pts = sems.map(function(n, k){ return [10 + k * (W - 20) / 4, Hh - 8 - (Hh - 22) * n / mx]; });
    var sv = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + (Hh + 16), width: '100%', role: 'img', 'aria-label': 'Tarefas concluídas por semana: ' + sems.join(', ') });
    sv.appendChild(svgEl('polygon', { 'class': 'nf-vel-area', points: '10,' + (Hh - 8) + ' ' + pts.map(function(p){ return p.join(','); }).join(' ') + ' ' + (W - 10) + ',' + (Hh - 8) }));
    sv.appendChild(svgEl('polyline', { 'class': 'nf-vel-linha', fill: 'none', points: pts.map(function(p){ return p.join(','); }).join(' ') }));
    var u = pts[pts.length - 1];
    sv.appendChild(svgEl('circle', { 'class': 'nf-vel-ponto', cx: u[0], cy: u[1], r: 4.5 }));
    sems.forEach(function(n, k){
      var t = svgEl('text', { x: pts[k][0], y: Hh + 10, 'text-anchor': 'middle', 'class': 'nf-vel-rot' });
      t.textContent = 'S' + (k + 1);
      sv.appendChild(t);
    });
    vel.appendChild(el('span', 'nf-card-nota', 'últimas 5 semanas'));
    vel.appendChild(sv);
    extras.appendChild(vel);

    var grade = raiz.querySelector('.grade-hoje');
    raiz.insertBefore(extras, grade);

    /* títulos do protótipo */
    var h = raiz.querySelector('#listaFoco') && raiz.querySelector('#listaFoco').parentNode.querySelector('.secao h3');
    if (h){
      var feitasHoje = (dados.itens || []).filter(function(i){ return ehFeita(i) && tempoDe(i) >= hojeZero.getTime(); }).length;
      var ativas = (dados.itens || []).filter(function(i){ return i.status === 'afazer' || i.status === 'andamento'; }).length;
      h.textContent = 'Foco do dia';
      var pill = h.parentNode.querySelector('.nf-pill');
      if (!pill){ pill = el('span', 'nf-pill'); h.parentNode.appendChild(pill); }
      pill.textContent = feitasHoje + ' de ' + (feitasHoje + ativas) + ' feitas';
    }
  }

  var renderAntes = renderPainelHoje;
  renderPainelHoje = function(){
    renderAntes.apply(this, arguments);
    try { montarExtras(); atualizarTopo(); } catch (e) {}
  };

  /* o menu chama a tela de hoje de Painel, como no protótipo */
  function renomearMenu(){
    document.querySelectorAll('nav button[data-view="hoje"]').forEach(function(b){
      var r = b.querySelector('.nav-rot'); if (r && r.textContent !== 'Painel') r.textContent = 'Painel';
      if (b.getAttribute('data-tip') !== 'Painel') b.setAttribute('data-tip', 'Painel');
    });
    var ativo = document.body.classList.contains('home-aberta') || document.body.classList.contains('na-home');
    if (ativo !== renomearMenu.antes){ renomearMenu.antes = ativo; atualizarTopo(); }
  }
  setInterval(renomearMenu, 150);

  try { montarTopo(); atualizarTopo(); } catch (e) {}

  /* o topo aparece já na primeira tela que o app mostrar */
  var tenta = setInterval(function(){
    var app = $('app');
    if (app && !app.classList.contains('oculto')){ montarTopo(); atualizarTopo(); clearInterval(tenta); }
  }, 400);
})();
