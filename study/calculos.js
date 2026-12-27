/* Contas do Study, sem tela: quando revisar um cartão, como dividir o que cai pelos dias, média e faltas. Testes em tests/study-calculos.test.mjs. */
(function (raiz) {
  'use strict';
  const INTERVALOS = [1, 3, 7, 14, 30, 60]; // dias até rever, a cada acerto seguido
  const somarDias = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const entre = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);

  /* p = {n: acertos seguidos, em: próxima revisão}. Com prova marcada, o cartão volta no máximo na véspera. */
  function proximaRevisao(p, acertou, hoje, prova) {
    const n = acertou ? Math.min(INTERVALOS.length, ((p && p.n) || 0) + 1) : 0;
    let em = somarDias(hoje, acertou ? INTERVALOS[n - 1] : 1);
    if (prova && prova > hoje) { const vespera = somarDias(prova, -1); if (vespera > hoje && em > vespera && em) em = vespera; }
    return {n, em};
  }
  const paraHoje = (cartoes, prog, hoje) => cartoes.filter(c => { const p = prog[c.id]; return !p || p.em <= hoje; });

  /* "Leis de Newton; atrito" vira dois assuntos; "Capítulos 1, 2 e 3" continua um só */
  function separarAssuntos(texto) {
    const limpar = l => l.map(x => x.replace(/^[\s\-–•*·]+|^\s*\d+[.)]\s+/g, '').replace(/[\s.;,]+$/, '').trim()).filter(Boolean);
    let p = limpar(String(texto || '').split(/[\n;•]+/));
    if (p.length === 1) for (const corte of [/\.\s+/, /,\s*(?:e\s+)?|\s+e\s+(?=[^,]*$)/]) {
      if (corte.source.includes(',') && !p[0].includes(',')) break;
      const q = limpar(p[0].split(corte));
      if (q.length > 1 && q.every(x => (x.match(/[a-zà-ú]/gi) || []).length >= 4 && !/^\d/.test(x))) { p = q; break; }
    }
    const vistos = new Set();
    return p.map(x => x.slice(0, 140)).filter(x => { const k = x.toLowerCase(); return !vistos.has(k) && vistos.add(k); }).slice(0, 40);
  }
  /* espalha na ordem, de hoje até a prova; com 3 dias ou mais, a véspera fica livre para revisar */
  function dividirPelosDias(quantos, hoje, prova) {
    let dias = Math.max(1, entre(hoje, prova)); if (dias >= 3) dias--;
    return Array.from({length: quantos}, (_, i) => somarDias(hoje, Math.min(dias - 1, Math.floor(i * dias / quantos))));
  }

  const numero = v => { const m = String(v == null ? '' : v).replace(',', '.').trim(); return /^\d+(\.\d+)?$/.test(m) ? Number(m) : null; };
  /* nota de 0 a 10. Aceita "8,5" e "17/20"; conceito ("A", "Aprovado") não entra na média */
  function lerNota(nota, vale) {
    const f = String(nota || '').split('/'), n = numero(f[0]), v = f.length === 2 ? numero(f[1]) : (numero(vale) || 10);
    return n === null || !v || n > v || f.length > 2 ? null : n / v * 10;
  }
  const lerPeso = p => { const n = numero(p); return n === null ? 1 : n; };
  /* media: só do que já tem nota. precisa: quanto tirar, em média, no que falta para fechar no alvo */
  function media(provas, alvo) {
    let soma = 0, feito = 0, falta = 0;
    provas.forEach(p => { const n = lerNota(p.nota, p.vale), w = lerPeso(p.peso); if (n !== null) { soma += n * w; feito += w; } else if (!String(p.nota || '').trim()) falta += w; });
    const quer = alvo * (feito + falta), precisa = falta ? Math.max(0, (quer - soma) / falta) : null;
    return {media: feito ? soma / feito : null, feito, falta, precisa};
  }
  function faltas(aulas, porcento, tidas) {
    if (!(aulas > 0)) return null;
    const pode = Math.floor(aulas * porcento / 100 + 1e-9);
    return {pode, restam: pode - tidas};
  }

  function embaralhar(l, sorte) { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor((sorte || Math.random)() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  /* cartão sem alternativas próprias pega emprestadas as respostas dos outros da mesma matéria */
  function montarSimulado(cartoes, quantas, sorte) {
    const chave = t => String(t).trim().toLowerCase();
    return embaralhar(cartoes, sorte).map(c => {
      let erradas = (c.erradas || []).slice(0, 3);
      if (erradas.length < 3) {
        const ja = new Set([chave(c.r)]);
        erradas = embaralhar(cartoes.filter(x => x.id !== c.id && x.mat === c.mat), sorte).map(x => x.r).filter(r => !ja.has(chave(r)) && ja.add(chave(r))).slice(0, 3);
      }
      return erradas.length < 3 ? null : {c, opcoes: embaralhar([c.r].concat(erradas), sorte)};
    }).filter(Boolean).slice(0, quantas);
  }
  /* o material grande vai para a IA em partes, uma por vez */
  function partes(texto, tamanho) {
    const t = String(texto || ''), n = Math.max(1, Math.round(t.length / tamanho)), passo = Math.ceil(t.length / n), out = [];
    for (let i = 0, ini = 0; i < n; i++) {
      let fim = i === n - 1 ? t.length : Math.min(t.length, (i + 1) * passo);
      if (i < n - 1) { const q = t.lastIndexOf('\n', fim); if (q > fim - 600 && q > ini) fim = q; }
      out.push(t.slice(ini, fim)); ini = fim;
    }
    return out;
  }
  raiz.EstudoCalc = {INTERVALOS, somarDias, entre, proximaRevisao, paraHoje, separarAssuntos, dividirPelosDias, lerNota, media, faltas, embaralhar, montarSimulado, partes};
})(typeof window === 'undefined' ? globalThis : window);
