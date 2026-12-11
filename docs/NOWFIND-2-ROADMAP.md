# NowFind 2.0 — plano de evolução

Data de início: 11/12/2026. Base de desenvolvimento: PR #1, head `25980d2ec33c98eebe129ec0d2a8c962c308540c`, com CI P0 concluído com sucesso (run 48865830332). A branch develop começa nesse estado, mas isso não equivale a aprovar a publicação do PR.

## Objetivo e limites
- Evoluir a experiência visual e funcionalidades antes de abrir o produto comercialmente.
- Preservar a versão publicada, o cadastro por convite, a identidade e os dados existentes até que a nova versão esteja pronta. O proprietário informou que o acesso ao cadastro é restrito por convite; isso não substitui uma auditoria de autorização.
- Não cancelar a assinatura de teste existente nem redirecionar o webhook Asaas nesta etapa. A publicação atual usa Sandbox; testes financeiros reais ficam adiados e a separação de ambientes permanece obrigatória.
- Não misturar alterações de produto com migrações de produção sem revisão, backup e plano de reversão.

## Inventário inicial
Inventário baseado nos fontes do snapshot do projeto e no README/index da branch; presença de código não comprova funcionamento de todas as jornadas.

| Área | Recursos identificados | Prioridade de evolução |
| --- | --- | --- |
| Aquisição e conta | Landing, cadastro, convite, login, recuperação, conta e privacidade | P1: consistência e acessibilidade |
| Início e Hoje | Calendário, agenda, foco diário, tarefas, eventos, acesso aos espaços | P1: redesign do shell e dashboard |
| Organização | Ambientes pessoal, profissional, compartilhado; tarefas avulsas; listas e notas | P1: arquitetura da informação, captura rápida |
| Projetos | Quadro, lista/planilha, Gantt, dependências, calendário, painel, relatórios | P2: navegação e consistência de dados |
| Colaboração | Time, convidados, responsáveis, conversa, espaços compartilhados | P2: jornadas e estados de permissão |
| Conhecimento e IA | Assistente, chat, biblioteca, organização, diagnóstico de riscos | P2: contexto, transparência, custos e privacidade |
| Mobile/PWA | Layout responsivo, lembretes, agenda externa, service worker | P1: navegação, toque, offline e estados de conexão |
| Comercial | Planos, checkout, pagamento e webhooks | P3: retomar após validar as jornadas fundamentais |

## Diagnóstico técnico
- O código é concatenado em ordem numérica via build.mjs; editar src/js e src/css, nunca os bundles diretamente.
- A cópia histórica contém 89 módulos JS e 26 folhas CSS; os ajustes sucessivos aumentam o risco de precedência e regressões. Fazer refatoração incremental, preservando contratos e comportamento.
- O frontend contém URLs absolutas do Worker público (núcleo de conta e integração IA). **Não usar o frontend atual para testes autenticados em local/develop sem isolamento explícito.** Primeiro criar uma configuração de ambiente única, um preview com dados sintéticos e bloqueio de chamadas de produção. Verificar também SW/cache, armazenamento local e demais URLs externas.
- D1 staging separado do D1 de produção; pagamentos, e-mail e IA externa precisam ser desativados ou simulados durante testes visuais. Não usar dados reais.
- O Pages publica main automaticamente; develop e feature/* não devem disparar deploy de produção.

## Etapas e critérios de aceite
1. Base segura: manter PR #1 separado; registrar testes P0 e pendências de publicação. Preview local com frontend isolado; nenhum fetch para Worker público.
2. Design system: tokens para cor, tipografia, espaçamento, raios, elevação, estados; contraste e foco visível. Tema claro/escuro consistentes. Validar desktop, tablet e celular.
3. Dashboard: manter a estrutura de navegação lateral, calendário principal e painel de tarefas; melhorar hierarquia, estados vazios e atalhos. Primeiro protótipo com dados fictícios, depois integrar ao app.
4. Jornada de tarefas e projetos: criar/editar/concluir tarefas, filtros, calendário e visões compartilhando o mesmo estado. Testes de regressão e acessibilidade.
5. Funcionalidades adicionais: definir backlog após revisar o protótipo, priorizando valor e simplicidade em vez de adicionar ferramentas indiscriminadamente.
6. Beta e lançamento: validação de segurança, dados, fluxos financeiros e recuperação antes de alterar convite ou habilitar pagamento comercial.

## Fluxo de trabalho
- main: versão pública estável.
- develop: próxima versão; incorpora correções P0 sem alterar main.
- feature/*: alterações pequenas, verificáveis e reversíveis, PRs para develop.
- A cada revisão: build reproduzível, sintaxe, testes aplicáveis, verificação visual em dados sintéticos e registro de riscos.
- Antes de publicar: revisar diferenças com main e compatibilidade do D1, confirmar backup protegido e rollback; migrações e deploy não são executados automaticamente no desenvolvimento.

## Primeira entrega
Dashboard com visual premium, inicialmente como protótipo independente sem chamadas externas nem dados reais. Validar layout e navegação antes de implementar a nova interface no produto.
