/* ===== AJUSTES 39 - EXCLUIR EVENTO PELA AGENDA ===== */
(function () {
  if (typeof criarItemAgendaHome !== 'function' || document.getElementById('nfEstiloEvLixeira')) return;
  var s = document.createElement('style');
  s.id = 'nfEstiloEvLixeira';
  s.textContent =
    '.agenda-evento.nf-com-lixeira{position:relative;padding-right:46px}' +
    '.nf-ev-lixeira{position:absolute;right:8px;top:50%;transform:translateY(-50%);width:32px;height:32px;display:grid;place-items:center;' +
    'border-radius:10px;border:1px solid transparent;color:inherit;opacity:.55;cursor:pointer}' +
    '.nf-ev-lixeira svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}' +
    '.nf-ev-lixeira:hover,.nf-ev-lixeira:focus-visible{opacity:1;color:#E5202E;border-color:#E5202E;background:rgba(229,32,46,.12);outline:none}';
  document.head.appendChild(s);

  var ICONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16"/><path d="M9 7V4.5h6V7"/>' +
    '<path d="M6.5 7l1 13h9l1-13"/><path d="M10 11v5M14 11v5"/></svg>';

  async function remover(evento) {
    var nome = evento.titulo || 'este evento';
    var r;
    if (evento.convite) {
      if (!confirm('Sair do evento "' + nome + '"? Ele some da sua agenda.')) return;
      r = await apiEventosHome('/convites/responder', 'POST', { evento_id: evento.id, status: 'recusado' });
    } else {
      var n = evento.convidados ? evento.convidados.length : 0;
      var msg = 'Excluir o evento "' + nome + '"?' +
        (n ? ' ' + (n === 1 ? 'O convidado também deixa' : 'Os ' + n + ' convidados também deixam') + ' de vê-lo.' : '');
      if (!confirm(msg)) return;
      r = await apiEventosHome('/excluir', 'POST', { id: evento.id });
    }
    if (r.dados && r.dados.ok) {
      if (typeof toast === 'function') toast(evento.convite ? 'Você saiu do evento.' : 'Evento excluído.', false);
      await carregarEventosHome();
    } else if (typeof toast === 'function') {
      toast((r.dados && r.dados.erro) || 'Não foi possível excluir agora.', true);
    }
  }

  var base = criarItemAgendaHome;
  criarItemAgendaHome = function (evento) {
    var item = base(evento);
    item.classList.add('nf-com-lixeira');
    var l = document.createElement('span');
    l.className = 'nf-ev-lixeira';
    l.setAttribute('role', 'button');
    l.setAttribute('tabindex', '0');
    var rotulo = evento.convite ? 'Sair deste evento' : 'Excluir evento';
    l.setAttribute('title', rotulo);
    l.setAttribute('aria-label', rotulo);
    l.innerHTML = ICONE;
    function acao(e) {
      e.stopPropagation();
      e.preventDefault();
      remover(evento);
    }
    l.addEventListener('click', acao);
    l.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') acao(e);
    });
    item.appendChild(l);
    return item;
  };
})();
/* ===== AJUSTES 39 - FIM ===== */
    