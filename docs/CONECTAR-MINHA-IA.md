# Conectar o Muse ao NowFind

Disponível nos planos **Time** e **Pro**. Quem pensa é o Muse, na conta da própria pessoa. O NowFind não paga nem cobra IA por isso.

## Como conectar
1. No NowFind (Configurações → Conta → Conectar o Muse) ou no Study (Configurações → Muse), toque em **Copiar pedido para o Muse**.
2. Cole no chat do Muse (app ou muse.ai) e envie.
3. Ele abre uma tela do NowFind. Confira a conta e toque em **Permitir**.

Não há chave para copiar, e a senha nunca é digitada no Muse.

## O que dá para pedir
- "Cria um projeto Reforma da sala no NowFind com as tarefas medir, orçar e pintar."
- "Quais tarefas estão atrasadas no meu NowFind?"
- "Cria a tarefa dentista sexta 9h30 no meu NowFind."
- "Marca como feita a tarefa pagar conta."
- "Quais provas tenho este mês?" e "Marca a P2 de Física para 10/02 às 8h30."
- "Explica fotossíntese com as minhas anotações do Study e guarda o resumo em Biologia."

## O que ele pode e não pode
- Pode: ver tarefas e projetos (Pessoal e Profissional), criar tarefas e projetos, marcar tarefas como feitas.
- Pode, na área pessoal do Study: ver matérias, provas e materiais, criar matérias, marcar provas e guardar anotações.
- Não pode: apagar, ver equipes, grupos de estudo, Library, senha ou pagamentos.

## Como desligar
No mesmo lugar em que conectou, toque em **Desconectar**. Também desliga sozinho quando a senha é
redefinida, quando a conta é excluída ou depois de 90 dias sem uso. Se o plano acabar, as ferramentas param.

## Para quem desenvolve
- Ferramentas (MCP, Streamable HTTP, sem sessão): `POST /mcp` no Worker. Código em `api/src/muse.js` (tarefas e
  projetos) e `api/src/muse-estudos.js` (Study). O texto dos materiais é filtrado e cortado no próprio D1 (`json_each`).
- Permissão (OAuth 2.1, PKCE S256, registro automático): `api/src/permissao.js`. A tela fica em `conectar/`.
  - Descoberta: `/.well-known/oauth-protected-resource/mcp` e `/.well-known/oauth-authorization-server`.
  - `/oauth/register`, `/oauth/authorize`, `/oauth/token`, `/oauth/revoke`.
  - O código de permissão só volta para os endereços do Muse listados em `APPS`. Para liberar outra IA, acrescente o
    aplicativo ali com os endereços exatos de retorno. Se o Muse mudar o dele, o registro é recusado e o endereço
    novo aparece no log do Worker ("endereço de retorno recusado").
  - Acesso vale 8 horas e se renova sozinho; a renovação vale 90 dias a partir do último uso. No banco só há hash.
  - A coluna `conexoes_ia.escopo` guarda o que a pessoa viu na tela. Quem conectou antes do Study fica só com tarefas e
    projetos até conectar de novo.
  - Chaves `nf_` geradas em 27/12/2026, antes da tela "Permitir", valem até a pessoa desconectar ou permitir de novo.
- Teto por pessoa: 60 ações por minuto e 500 por dia (`LIMITE_MINUTO` e `LIMITE_DIA`).
- Custo por ação no D1 (medido): ler, 4 consultas e 1 linha gravada; criar, 6 consultas e 5 linhas gravadas.
- Testes: `node --test api/tests/muse.test.mjs`.
