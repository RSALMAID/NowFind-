# Conferência local do backup D1

Use uma máquina confiável com armazenamento criptografado, Python 3.10+ e o Wrangler da Cloudflare. Na pasta api, com o Wrangler conectado à conta correta, use um nome novo em uma pasta privada fora do repositório. O exemplo usa um terminal Bash.

```bash
umask 077
destino="$(mktemp -d "$HOME/nowfind-backup.XXXXXXXX")" &&
wrangler d1 export nowfind-db --remote --output="$destino/backup.sql" &&
python3 scripts/verificar-backup.py "$destino/backup.sql"
```

Se o arquivo já foi exportado, execute apenas a última linha com o caminho correto. Use somente um dump confiável originado do D1. O arquivo inclui dados pessoais e pode incluir sessões. Guarde a cópia criptografada conforme a política de retenção. Nunca a anexe a chats, repositórios ou logs.

O verificador carrega o SQL em memória e exige RAM para a base e a exportação. Ele verifica a estrutura mínima, a presença de usuários, a integridade SQLite e as chaves estrangeiras. Guarde o SHA-256 para verificar a cópia posteriormente. Compare tabelas e contagens com a origem no mesmo período, com escritas suspensas ou conciliadas. Uma exportação parcial ainda pode passar nas verificações internas. O ensaio local não comprova a restauração em D1 remoto nem autoriza migrações.
