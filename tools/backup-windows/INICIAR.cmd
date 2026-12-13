@echo off
setlocal DisableDelayedExpansion
title NowFind - Backup e teste local
set "WRANGLER_SEND_METRICS=false"
set "WRANGLER_HIDE_BANNER=true"
set "NF_DIR=%~dp0"
node -e "const s=require('node:sqlite');process.exit(typeof s.DatabaseSync.prototype.setAuthorizer==='function' ? 0 : 1)" 2>nul
if errorlevel 1 goto node
where npx.cmd >nul 2>nul
if errorlevel 1 goto node
echo Use um computador privado com disco criptografado.
echo Durante a exportacao o NowFind pode ficar indisponivel.
echo Escolha um horario de pouco uso. Feche a janela para cancelar.
echo Se ja usa Wrangler, veja LEIA-ME antes de continuar.
pause
if not defined LOCALAPPDATA goto falha
set "DEST=%LOCALAPPDATA%\NowFind\Backups\copia-%RANDOM%-%RANDOM%"
mkdir "%DEST%" || goto falha
cd /d "%DEST%" || goto falha
echo Pasta privada da copia:
echo "%DEST%"
copy /y "%NF_DIR%wrangler.json" . >nul || goto falha
echo 1/3 - Login oficial Cloudflare. Confira a conta e as permissoes.
call npx.cmd --yes wrangler@4.173.1 login --scopes account:read user:read d1:write --use-keyring
if errorlevel 1 goto falha
echo 2/3 - Exportacao de nowfind-db. Confirme somente se puder interromper consultas.
call npx.cmd --yes wrangler@4.173.1 d1 export DB --remote --output=backup.sql
if errorlevel 1 goto falha
if not exist backup.sql goto falha
echo 3/3 - Restauracao local isolada e comparacao de totais
call npx.cmd --yes wrangler@4.173.1 d1 execute DB --remote --json --command="SELECT (SELECT count(*) FROM usuarios) AS u, (SELECT count(*) FROM assinaturas) AS a, (SELECT count(*) FROM pagamentos_asaas) AS p" > totais.json
if errorlevel 1 echo Nao foi possivel consultar totais. Verificando a copia local.
node "%NF_DIR%verificar.cjs"
if errorlevel 1 goto falha
goto fim
:node
echo Instale Node.js 24 LTS atualizado com npm pelo site https://nodejs.org/
echo Depois abra INICIAR.cmd novamente.
goto fim
:falha
echo Verificacao incompleta. Nao use uma copia parcial para restaurar o banco.
echo Nao compartilhe arquivos, credenciais ou logs.
:fim
pause
endlocal
