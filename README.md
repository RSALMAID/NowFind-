# NowFind
Organize ideias, decisões, projetos e ações com inteligência.

## Como o código está organizado

O código-fonte fica em `src/`, dividido por assunto. Os arquivos `app.js` e `app.css`
são **gerados** a partir dele e é isso que o site publica.

```
src/js/NNN-assunto.js   pedaços do app, na ordem em que rodam (o número manda)
src/css/NNN-assunto.css pedaços do estilo, na mesma lógica
build.mjs               junta tudo em app.js e app.css
```

Principais pedaços do núcleo:
- `002-nucleo-estado-e-utilidades.js` — dados, funções de apoio, banco local
- `003-nucleo-conta-e-login.js` — cadastro, login, sessão
- `042-nucleo-sync-dados.js` — sincronização com a nuvem

Os blocos `ajustes-NN` são recursos que cada um roda isolado em sua própria função.

## Para mexer

1. Edite os arquivos em `src/`.
2. Rode `node build.mjs` (só precisa do Node, sem instalar nada).
3. Envie para o GitHub **junto com** `app.js`, `app.css` e `index.html`, que o build atualiza.

Não edite `app.js` e `app.css` à mão: a próxima compilação apaga as mudanças.
