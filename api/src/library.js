import {proprietario} from './proprietario.js';
import {checkoutValido} from './checkout.js';
// Centavos. Vagas -1 representam acesso sem limite de quantidade.
const catalogo = {
  dez: {valor:500,vagas:10},
  trinta: {valor:1000,vagas:30},
  ilimitado: {valor:9000,vagas:-1}
};
export async function capacidade(db, uid) {
  const r = await db.prepare("SELECT MIN(vagas) minimo, SUM(vagas) extras FROM library_pedidos WHERE usuario_id=? AND estado='pago'").bind(uid).first();
  return r.minimo === -1 ? null : await livrosDoPlano(db,uid) + Number(r.extras || 0);
}
// O Pro inclui 100 livros. Quando o plano acaba, os livros continuam; só não dá para passar de 50.
async function livrosDoPlano(db, uid) {
  const u = await db.prepare("SELECT 1 FROM usuarios WHERE id=? AND plano='pro' AND (plano_ate IS NULL OR julianday(plano_ate)>julianday('now'))").bind(uid).first().catch(()=>null);
  return u ? 100 : 50;
}

export async function library(env, u, request, json, asaas, cpfValido, ativo) {
  if (await proprietario(env,u)) {
    if (request.method==='GET') return json({ok:true,proprietario:true,limite:null,ofertas:{},ligado:false,pendente:null});
    return json({ok:false,erro:'Acesso ilimitado já incluído.'},409);
  }
  const db = env.DB;
  const ligado = ativo && env.LIBRARY_PAGAMENTOS === 'true' && !!env.ASAAS_WEBHOOK_TOKEN;
  const ofertas = env.NF_AMBIENTE === 'staging' && env.ASAAS_AMBIENTE === 'sandbox-isolado' ? catalogo : {ilimitado:catalogo.ilimitado};
  const limite = await capacidade(db,u.id);
  const pendente = await db.prepare("SELECT pacote,valor,link FROM library_pedidos WHERE usuario_id=? AND estado IN ('criando','pendente')").bind(u.id).first();
  if (pendente && !checkoutValido(env,pendente.link)) pendente.link = null;
  if (request.method === 'GET') {
    const recente = await db.prepare("SELECT criado_em FROM library_pedidos WHERE usuario_id=? AND estado='pago' AND julianday(criado_em) >= julianday('now') - 10 ORDER BY criado_em DESC LIMIT 1").bind(u.id).first().catch(()=>null);
    return json({ok:true,limite,ofertas,ligado,pendente:ligado?pendente:null,desistir_ate:recente?new Date(Date.parse(recente.criado_em)+10*86400000).toISOString():null});
  }
  if (request.method !== 'POST') return json({ok:false},405);
  if (!ligado) return json({ok:false,erro:'Compras indisponíveis.'},503);
  if (limite === null || pendente) return json({ok:false,erro:'Confira o plano ou o pedido existente.'},409);
  const b = await request.json().catch(()=>null);
  const pacote = b?.pacote;
  const cpf = String(b?.cpf || '').replace(/\D/g,'');
  if (typeof pacote !== 'string' || !Object.hasOwn(ofertas,pacote) || !cpfValido(cpf))
    return json({ok:false,erro:'Confira o pacote e o CPF.'},400);
  const {valor,vagas} = ofertas[pacote];
  const id = 'library-' + crypto.randomUUID();
  const reserva = await db.prepare("INSERT OR IGNORE INTO library_pedidos(id,usuario_id,pacote,valor,vagas,estado,criado_em) VALUES(?,?,?,?,?,'criando',?)")
    .bind(id,u.id,pacote,valor,vagas,new Date().toISOString()).run();
  if (!reserva.meta.changes) return json({ok:false,erro:'Já existe um pedido aberto.'},409);
  const falha = ()=>json({ok:false,erro:'Pedido em verificação. Consulte seu plano antes de tentar novamente.'},503);
  try {
    const c = await asaas(env,'/customers','POST',{name:u.nome,email:u.email,cpfCnpj:cpf,externalReference:String(u.id),notificationDisabled:true});
    if (c.status !== 200 || !c.j.id) {
      await db.prepare("DELETE FROM library_pedidos WHERE id=?").bind(id).run();
      return json({ok:false,erro:'Não foi possível validar o cadastro.'},502);
    }
    await db.prepare("UPDATE library_pedidos SET cliente=? WHERE id=?").bind(c.j.id,id).run();
    const p = await asaas(env,'/payments','POST',{customer:c.j.id,billingType:'UNDEFINED',value:valor/100,
      dueDate:new Date(Date.now()+3*86400000).toISOString().slice(0,10),externalReference:id,
      description:'NowFind Library · '+(vagas===-1?'Ilimitado':vagas+' livros extras')});
    if (p.status===400) {
      await db.prepare("DELETE FROM library_pedidos WHERE id=? AND estado='criando'").bind(id).run();
      return json({ok:false,erro:'Cobrança recusada. Confira os dados.'},422);
    }
    const link = p.j.invoiceUrl;
    if (p.status!==200 || !p.j.id || !checkoutValido(env,link) || p.j.customer!==c.j.id ||
        p.j.externalReference!==id || Number(p.j.value)!==valor/100) return falha();
    await db.prepare("UPDATE library_pedidos SET pagamento=?,link=?,estado='pendente' WHERE id=? AND estado='criando'").bind(p.j.id,link,id).run();
    return json({ok:true,link});
  } catch { return falha(); }
}

export async function confirmarLibrary(env,pg,json,asaas) {
  if (!pg.id) return json({ok:false},400);
  const pedido = await env.DB.prepare("SELECT * FROM library_pedidos WHERE id=?").bind(pg.externalReference).first();
  if (!pedido) return json({ok:true});
  const r = await asaas(env,'/payments/'+encodeURIComponent(pg.id),'GET');
  if (r.status!==200) return json({ok:false},503);
  const p = r.j;
  if (p.id!==pg.id || (pedido.pagamento && pedido.pagamento!==p.id) || p.subscription ||
      p.externalReference!==pedido.id || !pedido.cliente || p.customer!==pedido.cliente ||
      Number(p.originalValue ?? p.value)!==pedido.valor/100) return json({ok:false},409);
  const pago = ['CONFIRMED','RECEIVED'].includes(p.status);
  const revogado = p.deleted || ['REFUNDED','CHARGEBACK_REQUESTED','CHARGEBACK_DISPUTE','AWAITING_CHARGEBACK_REVERSAL'].includes(p.status);
  if (pago || revogado) {
    await env.DB.prepare("UPDATE library_pedidos SET pagamento=?, estado=?,link=NULL WHERE id=? AND estado!='revogado' AND (pagamento IS NULL OR pagamento=?)")
      .bind(p.id,revogado?'revogado':'pago',pedido.id,p.id).run();
  }
  return json({ok:true});
}
