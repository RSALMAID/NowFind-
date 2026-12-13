import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';

const config='wrangler.staging.generated.json';
const c=JSON.parse(readFileSync(config,'utf8'));
const id='fdc43af1-873b-4973-8ec6-0bda10c07c24';
if(c.name!=='nowfind-ia-staging'||c.vars?.NF_AMBIENTE!=='staging'||c.d1_databases?.length!==1||
   c.d1_databases[0].database_id!==id||c.d1_databases[0].database_name!=='nowfind-db-staging') throw Error('Staging DB mismatch');
const mode=process.argv[2]==='--local'?'--local':'--remote';
if(process.argv.length!==3 || !['--local','--remote'].includes(process.argv[2])) throw Error('Specify --local or --remote');
function query(sql){
  const out=execFileSync('node_modules/.bin/wrangler',['d1','execute','nowfind-db-staging','--config',config,mode,'--json','--command',sql],{encoding:'utf8'});
  const rows=JSON.parse(out);
  if(!Array.isArray(rows)||rows.length!==1||rows[0].success!==true) throw Error('D1 query failed');
  return rows[0].results;
}
const columns=()=>query("PRAGMA table_info('pagamentos_asaas')").map(r=>r.name);
let names=columns();
if(!['id','usuario_id','evento','recebido_em'].every(n=>names.includes(n))) throw Error('Missing base schema');
for(const name of ['assinatura_asaas','vencimento']) {
  if(!names.includes(name)) query('ALTER TABLE pagamentos_asaas ADD COLUMN '+name+' TEXT');
}
query('CREATE INDEX IF NOT EXISTS idx_pagamentos_periodo ON pagamentos_asaas(usuario_id, assinatura_asaas, vencimento)');
query('CREATE TABLE IF NOT EXISTS operacoes_financeiras (usuario_id TEXT PRIMARY KEY, iniciado_em TEXT NOT NULL)');
names=columns();
const lock=query("PRAGMA table_info('operacoes_financeiras')");
const index=query("PRAGMA index_info('idx_pagamentos_periodo')").map(r=>r.name);
if(!['assinatura_asaas','vencimento'].every(n=>names.includes(n))||
   lock.length!==2||!lock.some(r=>r.name==='usuario_id'&&r.pk===1)||
   !lock.some(r=>r.name==='iniciado_em'&&r.notnull===1)||
   index.join(',')!=='usuario_id,assinatura_asaas,vencimento') throw Error('Migration schema mismatch');
console.log('Staging schema 0004/0005 verified.');
for(const nome of ['0006_consumo_ia','0007_library','0008_library_acervo']){
  const ddl=readFileSync(new URL('../migrations/'+nome+'.sql',import.meta.url),'utf8');
  for(const stmt of ddl.split(';').map(s=>s.trim()).filter(Boolean)) query(stmt);
}
for(const tabela of ['consumo_ia','library_pedidos','library_acervos','library_blocos']){
  if(!query("PRAGMA table_info('"+tabela+"')").some(c=>c.name==='usuario_id')) throw Error('Migration missing: '+tabela);
}
console.log('Staging schema 0006–0008 verified.');
