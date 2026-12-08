/* ===== AJUSTES 49 - CALENDÁRIO DE CADA PROJETO E AGENDA DE CADA ESPAÇO ===== */
(function () {
  if (!window.NFV || !NFV.criarCalendario || NFV.agendaProjeto) return;
  NFV.agendaProjeto = true;
  var U = NFV.u, h = U.h, ICO = U.ICO;
  var rotuloProj = NFV.cores.rotulo, corProjeto = NFV.cores.projeto;

  var estilo = document.createElement('style');
  estilo.id = 'nfEstiloAgProj';
  estilo.textContent = [
    '.nf-ct-embutido{display:block}',
    '.nf-ct-embutido .nf-ct-area{display:flex;gap:16px;overflow:visible;align-items:flex-start}',
    '.nf-ct-embutido .nf-ct-principal{overflow:visible}',
    '.nf-ct-embutido .nf-ct-grade{max-height:600px;overflow-y:auto}',
    '.nf-ct-embutido .nf-ct-lateral{overflow:visible}',
    '@media (max-width:980px){.nf-ct-embutido .nf-ct-area{flex-direction:column;align-items:stretch}}',
    '.nf-ag-nota{margin:0 0 12px;padding:9px 12px;border-radius:12px;border-left:4px solid var(--azul,#2F5BFF);background:rgba(47,91,255,.1);font-size:13px;line-height:1.4}',
    '.nf-ae-btn{display:inline-flex;align-items:center;gap:8px;padding:8px 14px 8px 11px}',
    '.nf-ae-btn .nf-ico{display:inline-grid;place-items:center;width:22px;height:22px}',
    '.nf-ae-btn .nf-ico svg{width:22px;height:22px}'
  ].join('\n');
  document.head.appendChild(estilo);

  function valida(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''; }
  function projLocal(pid) { return (dados.projetos || []).filter(function (p) { return p.id === pid; })[0] || null; }

  /* quem é o projeto aberto: nome, etiqueta "Espaço-projeto" e onde os eventos dele ficam */
  function infoProjeto(pid) {
    var reg = projEsp[pid];
    var nome = reg ? nomeProj(pid, reg.dados) : '';
    if (NFV.ehLocal()) {
      var p = projLocal(pid);
      var amb = p && p.tipo === 'profissional' ? 'profissional' : 'pessoal';
      return { pid: pid, nome: nome, kind: 'pessoal', ambiente: amb, rotulo: rotuloProj('', nome, amb), espacoId: '' };
    }
    var esp = typeof espacoSelecionado === 'function' ? espacoSelecionado() : null;
    var avulso = !!(esp && esp.tipo === 'projeto');
    return { pid: pid, nome: nome, kind: 'espaco', espacoId: esp ? esp.id : '', espacoNome: esp ? esp.nome : '', avulso: avulso, rotulo: avulso ? nome : (esp ? esp.nome + '-' + nome : nome) };
  }
  function destinoDe(inf) {
    return { id: 'proj:' + inf.pid, rotulo: inf.rotulo, kind: inf.kind, projetoId: inf.pid, projetoNome: inf.nome, ambiente: inf.ambiente, espacoId: inf.espacoId, tipo: inf.ambiente };
  }
  function tarefasParaCalendario(pid, inf, fonteId, cor, rotulo) {
    var hj = U.hoje();
    return NFV.tarefas(pid).filter(function (t) { return valida(t.prazo) && t.status !== 'validado'; }).map(function (t) {
      var d = U.data(t.prazo);
      return {
        chave: 't:' + pid + ':' + t.id, id: t.id, titulo: t.texto, data: t.prazo, marco: !!t.marco, status: t.status,
        fonteId: fonteId, cor: cor, rotulo: rotulo, responsaveis: t.responsaveis || [], concluida: t.status === 'realizado',
        atrasada: t.status !== 'realizado' && d < hj, projetoId: pid
      };
    });
  }
  function conflitosPara(getCal, getMembros) {
    return function (ini, fim, participantes, ignorar) {
      var nomes = [];
      var evs = getCal().estado.eventos;
      getMembros().forEach(function (m) {
        if (participantes.length && participantes.indexOf(m.id) < 0) return;
        if (!participantes.length) return;
        var ocupado = evs.some(function (e) {
          return e.chave !== ignorar && !e.inteiro && e.ini < fim && e.fim > ini && (!e.participantes.length || e.participantes.indexOf(m.id) >= 0);
        });
        if (ocupado) nomes.push(m.nome.split(' ')[0]);
      });
      return nomes;
    };
  }

  /* ======================================================================
     ABA "CALENDÁRIO" DE CADA PROJETO (todos os ambientes)
     ====================================================================== */
  NFV.renderAgenda = function (caixa, pid) {
    var inf = infoProjeto(pid);
    var semProjeto = pid === 'avulsas';
    var chave = pid + '|' + (inf.espacoId || 'local');
    if (!caixa.__cal || caixa.__chave !== chave) {
      caixa.textContent = '';
      var cal;
      var nuvem = inf.kind === 'espaco';
      var modos = [['mes', 'Mês'], ['semana', 'Semana']].concat(nuvem ? [['equipe', 'Equipe']] : []);
      var membros = function () { return NFV.membros(); };
      cal = NFV.criarCalendario({
        modos: modos, modo: 'mes', lateral: true, embutido: true,
        carregar: async function (ini, fim) {
          var eventos = [];
          if (semProjeto) eventos = [];
          else if (nuvem) eventos = await NFV.ev.eventosDoEspaco(inf.espacoId, ini, fim, pid);
          else eventos = (await NFV.ev.eventosPessoais(ini, fim)).filter(function (e) { return e.projetoId === pid; });
          var info = infoProjeto(pid);
          return { eventos: eventos, tarefas: tarefasParaCalendario(pid, info, 'proj:' + pid, corProjeto(pid), info.rotulo), membros: nuvem ? membros() : [] };
        },
        aoCriar: semProjeto ? null : function (o) {
          var info = infoProjeto(pid);
          if (o.titulo && !o.detalhar) {
            var ini = new Date(o.dia); ini.setHours(0, o.minutos || 0, 0, 0);
            NFV.ev.salvar(destinoDe(info), { titulo: o.titulo, ini: ini, fim: new Date(ini.getTime() + 3600000), inteiro: false, participantes: nuvem ? membros().map(function (m) { return m.id; }) : [] }, null)
              .then(function () { if (typeof toast === 'function') toast('Evento criado neste projeto.', false); cal.recarregar(); if (typeof carregarEventosHome === 'function') carregarEventosHome(); })
              .catch(function (e) { if (typeof toast === 'function') toast(e.message, true); });
            return;
          }
          NFV.abrirModalEvento({ dia: o.dia, minutos: o.minutos, titulo: o.titulo || '', destinos: [destinoDe(info)], destinoId: 'proj:' + pid, conflitos: conflitosPara(function () { return cal; }, membros), aoSalvar: function () { cal.recarregar(); if (typeof carregarEventosHome === 'function') carregarEventosHome(); } });
        },
        aoAbrirEvento: function (E) {
          var info = infoProjeto(pid);
          NFV.abrirModalEvento({ evento: E, destinos: [destinoDe(info)], destinoId: 'proj:' + pid, conflitos: conflitosPara(function () { return cal; }, membros), aoSalvar: function () { cal.recarregar(); if (typeof carregarEventosHome === 'function') carregarEventosHome(); } });
        },
        aoAbrirTarefa: function (t) { abrirTarefaEsp(t.id, pid); },
        rolagem: function () { return cal.el.querySelector('.nf-ct-grade') || cal.el.querySelector('.nf-ct-principal'); }
      });
      cal.el.classList.add('nf-ct-embutido');
      caixa.__cal = cal;
      caixa.__chave = chave;
      var nota = h('div', 'nf-ag-nota', semProjeto
        ? 'Aqui aparecem os prazos das tarefas sem projeto. Crie um projeto para ter um calendário só dele.'
        : (nuvem
          ? 'Calendário só deste projeto: os eventos ficam visíveis apenas para quem participa de "' + inf.espacoNome + '". Prazos e marcos vêm das tarefas.'
          : 'Calendário só deste projeto: mostra os eventos ligados a ele, mais os prazos e marcos das tarefas. Eventos criados aqui não aparecem em outros projetos.'));
      caixa.appendChild(nota);
      caixa.appendChild(cal.el);
      cal.definir({ modo: 'mes', ref: U.hoje() });
      cal.desenhar();
      cal.recarregar();
    } else {
      var c = caixa.__cal;
      c.estado.tarefas = tarefasParaCalendario(pid, inf, 'proj:' + pid, corProjeto(pid), inf.rotulo);
      c.estado.membros = inf.kind === 'espaco' ? NFV.membros() : [];
      c.desenhar();
      c.recarregar();
    }
  };

  /* ======================================================================
     AGENDA DO ESPAÇO: só para quem participa dele
     ====================================================================== */
  var botaoAg = null;
  var tela = null;
  var calEsp = null;
  var abertaPara = null;

  function dadosDoEspaco() {
    var esp = espacoSelecionado();
    return esp ? { id: esp.id, nome: esp.nome, avulso: esp.tipo === 'projeto' } : null;
  }
  function projetosDoEspaco() {
    var esp = dadosDoEspaco();
    if (!esp) return [];
    return Object.keys(projEsp).filter(function (id) { return id !== 'avulsas'; }).map(function (id) {
      var nome = nomeProj(id, projEsp[id].dados);
      return { id: id, nome: nome, rotulo: esp.avulso ? nome : esp.nome + '-' + nome };
    }).sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome), 'pt-BR'); });
  }
  function destinosDoEspaco() {
    var esp = dadosDoEspaco();
    var d = [{ id: 'esp:' + esp.id, rotulo: esp.avulso ? 'Evento do projeto (' + esp.nome + ')' : 'Evento do espaço (todos os projetos)', kind: 'espaco', espacoId: esp.id, projetoId: '', projetoNome: '' }];
    if (!esp.avulso || true) projetosDoEspaco().forEach(function (p) {
      if (esp.avulso) return;
      d.push({ id: 'proj:' + p.id, rotulo: p.rotulo, kind: 'espaco', espacoId: esp.id, projetoId: p.id, projetoNome: p.nome });
    });
    if (esp.avulso) {
      var ps = projetosDoEspaco();
      if (ps.length) d = [{ id: 'proj:' + ps[0].id, rotulo: ps[0].rotulo, kind: 'espaco', espacoId: esp.id, projetoId: ps[0].id, projetoNome: ps[0].nome }];
    }
    return d;
  }
  function legendaEspaco(st) {
    var esp = dadosDoEspaco();
    var itens = [];
    var ja = {};
    if (!esp.avulso) { itens.push({ id: 'esp:' + esp.id, rotulo: esp.nome + ' (geral)', cor: corProjeto('esp:' + esp.id), grupo: 'Espaço' }); ja['esp:' + esp.id] = true; }
    projetosDoEspaco().forEach(function (p) { itens.push({ id: 'proj:' + p.id, rotulo: p.rotulo, cor: corProjeto(p.id), grupo: 'Projetos' }); ja['proj:' + p.id] = true; });
    /* projetos que só aparecem pelos eventos (ainda não carregados na tela) */
    ((st && st.eventos) || []).forEach(function (e) {
      if (ja[e.fonteId]) return;
      ja[e.fonteId] = true;
      itens.push({ id: e.fonteId, rotulo: e.rotulo || e.projetoNome || 'Projeto', cor: e.cor, grupo: 'Projetos' });
    });
    return itens;
  }
  async function carregarEspaco(ini, fim) {
    var esp = dadosDoEspaco();
    var eventos = await NFV.ev.eventosDoEspaco(esp.id, ini, fim, '');
    var tarefas = [];
    projetosDoEspaco().forEach(function (p) {
      tarefas = tarefas.concat(tarefasParaCalendario(p.id, null, 'proj:' + p.id, corProjeto(p.id), p.rotulo));
    });
    return { eventos: eventos, tarefas: tarefas, membros: NFV.membros() };
  }
  function abrirTarefaDoEspaco(t) {
    fechar();
    if (typeof abrirProjEsp === 'function') abrirProjEsp(t.projetoId, 'quadro');
    setTimeout(function () { abrirTarefaEsp(t.id, t.projetoId); }, 60);
  }
  function montarTela() {
    tela = h('div', 'nf-cal');
    tela.id = 'nfAgEsp';
    tela.setAttribute('role', 'dialog');
    tela.setAttribute('aria-label', 'Agenda do espaço');
    var topo = h('div', 'nf-cal-topo');
    topo.setAttribute('role', 'banner');
    var voltar = h('button', 'nf-cal-voltar');
    voltar.type = 'button';
    var seta = document.createElement('span');
    seta.innerHTML = ICO.esq;
    voltar.appendChild(seta.firstChild);
    voltar.appendChild(h('span', null, 'Voltar'));
    voltar.addEventListener('click', fechar);
    var tit = h('div', 'nf-cal-titulo');
    tit.appendChild(h('small', null, 'AGENDA DO ESPAÇO'));
    var h2 = h('h2', null, '');
    h2.id = 'nfAgEspNome';
    tit.appendChild(h2);
    topo.appendChild(voltar);
    topo.appendChild(tit);
    var corpo = h('div', 'nf-cal-corpo');
    corpo.style.padding = '16px 18px 0';
    var nota = h('div', 'nf-ag-nota');
    nota.id = 'nfAgEspNota';
    nota.style.margin = '0 18px';
    tela.appendChild(topo);
    tela.appendChild(nota);
    tela.appendChild(corpo);
    document.body.appendChild(tela);
    return corpo;
  }
  function abrir() {
    var esp = dadosDoEspaco();
    if (!esp || NFV.ehLocal()) return;
    var corpo = tela ? tela.querySelector('.nf-cal-corpo') : montarTela();
    if (!calEsp || abertaPara !== esp.id) {
      corpo.textContent = '';
      var membros = function () { return NFV.membros(); };
      calEsp = NFV.criarCalendario({
        modos: [['semana', 'Semana'], ['mes', 'Mês'], ['equipe', 'Equipe']], modo: 'semana', lateral: true,
        carregar: carregarEspaco, legenda: legendaEspaco,
        aoCriar: function (o) {
          var destinos = destinosDoEspaco();
          if (o.titulo && !o.detalhar) {
            var ini = new Date(o.dia); ini.setHours(0, o.minutos || 0, 0, 0);
            NFV.ev.salvar(destinos[0], { titulo: o.titulo, ini: ini, fim: new Date(ini.getTime() + 3600000), inteiro: false, participantes: membros().map(function (m) { return m.id; }) }, null)
              .then(function () { if (typeof toast === 'function') toast('Evento criado.', false); calEsp.recarregar(); })
              .catch(function (e) { if (typeof toast === 'function') toast(e.message, true); });
            return;
          }
          NFV.abrirModalEvento({ dia: o.dia, minutos: o.minutos, titulo: o.titulo || '', destinos: destinos, destinoId: destinos[0].id, conflitos: conflitosPara(function () { return calEsp; }, membros), aoSalvar: function () { calEsp.recarregar(); } });
        },
        aoAbrirEvento: function (E) {
          var destinos = destinosDoEspaco();
          NFV.abrirModalEvento({ evento: E, destinos: destinos, destinoId: E.fonteId, conflitos: conflitosPara(function () { return calEsp; }, membros), aoSalvar: function () { calEsp.recarregar(); } });
        },
        aoAbrirTarefa: abrirTarefaDoEspaco,
        rolagem: function () { return calEsp.el.querySelector(window.matchMedia('(max-width:980px)').matches ? '.nf-ct-area' : '.nf-ct-principal'); }
      });
      corpo.appendChild(calEsp.el);
      calEsp.el.style.flex = '1';
      abertaPara = esp.id;
    }
    document.getElementById('nfAgEspNome').textContent = esp.nome;
    document.getElementById('nfAgEspNota').textContent = 'Só quem participa de "' + esp.nome + '" vê esta agenda. Aparecem os eventos do espaço e de todos os projetos dele, além dos prazos e marcos das tarefas. Na visão Equipe você vê quem está livre em cada horário.';
    var sobre = document.documentElement.style.getPropertyValue('--on-acento');
    if (sobre) tela.style.setProperty('--on-acento', sobre.trim());
    calEsp.definir({ modo: 'semana', ref: U.hoje() });
    tela.classList.add('nf-aberto');
    document.body.classList.add('nf-cal-aberto');
    document.addEventListener('keydown', aoTeclar);
    calEsp.desenhar();
    calEsp.rolarAgora();
    calEsp.recarregar();
    calEsp.iniciar();
  }
  function fechar() {
    if (!tela) return;
    if (calEsp) { calEsp.fecharInline(); calEsp.parar(); }
    tela.classList.remove('nf-aberto');
    if (!(window.NowFindCalendario && document.getElementById('nfCal') && document.getElementById('nfCal').classList.contains('nf-aberto'))) document.body.classList.remove('nf-cal-aberto');
    document.removeEventListener('keydown', aoTeclar);
  }
  function aoTeclar(e) {
    if (!tela || !tela.classList.contains('nf-aberto')) return;
    if (document.querySelector('.nf-v-modal') || document.querySelector('.modal:not(.oculto)')) return;
    if (e.key === 'Escape') { if (calEsp.estado.inline) { calEsp.fecharInline(); return; } fechar(); return; }
    if (/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '')) return;
    if (e.key === 'ArrowLeft') { calEsp.passo(-1); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { calEsp.passo(1); e.preventDefault(); }
  }

  /* botão "Agenda" ao lado do Chat, dentro de cada espaço */
  (function () {
    var barra = document.querySelector('#espPainel .esp-direita');
    var antes = document.getElementById('btnChatEsp') || document.getElementById('btnPessoas');
    if (!barra || !antes || document.getElementById('btnAgendaEsp')) return;
    botaoAg = h('button', 'chip-filtro nf-ae-btn');
    botaoAg.type = 'button';
    botaoAg.id = 'btnAgendaEsp';
    botaoAg.title = 'Agenda do espaço: eventos, prazos e disponibilidade da equipe';
    var ic = h('span', 'nf-ico');
    ic.innerHTML = ICO.cal;
    botaoAg.appendChild(ic);
    botaoAg.appendChild(document.createTextNode('Agenda'));
    botaoAg.addEventListener('click', abrir);
    barra.insertBefore(botaoAg, antes);
  })();
  NFV.abrirAgendaEspaco = abrir;
})();
/* ===== AJUSTES 49 - FIM ===== */
    