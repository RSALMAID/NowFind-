/* ===== PARTE 4: TAREFAS SEM PROJETO EM BOTÃO PRÓPRIO, SEM CARTÃO "NOVO PROJETO" ===== */

/* o rótulo antigo "Sem projeto" vira "Tarefas sem projeto" */
nomeProj = function(id, d){
  return id === 'avulsas' ? 'Tarefas sem projeto' : (d.nome || 'Projeto');
};

/* no Pessoal e no Profissional a grade só lista projetos de verdade */
var idsOrdenadosNuvem = idsOrdenados;
idsOrdenados = function(){
  var ids = idsOrdenadosNuvem();
  return modoLocal() ? ids.filter(function(i){ return i !== 'avulsas'; }) : ids;
};

/* a grade não repete o cartão "＋ Novo projeto": o botão do topo já cria */
var renderHomeP3 = renderHome;
renderHome = function(){
  renderHomeP3();
  var g = $('gradeProj');
  g.querySelectorAll('.proj-card.nova').forEach(function(c){ c.remove(); });
  if (espCarregado && !g.children.length){
    g.appendChild(el('div', 'vazio', 'Nenhum projeto ainda. Use o botão ＋ Projeto para criar o primeiro.'));
  }
};

/* ---------- botão "Tarefas sem projeto", logo abaixo do seletor de ambiente ---------- */

function contarSemProjeto(){
  var proj = {};
  (dados.projetos || []).forEach(function(p){
    if ((p.tipo || 'pessoal') === ambiente) proj[p.id] = true;
  });
  return (dados.itens || []).filter(function(i){
    if ((i.tipo || 'pessoal') !== ambiente) return false;
    if (!STATUS_ESP.some(function(s){ return s[0] === i.status; })) return false;
    return !(i.projetoId && proj[i.projetoId]);
  }).length;
}

function atualizarSemProjeto(){
  var comp = ambiente === 'compartilhado';
  var n = comp ? 0 : contarSemProjeto();
  var v = $('view-espaco');
  var aberto = !comp && v && !v.classList.contains('oculto') && projEspAberto === 'avulsas';
  document.querySelectorAll('.btn-semproj').forEach(function(b){
    b.classList.toggle('semproj-oculto', comp);
    b.classList.toggle('ativo', !!aberto);
    var c = b.querySelector('.sp-n');
    c.textContent = n;
    c.classList.toggle('oculto', !n);
  });
  if (!comp && v && !v.classList.contains('oculto')){
    var navP = document.querySelector('nav [data-view="projetos"]');
    if (navP) navP.classList.toggle('ativo', !aberto);
  }
  var det = document.querySelector('#abasProj button[data-aba="detalhes"]');
  if (det) det.style.display = (projEspAberto === 'avulsas') ? 'none' : '';
}

function abrirSemProjeto(){
  if (ambiente === 'compartilhado') return;
  trocarTela('espaco');
  abrirProjEsp('avulsas', 'quadro');
}

(function(){
  function criar(cls){
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn-semproj ' + cls;
    b.innerHTML = '<span class="sp-rot">📋 ' + (cls === 'semproj-lat' ? 'Sem projeto' : 'Tarefas sem projeto') + '</span><span class="sp-n oculto">0</span>';
    b.addEventListener('click', abrirSemProjeto);
    return b;
  }
  if (document.querySelector('.btn-semproj')) return;
  var topo = $('seletorAmbiente');
  if (topo) topo.parentNode.insertBefore(criar('semproj-topo'), topo.nextSibling);
  var lat = document.querySelector('nav .amb-lateral');
  if (lat) lat.parentNode.insertBefore(criar('semproj-lat'), lat.nextSibling);
})();

var renderEspP3 = renderEsp;
renderEsp = function(){
  renderEspP3();
  atualizarSemProjeto();
};

var renderLateralP3 = renderLateral;
renderLateral = function(){
  renderLateralP3();
  atualizarSemProjeto();
};

/* ---------- início do Compartilhado: os dois botões iguais ---------- */

$('btnHubProj').className = 'btn-prim';
  
