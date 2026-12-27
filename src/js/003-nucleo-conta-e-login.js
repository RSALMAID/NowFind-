var URL_CONTA = 'https://nowfind-ia.raul-almeida-siqueira.workers.dev/api/conta';

function msgAuth(texto, erro){
  var m = $('authMsg');
  if (!m) return;
  m.textContent = texto || '';
  m.classList.toggle('oculto', !texto);
  m.style.borderLeftColor = erro ? '#E5202E' : '#22B573';
}

function trocarModo(){
  modoCadastro = !modoCadastro;
  $('inSenha').autocomplete = modoCadastro ? 'new-password' : 'current-password';
  $('blocoNome').classList.toggle('oculto', !modoCadastro);
  $('blocoConfirmar').classList.toggle('oculto', !modoCadastro);
  $('authTitulo').textContent = modoCadastro ? 'Criar conta' : 'Entrar';
  $('authDesc').textContent = modoCadastro ? 'Crie seu espaço pessoal no NowFind.' : 'Acesse seu espaço pessoal.';
  $('btnAuth').textContent = modoCadastro ? 'Criar minha conta' : 'Entrar';
  $('txtTroca').textContent = modoCadastro ? 'Já tem conta?' : 'Ainda não tem conta?';
  $('btnTroca').textContent = modoCadastro ? 'Entrar' : 'Criar conta';
  msgAuth('');
}

async function autenticar(){
  if ($('btnAuth').disabled) return;
  var nome = $('inNome').value.trim();
  var email = $('inEmail').value.trim().toLowerCase();
  var senha = $('inSenha').value;
  var confirmar = $('inConfirmar').value;

  if (!email || !senha){ msgAuth('Preencha e-mail e senha.', true); return; }

  if (!$('inEmail').checkValidity()){ msgAuth('Confira o endereço de e-mail.', true); return; }
  if (modoCadastro){
    if (!$('inAceite').checked){ msgAuth('Confirme sua idade e o aceite dos termos para criar a conta.', true); return; }
    if (!nome){ msgAuth('Digite seu nome.', true); return; }
    if (senha.length < 8){ msgAuth('A senha precisa ter pelo menos 8 caracteres.', true); return; }
    if (senha !== confirmar){ msgAuth('As senhas não conferem.', true); return; }
  }

  var botaoAuth = $('btnAuth');
  var textoOriginal = botaoAuth.textContent;
  botaoAuth.disabled = true;
  botaoAuth.textContent = 'Aguarde...';

  try {
    var resposta = await fetch(URL_CONTA + (modoCadastro ? '/cadastro' : '/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        modoCadastro
          ? { origem: 'nowfind', nome: nome, email: email, senha: senha, confirmar: confirmar, codigo: $('inCodigoConvite').value.trim(), aceite: $('inAceite').checked }
          : { email: email, senha: senha }
      )
    });

    var retorno = await resposta.json();

    if (!resposta.ok || !retorno.ok){
      msgAuth(retorno.erro || 'Não foi possível entrar.', true);
      return;
    }

    localStorage.setItem('nowfind_token', retorno.token);
    localStorage.setItem('nowfind_usuario', JSON.stringify(retorno.usuario));
    $('inSenha').value = '';
    $('inConfirmar').value = '';
    $('inCodigoConvite').value = '';
    $('inAceite').checked = false;
    msgAuth('');
    abrirApp(retorno.usuario);
    if (window.NowFindCelular) window.NowFindCelular.sincronizar(true);

  } catch(e){
    msgAuth('Sem conexão com o servidor. Tente de novo.', true);
  } finally {
    botaoAuth.disabled = false;
    botaoAuth.textContent = textoOriginal;
  }
}

async function sairDaConta(){
  var token = localStorage.getItem('nowfind_token');
  try {
    if (token){
      await fetch(URL_CONTA + '/sair', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + token }
      });
    }
  } catch(e){}
  localStorage.removeItem('nowfind_token');
  localStorage.removeItem('nowfind_usuario');
  localStorage.removeItem('nowfind_sessao');
  location.replace('/');
}

async function restaurarSessao(){
  var token = localStorage.getItem('nowfind_token');
  var salvo = null;
  try { salvo = JSON.parse(localStorage.getItem('nowfind_usuario')); } catch(e){}
  if (!token || !salvo) return;

  abrirApp(salvo);

  try {
    var r = await fetch(URL_CONTA + '/eu', {
      headers: { 'Authorization': 'Bearer ' + token }
    });
    if (r.status === 401){
      localStorage.removeItem('nowfind_token');
      localStorage.removeItem('nowfind_usuario');
      location.reload();
    }
  } catch(e){
    /* sem internet: continua com a sessão guardada */
  }
}
function abrirApp(u){
  usuario = u;
  esconder('auth');
  mostrar('app');
  var primeiro = u.nome.trim().split(' ')[0];
  var h = new Date().getHours();
  var periodo = h < 12 ? 'Bom dia' : (h < 18 ? 'Boa tarde' : 'Boa noite');
  $('saudacao').textContent = periodo + ', ' + primeiro + '.';
  $('btnAvatar').textContent = primeiro.charAt(0).toUpperCase();
  document.querySelectorAll('[data-eu]').forEach(function(x){ x.textContent = { inicial: primeiro.charAt(0).toUpperCase(), nome: u.nome, email: u.email }[x.dataset.eu]; });
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  carregarDados();
  renderizar();
}

/* NAVEGAÇÃO */
