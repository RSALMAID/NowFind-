/* AJUSTES 66 - "Meu plano" nas Configurações: ver o plano, assinar e cancelar */
(function(){
  var NOME = { gratis: 'Grátis', equipe: 'Time', pro: 'Pro' };
  var caixa = null, estado = null, ocupado = false;

  function api(caminho, metodo, corpo){
    return fetch(URL_CONTA + caminho, {
      method: metodo || 'GET',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tokenAtual() },
      body: corpo ? JSON.stringify(corpo) : undefined
    }).then(function(r){ return r.json().catch(function(){ return {}; }); });
  }
  function dinheiro(n){ return 'R$ ' + String(n).replace('.', ','); }
  function dataBR(iso){ var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('pt-BR'); }

  function montar(){
    if (caixa) return true;
    var topo = document.getElementById('cfgMenu');
    if (!topo) return false;
    caixa = el('section', 'nf-plano');
    topo.parentNode.insertBefore(caixa, topo.nextSibling);
    return true;
  }

  function msg(texto, erro){
    var m = caixa.querySelector('.nf-plano-msg');
    if (!m){ m = el('p', 'nf-plano-msg'); caixa.appendChild(m); }
    m.textContent = texto || '';
    m.className = 'nf-plano-msg' + (erro ? ' erro' : '');
  }

  function formulario(plano, ciclo, rotulo){
    var f = el('form', 'nf-plano-form');
    f.appendChild(el('b', null, 'Assinar ' + NOME[plano] + ' · ' + rotulo));
    var lab = el('label', null, 'Seu CPF (exigido para emitir a cobrança)');
    var inp = el('input'); inp.type = 'text'; inp.inputMode = 'numeric'; inp.placeholder = '000.000.000-00'; inp.maxLength = 14;
    inp.autocomplete = 'off';
    inp.addEventListener('input', function(){
      var d = inp.value.replace(/\D/g, '').slice(0, 11);
      inp.value = d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');
    });
    lab.appendChild(inp); f.appendChild(lab);
    var periodo = ciclo === 'anual' ? 'todo ano' : 'todo mês';
    var info = el('p', 'dica nf-plano-condicoes');
    info.appendChild(document.createTextNode('A assinatura renova sozinha ' + periodo + ', no mesmo valor, até você cancelar nesta mesma tela. Cancelando, o plano segue até o fim do período pago. Nos primeiros 7 dias, você pode desistir com devolução integral, também por aqui. Ao continuar, você concorda com os '));
    var lt = el('a', null, 'Termos de Uso'); lt.href = '/termos.html'; lt.target = '_blank'; lt.rel = 'noopener';
    var lp = el('a', null, 'Política de Privacidade'); lp.href = '/privacidade.html'; lp.target = '_blank'; lp.rel = 'noopener';
    info.appendChild(lt); info.appendChild(document.createTextNode(' e a ')); info.appendChild(lp); info.appendChild(document.createTextNode('.'));
    f.appendChild(info);
    var bt = el('button', 'nf-plano-btn', 'Ir para o pagamento'); bt.type = 'submit';
    var vo = el('button', 'nf-plano-link', 'Voltar'); vo.type = 'button';
    vo.addEventListener('click', function(){ desenhar(); });
    f.appendChild(bt); f.appendChild(vo);
    f.addEventListener('submit', function(e){
      e.preventDefault();
      if (ocupado) return;
      ocupado = true; bt.disabled = true; bt.textContent = 'Abrindo...';
      api('/assinar', 'POST', { plano: plano, ciclo: ciclo, cpf: inp.value }).then(function(r){
        ocupado = false;
        if (r.ok && r.url){ window.location.href = r.url; return; }
        bt.disabled = false; bt.textContent = 'Ir para o pagamento';
        msg(r.erro || 'Não foi possível abrir o pagamento agora.', true);
      }).catch(function(){ ocupado = false; bt.disabled = false; bt.textContent = 'Ir para o pagamento'; msg('Sem conexão. Tente de novo.', true); });
    });
    return f;
  }

  /* um cartão por plano; quando há mais de um jeito de pagar, cada um tem o seu botão */
  function opcao(plano, titulo, inclui, formas){
    var o = el('div', 'nf-plano-op'), u = el('ul');
    o.append(el('b', null, titulo), el('strong', null, dinheiro(formas[0][1]) + '/mês'));
    inclui.forEach(function(x){ u.appendChild(el('li', null, x)); }); o.appendChild(u);
    if (!estado.pagamento_ligado) return o;
    formas.forEach(function(f, i){
      var bt = el('button', 'nf-plano-btn' + (i ? ' nf-plano-btn2' : ''), formas.length < 2 ? 'Assinar' : i ? 'Por ano: ' + dinheiro(f[1]) : 'Por mês: ' + dinheiro(f[1])); bt.type = 'button';
      bt.addEventListener('click', function(){
        caixa.innerHTML = '';
        caixa.appendChild(el('h3', null, 'Meu plano'));
        caixa.appendChild(formulario(plano, f[0], dinheiro(f[1]) + (f[0] === 'anual' ? ' por ano' : ' por mês')));
      });
      o.appendChild(bt); if (f[2]) o.appendChild(el('small', null, f[2]));
    });
    return o;
  }

  function desenhar(){
    if (!caixa) return;
    caixa.innerHTML = '';
    caixa.appendChild(el('h3', null, 'Meu plano'));
    if (!estado){ caixa.appendChild(el('p', 'dica', 'Carregando...')); return; }
    var topo = el('div', 'nf-plano-atual');
    topo.appendChild(el('strong', null, estado.proprietario ? 'Pro · Proprietário' : NOME[estado.plano] || estado.plano));
    var st = estado.assinatura && estado.assinatura.status;
    var linha = estado.valido_ate ? ('válido até ' + dataBR(estado.valido_ate)) : (estado.plano === 'gratis' ? 'Tarefas, projetos, agenda e a análise de cada projeto. Sem IA e sem espaços próprios.' : 'sem data de vencimento');
    if (estado.proprietario) linha = 'Vitalício · Sem cobrança ou renovação';
    if (st === 'cancelada' && estado.valido_ate) linha += ' · renovação cancelada';
    if (st === 'aguardando') linha = 'aguardando a confirmação do pagamento';
    if (st === 'atrasada') linha += ' · pagamento em atraso';
    topo.appendChild(el('span', null, linha));
    caixa.appendChild(topo);

    if (estado.proprietario) {
      var gestao = el('a','nf-plano-link','Abrir painel de gestão →'); gestao.href = '/gestao/'; caixa.appendChild(gestao);
      caixa.appendChild(el('p','dica','Espaços e grupos ilimitados, Study completo e Library sem limite de livros. A cota de IA do Pro vale para toda a conta.'));
      return;
    }
    if (estado.plano === 'equipe' || estado.plano === 'pro') {
      caixa.appendChild(el('p','dica','Study incluído sem custo adicional. Grupos ilimitados e tutor com a cota de IA do plano.'));
    }
    if (!estado.pagamento_ligado) return;
    var opcoes = el('div', 'nf-plano-ops');
    var pm = estado.precos.pro.mensal, pa = estado.precos.pro.anual;
    if (estado.plano !== 'equipe') opcoes.appendChild(opcao('equipe', 'Time', ['1 espaço compartilhado, com chat e agenda', 'Reunião do projeto: a decisão vira tarefa', 'O que falta no projeto, com a equipe e com IA', 'Diagnóstico de riscos nos seus projetos', '1 link para quem só acompanha', 'Study: grupos sem limite e tutor de IA', 'Muse conectado às tarefas e ao Study', '30 pedidos de IA por dia'], [['mensal', estado.precos.equipe.mensal]]));
    if (estado.plano !== 'pro') opcoes.appendChild(opcao('pro', 'Pro', ['Tudo do Time', 'Espaços compartilhados sem limite', 'Todos os projetos em uma tela', 'Projeto novo a partir de um antigo', 'Até 50 links de acompanhamento', '100 livros no Library', '100 pedidos de IA por dia'], [['mensal', pm], ['anual', pa, pm * 12 > pa ? 'No ano, sai R$ ' + (pm * 12 - pa) + ' mais barato que pagar por mês.' : '']]));
    if (opcoes.children.length) caixa.appendChild(opcoes);

    if (estado.desistir_ate){
      var ds = el('div', 'nf-plano-desistir');
      ds.appendChild(el('p', 'dica', 'Você está no prazo de 7 dias para desistir (até ' + dataBR(estado.desistir_ate) + '). Desistindo, devolvemos todo o valor pago e o plano é encerrado na hora.'));
      var bd = el('button', 'nf-plano-link', 'Desistir e receber o reembolso'); bd.type = 'button';
      bd.addEventListener('click', function(){
        nfConfirmarSaida('Desistir da assinatura?', 'O valor pago será devolvido pelo mesmo meio de pagamento e o plano volta para o Grátis agora.', 'Desistir e receber o reembolso').then(function(m){
        if (!m) return;
        bd.disabled = true; bd.textContent = 'Processando...';
        api('/desistir', 'POST', { alvo: 'plano', motivo: m.motivo, comentario: m.comentario }).then(function(r){
          if (r.ok){ carregar(); msg('Pronto. O reembolso foi solicitado ao Asaas. No cartão, o estorno aparece na fatura conforme o banco; no Pix, volta para a conta de origem.'); }
          else { bd.disabled = false; bd.textContent = 'Desistir e receber o reembolso'; msg(r.erro || 'Não foi possível desistir agora.', true); }
        }).catch(function(){ bd.disabled = false; bd.textContent = 'Desistir e receber o reembolso'; msg('Sem conexão. Tente de novo.', true); });
        });
      });
      ds.appendChild(bd);
      caixa.appendChild(ds);
    }
    if (st === 'ativa' || st === 'atrasada'){
      var c = el('button', 'nf-plano-link', 'Cancelar renovação'); c.type = 'button';
      c.addEventListener('click', function(){
        nfConfirmarSaida('Cancelar a renovação?', 'Seu plano continua valendo até a data acima e não será cobrado de novo.', 'Cancelar renovação').then(function(m){
          if (!m) return;
          api('/cancelar-assinatura', 'POST', { motivo: m.motivo, comentario: m.comentario }).then(function(r){
            if (r.ok){ carregar(); } else msg(r.erro || 'Não foi possível cancelar agora.', true);
          });
        });
      });
      caixa.appendChild(c);
    }
    caixa.appendChild(el('p', 'dica', 'Você paga por cartão, Pix ou boleto, em página segura do Asaas. O NowFind não guarda dados do seu cartão.'));
  }

  function carregar(){
    if (!montar()) return;
    desenhar();
    api('/assinatura').then(function(r){
      if (r && r.ok){ estado = r; desenhar(); }
      else if (caixa) { caixa.textContent = 'Não foi possível carregar a assinatura. Reabra a seção para tentar novamente.'; }
    }).catch(function(){ if (caixa) caixa.textContent = 'Não foi possível carregar a assinatura. Reabra a seção para tentar novamente.'; });
  }

  if (new URLSearchParams(location.search).get('plano') === 'study') {
    function abrirPlanoStudy(){
      if (!tokenAtual() || $('app').classList.contains('oculto')) return;
      document.removeEventListener('nf:tela', abrirPlanoStudy);
      var endereco=new URL(location.href);
      endereco.searchParams.delete('plano');
      history.replaceState(history.state,'',endereco);
      $('btnConfigHome').click();
      selecionar('plano');
    }
    document.addEventListener('nf:tela', abrirPlanoStudy);
    window.addEventListener('load',function(){
      if(new URLSearchParams(location.search).get('plano')==='study') abrirPlanoStudy();
    },{once:true});
  }
  var menu = document.getElementById('cfgMenu');
  var folha = menu.parentElement;
  function selecionar(painel){
    folha.dataset.painel = painel;
    folha.scrollTop = 0;
    Array.from(menu.children).forEach(function(b){
      b.setAttribute('aria-pressed', String(b.dataset.painel === painel));
    });
    if (painel === 'plano') {
      estado = null;
      carregar();
    }
  }
  menu.addEventListener('click', function(e){
    var botao = e.target.closest('button');
    if (botao && botao.dataset.painel !== folha.dataset.painel) selecionar(botao.dataset.painel);
  });
  new MutationObserver(function(){
    if ($('modalConfig').classList.contains('oculto')) selecionar('visual');
  }).observe($('modalConfig'), {attributes:true, attributeFilter:['class']});
})();
