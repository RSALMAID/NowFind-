@echo off
setlocal
cd /d "%~dp0" || exit /b 1
set "WRANGLER_SEND_METRICS=false"
set "WRANGLER_HIDE_BANNER=true"
set "CLOUDFLARE_ACCOUNT_ID=6a4a600944d6019f3577c07359185e94"
echo Preparar somente nowfind-db-staging. Cria tabelas e indices ausentes.
echo Nao modifica dados existentes, nao ativa cobrancas nem usa o banco de producao.
node -e "const c=require('./wrangler.json');const b=c.d1_databases[0];if(c.d1_databases.length!==1||b.database_name!=='nowfind-db-staging'||b.database_id!=='fdc43af1-873b-4973-8ec6-0bda10c07c24'||require('node:crypto').createHash('sha256').update(require('node:fs').readFileSync('estrutura.sql')).digest('hex')!=='bddc0b5340ae9ca323e59c3938994c42bebd076df245deef13a15e9af97106c6')process.exit(1)"
if errorlevel 1 goto erro
call npx.cmd --yes wrangler@4.173.1 d1 execute nowfind-db-staging --config wrangler.json --remote --file=estrutura.sql
if errorlevel 1 goto erro
call npx.cmd --yes wrangler@4.173.1 d1 execute nowfind-db-staging --config wrangler.json --remote --command="SELECT count(*) AS tabelas FROM sqlite_schema WHERE type='table' AND name IN ('consumo_ia','library_pedidos','library_acervos','library_blocos')"
if errorlevel 1 goto erro
echo Confira se o total de tabelas acima e 4.
goto fim
:erro
echo Falha na preparacao. Informe apenas a etapa e a mensagem sem segredos.
:fim
pause
