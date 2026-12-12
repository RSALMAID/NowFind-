
/* Cada quadrante tem sua própria data para conciliar alterações simultâneas. */
var camposSwot = ['Forças','Fraquezas','Oportunidades','Ameaças'];
function mesclarSwot(a, b){
  var resultado = {};
  camposSwot.forEach(function(k){
    var x = a && a[k], y = b && b[k];
    if (x || y) resultado[k] = !y || (x && x.data >= y.data) ? x : y;
  });
  return resultado;
}
$('swotProjeto').onclick = function(){
  var pid = NFV.pid(), local = NFV.ehLocal(), sessao = tokenAtual(), grupo = espacoAtual;
  function projeto(){
    if (sessao !== tokenAtual() || pid !== NFV.pid() || local !== NFV.ehLocal() || grupo !== espacoAtual) return;
    return local ? dados.projetos.find(p => p.id === pid) : projEsp[pid]?.dados;
  }
  var p = projeto();
  if (!p) return;
  var modal = document.createElement('dialog');
  modal.id = 'matrizSwot';
  modal.setAttribute('aria-labelledby','swotTitulo');
  modal.innerHTML = '<div class="nf-dialog-head"><strong id="swotTitulo"></strong><button type="button" aria-label="Fechar SWOT">×</button></div><p></p><div class="swot-grade"></div><p role="status"></p><button class="btn-prim">Salvar análise</button>';
  modal.querySelector("button").onclick = () => modal.close();
  modal.querySelector('strong').textContent = 'SWOT · ' + NFV.nomeProjeto(pid);
  modal.querySelector('p').textContent = (local ? 'Análise do projeto.' : 'Visível aos membros da equipe.') + ' Escreva um ponto por linha. Selecione o texto para criar uma tarefa.';
  var entradas = [];
  function salvar(){
    var atual = projeto();
    if (!atual) return false;
    var mudancas = {};
    for (var item of entradas){
      if (item.campo.value === item.original) continue;
      if ((atual.swot?.[item.k]?.data || '') !== item.data) {
        modal.querySelector('[role=status]').textContent = item.k + ' foi atualizado. Copie seu texto e reabra a análise.';
        return false;
      }
      mudancas[item.k] = {texto:item.campo.value,data:new Date().toISOString()};
    }
    if (Object.keys(mudancas).length){
      atual.swot = mesclarSwot(mudancas, atual.swot);
      atual.atualizadoEm = new Date().toISOString();
      NFV.salvar(pid);
    }
    modal.close();
    return true;
  }
  camposSwot.forEach(function(k,i){
    var bloco = document.createElement('section');
    bloco.innerHTML = '<label><strong></strong><textarea rows="4" maxlength="4000"></textarea></label><button class="mini-btn" disabled>＋ Criar tarefa</button>';
    bloco.querySelector('strong').textContent = k;
    var campo = bloco.querySelector('textarea'), botao = bloco.querySelector('button');
    campo.placeholder = ['O que fazemos bem?', 'O que precisa melhorar?', 'Que oportunidades podemos aproveitar?', 'Que riscos devemos prevenir?'][i];
    campo.value = p.swot?.[k]?.texto || '';
    entradas.push({campo,k,original:campo.value,data:p.swot?.[k]?.data || ''});
    campo.oninput = () => botao.disabled = !campo.value.trim();
    campo.oninput();
    botao.onclick = function(){
      var texto = campo.value.slice(campo.selectionStart,campo.selectionEnd).trim() || campo.value.trim().split('\n')[0];
      if (!texto || !salvar()) return;
      abrirTarefaEsp(null,pid);
      $(NFV.ehLocal() ? 'txtCaptura' : 'teNome').value = texto.slice(0,500);
    };
    modal.querySelector('.swot-grade').appendChild(bloco);
  });
  modal.querySelector('.btn-prim').onclick = salvar;
  modal.onclose = () => modal.remove();
  document.body.appendChild(modal);
  modal.showModal();
};
