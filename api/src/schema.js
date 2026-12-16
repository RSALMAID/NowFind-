import statements from './schema-release.js';

// Somente no cron de produção. Um lote atômico, sem alterar os dados existentes.
export async function prepararBanco(db) {
  const current=(await db.prepare("PRAGMA table_info('pagamentos_asaas')").all()).results.map(c=>c.name);
  if(!['id','usuario_id','evento','recebido_em'].every(c=>current.includes(c))) throw Error('Base incompatível');
  const batch=statements.filter(sql=>!sql.startsWith('ALTER') || !current.includes(sql.split(' ')[5]));
  await db.batch(batch.map(sql=>db.prepare(sql)));
  await conferirBanco(db);
}
export async function conferirBanco(db) {
  await db.batch([
    'SELECT assinatura_asaas,vencimento FROM pagamentos_asaas LIMIT 0',
    'SELECT usuario_id,iniciado_em FROM operacoes_financeiras LIMIT 0',
    'SELECT usuario_id,mes,modelo,nanos_usd FROM consumo_ia LIMIT 0',
    'SELECT usuario_id,estado,pagamento,vagas,valor FROM library_pedidos LIMIT 0',
    'SELECT usuario_id,versao,partes,quantidade FROM library_acervos LIMIT 0',
    'SELECT usuario_id,versao,numero,texto FROM library_blocos LIMIT 0'
  ].map(sql=>db.prepare(sql)));
}
