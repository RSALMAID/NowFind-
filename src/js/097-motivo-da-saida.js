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
    var j = nfJanela(titulo), campos = nfCamposMotivo(), pe = el('div', 'nf-jan-pe'), resposta = null;
    pe.append(nfBotao(botao, 'perigo', function(){ resposta = campos.valor(); j.fechar(); }), nfBotao('Voltar', '', j.fechar));
    j.corpo.append(el('p', null, texto), campos, pe);
    j.aoFechar = function(){ resolver(resposta); };
    j.abrir();
  });
}
