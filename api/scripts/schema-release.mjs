// Empacota apenas migrações aditivas fixas, sem SQL de requisições.
import {readFileSync,writeFileSync} from 'node:fs';
const statements=['0004_pagamentos_periodo','0005_operacoes_financeiras','0006_consumo_ia','0007_library','0008_library_acervo']
  .flatMap(name=>readFileSync(new URL('../migrations/'+name+'.sql',import.meta.url),'utf8')
    .replace(/^--.*$/gm,'').split(';').map(s=>s.trim()).filter(Boolean))
  .map(sql=>sql.replace(/^CREATE (TABLE|INDEX) (?!IF NOT EXISTS)/,'CREATE $1 IF NOT EXISTS '));
for(const sql of statements){
  if(!/^(CREATE (UNIQUE )?(TABLE|INDEX) IF NOT EXISTS |ALTER TABLE pagamentos_asaas ADD COLUMN (assinatura_asaas|vencimento) TEXT$)/.test(sql)) throw Error('Migração fora do escopo');
}
writeFileSync(new URL('../src/schema-release.js',import.meta.url),'// Gerado por scripts/schema-release.mjs\nexport default '+JSON.stringify(statements,null,2)+';\n');
