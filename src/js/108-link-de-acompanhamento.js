/* ===== LINK DE ACOMPANHAMENTO: quem recebe vê o andamento, sem conta e sem mexer ===== */
(function(){
  var C = NFCalculo, GUARDA = 'nowfind_links';
  /* o servidor não guarda o endereço, só o resumo dele: a cópia fica neste aparelho */
  function guardados(v){ try { if (v) localStorage.setItem(GUARDA, JSON.stringify(v)); return JSON.parse(localStorage.getItem(GUARDA) || '{}'); } catch(e){ return v || {}; } }
  function endereco(codigo){ return location.origin + '/acompanhar/#' + codigo; }
  async function api(caminho, corpo){
    var r = await fetch(URL_CONTA + '/acompanhar' + caminho, { method: corpo ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tokenAtual() }, body: corpo ? JSON.stringify(corpo) : undefined }), j = {};
    try { j = await r.json(); } catch(e){} if (!j.ok) throw new Error(j.erro || 'Não foi possível falar com o servidor agora.'); return j;
  }
  async function copiar(url){ try { await navigator.clipboard.writeText(url); nfAviso('Endereço copiado.'); } catch(e){ nfAviso('Toque no endereço e copie.'); } }
  function caixa(rotulo, marcada){ var l = el('label', 'nf-junto-sempre'), i = el('input'); i.type = 'checkbox'; i.checked = marcada; l.append(i, el('span', null, rotulo)); l.i = i; return l; }
  function blocoEndereco(url){
    var b = el('div', 'nf-endereco'), i = el('input'), a = el('div', 'nf-rodada-bts'); i.readOnly = true; i.value = url; i.setAttribute('aria-label', 'Endereço do link'); i.onfocus = function(){ i.select(); };
    a.appendChild(nfBotao('Copiar', 'prim', function(){ copiar(url); })); if (navigator.share) a.appendChild(nfBotao('Enviar', '', function(){ navigator.share({ url: url }).catch(function(){}); }));
    var v = el('a', 'nf-bt', 'Ver como fica'); v.href = url; v.target = '_blank'; v.rel = 'noopener'; a.appendChild(v); b.append(i, a); return b;
  }
  function abrir(){
    var pid = projEspAberto, local = NFV.ehLocal(), esp = local ? null : espacoAtual;
    NFPlano.pedir('equipe', 'Cria um endereço para o cliente ou o chefe ver o andamento do projeto, sem conta. Você escolhe o que aparece e até quando.', async function(){
      var j = nfJanela('Link de acompanhamento', 'nf-larga'), links; j.corpo.appendChild(el('p', null, 'Carregando…')); j.abrir();
      try { links = (await api('')).links; } catch(e){ j.corpo.replaceChildren(el('p', null, e.message)); return; }
      desenhar(links);
      function desenhar(links, novo){
        var meus = links.filter(function(l){ return l.projeto_id === pid && (l.espaco_id || null) === esp; }), g = guardados();
        j.corpo.replaceChildren(el('p', null, 'Quem tiver o endereço vê o andamento de “' + NFV.nomeProjeto(pid) + '”, sem conta e sem poder mexer.'));
        if (novo) j.corpo.append(el('h4', null, 'Pronto. Envie este endereço'), blocoEndereco(endereco(novo)));
        meus.forEach(function(l){
          var s = el('div', 'nf-rodada'), a = el('div', 'nf-rodada-bts'), cod = g[l.id];
          s.append(el('strong', null, 'Ativo até ' + C.br(C.num(l.ate))), el('p', null, (l.visitas ? 'Aberto ' + C.plural(l.visitas, 'vez', 'vezes') + '.' : 'Ainda não foi aberto.') + ' Mostra ' + mostra(l.opcoes) + '.'));
          if (cod && cod !== novo) a.appendChild(nfBotao('Copiar endereço', '', function(){ copiar(endereco(cod)); })); else if (!cod) s.appendChild(el('p', null, 'O endereço foi criado em outro aparelho. Perdeu? Desligue e crie outro.'));
          a.appendChild(nfBotao('Desligar link', 'nf-bt-leve', async function(){ try { var r = await api('/desligar', { id: l.id }); delete g[l.id]; guardados(g); nfAviso('Link desligado. Quem tentar abrir não vê mais nada.'); desenhar(r.links); } catch(e){ nfAviso(e.message); } })); s.appendChild(a); j.corpo.appendChild(s);
        });
        if (novo) return;
        var f = el('div'), t = caixa('Mostrar a lista de tarefas', false), d = caixa('Mostrar as datas', true), at = caixa('Mostrar o que está atrasado', false), l1 = el('label', 'nf-campo'), m = el('textarea'), l2 = el('label', 'nf-campo'), ate = el('input'), pe = el('div', 'nf-jan-pe'), ok;
        m.rows = 2; m.maxLength = 400; ate.type = 'date'; ate.min = C.iso(C.hojeN()); ate.max = C.iso(C.hojeN() + 365); ate.value = C.iso(C.hojeN() + 30);
        l1.append(el('span', null, 'Recado para quem vai ver (opcional)'), m); l2.append(el('span', null, 'Vale até'), ate);
        ok = nfBotao('Criar link', 'prim', async function(){
          if (!prazoValido(ate.value) || ate.value < ate.min || ate.value > ate.max){ ate.reportValidity(); return; } ok.disabled = true;
          try { var r = await api('/criar', { espaco_id: esp, projeto_id: pid, ate: ate.value, opcoes: { tarefas: t.i.checked, datas: d.i.checked, atrasos: at.i.checked, mensagem: m.value.trim() } }); g[r.links[0].id] = r.codigo; guardados(g); desenhar(r.links, r.codigo); }
          catch(e){ ok.disabled = false; nfAviso(e.message); }
        });
        pe.append(ok, nfBotao('Cancelar', '', j.fechar));
        f.append(el('h4', null, meus.length ? 'Criar outro' : 'O que aparece'), el('p', null, 'O nome do projeto e quantas tarefas estão prontas sempre aparecem. Nomes de pessoas, descrições, notas, arquivos e comentários nunca aparecem.'), t, d, at, l1, l2, pe); j.corpo.appendChild(f);
      }
    });
  }
  function mostra(o){ var l = ['o progresso']; if (o.tarefas) l.push('as tarefas'); if (o.datas) l.push('as datas'); if (o.atrasos) l.push('os atrasos'); return l.length > 1 ? l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1] : l[0]; }
  NFAnalise.ferramenta(4, 'Link de acompanhamento', 'Para mostrar o andamento a quem não usa o app', abrir);
})();
/* ===== LINK DE ACOMPANHAMENTO - FIM ===== */
