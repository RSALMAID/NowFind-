# NowFind 2 — identidade oficial e proposta de IA

## Identidade
- Marca escolhida: terminal azul (#3B82F6), cursor ciano (#22D3EE), interior azul-escuro (#111B2F).
- SVG mestre: assets/brand/nowfind-logo.svg; ícone instalável e PNGs derivados. Marca fixa, independente do tema claro/escuro ou da cor de destaque.
- Os três SVGs animados fornecidos pelo proprietário são usados para representar disponibilidade, processamento e resposta da IA. Versões estáticas respeitam prefers-reduced-motion.
- Não confundir a marca com o assistente: o terminal identifica o produto, o robô identifica a IA.

## Onde usar IA (proposta para validação de produto)
| Prioridade | Função | Decisão proposta |
|---|---|---|
| 1 | Captura de texto/áudio/documentos e extração de tarefas, prazos e marcos | Manter; prévia antes de gravar |
| 1 | Assistente contextual para organizar agenda, tarefas e projetos | Manter; mostrar ações propostas, confirmação para efeitos relevantes |
| 1 | Dividir uma tarefa complexa em etapas e sugerir próximos passos | Manter; sugestões editáveis |
| 1 | Busca semântica nas notas e biblioteca, com referência à fonte | Manter sob solicitação; contexto mínimo |
| 2 | Resumo de projeto e diagnóstico de riscos | Desenvolver com evidências, hipóteses explícitas, nunca como decisão automática |
| 2 | Revisão de texto | Opcional e explícita, preservar original |
| 3 | Busca web externa | Somente quando solicitada, com indicação da fonte e revisão de privacidade |
| Sem IA | Calendário, filtros, listas, progresso, prazos, alertas programados, cobrança e permissões | Regras determinísticas, previsíveis, auditáveis |

Evitar chamadas automáticas a cada tela ou atualização. Não enviar dados pessoais desnecessários. Mostrar o que será alterado antes de executar ações relevantes; manter controle humano. Medir latência, custo e qualidade por recurso, respeitar cotas e tratamento de falhas. A integração visual não altera a API, os modelos, as cotas, as integrações ou o D1. As decisões funcionais acima são uma proposta, não funcionalidades novas implementadas.
