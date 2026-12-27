/* ===== AJUSTES 51 - DIAGNÓSTICO: AS 5 FERRAMENTAS (canvas visual) ===== */
(function () {
  if (!window.NFD || NFD.ferrOk) return;
  NFD.ferrOk = true;
  var U = NFD.U, h = U.h, S = NFD.S, ex = NFD.ex, quebra = NFD.quebra, txt = NFD.txt, CC = NFD.catCor;
  var DES = NFD.desenhos = {};
  function novoId(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function sa(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  function hoje() { return U.hoje(); }
  function fmt(d) { return U.pad(d.getDate()) + '/' + U.pad(d.getMonth() + 1) + '/' + d.getFullYear(); }
  function somaDias(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function curto(t, n) { t = String(t || ''); return t.length > n ? t.slice(0, n - 1) + '…' : t; }
  var INK = '#1B1F3A', SUAVE = '#6B7194';
  function doc(w, hh, inner) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + hh + '" width="' + w + '" height="' + hh + '" font-family="Inter,Segoe UI,Arial,sans-serif"><rect width="' + w + '" height="' + hh + '" fill="#F7F8FC"/>' + inner + '</svg>';
  }
  function seta(x1, y1, x2, y2, cor) {
    return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + (y2 - 7) + '" stroke="' + cor + '" stroke-width="2.5"/><polygon points="' + (x2 - 7) + ',' + (y2 - 8) + ' ' + (x2 + 7) + ',' + (y2 - 8) + ' ' + x2 + ',' + y2 + '" fill="' + cor + '"/>';
  }
  function causasDe(lista) {
    return lista.filter(function (c) { return String(c.texto || '').trim(); }).map(function (c, i) {
      return { id: c.id, texto: String(c.texto).trim(), categoria: NFD.normCat(c.categoria), nivel: c.nivel || (i + 1), evidencias: (c.evidencias || []).map(function (e) { return { id: e.id, tipo: e.tipo, resumo: e.resumo, ref: e.ref || '' }; }), peso_dias: Math.max(0, Math.min(999, Number(c.peso_dias) || 0)), opiniao: !(c.evidencias || []).length };
    });
  }
  /* liga o clique (e Enter) aos elementos do desenho */
  function ativar(raiz, seletor, fn) {
    raiz.querySelectorAll(seletor).forEach(function (el) {
      el.setAttribute('tabindex', '0'); el.setAttribute('role', 'button');
      el.addEventListener('click', function (e) { e.stopPropagation(); fn(el, e); });
      el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(el, e); } });
    });
  }
  function papel(svgTxt) {
    var p = h('div', 'nf-dg-papel'); p.innerHTML = svgTxt;
    var s = p.firstChild, m = /viewBox="0 0 (\d+(?:\.\d+)?)/.exec(svgTxt);
    if (s && m) { s.style.width = '100%'; s.style.maxWidth = m[1] + 'px'; s.style.height = 'auto'; }
    return p;
  }
  function barraFerr(box) { var b = h('div', 'nf-dg-tools'); box.appendChild(b); return b; }
  function seg(opcoes, valor, fn) {
    var s = h('div', 'nf-dg-seg');
    opcoes.forEach(function (o) { var b = h('button', o[0] === valor ? 'nf-sel' : '', o[1]); b.type = 'button'; b.setAttribute('data-seg', o[0]); b.addEventListener('click', function () { fn(o[0]); }); s.appendChild(b); });
    return s;
  }
  function campoTexto(rotulo, valor, aoMudar, linhas, max) {
    var el = linhas ? document.createElement('textarea') : NFD.inp('text', valor, '', max || 200);
    if (linhas) { el.className = 'nf-dg-in'; el.value = valor || ''; el.style.minHeight = (linhas * 24) + 'px'; }
    el.setAttribute('aria-label', rotulo);
    el.addEventListener('input', function () { aoMudar(el.value, false); }); el.addEventListener('change', function () { aoMudar(el.value, true); });
    return NFD.campo(rotulo, el);
  }
  function avisoPessoa(box, st, texto) {
    box.textContent = '';
    var p = NFD.achaPessoa(texto);
    if (p) { var e = h('div', 'nf-dg-erro', 'O texto cita "' + p + '". Descreva a condição (capacidade, clareza de papel, fluxo de decisão, prazo, informação), não a pessoa.'); box.appendChild(e); }
    return !!p;
  }
  function botaoImagem(st, getSvg, nome) {
    var b = NFD.btn('Baixar imagem', 'nf-peq', function () { NFD.baixarImagem(getSvg(), nome); }); b.setAttribute('data-acao', 'baixar-imagem'); b.setAttribute('data-ro-ok', '1'); return b;
  }
  function categoriaSel(valor, aoMudar, rot) {
    var s = NFD.sel(NFD.CATS.map(function (c) { return [c[0], rot ? rot(c[0]) : c[1]]; }), NFD.normCat(valor)); s.setAttribute('aria-label', 'Categoria'); s.addEventListener('change', function () { aoMudar(s.value); }); return s;
  }

  /* ======================================================================
     5 PORQUÊS
     ====================================================================== */
  DES.porques = function (d, opc) {
    opc = opc || {};
    var W = 860, X = 120, CW = 640, y = 24, partes = [], niveis = d.niveis || [];
    var g = d.gatilho || { texto: '' };
    var l0 = quebra(g.texto || (opc.edit ? 'Clique para descrever o sintoma' : '(sem sintoma descrito)'), 66, 3), h0 = 40 + l0.length * 17;
    partes.push('<g data-click="1" data-sintoma="1"><rect x="' + X + '" y="' + y + '" width="' + CW + '" height="' + h0 + '" rx="16" fill="#FDECEC" stroke="#E5202E" stroke-width="2"/><text x="' + (X + 18) + '" y="' + (y + 20) + '" font-size="10.5" font-weight="800" letter-spacing="1" fill="#C11B27">SINTOMA</text>' + txt(X + CW / 2, y + 30 + l0.length * 8.5 + 6, l0, { 'font-size': 13.5, 'line-height': 17 }) + '</g>');
    var yAtual = y + h0, ultimo = null;
    niveis.forEach(function (n, i) {
      var tem = (n.evidencias || []).length, cor = CC[NFD.normCat(n.categoria)] || '#0E9AA7';
      var ls = quebra(n.texto || (opc.edit ? 'Clique para escrever o porquê' : '(vazio)'), 66, 3), hh = 68 + ls.length * 17;
      partes.push(seta(X + CW / 2, yAtual, X + CW / 2, yAtual + 40, SUAVE));
      var ty = yAtual + 40;
      partes.push('<g data-click="1" data-nivel="' + (i + 1) + '"><rect x="' + X + '" y="' + ty + '" width="' + CW + '" height="' + hh + '" rx="16" fill="#fff" stroke="' + cor + '" stroke-width="2.5"' + (tem ? '' : ' stroke-dasharray="7 5"') + '/>' +
        '<rect x="' + X + '" y="' + ty + '" width="8" height="' + hh + '" rx="4" fill="' + cor + '"/>' +
        '<circle cx="' + (X - 42) + '" cy="' + (ty + hh / 2) + '" r="20" fill="' + cor + '"/><text x="' + (X - 42) + '" y="' + (ty + hh / 2 + 6) + '" text-anchor="middle" font-size="18" font-weight="800" fill="#fff">' + (i + 1) + '</text>' +
        '<text x="' + (X + 22) + '" y="' + (ty + 20) + '" font-size="10.5" font-weight="800" letter-spacing="1" fill="' + cor + '">POR QUÊ? · ' + ex(NFD.catNome(NFD.normCat(n.categoria)).toUpperCase()) + '</text>' +
        txt(X + CW / 2 + 6, ty + 32 + ls.length * 8.5 + 6, ls, { 'font-size': 13.5, 'line-height': 17 }) +
        '<text x="' + (X + CW - 16) + '" y="' + (ty + hh - 12) + '" text-anchor="end" font-size="11.5" font-weight="700" fill="' + (tem ? '#1B8F5A' : '#D98200') + '">' + (tem ? n.evidencias.length + ' evidência' + (n.evidencias.length > 1 ? 's' : '') + ' ligada' + (n.evidencias.length > 1 ? 's' : '') : 'opinião (sem evidência)') + (n.peso_dias ? '  ·  ' + n.peso_dias + ' dias' : '') + '</text></g>');
      yAtual = ty + hh; ultimo = { n: n, y: ty, hh: hh, tem: tem };
    });
    if (d.encerrada && ultimo && ultimo.tem) {
      partes.push(seta(X + CW / 2, yAtual, X + CW / 2, yAtual + 34, '#1B8F5A'));
      var ry = yAtual + 34;
      partes.push('<g data-raiz="1"><rect x="' + X + '" y="' + ry + '" width="' + CW + '" height="54" rx="16" fill="#1B8F5A"/><text x="' + (X + CW / 2) + '" y="' + (ry + 24) + '" text-anchor="middle" font-size="10.5" font-weight="800" letter-spacing="1.5" fill="#CFF3E0">CAUSA RAIZ</text>' + txt(X + CW / 2, ry + 40, quebra(ultimo.n.texto, 72, 1), { 'font-size': 13, fill: '#fff', 'font-weight': 700 }) + '</g>');
      yAtual = ry + 54;
    } else if (opc.edit && niveis.length < 5) {
      partes.push(seta(X + CW / 2, yAtual, X + CW / 2, yAtual + 34, '#B8BED6'));
      var ay = yAtual + 34;
      partes.push('<g data-click="1" data-add="1"><rect x="' + (X + CW / 2 - 120) + '" y="' + ay + '" width="240" height="42" rx="21" fill="none" stroke="#9AA3C4" stroke-width="2" stroke-dasharray="6 5"/><text x="' + (X + CW / 2) + '" y="' + (ay + 26) + '" text-anchor="middle" font-size="13" font-weight="700" fill="#6B7194">+ ' + (niveis.length ? 'próximo porquê' : 'primeiro porquê') + '</text></g>');
      yAtual = ay + 42;
    }
    var H = yAtual + 28;
    return { svg: doc(W, H, partes.join('')), w: W, h: H };
  };
  NFD.registrar({
    id: 'porques', tipo: 'evento', nome: '5 Porquês com evidência', origem: 'Cadeia de causas, cada elo ligado a um fato real',
    resumo: 'Parte do sintoma e pergunta "por quê?" até chegar a uma condição do trabalho. Cada elo aponta para um fato real (mudança de prazo, bloqueio, atraso) ou fica marcado como opinião.',
    usar: ['Foi uma tarefa ou um fato específico', 'A causa parece seguir uma cadeia', 'Quer uma análise rápida e fácil de explicar'],
    evitar: ['Vários fatores atuaram ao mesmo tempo (use Ishikawa)', 'Você quer culpar alguém: aqui a análise para em condições'],
    precisa: 'O sintoma e evidências. O app oferece as que já conhece: atrasos, prazos alterados, retrabalho, bloqueios e lacunas.',
    ia: 'A cada elo, critica se a causa repete o nível anterior ou parou no sintoma, e sugere onde procurar evidência.',
    dica: 'Toque no sintoma e em cada "por quê" para escrever e ligar evidências reais. Máximo de 5 níveis. Sem evidência, o elo vira opinião e não conta para concluir. Quando o último nível tiver evidência, encerre a cadeia.',
    vazio: function (o) { return { gatilho: o && o.gatilho ? { texto: o.gatilho.texto, ref: o.gatilho.ref || '' } : { texto: '', ref: '' }, niveis: [], encerrada: false, causas: [] }; },
    render: function (box, st) {
      var d = st.dados; d.niveis = d.niveis || []; d.gatilho = d.gatilho || { texto: '', ref: '' };
      var ro = st.readonly, banco = st.banco();
      function sync() { d.causas = causasDe(d.niveis.map(function (n, i) { return Object.assign({}, n, { nivel: i + 1 }); })); }
      function invalidos(i) {
        var n = d.niveis[i], t = sa(n.texto), p = [];
        if (i > 0 && t && (t === sa(d.niveis[i - 1].texto) || NFD.similar(n.texto, d.niveis[i - 1].texto) >= 0.85)) p.push('rep');
        if (t && NFD.achaPessoa(n.texto)) p.push('pessoa');
        return p;
      }
      function podeEncerrar() { var u = d.niveis[d.niveis.length - 1]; return !!(u && u.texto.trim() && (u.evidencias || []).length && !d.niveis.some(function (x, i) { return invalidos(i).length; })); }
      var tools = barraFerr(box), cv = h('div'); box.appendChild(cv);
      var bAdd = NFD.btn('+ Próximo porquê', 'nf-prim nf-peq', function () { if (d.niveis.length >= 5) return; d.niveis.push({ id: novoId('pq'), texto: '', categoria: 'processo', evidencias: [], peso_dias: 0 }); d.encerrada = false; sync(); st.mudou(); pintar(); abrirNivel(d.niveis.length - 1); });
      bAdd.setAttribute('data-acao', 'proximo-porque'); tools.appendChild(bAdd);
      var bEnc = NFD.btn('Encerrar cadeia', 'nf-peq', function () { d.encerrada = true; st.mudou(); pintar(); st.etapa('cadeia encerrada'); }); bEnc.setAttribute('data-acao', 'encerrar-cadeia'); tools.appendChild(bEnc);
      var bTx = NFD.btn('Ver em texto', 'nf-peq', function () { abrirTexto(); }); bTx.setAttribute('data-ro-ok', '1'); bTx.setAttribute('data-acao', 'texto-corrido'); tools.appendChild(bTx);
      var fim = h('span', 'nf-fim'); fim.appendChild(botaoImagem(st, function () { return DES.porques(d, {}).svg; }, 'cinco-porques')); tools.appendChild(fim);
      function pintar() {
        sync(); bAdd.disabled = d.niveis.length >= 5 || !(!d.niveis.length || (d.niveis[d.niveis.length - 1].texto.trim() && !invalidos(d.niveis.length - 1).length)); bEnc.disabled = !podeEncerrar() || !!d.encerrada; bEnc.textContent = d.encerrada ? 'Cadeia encerrada' : 'Encerrar cadeia';
        cv.textContent = ''; var r = DES.porques(d, { edit: !ro }); var p = papel(r.svg); cv.appendChild(p);
        ativar(p, '[data-sintoma]', function () { abrirSintoma(); });
        ativar(p, '[data-nivel]', function (el) { abrirNivel(Number(el.getAttribute('data-nivel')) - 1); });
        ativar(p, '[data-add]', function () { bAdd.click(); });
        d.niveis.forEach(function (n, i) { var inv = invalidos(i); if (inv.length) { var g = p.querySelector('[data-nivel="' + (i + 1) + '"] rect'); if (g) g.setAttribute('stroke', '#E5202E'); } });
        p.querySelectorAll('[data-nivel]').forEach(function (g, i) { if (invalidos(i).indexOf('rep') >= 0) g.setAttribute('data-invalido', 'rep'); if (invalidos(i).indexOf('pessoa') >= 0) g.setAttribute('data-invalido', 'pessoa'); });
      }
      function abrirSintoma() {
        var c = h('div'); var av = h('div');
        c.appendChild(campoTexto('Sintoma (o que aconteceu)', d.gatilho.texto, function (v, fimEd) { d.gatilho.texto = v; st.mudou(); if (fimEd) pintar(); }, 4));
        var opT = [['', 'Ligar a uma tarefa (opcional)']]; var pj = NFD.projeto(st.reg.projeto_id); (pj ? [pj] : S.ctx.projetos).forEach(function (p) { p.tarefas.forEach(function (t) { opT.push([p.id + ':' + t.id, t.texto.slice(0, 70)]); }); });
        var sl = NFD.sel(opT.slice(0, 200), d.gatilho.ref || ''); sl.setAttribute('aria-label', 'Tarefa do sintoma'); sl.addEventListener('change', function () { d.gatilho.ref = sl.value; st.mudou(); }); c.appendChild(NFD.campo('Tarefa ligada', sl)); c.appendChild(av);
        st.gaveta('Sintoma', c); if (ro) travarGav();
      }
      function travarGav() { var g = document.getElementById('nfDgGaveta'); if (g) g.querySelectorAll('input,select,textarea,button').forEach(function (x) { if (!x.hasAttribute('data-ro-ok') && x.getAttribute('data-acao') !== 'fechar-gaveta') x.disabled = true; }); }
      function abrirNivel(i) {
        var n = d.niveis[i]; if (!n) return; n.evidencias = n.evidencias || [];
        var c = h('div'), av = h('div');
        var ta = campoTexto('Por quê? (nível ' + (i + 1) + ')', n.texto, function (v, fimEd) { n.texto = v; d.encerrada = false; sync(); st.mudou(); mostrarAv(); if (fimEd) { pintar(); st.etapa('porquê do nível ' + (i + 1)); } }, 4);
        c.appendChild(ta); c.appendChild(av);
        function mostrarAv() {
          av.textContent = ''; var inv = invalidos(i);
          if (inv.indexOf('rep') >= 0) av.appendChild(h('div', 'nf-dg-erro', 'Isso repete o nível anterior. Qual condição permitiu que isso acontecesse?'));
          if (inv.indexOf('pessoa') >= 0) av.appendChild(h('div', 'nf-dg-erro', 'O texto cita uma pessoa. Descreva a condição: capacidade, clareza de papel, fluxo de decisão, prazo ou informação.'));
          if (n.texto && sa(n.texto) === sa(d.gatilho.texto)) av.appendChild(h('div', 'nf-dg-aviso', 'Esta resposta é igual ao sintoma: a análise parou no sintoma.'));
        }
        mostrarAv();
        var l = h('div', 'nf-dg-linha');
        l.appendChild(NFD.campo('Categoria da causa', categoriaSel(n.categoria, function (v) { n.categoria = v; sync(); st.mudou(); pintar(); })));
        var pd = NFD.inp('number', n.peso_dias || 0); pd.min = 0; pd.max = 999; pd.setAttribute('aria-label', 'Dias de atraso atribuídos'); pd.addEventListener('change', function () { n.peso_dias = Math.max(0, Number(pd.value) || 0); sync(); st.mudou(); pintar(); });
        l.appendChild(NFD.campo('Dias de atraso atribuídos', pd)); c.appendChild(l);
        var ev = h('div', 'nf-dg-campo'); ev.appendChild(h('span', null, 'Evidências reais'));
        ev.appendChild(NFD.pickerEv(banco, n.evidencias, function () { d.encerrada = false; sync(); st.mudou(); pintar(); }, { externas: (d.evidencias_externas = d.evidencias_externas || []) })); c.appendChild(ev);
        var pas = NFD.blocoPassado(n.texto, n.categoria, st.reg.id); if (pas) c.appendChild(pas);
        var rm = NFD.btn('Remover este nível', 'nf-peq nf-perigo', function () { d.niveis.splice(i, 1); d.encerrada = false; sync(); st.mudou(); st.fecharGaveta(); pintar(); }); rm.style.marginTop = '10px'; c.appendChild(rm);
        st.gaveta('Por quê? · nível ' + (i + 1), c); if (ro) travarGav();
      }
      function abrirTexto() {
        var t = d.gatilho.texto + '\n' + d.niveis.map(function (n, i) { return '  '.repeat(i) + '→ Por quê? ' + n.texto + ((n.evidencias || []).length ? '  [evidência: ' + n.evidencias.map(function (e) { return e.resumo; }).join('; ') + ']' : '  [opinião]'); }).join('\n');
        var c = h('div'); var pre = h('pre', null, t); pre.style.cssText = 'white-space:pre-wrap;font:inherit;font-size:13px;margin:0 0 10px'; c.appendChild(pre);
        var cp = NFD.btn('Copiar', 'nf-peq', function () { NFD.copiar(t); }); cp.setAttribute('data-ro-ok', '1'); c.appendChild(cp); st.gaveta('Cadeia em texto corrido', c);
      }
      pintar();
    },
    pronto: function (d) { var n = d.niveis || []; if (!n.length) return { ok: false, motivo: 'Registre ao menos um "por quê".' }; if (!d.encerrada) return { ok: false, motivo: 'Encerre a cadeia (o último nível precisa ter evidência).' }; return { ok: true }; },
    itens: function (d) { return (d.niveis || []).filter(function (x) { return (x.evidencias || []).length && x.texto.trim(); }).slice(-3).reverse().map(function (x) { return { titulo: 'Prevenir: ' + x.texto.slice(0, 120), descricao: 'Ação preventiva sobre a causa registrada. Se a causa já apareceu em outros diagnósticos, atue na classe de falha, não só neste caso.', origem: 'Cadeia de porquês (' + NFD.catNome(NFD.normCat(x.categoria)) + ')' }; }); },
    criticas: function (d) {
      var c = [], n = d.niveis || [];
      if (n.length === 1) c.push('A cadeia tem só 1 nível. A causa sistêmica costuma aparecer em 3 ou mais.');
      if (n.length >= 2 && n.some(function (x) { return x.texto && sa(x.texto) === sa((d.gatilho || {}).texto); })) c.push('Algum nível é igual ao sintoma: a análise parou nele.');
      var sem = n.filter(function (x) { return x.texto && !(x.evidencias || []).length; }).length; if (sem) c.push(sem + ' nível(is) sem evidência: ficam como opinião e não entram nos padrões.');
      return c;
    }
  });

  /* ======================================================================
     ISHIKAWA
     ====================================================================== */
  var PERFIL_B = { estimativa: 'Medida', dependencia: 'Meio ambiente', escopo: 'Material', capacidade: 'Máquina', processo: 'Método', qualidade: 'Mão de obra' };
  var ORDEM_ISH = ['estimativa', 'escopo', 'dependencia', 'capacidade', 'qualidade', 'processo'];
  function rotCat(d, c) { return d.perfil === 'B' ? PERFIL_B[c] : NFD.catNome(c); }
  DES.ishikawa = function (d, titulo, opc) {
    opc = opc || {};
    var fat = d.fatores || [], ROW = 46, NW = 178, NH = 38, W = 1120;
    function dosCat(c) { return fat.filter(function (f) { return NFD.normCat(f.categoria) === c && (f.texto || opc.edit); }); }
    var topN = Math.max(3, Math.max.apply(null, [0, 1, 2].map(function (i) { return dosCat(ORDEM_ISH[i]).length + (opc.edit ? 1 : 0); })));
    var botN = Math.max(3, Math.max.apply(null, [3, 4, 5].map(function (i) { return dosCat(ORDEM_ISH[i]).length + (opc.edit ? 1 : 0); })));
    var spineY = 70 + topN * ROW + 24, H = spineY + 24 + 70 + botN * ROW;
    var xs = [290, 570, 850], partes = [];
    partes.push('<line x1="30" y1="' + spineY + '" x2="' + (W - 232) + '" y2="' + spineY + '" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/><polygon points="' + (W - 232) + ',' + (spineY - 13) + ' ' + (W - 208) + ',' + spineY + ' ' + (W - 232) + ',' + (spineY + 13) + '" fill="' + INK + '"/>');
    ORDEM_ISH.forEach(function (c, i) {
      var top = i < 3, xs1 = xs[i % 3], xt = xs1 - 100, cor = CC[c], lista = dosCat(c);
      var y0 = top ? 52 : H - 52;
      partes.push('<g data-cat-drop="' + c + '"><rect x="' + (xt - 230) + '" y="' + (top ? 0 : spineY + 12) + '" width="' + (260 + 120) + '" height="' + (top ? spineY - 12 : H - spineY - 12) + '" fill="transparent"/></g>');
      partes.push('<line x1="' + xt + '" y1="' + y0 + '" x2="' + xs1 + '" y2="' + spineY + '" stroke="' + cor + '" stroke-width="3.5" stroke-linecap="round"/>');
      partes.push('<g data-click="1" data-cabeca="' + c + '"><rect x="' + (xt - 98) + '" y="' + (top ? 10 : H - 50) + '" width="196" height="40" rx="12" fill="' + cor + '"/>' + txt(xt, (top ? 10 : H - 50) + 20, quebra(rotCat(d, c), 22, 2), { fill: '#fff', 'font-size': 12.5, 'font-weight': 800, 'line-height': 14 }) + '</g>');
      lista.forEach(function (f, k) {
        var ny = top ? 66 + k * ROW : H - 66 - NH - k * ROW, mid = ny + NH / 2, t = top ? (mid - y0) / (spineY - y0) : (y0 - mid) / (y0 - spineY), bx = xt + t * (xs1 - xt), nx = bx - NW - 12, tem = (f.evidencias || []).length;
        var ls = quebra(f.texto || 'Dê um nome', 29, 2);
        partes.push('<line x1="' + (nx + NW) + '" y1="' + mid + '" x2="' + bx + '" y2="' + mid + '" stroke="' + cor + '" stroke-width="2"/>');
        partes.push('<g data-click="1" data-fator="' + f.id + '"><rect x="' + nx + '" y="' + ny + '" width="' + NW + '" height="' + NH + '" rx="9" fill="' + cor + '22" stroke="' + cor + '" stroke-width="1.8"' + (tem ? '' : ' stroke-dasharray="5 4"') + '/><rect x="' + nx + '" y="' + ny + '" width="6" height="' + NH + '" rx="3" fill="' + cor + '"/>' + txt(nx + NW / 2 + 3, mid, ls, { 'font-size': 11.5, 'line-height': 13.5, fill: f.texto ? INK : SUAVE }) + (f.peso_dias ? '<rect x="' + (nx + NW - 30) + '" y="' + (ny - 8) + '" width="34" height="16" rx="8" fill="' + cor + '"/><text x="' + (nx + NW - 13) + '" y="' + (ny + 4) + '" text-anchor="middle" font-size="10" font-weight="800" fill="#fff">' + f.peso_dias + 'd</text>' : '') + '</g>');
      });
      if (opc.edit) {
        var k2 = lista.length, ay = top ? 66 + k2 * ROW : H - 66 - NH - k2 * ROW, amid = ay + NH / 2, t2 = top ? (amid - y0) / (spineY - y0) : (y0 - amid) / (y0 - spineY), abx = xt + t2 * (xs1 - xt);
        partes.push('<g data-click="1" data-add-cat="' + c + '"><rect x="' + (abx - NW - 12) + '" y="' + ay + '" width="' + NW + '" height="' + NH + '" rx="9" fill="none" stroke="' + cor + '" stroke-width="1.6" stroke-dasharray="4 4" opacity=".75"/><text x="' + (abx - NW / 2 - 12) + '" y="' + (amid + 5) + '" text-anchor="middle" font-size="12" font-weight="700" fill="' + cor + '">+ fator</text></g>');
      }
    });
    var pl = quebra(titulo || 'Problema', 22, 4);
    partes.push('<rect x="' + (W - 224) + '" y="' + (spineY - 56) + '" width="204" height="112" rx="18" fill="#1F2547"/><text x="' + (W - 122) + '" y="' + (spineY - 34) + '" text-anchor="middle" font-size="10" font-weight="800" letter-spacing="1.5" fill="#9AA3C4">PROBLEMA</text>' + txt(W - 122, spineY + 8, pl, { fill: '#fff', 'font-size': 13.5, 'font-weight': 700, 'line-height': 17 }));
    return { svg: doc(W, H, partes.join('')), w: W, h: H };
  };
  NFD.registrar({
    id: 'ishikawa', tipo: 'evento', nome: 'Diagrama de Ishikawa', origem: 'Espinha de peixe com 6 categorias de entrega',
    resumo: 'Organiza vários fatores contribuintes em categorias (estimativa, escopo, dependência, capacidade, qualidade, processo) num diagrama colorido. Cada fator precisa de evidência.',
    usar: ['Vários fatores atuaram ao mesmo tempo', 'Severidade média, alta ou crítica', 'Projeto, espaço ou equipe inteira envolvidos'],
    evitar: ['A causa é uma cadeia simples (use 5 Porquês)', 'Há poucas evidências: o diagrama fica vazio'],
    precisa: 'Evidências reais ou externas. Arraste da bandeja para uma categoria ou ligue dentro de cada fator (funciona pelo teclado).',
    ia: 'Aponta categorias que ninguém olhou, fatores sem evidência e hipóteses alternativas para o fator mais pesado.',
    dica: 'Toque em "+ fator" numa categoria para criar um fator, ou abra a bandeja de evidências e arraste uma evidência para a categoria. Toque num fator para nomear, ligar evidências e informar os dias de atraso. Tracejado = sem evidência. Use a visão Lista para navegar pelo teclado.',
    vazio: function () { return { perfil: 'A', fatores: [], causas: [] }; },
    render: function (box, st) {
      var d = st.dados; d.fatores = d.fatores || []; d.perfil = d.perfil || 'A'; var ro = st.readonly, banco = st.banco(), modo = 'visual', bandeja = false;
      function sync() { d.causas = causasDe(d.fatores); }
      var tools = barraFerr(box);
      var cv = h('div'), tray = h('div', 'nf-dg-card'); tray.hidden = true; tray.setAttribute('data-banco', '1'); tray.style.marginBottom = '10px';
      var sg = seg([['A', 'Entrega'], ['B', '6M clássico']], d.perfil, function (v) { d.perfil = v; st.mudou(); st.redesenhar(); });
      var sv = seg([['visual', 'Visual'], ['lista', 'Lista']], modo, function (v) { modo = v; pintar(); atualizarSeg(); });
      function atualizarSeg() { sv.querySelectorAll('button').forEach(function (b) { b.classList.toggle('nf-sel', b.getAttribute('data-seg') === modo); }); }
      tools.appendChild(sg); tools.appendChild(sv);
      var bb = NFD.btn('Bandeja de evidências (' + Math.min(banco.length, 30) + ')', 'nf-peq', function () { bandeja = !bandeja; tray.hidden = !bandeja; }); bb.setAttribute('data-acao', 'bandeja'); bb.setAttribute('data-ro-ok', '1'); tools.appendChild(bb);
      var semEv = h('span', 'nf-dg-chip'); semEv.setAttribute('data-sem-evidencia', '1'); tools.appendChild(semEv);
      var fim = h('span', 'nf-fim'); fim.appendChild(botaoImagem(st, function () { return DES.ishikawa(d, st.reg.titulo, {}).svg; }, 'ishikawa')); tools.appendChild(fim);
      if (d.perfil === 'B') box.appendChild(h('div', 'nf-dg-info', '"Mão de obra" aceita só condições de trabalho: competência necessária, disponibilidade e clareza de papel. Nunca o nome de uma pessoa.'));
      tray.appendChild(h('h4', null, 'Arraste uma evidência para uma categoria'));
      var chips = h('div', 'nf-ev-chips');
      banco.slice(0, 30).forEach(function (e) { var c = h('span', 'nf-ev-chip'); c.draggable = !ro; c.setAttribute('data-ev', e.id); c.appendChild(h('span', null, (NFD.tipoEvNome[e.tipo] || e.tipo) + ': ' + e.resumo)); c.title = e.resumo; c.style.cursor = 'grab'; c.addEventListener('dragstart', function (ev) { ev.dataTransfer.setData('text/plain', e.id); ev.dataTransfer.effectAllowed = 'copy'; }); chips.appendChild(c); });
      if (!banco.length) chips.appendChild(h('span', 'nf-dg-sub', 'Nenhuma evidência real encontrada para este escopo. Adicione uma evidência externa dentro de um fator.'));
      tray.appendChild(chips); box.appendChild(tray); box.appendChild(cv);
      function achar(id) { for (var i = 0; i < banco.length; i++) if (banco[i].id === id) return banco[i]; return null; }
      function novoFator(cat, evId) {
        var f = { id: novoId('fx'), texto: '', categoria: cat, evidencias: [], peso_dias: 0, novo: true }; var e = evId && achar(evId); if (e) f.evidencias.push({ id: e.id, tipo: e.tipo, resumo: e.resumo, ref: e.ref || '' });
        d.fatores.push(f); sync(); st.mudou(); pintar(); abrirFator(f.id);
      }
      function pintar() {
        sync(); cv.textContent = '';
        var n = d.fatores.filter(function (f) { return !(f.evidencias || []).length; }).length; semEv.textContent = n ? n + ' sem evidência' : ''; semEv.hidden = !n;
        if (modo === 'lista') {
          ORDEM_ISH.forEach(function (c) {
            var sec = h('div', 'nf-dg-card'); sec.style.marginBottom = '10px'; sec.setAttribute('data-cat', c); sec.style.borderLeft = '6px solid ' + CC[c];
            var fs = d.fatores.filter(function (f) { return NFD.normCat(f.categoria) === c; });
            sec.appendChild(h('h4', null, rotCat(d, c) + ' · ' + fs.length + ' fator(es) · ' + fs.reduce(function (a, f) { return a + (Number(f.peso_dias) || 0); }, 0) + ' dias'));
            fs.forEach(function (f) { var b = NFD.btn((f.texto || 'Fator sem nome') + ((f.evidencias || []).length ? '' : ' (sem evidência)'), 'nf-peq', function () { abrirFator(f.id); }); b.style.cssText = 'display:block;width:100%;text-align:left;margin:0 0 6px'; b.setAttribute('data-fator-lista', f.id); b.setAttribute('data-ro-ok', '1'); sec.appendChild(b); });
            if (!ro) { var add = NFD.btn('+ Fator', 'nf-peq', function () { novoFator(c); }); add.setAttribute('data-acao', 'add-fator-' + c); sec.appendChild(add); }
            cv.appendChild(sec);
          }); return;
        }
        var r = DES.ishikawa(d, st.reg.titulo, { edit: !ro }); var p = papel(r.svg); cv.appendChild(p); p.firstChild.style.minWidth = '860px';
        ativar(p, '[data-fator]', function (el) { abrirFator(el.getAttribute('data-fator')); });
        ativar(p, '[data-add-cat]', function (el) { novoFator(el.getAttribute('data-add-cat')); });
        ativar(p, '[data-cabeca]', function (el) { if (!ro) novoFator(el.getAttribute('data-cabeca')); });
        if (!ro) p.querySelectorAll('[data-cat-drop]').forEach(function (z) {
          z.addEventListener('dragover', function (e) { e.preventDefault(); z.firstChild.setAttribute('fill', CC[z.getAttribute('data-cat-drop')] + '22'); });
          z.addEventListener('dragleave', function () { z.firstChild.setAttribute('fill', 'transparent'); });
          z.addEventListener('drop', function (e) { e.preventDefault(); z.firstChild.setAttribute('fill', 'transparent'); var id = e.dataTransfer.getData('text/plain'); if (id) novoFator(z.getAttribute('data-cat-drop'), id); });
        });
      }
      function abrirFator(id) {
        var f = d.fatores.filter(function (x) { return x.id === id; })[0]; if (!f) return; f.evidencias = f.evidencias || [];
        var c = h('div'), av = h('div');
        var ta = campoTexto('Fator contribuinte', f.texto, function (v, fimEd) { f.texto = v; f.novo = false; sync(); st.mudou(); avisoPessoa(av, st, v); if (fimEd) { pintar(); st.etapa('fator em ' + rotCat(d, NFD.normCat(f.categoria))); } }, 3); c.appendChild(ta); c.appendChild(av);
        var l = h('div', 'nf-dg-linha');
        l.appendChild(NFD.campo('Categoria', categoriaSel(f.categoria, function (v) { f.categoria = v; sync(); st.mudou(); pintar(); }, function (k) { return rotCat(d, k); })));
        var pd = NFD.inp('number', f.peso_dias || 0); pd.min = 0; pd.setAttribute('aria-label', 'Dias de atraso deste fator'); pd.addEventListener('change', function () { f.peso_dias = Math.max(0, Number(pd.value) || 0); sync(); st.mudou(); pintar(); });
        l.appendChild(NFD.campo('Dias de atraso atribuídos', pd)); c.appendChild(l);
        var ev = h('div', 'nf-dg-campo'); ev.appendChild(h('span', null, 'Evidências reais')); ev.appendChild(NFD.pickerEv(banco, f.evidencias, function () { sync(); st.mudou(); pintar(); }, { externas: (d.evidencias_externas = d.evidencias_externas || []) })); c.appendChild(ev);
        var pas = NFD.blocoPassado(f.texto, f.categoria, st.reg.id); if (pas) c.appendChild(pas);
        var rm = NFD.btn('Remover fator', 'nf-peq nf-perigo', function () { d.fatores = d.fatores.filter(function (x) { return x.id !== id; }); sync(); st.mudou(); st.fecharGaveta(); pintar(); }); rm.style.marginTop = '10px'; c.appendChild(rm);
        st.gaveta('Fator · ' + rotCat(d, NFD.normCat(f.categoria)), c); var g = document.getElementById('nfDgGaveta');
        if (ro && g) g.querySelectorAll('input,select,textarea,button').forEach(function (x) { if (x.getAttribute('data-acao') !== 'fechar-gaveta') x.disabled = true; });
        else { var t0 = g && g.querySelector('textarea'); if (t0 && !f.texto) t0.focus(); }
      }
      pintar();
    },
    pronto: function (d) {
      var f = (d.fatores || []).filter(function (x) { return x.texto && (x.evidencias || []).length; });
      if (!f.length) return { ok: false, motivo: 'Registre ao menos um fator com nome e evidência.' };
      if ((d.fatores || []).some(function (x) { return !x.texto; })) return { ok: false, motivo: 'Há fatores sem nome. Dê um nome ou remova.' };
      return { ok: true };
    },
    itens: function (d) { return (d.fatores || []).filter(function (f) { return f.texto && (f.evidencias || []).length; }).sort(function (a, b) { return (Number(b.peso_dias) || 0) - (Number(a.peso_dias) || 0); }).slice(0, 12).map(function (f) { return { titulo: 'Reduzir: ' + f.texto.slice(0, 120), descricao: 'Fator de ' + NFD.catNome(NFD.normCat(f.categoria)) + (f.peso_dias ? ' (' + f.peso_dias + ' dias de atraso atribuídos).' : '.'), origem: 'Ishikawa · ' + NFD.catNome(NFD.normCat(f.categoria)) }; }); },
    criticas: function (d) {
      var c = [], f = d.fatores || [], usadas = {}; f.forEach(function (x) { if (x.texto) usadas[NFD.normCat(x.categoria)] = 1; });
      if (f.length >= 3 && Object.keys(usadas).length === 1) c.push('Todos os fatores estão em uma categoria. Vale perguntar o que há nas outras cinco.');
      var vazias = NFD.CATS.filter(function (x) { return !usadas[x[0]]; });
      if (f.length >= 2 && vazias.length && vazias.length < 6) c.push('Ninguém olhou: ' + vazias.map(function (x) { return x[1]; }).join(', ') + '.');
      var sem = f.filter(function (x) { return !(x.evidencias || []).length; }).length; if (sem) c.push(sem + ' fator(es) sem evidência.');
      return c;
    }
  });

  /* ======================================================================
     ÁRVORE DE FALHAS
     ====================================================================== */
  function filhos(nos, id) { return nos.filter(function (n) { return n.pai === id; }); }
  function conjuntos(nos, no) {
    var fs = filhos(nos, no.id); if (!fs.length) return [[no.id]];
    var sub = fs.map(function (f) { return conjuntos(nos, f); });
    if (no.porta === 'E') { var r = [[]]; sub.forEach(function (s) { var n = []; r.forEach(function (a) { s.forEach(function (b) { n.push(a.concat(b)); }); }); r = n; }); return r; }
    return [].concat.apply([], sub);
  }
  function minimos(sets) {
    var u = sets.map(function (s) { return s.filter(function (x, i) { return s.indexOf(x) === i; }).sort(); });
    return u.filter(function (s, i) { return !u.some(function (o, j) { return (j !== i && o.length < s.length && o.every(function (x) { return s.indexOf(x) >= 0; })) || (j < i && o.length === s.length && o.join() === s.join()); }); });
  }
  NFD.cortesArvore = function (d) { return minimos(conjuntos(d.nos || [], { id: 'topo', porta: (d.topo || {}).porta || 'OU' })).sort(function (a, b) { return a.length - b.length; }); };
  DES.arvore = function (d, opc) {
    opc = opc || {}; var nos = d.nos || [], NW = 168, NH = 66, HG = 26, LH = 170, M = 40;
    var raiz = { id: 'topo', texto: (d.topo || {}).texto || (opc.edit ? 'Clique para escrever o evento-topo' : '(sem evento-topo)'), porta: (d.topo || {}).porta || 'OU' }, pos = {}, maxY = 0;
    function larg(n) { var fs = filhos(nos, n.id); if (!fs.length) return NW + HG; var s = 0; fs.forEach(function (f) { s += larg(f); }); return Math.max(s, NW + HG); }
    function coloca(n, esq, nivel) { var w = larg(n), fs = filhos(nos, n.id), x = esq + w / 2; pos[n.id] = { x: x, y: M + nivel * LH, nivel: nivel }; maxY = Math.max(maxY, M + nivel * LH); var e = esq; fs.forEach(function (f) { coloca(f, e, nivel + 1); e += larg(f); }); }
    var W = Math.max(larg(raiz) + M * 2, 640); coloca(raiz, M + (W - M * 2 - larg(raiz)) / 2, 0);
    var H = maxY + NH + 90, partes = [];
    function gate(x, y, tipo) {
      var c = tipo === 'E' ? '#5B6B8C' : '#8E5BD9';
      var forma = tipo === 'E' ? '<path d="M -21 16 L -21 -4 Q -21 -22 0 -22 Q 21 -22 21 -4 L 21 16 Z" fill="' + c + '"/>' : '<path d="M -21 16 Q -21 -8 0 -24 Q 21 -8 21 16 Q 0 8 -21 16 Z" fill="' + c + '"/>';
      return '<g transform="translate(' + x + ',' + y + ')">' + forma + '<text x="0" y="8" text-anchor="middle" font-size="11" font-weight="800" fill="#fff">' + (tipo === 'E' ? 'E' : 'OU') + '</text></g>';
    }
    function desenhaNo(n) {
      var p = pos[n.id], fs = filhos(nos, n.id), topo = n.id === 'topo', tem = (n.evidencias || []).length, folha = !fs.length;
      var cor = topo ? '#1F2547' : (CC[NFD.normCat(n.categoria)] || '#2F5BFF'), ls = quebra(n.texto || (opc.edit ? 'Clique para escrever' : '(vazio)'), 23, 3);
      var x0 = p.x - NW / 2, y0 = p.y;
      if (fs.length) {
        var gy = y0 + NH + 40; partes.push('<line x1="' + p.x + '" y1="' + (y0 + NH) + '" x2="' + p.x + '" y2="' + (gy - 22) + '" stroke="#8E96B5" stroke-width="2.2"/>' + gate(p.x, gy, n.porta));
        var by = gy + 36; partes.push('<line x1="' + p.x + '" y1="' + (gy + 16) + '" x2="' + p.x + '" y2="' + by + '" stroke="#8E96B5" stroke-width="2.2"/>');
        var xsf = fs.map(function (f) { return pos[f.id].x; }); partes.push('<line x1="' + Math.min.apply(null, xsf) + '" y1="' + by + '" x2="' + Math.max.apply(null, xsf) + '" y2="' + by + '" stroke="#8E96B5" stroke-width="2.2"/>');
        fs.forEach(function (f) { partes.push('<line x1="' + pos[f.id].x + '" y1="' + by + '" x2="' + pos[f.id].x + '" y2="' + pos[f.id].y + '" stroke="#8E96B5" stroke-width="2.2"/>'); });
      }
      var atr = 'data-click="1" ' + (topo ? 'data-topo="1"' : 'data-no="' + n.id + '" data-nivel="' + p.nivel + '"');
      var fill = topo || !folha ? cor : '#fff', tc = topo || !folha ? '#fff' : INK;
      partes.push('<g ' + atr + '><rect x="' + x0 + '" y="' + y0 + '" width="' + NW + '" height="' + NH + '" rx="' + (folha && !topo ? 33 : 12) + '" fill="' + fill + '" stroke="' + (topo ? '#1F2547' : cor) + '" stroke-width="3"' + (folha && !topo && !tem ? ' stroke-dasharray="6 4"' : '') + '/>' + txt(p.x, y0 + NH / 2, ls, { fill: tc, 'font-size': 11.5, 'font-weight': 600, 'line-height': 13.5 }) +
        (folha && !topo ? '<circle cx="' + (x0 + NW - 10) + '" cy="' + (y0 + 6) + '" r="9" fill="' + (tem ? '#22B573' : '#E0A800') + '"/><text x="' + (x0 + NW - 10) + '" y="' + (y0 + 10) + '" text-anchor="middle" font-size="12" font-weight="800" fill="#fff">' + (tem ? '✓' : '!') + '</text>' : '') + '</g>');
      if (opc.edit && p.nivel < 3) partes.push('<g data-click="1" data-add-filho="' + n.id + '"><circle cx="' + p.x + '" cy="' + (y0 + NH + (fs.length ? 0 : 16)) + '" r="' + (fs.length ? 0 : 12) + '" fill="#fff" stroke="#8E96B5" stroke-width="2" stroke-dasharray="3 3"/>' + (fs.length ? '' : '<text x="' + p.x + '" y="' + (y0 + NH + 21) + '" text-anchor="middle" font-size="16" font-weight="700" fill="#6B7194">+</text>') + '</g>');
      fs.forEach(desenhaNo);
    }
    desenhaNo(raiz);
    return { svg: doc(W, H, partes.join('')), w: W, h: H };
  };
  NFD.registrar({
    id: 'arvore', tipo: 'evento', nome: 'Árvore de falhas', origem: 'Árvore com portas E/OU e caminhos mínimos de corte',
    resumo: 'Parte do evento-topo e abre até 3 níveis de causas com portas E/OU. Calcula os caminhos mínimos de corte: as menores combinações de falhas que levam ao problema, incluindo pontos únicos de falha.',
    usar: ['A falha depende de combinações de problemas', 'Há dependências entre tarefas envolvidas', 'Quer achar pontos únicos de falha'],
    evitar: ['A causa é simples e linear (use 5 Porquês)', 'Você ainda não conhece as dependências'],
    precisa: 'Um evento-topo e evidências. O app sugere a primeira camada a partir das dependências, atrasos e histórico da tarefa.',
    ia: 'Confere se as portas E/OU fazem sentido, se falta algum ramo e se há combinações que a árvore ainda não considerou.',
    dica: 'Toque no evento-topo para descrevê-lo. Use o "+" abaixo de um quadro para abrir uma causa. Porta OU: qualquer filho basta. Porta E: só acontece se todos ocorrerem. As pontas (círculos) são as falhas básicas e precisam de evidência (✓). Máximo de 3 níveis.',
    vazio: function (o) { return { topo: { texto: o && o.gatilho ? o.gatilho.texto : '', ref: o && o.gatilho ? o.gatilho.ref : '', porta: 'OU' }, nos: [], causas: [] }; },
    render: function (box, st) {
      var d = st.dados; d.nos = d.nos || []; d.topo = d.topo || { texto: '', ref: '', porta: 'OU' }; d.nos.forEach(function (n) { n.porta = n.porta || 'OU'; });
      var ro = st.readonly, banco = st.banco(), modo = 'visual';
      function sync() { var folhas = d.nos.filter(function (n) { return !filhos(d.nos, n.id).length; }); d.causas = causasDe(folhas.map(function (n) { return { id: n.id, texto: n.texto, categoria: n.categoria, evidencias: n.evidencias, peso_dias: 0 }; })); }
      var tools = barraFerr(box), cv = h('div'), cortes = h('div'); box.appendChild(cv); box.appendChild(cortes);
      var sv = seg([['visual', 'Visual'], ['lista', 'Lista']], modo, function (v) { modo = v; pintar(); sv.querySelectorAll('button').forEach(function (b) { b.classList.toggle('nf-sel', b.getAttribute('data-seg') === modo); }); }); tools.appendChild(sv);
      var b1 = NFD.btn('+ Causa no primeiro nível', 'nf-prim nf-peq', function () { adicionar('topo'); }); b1.setAttribute('data-acao', 'add-nivel1'); tools.appendChild(b1);
      var b2 = NFD.btn('Sugerir pelas dependências', 'nf-peq', function () { abrirSugestao(); }); b2.setAttribute('data-acao', 'sugerir-camada'); tools.appendChild(b2);
      var fim = h('span', 'nf-fim'); fim.appendChild(botaoImagem(st, function () { return DES.arvore(d, {}).svg; }, 'arvore-de-falhas')); tools.appendChild(fim);
      function nivelDe(n) { var k = 1, x = n; while (x && x.pai && x.pai !== 'topo') { x = d.nos.filter(function (y) { return y.id === x.pai; })[0]; k++; } return k; }
      function adicionar(pai) {
        var pn = d.nos.filter(function (n) { return n.id === pai; })[0]; if (pn && nivelDe(pn) >= 3) return;
        var n = { id: novoId('nd'), pai: pai, texto: '', categoria: pn ? pn.categoria : 'processo', evidencias: [], porta: 'OU' }; d.nos.push(n); sync(); st.mudou(); pintar(); abrirNo(n.id);
      }
      function pintar() {
        sync(); cv.textContent = ''; cortes.textContent = '';
        if (modo === 'lista') {
          var ul = h('div', 'nf-dg-card'); ul.setAttribute('data-lista-arvore', '1');
          var bt = NFD.btn('TOPO: ' + (d.topo.texto || '(escreva o evento-topo)'), 'nf-peq', function () { abrirTopo(); }); bt.setAttribute('data-ro-ok', '1'); bt.style.cssText = 'display:block;width:100%;text-align:left;margin:0 0 8px'; ul.appendChild(bt);
          (function lista(pai, nv) { filhos(d.nos, pai).forEach(function (n) { var b = NFD.btn('Nível ' + nv + (filhos(d.nos, n.id).length ? ' (' + n.porta + ')' : ' · falha básica') + ': ' + (n.texto || 'sem texto'), 'nf-peq', function () { abrirNo(n.id); }); b.style.cssText = 'display:block;width:calc(100% - ' + (nv * 22) + 'px);margin:0 0 6px ' + (nv * 22) + 'px;text-align:left'; b.setAttribute('data-ro-ok', '1'); b.setAttribute('data-no-lista', n.id); ul.appendChild(b); lista(n.id, nv + 1); }); })('topo', 1);
          cv.appendChild(ul);
        } else {
          var r = DES.arvore(d, { edit: !ro }), p = papel(r.svg); cv.appendChild(p);
          ativar(p, '[data-topo]', function () { abrirTopo(); }); ativar(p, '[data-no]', function (el) { abrirNo(el.getAttribute('data-no')); });
          if (!ro) ativar(p, '[data-add-filho]', function (el) { adicionar(el.getAttribute('data-add-filho')); });
        }
        if (!d.nos.length) return;
        var sets = NFD.cortesArvore(d), nm = function (id) { var n = d.nos.filter(function (x) { return x.id === id; })[0]; return n ? (n.texto || '(sem texto)') : id; };
        var c = h('div', 'nf-dg-card'); c.style.marginTop = '12px'; c.setAttribute('data-cortes', '1'); c.appendChild(h('h4', null, 'Caminhos mínimos de corte (' + sets.length + ')'));
        c.appendChild(h('div', 'nf-dg-sub', 'Cada linha é a menor combinação de falhas básicas que leva ao evento-topo. Quanto menor, mais frágil.'));
        sets.slice(0, 10).forEach(function (s) { var li = h('div', 'nf-dg-item'); li.style.margin = '6px 0'; li.style.setProperty('--c', s.length === 1 ? '#E5202E' : '#E0A800'); var t = h('div', 'nf-t'); t.appendChild(h('b', null, s.length === 1 ? 'Ponto único de falha' : 'Combinação de ' + s.length + ' falhas')); var sm = h('small', null, s.map(nm).join('  +  ')); sm.style.whiteSpace = 'normal'; t.appendChild(sm); li.appendChild(t); c.appendChild(li); });
        cortes.appendChild(c);
      }
      function travarGav() { var g = document.getElementById('nfDgGaveta'); if (g) g.querySelectorAll('input,select,textarea,button').forEach(function (x) { if (x.getAttribute('data-acao') !== 'fechar-gaveta') x.disabled = true; }); }
      function abrirTopo() {
        var c = h('div'), av = h('div');
        c.appendChild(campoTexto('Evento-topo (o problema a explicar)', d.topo.texto, function (v, fimEd) { d.topo.texto = v; st.mudou(); avisoPessoa(av, st, v); if (fimEd) pintar(); }, 3)); c.appendChild(av);
        if (filhos(d.nos, 'topo').length) { var ps = NFD.sel([['OU', 'Porta OU: qualquer filho causa o evento'], ['E', 'Porta E: só se todos ocorrerem']], d.topo.porta || 'OU'); ps.setAttribute('aria-label', 'Porta do topo'); ps.addEventListener('change', function () { d.topo.porta = ps.value; st.mudou(); pintar(); }); c.appendChild(NFD.campo('Porta', ps)); }
        st.gaveta('Evento-topo', c); if (ro) travarGav();
      }
      function abrirNo(id) {
        var n = d.nos.filter(function (x) { return x.id === id; })[0]; if (!n) return; n.evidencias = n.evidencias || []; var tem = filhos(d.nos, n.id).length;
        var c = h('div'), av = h('div');
        c.appendChild(campoTexto('Causa', n.texto, function (v, fimEd) { n.texto = v; sync(); st.mudou(); avisoPessoa(av, st, v); if (fimEd) { pintar(); st.etapa('causa no nível ' + nivelDe(n)); } }, 3)); c.appendChild(av);
        var l = h('div', 'nf-dg-linha'); l.appendChild(NFD.campo('Categoria', categoriaSel(n.categoria, function (v) { n.categoria = v; sync(); st.mudou(); pintar(); })));
        if (tem) { var po = NFD.sel([['OU', 'Porta OU'], ['E', 'Porta E']], n.porta); po.setAttribute('aria-label', 'Porta'); po.addEventListener('change', function () { n.porta = po.value; st.mudou(); pintar(); }); l.appendChild(NFD.campo('Porta dos filhos', po)); }
        c.appendChild(l);
        if (!tem) { var ev = h('div', 'nf-dg-campo'); ev.appendChild(h('span', null, 'Evidências reais (falha básica)')); ev.appendChild(NFD.pickerEv(banco, n.evidencias, function () { sync(); st.mudou(); pintar(); }, { externas: (d.evidencias_externas = d.evidencias_externas || []) })); c.appendChild(ev); }
        var ac = h('div', 'nf-dg-botoes'); ac.style.marginTop = '10px';
        if (nivelDe(n) < 3) { var add = NFD.btn('+ Causa abaixo', 'nf-peq', function () { adicionar(n.id); }); add.setAttribute('data-acao', 'add-filho'); ac.appendChild(add); }
        ac.appendChild(NFD.btn('Remover', 'nf-peq nf-perigo', function () { var rem = {}; (function col(i2) { rem[i2] = 1; filhos(d.nos, i2).forEach(function (f) { col(f.id); }); })(n.id); d.nos = d.nos.filter(function (x) { return !rem[x.id]; }); sync(); st.mudou(); st.fecharGaveta(); pintar(); }));
        c.appendChild(ac); st.gaveta('Causa · nível ' + nivelDe(n), c); if (ro) travarGav();
      }
      function abrirSugestao() {
        var c = h('div'); c.appendChild(h('p', 'nf-dg-sub', 'O app lê as dependências, os atrasos e o histórico da tarefa escolhida e propõe a primeira camada de causas, já com evidências. Você revisa e edita.'));
        var pj = NFD.projeto(st.reg.projeto_id), opT = [['', 'Escolha a tarefa do problema...']]; (pj ? [pj] : S.ctx.projetos).forEach(function (p) { p.tarefas.filter(function (t) { return !NFD.feita(t) || t.deps.length; }).forEach(function (t) { opT.push([p.id + ':' + t.id, t.texto.slice(0, 70)]); }); });
        var sg = NFD.sel(opT.slice(0, 200), ''); sg.setAttribute('aria-label', 'Tarefa para sugerir causas'); c.appendChild(NFD.campo('Tarefa', sg));
        var bs = NFD.btn('Sugerir camada 1', 'nf-prim', function () {
          if (!sg.value) return;
          var pid = sg.value.split(':')[0], tid = sg.value.slice(pid.length + 1), p = NFD.projeto(pid), t = p.tarefas.filter(function (x) { return x.id === tid; })[0]; if (!t) return;
          d.topo.ref = sg.value; if (!d.topo.texto) d.topo.texto = 'Problema em "' + t.texto + '"';
          var bn = NFD.banco(pid, d.evidencias_externas), sug = [];
          function E1(e) { return [{ id: e.id, tipo: e.tipo, resumo: e.resumo, ref: e.ref }]; }
          t.deps.forEach(function (did) { var pr = p.tarefas.filter(function (x) { return x.id === did; })[0]; if (pr && !NFD.feita(pr)) { var ev = bn.filter(function (e) { return e.tarefa_id === did && (e.tipo === 'atraso' || e.tipo === 'bloqueio'); })[0]; sug.push({ texto: 'A predecessora "' + pr.texto + '" não foi concluída a tempo', categoria: 'dependencia', evidencias: ev ? E1(ev) : [] }); } });
          bn.filter(function (e) { return e.tarefa_id === tid; }).forEach(function (e) { if (e.tipo === 'mudanca_data') sug.push({ texto: 'O prazo foi alterado várias vezes sem replanejamento', categoria: 'estimativa', evidencias: E1(e) }); if (e.tipo === 'reabertura') sug.push({ texto: 'O trabalho voltou para ajustes depois de entregue', categoria: 'qualidade', evidencias: E1(e) }); if (e.tipo === 'sem_responsavel') sug.push({ texto: 'A tarefa ficou sem responsável definido', categoria: 'capacidade', evidencias: E1(e) }); if (e.tipo === 'lacuna') sug.push({ texto: 'O atraso não gerou aviso nem registro', categoria: 'processo', evidencias: E1(e) }); });
          if (!sug.length) { st.msg('Não encontrei causas pelas dependências e pelo histórico desta tarefa. Adicione os ramos à mão.', true); return; }
          sug.forEach(function (s) { d.nos.push({ id: novoId('nd'), pai: 'topo', texto: s.texto, categoria: s.categoria, evidencias: s.evidencias, porta: 'OU' }); });
          sync(); st.mudou(); st.fecharGaveta(); pintar(); st.etapa('camada 1 sugerida');
        });
        bs.setAttribute('data-acao', 'executar-sugestao'); c.appendChild(bs); st.gaveta('Sugerir pelas dependências', c); if (ro) travarGav();
      }
      pintar();
    },
    pronto: function (d) {
      if (!String((d.topo || {}).texto || '').trim()) return { ok: false, motivo: 'Escreva o evento-topo.' };
      var folhas = (d.nos || []).filter(function (n) { return !filhos(d.nos, n.id).length && n.texto && (n.evidencias || []).length; });
      return folhas.length ? { ok: true } : { ok: false, motivo: 'Ao menos uma falha básica (ponta da árvore) precisa ter texto e evidência.' };
    },
    itens: function (d) {
      var nos = d.nos || [], nm = function (id) { var n = nos.filter(function (x) { return x.id === id; })[0]; return n ? n.texto : ''; }, sets = NFD.cortesArvore(d), out = [];
      sets.filter(function (s) { return s.length === 1; }).slice(0, 5).forEach(function (s) { out.push({ titulo: 'Eliminar ponto único de falha: ' + nm(s[0]).slice(0, 100), descricao: 'Esta falha sozinha leva ao evento-topo.', origem: 'Árvore de falhas (ponto único)' }); });
      sets.filter(function (s) { return s.length === 2; }).slice(0, 4).forEach(function (s) { out.push({ titulo: 'Quebrar a combinação: ' + s.map(nm).join(' + ').slice(0, 110), descricao: 'Basta neutralizar uma das duas falhas para quebrar este caminho.', origem: 'Árvore de falhas (combinação de 2)' }); });
      return out;
    },
    criticas: function (d) {
      var c = [], nos = d.nos || [], folhas = nos.filter(function (n) { return !filhos(nos, n.id).length; });
      var sem = folhas.filter(function (n) { return !(n.evidencias || []).length; }).length; if (sem) c.push(sem + ' falha(s) básica(s) sem evidência: não entram nos padrões.');
      if (nos.length >= 3 && nos.every(function (n) { return n.pai === 'topo'; })) c.push('Todas as causas estão no primeiro nível. Pergunte "por quê?" de cada uma para abrir o segundo nível.');
      if (nos.length >= 4 && !nos.some(function (n) { return n.porta === 'E'; })) c.push('Só há portas OU. Existe alguma falha que só acontece se duas coisas acontecerem juntas?');
      return c;
    }
  });

  /* ======================================================================
     REGISTRO DE RISCOS PELA IA
     ====================================================================== */
  function corRisco(p, i) { var s = p * i; return s >= 15 ? '#E5202E' : (s >= 8 ? '#FF8A1F' : (s >= 4 ? '#E0A800' : '#22B573')); }
  DES.matriz = function (riscos, opc) {
    opc = opc || {}; var CW = 78, CH = 64, X0 = 70, Y0 = 20, W = X0 + CW * 5 + 24, H = Y0 + CH * 5 + 58, partes = [];
    for (var p = 5; p >= 1; p--) {
      partes.push('<text x="' + (X0 - 14) + '" y="' + (Y0 + (5 - p) * CH + CH / 2 + 4) + '" text-anchor="end" font-size="12" font-weight="700" fill="' + SUAVE + '">' + p + '</text>');
      for (var im = 1; im <= 5; im++) {
        var x = X0 + (im - 1) * CW, y = Y0 + (5 - p) * CH, lista = riscos.filter(function (r) { return r.probabilidade === p && r.impacto === im; });
        partes.push('<rect x="' + (x + 2) + '" y="' + (y + 2) + '" width="' + (CW - 4) + '" height="' + (CH - 4) + '" rx="10" fill="' + corRisco(p, im) + '" opacity="' + (lista.length ? 0.95 : 0.3) + '" data-p="' + p + '" data-i="' + im + '"/>');
        lista.slice(0, 6).forEach(function (r, k) { var idx = riscos.indexOf(r) + 1, cx = x + 20 + (k % 3) * 22, cy = y + 20 + Math.floor(k / 3) * 24; partes.push('<g data-click="1" data-risco-m="' + r.id + '"><circle cx="' + cx + '" cy="' + cy + '" r="10" fill="#fff"/><text x="' + cx + '" y="' + (cy + 4) + '" text-anchor="middle" font-size="11" font-weight="800" fill="' + INK + '">R' + idx + '</text></g>'); });
      }
    }
    for (var i2 = 1; i2 <= 5; i2++) partes.push('<text x="' + (X0 + (i2 - 1) * CW + CW / 2) + '" y="' + (Y0 + CH * 5 + 20) + '" text-anchor="middle" font-size="12" font-weight="700" fill="' + SUAVE + '">' + i2 + '</text>');
    partes.push('<text x="' + (X0 + CW * 2.5) + '" y="' + (Y0 + CH * 5 + 44) + '" text-anchor="middle" font-size="12" font-weight="800" fill="' + INK + '">IMPACTO</text><text transform="translate(16,' + (Y0 + CH * 2.5) + ') rotate(-90)" text-anchor="middle" font-size="12" font-weight="800" fill="' + INK + '">PROBABILIDADE</text>');
    return { svg: doc(W, H, partes.join('')), w: W, h: H };
  };
  NFD.registrar({
    id: 'riscos_ia', tipo: 'preditivo', nome: 'Registro de riscos pela IA', origem: 'Registro de riscos com matriz e plano de mitigação',
    resumo: 'A IA lê as tarefas, prazos, dependências e o histórico do projeto e propõe um registro de riscos com justificativa e plano de mitigação. Você aceita, edita ou rejeita cada risco, e a matriz mostra o que priorizar.',
    usar: ['Quer um primeiro registro de riscos sem começar do zero', 'O projeto tem tarefas, datas e dependências cadastradas', 'Precisa de plano de mitigação para cada risco'],
    evitar: ['O projeto ainda não tem tarefas', 'Você precisa de uma probabilidade estatística do prazo (use a simulação)'],
    precisa: 'Tarefas do projeto escolhido. A IA recebe um resumo sem os nomes das pessoas.',
    ia: 'É a própria ferramenta: propõe os riscos com a justificativa dos dados. Cada um só entra se você aceitar.',
    dica: 'Escolha o projeto e toque em "Identificar riscos com IA". Aceite ou rejeite cada proposta. Toque num risco (ou na bolinha da matriz) para editar probabilidade, impacto e o plano de mitigação. Riscos descrevem condições do projeto, nunca pessoas.',
    vazio: function (o) { return { riscos: o && o.risco ? [{ id: novoId('rk'), titulo: String(o.risco.titulo || '').slice(0, 160), categoria: NFD.normCat(o.risco.categoria), probabilidade: 3, impacto: 3, justificativa: '', mitigacao: '', origem: 'manual' }] : [], candidatos: [] }; },
    render: function (box, st) {
      var d = st.dados; d.riscos = d.riscos || []; d.candidatos = d.candidatos || []; var ro = st.readonly;
      var opP = []; S.ctx.projetos.forEach(function (p) { opP.push([p.id, p.nome]); });
      var tools = barraFerr(box);
      var sp = opP.length ? NFD.sel(opP, st.reg.projeto_id || opP[0][0]) : null; if (sp) { sp.setAttribute('aria-label', 'Projeto a analisar'); sp.style.width = 'auto'; tools.appendChild(sp); }
      var go = NFD.btn('Identificar riscos com IA', 'nf-prim nf-peq', identificar); go.setAttribute('data-acao', 'riscos-ia'); go.disabled = !sp; tools.appendChild(go);
      var man = NFD.btn('+ Registrar à mão', 'nf-peq', function () { var r = { id: novoId('rk'), titulo: '', categoria: 'processo', probabilidade: 3, impacto: 3, justificativa: '', mitigacao: '', origem: 'manual' }; d.riscos.push(r); st.mudou(); pintar(); abrir(r.id); }); man.setAttribute('data-acao', 'risco-manual'); tools.appendChild(man);
      var fim = h('span', 'nf-fim'); fim.appendChild(botaoImagem(st, function () { return DES.matriz(d.riscos, {}).svg; }, 'matriz-de-riscos')); tools.appendChild(fim);
      var grade = h('div'); grade.style.cssText = 'display:grid;gap:16px;grid-template-columns:minmax(0,520px) minmax(0,1fr);align-items:start'; box.appendChild(grade);
      var esq = h('div'), dir = h('div'); grade.appendChild(esq); grade.appendChild(dir);
      if (window.matchMedia && window.matchMedia('(max-width:900px)').matches) grade.style.gridTemplateColumns = 'minmax(0,1fr)';
      async function identificar() {
        var p = NFD.projeto(sp.value), hm = {}; S.ctx.hist.forEach(function (x) { hm[x.projeto_id + '|' + x.tarefa_id] = x; });
        var abertas = p.tarefas.filter(function (t) { return !NFD.feita(t); }).slice(0, 60).map(function (t) { var hi = hm[p.id + '|' + t.id] || {}; return { t: t.texto.slice(0, 90), s: t.status, prazo: t.prazo || null, inicio: t.inicio || null, deps: (t.deps || []).length, responsavel: (t.responsaveis || []).length ? 'sim' : 'nao', adiamentos: hi.mudancas_prazo || 0, reaberturas: hi.reaberturas || 0 }; });
        if (!abertas.length) { st.msg('Este projeto não tem tarefas abertas.', true); return; }
        go.disabled = true; go.textContent = 'Analisando...';
        var r = await NFD.pedirIA({ tarefa: 'riscos', contexto: { projeto: p.nome, hoje: U.ymd(hoje()), total_tarefas: p.tarefas.length, tarefas_abertas: abertas, alertas: NFD.regras().filter(function (a) { return a.projeto_id === p.id; }).slice(0, 12).map(function (a) { return { regra: a.regra, texto: a.texto.replace(/"[^"]*"/g, '"tarefa"') }; }) } });
        go.disabled = false; go.textContent = 'Identificar riscos com IA';
        if (!r.ok) { st.msg(r.erro, true); return; }
        st.reg.projeto_id = p.id; st.reg.projeto_nome = p.nome;
        d.candidatos = (r.riscos || []).map(function (x) { return { id: novoId('rk'), titulo: x.titulo, categoria: NFD.normCat(x.categoria), probabilidade: x.probabilidade, impacto: x.impacto, justificativa: x.justificativa, mitigacao: x.mitigacao, origem: 'ia' }; });
        if (!d.candidatos.length) st.msg('A IA não encontrou riscos claros nos dados. Registre à mão se preferir.');
        st.mudou(); pintar(); st.etapa('riscos propostos pela IA');
      }
      function pintar() {
        esq.textContent = ''; dir.textContent = '';
        var r = DES.matriz(d.riscos, {}), p = papel(r.svg); esq.appendChild(p); ativar(p, '[data-risco-m]', function (el) { abrir(el.getAttribute('data-risco-m')); });
        if (d.candidatos.length) {
          dir.appendChild(h('h4', 'nf-dg-sub', 'Propostas da IA: aceite ou rejeite (' + d.candidatos.length + ')'));
          d.candidatos.forEach(function (c, i) {
            var it = h('div', 'nf-dg-item'); it.style.alignItems = 'flex-start'; it.style.marginBottom = '8px'; it.style.setProperty('--c', corRisco(c.probabilidade, c.impacto)); it.setAttribute('data-candidato', c.id);
            var t = h('div', 'nf-t'); t.style.whiteSpace = 'normal'; var b = h('b', null, c.titulo); b.style.whiteSpace = 'normal'; t.appendChild(b);
            t.appendChild(h('small', null, NFD.catNome(c.categoria) + ' · probabilidade ' + c.probabilidade + ' · impacto ' + c.impacto)); t.appendChild(h('small', null, 'Por quê: ' + c.justificativa)); t.appendChild(h('small', null, 'Mitigação sugerida: ' + c.mitigacao)); it.appendChild(t);
            var col = h('div'); col.style.cssText = 'display:flex;flex-direction:column;gap:6px';
            var ac = NFD.btn('Aceitar', 'nf-peq nf-prim', function () { d.riscos.push({ id: novoId('rk'), titulo: c.titulo, categoria: c.categoria, probabilidade: c.probabilidade, impacto: c.impacto, justificativa: c.justificativa, mitigacao: c.mitigacao, origem: 'ia' }); d.candidatos.splice(i, 1); st.mudou(); pintar(); st.etapa('risco aceito'); if (NFD.achaPessoa(c.titulo + ' ' + c.mitigacao)) st.msg('O risco cita uma pessoa. Edite o texto para descrever a condição.', true); });
            var rj = NFD.btn('Rejeitar', 'nf-peq', function () { d.candidatos.splice(i, 1); d.rejeitados = (d.rejeitados || 0) + 1; st.mudou(); pintar(); }); ac.setAttribute('data-ro-ok', '1'); rj.setAttribute('data-ro-ok', '1');
            col.appendChild(ac); col.appendChild(rj); it.appendChild(col); dir.appendChild(it);
          });
        }
        dir.appendChild(h('h4', 'nf-dg-sub', 'Riscos registrados (' + d.riscos.length + ')'));
        if (!d.riscos.length) dir.appendChild(h('div', 'nf-dg-vazio', 'Nenhum risco aceito ainda.'));
        d.riscos.forEach(function (rk, i) {
          var it = h('button', 'nf-dg-item'); it.type = 'button'; it.style.marginBottom = '8px'; it.style.setProperty('--c', corRisco(rk.probabilidade, rk.impacto)); it.setAttribute('data-risco', rk.id); it.setAttribute('data-ro-ok', '1');
          var t = h('div', 'nf-t'); t.appendChild(h('b', null, 'R' + (i + 1) + ' · ' + (rk.titulo || 'Sem título'))); t.appendChild(h('small', null, NFD.catNome(NFD.normCat(rk.categoria)) + ' · P' + rk.probabilidade + ' × I' + rk.impacto + ' = ' + rk.probabilidade * rk.impacto + (rk.mitigacao ? '' : ' · sem plano de mitigação'))); it.appendChild(t); it.addEventListener('click', function () { abrir(rk.id); }); dir.appendChild(it);
        });
      }
      function abrir(id) {
        var rk = d.riscos.filter(function (x) { return x.id === id; })[0]; if (!rk) return;
        var c = h('div'), av = h('div');
        c.appendChild(campoTexto('Risco (uma frase)', rk.titulo, function (v, fimEd) { rk.titulo = v; st.mudou(); avisoPessoa(av, st, v); if (fimEd) pintar(); }, 2, 160)); c.appendChild(av);
        var l = h('div', 'nf-dg-linha'); l.appendChild(NFD.campo('Categoria', categoriaSel(rk.categoria, function (v) { rk.categoria = v; st.mudou(); pintar(); })));
        var sp2 = NFD.sel([['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5']], String(rk.probabilidade)); sp2.setAttribute('aria-label', 'Probabilidade'); sp2.addEventListener('change', function () { rk.probabilidade = Number(sp2.value); st.mudou(); pintar(); });
        var si = NFD.sel([['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5']], String(rk.impacto)); si.setAttribute('aria-label', 'Impacto'); si.addEventListener('change', function () { rk.impacto = Number(si.value); st.mudou(); pintar(); });
        l.appendChild(NFD.campo('Probabilidade (1-5)', sp2)); l.appendChild(NFD.campo('Impacto (1-5)', si)); c.appendChild(l);
        var mi = document.createElement('textarea'); mi.className = 'nf-dg-in'; mi.value = rk.mitigacao || ''; mi.setAttribute('aria-label', 'Plano de mitigação'); mi.addEventListener('input', function () { rk.mitigacao = mi.value; st.mudou(); }); mi.addEventListener('change', function () { avisoPessoa(av, st, rk.titulo + ' ' + rk.mitigacao); pintar(); }); c.appendChild(NFD.campo('Plano de mitigação (vira tarefa)', mi));
        if (rk.justificativa) c.appendChild(h('div', 'nf-dg-sub', 'Por quê: ' + rk.justificativa));
        var pas = NFD.blocoPassado(rk.titulo, rk.categoria, st.reg.id); if (pas) { pas.style.marginTop = '8px'; c.appendChild(pas); }
        var rm = NFD.btn('Remover risco', 'nf-peq nf-perigo', function () { d.riscos = d.riscos.filter(function (x) { return x.id !== id; }); st.mudou(); st.fecharGaveta(); pintar(); }); rm.style.marginTop = '10px'; c.appendChild(rm);
        st.gaveta('Risco', c); var g = document.getElementById('nfDgGaveta'); if (ro && g) g.querySelectorAll('input,select,textarea,button').forEach(function (x) { if (x.getAttribute('data-acao') !== 'fechar-gaveta') x.disabled = true; });
      }
      pintar();
    },
    pronto: function (d) { return (d.riscos || []).length ? { ok: true } : { ok: false, motivo: 'Aceite ou registre ao menos um risco para concluir.' }; },
    itens: function (d) { return (d.riscos || []).slice().sort(function (a, b) { return b.probabilidade * b.impacto - a.probabilidade * a.impacto; }).slice(0, 12).map(function (r) { return { titulo: 'Mitigar: ' + r.titulo.slice(0, 120), descricao: r.mitigacao || '', origem: 'Risco (probabilidade ' + r.probabilidade + ' x impacto ' + r.impacto + ')' }; }); },
    criticas: function (d) { var c = [], r = d.riscos || []; if (!r.length) return c; var sem = r.filter(function (x) { return !(x.mitigacao || '').trim(); }).length; if (sem) c.push(sem + ' risco(s) sem plano de mitigação: sem ele, a tarefa gerada fica vazia.'); if (r.length >= 4 && r.every(function (x) { return x.probabilidade * x.impacto >= 15; })) c.push('Todos os riscos estão no vermelho: confira se a escala está calibrada, senão nada fica priorizado.'); return c; }
  });

  /* ======================================================================
     SIMULAÇÃO DO PRAZO
     ====================================================================== */
    function montarRede(proj) {
    var ab = proj.tarefas.filter(function (t) { return !NFD.feita(t); });
    var mapa = {}, hj = hoje(), semDatas = 0;
    ab.forEach(function (t) {
      var d = 3, estimada = true, ini = t.inicio ? U.dif(hj, U.data(t.inicio)) : 0;
      if (t.marco) { d = 0; estimada = false; ini = t.prazo && !(t.deps || []).length ? U.dif(hj, U.data(t.prazo)) + 1 : 0; }
      else if (t.inicio && t.prazo) { d = Math.max(1, U.dif(U.data(t.inicio), U.data(t.prazo)) + 1); estimada = false; }
      else if (t.prazo) ini = U.dif(hj, U.data(t.prazo)) - 2;
      /* o que já está em andamento começou no passado; o resto começa, no mínimo, hoje */
      if (t.marco || (t.status !== 'andamento' && t.status !== 'aguardando')) ini = Math.max(0, ini);
      if (estimada) semDatas++;
      mapa[t.id] = { id: t.id, texto: t.texto, d: d, estimada: estimada, ini: ini, deps: (t.deps || []).filter(function (x) { return !!ab.filter(function (y) { return y.id === x; }).length; }), marco: t.marco, t: t };
    });
    var ordem = [], estado = {}, ciclo = false;
    function visita(id) { if (estado[id] === 2) return; if (estado[id] === 1) { ciclo = true; return; } estado[id] = 1; mapa[id].deps.forEach(visita); estado[id] = 2; ordem.push(id); }
    Object.keys(mapa).forEach(visita);
    return { mapa: mapa, ordem: ordem, ciclo: ciclo, semDatas: semDatas, total: ab.length };
  }
  /* nada aberto termina antes de hoje; marco não ocupa dia */
  function termina(n, s, dur) { return n.marco ? s : Math.max(1, s + dur); }
  function cpm(rede) {
    var es = {}, ef = {}, fim = 0;
    rede.ordem.forEach(function (id) { var n = rede.mapa[id]; var s = n.ini; n.deps.forEach(function (x) { s = Math.max(s, ef[x]); }); es[id] = s; ef[id] = termina(n, s, n.d); fim = Math.max(fim, ef[id]); });
    var suc = {}; rede.ordem.forEach(function (id) { rede.mapa[id].deps.forEach(function (x) { (suc[x] = suc[x] || []).push(id); }); });
    var lf = {}, ls = {};
    rede.ordem.slice().reverse().forEach(function (id) { var f = fim; (suc[id] || []).forEach(function (y) { f = Math.min(f, ls[y]); }); lf[id] = f; ls[id] = f - (ef[id] - es[id]); });
    var folga = {}; rede.ordem.forEach(function (id) { folga[id] = ls[id] - es[id]; });
    return { fim: fim, folga: folga, suc: suc };
  }
  /* Quanto cada tarefa concluída durou em relação ao planejado. Com poucas, não há base para falar em chance. */
  var AMOSTRA = 8;
  function historico() { var l = []; S.ctx.projetos.forEach(function (p) { l = l.concat(NFCalculo.desvios(p.tarefas, window.NFMedir)); }); return l; }
  function simular(rede, par, reais) {
    var N = par.iteracoes, ordem = rede.ordem, resultados = new Array(N), crit = {};
    ordem.forEach(function (id) { crit[id] = 0; });
    function tri(a, c, b) { var u = Math.random(), f = (c - a) / (b - a || 1); return u < f ? a + Math.sqrt(u * (b - a) * (c - a)) : b - Math.sqrt((1 - u) * (b - a) * (b - c)); }
    for (var it = 0; it < N; it++) {
      var ef = {}, via = {}, fim = 0, ultimo = null;
      for (var k = 0; k < ordem.length; k++) {
        var n = rede.mapa[ordem[k]], dur = reais ? Math.max(1, n.d * reais[Math.floor(Math.random() * reais.length)]) : tri(n.d * (1 - par.otimista / 100), n.d, n.d * (1 + par.pessimista / 100));
        var s = n.ini, v = null;
        for (var j = 0; j < n.deps.length; j++) if (ef[n.deps[j]] > s) { s = ef[n.deps[j]]; v = n.deps[j]; }
        ef[n.id] = termina(n, s, dur); via[n.id] = v;
        if (ef[n.id] > fim) { fim = ef[n.id]; ultimo = n.id; }
      }
      resultados[it] = fim;
      var c = ultimo; while (c) { crit[c]++; c = via[c]; }
    }
    resultados.sort(function (a, b) { return a - b; });
    return { resultados: resultados, crit: crit };
  }

  /* só mostra a chance quando ela vem do histórico ou da incerteza escolhida pela pessoa */
  function confiavel(s) { return s.prob != null && (s.base === 'historico' || s.base === 'minha'); }
  NFD.simulacaoConfiavel = confiavel;
  NFD.chance = function (p) { return p < 0.01 ? 'menos de 1%' : p > 0.99 ? 'mais de 99%' : Math.round(p * 100) + '%'; };

  DES.histograma = function (s, opc) {
    var W = 800, H = 366, X0 = 40, X1 = W - 30, Y0 = 66, Y1 = H - 50, mx = Math.max.apply(null, s.hist), bw = (X1 - X0) / s.hist.length, partes = [];
    function xDe(dias) { return X0 + (dias - s.min) / ((s.max - s.min) || 1) * (X1 - X0); }
    function dt(dias) { return fmt(somaDias(hoje(), Math.ceil(dias) - 1)); }
    s.hist.forEach(function (v, i) { var dias = s.min + (s.max - s.min) * (i + 0.5) / s.hist.length, cor = dias <= s.p50 ? '#2F5BFF' : (dias <= s.p80 ? '#9B5DE5' : (dias <= s.p95 ? '#E5742F' : '#E5202E')), bh = Math.max(2, v / mx * (Y1 - Y0)); partes.push('<rect x="' + (X0 + i * bw + 1.5) + '" y="' + (Y1 - bh) + '" width="' + (bw - 3) + '" height="' + bh + '" rx="3" fill="' + cor + '"/>'); });
    partes.push('<line x1="' + X0 + '" y1="' + Y1 + '" x2="' + X1 + '" y2="' + Y1 + '" stroke="#8E96B5" stroke-width="1.5"/>');
    [[s.p50, 'P50', '#2F5BFF'], [s.p80, 'P80', '#9B5DE5'], [s.p95, 'P95', '#E5742F']].forEach(function (m, i) { var x = xDe(m[0]), ly = 16 + i * 17, lado = x > W - 90 ? 'end' : x < 100 ? 'start' : 'middle'; /* cada data numa linha: iguais ou vizinhas não se sobrepõem */ partes.push('<line x1="' + x + '" y1="' + (ly + 5) + '" x2="' + x + '" y2="' + Y1 + '" stroke="' + m[2] + '" stroke-width="2" stroke-dasharray="4 3"/><text x="' + (x + (lado === 'end' ? 6 : lado === 'start' ? -6 : 0)) + '" y="' + ly + '" text-anchor="' + lado + '" font-size="11.5" font-weight="800" fill="' + m[2] + '">' + m[1] + ' · ' + dt(m[0]) + '</text>'); });
    if (s.alvo) { var dd = U.dif(hoje(), U.data(s.alvo)) + 1; if (dd >= s.min - 2 && dd <= s.max + 2) { var xa = xDe(dd); partes.push('<line x1="' + xa + '" y1="' + (Y0 + 6) + '" x2="' + xa + '" y2="' + Y1 + '" stroke="#1B1F3A" stroke-width="2.5"/><text x="' + xa + '" y="' + (Y1 + 18) + '" text-anchor="middle" font-size="11.5" font-weight="800" fill="#1B1F3A">Prazo-alvo ' + fmt(U.data(s.alvo)) + '</text>'); } }
    partes.push('<text x="' + X0 + '" y="' + (Y1 + 38) + '" font-size="11" fill="' + SUAVE + '">' + dt(s.min) + '</text><text x="' + X1 + '" y="' + (Y1 + 38) + '" text-anchor="end" font-size="11" fill="' + SUAVE + '">' + dt(s.max) + '</text>');
    return { svg: doc(W, H, partes.join('')), w: W, h: H };
  };
  NFD.registrar({
    id: 'montecarlo', tipo: 'preditivo', nome: 'Simulação do prazo', origem: 'Simulação de Monte Carlo e checagens do cronograma',
    resumo: 'Simula o cronograma milhares de vezes, mostra as datas prováveis de término, as tarefas que mais ficam no caminho crítico e a qualidade do cronograma. Com 8 tarefas já concluídas, calcula também a chance de cumprir o prazo.',
    usar: ['Quer as datas mais prováveis de término, não só o prazo do plano', 'O projeto tem dependências entre tarefas', 'Quer saber onde colocar buffer'],
    evitar: ['As tarefas quase não têm datas nem dependências', 'O projeto é muito curto (poucas tarefas)'],
    precisa: 'Tarefas com início, prazo e dependências. Tarefas sem datas entram com duração padrão de 3 dias e o resultado indica isso.',
    ia: 'Comenta o resultado: se a incerteza assumida é razoável, onde proteger o cronograma e o que pode estar subestimado.',
    dica: 'Escolha o projeto e toque em Simular. O gráfico mostra quando o projeto termina em metade (P50), 80% (P80) e 95% (P95) das simulações. As durações variam como as suas tarefas já concluídas variaram. Enquanto não houver tarefas suficientes, vale a incerteza de "Parâmetros". É um simulador próprio do NowFind, inspirado na técnica; não é o programa RiskyProject.',
    vazio: function () { return { simulacao: null, parametros: { otimista: 10, pessimista: 40, iteracoes: 2000 } }; },
    render: function (box, st) {
      var d = st.dados; d.parametros = Object.assign({ otimista: 10, pessimista: 40, iteracoes: 2000 }, d.parametros || {}); var ro = st.readonly;
      var opP = []; S.ctx.projetos.forEach(function (p) { opP.push([p.id, p.nome]); });
      if (!opP.length) { box.appendChild(h('div', 'nf-dg-vazio', 'Este espaço não tem projetos com tarefas para simular.')); return; }
      var tools = barraFerr(box);
      var sp = NFD.sel(opP, st.reg.projeto_id || opP[0][0]); sp.setAttribute('aria-label', 'Projeto a simular'); sp.style.width = 'auto'; tools.appendChild(sp);
      var go = NFD.btn('Simular', 'nf-prim nf-peq', rodar); go.setAttribute('data-acao', 'simular'); tools.appendChild(go);
      var pr = NFD.btn('Parâmetros', 'nf-peq', abrirParams); pr.setAttribute('data-ro-ok', '1'); tools.appendChild(pr);
      var fim = h('span', 'nf-fim'); fim.appendChild(botaoImagem(st, function () { return d.simulacao ? DES.histograma(d.simulacao, {}).svg : ''; }, 'simulacao-do-prazo')); tools.appendChild(fim);
      var res = h('div'); box.appendChild(res);
      function abrirParams() {
        var c = h('div'), i1 = NFD.inp('number', d.parametros.otimista), i2 = NFD.inp('number', d.parametros.pessimista), i3 = NFD.sel([['1000', '1.000'], ['2000', '2.000'], ['5000', '5.000']], String(d.parametros.iteracoes)), al = NFD.inp('date', d.parametros.alvo || '');
        i1.min = 0; i1.max = 60; i2.min = 0; i2.max = 300;
        [[i1, 'otimista'], [i2, 'pessimista'], [i3, 'iteracoes'], [al, 'alvo']].forEach(function (x) { x[0].addEventListener('change', function () { d.parametros[x[1]] = x[1] === 'alvo' ? x[0].value : Number(x[0].value); if (x[1] === 'otimista' || x[1] === 'pessimista') d.parametros.minha = true; st.mudou(); }); });
        c.appendChild(NFD.campo('A duração pode ser menor em (%)', i1)); c.appendChild(NFD.campo('A duração pode ser maior em (%)', i2)); c.appendChild(NFD.campo('Número de simulações', i3)); c.appendChild(NFD.campo('Prazo-alvo (vazio = último prazo do projeto)', al));
        c.appendChild(h('div', 'nf-dg-sub', 'As durações usam uma distribuição triangular entre o mínimo, o previsto e o máximo.'));
        st.gaveta('Parâmetros da simulação', c); var g = document.getElementById('nfDgGaveta'); if (ro && g) g.querySelectorAll('input,select').forEach(function (x) { x.disabled = true; });
      }
      function rodar() {
        var proj = NFD.projeto(sp.value), rede = montarRede(proj);
        if (rede.total < 3) { st.msg('Este projeto tem poucas tarefas abertas para simular (mínimo 3).', true); return; }
        if (rede.ciclo) { st.msg('As dependências formam um ciclo: corrija antes de simular.', true); return; }
        var reais = historico(), usa = reais.length >= AMOSTRA ? reais : null;
        var c = cpm(rede), sim = simular(rede, d.parametros, usa), r = sim.resultados, N = r.length, hj = hoje();
        function pct(p) { return r[Math.min(N - 1, Math.floor(p * N))]; }
        var alvoData = d.parametros.alvo ? U.data(d.parametros.alvo) : null;
        if (!alvoData) proj.tarefas.forEach(function (t) { var x = U.data(t.prazo); if (x && !NFD.feita(t) && (!alvoData || x > alvoData)) alvoData = x; });
        var alvoDias = alvoData ? U.dif(hj, alvoData) + 1 : null, ok = alvoDias == null ? null : r.filter(function (x) { return x <= alvoDias; }).length / N;
        var crit = Object.keys(sim.crit).map(function (id) { return { id: id, texto: rede.mapa[id].texto, pct: Math.round(sim.crit[id] / N * 100) }; }).sort(function (a, b) { return b.pct - a.pct; }).slice(0, 8);
        var ab = rede.ordem.map(function (id) { return rede.mapa[id]; }), n = ab.length, checks = [];
        var semLig = ab.filter(function (x) { return !x.marco && !x.deps.length && !(c.suc[x.id] || []).length; }).length;
        checks.push({ id: 'logica', nome: 'Lógica ausente (sem predecessora nem sucessora)', valor: Math.round(semLig / n * 100), limite: 5, ok: semLig / n <= 0.05, nota: semLig + ' de ' + n + ' tarefas soltas.' });
        var longas = ab.filter(function (x) { return x.d > 44; }).length; checks.push({ id: 'duracao', nome: 'Duração alta (mais de 44 dias)', valor: Math.round(longas / n * 100), limite: 5, ok: longas / n <= 0.05, nota: longas + ' tarefas muito longas: quebre em partes.' });
        var folgaAlta = ab.filter(function (x) { return c.folga[x.id] > 44; }).length; checks.push({ id: 'folga', nome: 'Folga alta (mais de 44 dias)', valor: Math.round(folgaAlta / n * 100), limite: 5, ok: folgaAlta / n <= 0.05, nota: folgaAlta + ' tarefas com folga excessiva: pode faltar ligação entre tarefas.' });
        var inval = proj.tarefas.filter(function (t) { return !NFD.feita(t) && t.inicio && t.prazo && U.data(t.prazo) < U.data(t.inicio); }).length; checks.push({ id: 'datas', nome: 'Datas inválidas (prazo antes do início)', valor: inval, limite: 0, ok: inval === 0, nota: inval + ' tarefas com datas trocadas.' });
        var atrasadas = ab.filter(function (x) { return x.t.prazo && U.data(x.t.prazo) < hj; }).length; checks.push({ id: 'atrasadas', nome: 'Tarefas atrasadas', valor: Math.round(atrasadas / n * 100), limite: 5, ok: atrasadas / n <= 0.05, nota: atrasadas + ' de ' + n + ' abertas passaram do prazo.' });
        var semResp = ab.filter(function (x) { return !(x.t.responsaveis || []).length; }).length; checks.push({ id: 'recursos', nome: 'Sem responsável', valor: Math.round(semResp / n * 100), limite: 10, ok: semResp / n <= 0.1, nota: semResp + ' tarefas sem responsável.' });
        if (alvoDias != null && c.fim > 0) { var cpli = (c.fim + (alvoDias - c.fim)) / c.fim; checks.push({ id: 'cpli', nome: 'Índice do caminho crítico (CPLI)', valor: Math.round(cpli * 100) / 100, limite: 0.95, ok: cpli >= 0.95, nota: 'Caminho crítico de ' + c.fim + ' dias contra ' + alvoDias + ' dias até o alvo.' }); }
        var bins = 24, min = r[0], max = r[N - 1], hist = []; for (var b = 0; b < bins; b++) hist.push(0);
        r.forEach(function (x) { hist[Math.min(bins - 1, Math.floor((x - min) / ((max - min) || 1) * bins))]++; });
        d.simulacao = { projeto_id: proj.id, projeto_nome: proj.nome, n: N, p50: pct(0.5), p80: pct(0.8), p95: pct(0.95), min: min, max: max, nominal: c.fim, alvo: alvoData ? U.ymd(alvoData) : '', base: usa ? 'historico' : d.parametros.minha ? 'minha' : 'suposicao', amostra: reais.length, folga: alvoDias == null ? null : alvoDias - c.fim, prob: usa || d.parametros.minha ? ok : null, criticas: crit, checks: checks, hist: hist, sem_datas: rede.semDatas, total: rede.total, executado_em: new Date().toISOString() };
        st.reg.projeto_id = proj.id; st.reg.projeto_nome = proj.nome; st.mudou(); pintar(); st.etapa('simulação executada');
      }
      function pintar() {
        res.textContent = ''; var s = d.simulacao;
        if (!s) { var v = h('div', 'nf-dg-vazio', 'Escolha o projeto e toque em Simular. O resultado aparece aqui, com o gráfico de datas prováveis.'); res.appendChild(v); return; }
        function dt(dias) { return fmt(somaDias(hoje(), Math.ceil(dias) - 1)); }
        var g = h('div', 'nf-dg-kpis');
        [['P50 · metade das simulações termina até', dt(s.p50), '#2F5BFF'], ['P80 · 80% terminam até', dt(s.p80), '#9B5DE5'], ['P95 · 95% terminam até', dt(s.p95), '#E5742F']].forEach(function (c) { var k = h('div', 'nf-dg-kpi'); k.style.borderTop = '4px solid ' + c[2]; k.appendChild(h('small', null, c[0])); k.appendChild(h('b', null, c[1])); g.appendChild(k); });
        if (s.folga != null) { var kf = h('div', 'nf-dg-kpi'); kf.setAttribute('data-folga', '1'); kf.style.borderTop = '4px solid ' + (s.folga < 0 ? '#E5202E' : s.folga ? '#22B573' : '#E0A800'); kf.appendChild(h('small', null, 'No plano, sem imprevistos, termina em ' + dt(s.nominal))); kf.appendChild(h('b', null, s.folga > 0 ? NFCalculo.plural(s.folga, 'dia', 'dias') + ' de folga' : s.folga < 0 ? NFCalculo.plural(-s.folga, 'dia', 'dias') + ' além do prazo' : 'Sem folga')); g.appendChild(kf); }
        if (confiavel(s)) { var k2 = h('div', 'nf-dg-kpi'); k2.setAttribute('data-prob', '1'); k2.style.borderTop = '4px solid ' + (s.prob >= 0.8 ? '#22B573' : (s.prob >= 0.5 ? '#E0A800' : '#E5202E')); k2.appendChild(h('small', null, 'Chance de cumprir o prazo-alvo (' + fmt(U.data(s.alvo)) + ')')); k2.appendChild(h('b', null, NFD.chance(s.prob))); g.appendChild(k2); }
        res.appendChild(g);
        var conta = h('div', 'nf-dg-info', s.base === 'historico' ? 'Conta feita com ' + s.amostra + ' tarefas que vocês já concluíram: cada duração varia como as anteriores variaram.'
          : s.base === 'minha' ? 'Conta feita com a incerteza que você definiu em Parâmetros.'
          : s.base ? 'Ainda não dá para falar em chance de cumprir o prazo. Faltam ' + (AMOSTRA - s.amostra) + ' tarefas concluídas que tenham início, prazo e tenham passado por "Em andamento". Até lá, as datas acima supõem que uma tarefa pode ir de ' + d.parametros.otimista + '% mais curta a ' + d.parametros.pessimista + '% mais longa.'
          : 'Esta simulação é de uma versão antiga, que mostrava uma chance baixa demais mesmo com o projeto em dia. Simule de novo.'); conta.style.marginTop = '10px'; res.appendChild(conta);
        if (s.sem_datas) { var av = h('div', 'nf-dg-aviso', s.sem_datas + ' de ' + s.total + ' tarefas não têm início e prazo: entraram com duração padrão de 3 dias. O resultado é indicativo.'); av.style.marginTop = '10px'; res.appendChild(av); }
        var gr = h('div'); gr.style.marginTop = '12px'; gr.appendChild(papel(DES.histograma(s, {}).svg)); res.appendChild(gr);
        var cols = h('div'); cols.style.cssText = 'display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));margin-top:12px'; res.appendChild(cols);
        var cc = h('div', 'nf-dg-card'); cc.appendChild(h('h4', null, 'Tarefas que mais ficam no caminho crítico'));
        s.criticas.forEach(function (c) { var li = h('div'); li.style.cssText = 'display:flex;gap:10px;align-items:center;margin:6px 0;font-size:13px'; var bar = h('div'); bar.style.cssText = 'flex:0 0 110px;height:10px;border-radius:5px;background:rgba(127,127,127,.2);overflow:hidden'; var f = h('div'); f.style.cssText = 'height:100%;background:#E5202E;width:' + c.pct + '%'; bar.appendChild(f); li.appendChild(bar); li.appendChild(h('b', null, c.pct + '%')); li.appendChild(h('span', null, c.texto)); cc.appendChild(li); });
        cols.appendChild(cc);
        var ck = h('div', 'nf-dg-card'); ck.appendChild(h('h4', null, 'Qualidade do cronograma'));
        s.checks.forEach(function (c) { var li = h('div', 'nf-dg-item'); li.style.margin = '6px 0'; li.style.setProperty('--c', c.ok ? '#22B573' : '#E5202E'); li.setAttribute('data-check', c.id); var t = h('div', 'nf-t'); t.appendChild(h('b', null, (c.ok ? 'Passou' : 'Atenção') + ': ' + c.nome)); var sm = h('small', null, c.nota); sm.style.whiteSpace = 'normal'; t.appendChild(sm); li.appendChild(t); ck.appendChild(li); });
        ck.appendChild(h('div', 'nf-dg-sub', 'Subconjunto das checagens DCMA que os dados do NowFind permitem. Simulador próprio, não é o programa RiskyProject.')); cols.appendChild(ck);
      }
      pintar();
    },
    pronto: function (d) { return d.simulacao ? { ok: true } : { ok: false, motivo: 'Execute a simulação para concluir.' }; },
    itens: function (d) {
      var s = d.simulacao; if (!s) return []; var out = [];
      s.criticas.filter(function (c) { return c.pct >= 60; }).slice(0, 5).forEach(function (c) { out.push({ titulo: 'Proteger a tarefa crítica: ' + c.texto.slice(0, 100), descricao: 'Aparece no caminho crítico em ' + c.pct + '% das simulações. Avalie buffer, antecipação ou reforço.', origem: 'Simulação do prazo (' + s.projeto_nome + ')' }); });
      s.checks.filter(function (c) { return !c.ok; }).slice(0, 5).forEach(function (c) { out.push({ titulo: 'Corrigir o cronograma: ' + c.nome, descricao: c.nota, origem: 'Checagem de qualidade do cronograma' }); });
      if (confiavel(s) && s.prob < 0.5) out.push({ titulo: 'Replanejar: a chance de cumprir o prazo é de ' + NFD.chance(s.prob), descricao: 'Decidir entre renegociar o prazo, reduzir escopo ou reforçar a equipe.', origem: 'Simulação do prazo' });
      return out;
    },
    criticas: function (d) { var c = [], s = d.simulacao; if (!s) return c; if (s.sem_datas / s.total > 0.3) c.push('Mais de 30% das tarefas estão sem datas: a simulação está usando muitos valores padrão.'); if (confiavel(s) && s.prob >= 0.95) c.push('A chance está muito alta. Confira se a incerteza assumida não está otimista demais.'); return c; }
  });
})();
/* ===== AJUSTES 51 - FIM ===== */
