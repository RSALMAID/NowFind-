# Conectar minha IA (Muse) ao NowFind

Disponível no plano **Pro**. A IA é a sua: o NowFind não cobra nada a mais.

## Como conectar
1. No NowFind, abra **Configurações → Conta → Conectar minha IA**.
2. Toque em **Gerar acesso para o Muse**.
3. Toque em **Copiar instruções para o Muse**. A chave aparece só uma vez.
4. Abra o Muse, cole as instruções no chat e envie. Ele cria o conector e pede a sua aprovação.

## O que dá para pedir
- "Quais tarefas estão atrasadas no meu NowFind?"
- "Cria a tarefa dentista sexta 9h30 no meu NowFind."
- "Marca como feita a tarefa pagar conta."
- "Quais projetos eu tenho no NowFind?"

## Segurança
- A chave dá acesso só às suas tarefas e projetos. Não compartilhe.
- A IA não apaga nada: ela lista, cria e conclui tarefas.
- Em **Conectar minha IA** você vê o que a IA fez e pode **Revogar** o acesso a qualquer momento.
- A Meta não revisa conectores personalizados. Se algo parecer estranho, revogue.
- Se o plano Pro acabar, a conexão para de funcionar até você voltar ao Pro.

## Para quem desenvolve
- Servidor MCP (Streamable HTTP, sem sessão): `POST https://nowfind-ia.raul-almeida-siqueira.workers.dev/mcp`
- Autenticação: `Authorization: Bearer nf_...` (token pessoal, guardado em hash, revogável).
- Ferramentas: `list_tasks`, `create_task`, `complete_task`, `list_projects`.
- Limite: 60 pedidos por minuto por acesso. Código: `api/src/muse.js`; testes: `api/tests/muse.test.mjs`.
