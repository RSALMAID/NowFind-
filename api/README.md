# NowFind API (Worker `nowfind-ia`)

Back-end do NowFind: contas, sincronização, espaços compartilhados, agenda, lembretes (push), diagnóstico e IA.
O código de `src/index.js` é a cópia exata do que estava no painel do Cloudflare em 08/12/2026.

## Antes do primeiro deploy

1. Abra `wrangler.jsonc` e troque cada `PREENCHER` pelo valor do painel do Cloudflare.
2. Guarde o esquema do banco (ele não está no código). Na pasta `api/`, rode:
   `npx wrangler d1 export NOME_DO_BANCO --remote --no-data --output schema.sql`
   e envie o `schema.sql` para o repositório.
3. No GitHub, em Settings > Secrets and variables > Actions, crie `CLOUDFLARE_API_TOKEN`
   (permissão "Edit Cloudflare Workers") e `CLOUDFLARE_ACCOUNT_ID`.
4. Em Actions, rode "Deploy do Worker" manualmente. Ele só roda quando você mandar.

Teste local: `npx wrangler dev` (usa um banco local; aplique o `schema.sql` antes).

## Agendas externas

O importador aceita links HTTPS de calendário do Google, iCloud e Outlook.
Cada redirecionamento passa pela mesma checagem, a resposta fica fora do
cache compartilhado e a leitura é limitada a 4 MB e seis segundos por
fonte. Integrações de outros provedores precisam do hostname exato em
`NF_AGENDA_HOSTS_CONFIAVEIS`, definido pelo operador após verificar que o
endereço é público e pertence ao provedor. Links existentes de provedores
fora da lista continuam na conta e podem ser removidos pela interface.
