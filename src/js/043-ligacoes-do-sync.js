var abrirAppBase = abrirApp;
abrirApp = function(u){
  abrirAppBase(u);
  sincronizarAoAbrir();
};
/* ao voltar para o app, busca o que mudou no outro aparelho */
document.addEventListener('visibilitychange', function(){
  if (document.visibilityState === 'visible' && usuario) sincronizarAoAbrir();
});
/* Sincronização periódica em abas ativas; cada edição ainda dispara seu próprio envio. */
nfAgendarConsulta(sincronizarAoAbrir, 300000, function(){ return !!usuario; }, false);
  /* ===== SINCRONIZAÇÃO COM A NUVEM - FIM ===== */
document.querySelectorAll('.segmento').forEach(function(seg){
  seg.querySelectorAll('button').forEach(function(b){
    b.addEventListener('click', function(){ definirSegmento(seg.id, b.getAttribute('data-v')); });
  });
});

$('btnTroca').addEventListener('click', trocarModo);
$('btnAuth').addEventListener('click', autenticar);
$('inSenha').addEventListener('keydown', function(e){ if (e.key === 'Enter') autenticar(); });

$('capTexto').addEventListener('click', function(){ abrirCaptura(); });
  $('btnOrganizarIA').addEventListener(
  'click',
  organizarComIA
);

  $('capAudio').addEventListener(
  'click',
  abrirAudio
);
$('capArquivo').addEventListener(
  'click',
  function(){
    $('capArquivoInput').click();
  }
);

$('capArquivoInput').addEventListener(
  'change',
  function(){
    organizarArquivoComIA(this.files[0]);
    this.value = '';
  }
);

$('btnGravarAudio').addEventListener(
  'click',
  iniciarAudio
);

$('btnPararAudio').addEventListener(
  'click',
  pararAudio
);

$('btnFecharAudio').addEventListener(
  'click',
  fecharAudio
);
$('btnSalvarAudio').addEventListener(
  'click',
  salvarAudio
);
$('btnOrganizarAudioIA').addEventListener(
  'click',
  organizarAudioComIA
);


$('btnFecharCaptura').addEventListener('click', function(){ esconder('modalCaptura'); });
$('btnSalvarCaptura').addEventListener('click', salvarCaptura);
$('btnExcluirItem').addEventListener('click', excluirItem);
$('capTipo').addEventListener('click', function(e){
  if (!capturaTipoFixo && e.target.closest('button')) opcoesProjetos('');
});
$('txtCaptura').addEventListener('input', function(){ this.setCustomValidity(''); });
$('teNome').addEventListener('input', function(){ this.setCustomValidity(''); });
[['modalCaptura','btnSalvarCaptura'],['modalTarefaEsp','btnSalvarTarefaEsp']].forEach(function(par){
  $(par[0]).addEventListener('keydown', function(e){
    if (e.key === 'Escape'){
      e.preventDefault();
      esconder(par[0]);
    } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || e.target.id === 'teNome')){
      e.preventDefault();
      $(par[1]).click();
    }
  });
});

document.querySelectorAll('.em-breve').forEach(function(b){
  b.addEventListener('click', function(){ alert('Disponível nas próximas etapas.'); });
});

document.querySelectorAll('nav [data-view]').forEach(function(b){
  b.addEventListener('click', function(){ trocarTela(b.getAttribute('data-view')); });
});

document.querySelectorAll('#filtros button').forEach(function(b){
  b.addEventListener('click', function(){
    filtroTipo = b.getAttribute('data-f');
    document.querySelectorAll('#filtros button').forEach(function(x){ x.classList.toggle('sel', x === b); });
    renderizar();
  });
});

$('btnRevisar').addEventListener('click', function(){ renderRevisao(); trocarTela('revisao'); });
$('btnVoltarRevisao').addEventListener('click', function(){ trocarTela('hoje'); });
$('btnConcluirRevisao').addEventListener('click', concluirRevisao);

$('btnNovoProjeto').addEventListener('click', function(){ abrirFormProjeto(); });
$('btnFecharProjeto').addEventListener('click', function(){ esconder('modalProjeto'); });
$('btnSalvarProjeto').addEventListener('click', salvarProjeto);
$('btnFecharDetalhe').addEventListener('click', function(){ projetoAberto = null; esconder('modalDetalhe'); });
$('btnNovaTarefa').addEventListener('click', function(){ abrirCaptura(null, projetoAberto); });
$('btnEditarProjeto').addEventListener('click', function(){ abrirFormProjeto(projetoAberto); });
$('btnExcluirProjeto').addEventListener('click', function(){ excluirProjeto(projetoAberto); });
$('arqInput').addEventListener('change', function(){ adicionarArquivos(this.files); });
$('inputArquivosTarefa').addEventListener(
  'change',
  function(){

    adicionarArquivosTarefa(
      this.files
    );

  }
);

$('btnAvatar').addEventListener('click', function(){ mostrar('modalPerfil'); });
$('btnFecharPerfil').addEventListener('click', function(){ esconder('modalPerfil'); });
$('btnSair').addEventListener('click', sairDaConta);

/* INÍCIO */
    