/* ===== AJUSTES 29 - PESQUISA DE CONHECIMENTO NOS PROJETOS ===== */
(function () {
  const abas = document.getElementById('abasProj');
  if (!abas || document.getElementById('nfConhecimentoProj')) return;

  function baseAPI() {
    let base = String(typeof URL_EVENTOS_HOME !== 'undefined' ? URL_EVENTOS_HOME : '');
    const i = base.indexOf('/api/conta');
    return i >= 0 ? base.substring(0, i) : base.replace(/\/+$/, '');
  }

  function token() {
    return typeof tokenAtual === 'function' ? tokenAtual() : '';
  }

  const estilo = document.createElement('style');
  estilo.textContent = `
    .nf-con { margin: 14px 0; padding: 14px; border: 1px solid var(--borda);
      border-radius: 16px; background: var(--card); color: var(--tx); }
    .nf-con-linha { display: flex; gap: 8px; }
    .nf-con-linha input { flex: 1; min-width: 0; padding: 11px 14px;
      border: 1px solid var(--borda); border-radius: 12px;
      background: var(--bg); color: var(--tx); font: inherit; font-size: 14px; }
    .nf-con-linha button { flex-shrink: 0; padding: 0 16px; border: 0;
      border-radius: 12px; background: var(--azul); color: var(--sobre-destaque,#fff);
      font-weight: 600; cursor: pointer; }
    @media(max-width:480px){.nf-con-linha{flex-direction:column}.nf-con-linha button{min-height:40px}.nf-con-linha input{font-size:16px}}
    .nf-con-linha button:disabled { opacity: .6; cursor: wait; }
    .nf-con-resposta { margin-top: 12px; font-size: 14px; line-height: 1.7;
      overflow-wrap: anywhere; }
    .nf-con-resposta:empty { display: none; }
    .nf-con-resposta p { margin: 0 0 8px; }
    .nf-con-resposta a { color: #60a5fa; text-decoration: underline; }
    .nf-con-erro { color: #f87171; }
    .nf-con-modelo { margin-top: 10px; padding-top: 8px;
      border-top: 1px solid var(--borda); font-size: 11px; opacity: .7; }
  `;
  document.head.appendChild(estilo);

  const caixa = document.createElement('div');
  caixa.id = 'nfConhecimentoProj';
  caixa.className = 'nf-con';
  caixa.innerHTML = `
    <form class="nf-con-linha">
      <label for="nfConPergunta" style="position:absolute;left:-9999px">
        Pesquisar com IA na minha biblioteca
      </label>
      <input id="nfConPergunta" type="text" autocomplete="off"
             placeholder="Pergunte à sua biblioteca">
      <button type="submit">Pesquisar com IA</button>
    </form>
    <div class="nf-con-resposta" aria-live="polite"></div>
  `;
  abas.parentNode.insertBefore(caixa, abas);

  const form = caixa.querySelector('form');
  const campo = caixa.querySelector('#nfConPergunta');
  const botao = caixa.querySelector('button');
  const saida = caixa.querySelector('.nf-con-resposta');

  function escrever(texto) {
    saida.textContent = '';
    String(texto || '').split('\n').forEach(function (linha) {
      const l = linha.trim();
      if (!l) return;
      const p = document.createElement('p');
      const limpa = l.replace(/^#{1,4}\s+/, '').replace(/\*\*/g, '');
      limpa.split(/(https?:\/\/[^\s<>"')]+)/g).forEach(function (parte) {
        if (!parte) return;
        if (/^https?:\/\//i.test(parte)) {
          const a = document.createElement('a');
          a.href = parte.replace(/[.,;!?]+$/, '');
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.textContent = parte;
          p.appendChild(a);
        } else {
          p.appendChild(document.createTextNode(parte));
        }
      });
      saida.appendChild(p);
    });
  }

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    const pergunta = campo.value.trim();
    if (!pergunta) return;

    if (!token()) {
      saida.innerHTML = '<p class="nf-con-erro">Entre na sua conta para pesquisar.</p>';
      return;
    }

    const tituloEl = document.getElementById('projTitulo');
    const espacoEl = document.getElementById('projEspaco');

    botao.disabled = true;
    saida.innerHTML = '<p>Pesquisando na biblioteca...</p>';

    try {
      const r = await fetch(baseAPI() + '/api/conta/ia/conhecimento', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + token()
        },
        body: JSON.stringify({
          pergunta: pergunta,
          projeto: tituloEl ? tituloEl.textContent.trim() : '',
          objetivo: espacoEl ? 'Ambiente: ' + espacoEl.textContent.trim() : ''
        })
      });

      let d = {};
      try { d = await r.json(); } catch (erro) {}

      if (!d.ok) throw new Error(d.erro || ('Erro ' + r.status));

      escrever(d.resposta);

      if (d.modelo) {
        const m = document.createElement('div');
        m.className = 'nf-con-modelo';
        m.textContent = String(d.modelo).split('/').pop().toUpperCase();
        saida.appendChild(m);
      }
    } catch (erro) {
      saida.textContent = '';
      const p = document.createElement('p');
      p.className = 'nf-con-erro';
      p.textContent = erro.message;
      saida.appendChild(p);
    } finally {
      botao.disabled = false;
    }
  });

  /* Limpa a pesquisa ao trocar de projeto */
  const titulo = document.getElementById('projTitulo');
  if (titulo) {
    new MutationObserver(function () {
      campo.value = '';
      saida.textContent = '';
    }).observe(titulo, { childList: true, characterData: true, subtree: true });
  }
})();
/* ===== AJUSTES 29 - FIM ===== */
