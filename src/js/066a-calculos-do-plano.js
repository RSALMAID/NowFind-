/* ===== CONTAS DO PLANO =====
   Datas, dependências, previsão, lacunas e repetição. Sem tela e sem rede: tudo aqui é testado à parte.
   Uma tarefa é {id, texto, status, inicio, prazo, deps, marco, criadoEm, responsaveis}. */
var NFCalculo = (function () {
  var DIA = 86400000;
  /* dia como número inteiro: somar e comparar sem fuso nem horário de verão */
  function num(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); if (!m) return null;
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3]); return new Date(t).getUTCMonth() === +m[2] - 1 ? t / DIA : null;
  }
  function iso(n) { return new Date(n * DIA).toISOString().slice(0, 10); }
  function hojeN(d) { d = d || new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DIA; }
  function diaDe(instante) { var d = new Date(instante); return isNaN(d) ? null : hojeN(d); }
  function feita(t) { return t.status === 'realizado' || t.status === 'validado'; }
  function ini(t) { var i = num(t.inicio), p = num(t.prazo); return i == null ? p : p == null ? i : Math.min(i, p); }
  function fim(t) { var i = num(t.inicio), p = num(t.prazo); return p == null ? i : p; }
  function duracao(t) { return t.marco || ini(t) == null ? 1 : Math.max(1, fim(t) - ini(t) + 1); }
  function espera(t) { return t.marco ? 0 : 1; } /* marco pode cair no mesmo dia em que a anterior termina */
  function maior(l) { return l.reduce(function (a, b) { return b == null ? a : a == null || b > a ? b : a; }, null); }

  /* tarefas abertas na ordem em que podem acontecer; quem está num ciclo fica de fora */
  function emOrdem(tarefas) {
    var mapa = Object.create(null), seg = Object.create(null), grau = Object.create(null), fila = [], ordem = [];
    tarefas.forEach(function (t) { if (!feita(t)) { mapa[t.id] = t; seg[t.id] = []; } });
    var deps = {};
    Object.keys(mapa).forEach(function (id) {
      deps[id] = (Array.isArray(mapa[id].deps) ? mapa[id].deps : []).filter(function (p, i, l) { return mapa[p] && p !== id && l.indexOf(p) === i; });
      grau[id] = deps[id].length; deps[id].forEach(function (p) { seg[p].push(id); });
    });
    tarefas.forEach(function (t) { if (mapa[t.id] && !grau[t.id]) fila.push(t.id); });
    while (fila.length) { var id = fila.shift(); ordem.push(id); seg[id].forEach(function (s) { if (--grau[s] === 0) fila.push(s); }); }
    return { mapa: mapa, deps: deps, seg: seg, ordem: ordem };
  }

  /* ---------- mover junto ----------
     antes: {id: {inicio, prazo}} de antes da mudança. Quem tinha folga só anda se a folga acabar;
     quem vinha colado também pode adiantar. */
  function mover(tarefas, antes, hoje) {
    var r = emOrdem(tarefas), velho = {}, novo = {}, mexeu = {}, manual = {}, mudancas = [];
    tarefas.forEach(function (t) {
      var a = antes[t.id] || t, v = { inicio: a.inicio, prazo: a.prazo };
      velho[t.id] = [ini(v), fim(v)]; novo[t.id] = [ini(t), fim(t)];
      if (velho[t.id][0] !== novo[t.id][0] || velho[t.id][1] !== novo[t.id][1]) manual[t.id] = 1;
      if (!feita(t) && velho[t.id][1] != null && novo[t.id][1] != null && velho[t.id][1] !== novo[t.id][1]) mexeu[t.id] = 1;
    });
    r.ordem.forEach(function (id) {
      if (manual[id] || novo[id][0] == null) return;
      var ps = r.deps[id].filter(function (p) { return novo[p][1] != null; });
      if (!ps.some(function (p) { return mexeu[p]; })) return;
      var l = espera(r.mapa[id]), i0 = novo[id][0], alvo = i0;
      var req = maior(ps.map(function (p) { return novo[p][1]; })) + l;
      var era = maior(ps.map(function (p) { return velho[p][1] == null ? novo[p][1] : velho[p][1]; })) + l;
      if (req > era) alvo = i0 < era ? i0 + req - era : Math.max(i0, req);
      else if (req < era && i0 === era) alvo = Math.min(i0, Math.max(req, hoje));
      if (alvo === i0) return;
      var n = alvo - i0, t = r.mapa[id];
      novo[id] = [i0 + n, novo[id][1] + n]; mexeu[id] = 1;
      var para = {}; if (num(t.inicio) != null) para.inicio = iso(num(t.inicio) + n); if (num(t.prazo) != null) para.prazo = iso(num(t.prazo) + n);
      mudancas.push({ id: id, texto: t.texto, dias: n, de: { inicio: t.inicio || null, prazo: t.prazo || null }, para: para });
    });
    var abertas = Object.keys(r.mapa);
    return {
      mudancas: mudancas, empurra: mudancas.some(function (m) { return m.dias > 0; }), culpadas: Object.keys(manual).filter(function (id) { return mexeu[id]; }),
      fimAntes: maior(abertas.map(function (id) { return velho[id][1]; })), fimDepois: maior(abertas.map(function (id) { return novo[id][1]; }))
    };
  }

  /* ---------- quando termina, seguindo as ligações a partir de hoje ---------- */
  function projetar(tarefas, hoje) {
    var r = emOrdem(tarefas), ef = {};
    r.ordem.forEach(function (id) {
      var t = r.mapa[id], f = fim(t), i = ini(t), antes = maior(r.deps[id].map(function (p) { return ef[p]; }));
      if (f == null && antes == null) return;
      var s = i == null ? hoje : i; if (antes != null) s = Math.max(s, antes + espera(t));
      ef[id] = Math.max(s + duracao(t) - 1, hoje);
    });
    return { fim: maior(Object.keys(ef).map(function (id) { return ef[id]; })), porTarefa: ef };
  }
  /* o que dá para fazer agora e libera mais coisas depois */
  function destrava(tarefas) {
    var r = emOrdem(tarefas), melhor = null;
    r.ordem.forEach(function (id) {
      if (r.deps[id].length) return;
      var visto = {}, fila = [id], n = 0;
      while (fila.length) r.seg[fila.pop()].forEach(function (s) { if (!visto[s]) { visto[s] = 1; n++; fila.push(s); } });
      if (n && (!melhor || n > melhor.libera || (n === melhor.libera && (fim(r.mapa[id]) || 1e9) < (fim(melhor.tarefa) || 1e9)))) melhor = { tarefa: r.mapa[id], libera: n };
    });
    return melhor;
  }
  function ligacoes(tarefas) { var r = emOrdem(tarefas); return r.ordem.reduce(function (n, id) { return n + r.deps[id].length; }, 0); }

  /* ---------- como está ----------
     conclusoes: dias em que as tarefas foram concluídas (só o que foi registrado de verdade) */
  function plural(n, um, varios) { return n + ' ' + (n === 1 ? um : varios); }
  function br(n) { return iso(n).split('-').reverse().slice(0, 2).join('/'); }
  function comoEsta(tarefas, hoje, conclusoes) {
    var ab = tarefas.filter(function (t) { return !feita(t); }), feitas = tarefas.length - ab.length;
    var atr = ab.filter(function (t) { return fim(t) != null && fim(t) < hoje; }).sort(function (a, b) { return fim(a) - fim(b); });
    var plano = maior(ab.map(fim)), cadeia = projetar(ab, hoje).fim, recentes = (conclusoes || []).filter(function (d) { return d > hoje - 28 && d <= hoje; });
    var porSemana = recentes.length >= 3 ? recentes.length / 4 : null, ritmo = porSemana && ab.length ? hoje + Math.ceil(ab.length / porSemana * 7) : null;
    var r = { total: tarefas.length, feitas: feitas, abertas: ab.length, atrasadas: atr, semPrazo: ab.filter(function (t) { return fim(t) == null; }).length,
      fimPlano: plano, fimCadeia: cadeia, fimRitmo: ritmo, porSemana: porSemana, destrava: destrava(tarefas), nivel: 'ok', frase: '' };
    var estouro = plano != null && cadeia != null ? cadeia - plano : 0;
    if (!tarefas.length) { r.nivel = 'vazio'; r.frase = 'Ainda não há tarefas neste projeto.'; }
    else if (!ab.length) { r.nivel = 'pronto'; r.frase = 'Tudo concluído. Dá para encerrar o projeto.'; }
    else if (plano == null) { r.nivel = 'atencao'; r.frase = 'Nenhuma tarefa aberta tem prazo, então não dá para saber se está em dia.'; }
    else if (atr.length && (estouro > 0 || atr.length / ab.length >= .3)) {
      r.nivel = 'risco'; r.frase = 'Em risco: ' + plural(atr.length, 'tarefa atrasada', 'tarefas atrasadas') + (estouro > 0 ? ' e o fim já passa do último prazo.' : ' de ' + ab.length + ' abertas.');
    } else if (atr.length) { r.nivel = 'atencao'; r.frase = 'Pede atenção: ' + plural(atr.length, 'tarefa atrasada', 'tarefas atrasadas') + ', a mais antiga há ' + plural(hoje - fim(atr[0]), 'dia', 'dias') + '.'; }
    else if (estouro > 0) { r.nivel = 'atencao'; r.frase = 'Pede atenção: pelas ligações entre as tarefas, o projeto passa ' + plural(estouro, 'dia', 'dias') + ' do último prazo.'; }
    else r.frase = 'Em dia: ' + feitas + ' de ' + plural(tarefas.length, 'tarefa pronta', 'tarefas prontas') + ' e nada atrasado.';
    return r;
  }
  /* para ordenar vários projetos: maior = mais arriscado */
  function risco(c) { return c.nivel === 'vazio' || c.nivel === 'pronto' ? -1 : ({ risco: 200, atencao: 100, ok: 0 })[c.nivel] + Math.min(60, c.atrasadas.length * 10) + (c.abertas ? c.semPrazo / c.abertas * 20 : 0); }

  /* ---------- textos que falam da mesma coisa ----------
     compara só palavras com peso, sem acento e sem plural; devolve de 0 a 1 em relação ao texto mais curto */
  var VAZIAS = /^(para|como|esta|este|esse|essa|isso|mais|muito|sobre|entre|quando|porque|deve|foram|havia|pelo|pela|uma|umas|uns|que|com|sem|nao|ninguem|todos|toda|todo|cada|ainda|antes|depois|fazer|feito|falta|faltou|tarefa|projeto|errado)$/;
  function palavras(s) {
    var o = {}; String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).forEach(function (p) {
      if (p.length < 4 || VAZIAS.test(p)) return; p = p.replace(/(coes|cao)$/, 'c').replace(/(res|s)$/, function (x) { return x === 'res' ? 'r' : ''; }).replace(/(ndo|ram|ada|ado|ida|ido|ou|eu|iu|ar|er|ir|am|em|a|o|e)$/, ''); if (p.length > 2) o[p] = 1;
    }); return Object.keys(o);
  }
  function parecidas(a, b) { var x = palavras(a), y = palavras(b), n = x.filter(function (p) { return y.indexOf(p) >= 0; }).length; return n ? n / Math.min(x.length, y.length) : 0; }

  /* ---------- o que o próprio plano deixa faltar (sem IA) ---------- */
  function lacunas(p, tarefas, hoje, equipe) {
    var ab = tarefas.filter(function (t) { return !feita(t); }), out = [];
    function add(id, texto, porque, alvos) { out.push({ id: id, texto: texto, porque: porque, alvos: (alvos || []).map(function (t) { return t.id; }) }); }
    if (!String(p.objetivo || '').replace(/<[^>]+>/g, '').trim()) add('objetivo', 'O projeto não diz qual é o resultado esperado', 'Sem isso, cada pessoa imagina um fim diferente.');
    var sp = ab.filter(function (t) { return fim(t) == null; });
    if (sp.length) add('prazo', plural(sp.length, 'tarefa sem prazo', 'tarefas sem prazo'), 'O que não tem data não entra na previsão.', sp);
    if (equipe) { var sr = ab.filter(function (t) { return !(t.responsaveis || []).length; }); if (sr.length) add('dono', plural(sr.length, 'tarefa sem responsável', 'tarefas sem responsável'), 'Quando é de todos, costuma ficar sem ninguém.', sr); }
    var comData = ab.filter(function (t) { return fim(t) != null; });
    if (comData.length >= 4 && !ligacoes(tarefas)) add('ordem', 'Nenhuma tarefa depende de outra', 'Sem ligar o que vem antes, o app não consegue mostrar o que um atraso empurra.');
    var longas = ab.filter(function (t) { return duracao(t) > 21; });
    if (longas.length) add('longa', plural(longas.length, 'tarefa dura mais de 3 semanas', 'tarefas duram mais de 3 semanas'), 'Tarefa grande esconde atraso. Quebre em partes menores.', longas);
    if (ab.length >= 4 && !tarefas.some(function (t) { return /\b(revis|confer|test|valid|aprov|homolog|checa|inspe)/i.test(String(t.texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')); })) add('conferir', 'Nenhuma tarefa de conferir, testar ou aprovar', 'A conferência costuma aparecer no último dia, quando já não há tempo.');
    if (comData.length >= 6) {
      var a = Math.min.apply(null, comData.map(ini)), b = maior(comData.map(fim)), corte = b - Math.max(2, Math.round((b - a) * .15)), juntas = comData.filter(function (t) { return fim(t) >= corte; });
      if (b - a >= 14 && juntas.length / comData.length >= .5) add('amontoado', juntas.length + ' de ' + comData.length + ' tarefas terminam no fim do projeto', 'Se uma escorregar, todas disputam os mesmos dias.', juntas);
    }
    var r = emOrdem(tarefas), travadas = r.ordem.filter(function (id) { return r.deps[id].some(function (d) { return fim(r.mapa[d]) != null && fim(r.mapa[d]) < hoje; }); }).map(function (id) { return r.mapa[id]; });
    if (travadas.length) add('travada', plural(travadas.length, 'tarefa espera', 'tarefas esperam') + ' algo que já está atrasado', 'O atraso da anterior ainda não foi levado para as próximas.', travadas);
    return out;
  }

  /* ---------- parado ----------
     dias sem nenhum movimento, ou 0. Projeto que só tem tarefas para o futuro não está parado. */
  var PARADO = 14;
  function parado(tarefas, hoje, mexido) {
    var ab = tarefas.filter(function (t) { return !feita(t); });
    if (!ab.length || ab.every(function (t) { return ini(t) != null && ini(t) > hoje; })) return 0;
    var ult = maior(tarefas.map(function (t) { return maior([diaDe(t.atualizadoEm || t.criadoEm), diaDe(t.criadoEm)]); }).concat(mexido == null ? [] : [mexido]));
    return ult != null && hoje - ult >= PARADO ? hoje - ult : 0;
  }
  /* leva as tarefas abertas para a frente, na mesma ordem e com os mesmos intervalos, começando hoje */
  function reagendar(tarefas, hoje) {
    var ab = tarefas.filter(function (t) { return !feita(t) && ini(t) != null; });
    var n = ab.length ? hoje - Math.min.apply(null, ab.map(ini)) : 0; if (n <= 0) return { dias: 0, mudancas: [] };
    return { dias: n, mudancas: ab.map(function (t) {
      var para = {}; if (num(t.inicio) != null) para.inicio = iso(num(t.inicio) + n); if (num(t.prazo) != null) para.prazo = iso(num(t.prazo) + n);
      return { id: t.id, texto: t.texto, dias: n, de: { inicio: t.inicio || null, prazo: t.prazo || null }, para: para };
    }) };
  }

  /* ---------- planejado e real ----------
     medir(t) devolve {inicio, concl} em dias, ou null quando não foi registrado */
  var REPETIDA = /-r\d{8}$/; /* nasceu de uma tarefa que se repete */
  function comecoDoPlano(tarefas) {
    var c = tarefas.map(function (t) { return diaDe(t.criadoEm); }).filter(function (d) { return d != null; }).sort(function (a, b) { return a - b; });
    if (!c.length) return null;
    /* o plano inicial é a primeira leva: termina quando passam 3 dias sem ninguém criar tarefa */
    var limite = c[0]; for (var i = 1; i < c.length; i++) { if (c[i] - limite > 3) break; limite = c[i]; }
    return { ini: c[0], ate: limite };
  }
  function surpresas(tarefas) { var p = comecoDoPlano(tarefas); return p ? tarefas.filter(function (t) { return diaDe(t.criadoEm) > p.ate && !REPETIDA.test(t.id); }) : []; }
  function desvios(tarefas, medir) {
    return tarefas.filter(function (t) { return feita(t) && !t.marco && num(t.inicio) != null && num(t.prazo) != null; }).map(function (t) {
      var m = medir(t); if (!m || m.inicio == null || m.concl == null) return null;
      var p0 = num(t.prazo0), i = ini(t), plano = p0 != null && p0 >= i ? p0 - i + 1 : duracao(t);
      return Math.min(4, Math.max(.2, (m.concl - m.inicio + 1) / plano));
    }).filter(function (x) { return x != null; });
  }
  function balanco(tarefas, medir) {
    var com = tarefas.map(function (t) { return { t: t, m: medir(t) }; }), prontas = com.filter(function (x) { return feita(x.t); });
    var noPrazo = 0, tarde = 0, soma = 0;
    prontas.forEach(function (x) { var p = num(x.t.prazo0) == null ? num(x.t.prazo) : num(x.t.prazo0); if (p == null || !x.m || x.m.concl == null) return; if (x.m.concl <= p) noPrazo++; else { tarde++; soma += x.m.concl - p; } });
    var fimReal = maior(prontas.map(function (x) { return x.m && x.m.concl; })), fimPlano = maior(tarefas.map(function (t) { return num(t.prazo0) == null ? num(t.prazo) : num(t.prazo0); })), c = comecoDoPlano(tarefas);
    return { total: tarefas.length, feitas: prontas.length, noPrazo: noPrazo, tarde: tarde, atrasoMedio: tarde ? Math.round(soma / tarde) : 0, inicio: c && c.ini, fimPlano: fimPlano, fimReal: fimReal, surpresas: surpresas(tarefas), remarcadas: tarefas.filter(function (t) { return t.prazo0 && t.prazo0 !== t.prazo; }).length };
  }
  /* novo projeto a partir de um antigo: mesma ordem e ligações, com a duração que cada tarefa teve de verdade */
  function deAntigo(tarefas, medir, comeco, novoId) {
    tarefas = tarefas.filter(function (t) { return !REPETIDA.test(t.id); });
    var ids = {}, dados = tarefas.map(function (t) {
      ids[t.id] = novoId(); var m = medir(t), real = m && m.inicio != null && m.concl != null ? m.concl - m.inicio + 1 : null;
      var i = m && m.inicio != null && real != null ? m.inicio : ini(t);
      return { t: t, i: i, d: t.marco ? 1 : real || duracao(t), real: real != null };
    });
    var zero = dados.reduce(function (a, x) { return x.i == null ? a : a == null || x.i < a ? x.i : a; }, null), antes = {}, saida = [];
    var ordem = emOrdem(tarefas.map(function (t) { return Object.assign({}, t, { status: 'afazer' }); })).ordem, porId = {};
    dados.forEach(function (x) { porId[x.t.id] = x; });
    tarefas.forEach(function (t) { if (ordem.indexOf(t.id) < 0) ordem.push(t.id); });
    ordem.forEach(function (id) {
      var x = porId[id], t = x.t, deps = (Array.isArray(t.deps) ? t.deps : []).filter(function (p) { return ids[p]; });
      var s = x.i == null ? null : comeco + x.i - zero, pe = maior(deps.map(function (p) { return antes[p]; }));
      if (s != null && pe != null) s = Math.max(s, pe + espera(t));
      if (s != null) antes[id] = s + x.d - 1;
      saida.push({ id: ids[id], texto: t.texto, descricao: t.descricao || '', passos: Array.isArray(t.passos) ? desmarcar(t.passos) : undefined, prioridade: t.prioridade || 'geral', marco: !!t.marco, repete: t.repete, repeteDia: t.repeteDia, deps: deps.map(function (p) { return ids[p]; }), inicio: s == null || t.marco ? null : iso(s), prazo: s == null ? null : iso(antes[id]), duracaoReal: x.real });
    });
    return saida;
  }

  /* ---------- o que mudou desde um dia, para a reunião ---------- */
  function mudou(tarefas, desde, hoje, medir) {
    function dia(t) { var m = medir(t); return m && m.concl != null ? m.concl : diaDe(t.concluidoEm || t.atualizadoEm); }
    var ab = tarefas.filter(function (t) { return !feita(t); }), porPrazo = function (a, b) { return (fim(a) == null ? 1e9 : fim(a)) - (fim(b) == null ? 1e9 : fim(b)); };
    return {
      prontas: tarefas.filter(function (t) { return feita(t) && dia(t) >= desde; }),
      novas: ab.filter(function (t) { return diaDe(t.criadoEm) >= desde; }).sort(porPrazo),
      remarcadas: ab.filter(function (t) { return num(t.prazo0) != null && t.prazo && t.prazo0 !== t.prazo && diaDe(t.atualizadoEm) >= desde; }),
      atrasadas: ab.filter(function (t) { return fim(t) != null && fim(t) < hoje; }).sort(porPrazo),
      esperando: ab.filter(function (t) { return t.status === 'aguardando'; }),
      proximas: ab.filter(function (t) { return fim(t) != null && fim(t) >= hoje && fim(t) <= hoje + 7; }).sort(porPrazo)
    };
  }

  /* ---------- eficácia: a tarefa concluída resolveu o que precisava? ----------
     null: não concluída · 'falta' · 'marcada' (tem dia futuro para conferir) · 'nao' · 'sim' */
  function eficacia(t, hoje) {
    if (!feita(t)) return null;
    if (t.status === 'validado') return 'sim';
    if (t.eficacia && t.eficacia.r === 'nao') return 'nao';
    return num(t.verificarEm) > hoje ? 'marcada' : 'falta';
  }
  function resumoEficacia(tarefas, hoje) {
    var r = { concluidas: 0, sim: 0, nao: 0, falta: 0 };
    tarefas.forEach(function (t) { var e = t.marco ? null : eficacia(t, hoje); if (!e) return; r.concluidas++; r[e === 'marcada' ? 'falta' : e]++; });
    r.conferidas = r.sim + r.nao; return r;
  }

  /* ---------- tarefa que se repete ---------- */
  var REPETE = [['', 'Não repetir'], ['dia', 'Todo dia'], ['uteis', 'Dias úteis'], ['semana', 'Toda semana'], ['quinzena', 'A cada 2 semanas'], ['mes', 'Todo mês'], ['ano', 'Todo ano']];
  function nomeRepete(r) { for (var i = 1; i < REPETE.length; i++) if (REPETE[i][0] === r) return REPETE[i][1]; return ''; }
  /* depois de "base", a primeira data que não ficou no passado */
  function proxima(regra, base, hoje, diaMes) {
    var n = base, passo = { dia: 1, uteis: 1, semana: 7, quinzena: 14 }[regra], k = 0, d = new Date(base * DIA), dm = diaMes || d.getUTCDate();
    if (!nomeRepete(regra)) return null;
    do {
      k++;
      if (passo) { n += passo; if (regra === 'uteis') while ([0, 6].indexOf(new Date(n * DIA).getUTCDay()) >= 0) n++; }
      else {
        var a = d.getUTCFullYear() + (regra === 'ano' ? k : 0), m = d.getUTCMonth() + (regra === 'mes' ? k : 0);
        n = Date.UTC(a, m, Math.min(dm, new Date(Date.UTC(a, m + 1, 0)).getUTCDate())) / DIA;
      }
    } while (n < hoje && k < 5000);
    return n;
  }
  var NAO_COPIAR = { hist: 1, _m: 1, id: 1, status: 1, criadoEm: 1, atualizadoEm: 1, concluidoEm: 1, analiseIA: 1, aprendizado: 1, repetiu: 1, prazo0: 1, datas: 1, deps: 1, ordem: 1, eficacia: 1, verificarEm: 1, conferencias: 1 };
  function desmarcar(l) { return l.map(function (x) { return { id: x.id, texto: x.texto, feito: false }; }); }
  /* a próxima vez de uma tarefa. O id sai da data, então dois aparelhos criam a mesma e ela não duplica. */
  function repetir(t, hoje, agora) {
    var base = num(t.prazo) == null ? hoje : num(t.prazo), n = proxima(t.repete, base, hoje, t.repeteDia); if (n == null) return null;
    var nova = {}; Object.keys(t).forEach(function (k) { if (!NAO_COPIAR[k]) nova[k] = t[k]; });
    nova.id = String(t.id).replace(/-r\d{8}$/, '') + '-r' + iso(n).replace(/-/g, '');
    nova.status = 'afazer'; nova.prazo = iso(n); if (num(t.inicio) != null) nova.inicio = iso(num(t.inicio) + n - base);
    nova.criadoEm = nova.atualizadoEm = agora;
    if (t.responsaveis) nova.responsaveis = t.responsaveis.slice();
    if (Array.isArray(t.passos)) nova.passos = desmarcar(t.passos);
    return nova;
  }

  return { num: num, iso: iso, hojeN: hojeN, diaDe: diaDe, br: br, feita: feita, ini: ini, fim: fim, duracao: duracao, emOrdem: emOrdem, mover: mover, projetar: projetar, destrava: destrava, ligacoes: ligacoes, comoEsta: comoEsta, risco: risco, parecidas: parecidas, lacunas: lacunas, parado: parado, reagendar: reagendar, surpresas: surpresas, desvios: desvios, balanco: balanco, deAntigo: deAntigo, mudou: mudou, eficacia: eficacia, resumoEficacia: resumoEficacia, REPETE: REPETE, nomeRepete: nomeRepete, proxima: proxima, repetir: repetir, plural: plural };
})();
/* ===== CONTAS DO PLANO - FIM ===== */
