import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

export function stagingConfig(databaseId, productionId) {
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(databaseId || '') ||
      databaseId.toLowerCase() === productionId.toLowerCase() ||
      databaseId.startsWith('00000000-')) throw new Error('Informe o UUID de um D1 de staging distinto do banco de produção.');
  return {
    name: 'nowfind-ia-staging', main: 'src/staging.js',
    compatibility_date: '2026-10-23',
    compatibility_flags: ['fetch_redirect_error'],
    workers_dev: true, preview_urls: false,
    vars: { NF_AMBIENTE: 'staging', STAGING_ASAAS_ENABLED: 'false' },
    d1_databases: [{ binding: 'DB', database_name: 'nowfind-db-staging', database_id: databaseId }]
  };
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const base = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
  const production = base.match(/"database_id"\s*:\s*"([^"]+)"/)?.[1];
  if (!production) throw new Error('Não foi possível identificar o D1 de produção; abortado.');
  const config = stagingConfig(process.argv[2], production);
  writeFileSync(new URL('../wrangler.staging.generated.json', import.meta.url), JSON.stringify(config, null, 2)+'\n', {flag:'wx'});
  console.log('Configuração de staging criada; nenhum recurso remoto foi alterado.');
}
