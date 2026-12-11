# NowFind 2 | Painéis executivos orientados a decisões

Direção de produto: responder como estamos, se o plano é viável, o que trava a execução e quais decisões são necessárias. Gráficos locais, sem consumo de IA, sem coletar informações pessoais adicionais e sem biblioteca externa. Complementa a especificação de produto. Esta entrega não altera D1, permissões, assinaturas ou produção.

## Entrega inicial (projetos)
- Cards de KPI: proporção de tarefas realizadas/validadas, validadas separadamente, atrasadas, sem prazo e sem responsável. Conclusão é contagem de tarefas, não percentual físico ponderado. Sem denominador, exibir indisponível, não inventar zero.
- Bullet chart: quantidade dos vencimentos até hoje que já está concluída, referência operacional 100%. Não equivale a cumprir a data originalmente planejada. Substitui o donut no painel principal; detalhes antigos permanecem acessíveis.
- Barras horizontais empilhadas por status: total, segmento de atraso e quantidade; conclusão numérica no título; não ranquear pessoas por desempenho.
- Burn-up e burn-down existentes: manter escopo das tarefas atuais e estados ao longo do tempo, corrigir efeito de reaberturas, esclarecer limitações do histórico, linha ideal pelo prazo atual não é baseline. Suprimir previsão quando a base é parcialmente estimada.
- Fluxo cumulativo existente: status por período e nota explícita de limitações. Histórico anterior pode ser estimado e tarefas excluídas não aparecem.
- Tempo de ciclo: apenas tarefas com transições de início e conclusão registradas, não reconstruídas; amostra mínima de cinco.
- Timeline enxuta: até oito marcos mais próximos da data atual, linha hoje, data e status por cor e texto; lista de todos os marcos, com abertura da tarefa.
- Próximas ações: tratamento de atrasos, revisão de prazos/atribuições e marcos atrasados, com acesso direto às três tarefas atrasadas mais antigas. Sem execução automática.
- Cards responsivos, compatíveis com tokens de tema claro/escuro; texto e acessibilidade de teclado. Reservar alertas para desvios; não depender exclusivamente de cor.

## Backlog de maturidade dos dados
| Gráfico | Condição para implementar corretamente |
| --- | --- |
| Sparklines e variação de KPIs | Snapshots por data com escopo e versão, inclusive exclusões; não reconstituir histórico sem evidência. Comparar períodos equivalentes. |
| Curva S planejado × realizado | Baseline aprovada e versionada, curva planejada por período, pesos ou esforço explícitos e realização factual. Mudanças autorizadas anotadas na curva. |
| SPI e CPI | EVM: SPI=EV/PV, CPI=EV/AC, na mesma data de corte, unidades monetárias coerentes e denominadores positivos. EV baseado em critérios explícitos de valor agregado. Sem valores de PV, EV/AC, indisponível. Não usar contagem simples de tarefas como EVM. |
| Waterfall de custo | Orçamento original, alterações aprovadas, custo real e estimativa para terminar; reconciliar soma de desvios com previsão final, distinguir realizado e estimado. |
| Matriz de riscos | Reaproveitar diagnóstico existente (não misturar registros de escopos distintos); risco ativo/encerrado, probabilidade/impacto calibrados, responsável, ação, risco residual. Exibir evidência e lacuna. |
| Barras por área/frente | Campo de agrupamento explícito, consistente no escopo; não inferir área pelo nome do responsável. |
| Heatmap de alocação | Horas de capacidade declarada e estimativa planejada por pessoa/semana, férias/ausências informadas voluntariamente quando necessárias; não inferir ociosidade por quantidade de tarefas ou atividade de chat. Restringir acesso a gestores autorizados. |
| Portfólio (quadrantes SPI×CPI e tabela) | Projetos autorizados, métricas comparáveis na mesma data e padrão EVM; tamanho da bolha com unidade definida, valores ausentes fora da dispersão e indicados na tabela. |
| Aprendizado de projetos | Baseline, realizado, alterações e lições aprovadas, versões; guardar no Conhecimento com permissões de projeto. |

## Critérios transversais
Títulos com conclusão suportada, períodos/denominadores/unidades, linha de meta ou referência explícita, dados ausentes sinalizados, exemplos somente no preview sintético. Nada de gráficos 3D, arco velocímetro ou excesso de cores. Não rotular atraso como falha individual. A previsão e os riscos são hipóteses, não garantias nem classificação automatizada de trabalhadores.

Testes: `node build.mjs`, `node --check app.js`, `node --test tests/*.test.mjs`. Métricas puras testadas isoladamente, sem chamadas externas; teste visual da interface ainda necessário.
