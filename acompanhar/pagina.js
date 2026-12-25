// Página de acompanhamento: só leitura, sem conta, sem cookies e sem guardar nada no aparelho de quem visita.
(function(){
  var API = 'https://nowfind-ia.raul-almeida-siqueira.workers.dev/api/conta/acompanhar/ver', tela = document.getElementById('tela');
  function el(t, c, x){ var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function br(s){ return s.split('-').reverse().slice(0, 2).join('/'); }
  function brAno(s){ return s.split('-').reverse().join('/'); }
  function hoje(){ var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function quantas(n, um, varios){ return n + ' ' + (n === 1 ? um : varios); }
  function dizer(titulo, texto, denovo){
    var s = el('section', 'aviso'); s.append(el('h1', null, titulo), el('p', null, texto));
    if (denovo){ var b = el('button', null, 'Tentar de novo'); b.type = 'button'; b.onclick = abrir; s.appendChild(b); }
    tela.replaceChildren(s); tela.removeAttribute('aria-busy');
  }
  function frase(p){
    var faltam = p.total - p.feitas;
    if (p.encerrado) return ['ok', 'Projeto encerrado.']; if (p.pausado) return ['pausa', 'Projeto pausado no momento.'];
    if (!p.total) return ['pausa', 'O plano ainda está sendo montado.']; if (!faltam) return ['ok', 'Tudo pronto.'];
    if (p.atrasadas) return ['atencao', quantas(p.atrasadas, 'tarefa passou do prazo.', 'tarefas passaram do prazo.')];
    return ['ok', quantas(faltam, 'tarefa em aberto', 'tarefas em aberto') + (p.fim ? ', com fim previsto em ' + brAno(p.fim) : '') + '.'];
  }
  function lista(titulo, itens){
    if (!itens.length) return null; var s = el('section', 'grupo'), h = el('h2'), ul = el('ul'); h.append(el('span', null, titulo), el('em', null, String(itens.length)));
    itens.forEach(function(t){
      var li = el('li', t.situacao === 'feita' ? 'feita' : ''); li.appendChild(el('span', null, t.texto)); if (t.marco) li.firstChild.classList.add('marco');
      if (t.prazo) li.appendChild(el('small', t.atrasada ? 'tarde' : '', (t.atrasada ? 'era ' : '') + br(t.prazo))); ul.appendChild(li);
    }); s.append(h, ul); return s;
  }
  function mostrar(p){
    var pct = p.total ? Math.round(p.feitas / p.total * 100) : 0, topo = el('section', 'topo'), f = frase(p), barra = el('div', 'barra'), i = el('i'), ts = p.tarefas || [];
    document.title = p.nome + ' · andamento'; i.style.width = pct + '%'; barra.appendChild(i); barra.setAttribute('role', 'img'); barra.setAttribute('aria-label', pct + '% concluído');
    var linha = el('p', 'frase', f[1]); linha.dataset.nivel = f[0];
    topo.append(el('h1', null, p.nome), linha); if (p.mensagem) topo.appendChild(el('blockquote', null, p.mensagem));
    if (p.total){ var n = el('p', 'numero'); n.append(el('strong', null, pct + '%'), el('span', null, p.feitas + ' de ' + quantas(p.total, 'tarefa pronta', 'tarefas prontas'))); topo.append(n, barra); }
    var ordem = function(a, b){ return String(a.prazo || '9').localeCompare(String(b.prazo || '9')); }, grupos = p.tarefas ? [
      lista('Em andamento', ts.filter(function(t){ return t.situacao === 'andamento' || t.situacao === 'aguardando'; }).sort(ordem)), lista('A fazer', ts.filter(function(t){ return t.situacao === 'afazer'; }).sort(ordem)), lista('Prontas', ts.filter(function(t){ return t.situacao === 'feita'; }).sort(ordem).reverse())
    ] : [lista('Marcos', (p.marcos || []).sort(ordem))];
    var pe = el('p', 'pe', (p.atualizado_em ? 'Atualizado em ' + new Date(p.atualizado_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(', ', ' às ') + '. ' : '') + 'Este link vale até ' + brAno(p.ate) + '.');
    tela.replaceChildren(topo); grupos.filter(Boolean).forEach(function(g){ tela.appendChild(g); }); tela.appendChild(pe); tela.removeAttribute('aria-busy');
  }
  var pedindo = false;
  function abrir(){
    var codigo = location.hash.slice(1); if (pedindo) return;
    if (!/^[A-Za-z0-9_-]{43}$/.test(codigo)) return dizer('Link incompleto', 'Confira se o endereço foi copiado por inteiro ou peça um novo a quem enviou.');
    pedindo = true;
    fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ codigo: codigo }), credentials: 'omit' })
      .then(function(r){ return r.json().then(function(j){ if (j.ok) mostrar(j.projeto); else if (r.status === 404) dizer('Este link não está mais ativo', 'Ele venceu ou foi desligado. Peça um novo a quem enviou.'); else throw 0; }); })
      .catch(function(){ dizer('Não foi possível abrir agora', 'Confira a conexão e tente de novo.', true); }).finally(function(){ pedindo = false; });
  }
  addEventListener('hashchange', abrir);
  document.addEventListener('visibilitychange', function(){ if (!document.hidden && document.querySelector('.topo')) abrir(); });
  abrir();
})();
