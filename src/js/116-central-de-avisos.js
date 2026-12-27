/* ===== CENTRAL DE NOTIFICAÇÕES (o sino) =====
   Junta num lugar só o que pede atenção. Cada parte do app entrega os seus itens em nfFontesDeAviso.
   O número do sino conta só o que a pessoa ainda não viu: abrir a central marca tudo como visto. */
var NFAvisos = window.NFAvisos = (function(){
  var GRUPOS = ['Convites', 'Atrasadas', 'Hoje', 'Próximos dias', 'Mensagens', 'NowFind'], POR_GRUPO = 5;
  var janela = null, novos = {}, inteiros = {};
  function chave(){ return 'nowfind_avisos_vistos_' + (usuario ? usuario.id : ''); }
  function vistos(){ try { return JSON.parse(localStorage.getItem(chave())) || {}; } catch(e){ return {}; } }
  function juntar(){
    var l = [];
    if (usuario) nfFontesDeAviso.forEach(function(f){ l = l.concat(f.itens()); });
    return l.sort(function(a, b){ return (a.ordem || 0) - (b.ordem || 0); });
  }
  function contar(){ var v = vistos(); return juntar().filter(function(i){ return i.conta && !v[i.chave]; }).length; }
  function marcarVistos(itens){
    var v = {};
    itens.forEach(function(i){ if (i.conta) v[i.chave] = 1; });
    try { localStorage.setItem(chave(), JSON.stringify(v)); } catch(e){}
    if (window.nfPintarSino) nfPintarSino();
  }

  function linha(i){
    var l = el('div', 'nf-nt-i' + (novos[i.chave] ? ' nova' : '') + (i.grupo === 'Atrasadas' ? ' tarde' : '')), ab = el('button', 'nf-nt-ab'), tx = el('span');
    ab.type = 'button'; tx.append(el('b', null, i.titulo || 'Sem título'), el('small', null, i.sub)); ab.appendChild(tx);
    if (i.concluir){
      var c = el('button', 'nf-nt-ok'); c.type = 'button'; c.setAttribute('aria-label', 'Concluir: ' + i.titulo);
      c.addEventListener('click', function(){ i.concluir(); desenhar(); nfAviso('Tarefa concluída.', [['Desfazer', function(){ i.desfazer(); if (janela) desenhar(); }]]); });
      l.appendChild(c);
    } else { var ic = el('span', 'nf-nt-ic'); ic.appendChild(NFConfig.icone(i.icone)); l.appendChild(ic); }
    l.appendChild(ab);
    if (i.abrir) ab.addEventListener('click', function(){ janela.close(); i.abrir(); }); else ab.disabled = true;
    if (novos[i.chave]){ var p = el('i', 'nf-nt-novo'); p.setAttribute('role', 'img'); p.setAttribute('aria-label', 'Nova'); l.appendChild(p); }
    if (i.botoes){
      var g = el('div', 'nf-nt-bts');
      i.botoes.forEach(function(b, n){ g.appendChild(nfBotao(b[0], n ? '' : 'prim', async function(){ g.querySelectorAll('button').forEach(function(x){ x.disabled = true; }); await b[1](); if (janela) desenhar(); })); });
      l.appendChild(g);
    }
    return l;
  }
  function desenhar(){
    var corpo = janela.querySelector('.nf-nt-corpo'), itens = juntar(), v = vistos(), topo = corpo.scrollTop;
    itens.forEach(function(i){ if (i.conta && !v[i.chave]) novos[i.chave] = 1; });
    corpo.replaceChildren();
    GRUPOS.forEach(function(g){
      var l = itens.filter(function(i){ return i.grupo === g; }); if (!l.length) return;
      var s = el('section'), t = el('h3', null, g); if (l.length > 1) t.appendChild(el('span', null, String(l.length))); s.appendChild(t);
      l.slice(0, inteiros[g] ? l.length : POR_GRUPO).forEach(function(i){ s.appendChild(linha(i)); });
      if (l.length > POR_GRUPO && !inteiros[g]){ var m = el('button', 'nf-nt-mais', 'Ver mais ' + (l.length - POR_GRUPO)); m.type = 'button'; m.addEventListener('click', function(){ inteiros[g] = true; desenhar(); }); s.appendChild(m); }
      corpo.appendChild(s);
    });
    if (!itens.length){ var z = el('div', 'nf-nt-vazio'); z.append(NFConfig.icone('avisos'), el('b', null, 'Tudo em dia'), el('p', null, 'Prazos, compromissos, convites e mensagens aparecem aqui.')); corpo.appendChild(z); }
    corpo.scrollTop = topo;
    marcarVistos(itens);
  }

  function abrir(sino){
    if (janela || !usuario) return;
    var d = janela = el('dialog', 'nf-nt'), topo = el('div', 'nf-nt-topo'), t = el('h2', null, 'Notificações'), r = sino.getBoundingClientRect(), cel = window.NowFindCelular, pe;
    novos = {}; inteiros = {};
    d.setAttribute('aria-labelledby', 'nfNtTitulo'); t.id = 'nfNtTitulo'; t.tabIndex = -1;
    function ic(nome, rotulo, f){ var b = el('button', 'nf-nt-bt'); b.type = 'button'; b.dataset.acao = nome; b.setAttribute('aria-label', rotulo); b.title = rotulo; b.appendChild(NFConfig.icone(nome)); b.addEventListener('click', f); return b; }
    topo.append(t, ic('config', 'Configurar notificações', function(){ d.close(); NFConfig.abrir('avisos'); }), ic('fechar', 'Fechar', function(){ d.close(); }));
    d.append(topo, el('div', 'nf-nt-corpo'));
    if (cel && cel.suporte().ok && cel.estado().verificado && !cel.estado().ativo){
      pe = el('div', 'nf-nt-pe'); pe.append(el('span', null, 'Receba os lembretes com o app fechado'), nfBotao('Ligar', '', function(){ d.close(); NFConfig.abrir('avisos'); })); d.appendChild(pe);
    }
    /* no computador, a central abre embaixo do sino */
    d.style.setProperty('--x', Math.max(12, Math.round(document.documentElement.clientWidth - r.right)) + 'px'); d.style.setProperty('--y', Math.round(r.bottom + 8) + 'px');
    d.addEventListener('click', function(e){ if (e.target === d) d.close(); });
    d.addEventListener('close', function(){ janela = null; d.remove(); if (sino.isConnected) sino.focus({ preventScroll: true }); });
    document.body.appendChild(d); d.showModal(); t.focus({ preventScroll: true });
    desenhar();
    Promise.all(nfFontesDeAviso.map(function(f){ return f.atualizar && f.atualizar(); })).then(function(){ if (janela === d) desenhar(); }, function(){});
  }

  /* ---------- as tarefas ---------- */
  function atraso(prazo, hoje){
    var n = Math.round((Date.parse(hoje) - Date.parse(prazo)) / 86400000);
    return n < 1 ? 'Vence hoje' : n === 1 ? 'Venceu ontem' : 'Venceu há ' + n + ' dias';
  }
  nfFontesDeAviso.push({ itens: function(){
    var hoje = homeDataLocalISO(new Date()), l = [];
    function por(t, onde, mais){
      if (t.status === 'realizado' || t.status === 'validado' || !prazoEhData(t.prazo) || t.prazo > hoje) return;
      var tarde = t.prazo < hoje;
      l.push(Object.assign({
        grupo: tarde ? 'Atrasadas' : 'Hoje', chave: 'tarefa|' + t.id + '|' + t.prazo, conta: tarde, titulo: t.texto,
        sub: [atraso(t.prazo, hoje)].concat(onde).filter(Boolean).join(', '), icone: 'agendas',
        /* urgentes primeiro, depois as que venceram há menos tempo; as de hoje vêm depois dos compromissos */
        ordem: tarde ? (t.urgente ? 0 : 1e9) + (Date.parse(hoje) - Date.parse(t.prazo)) / 1000 : 9e15
      }, mais));
    }
    nfSoAtivas(dados.itens || []).forEach(function(t){
      var p = t.projetoId ? acharProjeto(t.projetoId) : null, antes = t.status;
      por(t, [p ? p.nome : (t.tipo === 'profissional' ? 'Profissional' : 'Pessoal')], {
        abrir: function(){ abrirCaptura(t.id); }, concluir: function(){ mover(t.id, 'realizado'); }, desfazer: function(){ mover(t.id, antes); }
      });
    });
    /* dentro de uma equipe, também o que está atrasado nela */
    if (nfEscopoAmbiente() === 'compartilhado' && !espNaHub && espacoSelecionado()) Object.keys(projEsp).forEach(function(pid){
      var p = projEsp[pid].dados; if (p.ciclo && p.ciclo.estado !== 'ativo') return;
      (p.tarefas || []).forEach(function(t){ por(t, [nomeProj(pid, p), espacoSelecionado().nome], { abrir: function(){ abrirTarefaEsp(t.id, pid); } }); });
    });
    return l;
  } });

  return { abrir: abrir, contar: contar, aberta: function(){ return !!janela; } };
})();
if (window.nfPintarSino) nfPintarSino();
/* ===== CENTRAL DE NOTIFICAÇÕES - FIM ===== */
