/* ===== CONFIGURAÇÕES =====
   Cada parte do app desenha a sua página (#cfgAvisos, #cfgPlano...) com as peças daqui e diz em
   NFConfig.quando() o que atualizar quando a página abre. A página '' é a própria lista. */
var NFConfig = window.NFConfig = (function(){
  var janela = $('modalConfig'), menu = $('cfgMenu'), rola = janela.querySelector('.cfg-rola');
  var largo = window.matchMedia('(min-width:800px)'), ouvintes = {}, atual = '';
  var ICONES = {
    config: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v.1a1.7 1.7 0 0 0 1.5 1h.1a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
    visual: '<path d="M12 3a9 9 0 1 0 0 18h1.3a1.7 1.7 0 0 0 1.2-2.9 1.7 1.7 0 0 1 1.2-2.9h2.1c2 0 3.2-1.4 3.2-3.2A9 9 0 0 0 12 3Z"/><path d="M7 11h.01M10 7h.01M15 7h.01M18 11h.01" stroke-width="2.6"/>',
    avisos: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/>',
    agendas: '<rect x="3" y="4.5" width="18" height="16" rx="3"/><path d="M8 3v3M16 3v3M3 10h18"/>',
    plano: '<rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M2.5 10h19M6.5 15h4"/>',
    muse: '<path d="M12 3l1.9 5.6a2.4 2.4 0 0 0 1.5 1.5L21 12l-5.6 1.9a2.4 2.4 0 0 0-1.5 1.5L12 21l-1.9-5.6a2.4 2.4 0 0 0-1.5-1.5L3 12l5.6-1.9a2.4 2.4 0 0 0 1.5-1.5Z"/>',
    conta: '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>',
    mensagem: '<path d="M20.5 11.5a8 8 0 0 1-8 7.5 9 9 0 0 1-3.3-.6L4 20l1.3-4a7.7 7.7 0 0 1-.8-4.5 8 8 0 0 1 16 0Z"/>',
    dados: '<path d="M12 3l7.5 3v5.5c0 4.6-3.1 7.9-7.5 9.5-4.4-1.6-7.5-4.9-7.5-9.5V6Z"/><path d="m9 12 2 2 4-4.5"/>',
    sair: '<path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15.5 8l4 4-4 4M19.5 12H9.5"/>',
    seta: '<path d="m9 6 6 6-6 6"/>', voltar: '<path d="m15 5-7 7 7 7"/>', fechar: '<path d="M6 6l12 12M18 6 6 18"/>',
    fora: '<path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>'
  };
  function icone(nome){
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'nf-ico');
    s.innerHTML = ICONES[nome]; return s;
  }

  /* ---------- peças das páginas ---------- */
  function rotulo(texto, sub){ var r = el('span', 'cfg-rot', texto); if (sub != null) r.appendChild(el('small', null, sub)); return r; }
  function bloco(pai, titulo, nota){
    if (titulo) pai.appendChild(el('h3', 'cfg-tit', titulo));
    var b = el('div', 'cfg-bloco'); pai.appendChild(b);
    if (nota) pai.appendChild(el('p', 'cfg-nota', nota));
    return b;
  }
  function linha(texto, sub, controle){ var l = el('div', 'cfg-l'); l.appendChild(rotulo(texto, sub)); if (controle) l.appendChild(controle); return l; }
  function chave(texto, sub, ligada, mudar){
    var l = el('label', 'cfg-l'), c = el('input', 'cfg-chave');
    c.type = 'checkbox'; c.setAttribute('role', 'switch'); c.setAttribute('aria-label', texto); c.checked = !!ligada;
    c.addEventListener('change', function(){ mudar(c.checked, c); });
    l.append(rotulo(texto, sub), c); l.campo = c; return l;
  }
  function escolha(texto, sub, opcoes, valor, mudar){
    var l = el('label', 'cfg-l'), s = el('select', 'cfg-escolha'); s.setAttribute('aria-label', texto);
    opcoes.forEach(function(o){ var x = el('option', null, o[1]); x.value = o[0]; s.appendChild(x); });
    s.value = valor == null ? '' : String(valor); s.addEventListener('change', function(){ mudar(s.value, s); });
    l.append(rotulo(texto, sub), s); l.campo = s; return l;
  }
  /* uma ação é um botão; com um endereço, é um link que abre fora do app */
  function acao(texto, sub, fazer, classe){
    var link = typeof fazer === 'string', b = el(link ? 'a' : 'button', 'cfg-l cfg-acao ' + (classe || ''));
    if (link){ b.href = fazer; b.target = '_blank'; b.rel = 'noopener'; } else { b.type = 'button'; b.addEventListener('click', fazer); }
    b.append(rotulo(texto, sub)); if (link) b.appendChild(icone('fora')); return b;
  }
  function botao(texto, fazer, classe){ var b = el('button', 'cfg-bt ' + (classe || ''), texto); b.type = 'button'; b.addEventListener('click', fazer); return b; }
  function recado(tipo, texto){ var p = el('p', 'cfg-recado ' + tipo, texto); p.setAttribute('role', tipo === 'erro' ? 'alert' : 'status'); return p; }
  function dobra(titulo, conteudo){ var d = el('details', 'cfg-dobra'); d.append(el('summary', null, titulo), conteudo); return d; }

  /* ---------- navegação ---------- */
  function avisar(p){ (ouvintes[p] || []).forEach(function(f){ f(); }); }
  function item(p){ return menu.querySelector('[data-painel="' + p + '"]'); }
  function ir(p){
    atual = p; janela.dataset.painel = p;
    menu.querySelectorAll('[data-painel]').forEach(function(b){ if (b.dataset.painel === p) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    janela.querySelectorAll('.cfg-p').forEach(function(s){ s.hidden = s.dataset.p !== p; });
    if (!p) return;
    $('cfgTitulo').textContent = item(p).dataset.titulo || item(p).querySelector('.cfg-rot').textContent;
    rola.scrollTop = 0; avisar(p);
  }
  function abrir(p){
    if (!tokenAtual()) return;
    aplicarConfig();
    if (!janela.open) janela.showModal();
    avisar(''); ir(typeof p === 'string' && p ? p : largo.matches ? 'visual' : '');
    (largo.matches || !atual ? $('cfgNome') : $('cfgTitulo')).focus({ preventScroll: true });
  }
  function voltar(){
    var de = atual;
    if (largo.matches || !de) return janela.close();
    ir(''); item(de).focus({ preventScroll: true });
  }
  function valor(p, texto){ var v = item(p).querySelector('.cfg-valor'); if (v) v.textContent = texto || ''; }

  menu.querySelectorAll('.cfg-item').forEach(function(b){
    var p = b.dataset.painel, eu = b.classList.contains('cfg-eu');
    if (!eu){ var r = rotulo(b.textContent); b.replaceChildren(icone(p || 'sair'), r); }
    if (!p) return;
    if (!eu) b.appendChild(el('span', 'cfg-valor'));
    b.appendChild(icone('seta')); b.lastChild.classList.add('cfg-seta');
    b.addEventListener('click', function(){ ir(p); if (!largo.matches) $('cfgTitulo').focus({ preventScroll: true }); });
  });
  janela.querySelectorAll('[data-cfg]').forEach(function(b){
    b.appendChild(icone(b.dataset.cfg)); b.addEventListener('click', b.dataset.cfg === 'voltar' ? voltar : function(){ janela.close(); });
  });
  janela.querySelectorAll('a.cfg-acao').forEach(function(a){ a.appendChild(icone('fora')); });
  /* Esc e o gesto de voltar do Android: da página para a lista, da lista para fora */
  janela.addEventListener('cancel', function(e){ if (e.target === janela && !largo.matches && atual){ e.preventDefault(); voltar(); } });
  var foraDaqui = false;
  janela.addEventListener('pointerdown', function(e){ foraDaqui = e.target === janela; });
  janela.addEventListener('click', function(e){ if (foraDaqui && e.target === janela) janela.close(); });
  largo.addEventListener('change', function(){ if (janela.open && largo.matches && !atual) ir('visual'); });

  $('btnConfig').appendChild(icone('config'));
  $('btnConfig').addEventListener('click', function(){ abrir(); });
  $('btnSair').addEventListener('click', function(){ if (confirm('Sair da conta neste aparelho?')) sairDaConta(); });
  $('btnTrocarSenha').addEventListener('click', async function(){
    var b = this; if (!usuario) return;
    b.disabled = true;
    try {
      var r = await fetch(URL_CONTA + '/esqueci', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: usuario.email }) }), j = await r.json();
      if (!j.ok) throw new Error(j.erro || 'Não consegui enviar o link agora.');
      toast('Enviamos um link para ' + usuario.email + '. Ele vale por 1 hora.');
    } catch(e){ toast(e instanceof TypeError ? 'Sem conexão. Tente de novo.' : e.message, true); }
    b.disabled = false;
  });
  ouvintes[''] = [function(){ valor('visual', lerConfig().tema === 'noite' ? 'Noite' : 'Dia'); }];
  return {
    abrir: abrir, ir: ir, valor: valor, icone: icone,
    quando: function(p, f){ (ouvintes[p] = ouvintes[p] || []).push(f); },
    fechar: function(){ janela.close(); },
    aberta: function(p){ return janela.open && (p === undefined || atual === p); },
    bloco: bloco, linha: linha, chave: chave, escolha: escolha, acao: acao, botao: botao, recado: recado, dobra: dobra
  };
})();
/* ===== CONFIGURAÇÕES - FIM ===== */
