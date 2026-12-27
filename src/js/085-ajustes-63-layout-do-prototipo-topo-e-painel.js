/* AJUSTES 63 - layout do protótipo: barra superior com busca e blocos do painel */
(function(){
  var NOMES_TELA = { hoje:'Meu dia', projetos:'Projetos', espaco:'Equipes', ia:'IA', revisao:'Planejar', entrada:'Entrada' };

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
    sino.setAttribute('aria-haspopup', 'dialog');
    sino.appendChild(NFConfig.icone('avisos'));
    sino.addEventListener('click', function(){ NFAvisos.abrir(sino); });
    var tema = $('nfTemaRapido'), config = $('btnConfigHome');
    if (tema) { tema.classList.add('nf-topo-acao','nf-topo-home'); topo.appendChild(tema); }
    if (config) {
      config.classList.add('nf-topo-acao','nf-topo-home');
      config.replaceChildren(NFConfig.icone('config'));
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
    pintarSino();
  }
  /* o número é o mesmo em qualquer tela: só o que ainda não foi visto na central */
  function pintarSino(){
    if (!sino || !window.NFAvisos) return;
    var n = NFAvisos.contar();
    if (contagemSino === n) return;
    contagemSino = n;
    sino.querySelector('.nf-sino-n')?.remove();
    if (n) sino.appendChild(el('span', 'nf-sino-n', n > 9 ? '9+' : String(n)));
    sino.title = 'Notificações'; sino.setAttribute('aria-label', n ? 'Notificações, ' + n + (n === 1 ? ' nova' : ' novas') : 'Notificações');
  }
  window.nfPintarSino = pintarSino;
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
