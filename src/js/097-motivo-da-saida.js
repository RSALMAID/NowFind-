/* Motivo da saída: pergunta opcional ao cancelar, desistir ou excluir a conta.
   A resposta vai junto com o pedido e fica guardada sem identificar a pessoa. */
var NF_MOTIVOS = [
  ['preco', 'Está caro para mim'],
  ['nao_uso', 'Não estou usando'],
  ['faltou', 'Faltou um recurso'],
  ['dificil', 'Difícil de usar'],
  ['problema', 'Tive erro ou problema'],
  ['outro_app', 'Vou usar outro app'],
  ['temporario', 'Só precisava por um tempo'],
  ['outro', 'Outro motivo']
];
function nfCamposMotivo(){
  var caixa = el('div', 'nf-motivo');
  caixa.appendChild(el('b', 'nf-motivo-tit', 'Pode contar o motivo? (opcional)'));
  var grade = el('div', 'nf-motivo-opcoes');
  var nome = 'nfMotivo' + Math.random().toString(36).slice(2, 7);
  NF_MOTIVOS.forEach(function(m){
    var lab = el('label', 'nf-motivo-op');
    var r = document.createElement('input'); r.type = 'radio'; r.name = nome; r.value = m[0];
    lab.appendChild(r); lab.appendChild(el('span', null, m[1]));
    grade.appendChild(lab);
  });
  caixa.appendChild(grade);
  var txt = document.createElement('textarea');
  txt.className = 'nf-motivo-txt'; txt.maxLength = 500; txt.rows = 2;
  txt.placeholder = 'Quer dizer mais alguma coisa? Não coloque dados pessoais.';
  caixa.appendChild(txt);
  caixa.appendChild(el('small', 'nf-motivo-nota', 'A resposta é guardada sem o seu nome ou e-mail e serve só para melhorar o NowFind.'));
  caixa.valor = function(){
    var sel = grade.querySelector('input:checked');
    return { motivo: sel ? sel.value : null, comentario: txt.value.trim() || null };
  };
  return caixa;
}
/* Janela de confirmação com o motivo. Resolve com {motivo, comentario} ou null se a pessoa voltar. */
function nfConfirmarSaida(titulo, texto, botao){
  return new Promise(function(resolver){
    var fundo = el('div', 'nf-motivo-fundo');
    var cx = el('div', 'nf-motivo-janela');
    cx.setAttribute('role', 'dialog'); cx.setAttribute('aria-modal', 'true'); cx.setAttribute('aria-label', titulo);
    cx.appendChild(el('h2', null, titulo));
    cx.appendChild(el('p', null, texto));
    var campos = nfCamposMotivo();
    cx.appendChild(campos);
    var acoes = el('div', 'nf-motivo-acoes');
    var voltar = el('button', 'nf-motivo-voltar', 'Voltar'); voltar.type = 'button';
    var ok = el('button', 'nf-motivo-ok', botao); ok.type = 'button';
    acoes.appendChild(voltar); acoes.appendChild(ok); cx.appendChild(acoes);
    fundo.appendChild(cx); document.body.appendChild(fundo);
    ok.focus();
    function fim(v){ document.removeEventListener('keydown', tecla); if (fundo.parentNode) fundo.parentNode.removeChild(fundo); resolver(v); }
    function tecla(e){ if (e.key === 'Escape') fim(null); }
    document.addEventListener('keydown', tecla);
    voltar.addEventListener('click', function(){ fim(null); });
    fundo.addEventListener('click', function(e){ if (e.target === fundo) fim(null); });
    ok.addEventListener('click', function(){ fim(campos.valor()); });
  });
}
