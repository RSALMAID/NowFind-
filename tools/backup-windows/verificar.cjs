const fs = require('node:fs');
const { DatabaseSync, constants: c } = require('node:sqlite');
const { createHash } = require('node:crypto');
const db = new DatabaseSync(':memory:', {enableForeignKeyConstraints: false});
let stage = 'leitura do SQL';
try {
  const sql = fs.readFileSync('backup.sql');
  stage = 'restauracao em memoria';
  db.exec('PRAGMA temp_store=MEMORY; PRAGMA trusted_schema=OFF');
  db.setAuthorizer((op, name) => {
    if ([c.SQLITE_ATTACH,c.SQLITE_DETACH,c.SQLITE_CREATE_VTABLE,c.SQLITE_DROP_VTABLE].includes(op))
      return c.SQLITE_DENY;
    if (op === c.SQLITE_PRAGMA && !['foreign_keys','defer_foreign_keys','foreign_key_check','integrity_check'].includes(name.toLowerCase()))
      return c.SQLITE_DENY;
    return c.SQLITE_OK;
  });
  db.exec(new TextDecoder('utf-8',{fatal:true}).decode(sql));
  if (db.isTransaction) throw Error();
  stage = 'integridade e referencias';
  if (db.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok' ||
      db.prepare('PRAGMA foreign_key_check').get()) throw Error();
  stage = 'tabelas e usuarios';
  const tables = db.prepare("SELECT name FROM sqlite_schema WHERE type='table'").all().map(t=>t.name);
  const totals = {};
  for (const [k,t] of Object.entries({u:'usuarios',a:'assinaturas',p:'pagamentos_asaas'})) {
    if (!tables.includes(t)) throw Error();
    totals[k] = db.prepare('SELECT count(*) AS n FROM '+t).get().n;
  }
  if (!totals.u) throw Error();
  let status = 'NAO VERIFICADOS';
  try {
    const [q] = JSON.parse(fs.readFileSync('totais.json','utf8'));
    const r = q.results[0];
    if (q.success && ['u','a','p'].every(k=>Number.isSafeInteger(r[k])))
      status = Object.keys(totals).every(k=>r[k]===totals[k]) ? 'CONFEREM' : 'DIVERGENTES';
  } catch {}
  stage = 'registro local';
  const summary = 'Restauracao local OK. Totais das 3 tabelas: '+status;
  fs.writeFileSync('resultado.txt',[new Date().toISOString(),summary,
    'SHA-256 '+createHash('sha256').update(sql).digest('hex')].join('\r\n'),{flag:'wx'});
  console.log(summary);
  if (status !== 'CONFEREM') process.exitCode = 2;
} catch {
  console.error('Falha na etapa de '+stage+'.');
  process.exitCode = 1;
} finally { db.close(); }
