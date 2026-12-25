/* ===== CORES DO TEMA =====
   Contas de cor, sem tela: superfícies a partir de um fundo escolhido e destaque legível em qualquer fundo. */
var NFCores = (function () {
  function rgb(h) { var n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }
  function hex(c) { return '#' + c.map(function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }).join('').toUpperCase(); }
  function lin(v) { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }
  function gama(v) { return 255 * (v <= .0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - .055); }
  function lum(h) { var c = rgb(h).map(lin); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; }
  function contraste(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }
  function mistura(a, b, t) { var x = rgb(a), y = rgb(b); return hex(x.map(function (v, i) { return v * (1 - t) + y[i] * t; })); }
  /* claridade percebida (OKLab): muda o tom mais claro ou mais escuro sem trocar a cor */
  function lab(h) {
    var c = rgb(h).map(lin), l = Math.cbrt(.4122214708 * c[0] + .5363325363 * c[1] + .0514459929 * c[2]), m = Math.cbrt(.2119034982 * c[0] + .6806995451 * c[1] + .1073969566 * c[2]), s = Math.cbrt(.0883024619 * c[0] + .2817188376 * c[1] + .6299787005 * c[2]);
    return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
  }
  function deLab(q) {
    var l = Math.pow(q[0] + .3963377774 * q[1] + .2158037573 * q[2], 3), m = Math.pow(q[0] - .1055613458 * q[1] - .0638541728 * q[2], 3), s = Math.pow(q[0] - .0894841775 * q[1] - 1.291485548 * q[2], 3);
    return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
  }
  function tom(h, claridade) {
    var q = lab(h), L = Math.max(0, Math.min(1, claridade)), k = 1, c;
    /* baixa a saturação só o necessário para a cor existir na tela */
    for (; k >= 0; k -= .05) { c = deLab([L, q[1] * k, q[2] * k]); if (c.every(function (v) { return v >= -.0005 && v <= 1.0005; })) break; }
    return hex(c.map(function (v) { return gama(Math.max(0, Math.min(1, v))); }));
  }
  function claridade(h) { return lab(h)[0]; }
  /* anda na claridade até ler bem sobre todos os fundos dados */
  function ate(h, fundos, minimo, passo) {
    var L = claridade(h), c = h, ok = function (x) { return fundos.every(function (f) { return contraste(x, f) >= minimo; }); };
    while (!ok(c) && L > 0 && L < 1) { L += passo; c = tom(h, L); } return c;
  }
  function sobre(h) { return contraste('#FFFFFF', h) >= 3.55 || contraste('#FFFFFF', h) >= contraste('#14110A', h) ? '#FFFFFF' : '#14110A'; }

  /* fundo escolhido -> cartões, bordas e textos daquele ambiente */
  function superficies(cor, escuro) {
    var L = claridade(cor), s;
    if (escuro) {
      /* fundo bem escuro: cartões mais claros. Fundo colorido: cartões mais escuros, para o texto ler bem. */
      var d = L < .27 ? [.03, .058, .105, -.03, .15] : [-.13, -.11, -.045, -.165, -.01];
      s = { bg: cor, side: tom(cor, L + d[0]), card: tom(cor, L + d[1]), card2: tom(cor, L + d[2]), in: tom(cor, Math.max(.1, L + d[3])), hover: tom(cor, L + d[4]), borda: 'rgba(255,255,255,.17)', linha: 'rgba(255,255,255,.1)', tx: '#FFFFFF' };
      var f = [s.bg, s.card, s.card2]; s.mut = ate(tom(cor, .84), f, 5, .02); s.sub = ate(tom(cor, .8), f, 4.6, .02); s.item = s.mut; s.selBg = tom(cor, claridade(s.card2) + .07); s.selTx = '#FFFFFF';
    } else {
      s = { bg: cor, side: mistura(cor, '#FFFFFF', .8), card: mistura(cor, '#FFFFFF', .86), card2: mistura(cor, '#FFFFFF', .5), in: '#FFFFFF', hover: mistura(cor, '#FFFFFF', .4), borda: tom(cor, L - .1), linha: tom(cor, L - .05), tx: '#14213D' };
      var g = [s.bg, s.card, s.card2]; s.mut = ate('#56657D', g, 4.8, -.02); s.sub = ate('#2859A4', g, 4.8, -.02); s.item = ate('#33445F', g, 5, -.02); s.selBg = '#162B51'; s.selTx = '#FFFFFF';
    }
    s.ico = s.card2; return s;
  }
  /* destaque: cor de botão visível sobre o cartão, cor de texto legível e cor da letra em cima do botão */
  function destaque(a, b, fundos, escuro) {
    var n = ate(a, fundos.slice(0, 1), 1.9, escuro ? .02 : -.02), p = escuro ? .02 : -.02;
    /* letra escura em cima do botão: o degradê clareia em vez de escurecer, senão a letra some na ponta */
    var letra = sobre(n);
    return { a: n, b: letra !== '#FFFFFF' ? tom(n, claridade(n) + .06) : n === a ? b : tom(n, claridade(n) - .07), tx: ate(n, fundos, 4.5, p), sobre: letra };
  }
  return { lum: lum, contraste: contraste, mistura: mistura, tom: tom, claridade: claridade, ate: ate, sobre: sobre, superficies: superficies, destaque: destaque };
})();
/* ===== CORES DO TEMA - FIM ===== */
