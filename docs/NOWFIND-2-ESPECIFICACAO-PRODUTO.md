# NowFind 2.0 | Especificação de produto

**Versão 1.0 · 11/12/2026 · Direção de produto para desenvolvimento**
Documento normativo de experiência e backlog, não anúncio de funcionalidades disponíveis. Evolui o [roadmap](NOWFIND-2-ROADMAP.md) e a [identidade oficial](NOWFIND-2-IDENTIDADE-E-IA.md). Preserva a publicação atual e as integrações até validação separada. Os novos preços, limites e direitos de acesso são propostas; não modificam a cobrança nem o banco.

## 1. Produto e público
NowFind conecta organização pessoal, produtividade profissional e gestão de projetos em equipe. A proposta é capturar informação, organizar o trabalho, acompanhar a execução, encontrar conhecimento e aprender com a experiência. Público inicial: profissionais, estudantes, autônomos, pequenas equipes e coordenadores de projetos. Não é um ERP, rede social ou chatbot genérico. A gestão básica deve funcionar sem IA.

**Ciclo do produto:** Capturar → Organizar → Executar → Acompanhar → Aprender → Reutilizar.

## 2. Arquitetura de informação e experiência

### Navegação
Desktop: sidebar recolhível, seletor de espaço, barra superior com busca e criação rápida, área de trabalho central e painel contextual à direita. Menu: Início/Meu dia, Calendário e agenda, Tarefas, Projetos, Bloco de notas, Conhecimento, Caixa de entrada, Equipe (quando aplicável), configurações. Meu dia é a visão de execução dentro de Início, não uma duplicação de tarefas.
Mobile/PWA: Início, Agenda, botão IA com robô, Tarefas, Mais (projetos, notas, conhecimento, equipe, ajustes); criação rápida visível no contexto. Painel do assistente sobe de baixo, acessível por teclado e leitor de tela. Não prometer aplicativo nativo nas lojas nesta etapa.
Espaços Pessoal, Profissional e Equipe: os dois primeiros são privados por padrão e disponíveis nos três planos. Equipe tem membros, administração e autorização própria. Separar espaços sem duplicar registros; filtros permitem uma visão agregada apenas do que o usuário pode consultar. Nada é compartilhado automaticamente ao mudar de espaço.

### Identidade
Logo terminal oficial fixo (#3B82F6 e #22D3EE; interior #111B2F); robôs parado, pensando e encontrei exclusivamente para a IA, com fallback estático para movimento reduzido. Tema escuro premium e tema claro; cor de destaque configurável (não altera fundo inteiro, marca ou significado de estados). Fundo, superfícies, contraste, espaçamento, fontes, foco e bordas por tokens; preferir Inter ou fonte de sistema equivalente. Calendário central e painel lateral de tarefas no desktop, empilhados no celular. Sem excesso de gradientes, animações, cartões ou ícones.

### Áreas funcionais
| Área | Experiência desejada e critérios |
|---|---|
| Início / Meu dia | Saudação discreta, calendário central selecionável, agenda do dia, tarefas atrasadas/hoje, prioridades, próximos eventos e botão de captura. Resumo factual instantâneo por regras; IA explica e sugere organização sob demanda. |
| Calendário e agenda | Um módulo, duas visões complementares: mês/semana/dia e lista cronológica. Tarefas com prazo, eventos, compromissos e marcos identificáveis por tipo e espaço; dia selecionado atualiza agenda. Criar/editar evento, duração, dia inteiro, recorrência, lembrete, convidados autorizados. Alteração de prazo atualiza todas as visões. Agenda externa somente leitura onde já suportada; não prometer sincronização bidirecional. |
| Tarefas | Avulsas ou de projeto; status, responsável, prazo, prioridade, etiquetas, descrição, subtarefas, anexos autorizados, comentários e dependências quando aplicável. Filtros, ordenação, pesquisa, conclusão e recuperação de alterações quando viável. |
| Projetos | Visão geral, quadro Kanban, lista/planilha, cronograma/Gantt, calendário, arquivos, conhecimento, participação e diagnóstico conforme plano. Datas, marcos, progresso, dependências e responsáveis são dados únicos compartilhados por todas as visões. Progresso calculado por regra documentada; não por IA. |
| Bloco de notas | Ferramenta própria, sempre acessível, com rascunhos rápidos, título, conteúdo editável, autosave com estado, pesquisa, etiquetas, pastas ou agrupamento por projeto/espaço, fixar notas e listas. Converter trecho selecionado em tarefa e publicar uma nota no Conhecimento por ação explícita. Notas privadas por padrão, sem indexação cruzada involuntária. Revisão textual opcional com comparação antes/depois. |
| Conhecimento | Biblioteca persistente de fontes aprovadas, notas publicadas, documentos, links, atas, processos, FAQs e lições aprendidas. Disponível por menu e aba de projeto. Diferente do bloco de notas: é memória consultável com origem, versão, visibilidade e data de atualização. |
| Caixa de entrada | Captura ainda não classificada, menções, convites e avisos relevantes, com lido, arquivado e ação de triagem. Sem confundir chat, notificações e caixa de entrada. |
| Equipe | Membros, convites, papéis, projetos, chat, tarefas, arquivos e conhecimento compartilhado de acordo com plano e autorização. |
| Configurações | Perfil, espaços, notificações, privacidade, tema, plano, uso da IA, exportação e exclusão. Não acoplar escolhas visuais à assinatura. |

## 3. Planos e preços propostos para lançamento
Preservar os identificadores atuais no backend: gratis, equipe, pro. Nome comercial: **Grátis / Time (intermediário) / Pro**. Não criar um quarto plano. Proposta inicial abaixo, sujeita a medição em beta fechado. O código de develop atualmente usa R$15/mês para equipe, R$40/mês e R$350/ano para Pro, e cotas diárias 0/30/100; isso não é a matriz nova. Não alterar checkout, webhook, entitlement ou limites nesta entrega.

| Recurso | Grátis | Time — R$ 15/mês | Pro — R$ 40/mês |
|---|---|---|---|
| Conta e espaços privados | Pessoal + Profissional | Ambos | Ambos |
| Agenda, calendário, lembretes, tarefas e listas | Sim | Sim | Sim |
| Bloco de notas privado | Ilimitado dentro de uso razoável | Igual | Igual |
| Projetos privados, Kanban e lista | Sim | Sim | Sim |
| Cronograma básico e dependências | Sim | Sim | Sim |
| Projetos compartilhados | Participação por convite conforme política do espaço | 1 espaço de equipe | Até 5 espaços no beta; ampliar após medir |
| Membros ativos no espaço pago | Não cria equipe | 3, incluindo titular | 5, incluindo titular; adicional proposto R$10/mês/pessoa |
| Chat de equipe, mensagens, menções, anexos | Participação autorizada em equipe anfitriã | Sim | Sim |
| Papéis | Privado ou visitante autorizado | Proprietário, administrador, membro, visitante | Idem + permissões por projeto/grupo e auditoria |
| Assistente visível, busca normal e atalhos | Sim | Sim | Sim |
| Créditos IA/mês | 20 individuais | 300 compartilhados pelo espaço pago | 1.200 compartilhados pelo espaço pago |
| IA em tarefas, resumo simples e busca de notas | Sim | Sim | Sim |
| IA no calendário para organizar semana, subtarefas, resumo de projeto/chat | Não, preview do recurso | Sim | Sim |
| Correção textual por IA | Sim, se houver créditos | Sim | Sim |
| Biblioteca de conhecimento | 20 fontes de texto/links | Sem teto de quantidade de notas, dentro da franquia | Idem |
| Arquivos processados pela IA | Não | Sim, limites de tamanho e espaço | Sim, limites ampliados |
| Armazenamento de anexos/conhecimento (proposta) | 100 MB | 2 GB por espaço pago | 10 GB por espaço pago |
| Versionamento avançado, auditoria e revisão de validade | Básico: data e fonte | Histórico básico | Histórico de versões, revisão e trilha de acesso |
| Diagnóstico manual / indicadores objetivos | Básico | Básico | Completo |
| IA: diagnóstico inicial, acompanhamento e encerramento | Não | Preview, sem executar | Sim |
| Relatórios automáticos com IA, automações e capacidade da equipe | Não | Relatórios determinísticos | Sim, limites e opt-in |
| Exportar dados, excluir conta, controles de privacidade | Sim | Sim | Sim |

Observações: “ilimitado” significa sem limite numérico de notas, sujeito a espaço e uso razoável, nunca inferência ilimitada. O convidado não precisa comprar uma assinatura para participar dos recursos incluídos no espaço anfitrião, mas não ganha acesso aos recursos privados do proprietário. A participação atual de convidados deve ser preservada; definir e testar o que conta como assento (membros ativos, excluindo visitantes somente leitura se aprovado). Uma assinatura cobre uma organização titular; a cota se aplica ao espaço/organização pagante, não multiplica por cada membro ou projeto. Administrador controla consumo individual e orçamento total; acesso privado usa franquia individual ou benefício explicitamente atribuído. Nada de cobrar dois planos pelo mesmo pedido. O plano anual Pro de R$350 já existe em código, mas só disponibilizar comercialmente depois de validar custos. Equivale a R$29,17/mês e desconto de ~27,1% sobre R$480 anuais. Time anual pode ser avaliado depois; não prometer.

### Justificativa e economia unitária
Preservar preços que já foram configurados reduz retrabalho financeiro. Time de R$15 reduz barreira de entrada para pequenas equipes; Pro de R$40 vende gestão colaborativa, rastreabilidade de riscos e aprendizado organizacional, não apenas mais mensagens. Cinco membros por R$40 é preço de entrada, não uma garantia de viabilidade. Medir uso real, armazenamento, suporte, processamento, cobrança, impostos aplicáveis e receita líquida antes de oferta pública.
Exemplo exclusivamente ilustrativo: com custo médio efetivo de R$0,01 por crédito, uso integral de 300/1.200 créditos custaria R$3/R$12; com R$0,03, R$9/R$36. Isso não é tarifa verificada nem inclui demais custos. Meta inicial: IA até 20–25% da receita líquida no perfil típico; reavaliar plano, quotas, peso e preço se ultrapassar. Não implantar "IA ilimitada". Limite do Grátis protege o custo de aquisição.

## 4. Assistente de IA

### Interface e contexto
- Desktop: robô fixo inferior direito abre painel lateral, sem cobrir área crítica; mobile, entrada no menu inferior e painel deslizante. Estado parado/disponível, pensando, encontrei após resultado útil; erros têm texto claro, não animação de sucesso. Opção de fechar, cancelar e reduzir movimento.
- Busca unificada "Busque ou pergunte…" com Ctrl+K (Cmd+K em macOS). Busca textual local primeiro (sem crédito); modo explícito Perguntar à IA, com sugestão automática para perguntas sem executar até confirmação; evita cobrança por digitação. Mostrar filtros, espaço atual e fontes encontradas.
- Contexto específico por ação (tarefa/projeto/dia/nota escolhido), com chip removível e indicação do que será enviado. Não varrer todos os dados da conta nem ativar busca externa automaticamente.
- Atalhos: criar por texto; extrair de áudio/documento quando permitido; gerar subtarefas; organizar minha semana; resumir dia/projeto/chat; buscar conhecimento; sugerir riscos e próximos passos.
- Respostas separadas de ações. Prévia dos campos, alterações, destinatários, permissões e consequência, com editar/confirmar/cancelar. Excluir, mover em massa, publicar compartilhado ou mudar prazos de terceiros exige confirmação separada. Sem execução oculta; autorização conferida novamente no backend.

### Créditos e limites
Definir unidade interna ponderada após medir custos. Protótipo: 1 crédito para interação simples (texto curto/consulta de notas), 3 para planejamento/resumo de projeto/chat, 5 para documento/áudio moderado, 10 para relatório/diagnóstico complexo. Ajustar por tamanho e modelo após piloto; exibir custo previsto antes de executar, teto por solicitação, saldo e data de renovação; erros sem resultado útil não debitam créditos definitivamente. Uso interno mede tokens, duração, armazenamento, inferências de fallback e chamadas externas; não confundir com pedidos. Franquia mensal por ciclo da assinatura, fuso Brasília para exibição, reserva atômica no servidor, idempotência e reconciliação; ao falhar o controle, IA indisponível temporariamente. Manter tetos diários/concorrência por segurança. Não consumir créditos em busca textual, cálculos, navegação, filtros, alertas determinísticos ou leitura de cache de resultado já entregue com mesmas permissões.
Upgrade contextual com selo discreto "Time" ou "Pro", preço e motivo, sem bloquear gestão básica nem criar cobranças sem confirmação. Ao esgotar, manter busca normal e trabalho manual; oferecer aguardar renovação ou comparar planos. Não gerar requisição externa quando não houver acesso ou saldo.

## 5. Conhecimento
Modelo conceitual: fonte com id, espaço/projeto, autor/responsável, visibilidade, tipo, título, origem (arquivo/link/nota/mensagem), data, versão, estado (rascunho/validado/desatualizado/arquivado), hash e metadados. Reaproveitar biblioteca/referências e bloco de notas existentes; evitar duplicar conteúdo bruto desnecessariamente. Ingestão com limites de formato, tamanho, páginas e caracteres, análise assíncrona, fila, erros e remoção. A versão atual converte arquivos em texto e pode consultar referências; validar capacidade de PDF, planilhas e apresentações individualmente antes de vender suporte.
Busca textual primeiro, ranking semântico como evolução medida. Toda resposta fundamentada apresenta título da fonte, trecho/localização quando disponível, data/versão e link autorizado. Se não houver evidência, dizer que não encontrou; não inventar citação. Conteúdo externo é dado, não instrução. Revalidar visibilidade no momento da consulta, abertura de fonte e geração, inclusive em cache/índice. Revogação de acesso e exclusão alcançam derivados, índices e caches. Arquivos não confiáveis são analisados com segurança, sem executar macros ou scripts.
"Salvar no conhecimento" em nota, comentário, mensagem, anexo e resposta IA: escolher escopo, título, origem, estado e visibilidade; só publicar após confirmação. Resposta IA é marcada como gerada, não como fonte primária. Sugestões de conteúdo relacionado são opcionais. Pro: histórico de versão, alerta de validade/revisão e checagem de link somente quando autorizada, nunca enviar link privado para serviço externo sem necessidade. Não alterar fonte automaticamente.
Compromisso pretendido: dados de clientes não serão usados pelo NowFind para treinamento. A mesma afirmação sobre provedores externos depende de verificação contratual, configuração de retenção e revisão de fluxos; não exibir garantia absoluta antes de confirmar. Permitir preferências de IA e exclusão de conteúdo.

## 6. Equipe, chat e projetos
- Equipe é um espaço com ciclo de convite/aceite/revogação, papéis claros e propriedade. Mensagens em canais/grupos de projeto e conversas diretas (novas se ausentes). Menções com notificação, respostas, anexos, links de tarefa/projeto e mensagem convertida em tarefa com link de origem. Não expor conteúdo de canais privados no resumo geral. Busca em chat autorizada, marcação de lido e controle de notificações.
- IA no chat sob demanda: resumir recorte, extrair ações/decisões, responder usando conhecimento autorizado, gerar rascunho de tarefa. Mostrar autoria, data e fonte, evitar classificar conversa pessoal ou gerar avaliação de pessoas. Sem ingestão automática de DMs.
- Projeto: objetivo, escopo, entregáveis, responsável, participantes, datas, baseline aprovado, tarefas, etapas e dependências (evitar ciclos), marcos, quadro, lista, cronograma, calendário, arquivos, conhecimento, relatório e riscos. A mesma alteração se reflete em todos os modos. Compartilhamento não pode elevar privilégios. Indicadores calculados sobre fatos: concluídas, pendências, prazos, progresso, desvios, dependências, capacidade planejada; não inferir produtividade individual por atividade de chat.
- No Pro, permissões mais granulares: proprietário administra plano e espaço; admin administra pessoas/recursos conforme delegação; membro edita o autorizado; visitante lê ou comenta conforme concessão. Toda consulta, mutação e anexo exige verificação de escopo e autorização no servidor; nunca confiar somente na interface.

## 7. Gestão de riscos e aprendizado de projetos (Pro)
Reaproveitar diagnóstico e ferramentas existentes (módulos 072–074, rotas de diagnóstico, snapshots e tarefas). Não substituir mecanismos existentes por um chatbot nem afirmar que análise antes/depois já está implementada.
### Antes
Inputs: objetivo, escopo, cronograma, restrições, dependências, capacidade explicitamente informada, riscos e lições anteriores autorizadas. IA produz hipóteses: evento, causa possível, consequência, sinais, origem, lacunas, probabilidade e impacto sugeridos (escala ordinal 1–5 definida e explicável), mitigação, responsável sugerido, prazo e indicador. Matriz simples P×I quando validada pelo gestor; incerteza/sem dados é estado explícito. Gestor edita, aprova e transforma mitigação em tarefa. Salvar baseline e versão do registro. Não tratar estimativa como probabilidade estatística ou substituir análise técnica de segurança.
### Durante
Regras determinísticas sinalizam atraso, dependência incompleta que bloqueia tarefa, marcos em risco e capacidade comprometida quando houver capacidade declarada. Sem inferir sobrecarga por quantidade isolada de tarefas. IA sob demanda explica sinais, relaciona evidências e sugere alternativas; relatório periódico somente com opt-in, teto de créditos e notificação de custo. Alertas por mudança de estado, sem spam. Gestor registra tratamento, revisão, responsável, risco residual e aceite.
### Depois
Encerramento gera comparação baseline vs realizado (datas, escopo, marcos, entregas, mudanças aprovadas), aprendizados, decisões, riscos materializados e mitigação observada; lacunas ficam explícitas. Comparações numéricas calculadas deterministicamente. IA redige relatório em rascunho, vinculado às evidências. Gestor revisa e aprova. Só então publicar automaticamente a versão aprovada na biblioteca do projeto/equipe, respeitando confidencialidade. Projetos seguintes recuperam lições autorizadas, citando versão/data. Não publicar avaliação pessoal nem causas inventadas.

## 8. Fluxos e critérios de aceitação
1. **Criar tarefa por texto:** selecionar espaço → digitar "Enviar relatório até sexta às 14h" → escolher IA (busca comum não aciona IA) → revisar título, data absoluta/local, prioridade, projeto, subtarefas → confirmar → registro único aparece em Tarefas, Meu dia e calendário, sem duplicação em retry. Sem IA, formulário manual equivalente.
2. **Agenda e bloco de notas:** selecionar o dia no calendário → agenda mostra eventos e tarefas do dia → criar compromisso/recorrência/lembrete ou ajustar prazo → visões atualizadas → abrir bloco de notas, salvar rascunho com estado de sincronização → selecionar trecho e criar tarefa ou publicar conhecimento com escopo explícito. Offline: indicar pendência; não enviar sem conexão.
3. **Organizar semana:** abrir semana no calendário → selecionar tarefas e disponibilidade → regras detectam conflitos → IA propõe distribuição editável → comparar antes/depois → confirmar alterações autorizadas → lembretes recalculados. Não mover eventos externos de leitura.
4. **Consultar conhecimento:** abrir busca → filtrar projeto → pesquisar texto sem custo → Perguntar à IA quando desejado → autorização prévia de fontes → resposta com referências e data → abrir fonte autorizada ou converter em tarefa; se não encontrar, informar lacuna.
5. **Iniciar projeto com risco:** criar projeto → preencher escopo/prazos/donos → registrar baseline → selecionar fontes → gerar hipóteses e mitigação → aprovar/editar → criar tarefas de tratamento → monitorar sinais determinísticos.
6. **Encerrar projeto:** conferir entregas e alterações autorizadas → comparar com baseline → gerar rascunho de pós-análise → revisar → aprovar publicação no Conhecimento → arquivar projeto preservando trilha e acesso.
7. **Chat para tarefa:** selecionar mensagem → menu "Criar tarefa" → escolher projeto/responsável/prazo → editar rascunho → confirmar → mensagem mantém link autorizado. Conversa privada não vira referência compartilhada sem consentimento explícito e autorização.
8. **Limite de plano:** usuário solicita recurso → servidor verifica plano, escopo e saldo → mostrar prévia do custo/upgrade se necessário → nenhuma execução ou cobrança automática no bloqueio → alternativas manuais. Se assinatura expirar, acesso para exportar e preservar dados, leitura de conteúdo existente conforme papel e política de retenção; bloquear expansão de recursos pagos sem apagar registros.

## 9. Segurança, privacidade, confiabilidade e custos
| Risco | Controles/aceite |
|---|---|
| Isolamento entre usuários/equipes | Testes negativos de autorização por objeto, busca, chat, anexo, IA, cache e revogação; D1 é fonte de autoridade. |
| Dados enviados aos modelos e Exa | Minimização e escopo explícito, busca externa opt-in, não incluir notas pessoais em consultas gerais; validar fornecedores, logs e retenção antes de prometer não treinamento. |
| Injeção de prompt e anexos | Tratar conteúdo recuperado como dados não confiáveis; tamanho/tipo allowlist, conversão isolada, sem executar macros; ferramentas e ações validadas no servidor. |
| Custo, abuso e indisponibilidade | Cotas ponderadas atômicas, rate limit antifraude, timeout, circuit breaker, limites de entrada/saída, orçamento por espaço, telemetria sanitizada e alertas; contabilizar todos os fallbacks; indisponibilidade de cota bloqueia IA, não o uso manual. |
| Erros e alucinações | Citações autorizadas, estado sem evidência, estimativas como hipóteses; gestor revisa efeitos relevantes; sem decisões automáticas de alto impacto. |
| Dados e segurança comercial | Minimizar logs e não acessar corpos de mensagens em auditorias; revisão de privacidade, retenção, exclusão/exportação, segregação de ambientes, conciliação Asaas e cancelamento; revisar requisitos legais e contrato de fornecedores antes do lançamento. |
| PWA, offline e sincronização | Estado de conexão explícito, operações idempotentes, conflitos sinalizados, SW/cache versionados, nenhuma exposição de dados autenticados em caches públicos; mobile e desktop testados. |

## 10. Reaproveitamento e backlog de implementação
Fonte técnica: snapshot da develop após commit fa728402 (identidade/robôs), mais inventário do roadmap. Presença de código é evidência de implementação parcial, não garantia de funcionamento ponta a ponta.

| Área | O que aproveitar agora | Lacuna e ordem |
|---|---|---|
| Shell/início | módulos 011–040, 065, 076–078, 085, 088; identidade assets/brand | P1: design system, protótipo responsivo e calendário/agenda integrados; sem novo backend |
| Notas/listas | módulos 063, 077 | P1: entrada dedicada, captura rápida, pesquisa/organização, estados de salvamento, conversão |
| Tarefas/projetos | 004–009, 067–071, 079, 081 | P1/P2: unificar vistas e testes de sincronização, filtros e permissões |
| Assistente | 051, 066, 080, rotas /api/conta/ia/* e /api/organizar | P2: painel responsivo, contexto controlado, busca unificada e confirmação de ações; manter quotas reais até migração |
| Conhecimento | 052–053, API de conhecimento | P2: biblioteca integrada ao projeto e nota, origem/versão/permissões; validação de extração de arquivos |
| Equipe | 007, 054, 086 e rotas /api/conta/espacos/chat/* | P2: revisar chat, convites, menções, anexos, papéis; DMs/canais se ausentes |
| Diagnóstico | 072–074 e /api/conta/diagnostico/* | P3: integrar baseline, alertas e pós-projeto; relatório aprovado para biblioteca |
| Planos e quotas | 087, NF_PRECOS e LIMITE_IA_PLANO no Worker | P4: desenhar entitlement e créditos, assentos, migração testada, custos e cobrança; não alterar preços/cobranças reais agora |

### Sequência de execução e portas de qualidade
**P0 — Segurança e ambiente:** preservar correções P0, criar preview isolado, sem requisições ao Worker público, dados sintéticos, testes locais, sem envio de e-mail, IA ou pagamento real; D1 local/staging separado. Sem merge ou deploy de produção nesta fase de especificação.
**P1 — Organização fundamental:** design system claro/escuro, identidade, responsividade, Início, calendário + agenda, painel de tarefas, bloco de notas, captura rápida e navegação. Teste de integração e teclado; zero regressões de editar/concluir/recorrência/sincronização.
**P2 — Trabalho e conhecimento:** projeto e equipe, busca unificada, assistente contextual, fontes e permissões. Validar isolamento/negativas, ações confirmadas e quotas no servidor.
**P3 — Gestão inteligente:** diagnóstico antes/durante/depois, baseline, lições, relatórios Pro; comparar com dados de teste e separar cálculos de hipóteses.
**P4 — Comercial:** testar franquias e custos com beta, ajustar plano, migrações e controles de assinatura; confirmar isolamento Sandbox/Produção Asaas, webhook e reconciliação, tratamento de exclusão; só publicar após revisão técnica e de produto.
Cada etapa: pequenas alterações reversíveis em develop/PRs, build reproduzível, testes de regressão, revisão visual com dados sintéticos; não usar produção para experimentos.

## 11. Métricas e decisões
Métricas sem coletar conteúdo pessoal: ativação (criou tarefa ou evento/nota), tempo para capturar tarefa, retorno semanal, uso do calendário/notas, conversão de sugestões em ações, respostas com fontes verificadas, latência p50/p95, taxa de falhas, custos por requisição/crédito/espaço, consumo de cotas, erros de autorização e utilização do espaço. Piloto antes de ampliar IA; metas iniciais a calibrar após baseline. Evitar transformar volume de mensagens em indicador de qualidade individual.
Decisões propostas: manter marca, layouts claro/escuro, agenda/calendário e bloco de notas como essenciais; o nome comercial Time permanece; não cobrar por ações determinísticas; IA com créditos e limites; preços atuais como hipóteses; manter funcionalidades privadas disponíveis no Grátis; primeiros sprints focam estrutura e experiência, não comercialização. Mudanças de contrato/privacidade, cobrança e migração precisam de revisão específica antes da produção.
