/* AJUSTES 63 - layout do protótipo: barra superior com busca e blocos do painel */
(function(){
  var NOMES_TELA = { hoje:'Meu dia', projetos:'Projetos', espaco:'Equipes', ia:'IA', revisao:'Revisão semanal', entrada:'Entrada' };
  var SVG = 'http://www.w3.org/2000/svg';

  function svgEl(tag, attrs){
    var n = document.createElementNS(SVG, tag);
    Object.keys(attrs || {}).forEach(function(k){ n.setAttribute(k, attrs[k]); });
    return n;
  }
  function ehFeita(i){ return i.status === 'realizado' || i.status === 'validado'; }

  /* ---------- barra superior ---------- */
  var topo = null, caixaBusca = null, campo = null, sino = null, trilha = null;
  var chaveBusca = null;
  var contagemSino = null;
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
    nova.addEventListener('click', abrirNovaTarefa);


    sino = el('button', 'nf-sino');
    sino.type = 'button';
    sino.setAttribute('aria-label', 'Tarefas atrasadas');
    sino.appendChild(svgIcone());
    sino.addEventListener('click', function(){
      if (document.body.classList.contains('home-aberta')){
        try { abrirAmbientePelaHome('pessoal'); } catch (e) {}
        setTimeout(function(){ try { trocarTela('hoje'); } catch (e) {} }, 250);
      } else trocarTela(nfEscopoAmbiente() === 'compartilhado' ? 'espaco' : 'hoje');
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
    var escopo = nfEscopoAmbiente();
    var achados = [];
    if (escopo === 'compartilhado' && !espNaHub && espacoSelecionado()){
      Object.keys(projEsp).forEach(function(pid){
        var projeto = projEsp[pid].dados;
        var nome = nomeProj(pid, projeto);
        if (nome.toLowerCase().includes(q)) achados.push({t:nome,s:'Projeto',f:function(){ abrirProjEsp(pid); }});
        (projeto.tarefas || []).forEach(function(t){
          if (String(t.texto || '').toLowerCase().includes(q)) achados.push({t:t.texto,s:nome,f:function(){ abrirTarefaEsp(t.id,pid); }});
        });
      });
    } else if (escopo !== 'compartilhado'){
      (dados.projetos || []).forEach(function(p){
        if (escopo && !nfItemDoAmbiente(p, escopo)) return;
        if ((p.nome || '').toLowerCase().includes(q)) achados.push({t:p.nome,s:'Projeto',f:function(){
          if (!escopo) abrirAmbientePelaHome(p.tipo || 'pessoal');
          abrirDetalhe(p.id);
        }});
      });
      (dados.itens || []).forEach(function(i){
        if (escopo && !nfItemDoAmbiente(i, escopo)) return;
        if (!(i.texto || '').toLowerCase().includes(q)) return;
        var p = i.projetoId ? acharProjeto(i.projetoId) : null;
        achados.push({t:i.texto,s:(NOMES[i.status] || i.status) + (p ? ' · ' + p.nome : ''),f:function(){ abrirCaptura(i.id); }});
      });
    }
    (typeof homeEventos !== 'undefined' ? homeEventos : []).forEach(function(ev){
      if (escopo === 'compartilhado' && (!ev._agenda || espNaHub || ev._agenda.espaco_id !== espacoAtual)) return;
      if (escopo && escopo !== 'compartilhado' && (ev._agenda || ev.ext || !nfItemDoAmbiente(ev, escopo))) return;
      if (String(ev.titulo || '').toLowerCase().includes(q)) achados.push({t:ev.titulo,s:'Compromisso',f:function(){ criarItemAgendaHome(ev).click(); }});
    });
    if (!escopo) (dados.notas || []).forEach(function(nota){
      if (String(nota.titulo || '').toLowerCase().includes(q)) achados.push({t:nota.titulo,s:'Nota',f:function(){
        abrirHomeGeral();
        if (window.NFNotasSelecionar) window.NFNotasSelecionar(nota.id);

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

  var celular = window.matchMedia('(max-width: 699px)');
  celular.addEventListener('change', atualizarTopo);
  function atualizarTopo(){
    if (!topo) return;
    var amb = (typeof ambiente !== 'undefined' && ambiente) ? ambiente : 'pessoal';
    var nomeAmb = { pessoal:'Pessoal', profissional:'Profissional', compartilhado:'Equipes' }[amb] || 'NowFind';
    var noInicio = document.body.classList.contains('home-aberta') || document.body.classList.contains('na-home');
    var local = noInicio ? 'NowFind' : nomeAmb;
    var nomeTela = noInicio ? 'Início' : (NOMES_TELA[telaAtual] || 'Meu dia');
    /* Pessoal e Profissional usam a mesma tela de projetos das equipes: o caminho mostra "Projetos" */
    if (!noInicio && telaAtual === 'espaco' && amb !== 'compartilhado') nomeTela = 'Projetos';
    if (trilha.querySelector('span')?.textContent !== local || trilha.querySelector('b')?.textContent !== nomeTela){
      trilha.replaceChildren(el('span',null,local), el('i',null,'/'), el('b',null,nomeTela));
    }
    var escopo = nfEscopoAmbiente();
    var equipe = escopo === 'compartilhado' && !espNaHub ? espacoSelecionado() : null;
    var chave = escopo === 'compartilhado' ? (equipe ? equipe.id : 'equipes') : escopo;
    if (chave !== chaveBusca){
      chaveBusca = chave;
      campo.value = '';
      caixaBusca.replaceChildren();
      caixaBusca.classList.add('oculto');
    }
    campo.placeholder = equipe ? 'Buscar nesta equipe' : escopo ? 'Buscar neste ambiente' : 'Buscar tarefas, projetos, compromissos ou notas...';
    campo.setAttribute('aria-label', campo.placeholder);
    var compacto = celular.matches && document.body.classList.contains('home-aberta');
    var avatar = $('btnAvatar');
    var destino = compacto ? avatar.parentElement : topo;
    if (sino.parentElement !== destino) {
      var ancora = compacto ? avatar : topo.querySelector('.nf-topo-nova');
      [$('nfTemaRapido'), $('btnConfigHome'), sino].forEach(function(b){ destino.insertBefore(b, ancora); });
    }
    var fab = $('nfFab');
    var localFab = document.body; /* o robô fica solto e pode ser arrastado */
    if (fab && localFab && fab.parentElement !== localFab) localFab.appendChild(fab);
    if (compacto) campo.placeholder = 'Buscar…';
    var noProjeto = escopo && projEspAberto && !$('view-espaco').classList.contains('oculto') && !$('espProjeto').classList.contains('oculto');
    topo.querySelector('.nf-topo-nova').hidden = !!noProjeto || (escopo === 'compartilhado' && !equipe);
    var hoje = homeDataLocalISO(new Date());
    var tarefas = escopo === 'compartilhado'
      ? (equipe ? Object.values(projEsp).flatMap(function(p){ return p.dados.ciclo && p.dados.ciclo.estado !== 'ativo' ? [] : p.dados.tarefas || []; }) : [])
      : nfSoAtivas(dados.itens || []).filter(function(t){ return !escopo || nfItemDoAmbiente(t, escopo); });
    var atrasadas = tarefas.filter(function(i){
      return !ehFeita(i) && prazoEhData(i.prazo) && i.prazo < hoje;
    }).length;
    if (contagemSino === atrasadas) return;
    contagemSino = atrasadas;
    sino.querySelector('.nf-sino-n')?.remove();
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
    nfAvisarTela();
    return r;
  };

  var renderAntes = renderPainelHoje;
  renderPainelHoje = function(){
    renderAntes.apply(this, arguments);
    atualizarTopo();
  };

  function renomearMenu(){
    var b = document.querySelector('nav button[data-view="hoje"]');
    var r = b && b.querySelector('.nav-rot');
    if (r) r.textContent = 'Meu dia';
    if (b) b.setAttribute('data-tip', 'Meu dia');
  }
  var renderEspAntes = renderEsp;
  renderEsp = function(){
    renderEspAntes.apply(this, arguments);
    atualizarTopo();
  };
  renomearMenu();
  montarTopo();
  document.addEventListener('nf:tela', atualizarTopo);
})();
