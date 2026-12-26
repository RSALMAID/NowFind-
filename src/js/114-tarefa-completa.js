/* ===== MOTIVO DA MUDANÇA DE DATA =====
   Primeira data não precisa de motivo. Trocar ou tirar uma data que já existia, sim, venha de onde vier a mudança.
   t.datas = [{ em, por, motivo, de: [início, prazo], para: [início, prazo] }], da mais antiga para a mais nova. */
var NFDatas = window.NFDatas = (function(){
  var C = NFCalculo, PRONTOS = ['Esperando uma resposta', 'Levou mais tempo que o previsto', 'Mudou a prioridade', 'A data estava errada'], campos = {};
  function v(x){ return prazoValido(x) ? x : null; }
  function par(t){ return [v(t.inicio), v(t.prazo)]; }
  function depois(t, m){ return [m.inicio === undefined ? v(t.inicio) : v(m.inicio), m.prazo === undefined ? v(t.prazo) : v(m.prazo)]; }
  function precisa(de, para){ return !!(de[0] && de[0] !== para[0] || de[1] && de[1] !== para[1]); }
  function novas(t, de, para, motivo){
    var l = Array.isArray(t.datas) ? t.datas : [];
    if (motivo === false) return l.slice(0, -1); /* desfazer: a mudança deixa de existir */
    return l.concat([{ em: agora(), por: meuId(), motivo: String(motivo || '').trim().slice(0, 300), de: de, para: para }]).slice(-60);
  }
  /* t já está com a data nova; de é o par de antes */
  function registrar(t, de, motivo){ var para = par(t); if (precisa(de, para)) t.datas = novas(t, de, para, motivo); }
  function unir(a, b){ var m = {}; (a || []).concat(b || []).forEach(function(x){ if (x && x.em) m[x.em + '|' + x.por + '|' + (x.para || []).join()] = x; }); return Object.keys(m).sort().map(function(k){ return m[k]; }).slice(-60); }
  function dia(x){ return x ? C.br(C.num(x)) : 'sem data'; }
  function trocas(de, para){ var r = []; if (de[1] !== para[1]) r.push(dia(de[1]) + ' → ' + dia(para[1])); if (de[0] !== para[0]) r.push('início ' + dia(de[0]) + ' → ' + dia(para[0])); return r.join(', '); }

  /* campo com motivos prontos, usado na janela da tarefa e na pergunta */
  function campo(){
    var c = el('div', 'nf-motivo'), l = el('label', 'nf-campo'), t = el('textarea'), g = el('div', 'nf-motivo-pr');
    t.rows = 2; t.maxLength = 300; t.placeholder = 'O que aconteceu?'; l.append(el('span', null, 'Por que a data mudou?'), t); c.append(l, g);
    PRONTOS.forEach(function(p){ var b = nfBotao(p, '', function(){ t.value = p; t.setCustomValidity(''); t.focus(); }); g.appendChild(b); });
    c.appendChild(el('small', null, modoLocal() ? 'Fica guardado na tarefa.' : 'Fica guardado na tarefa, e quem participa do projeto vê.'));
    t.oninput = function(){ t.setCustomValidity(''); };
    c.limpar = function(){ t.value = ''; t.setCustomValidity(''); }; c.campo = t;
    c.valor = function(){ var x = t.value.trim(); if (x.replace(/[^\p{L}\d]/gu, '').length >= 3) return x; t.setCustomValidity('Escreva por que a data mudou.'); t.reportValidity(); return null; };
    return c;
  }
  /* lista: [{ texto, de, para }]. Devolve o motivo, ou null se a pessoa desistir da mudança */
  function pedir(lista){
    return new Promise(function(ok){
      var j = nfJanela(lista.length > 1 ? 'Mudar a data de ' + lista.length + ' tarefas' : 'Mudar a data', 'nf-datas'), ul = el('ul', 'nf-junto-lista'), c = campo(), pe = el('div', 'nf-jan-pe'), r = null;
      lista.slice(0, 5).forEach(function(x){ var li = el('li'); li.append(el('span', null, x.texto || 'Tarefa sem título'), el('span', 'nf-junto-datas', trocas(x.de, x.para))); ul.appendChild(li); });
      if (lista.length > 5) ul.appendChild(el('li', null, 'e mais ' + (lista.length - 5)));
      pe.append(nfBotao('Mudar a data', 'prim', function(){ var x = c.valor(); if (x == null) return; r = x; j.fechar(); }), nfBotao('Deixar como estava', '', j.fechar));
      j.corpo.append(ul, c, pe); j.aoFechar = function(){ ok(r); }; j.abrir(); c.campo.focus();
    });
  }
  function historico(t){
    var l = t && Array.isArray(t.datas) ? t.datas : []; if (!l.length) return null;
    var d = el('details', 'nf-tarefa-opcoes nf-datas-hist'), ul = el('ul'); d.appendChild(el('summary', null, l.length === 1 ? '1 mudança de data' : l.length + ' mudanças de data'));
    l.slice().reverse().forEach(function(x){
      var m = !modoLocal() && membroPorId(x.por), li = el('li'); li.append(el('b', null, trocas(x.de || [], x.para || [])), el('span', null, x.motivo), el('small', null, (m ? m.nome.split(' ')[0] + ', ' : '') + 'em ' + C.br(C.diaDe(x.em)))); ul.appendChild(li);
    }); d.appendChild(ul); return d;
  }
  function ultimo(t){ var l = t && t.datas; return Array.isArray(l) && l.length ? l[l.length - 1].motivo : ''; }

  /* janela da tarefa: o motivo aparece assim que a data muda */
  function montar(p, t){
    var h = $(p + 'Motivo'), c = campos[p] = { c: campo(), de: t ? par(t) : [null, null] }; h.replaceChildren(c.c);
    c.ver = function(){ h.hidden = !precisa(c.de, [c.de[0], v($(p + 'Prazo').value)]); }; c.ver(); $(p + 'Prazo').oninput = $(p + 'Prazo').onchange = c.ver;
    $(p + 'Datas').replaceChildren(); var x = historico(t); if (x) $(p + 'Datas').appendChild(x);
  }
  /* undefined: não precisa · null: falta escrever · texto */
  function daJanela(p){ var c = campos[p]; if (!c) return undefined; c.ver(); return $(p + 'Motivo').hidden ? undefined : c.c.valor(); }

  /* lista, linha do tempo, reunião e ações em massa passam por aqui */
  var base = NFV.editar;
  NFV.editar = function(pid, ids, m, semRender, motivo){
    var lista = []; ids = Array.isArray(ids) ? ids : [ids];
    ids.forEach(function(id){ var t = achaTarefa(pid, id), x = t && (typeof m === 'function' ? m(t) : m), de = t && par(t), para = x && depois(t, x); if (x && precisa(de, para)) lista.push({ texto: t.texto, de: de, para: para }); });
    if (!lista.length){ base(pid, ids, m, semRender); return Promise.resolve(true); }
    function fazer(mot){
      base(pid, ids, function(t){ var x = typeof m === 'function' ? m(t) : m; if (!x) return x; var de = par(t), para = depois(t, x); return precisa(de, para) ? Object.assign({}, x, { datas: novas(t, de, para, mot) }) : x; }, semRender); return true;
    }
    if (motivo !== undefined) return Promise.resolve(fazer(motivo));
    return pedir(lista).then(function(mot){ if (mot == null){ if (!semRender) renderEsp(); return false; } return fazer(mot); });
  };
  mesclarProjEsp = (function(antes){ return function(a, b){
    var r = antes(a, b), da = {}, db = {}; (a.tarefas || []).forEach(function(t){ da[t.id] = t.datas; }); (b.tarefas || []).forEach(function(t){ db[t.id] = t.datas; });
    r.tarefas.forEach(function(t){ if (da[t.id] && db[t.id]) t.datas = unir(da[t.id], db[t.id]); }); return r;
  }; })(mesclarProjEsp);
  return { par: par, precisa: precisa, registrar: registrar, unir: unir, pedir: pedir, montar: montar, daJanela: daJanela, ultimo: ultimo };
})();

/* ===== LISTA DE ITENS DENTRO DA TAREFA =====
   t.passos = [{ id, texto, feito }]. Na tarefa que já existe, cada toque fica salvo na hora. */
var NFPassos = window.NFPassos = (function(){
  var estado = {}, MAX = 60;
  function limpos(l){ return (Array.isArray(l) ? l : []).filter(function(x){ return x && String(x.texto || '').trim(); }).slice(0, MAX); }
  function conta(t){ var l = limpos(t && t.passos); return l.length ? l.filter(function(x){ return x.feito; }).length + '/' + l.length : ''; }
  function gravar(s, redesenha){
    if (!s.id) return; var l = limpos(s.l).map(function(x){ return { id: x.id, texto: String(x.texto).trim().slice(0, 200), feito: !!x.feito }; }), t = s.local ? acharItem(s.id) : achaTarefa(s.pid, s.id); if (!t) return;
    t.passos = l; t.atualizadoEm = agora();
    if (s.local){ salvarDados(); if (redesenha) renderizar(); } else gravarProjEsp(s.pid);
  }
  function montar(p, t, pid, local){
    var h = $(p + 'Passos'), s = estado[p] = { l: limpos(t && t.passos).map(function(x){ return Object.assign({}, x); }), id: t && t.id, pid: pid, local: local }, cab = el('div', 'nf-ps-cab'), n = el('span'), ul = el('ul'), nova = el('input'), add = nfBotao('Adicionar', '', somar), linha = el('div', 'nf-ps-novo');
    nova.type = 'text'; nova.maxLength = 200; nova.placeholder = 'Novo item'; nova.setAttribute('aria-label', 'Novo item da lista'); s.nova = nova;
    cab.append(el('strong', null, 'Lista de itens'), n); linha.append(nova, add); h.replaceChildren(cab, ul, linha);
    function conferir(){ var f = s.l.filter(function(x){ return x.feito; }).length; n.textContent = s.l.length ? f + ' de ' + s.l.length : ''; h.classList.toggle('tudo', !!s.l.length && f === s.l.length); linha.hidden = s.l.length >= MAX; }
    function somar(){ var x = nova.value.trim(); if (!x){ nova.focus(); return; } s.l.push({ id: novoId('i'), texto: x, feito: false }); nova.value = ''; desenhar(); gravar(s, true); nova.focus(); }
    nova.addEventListener('keydown', function(e){ if (e.key === 'Enter' && !e.isComposing){ e.preventDefault(); somar(); } });
    /* colar várias linhas cria um item para cada uma */
    nova.addEventListener('paste', function(e){ var tx = (e.clipboardData || { getData: function(){ return ''; } }).getData('text'), l = tx.split(/\r?\n/).map(function(x){ return x.replace(/^\s*(?:[-*•–]|\[[ xX]?\]|\d+[.)])\s*/, '').trim(); }).filter(Boolean); if (l.length < 2) return; e.preventDefault(); l.slice(0, MAX - s.l.length).forEach(function(x){ s.l.push({ id: novoId('i'), texto: x.slice(0, 200), feito: false }); }); desenhar(); gravar(s, true); });
    function desenhar(){
      ul.replaceChildren(); s.l.forEach(function(x){
        var li = el('li'), c = el('input'), t = el('input'), b = nfBotao('×', '', function(){ s.l.splice(s.l.indexOf(x), 1); desenhar(); gravar(s, true); nova.focus(); });
        c.type = 'checkbox'; c.checked = !!x.feito; c.setAttribute('aria-label', 'Feito: ' + x.texto); c.onchange = function(){ x.feito = c.checked; li.classList.toggle('feito', x.feito); conferir(); gravar(s, true); };
        t.type = 'text'; t.maxLength = 200; t.value = x.texto; t.setAttribute('aria-label', 'Texto do item'); t.onchange = function(){ if (!t.value.trim()){ t.value = x.texto; return; } x.texto = t.value.trim(); gravar(s, true); };
        t.onkeydown = function(e){ if (e.key === 'Enter'){ e.preventDefault(); t.blur(); nova.focus(); } };
        b.setAttribute('aria-label', 'Tirar da lista: ' + x.texto); li.classList.toggle('feito', !!x.feito); li.append(c, t, b); ul.appendChild(li);
      }); conferir();
    }
    desenhar();
  }
  /* para a tarefa nova, e para o item digitado e ainda não adicionado */
  function daJanela(p){ var s = estado[p]; if (!s) return []; var x = s.nova.value.trim(), l = limpos(s.l); if (x) l = l.concat([{ id: novoId('i'), texto: x.slice(0, 200), feito: false }]); return l; }
  var antes = cardTarefa;
  cardTarefa = function(pid, t){ var c = antes.apply(this, arguments), n = conta(t), r = c.querySelector('.ce-rodape'); if (n && r){ var s = comIcone('span', 'ce-passos', 'lista', n); s.title = 'Itens prontos'; r.insertBefore(s, r.querySelector('.pc-gente')); } return c; };
  return { montar: montar, daJanela: daJanela, conta: conta };
})();

/* ===== ARQUIVOS DO PROJETO E DA TAREFA =====
   Pessoal e Profissional: ficam neste aparelho. Espaços: ficam no servidor, para quem participa.
   O arquivo de uma tarefa guarda a tarefa e o projeto, e aparece nos dois lugares. */
var NFArquivos = window.NFArquivos = (function(){
  var POR = 5 * 1048576, FATIA = 1048575, ABRE = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf'], estado = {};
  function aqui(pid){ return { local: modoLocal(), esp: modoLocal() ? null : espacoAtual, pid: pid === 'avulsas' ? null : pid }; }
  function nomesDasTarefas(c){ var m = {}; if (c.local) (dados.itens || []).forEach(function(i){ if ((i.projetoId || null) === c.pid) m[i.id] = i.texto; }); else NFV.tarefas(c.pid).forEach(function(t){ m[t.id] = t.texto; }); return m; }

  /* ---------- neste aparelho ---------- */
  function guardar(a){ return pedido('readwrite', function(s){ return s.put(a); }); }
  function apagarDaqui(id){ return pedido('readwrite', function(s){ return s.delete(id); }); }
  async function doAparelho(pid, tarefas){
    var l = await pedido('readonly', function(s){ return s.getAll(); });
    return l.filter(function(a){ if (a.usuario !== usuario.email) return false; return a.tarefaId ? tarefas[a.tarefaId] !== undefined || pid && a.projetoId === pid && !acharItem(a.tarefaId) : !!pid && a.projetoId === pid; });
  }
  /* ---------- no espaço ---------- */
  async function api(caminho, corpo){ var r = await apiBruta('/arquivos' + caminho, corpo ? 'POST' : 'GET', corpo); if (!r.j.ok) throw new Error(r.j.erro || 'Não foi possível falar com o servidor agora.'); return r.j; }
  function base64(blob){ return new Promise(function(ok, no){ var f = new FileReader(); f.onload = function(){ ok(String(f.result).split(',')[1] || ''); }; f.onerror = function(){ no(f.error); }; f.readAsDataURL(blob); }); }
  /* foto grande vai menor, sem perder a leitura */
  async function menor(f){
    if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size < 1.5 * 1048576) return f;
    try { var b = await createImageBitmap(f), k = Math.min(1, 2200 / Math.max(b.width, b.height)), cv = el('canvas'); cv.width = Math.round(b.width * k); cv.height = Math.round(b.height * k); var x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.drawImage(b, 0, 0, cv.width, cv.height);
      var n = await new Promise(function(r){ cv.toBlob(r, 'image/jpeg', .86); }); return n && n.size < f.size ? new File([n], String(f.name || 'foto').replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : f; } catch(e){ return f; }
  }
  async function enviar(c, tarefa, f, nome){
    f = await menor(f); nome = f.name || nome || 'arquivo'; if (f.size > POR) throw new Error('“' + nome + '” tem ' + tamanho(f.size) + '. O limite é 5 MB por arquivo.'); if (!f.size) throw new Error('“' + nome + '” está vazio.');
    var partes = Math.ceil(f.size / FATIA), id = '', r, e = encodeURIComponent;
    for (var n = 0; n < partes; n++){
      r = await fetch(URL_ESP + '/arquivos/enviar?id=' + e(c.esp) + '&projeto=' + e(c.pid) + (tarefa ? '&tarefa=' + e(tarefa) : '') + '&nome=' + e(nome) + '&tipo=' + e(f.type || '') + '&tamanho=' + f.size + '&n=' + n + '&partes=' + partes + '&arquivo=' + id, { method: 'POST', headers: { 'Content-Type': 'text/plain', 'Authorization': 'Bearer ' + tokenAtual() }, body: await base64(f.slice(n * FATIA, (n + 1) * FATIA)) });
      r = await r.json(); if (!r.ok) throw new Error(r.erro || 'Não foi possível enviar.'); id = r.id;
    }
    return r;
  }
  async function baixar(a){
    var p = [], partes = Math.ceil(a.tamanho / FATIA);
    for (var n = 0; n < partes; n++){ var r = await fetch(URL_ESP + '/arquivos/baixar?arquivo=' + encodeURIComponent(a.id) + '&n=' + n, { headers: { 'Authorization': 'Bearer ' + tokenAtual() } }); if (!r.ok) throw new Error('Não foi possível abrir o arquivo.'); var b = atob(await r.text()), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); p.push(u); }
    var tudo = new Blob(p, { type: a.tipo }); if (tudo.size !== a.tamanho) throw new Error('O arquivo chegou incompleto. Tente de novo.'); return tudo;
  }

  async function listar(c){
    var t = nomesDasTarefas(c), daqui = (await doAparelho(c.pid, t).catch(function(e){ if (c.local) throw e; return []; })).map(function(a){ return { id: a.id, nome: a.nome, tipo: a.mime, tamanho: a.tamanho, tarefa: a.tarefaId || null, em: a.criadoEm, blob: a.blob, daqui: true, so: !c.local }; });
    var la = c.local ? [] : (await api('?id=' + encodeURIComponent(c.esp) + '&projeto=' + encodeURIComponent(c.pid))).arquivos.map(function(a){ return { id: a.id, nome: a.nome, tipo: a.tipo, tamanho: a.tamanho, tarefa: a.tarefa_id, em: a.criado_em, quem: a.quem, meu: a.usuario_id === meuId() }; });
    return la.concat(daqui).sort(function(x, y){ return String(y.em).localeCompare(String(x.em)); });
  }
  async function por(c, tarefa, arquivos, status){
    var falhas = [], n = 0; arquivos = [].slice.call(arquivos);
    for (var f of arquivos){ n++; status(arquivos.length > 1 ? 'Guardando ' + n + ' de ' + arquivos.length + '…' : 'Guardando…');
      try { if (c.local) await guardar({ id: 'a' + Date.now() + Math.random().toString(36).slice(2, 7), projetoId: c.pid, tarefaId: tarefa || null, usuario: usuario.email, nome: f.name, mime: f.type || 'application/octet-stream', tamanho: f.size, blob: f, criadoEm: agora() }); else await enviar(c, tarefa, f); }
      catch(e){ falhas.push(c.local ? 'Não coube neste aparelho: ' + f.name : e instanceof TypeError ? 'Sem conexão. “' + f.name + '” não foi enviado.' : e.message); } }
    status(falhas.join(' ')); return falhas;
  }
  /* mostra antes de baixar; só imagem e PDF abrem no navegador, o resto é sempre baixado */
  async function abrir(a){
    var b; try { b = a.blob || await baixar(a); } catch(e){ nfAviso(e instanceof TypeError ? 'Sem conexão. Tente de novo.' : e.message); return; }
    var pode = ABRE.indexOf(a.tipo) >= 0, u = URL.createObjectURL(new Blob([b], { type: pode ? a.tipo : 'application/octet-stream' })), j = nfJanela(a.nome, 'nf-larga nf-ver-arq'), pe = el('div', 'nf-jan-pe'), l = el('a', 'nf-bt' + (pode ? '' : ' prim'), 'Baixar'); l.href = u; l.download = a.nome;
    if (/^image\//.test(a.tipo) && pode){ var i = el('img'); i.src = u; i.alt = a.nome; j.corpo.appendChild(i); } else j.corpo.appendChild(el('p', null, tamanho(a.tamanho)));
    if (pode){ var v = el('a', 'nf-bt prim', 'Abrir em outra aba'); v.href = u; v.target = '_blank'; v.rel = 'noopener'; pe.appendChild(v); } pe.appendChild(l); j.corpo.appendChild(pe); j.aoFechar = function(){ setTimeout(function(){ URL.revokeObjectURL(u); }, 60000); }; j.abrir();
  }
  async function tirar(a){ if (a.daqui) await apagarDaqui(a.id); else await api('/excluir', { id: a.id }); }
  function linha(a, dono, depois, tarefas){
    var r = el('div', 'arq'), i = el('div', 'arq-info'), sub = [tamanho(a.tamanho), dataCurta(a.em)]; if (a.quem && !a.meu) sub.push(a.quem.split(' ')[0]); if (a.so) sub.push('só neste aparelho');
    i.append(el('b', null, icone(a.nome, a.tipo) + ' ' + a.nome), el('small', null, sub.join(' · ')));
    if (tarefas) i.appendChild(el('small', 'nf-arq-de', a.tarefa ? tarefas[a.tarefa] !== undefined ? 'Da tarefa “' + tarefas[a.tarefa] + '”' : 'De uma tarefa que saiu do projeto' : 'Do projeto'));
    r.append(i, botao('Abrir', 'b-claro', function(){ abrir(a); }));
    if (a.daqui || a.meu || dono){ var x = botao('✕', 'b-cinza', function(){ if (!confirm('Apagar “' + a.nome + '”' + (a.daqui ? '' : ' para todos') + '?')) return; tirar(a).then(depois, function(e){ nfAviso(e.message); }); }); x.setAttribute('aria-label', 'Apagar ' + a.nome); r.appendChild(x); }
    return r;
  }
  function escolher(rotulo, fn){ var l = el('label', 'nf-bt nf-arq-mais', rotulo), i = el('input'); i.type = 'file'; i.multiple = true; i.onchange = function(){ var f = [].slice.call(i.files); i.value = ''; if (f.length) fn(f); }; l.appendChild(i); return l; }

  /* ---------- na janela da tarefa ---------- */
  function montar(p, t, pid){
    var h = $(p + 'Anexos'), c = aqui(pid), s = estado[p] = { novos: [] }, cab = el('div', 'nf-ps-cab'), n = el('span'), l = el('div'), st = el('p', 'dica'); st.setAttribute('role', 'status');
    /* tarefa avulsa também aceita anexo, guardado com ela */
    if (!c.local && !c.pid){ h.replaceChildren(); return; }
    var mais = escolher('Anexar arquivo', async function(f){ if (!t){ s.novos = s.novos.concat(f); desenharNovos(); return; } await por(c, t.id, f, status); ver(); });
    function status(x){ st.textContent = x; }
    function desenharNovos(){ l.replaceChildren(); n.textContent = s.novos.length || ''; s.novos.forEach(function(f){ var r = el('div', 'arq'), i = el('div', 'arq-info'); i.append(el('b', null, icone(f.name, f.type) + ' ' + f.name), el('small', null, tamanho(f.size) + ' · será guardado ao criar a tarefa')); r.append(i, botao('✕', 'b-cinza', function(){ s.novos.splice(s.novos.indexOf(f), 1); desenharNovos(); })); l.appendChild(r); }); }
    async function ver(){ try { var a = (await listar(c)).filter(function(x){ return x.tarefa === t.id; }); if (estado[p] !== s) return; n.textContent = a.length || ''; l.replaceChildren(); a.forEach(function(x){ l.appendChild(linha(x, !c.local && souDono(), ver)); }); } catch(e){ if (estado[p] === s) status('Não foi possível carregar os anexos agora.'); } }
    cab.append(el('strong', null, 'Anexos'), n, mais); h.replaceChildren(cab, l, st, el('small', 'nf-arq-onde', c.local ? (c.pid ? 'Aparecem também em Arquivos do projeto. ' : '') + 'Ficam só neste aparelho.' : 'Aparecem também em Arquivos do projeto, para quem participa. Até 5 MB cada.'));
    if (t) ver();
  }
  /* a tarefa acabou de nascer: guarda o que foi escolhido antes */
  function criada(p, id, pid){ var s = estado[p]; if (!s || !s.novos.length) return; var c = aqui(pid), f = s.novos; s.novos = []; por(c, id, f, function(){}).then(function(x){ nfAviso(x.length ? x.join(' ') : f.length === 1 ? 'Arquivo guardado na tarefa.' : f.length + ' arquivos guardados na tarefa.'); }); }
  function mudou(de, para, t, nova){ var c = aqui(de); if (!c.local) api('/mudar', { espaco_id: c.esp, projeto_id: de, tarefa_id: t, para: para, nova: nova }).catch(function(){ nfAviso('Os anexos da tarefa ficaram no projeto anterior.'); }); }

  /* ---------- todos os arquivos do projeto ---------- */
  function janela(pid){
    var c = aqui(pid), j = nfJanela('Arquivos de “' + NFV.nomeProjeto(pid) + '”', 'nf-larga nf-arqs'), l = el('div'), st = el('p', 'dica'), pe = el('div', 'nf-jan-pe'); st.setAttribute('role', 'status');
    async function ver(){ try { var a = await listar(c), t = nomesDasTarefas(c); l.replaceChildren(); if (!a.length) l.appendChild(el('p', null, 'Nenhum arquivo ainda. Os que você anexar às tarefas também aparecem aqui.')); a.forEach(function(x){ l.appendChild(linha(x, !c.local && souDono(), ver, t)); }); } catch(e){ l.replaceChildren(el('p', null, 'Não foi possível carregar os arquivos agora.')); } }
    pe.appendChild(escolher('Adicionar ao projeto', async function(f){ await por(c, null, f, function(x){ st.textContent = x; }); ver(); }));
    l.appendChild(el('p', null, 'Carregando…')); j.corpo.append(l, st, el('small', 'nf-arq-onde', c.local ? 'Ficam só neste aparelho. Não vão para a nuvem nem para os seus outros aparelhos.' : 'Quem participa do projeto vê. Até 5 MB cada.'), pe); j.abrir(); ver();
  }

  /* ---------- o projeto mudou de ambiente ---------- */
  async function paraAparelho(l, pid){ for (var a of l) await guardar({ id: a.id, projetoId: pid, tarefaId: a.tarefa_id || null, usuario: usuario.email, nome: a.nome, mime: a.tipo, tamanho: a.tamanho, blob: await baixar(a), criadoEm: a.criado_em }); }
  async function paraEspaco(l, esp, pid){ var ficou = 0; for (var a of l) try { await enviar({ esp: esp, pid: pid }, a.tarefaId, new File([a.blob], a.nome, { type: a.mime })); await apagarDaqui(a.id); } catch(e){ ficou++; } return ficou; }
  return { montar: montar, criada: criada, mudou: mudou, janela: janela, doAparelho: doAparelho, paraAparelho: paraAparelho, paraEspaco: paraEspaco, apagarDaqui: apagarDaqui, POR: POR };
})();
/* ===== TAREFA COMPLETA - FIM ===== */
