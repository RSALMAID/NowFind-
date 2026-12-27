
/* ===== AJUSTES 61 - ESQUECI A SENHA E ACEITE DOS TERMOS ===== */
(function () {
  var btnAuth = document.getElementById('btnAuth');
  var blocoNome = document.getElementById('blocoNome');
  var blocoConfirmar = document.getElementById('blocoConfirmar');
  if (!btnAuth || !blocoNome || !blocoConfirmar || document.getElementById('blocoAceite')) return;

  /* ---- caixa de aceite (só no cadastro) ---- */
  var aceite = document.createElement('label');
  aceite.id = 'blocoAceite';
  aceite.className = 'oculto';
  aceite.style.cssText = 'display:flex;gap:8px;align-items:flex-start;margin:12px 0;font-size:13px;line-height:1.4';
  var caixa = document.createElement('input');
  caixa.type = 'checkbox';
  caixa.id = 'inAceite';
  caixa.style.cssText = 'width:auto;margin-top:2px;flex:none';
  aceite.appendChild(caixa);
  var sp = document.createElement('span');
  sp.appendChild(document.createTextNode('Tenho 18 anos ou mais e li e aceito os '));
  var a1 = document.createElement('a'); a1.href = 'termos.html'; a1.target = '_blank'; a1.rel = 'noopener'; a1.textContent = 'Termos de Uso';
  sp.appendChild(a1);
  sp.appendChild(document.createTextNode(' e a '));
  var a2 = document.createElement('a'); a2.href = 'privacidade.html'; a2.target = '_blank'; a2.rel = 'noopener'; a2.textContent = 'Política de Privacidade';
  sp.appendChild(a2);
  sp.appendChild(document.createTextNode('.'));
  aceite.appendChild(sp);
  var msg = document.getElementById('authMsg');
  msg.parentNode.insertBefore(aceite, msg);

  /* ---- link "Esqueci minha senha" (só no login) ---- */
  var esq = document.createElement('button');
  esq.id = 'btnEsqueci';
  esq.type = 'button';
  esq.className = 'link';
  esq.textContent = 'Esqueci minha senha';
  esq.style.cssText = 'display:block;margin:10px auto 0';
  btnAuth.parentNode.insertBefore(esq, btnAuth.nextSibling);

  function sincronizar() {
    var cadastro = !blocoNome.classList.contains('oculto');
    aceite.classList.toggle('oculto', !cadastro);
    aceite.style.display = cadastro ? 'flex' : 'none';
    esq.style.display = cadastro ? 'none' : 'block';
  }
  new MutationObserver(sincronizar).observe(blocoNome, { attributes: true, attributeFilter: ['class'] });
  sincronizar();

  esq.addEventListener('click', async function () {
    var email = (document.getElementById('inEmail').value || '').trim().toLowerCase();
    if (!email) { msgAuth('Digite o seu e-mail no campo acima e toque de novo.', true); return; }
    if (!$('inEmail').checkValidity()) { msgAuth('Confira o endereço de e-mail.', true); return; }
    esq.disabled = true;
    try {
      var r = await fetch(URL_CONTA + '/esqueci', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email })
      });
      var j = await r.json();
      msgAuth(j.ok
        ? (j.mensagem || 'Pedido enviado.') + ' Confira também o spam ou lixo eletrônico.'
        : (j.erro || 'Não foi possível enviar o pedido.'), !j.ok);
    } catch (e) {
      msgAuth('Sem conexão com o servidor. Tente de novo.', true);
    } finally { esq.disabled = false; }
  });

  /* ---- tela de nova senha (link do e-mail: /?redefinir=TOKEN) ---- */
  var token = '';
  try { token = new URLSearchParams(location.search).get('redefinir') || ''; } catch (e) {}
  if (!/^[0-9a-f]{64}$/.test(token)) return;

  var ov = document.createElement('div');
  ov.style.cssText = 'position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.6)';
  var cx = document.createElement('div');
  cx.style.cssText = 'width:100%;max-width:400px;padding:20px;border-radius:18px;background:#fff;color:#14172B;font:15px/1.4 system-ui,sans-serif';
  cx.innerHTML = '<h2 style="margin:0 0 6px;font-size:19px">Criar nova senha</h2>' +
    '<p style="margin:0 0 10px;font-size:13px;color:#5B6078">Escolha uma senha com pelo menos 8 caracteres.</p>' +
    '<input id="nfRedSenha" aria-label="Nova senha" type="password" placeholder="Nova senha" autocomplete="new-password" style="width:100%;box-sizing:border-box;padding:11px 12px;margin-bottom:8px;border-radius:10px;border:1px solid #DDDDE8;background:#fff;color:#14172B;font:inherit">' +
    '<input id="nfRedConf" aria-label="Confirmar nova senha" type="password" placeholder="Repita a nova senha" autocomplete="new-password" style="width:100%;box-sizing:border-box;padding:11px 12px;border-radius:10px;border:1px solid #DDDDE8;background:#fff;color:#14172B;font:inherit">' +
    '<div id="nfRedMsg" role="status" style="margin-top:10px;font-size:13px"></div>' +
    '<button id="nfRedOk" style="width:100%;margin-top:14px;padding:12px;border:none;border-radius:12px;background:#0000ff;color:#fff;font:inherit;font-weight:700;cursor:pointer">Salvar nova senha</button>';
  var voltar = document.createElement('button');
  voltar.type = 'button';
  voltar.textContent = 'Voltar ao login';
  voltar.className = 'link';
  voltar.style.cssText = 'display:block;margin:14px auto 0;color:#273e9c';
  voltar.onclick = function(){ location.replace('/#entrar'); };
  cx.appendChild(voltar);
  ov.appendChild(cx);
  document.body.appendChild(ov);
  var m = cx.querySelector('#nfRedMsg');
  cx.querySelector('#nfRedOk').addEventListener('click', async function () {
    var senha = cx.querySelector('#nfRedSenha').value;
    if (senha.length < 8) { m.textContent = 'Use pelo menos 8 caracteres.'; return; }
    if (senha !== cx.querySelector('#nfRedConf').value) { m.textContent = 'As senhas não conferem.'; return; }
    var b = this; b.disabled = true;
    try {
      var r = await fetch(URL_CONTA + '/redefinir', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: token, senha: cx.querySelector('#nfRedSenha').value, confirmar: cx.querySelector('#nfRedConf').value })
      });
      var j = await r.json();
      if (j.ok) {
        try { history.replaceState(null, '', location.pathname); } catch (e) {}
        ov.remove();
        try { localStorage.removeItem('nowfind_token'); localStorage.removeItem('nowfind_usuario'); } catch (e) {}
        msgAuth(j.mensagem || 'Senha alterada. Entre com a nova senha.', false);
        return;
      }
      m.style.color = '#E5202E'; m.textContent = j.erro || 'Não foi possível alterar.';
    } catch (e) {
      m.style.color = '#E5202E'; m.textContent = 'Sem conexão com o servidor. Tente de novo.';
    } finally { b.disabled = false; }
  });
})();
/* ===== AJUSTES 61 - FIM ===== */
