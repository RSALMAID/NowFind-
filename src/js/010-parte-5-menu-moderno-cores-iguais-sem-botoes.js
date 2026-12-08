/* ===== PARTE 5: MENU MODERNO, CORES IGUAIS, SEM BOTÕES REDUNDANTES, SEM ESTRELAS ===== */

/* ---------- menu lateral e barra de baixo: botões modernos ---------- */

var ICONES_NAV = {
  hoje: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  projetos: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="5" height="16" rx="1.6"/><rect x="9.5" y="4" width="5" height="10" rx="1.6"/><rect x="16" y="4" width="5" height="13" rx="1.6"/></svg>',
  revisao: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3.5"/><path d="M3 10h18M8 3v4M16 3v4M9 15.5l2 2 4-4"/></svg>',
  ia: '<i class="ico-ia"></i>',
  inicio: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v9a1 1 0 0 0 1 1h4v-5h4v5h4a1 1 0 0 0 1-1v-9"/></svg>'
};
var ROTULOS_NAV = { hoje: 'Hoje', projetos: 'Projetos', revisao: 'Planejar', ia: 'IA' };

function modernizarNav(){
  document.querySelectorAll('nav button[data-view]').forEach(function(b){
    var v = b.getAttribute('data-view');
    if (!ICONES_NAV[v] || b.classList.contains('nav-item')) return;
    b.classList.add('nav-item');
    b.innerHTML = '<span class="nav-ico">' + ICONES_NAV[v] + '</span><span class="nav-rot">' + (ROTULOS_NAV[v] || '') + '</span>';
  });
  var ini = $('navInicioComp');
  if (ini && !ini.classList.contains('nav-item')){
    ini.classList.add('nav-item');
    ini.innerHTML = '<span class="nav-ico">' + ICONES_NAV.inicio + '</span><span class="nav-rot">Início</span>';
  }
}
modernizarNav();

/* ---------- Compartilhado: sem cartões de "novo" no início ---------- */

function vazioGrade(texto){
  var d = el('div', 'vazio vazio-grade', texto);
  return d;
}

var renderHubP4 = renderHub;
renderHub = function(){
  renderHubP4();
  var ge = $('hubEspacos');
  var gp = $('hubProjetos');
  [ge, gp].forEach(function(g){
    g.querySelectorAll('.proj-card.nova').forEach(function(c){ c.remove(); });
  });
  if (!ge.children.length) ge.appendChild(vazioGrade('Nenhum espaço ainda. Use o botão ＋ Espaço.'));
  if (!gp.children.length) gp.appendChild(vazioGrade('Nenhum projeto avulso ainda. Use o botão ＋ Projeto avulso.'));
};

/* ---------- Compartilhado: o menu não repete os botões de criar, e a cor é a mesma dos cartões ---------- */

var renderLateralP4 = renderLateral;
renderLateral = function(){
  renderLateralP4();
  if (ambiente !== 'compartilhado') return;
  var box = $('listaProjetosLateral');
  if (!box) return;
  box.querySelectorAll('button.lateral-link').forEach(function(b){ b.remove(); });
  box.querySelectorAll('.lat-proj').forEach(function(l, i){
    var e = espacos[i];
    var ic = l.querySelector('i');
    if (!e || !ic) return;
    ic.className = 'lat-av';
    ic.style.background = corDe(e.id);
    ic.textContent = inicial(e.nome);
  });
};

/* o ícone de dentro do espaço também usa a cor do espaço */
var renderEspP4 = renderEsp;
renderEsp = function(){
  renderEspP4();
  var esp = espacoSelecionado();
  var av = $('espAvatar');
  if (av) av.style.background = (ambiente === 'compartilhado' && esp && !espNaHub) ? corDe(esp.id) : '';
};

/* ---------- sem estrelas nos cartões, nem pastinhas no Hoje ---------- */

var cardTarefaP4 = cardTarefa;
cardTarefa = function(pid, t, mostrarStatus){
  var c = cardTarefaP4(pid, t, mostrarStatus);
  c.querySelectorAll('.ce-prio').forEach(function(p){
    if (p.title === 'Importante') p.remove();
  });
  return c;
};

if (typeof renderPainelHoje === 'function'){
  var renderPainelHojeP4 = renderPainelHoje;
  renderPainelHoje = function(){
    renderPainelHojeP4();
    var raiz = $('painelHoje');
    if (!raiz) return;
    raiz.querySelectorAll('.linha-hoje b, .linha-hoje small').forEach(function(n){
      n.textContent = n.textContent.replace(/⭐\s*/g, '').replace(/📁\s*/g, '');
    });
    raiz.querySelectorAll('h3').forEach(function(h){
      h.textContent = h.textContent.replace(/📁\s*/g, '');
    });
  };
}

/* aplica de novo, agora com a paleta e a fonte novas */
aplicarConfig();
  /* EVENTOS */
