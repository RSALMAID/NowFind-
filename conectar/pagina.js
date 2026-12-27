// Tela "Permitir": a pessoa decide se o Muse pode usar a conta dela. Nada é liberado sem o toque no botão.
(function(){
  var API = 'https://nowfind-ia.raul-almeida-siqueira.workers.dev/api/conta', tela = document.getElementById('tela');
  var pedido = Object.fromEntries(new URLSearchParams(location.search)), sessao = null;
  var soAgora = false; /* entrou nesta tela só para permitir: a sessão não fica guardada e termina no fim */
  function el(t, c, x){ var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function botao(texto, classe, acao){ var b = el('button', classe, texto); b.type = 'button'; b.onclick = acao; return b; }
  function lista(classe, itens){ var u = el('ul', classe); itens.forEach(function(x){ u.appendChild(el('li', null, x)); }); return u; }
  function mostrar(titulo, partes){
    var s = el('section'), h = el('h1', null, titulo); h.tabIndex = -1;
    s.append.apply(s, [h].concat(partes)); tela.replaceChildren(s); tela.removeAttribute('aria-busy'); h.focus({ preventScroll: true });
  }
  async function api(caminho, corpo){
    var r = await fetch(API + caminho, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, sessao ? { Authorization: 'Bearer ' + sessao } : {}), body: JSON.stringify(corpo || {}) });
    var j = await r.json().catch(function(){ return {}; }); j.status = r.status; return j;
  }
  function invalido(){ mostrar('Este link não conecta o Muse', [el('p', null, 'Comece pelo Muse: peça para ele conectar o seu NowFind e volte aqui pela tela que ele abrir.')]); }
  function semRede(acao){ var a = el('div', 'acoes'); a.appendChild(botao('Tentar de novo', 'principal', acao)); mostrar('Sem conexão com o servidor', [el('p', null, 'Confira a internet e tente de novo.'), a]); }

  function entrar(){
    var f = el('form'), erro = el('p', 'erro'), ok = el('button', 'principal', 'Entrar'), a = el('div', 'acoes'); erro.setAttribute('role', 'alert');
    function campo(rotulo, tipo, preenche){ var l = el('label', null, rotulo), i = el('input'); i.type = tipo; i.autocomplete = preenche; i.required = true; l.appendChild(i); f.appendChild(l); return i; }
    f.noValidate = true; var email = campo('E-mail', 'email', 'username'), senha = campo('Senha', 'password', 'current-password');
    a.appendChild(ok); f.append(erro, a);
    f.onsubmit = async function(e){
      e.preventDefault(); if (ok.disabled) return;
      if (!email.value.trim() || !senha.value){ erro.textContent = 'Preencha e-mail e senha.'; return; }
      ok.disabled = true; ok.textContent = 'Aguarde…'; erro.textContent = '';
      try {
        sessao = null; var j = await api('/login', { email: email.value.trim().toLowerCase(), senha: senha.value });
        if (j.ok && j.token){ sessao = j.token; soAgora = true; return abrir(); }
        erro.textContent = j.erro || 'Não foi possível entrar.';
      } catch (x){ erro.textContent = 'Sem conexão com o servidor. Tente de novo.'; }
      ok.disabled = false; ok.textContent = 'Entrar';
    };
    var conta = el('a', 'botao leve', 'Criar conta ou recuperar a senha'); conta.href = '/';
    mostrar('Entre no NowFind', [el('p', 'conta', 'Sua senha fica só no NowFind. O Muse não vê.'), f, conta]);
    if (window.verSenha) verSenha(senha);
  }

  function sair(){ if (soAgora && sessao) fetch(API + '/sair', { method: 'POST', headers: { Authorization: 'Bearer ' + sessao }, keepalive: true }).catch(function(){}); }
  function voltar(endereco, titulo){
    sair(); var a = el('div', 'acoes'), v = el('a', 'botao principal', 'Voltar para o Muse'); v.href = endereco; a.appendChild(v);
    mostrar(titulo, [el('p', null, 'Voltando para o Muse. Se nada acontecer, toque no botão.'), a]); location.replace(endereco);
  }

  function decidir(d){
    var erro = el('p', 'erro'), a = el('div', 'acoes'); erro.setAttribute('role', 'alert');
    var sim = botao('Permitir', 'principal', async function(){
      sim.disabled = nao.disabled = true; sim.textContent = 'Conectando…'; erro.textContent = '';
      try {
        var j = await api('/conexoes-ia/permitir', pedido);
        if (j.ok) return voltar(j.destino, 'Muse conectado');
        if (j.status === 401) return entrar();
        erro.textContent = j.erro || 'Não foi possível conectar.';
      } catch (x){ erro.textContent = 'Sem conexão com o servidor. Tente de novo.'; }
      sim.disabled = nao.disabled = false; sim.textContent = 'Permitir';
    });
    var nao = botao('Cancelar', '', function(){ voltar(d.cancelar, 'Nada foi conectado'); });
    a.append(sim, nao);
    mostrar('Permitir que o ' + d.app + ' use o seu NowFind?', [
      el('p', 'conta', d.conta.nome + ' · ' + d.conta.email),
      el('h2', null, 'O ' + d.app + ' vai poder'), lista('pode', ['Ver e criar tarefas e projetos', 'Marcar tarefas como feitas', 'Ver matérias, provas e materiais do seu Study', 'Marcar provas e guardar anotações no Study']),
      el('h2', null, 'Não vai poder'), lista('nao', ['Apagar nada', 'Ver equipes, grupos de estudo ou a Library', 'Ver sua senha ou seus pagamentos']),
      el('p', 'nota', 'Só permita se foi você que começou isso no ' + d.app + '. O que ele ler segue a política de privacidade da Meta. Para desligar, abra as Configurações do NowFind.'),
      erro, a, botao('Usar outra conta', 'leve', entrar)
    ]);
  }
  function semPlano(d){
    var a = el('div', 'acoes'), v = el('a', 'botao principal', 'Ver os planos'); v.href = '/?plano=study';
    a.append(v, botao('Voltar para o ' + d.app, '', function(){ voltar(d.cancelar, 'Nada foi conectado'); }));
    mostrar('Conectar o ' + d.app + ' faz parte dos planos Time e Pro', [el('p', 'conta', d.conta.nome + ' · ' + d.conta.email), el('p', 'nota', 'Depois de assinar, peça ao ' + d.app + ' para conectar o NowFind de novo.'), a, botao('Usar outra conta', 'leve', entrar)]);
  }

  async function abrir(){
    if (!pedido.client_id || !pedido.redirect_uri) return invalido();
    if (!sessao) return entrar();
    try {
      var d = await api('/conexoes-ia/pedido', pedido);
      if (d.status === 401){ sessao = null; return entrar(); }
      if (d.invalido) return invalido();
      if (!d.ok) return semRede(abrir);
      d.liberado ? decidir(d) : semPlano(d);
    } catch (x){ semRede(abrir); }
  }
  /* dentro de outra página, alguém poderia esconder o botão "Permitir" atrás de outra coisa */
  if (window.top !== window.self) return mostrar('Abra esta tela no navegador', [el('p', null, 'Por segurança, ela não funciona dentro de outra página.')]);
  try { sessao = localStorage.getItem('nowfind_token') || null; } catch (e){}
  abrir();
})();
