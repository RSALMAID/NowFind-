/* ===== MENU DO CARTÃO E COR DO PROJETO =====
   Três pontos no cartão: trocar a cor, pausar, encerrar e excluir. A cor também se escolhe em Detalhes. */
(function(){
  function podeExcluir(){ return modoLocal() || (souDono() && !ehAvulso()); }
  function trocar(pid, cor){
    nfGravarProjeto(pid, { cor: cor });
    /* o projeto avulso mora sozinho num espaço: o cartão do espaço acompanha */
    if (!modoLocal() && ehAvulso()){ var m = {}; m[espacoAtual] = acharCorProjeto(cor); lembrarCores(m); }
  }
  function corAtual(pid){ return CORES_PROJETO[distribuirCores(projetosVizinhos())[pid]][0]; }
  function menu(ancora, pid){
    var e = NFCiclo.estado(nfProjeto(pid)), cores = el('div', 'pop-cores'), itens;
    cores.append(el('span', null, 'Cor do cartão'), escolhaDeCor(corAtual(pid), function(c){ trocar(pid, c); }));
    itens = [{ peca: cores }, { sep: true }];
    if (e === 'ativo') itens.push({ rot: 'Pausar projeto', aoClicar: function(){ NFCiclo.pausar(pid); } }, { rot: 'Encerrar projeto', aoClicar: function(){ NFCiclo.encerrar(pid); } });
    else itens.push({ rot: e === 'pausado' ? 'Retomar projeto' : 'Reabrir projeto', aoClicar: function(){ (e === 'pausado' ? NFCiclo.retomar : NFCiclo.reabrir)(pid); } });
    if (NFMover.pode(pid)) itens.push({ rot: 'Mover para outro ambiente', aoClicar: function(){ NFMover.escolher(pid); } });
    if (podeExcluir()) itens.push({ sep: true }, { rot: 'Excluir projeto', perigo: true, aoClicar: function(){ excluirProjEsp(pid); } });
    abrirMenu(ancora, itens);
  }

  var antes = renderHome;
  renderHome = function(){
    var r = antes.apply(this, arguments);
    $('gradeProj').querySelectorAll('.proj-card[data-pid]').forEach(function(c){
      var pid = c.dataset.pid, b = iconeCartao('mais');
      b.classList.add('pc-mais'); b.setAttribute('role', 'button'); b.tabIndex = 0; b.title = 'Opções do projeto'; b.setAttribute('aria-label', 'Opções do projeto ' + c.querySelector('.pc-nome').textContent); b.setAttribute('aria-haspopup', 'true');
      function abrir(ev){ ev.stopPropagation(); ev.preventDefault(); menu(b, pid); if (ev.type === 'keydown'){ var p = document.querySelector('.pop button'); if (p) p.focus(); } }
      b.addEventListener('click', abrir);
      b.addEventListener('keydown', function(ev){ if (ev.key === 'Enter' || ev.key === ' ') abrir(ev); });
      c.querySelector('.pc-topo').appendChild(b);
    });
    return r;
  };

  /* Detalhes: a cor muda na hora */
  var rot = el('label', null, 'Cor do cartão'), caixa = el('div', 'pc-cores-det'); $('peInNome').after(rot, caixa);
  var detAntes = preencherDetalhes;
  preencherDetalhes = function(){
    var r = detAntes.apply(this, arguments), pid = projEspAberto, tem = !!nfProjeto(pid); rot.hidden = caixa.hidden = !tem;
    caixa.replaceChildren(); if (tem) caixa.appendChild(escolhaDeCor(corAtual(pid), function(c){ trocar(pid, c); }));
    return r;
  };
})();
/* ===== MENU DO CARTÃO - FIM ===== */
