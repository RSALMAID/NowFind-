@echo off
setlocal DisableDelayedExpansion
title NowFind - Diagnostico local sem login
echo Este teste nao acessa a Cloudflare nem exporta dados.
if not exist "%~dp0INICIAR.cmd" goto zip
if not exist "%~dp0verificar.cjs" goto zip
if not exist "%~dp0wrangler.json" goto zip
echo Arquivos do pacote OK
if not defined LOCALAPPDATA goto pasta
if exist "%LOCALAPPDATA%\NowFind\Backups\copia-*" echo Tentativa anterior encontrada.
for /d %%D in ("%LOCALAPPDATA%\NowFind\Backups\copia-*") do if exist "%%D\backup.sql" goto copia
echo Nenhuma copia SQL encontrada na pasta padrao.
goto versao
:copia
echo Existe backup.sql. Confira resultado.txt antes de repetir a exportacao.
:versao
where node.exe >nul 2>nul
if errorlevel 1 goto node
node -v
node -e "const s=require('node:sqlite');process.exit(typeof s.DatabaseSync.prototype.setAuthorizer==='function' ? 0 : 1)" 2>nul
if errorlevel 1 goto node
where npx.cmd >nul 2>nul
if errorlevel 1 goto node
echo D0 - Requisitos locais OK. Login e exportacao nao testados.
goto fim
:zip
echo D1 - Extraia o ZIP inteiro usando Extrair Tudo e abra a pasta extraida.
goto fim
:node
echo D2 - Instale ou atualize Node.js 24 LTS com npm em https://nodejs.org/
goto fim
:pasta
echo D3 - Perfil Windows sem LOCALAPPDATA.
:fim
pause
endlocal
