/* ===== AJUSTES 40 - ANOTAÇÕES COM CORRETOR AUTOMÁTICO ===== */
(function () {
  var lista = document.getElementById('homeListaNotas');
  var busca = document.getElementById('homeBuscaNotas');
  var titulo = document.getElementById('homeNotaTitulo');
  var conteudo = document.getElementById('homeNotaConteudo');
  var barra = document.getElementById('homeNotaBarra');
  var status = document.getElementById('homeNotaStatus');
  var btnNova = document.getElementById('btnNovaNotaHome');
  var btnExcluir = document.getElementById('btnExcluirNotaHome');
  var btnTarefa = document.getElementById('btnNotaParaTarefa');
  if (!lista || !titulo || !conteudo || !barra || !btnNova || document.getElementById('btnNotaCorrigir')) return;

  /* as páginas entram na sincronização entre aparelhos */
  if (typeof LISTAS_SYNC !== 'undefined' && LISTAS_SYNC.indexOf('notas') < 0) LISTAS_SYNC.push('notas');

  var estilo = document.createElement('style');
  estilo.textContent = [
    '.nota-barra{flex-wrap:wrap;row-gap:2px;overflow-x:visible !important}',
    '.nota-barra button{flex:none}',
    '.nota-barra .nf-sep{width:1px;height:20px;background:var(--borda,#DDDDE8);margin:0 4px;flex:none}',
    '.nota-barra button svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;vertical-align:-2px;margin-right:4px}',
    '.nota-barra button.nf-ativo{background:color-mix(in srgb,var(--azul) 18%,transparent)}',
    '.nota-barra button.nf-ia{color:var(--tx)}',
    '#homeNotaStatus.nf-aviso{color:#22B573;font-weight:700}',
    '#homeNotaStatus.nf-erro{color:#E5202E;font-weight:700}',
    '.nota-pagina small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.nota-vazia{padding:14px 10px;color:var(--texto);font-size:12px;text-align:center}'
  ].join('\n');
  document.head.appendChild(estilo);

  /* corretor do navegador: sublinha erros e sugere a correção (clique direito ou toque longo) */
  [titulo, conteudo].forEach(function (c) {
    c.setAttribute('spellcheck', 'true');
    c.setAttribute('lang', 'pt-BR');
    c.setAttribute('autocorrect', 'on');
    c.setAttribute('autocapitalize', 'sentences');
  });

  var atual = null;
  var timer = null;
  var desfazerHtml = null;
  var fixa = false; /* mantém a mensagem da correção até a pessoa voltar a digitar */

  function agoraISO() { return new Date().toISOString(); }
  function notas() {
    if (!Array.isArray(dados.notas)) dados.notas = [];
    return dados.notas;
  }
  function achar(id) {
    var l = notas();
    for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i];
    return null;
  }
  function escapar(t) {
    return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  /* só formatação simples: nada de scripts, imagens ou atributos */
  function sanear(html) {
    var doc = new DOMParser().parseFromString('<body>' + (html || '') + '</body>', 'text/html');
    var OK = { B: 1, STRONG: 1, I: 1, EM: 1, U: 1, UL: 1, OL: 1, LI: 1, DIV: 1, P: 1 };
    function limpar(no) {
      var saida = '';
      no.childNodes.forEach(function (f) {
        if (f.nodeType === 3) { saida += escapar(f.nodeValue); return; }
        if (f.nodeType !== 1) return;
        var t = f.tagName;
        if (t === 'SCRIPT' || t === 'STYLE') return;
        if (t === 'BR') { saida += '<br>'; return; }
        var interno = limpar(f);
        saida += OK[t] ? '<' + t.toLowerCase() + '>' + interno + '</' + t.toLowerCase() + '>' : interno;
      });
      return saida;
    }
    return limpar(doc.body);
  }
  function textoDe(html) {
    var d = document.createElement('div');
    d.innerHTML = sanear(html);
    return (d.textContent || '').replace(/\s+/g, ' ').trim();
  }
  function hora() {
    return new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }
  function msg(txt, tipo) {
    status.textContent = txt;
    status.className = tipo ? 'nf-' + tipo : '';
  }
  function msgFixa(txt, tipo) {
    msg(txt, tipo);
    fixa = true;
  }

  /* ---------- lista de páginas ---------- */
  function desenharLista() {
    var q = (busca.value || '').trim().toLowerCase();
    var ordenadas = notas().slice().sort(function (a, b) {
      return String(b.atualizadoEm || '').localeCompare(String(a.atualizadoEm || ''));
    }).filter(function (n) {
      if (!q) return true;
      return (n.titulo || '').toLowerCase().indexOf(q) >= 0 || textoDe(n.html).toLowerCase().indexOf(q) >= 0;
    });
    lista.textContent = '';
    if (!ordenadas.length) {
      var v = document.createElement('div');
      v.className = 'home-vazio nota-vazia';
      v.textContent = q ? 'Nenhuma página encontrada.' : 'Nenhuma página criada.';
      lista.appendChild(v);
      return;
    }
    ordenadas.forEach(function (n) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'nota-pagina' + (n.id === atual ? ' sel' : '');
      var t = document.createElement('strong');
      t.textContent = n.titulo || 'Sem título';
      var pequeno = document.createElement('small');
      var trecho = textoDe(n.html).slice(0, 40);
      pequeno.textContent = new Date(n.atualizadoEm || Date.now()).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }) +
        (trecho ? ' · ' + trecho : '');
      b.appendChild(t);
      b.appendChild(pequeno);
      b.addEventListener('click', function () { selecionar(n.id); });
      lista.appendChild(b);
    });
  }

  function habilitar(sim) {
    titulo.disabled = !sim;
    conteudo.setAttribute('contenteditable', sim ? 'true' : 'false');
    btnExcluir.disabled = !sim;
    btnCorrigir.disabled = !sim;
    if (!sim) btnTarefa.disabled = true;
  }
  function selecionar(id) {
    gravarAgora();
    var n = achar(id);
    atual = n ? n.id : null;
    desfazerHtml = null;
    btnDesfazer.hidden = true;
    if (!n) {
      titulo.value = '';
      conteudo.innerHTML = '';
      habilitar(false);
      msg('Nenhuma página selecionada');
      desenharLista();
      return;
    }
    titulo.value = n.titulo || '';
    conteudo.innerHTML = sanear(n.html);
    habilitar(true);
    msg('Salvo');
    desenharLista();
  }

  /* ---------- gravar (sozinho, enquanto digita) ---------- */
  function gravarAgora() {
    clearTimeout(timer);
    timer = null;
    var n = achar(atual);
    if (!n) return;
    var novoTitulo = titulo.value;
    var novoHtml = sanear(conteudo.innerHTML);
    if (n.titulo === novoTitulo && n.html === novoHtml) return;
    n.titulo = novoTitulo;
    n.html = novoHtml;
    n.atualizadoEm = agoraISO();
    salvarDados();
    if (!fixa) msg('Salvo às ' + hora());
    desenharLista();
  }
  function agendarGravacao() {
    if (!fixa) msg('Salvando...');
    clearTimeout(timer);
    timer = setTimeout(gravarAgora, 600);
  }
  titulo.addEventListener('input', function () { fixa = false; agendarGravacao(); });
  conteudo.addEventListener('input', function () {
    fixa = false;
    agendarGravacao();
    btnDesfazer.hidden = true;
    desfazerHtml = null;
  });
  window.addEventListener('beforeunload', gravarAgora);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') gravarAgora();
  });

  /* ---------- nova página, excluir, buscar ---------- */
  btnNova.addEventListener('click', function () {
    gravarAgora();
    var n = {
      id: 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      titulo: '',
      html: '',
      criadoEm: agoraISO(),
      atualizadoEm: agoraISO()
    };
    notas().unshift(n);
    salvarDados();
    busca.value = '';
    selecionar(n.id);
    titulo.focus();
    setTimeout(function () { titulo.focus(); }, 30);
  });
  btnExcluir.addEventListener('click', function () {
    var n = achar(atual);
    if (!n) return;
    if (!confirm('Excluir a página "' + (n.titulo || 'Sem título') + '"? Isso não pode ser desfeito.')) return;
    dados.notas = notas().filter(function (x) { return x.id !== n.id; });
    atual = null;
    salvarDados();
    var prox = notas().slice().sort(function (a, b) {
      return String(b.atualizadoEm || '').localeCompare(String(a.atualizadoEm || ''));
    })[0];
    selecionar(prox ? prox.id : null);
    msgFixa('Página excluída');
  });
  busca.addEventListener('input', desenharLista);

  /* ---------- formatação ---------- */
  barra.querySelectorAll('[data-nota-comando]').forEach(function (b) {
    b.addEventListener('mousedown', function (e) { e.preventDefault(); });
    b.addEventListener('click', function () {
      if (conteudo.getAttribute('contenteditable') !== 'true') return;
      conteudo.focus();
      document.execCommand(b.getAttribute('data-nota-comando'), false, null);
      agendarGravacao();
    });
  });

  /* ---------- texto selecionado vira tarefa ---------- */
  function selecaoNoEditor() {
    var sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return '';
    if (!conteudo.contains(sel.anchorNode) || !conteudo.contains(sel.focusNode)) return '';
    return sel.toString().replace(/\s+/g, ' ').trim();
  }
  document.addEventListener('selectionchange', function () {
    btnTarefa.disabled = !selecaoNoEditor();
  });
  btnTarefa.addEventListener('mousedown', function (e) { e.preventDefault(); });
  btnTarefa.addEventListener('click', function () {
    var t = selecaoNoEditor();
    if (!t) return;
    var tipo = (typeof ambiente !== 'undefined' && ambiente === 'profissional') ? 'profissional' : 'pessoal';
    dados.itens.unshift({
      id: String(Date.now()),
      texto: t.slice(0, 500),
      tipo: tipo,
      projetoId: null,
      origem: 'nota',
      status: 'afazer',
      urgente: false,
      importante: false,
      prazo: null,
      criadoEm: agoraISO()
    });
    salvarDados();
    renderizar();
    msgFixa('Tarefa criada a partir do texto', 'aviso');
    btnTarefa.disabled = true;
  });

  /* ---------- botões novos: autocorreção e correção por IA ---------- */
  var sep = document.createElement('span');
  sep.className = 'nf-sep';
  var btnAuto = document.createElement('button');
  btnAuto.type = 'button';
  btnAuto.id = 'btnNotaAuto';
  btnAuto.title = 'Corrigir palavras comuns automaticamente enquanto você digita';
  var btnCorrigir = document.createElement('button');
  btnCorrigir.type = 'button';
  btnCorrigir.id = 'btnNotaCorrigir';
  btnCorrigir.className = 'nf-ia';
  btnCorrigir.disabled = true;
  btnCorrigir.title = 'Corrigir ortografia e pontuação da página com IA';
  btnCorrigir.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/></svg>Corrigir';
  var btnDesfazer = document.createElement('button');
  btnDesfazer.type = 'button';
  btnDesfazer.id = 'btnNotaDesfazer';
  btnDesfazer.hidden = true;
  btnDesfazer.title = 'Voltar ao texto antes da correção';
  btnDesfazer.textContent = '↶ Desfazer correção';
  barra.appendChild(sep);
  barra.appendChild(btnAuto);
  barra.appendChild(btnCorrigir);
  barra.appendChild(btnDesfazer);
  [btnAuto, btnCorrigir, btnDesfazer].forEach(function (b) {
    b.addEventListener('mousedown', function (e) { e.preventDefault(); });
  });

  var autoLigada = true;
  try { autoLigada = localStorage.getItem('nowfind_autocorrecao') !== '0'; } catch (e) {}
  function desenharAuto() {
    btnAuto.textContent = 'Aa';
    btnAuto.classList.toggle('nf-ativo', autoLigada);
    btnAuto.setAttribute('aria-pressed', autoLigada ? 'true' : 'false');
    btnAuto.title = autoLigada
      ? 'Autocorreção ligada: corrige palavras comuns enquanto você digita (clique para desligar)'
      : 'Autocorreção desligada (clique para ligar)';
  }
  desenharAuto();
  btnAuto.addEventListener('click', function () {
    autoLigada = !autoLigada;
    try { localStorage.setItem('nowfind_autocorrecao', autoLigada ? '1' : '0'); } catch (e) {}
    desenharAuto();
  });

  /* ---------- autocorreção ao digitar ---------- */
  var DIC = {
    voce: 'você', voces: 'vocês', vc: 'você', vcs: 'vocês', nao: 'não', tb: 'também', tbm: 'também', tambem: 'também',
    pq: 'porque', q: 'que', eh: 'é', entao: 'então', ate: 'até', ja: 'já', sao: 'são', estao: 'estão',
    porem: 'porém', alem: 'além', apos: 'após', atras: 'atrás', amanha: 'amanhã', tres: 'três', mae: 'mãe', irmao: 'irmão',
    reuniao: 'reunião', acao: 'ação', informacao: 'informação', atencao: 'atenção', solucao: 'solução', situacao: 'situação',
    funcao: 'função', operacao: 'operação', producao: 'produção', manutencao: 'manutenção', seguranca: 'segurança',
    experiencia: 'experiência', importancia: 'importância', urgencia: 'urgência', necessario: 'necessário', possivel: 'possível',
    tecnico: 'técnico', proximo: 'próximo', ultimo: 'último', unico: 'único', numero: 'número', codigo: 'código',
    pagina: 'página', horario: 'horário', calendario: 'calendário', relatorio: 'relatório', conteudo: 'conteúdo',
    precisao: 'precisão', decisao: 'decisão', revisao: 'revisão', minimo: 'mínimo', maximo: 'máximo',
    responsavel: 'responsável', disponivel: 'disponível', area: 'área', historico: 'histórico', padrao: 'padrão',
    criterio: 'critério'
  };
  var LETRA = /[\p{L}\p{N}_]/u;
  var ultimaAuto = null;

  function ajustarCaixa(orig, novo) {
    if (orig.length > 1 && orig === orig.toUpperCase()) return novo.toUpperCase();
    if (orig[0] !== orig[0].toLowerCase()) return novo.charAt(0).toUpperCase() + novo.slice(1);
    return novo;
  }
  function inicioDeFrase(no, inicio) {
    var antes = no.data.slice(0, inicio).replace(/\s+$/, '');
    if (antes) return /[.!?]$/.test(antes);
    var p = no.previousSibling;
    var pai = no.parentNode;
    var blocoOk = pai === conteudo || /^(DIV|P|LI)$/.test(pai.tagName);
    return blocoOk && (!p || p.nodeName === 'BR');
  }
  function autoCorrigir(e) {
    if (!autoLigada || e.isComposing || e.inputType !== 'insertText' || !e.data) return;
    if (!/^[\s.,;:!?)]$/.test(e.data)) return;
    var sel = window.getSelection();
    if (!sel || !sel.isCollapsed || sel.rangeCount === 0) return;
    var no = sel.anchorNode;
    if (!no || no.nodeType !== 3 || !conteudo.contains(no)) return;
    var pos = sel.anchorOffset;
    var fimPal = pos - 1;
    var ini = fimPal;
    while (ini > 0 && LETRA.test(no.data.charAt(ini - 1))) ini--;
    var pal = no.data.slice(ini, fimPal);
    if (!pal) return;
    var prox = no.data.charAt(ini - 1);
    if (prox === '@' || prox === '/' || prox === '.' && /[a-z0-9]/i.test(no.data.charAt(ini - 2))) return;
    var nova = pal;
    var chave = pal.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(DIC, chave) && /^\p{L}+$/u.test(pal)) nova = ajustarCaixa(pal, DIC[chave]);
    if (/^\p{Ll}{2,}$/u.test(nova) && inicioDeFrase(no, ini)) nova = nova.charAt(0).toUpperCase() + nova.slice(1);
    if (nova === pal) return;
    no.data = no.data.slice(0, ini) + nova + no.data.slice(fimPal);
    var r = document.createRange();
    var novaPos = pos + (nova.length - pal.length);
    r.setStart(no, novaPos);
    r.collapse(true);
    sel.removeAllRanges();
    sel.addRange(r);
    ultimaAuto = { no: no, ini: ini, antes: pal, depois: nova, posApos: novaPos };
  }
  conteudo.addEventListener('input', autoCorrigir);
  /* Backspace logo depois de uma correção volta ao que foi digitado */
  conteudo.addEventListener('keydown', function (e) {
    if (e.key !== 'Backspace' || !ultimaAuto) return;
    var sel = window.getSelection();
    var u = ultimaAuto;
    ultimaAuto = null;
    if (!sel || !sel.isCollapsed || sel.anchorNode !== u.no || sel.anchorOffset !== u.posApos) return;
    if (u.no.data.substr(u.ini, u.depois.length) !== u.depois) return;
    e.preventDefault();
    u.no.data = u.no.data.slice(0, u.ini) + u.antes + u.no.data.slice(u.ini + u.depois.length);
    var r = document.createRange();
    r.setStart(u.no, u.posApos + (u.antes.length - u.depois.length));
    r.collapse(true);
    sel.removeAllRanges();
    sel.addRange(r);
    agendarGravacao();
  });
  conteudo.addEventListener('click', function () { ultimaAuto = null; });

  /* ---------- correção completa por IA ---------- */
  function nosDeTexto() {
    var saida = [];
    var it = document.createTreeWalker(conteudo, NodeFilter.SHOW_TEXT, null);
    var n;
    while ((n = it.nextNode())) if (n.nodeValue.trim()) saida.push(n);
    return saida;
  }
  btnCorrigir.addEventListener('click', async function () {
    if (conteudo.getAttribute('contenteditable') !== 'true') return;
    gravarAgora();
    var nos = nosDeTexto();
    if (!nos.length) { msg('Escreva algo para corrigir.', 'erro'); return; }
    var textos = nos.map(function (n) { return n.nodeValue; });
    var rotuloAntes = btnCorrigir.innerHTML;
    btnCorrigir.disabled = true;
    btnCorrigir.textContent = 'Corrigindo...';
    msg('A IA está revisando o texto...');
    try {
      var r = await fetch(URL_CONTA + '/ia/corrigir', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tokenAtual() },
        body: JSON.stringify({ blocos: textos })
      });
      var j = {};
      try { j = await r.json(); } catch (e) {}
      if (!r.ok || !j.ok) throw new Error(j.erro || 'Não foi possível corrigir agora.');
      var antesHtml = conteudo.innerHTML;
      var mudou = 0;
      nos.forEach(function (no, i) {
        var orig = textos[i];
        var novo = String(j.blocos[i] == null ? orig : j.blocos[i]);
        var lead = (orig.match(/^\s*/) || [''])[0];
        var trail = (orig.match(/\s*$/) || [''])[0];
        var final = lead + novo.trim() + trail;
        if (final !== orig) {
          no.nodeValue = final;
          mudou++;
        }
      });
      if (mudou) {
        desfazerHtml = antesHtml;
        btnDesfazer.hidden = false;
        fixa = false;
        agendarGravacao();
        msgFixa(mudou === 1 ? '1 trecho corrigido' : mudou + ' trechos corrigidos', 'aviso');
      } else {
        msgFixa('Nada para corrigir. O texto já está certo.', 'aviso');
      }
    } catch (e) {
      msgFixa(e.message || 'Não foi possível corrigir agora.', 'erro');
    } finally {
      btnCorrigir.disabled = false;
      btnCorrigir.innerHTML = rotuloAntes;
    }
  });
  btnDesfazer.addEventListener('click', function () {
    if (desfazerHtml === null) return;
    conteudo.innerHTML = sanear(desfazerHtml);
    desfazerHtml = null;
    btnDesfazer.hidden = true;
    agendarGravacao();
    msgFixa('Correção desfeita', 'aviso');
  });

  /* ---------- mantém a lista em dia quando os dados mudam (login, sincronização) ---------- */
  var renderizarBase = renderizar;
  renderizar = function () {
    renderizarBase();
    if (atual && !achar(atual)) selecionar(null);
    else desenharLista();
  };
  habilitar(false);
  desenharLista();
})();
/* ===== AJUSTES 40 - FIM ===== */
