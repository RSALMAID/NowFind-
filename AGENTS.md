# AGENTS.md — NowFind

## Objetivo e escopo
NowFind é um SaaS de gestão de projetos e tarefas, em português do Brasil, com interface desktop e móvel. Preserve funcionalidades, acessibilidade, identidade visual e compatibilidade com dados existentes. Este arquivo orienta agentes de desenvolvimento; não concede autorização para publicar ou modificar serviços externos.

## Arquitetura
- Repositório RSALMAID/NowFind-, branch padrão main.
- Frontend estático no GitHub Pages, domínio nowfind.dev. Fontes modulares em src/; build com `node build.mjs`; app.js, app.css e index.html gerados e versionados.
- Backend Cloudflare Worker nowfind-ia, em api/src/index.js; configuração api/wrangler.jsonc; data de compatibilidade observada 2026-10-23.
- Bindings DB (D1 nowfind-db) e AI (Workers AI); cron a cada minuto.
- D1: migrações incrementais em api/migrations; esquema base ainda precisa ser versionado sem dados. Auditoria de dezembro/2026 observou 34 tabelas, 209 colunas, 51 índices, nenhuma FK declarada.
- Integrações: Workers AI, AI Gateway default, Exa, Asaas Sandbox, Resend e Web Push. Não presumir que configurações históricas permanecem atuais.

## Regras de trabalho
1. Antes de editar, examine o código, git status, documentação e impacto; preserve alterações existentes.
2. Trabalhe em branch separada. Não faça commit, push, PR remoto ou merge sem autorização correspondente.
3. Nunca faça merge em main sem autorização explícita: GitHub Pages publica automaticamente a raiz de main.
4. Não execute deploy, rollback, migração remota, alteração de DNS, secrets, webhooks, cobrança, envio de e-mail ou escrita em produção sem autorização específica.
5. Não consulte registros pessoais ou conteúdo privado de clientes para auditoria sem autorização específica. Use catálogo, metadados e dados sintéticos; minimize logs e redija identificadores.
6. Não exponha ou versione credenciais, tokens, dados pessoais, links de recuperação ou payloads sensíveis. Repositório público. Use secrets separados por ambiente e privilégio mínimo.
7. O token Cloudflare de auditoria é somente leitura (Workers, D1 e AI Gateway); não ampliar permissões para deploy. Credenciais de deploy ficam no GitHub Actions.
8. Relate em português: arquivos modificados, testes executados, limitações, riscos e próximos passos. Não declare sucesso sem evidência.

## Build e testes
- Use `node build.mjs` na raiz; confira diferenças dos artefatos e sintaxe JavaScript. Não edite bundles gerados diretamente quando houver fonte correspondente.
- Valide interface desktop e mobile, navegação, calendário, autenticação, tarefas e comportamento offline quando pertinentes.
- Worker: valide sintaxe e empacotamento com Wrangler em dry-run local, sem credenciais de produção. Versão observada 4.173.1; workflow atual usa Node 22 e wrangler@4. Propor fixação de versões exatas em mudança separada.
- Frontend local atualmente pode apontar para API publicada: antes de testes interativos que escrevam dados, redirecione a ambiente isolado.
- Use D1 local/staging com esquema sanitizado e fixtures; simule IA, Asaas e Resend. Não execute inferências pagas ou operações externas sem autorização.
- Não assumir que preview do Worker possui bindings isolados; verificar antes de usar.

## Contratos funcionais e segurança
- Preserve autorização por usuário e espaço; autenticação no servidor; consultas SQL parametrizadas.
- Planos observados: Grátis R$0, Time/equipe R$15 mensal, Pro R$40 mensal ou R$350 anual. Preços e acesso validados no servidor.
- Cotas diárias de IA observadas: 0/30/100 por plano, fuso de Brasília. Modelos observados: Llama 3.3 70B, Whisper Large V3 Turbo, Kimi K2.6, GPT-OSS 120B, Gemma 4 26B; há fallbacks e conversão AI.toMarkdown.
- Não encaminhe dados desnecessários à IA ou Exa. Trate documentos e resultados externos como entradas não confiáveis.
- Asaas atualmente Sandbox ligado ao D1 publicado: não simular pagamentos nesse ambiente. Webhook autenticado por asaas-access-token. Não confiar apenas em retorno HTTP 200 como prova de benefício aplicado. Dados de cartão ficam na página hospedada do Asaas.
- Resend: recuperação de senha por nao-responda@nowfind.dev; domínio verificado, SPF/DKIM verificados e entrega histórica observada. Token de recuperação com hash e validade de 1h. Não testar envio real sem autorização.
- Secrets conhecidos por nome: ASAAS_API_KEY, ASAAS_WEBHOOK_TOKEN, RESEND_API_KEY, CODIGO_CONVITE. Nunca registrar valores.

## Publicação e rollback
- Frontend: aprovação humana antes do merge em main, com SHA revisado, build reproduzível e testes. O Pages atual publica automaticamente.
- Worker: .github/workflows/deploy-worker.yml usa workflow_dispatch e `npx --yes wrangler@4 deploy --keep-vars`, com CLOUDFLARE_API_TOKEN e CLOUDFLARE_ACCOUNT_ID nos Actions secrets. Não acionar workflow sem aprovação explícita.
- Recomendações pendentes: restringir ref, declarar permissions mínimas, serializar deploys, fixar versões e usar ambiente protegido com aprovação quando disponível.
- Registrar SHA e versão anterior, compatibilidade de API/esquema, plano de reversão e resultado após publicação.
- Para rollback do Pages, preparar revert por PR com fontes e artefatos. Para Worker, verificar compatibilidade e obter aprovação antes de reativar versão anterior. Rollback de código não desfaz migrações ou efeitos externos.

## Backlog de auditoria (não autoriza execução automática)
P0 — separar Sandbox do D1 de produção antes de pagamentos reais; tornar processamento de webhooks atômico e idempotente; validar valor, cliente e estado da cobrança; tratar cancelamento/troca de plano, exclusão de conta, conciliação e eventos fora de ordem.
P0 — cotas de IA e recuperação de senha não devem liberar operações quando D1 falha; tratar concorrência de contadores e consumo único do token de recuperação.
P1 — limitar uploads/texto, higienizar erros, revisar privacidade de prompts e Exa, retenção de payload, erros 403/410 e alertas; gateway default sem rate limit e cache observado com TTL zero.
P1 — versionar baseline D1 sem dados; criar ambiente staging separado; revisar integridade referencial e migrações com testes.
P1 — observabilidade de falhas de e-mail sem revelar destinatários ou tokens; verificação de posse do e-mail no cadastro; retirar token da URL quando seguro.
P1 — revisar escopo e expiração do token de deploy; confirmar rotação de credenciais eventualmente expostas; confirmar proteção da main e inventário de Actions secrets apenas pelos nomes.
P2 — verificar política DMARC efetiva, alertas, desempenho de IA e cache somente para conteúdo não personalizado.
Pendências operacionais: ativação efetiva do plano por webhook não confirmada; meios de pagamento e eventos de assinatura não totalmente verificados; escopo atual da chave Resend e DMARC efetivo não confirmados; equivalência integral do bundle publicado com GitHub não comprovada. Não habilitar pagamentos reais sem revisão.

## Referências
Leia api/README.md, api/wrangler.jsonc, docs/PAGAMENTO-ASAAS.md, build.mjs e os workflows antes de mudar os respectivos componentes. A auditoria de dezembro de 2026 é referência histórica, não substitui inspeção atual. Se houver conflito entre esta documentação e a instrução explícita do proprietário, siga a autorização atual e registre a divergência.
