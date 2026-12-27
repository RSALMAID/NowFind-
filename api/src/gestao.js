// Painel exclusivo do titular. Os números não levam nenhum identificador de cliente;
// nome e e-mail só saem em donos(), quando o titular abre essa lista.
// Todos os números saem da mesma leitura e das mesmas regras, para que
// "no início + entradas - saídas = no fim" valha em cada bloco e em cada mês.
// A conta do titular fica fora de todas as contagens de pessoas e planos.
import {MOTIVOS, garantirMovimentos} from './movimentos.js';

const DIA = 86400000, FUSO = 10800000; // horário de Brasília
const PRECO_MES = {'equipe:mensal':1500, 'pro:mensal':4000, 'pro:anual':Math.round(35000/12)};
const PAGA = new Set(['CONFIRMED','RECEIVED','RECEIVED_IN_CASH','DUNNING_RECEIVED']);
const DESFEITA = new Set(['REFUNDED','REFUND_REQUESTED','REFUND_IN_PROGRESS','CHARGEBACK_REQUESTED','CHARGEBACK_DISPUTE','AWAITING_CHARGEBACK_REVERSAL']);
const mesDe = ms => new Date(ms-FUSO).toISOString().slice(0,7);
const outroMes = (m,n) => new Date(Date.UTC(+m.slice(0,4),+m.slice(5,7)-1+n,1)).toISOString().slice(0,7);
const comeco = m => Date.parse(m+'-01T00:00:00-03:00');
const dataBR = s => /^\d{4}-\d{2}-\d{2}/.test(s||'') ? Date.parse(s.slice(0,10)+'T00:00:00-03:00') : null;
const cent = n => Math.round(Number(n)*100);
const soma = (lista,f) => lista.reduce((s,x)=>s+f(x),0);

// Lista completa ou nada: uma soma parcial pareceria certa e estaria errada.
async function lerCobrancas(env, asaas) {
  const vistas = new Map();
  for (let offset=0; offset<3000; offset+=100) {
    const {status,j} = await asaas(env,'/payments?limit=100&offset='+offset,'GET');
    if (status!==200 || !Array.isArray(j.data)) return null;
    for (const p of j.data) { if (!p.id) return null; vistas.set(p.id,p); }
    if (j.hasMore===false) return [...vistas.values()];
    if (!j.hasMore || j.data.length!==100) return null;
  }
  return null;
}

// Traduz cada cobrança paga do Asaas para uma venda do NowFind, do Library ou de fora do app.
function lerVendas(cobrancas, registros, porAssinatura) {
  const vendas = [];
  for (const p of cobrancas) {
    if (!PAGA.has(p.status) && !DESFEITA.has(p.status)) continue;
    const valor = cent(p.value), liquido = cent(p.netValue);
    if (!Number.isFinite(valor) || !Number.isFinite(liquido)) return null;
    const ref = /^(u[a-f0-9]+):(equipe|pro):(mensal|anual)$/.exec(p.externalReference||'');
    const reg = registros.get(p.id), conhecida = porAssinatura.get(p.subscription);
    const uid = ref?.[1] || reg?.uid || conhecida?.uid;
    const app = /^library-[a-f0-9-]{36}$/.test(p.externalReference||'') ? 'library' : uid ? 'nowfind' : 'fora';
    const pago = dataBR(p.confirmedDate) ?? dataBR(p.clientPaymentDate) ?? dataBR(p.paymentDate) ??
      (reg ? Date.parse(reg.em) : null) ?? dataBR(p.creditDate) ?? dataBR(p.dueDate);
    if (pago==null) return null;
    const desfeita = DESFEITA.has(p.status);
    const refunds = Array.isArray(p.refunds) ? p.refunds.filter(r=>r && r.status!=='CANCELLED') : [];
    const devolvido = desfeita ? valor : Math.min(valor, soma(refunds,r=>cent(r.value)||0));
    const devolvidoEm = devolvido ? Math.max(pago, ...refunds.map(r=>dataBR(r.dateCreated)||0),
      desfeita && conhecida?.status==='estornada' ? Date.parse(conhecida.em)||0 : 0) : null;
    vendas.push({id:p.id, app, uid, assinatura:p.subscription||p.id, valor, pago, desfeita, devolvido, devolvidoEm,
      plano: ref ? ref[2]+':'+ref[3] : conhecida ? conhecida.plano+':'+conhecida.ciclo : null,
      acesso: reg ? Date.parse(reg.em) : pago,
      taxa: desfeita ? 0 : valor-liquido, liquido: desfeita ? 0 : liquido-devolvido,
      caiu: p.status!=='CONFIRMED', credito: dataBR(p.creditDate) ?? dataBR(p.estimatedCreditDate) ?? pago});
  }
  return vendas.sort((a,b)=>a.pago-b.pago);
}

// Refaz o período pago de cada pessoa com a mesma conta do webhook (31 ou 365 dias, mais 3 de folga).
function lerPeriodos(vendas, assinaturas) {
  const pessoas = new Map();
  for (const v of vendas) if (v.app==='nowfind') pessoas.set(v.uid,[...(pessoas.get(v.uid)||[]),v]);
  const periodos = [];
  for (const [uid,lista] of pessoas) {
    const vistas = new Set(); let atual = null;
    for (const v of lista.sort((a,b)=>a.acesso-b.acesso)) {
      const dias = (v.plano?.endsWith('anual') || v.valor>=35000 ? 365 : 31)+3;
      v.tipo = vistas.has(v.assinatura) ? 'renovacao' : atual && v.acesso<atual.fim ? 'troca' : 'nova';
      vistas.add(v.assinatura);
      if (atual && v.acesso<atual.fim) atual.fim += dias*DIA;
      else { atual = {uid,ini:v.acesso,fim:v.acesso+dias*DIA,porque:'venceu'}; periodos.push(atual); }
      if (v.desfeita && v.devolvidoEm<atual.fim) { atual.fim = Math.max(atual.ini,v.devolvidoEm); atual.porque = 'devolvido'; }
      else if (!v.desfeita) atual.porque = 'venceu';
    }
    const a = assinaturas.get(uid);
    const ultimo = periodos.at(-1);
    if (a && !a.existe && Date.parse(a.em)<ultimo.fim) { ultimo.fim = Math.max(ultimo.ini,Date.parse(a.em)); ultimo.porque = 'excluiu'; }
  }
  return periodos;
}

// A origem é informada pelo app no cadastro. Logins posteriores não a alteram.
export async function garantirOrigens(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS origens_cadastro (
    usuario_id TEXT PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
    app TEXT NOT NULL CHECK (app IN ('nowfind','library','study'))
  )`).run();
}

// Só dados cadastrais. Nunca o conteúdo que a pessoa guarda.
export async function donos(env, titular) {
  const agora = new Date().toISOString();
  await garantirOrigens(env.DB);
  const r = (await env.DB.prepare(`SELECT u.nome, u.email, o.app origem,
    CASE WHEN u.plano IN ('equipe','pro') AND (u.plano_ate IS NULL OR julianday(u.plano_ate)>julianday(?)) THEN u.plano ELSE 'gratis' END plano,
    CASE WHEN u.plano_ate IS NOT NULL AND EXISTS(SELECT 1 FROM pagamentos_asaas p WHERE p.usuario_id=u.id) THEN 1 ELSE 0 END pagou
    FROM usuarios u LEFT JOIN origens_cadastro o ON o.usuario_id=u.id WHERE u.id<>? ORDER BY u.criado_em DESC LIMIT 1000`).bind(agora,titular).all()).results || [];
  return r.map(x=>({nome:x.nome,email:x.email,origem:x.origem,plano:x.plano,situacao:x.plano==='gratis'?'gratis':x.pagou?'pagando':'teste'}));
}

export async function gestao(env, titular, asaas, agora=Date.now()) {
  const db = env.DB, atual = mesDe(agora), ISO = new Date(agora).toISOString();
  await garantirMovimentos(db);
  const q = (sql,...args) => db.prepare(sql).bind(...args);
  const talvez = s => s.all().then(r=>r.results||[]).catch(()=>null);
  const vigente = "u.plano IN ('equipe','pro') AND (u.plano_ate IS NULL OR julianday(u.plano_ate)>julianday(?))";
  // Uma transação só: nenhum número muda entre uma consulta e outra.
  const lidos = (await db.batch([
    q("SELECT strftime('%Y-%m',criado_em,'-3 hours') mes, COUNT(*) n FROM usuarios WHERE id<>? GROUP BY 1",titular),
    q(`SELECT u.id uid, u.plano, u.plano_ate ate, EXISTS(SELECT 1 FROM pagamentos_asaas p WHERE p.usuario_id=u.id) pagou
      FROM usuarios u WHERE u.id<>? AND ${vigente}`,titular,ISO),
    q(`SELECT a.usuario_id uid, a.assinatura_asaas id, a.plano, a.ciclo, a.status, a.atualizado_em em, u.id IS NOT NULL existe,
      COALESCE(${vigente},0) vigente FROM assinaturas a LEFT JOIN usuarios u ON u.id=a.usuario_id WHERE a.usuario_id<>?`,ISO,titular),
    q('SELECT id, usuario_id uid, recebido_em em FROM pagamentos_asaas WHERE usuario_id<>?',titular),
    q(`SELECT mes, modelo, usuario_id=? dono, SUM(chamadas) chamadas, SUM(falhas) falhas, SUM(sem_medicao) lacunas,
      SUM(nanos_usd) nanos, SUM(entrada+saida) tokens FROM consumo_ia GROUP BY 1,2,3`,titular),
    q('SELECT substr(dia,1,7) mes, usuario_id=? dono, COUNT(DISTINCT usuario_id) pessoas, SUM(usos) pedidos FROM uso_ia WHERE usos>0 AND dia NOT LIKE \'amostra%\' GROUP BY 1,2',titular),
    q(`SELECT strftime('%Y-%m',criado_em,'-3 hours') mes, tipo, motivo, desde, COUNT(*) n FROM movimentos
      WHERE tipo IN ('cancelou','desistiu','library_desistiu','estorno','excluiu_conta') GROUP BY 1,2,3,4`),
    q(`SELECT strftime('%Y-%m',criado_em,'-3 hours') mes, motivo, comentario texto, criado_em em FROM movimentos
      WHERE comentario IS NOT NULL ORDER BY criado_em DESC LIMIT 60`)
  ])).map(r=>r.results||[]);
  const [cadastros,comPlano,assin,pagos,ia,uso,movs,comentarios] = lidos;

  // ---- contas
  const totalContas = soma(cadastros,r=>r.n);
  const exclusoes = movs.filter(m=>m.tipo==='excluiu_conta').map(m=>({mes:m.mes,desde:m.desde||m.mes,n:m.n}));
  const primeiro = [...cadastros.map(r=>r.mes),...exclusoes.map(e=>e.desde)].filter(Boolean).sort()[0] || atual;
  const meses = [];
  for (let m=atual; meses.length<24 && (m>=primeiro || meses.length<6); m=outroMes(m,-1)) meses.unshift(m);
  const chegaram = meses.map(m=>soma(cadastros.filter(r=>r.mes===m),r=>r.n)+soma(exclusoes.filter(e=>e.desde===m),e=>e.n));
  const excluidas = meses.map(m=>soma(exclusoes.filter(e=>e.mes===m),e=>e.n));
  const fim = new Array(meses.length); fim[meses.length-1] = totalContas;
  for (let i=meses.length-1; i>0; i--) fim[i-1] = fim[i]-chegaram[i]+excluidas[i];
  const contas = {agora:totalContas, chegaram, excluidas, fim, inicio:fim.map((f,i)=>f-chegaram[i]+excluidas[i])};

  // ---- planos de hoje: quem paga e quem tem o plano liberado sem pagar
  const pagando = comPlano.filter(u=>u.pagou && u.ate), cortesia = comPlano.filter(u=>!(u.pagou && u.ate));
  const porPlano = l => ({equipe:l.filter(u=>u.plano==='equipe').length, pro:l.filter(u=>u.plano==='pro').length});
  const ids = new Set(pagando.map(u=>u.uid)), situacao = s => assin.filter(a=>a.status===s && ids.has(a.uid));
  const planos = {gratis:totalContas-comPlano.length, cortesia:porPlano(cortesia), pagando:porPlano(pagando),
    renovam:situacao('ativa').length, cancelaram:situacao('cancelada').length, atrasadas:situacao('atrasada').length,
    porMes:soma(situacao('ativa'),a=>PRECO_MES[a.plano+':'+a.ciclo]||0),
    semConcluir:assin.filter(a=>a.existe && a.status==='aguardando').length};

  // ---- cobranças
  const registros = new Map(pagos.map(p=>[p.id,p])), assinPorId = new Map(assin.map(a=>[a.id,a])), assinPorUid = new Map(assin.map(a=>[a.uid,a]));
  const [cobrancas,saldo,pedidosLib] = await Promise.all([
    asaas ? lerCobrancas(env,asaas).catch(()=>null) : null,
    asaas ? asaas(env,'/finance/balance','GET').then(r=>r.status===200 && Number.isFinite(r.j.balance) ? cent(r.j.balance) : null).catch(()=>null) : null,
    talvez(q("SELECT pagamento FROM library_pedidos WHERE estado='pago'"))
  ]);
  const vendas = cobrancas && lerVendas(cobrancas,registros,assinPorId);
  let assinaturas = null, dinheiro = null, conferencia = null;
  if (vendas) {
    const periodos = lerPeriodos(vendas,assinPorUid);
    const noMes = (ms,i) => ms>=comeco(meses[i]) && ms<comeco(outroMes(meses[i],1));
    const inicial = periodos.filter(p=>p.ini<comeco(meses[0])).length - periodos.filter(p=>p.fim<comeco(meses[0])).length;
    const entraram = meses.map((_,i)=>periodos.filter(p=>noMes(p.ini,i)).length);
    const sairam = meses.map((_,i)=>periodos.filter(p=>noMes(p.fim,i) && p.fim<=agora).length);
    const f = []; meses.forEach((_,i)=>f.push((i?f[i-1]:inicial)+entraram[i]-sairam[i]));
    assinaturas = {entraram, sairam, fim:f, inicio:f.map((x,i)=>x-entraram[i]+sairam[i]),
      porque:meses.map((_,i)=>Object.fromEntries(['venceu','devolvido','excluiu'].map(k=>[k,periodos.filter(p=>noMes(p.fim,i) && p.fim<=agora && p.porque===k).length])))};

    const app = vendas.filter(v=>v.app!=='fora');
    const grupo = l => ({n:l.length, v:soma(l,v=>v.valor)});
    dinheiro = {
      meses: meses.map((_,i)=>{
        const doMes = app.filter(v=>noMes(v.pago,i)), t = k => grupo(doMes.filter(v=>v.app==='nowfind' && v.tipo===k));
        const volta = app.filter(v=>v.devolvido && noMes(v.devolvidoEm,i)), creditos = app.filter(v=>!v.desfeita && v.caiu && noMes(v.credito,i));
        const r = {novas:t('nova'), renovacoes:t('renovacao'), trocas:t('troca'), library:grupo(doMes.filter(v=>v.app==='library')), vendido:grupo(doMes),
          devolvido:{n:volta.length,v:soma(volta,v=>v.devolvido)}, taxas:soma(doMes,v=>v.taxa),
          caiu:{n:creditos.length,v:soma(creditos,v=>v.liquido)}, fora:grupo(vendas.filter(v=>v.app==='fora' && noMes(v.pago,i)))};
        r.liquido = r.vendido.v-r.devolvido.v-r.taxas;
        return r;
      }),
      saldo,
      aCair:{n:0,v:0,datas:[]},
      vencidas:grupo(cobrancas.filter(p=>!p.deleted && p.status==='OVERDUE' && (assinPorId.has(p.subscription) || /^library-/.test(p.externalReference||''))).map(p=>({valor:cent(p.value)}))),
      total:{vendido:soma(app,v=>v.valor), devolvido:soma(app,v=>v.devolvido), taxas:soma(app,v=>v.taxa), caiu:soma(app.filter(v=>v.caiu),v=>v.liquido)}
    };
    const cair = app.filter(v=>!v.desfeita && !v.caiu), datas = new Map();
    for (const v of cair) { const d = new Date(v.credito-FUSO).toISOString().slice(0,10); datas.set(d,(datas.get(d)||0)+v.liquido); }
    dinheiro.aCair = {n:cair.length, v:soma(cair,v=>v.liquido), datas:[...datas].sort().slice(0,6).map(([dia,v])=>({dia,v}))};

    // ---- conferência entre o Asaas e o banco do app
    const vivos = new Map(periodos.filter(p=>p.ini<=agora && p.fim>agora).map(p=>[p.uid,p]));
    const libPagos = pedidosLib && new Set(pedidosLib.map(p=>p.pagamento));
    conferencia = {
      pagouSemPlano:[...vivos].filter(([uid,p])=>!ids.has(uid) && p.fim-agora>2*DIA).length,
      planoSemCobranca:pagando.filter(u=>!vivos.has(u.uid) && Date.parse(u.ate)-agora>2*DIA).length,
      semRegistro:app.filter(v=>!v.desfeita && (v.app==='nowfind' ? !registros.has(v.id) : libPagos && !libPagos.has(v.id))).length
    };
  }

  // ---- IA
  const iaMeses = meses.map(m=>{
    const l = ia.filter(r=>r.mes===m), u = uso.filter(r=>r.mes===m), modelos = {};
    for (const r of l) { const x = modelos[r.modelo] ||= {modelo:r.modelo.split('/').pop(),chamadas:0,nanos:0}; x.chamadas += r.chamadas; x.nanos += r.nanos; }
    return {nanos:soma(l,r=>r.nanos), dono:soma(l.filter(r=>r.dono),r=>r.nanos), chamadas:soma(l,r=>r.chamadas), falhas:soma(l,r=>r.falhas),
      lacunas:soma(l,r=>r.lacunas), tokens:soma(l,r=>r.tokens), pedidos:soma(u,r=>r.pedidos), pedidosDono:soma(u.filter(r=>r.dono),r=>r.pedidos),
      clientes:soma(u.filter(r=>!r.dono),r=>r.pessoas), modelos:Object.values(modelos).sort((a,b)=>b.nanos-a.nanos)};
  });

  // ---- saídas e motivos
  const saidas = meses.map(m=>{
    const l = movs.filter(x=>x.mes===m && x.tipo!=='estorno'), motivos = {};
    for (const x of l) motivos[x.motivo||''] = (motivos[x.motivo||'']||0)+x.n;
    const t = k => soma(movs.filter(x=>x.mes===m && x.tipo===k),x=>x.n);
    return {cancelou:t('cancelou'), desistiu:t('desistiu'), library:t('library_desistiu'), contestou:t('estorno'), excluiu:t('excluiu_conta'),
      motivos:Object.entries(motivos).map(([k,n])=>({rotulo:MOTIVOS[k]||'Não respondeu',n})).sort((a,b)=>b.n-a.n),
      comentarios:comentarios.filter(c=>c.mes===m).slice(0,12).map(c=>({texto:c.texto,rotulo:MOTIVOS[c.motivo]||'Sem motivo marcado',em:c.em}))};
  });

  // ---- uso dos apps, hoje
  const [abertas,salvaram,acervos,estudos,espacos] = await Promise.all([
    talvez(q('SELECT COUNT(DISTINCT usuario_id) n FROM sessoes WHERE usuario_id<>? AND expira_em>?',titular,ISO)),
    talvez(q('SELECT COUNT(*) n FROM dados_usuario WHERE usuario_id<>? AND julianday(atualizado_em)>=julianday(?)-7',titular,ISO)),
    talvez(q('SELECT COUNT(*) n, COALESCE(SUM(quantidade),0) livros FROM library_acervos WHERE usuario_id<>? AND quantidade>0',titular)),
    talvez(q("SELECT COUNT(DISTINCT dono_id) n FROM espacos WHERE dono_id<>? AND tipo='estudo_pessoal'",titular)),
    talvez(q("SELECT COUNT(CASE WHEN tipo='estudo' THEN 1 END) grupos, COUNT(CASE WHEN tipo IS NULL OR tipo NOT IN ('estudo','estudo_pessoal') THEN 1 END) n FROM espacos WHERE dono_id<>?",titular))
  ]);
  const apps = {abertas:abertas?.[0]?.n??null, salvaram:salvaram?.[0]?.n??null, library:acervos?.[0]?.n??null, livros:acervos?.[0]?.livros??null,
    study:estudos?.[0]?.n??null, espacos:espacos?.[0]?.n??null, grupos:espacos?.[0]?.grupos??null};
  return {ok:true, visao:{em:ISO, atual, meses, contas, planos, assinaturas, dinheiro, conferencia, ia:iaMeses, saidas, apps}};
}
