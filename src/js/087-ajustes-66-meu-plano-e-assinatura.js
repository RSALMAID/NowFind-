/* Configurações › Assinatura: ver o plano, assinar, cancelar e desistir */
(function(){
  var NOME = { gratis: 'Grátis', equipe: 'Time', pro: 'Pro' };
  var caixa = document.getElementById('cfgPlano'), estado = null, ocupado = false;

  function api(caminho, metodo, corpo){
    return fetch(URL_CONTA + caminho, {
      method: metodo || 'GET',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tokenAtual() },
      body: corpo ? JSON.stringify(corpo) : undefined
    }).then(function(r){ return r.json().catch(function(){ return {}; }); });
  }
  function dinheiro(n){ return 'R$ ' + String(n).replace('.', ','); }
  function dataBR(iso){ var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('pt-BR'); }

  function msg(texto, erro){
    var m = caixa.querySelector('.nf-plano-msg');
    if (!m){ m = el('p'); caixa.appendChild(m); }
    m.textContent = texto || '';
    m.className = 'cfg-recado nf-plano-msg ' + (erro ? 'erro' : 'certo');
    m.scrollIntoView({ block: 'nearest' });
  }

  function formulario(plano, ciclo, rotulo){
    var f = el('form', 'nf-plano-form');
    f.appendChild(el('b', null, 'Assinar ' + NOME[plano] + ', ' + rotulo));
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
        caixa.replaceChildren(formulario(plano, f[0], dinheiro(f[1]) + (f[0] === 'anual' ? ' por ano' : ' por mês')));
      });
      o.appendChild(bt); if (f[2]) o.appendChild(el('small', null, f[2]));
    });
    return o;
  }

  function desenhar(){
    caixa.replaceChildren();
    if (!estado){ caixa.appendChild(el('p', 'cfg-nota', 'Carregando…')); return; }
    var C = NFConfig, st = estado.assinatura && estado.assinatura.status, ate = estado.valido_ate && dataBR(estado.valido_ate);
    var topo = el('div', 'nf-plano-atual');
    topo.append(el('strong', null, estado.proprietario ? 'Pro, proprietário' : NOME[estado.plano] || estado.plano), el('span', null,
      estado.proprietario ? 'Vitalício, sem cobrança.'
      : st === 'aguardando' ? 'Aguardando a confirmação do pagamento.'
      : ate ? (st === 'cancelada' ? 'Vale até ' + ate + '. A renovação está cancelada.' : st === 'atrasada' ? 'Vale até ' + ate + '. O pagamento está em atraso.' : st === 'ativa' ? 'Vale até ' + ate + ' e renova sozinho.' : 'Vale até ' + ate + '.')
      : estado.plano === 'gratis' ? 'Tarefas, projetos, agenda e a análise de cada projeto. Sem IA e sem espaços próprios.' : 'Sem data de vencimento.'));
    caixa.appendChild(topo);
    if (estado.proprietario) { C.bloco(caixa, null, 'Espaços e grupos ilimitados, Study completo e Library sem limite de livros. A cota de IA do Pro vale para toda a conta.').appendChild(C.acao('Abrir painel de gestão', null, '/gestao/')); return; }
    if (!estado.pagamento_ligado) return;

    var opcoes = el('div', 'nf-plano-ops'), pm = estado.precos.pro.mensal, pa = estado.precos.pro.anual;
    if (estado.plano === 'gratis') opcoes.appendChild(opcao('equipe', 'Time', ['1 espaço compartilhado, com chat e agenda', 'Reunião do projeto: a decisão vira tarefa', 'O que falta no projeto, com a equipe e com IA', 'Diagnóstico de riscos nos seus projetos', '1 link para quem só acompanha', 'Study: perguntas criadas com IA, tutor e grupos sem limite', 'Muse conectado às tarefas e ao Study', '30 pedidos de IA por dia'], [['mensal', estado.precos.equipe.mensal]]));
    if (estado.plano !== 'pro') opcoes.appendChild(opcao('pro', 'Pro', ['Tudo do Time', 'Espaços compartilhados sem limite', 'Todos os projetos em uma tela', 'Projeto novo a partir de um antigo', 'Até 50 links de acompanhamento', '100 livros no Library', '100 pedidos de IA por dia'], [['mensal', pm], ['anual', pa, pm * 12 > pa ? 'No ano, sai R$ ' + (pm * 12 - pa) + ' mais barato que pagar por mês.' : '']]));
    if (opcoes.children.length) caixa.append(el('h3', 'cfg-tit', estado.plano === 'gratis' ? 'Planos' : 'Mudar de plano'), opcoes);

    var renova = st === 'ativa' || st === 'atrasada';
    if (renova || estado.desistir_ate){
      var b = C.bloco(caixa, 'Gerenciar');
      if (renova) b.appendChild(C.acao('Cancelar a renovação', ate ? 'O plano continua até ' + ate : null, function(){
        nfConfirmarSaida('Cancelar a renovação?', 'Seu plano continua valendo' + (ate ? ' até ' + ate : ' até o fim do período pago') + ' e não será cobrado de novo.', 'Cancelar a renovação').then(function(m){
          if (m) enviar('/cancelar-assinatura', { motivo: m.motivo, comentario: m.comentario }, 'Renovação cancelada.', 'Não foi possível cancelar agora.');
        });
      }));
      if (estado.desistir_ate) b.appendChild(C.acao('Desistir e receber o reembolso', 'Até ' + dataBR(estado.desistir_ate) + '. Devolvemos todo o valor pago e o plano termina na hora', function(){
        nfConfirmarSaida('Desistir da assinatura?', 'O valor pago será devolvido pelo mesmo meio de pagamento e o plano volta para o Grátis agora.', 'Desistir e receber o reembolso').then(function(m){
          if (m) enviar('/desistir', { alvo: 'plano', motivo: m.motivo, comentario: m.comentario }, 'Pronto. O reembolso foi pedido ao Asaas. No cartão, o estorno aparece na fatura conforme o banco; no Pix, volta para a conta de origem.', 'Não foi possível desistir agora.');
        });
      }, 'cfg-perigo'));
      /* o servidor troca a assinatura na hora: oferecer o Time a quem está no Pro cortaria o período já pago */
      if (estado.plano === 'pro' && renova) caixa.appendChild(el('p', 'cfg-nota', 'Quer trocar pelo Time? Cancele a renovação e assine o Time quando o Pro terminar.'));
    }
    caixa.appendChild(el('p', 'cfg-nota', 'Você paga por cartão, Pix ou boleto, em página segura do Asaas. O NowFind não guarda dados do seu cartão.'));
  }
  function enviar(caminho, corpo, certo, errado){
    if (ocupado) return;
    ocupado = true; caixa.setAttribute('aria-busy', 'true');
    api(caminho, 'POST', corpo).then(function(r){
      if (!r.ok) return msg(r.erro || errado, true);
      return consultar(true).then(function(){ msg(certo); });
    }).catch(function(){ msg('Sem conexão. Tente de novo.', true); }).finally(function(){ ocupado = false; caixa.removeAttribute('aria-busy'); });
  }

  /* enquanto a resposta nova não chega, fica na tela a que já se tinha */
  function carregar(){
    if (caixa.querySelector('.nf-plano-form')) return;
    desenhar(); consultar(true);
  }
  function consultar(avisar){
    function falhou(){ if (avisar && !estado) caixa.replaceChildren(el('p', 'cfg-recado erro', 'Não foi possível carregar a assinatura. Abra esta página de novo para tentar.')); }
    return api('/assinatura').then(function(r){
      if (!r || !r.ok) return falhou();
      estado = r; NFConfig.valor('plano', NOME[r.plano]);
      if (avisar && !caixa.querySelector('.nf-plano-form')) desenhar();
    }).catch(falhou);
  }
  NFConfig.quando('plano', carregar);
  NFConfig.quando('', function(){ if (!estado) consultar(); });

  if (new URLSearchParams(location.search).get('plano') === 'study') {
    function abrirPlanoStudy(){
      if (!tokenAtual() || $('app').classList.contains('oculto')) return;
      document.removeEventListener('nf:tela', abrirPlanoStudy);
      var endereco=new URL(location.href);
      endereco.searchParams.delete('plano');
      history.replaceState(history.state,'',endereco);
      NFConfig.abrir('plano');
    }
    document.addEventListener('nf:tela', abrirPlanoStudy);
    window.addEventListener('load',function(){
      if(new URLSearchParams(location.search).get('plano')==='study') abrirPlanoStudy();
    },{once:true});
  }
})();
