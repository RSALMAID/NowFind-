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

## Documentos em Equipes

Documentos usa os membros e a sessão existentes. Membros podem listar, enviar e
baixar. O autor e o dono da equipe podem excluir. Projetos avulsos ficam fora do
módulo. O R2 armazena os objetos privados por identificadores aleatórios. O D1
guarda os metadados mínimos e as reservas. O Worker entrega anexos sem cache,
sem URLs públicas e sem enviar conteúdo para IA. A checagem de assinatura limita
formatos de arquivo, mas não equivale a uma análise de segurança do conteúdo.
Ao apagar uma conta, seus arquivos compartilhados permanecem na equipe sem
vínculo com o autor. Apagar um arquivo ou equipe revoga o acesso imediatamente,
e a rotina horária conclui a remoção física. Arquivos compartilhados podem conter
dados pessoais. Considere as regras de retenção, avisos de privacidade e pedidos
de titulares antes de ativar o módulo para dados reais.

| Limite do módulo | Teto |
| --- | ---: |
| Arquivo | 5 MiB |
| Equipe | 50 arquivos e 50 MiB |
| Todas as equipes | 2.000 arquivos e 512 MiB |
| Acessos autorizados ao módulo | 2.000 por dia UTC |
| Tentativas de envio com metadados válidos | 100 por dia UTC |
| Tentativas de download de objetos autorizados | 500 por dia UTC |

A franquia documentada do R2 Standard é 10 GB-mês, 1 milhão de operações
Classe A e 10 milhões Classe B por ciclo. Os contadores diários do D1 são
atômicos e custeiam as chamadas R2 antes de executá-las. Até num ciclo que
toque 32 dias UTC, o módulo admite no máximo 3.200 envios e 16.000 downloads.
O R2 classifica a exclusão de objetos como operação gratuita. O Workers Free
inclui 100 mil requisições por dia. D1 Free inclui 5 milhões de linhas lidas e
100 mil escritas por dia e 5 GB totais, limitados a 500 MB por banco. Consulte
as [tarifas do R2](https://developers.cloudflare.com/r2/pricing/),
[tarifas do Workers](https://developers.cloudflare.com/workers/platform/pricing/)
e [limites do D1](https://developers.cloudflare.com/d1/platform/limits/).

Os tetos de Documentos cobrem apenas o tráfego e o armazenamento geridos pelo
módulo. Considere o consumo agregado da conta, tráfego recusado e outros
Workers antes de ativar o R2. A configuração de produção fica desativada.
Qualquer futura ativação requer autorização, confirmação do plano e da franquia
disponível, aplicação da migração, bucket Standard exclusivo e privado, um
único D1 gravador com os contadores compartilhados e o binding `DOCUMENTOS`
no mesmo Worker. A chave do módulo é `NF_DOCUMENTOS=ativo`. A rotina de exclusão
usa o cron existente, no minuto 17 de cada hora, com lotes de até 100; repetir
uma exclusão é seguro.

Se o Worker perder a confirmação de um upload, o objeto poderá existir no R2
enquanto o D1 conserva uma reserva sem nome ou autor. Ela conta contra a cota
até a reconciliação. Com a admissão pausada e após as requisições em andamento
terem terminado, o operador pode marcar a reserva reconciliada como `excluir`.
Ao retomar o módulo, o cron libera a reserva só depois de o R2 confirmar a
remoção. Não apague reservas diretamente no D1.

Teste rápido sem serviços externos: `node --test api/tests/documentos.test.mjs`.
O CI também roda `node api/scripts/test-documentos-local.mjs` com Wrangler
fixado, dados sintéticos, bindings em memória e conexões remotas desativadas.
