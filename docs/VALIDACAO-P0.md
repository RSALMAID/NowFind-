# Validação P0 e ambientes

## Testes isolados
Na pasta api, instale `miniflare@5.20261208.1` sem credenciais e execute `node --test tests/*.test.mjs` em Node 24. O CI faz isso automaticamente. O emulador cria um banco sintético em memória; não substitui a validação do esquema completo de produção. `wrangler.local.jsonc` usa um ID fictício, sem cron e sem AI; utilize exclusivamente com `wrangler dev --local --config wrangler.local.jsonc`. Nunca execute deploy com esse arquivo.

## Pagamentos
O código exige ASAAS_AMBIENTE=producao com URL de produção, ou ASAAS_AMBIENTE=sandbox-isolado com NF_AMBIENTE=staging e URL Sandbox. Essas variáveis não garantem por si mesmas isolamento: o operador deve verificar bindings, chave, webhook e D1 distintos antes de habilitar. Na configuração atual (Sandbox ligado ao D1 publicado), a nova versão bloqueia novas assinaturas e webhooks; não publicar sem plano de transição e comunicação. Não habilitar o Sandbox no banco de produção.

## Conciliação
ASAAS_CONCILIACAO=diagnostico é opcional e desativado por padrão. O cron existente inicia a rotina às 06:00 UTC (03:00 Brasília). A rotina consulta até 20 assinaturas locais ordenadas por ID e verifica dados remotos em leitura; registra somente totais agregados. Se houver mais de 20, é uma amostra fixa e coberturaCompleta=false. Não realiza cobranças, não altera planos, não corrige divergências automaticamente. Conciliação completa paginada e resolução de registros órfãos ainda pendentes.

## Bloqueios antes de publicar
- Preparar D1 de staging com esquema sanitizado completo, sem dados reais, e configurar Worker separado.
- Validar contratos reais do Asaas em Sandbox isolado, cancelamento e exclusão completos, concorrência entre criação de assinaturas e exclusão, e tratamento de eventos tardios de pagamentos distintos.
- Estabelecer backup e rollback verificáveis. Alinhar configuração financeira com o proprietário; não reutilizar credenciais Sandbox em produção nem iniciar cobranças reais automaticamente.
- Revisar privacidade de logs e alerta de divergências. Não tratar a amostra diagnóstica como conciliação financeira completa.

## Publicação controlada do Worker
O workflow manual exige a branch main, o SHA completo da revisão e a confirmação PUBLICAR. Valida sintaxe, testes isolados e bundle antes do job de deploy, serializado e associado ao ambiente worker-production. Configure esse ambiente no GitHub com restrição a main e revisores obrigatórios, quando disponíveis; a declaração no YAML sozinha não habilita essas proteções. Prefira secrets de deploy no ambiente, separados do token de auditoria. Não execute o workflow enquanto os bloqueios acima permanecerem. O Pages continua publicando automaticamente após merge em main. Nenhum deploy ou migração remota faz parte dos testes.

## Configuração de staging
Após criar um D1 vazio e exclusivo chamado nowfind-db-staging na Cloudflare, execute na pasta api `node scripts/staging-config.mjs UUID_DO_D1_STAGING`. O gerador rejeita o ID de produção e IDs sintéticos, e não sobrescreve arquivo existente. Confirme no painel que o UUID pertence ao banco exclusivo. Não versionar wrangler.staging.generated.json. O arquivo gerado não inclui IA, cron, domínio de produção ou secrets. Antes de qualquer publicação, aplique apenas o esquema sanitizado sem dados de usuários, confira os bindings e teste localmente. Configure credenciais Sandbox e webhook exclusivos somente após estas verificações. A configuração por si só não provisiona recursos, não autentica a conta Cloudflare e não comprova isolamento remoto. O frontend publicado não deve ser usado para testes de staging.

## Eventos tardios e migração 0004
Aplicar 0004_pagamentos_periodo.sql antes do deploy da versão que depende das novas colunas, primeiro em staging. A migração adiciona duas colunas e um índice, sem apagar dados. Pagamentos posteriores registram assinatura e vencimento obtidos do provedor; eventos de estorno/atraso anteriores a pagamento mais recente não alteram o benefício. Registros legados sem identificação de período bloqueiam os efeitos de atraso/estorno até conciliação manual; precisam de revisão antes de habilitar pagamentos em produção. A migração ainda não foi aplicada remotamente. Os testes locais passaram (16/16), sem chamadas externas.

## Concorrência financeira e migração 0005
Aplicar 0005_operacoes_financeiras.sql após 0004 e antes do deploy, primeiro em staging. A tabela registra um bloqueio persistente por usuário, adquirido atomicamente antes de criação, cancelamento ou exclusão. Solicitações concorrentes retornam 409 e não iniciam novas operações remotas. Repetição de contratação pendente do mesmo plano reutiliza a cobrança existente. Uma falha remota ou local de resultado incerto mantém o bloqueio, inclusive em alguns erros confirmados: não expira nem deve ser removido automaticamente. Antes de liberação manual, confirmar no Asaas o cliente, as assinaturas e cobranças e reconciliar o D1, documentando a resolução. Não remover por idade do bloqueio. Testes locais: 18/18, incluindo D1 real local e Asaas simulado. Nenhuma migração remota ou cobrança executada nesta etapa. Ainda pendente validar o fluxo financeiro real no Sandbox isolado.

## Homologação em 11/12/2026
As migrações 0004 e 0005 foram aplicadas exclusivamente no nowfind-db-staging pelo console Cloudflare e confirmadas no sqlite_schema. O token de deploy existente não tem autorização D1 direta (7403); não foram ampliadas permissões. O Worker de staging verifica o esquema através de consultas LIMIT 0 e bloqueia rotas se faltar estrutura. Execução 48864457855: 18/18 testes, bundle, publicação exclusiva de staging e smoke autenticado aprovados. Versão de staging 2c280b7e-5f7b-484c-87e6-3a62b0bbf028. Nenhum acesso a serviços financeiros reais ou D1 de produção. Permanece pendente validar Asaas Sandbox isolado antes da transição de produção.
