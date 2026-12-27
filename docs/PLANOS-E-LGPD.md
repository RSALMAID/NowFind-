# NowFind: planos, cobrança e LGPD (publicando como pessoa física)

Este documento é um guia prático, não é parecer jurídico nem contábil.

## 1. Planos definidos

| Recurso | Grátis | Time (R$ 15/mês) | Pro (R$ 40/mês ou R$ 350/ano) |
|---|---|---|---|
| Tarefas, projetos, notas, agenda, sincronização | sim | sim | sim |
| Exportar dados e excluir conta | sim (sempre, por lei) | sim | sim |
| Assistente de IA | não | limitada (sugestão: 30 pedidos/dia) | ampliada (sugestão: 100 pedidos/dia, com áudio e arquivos) |
| Study: cartões de revisão, simulado, plano e aviso de prova, notas e faltas (27/12/2026) | sim | sim | sim |
| Study: perguntas e lista de assuntos criadas com IA, tutor que conversa | 3 amostras de perguntas por conta, no total | na cota diária | na cota diária |
| Espaços compartilhados | não | 1 equipe | equipes ilimitadas |
| Lembretes no celular e agenda externa | a definir | sim | sim |
| Linha do tempo e diagnóstico completos, anexos no chat | não | não | sim |

O plano anual do Pro (R$ 350) equivale a R$ 29,17 por mês e economiza R$ 130 por ano em relação a pagar 12 meses de R$ 40.

Decisões ainda em aberto: os limites diários de IA (30 e 100 são sugestões, o código atual usa 100 para todos), se push e agenda externa ficam no Grátis, e se haverá teste grátis.

Como está no código (Worker): cada conta tem a coluna `plano` em `usuarios` (`gratis`, `equipe`, `pro`). A IA tem cota diária por plano (Grátis 0, Equipe 30, Pro 100). Espaços e projetos compartilhados: Grátis 0, Equipe 1 (contando espaços e projetos avulsos juntos), Pro ilimitado. Quem é convidado para um espaço de outra pessoa pode participar mesmo no Grátis. Contas já existentes viram Pro pela migração `0002`; contas novas começam no Grátis.

Enquanto a cobrança não existe, o plano de uma conta é trocado à mão no banco:
`npx wrangler d1 execute NOME_DO_BANCO --remote --command "UPDATE usuarios SET plano='equipe' WHERE email='pessoa@email.com'"`

Ordem para publicar: primeiro rodar a migração `api/migrations/0002_plano_do_usuario.sql`, depois fazer o deploy do Worker.

## 2. Como cobrar sem CNPJ

Duas rotas, nesta ordem de recomendação:

1. **Mercado inicial (beta fechado, grátis)**: publique 100% grátis por 1 a 3 meses. Mede custo, valida uso e evita obrigações de venda enquanto não cobra.
2. **Cobrar como pessoa física**: Stripe aceita Pessoa Física com CPF e conta bancária no mesmo nome. O Stripe não emite nota fiscal; a parte fiscal (carnê-leão/IR e eventual nota de serviço da sua prefeitura) é sua. Alternativa: um Merchant of Record (Paddle, Lemon Squeezy, Dodo Payments), que vende em nome próprio e cuida dos impostos de venda por uma taxa maior (cerca de 5% + US$ 0,50 por venda).
3. Quando a renda do app crescer, abrir um MEI ou outro CNPJ costuma compensar; a troca de pessoa física para CNPJ deve ser planejada, pois no Stripe o tipo de entidade não muda depois da verificação.

Antes de cobrar, converse 1 vez com um contador (consulta rápida, não é advogado): é ele quem diz como declarar a receita. Isso não é obrigatório para publicar grátis.

## 3. LGPD sem advogado: o que já está feito e o que falta

Já feito no código/páginas:
- Política de Privacidade e Termos com bases legais, fornecedores, transferência internacional, retenção e canal de contato.
- Aceite dos termos e confirmação de 18+ no cadastro, com data guardada.
- Exportar os dados e excluir a conta, incluindo todas as tabelas (agenda, push, eventos, diagnósticos, etc.).
- Redefinição de senha por e-mail com link de 1 hora, guardado em hash, que encerra as outras sessões.
- Limites de tentativas de login, cadastro e pedidos de redefinição.

Falta você fazer (nenhum precisa de advogado):
1. Preencher `contato.js` (nome completo, e-mail de contato, cidade). Sem isso as páginas legais mostram um aviso vermelho.
2. Criar o e-mail de contato (ex.: contato@nowfind.dev com Cloudflare Email Routing, que é gratuito) e responder pedidos de titulares em até 15 dias.
3. Agente de pequeno porte: a Resolução CD/ANPD nº 2/2022 inclui pessoas naturais que tratam dados com fins econômicos; você fica dispensado de nomear encarregado, mas deve manter um canal de contato (já está na política). Guarde por escrito 1 página dizendo que o app é de pequeno porte, para poder comprovar se perguntarem.
4. Registro de incidente: se houver vazamento com risco relevante, comunicar a ANPD e os usuários em 3 dias úteis (agentes de pequeno porte têm prazo em dobro) e guardar o registro por 5 anos. Guarde um arquivo "incidentes.md" mesmo que vazio.
5. Antes de cobrar: preencher `cpf` e `endereco` em `contato.js` (Decreto 7.962/2013 exige identificar o fornecedor com nome, CPF ou CNPJ e endereço físico e eletrônico). Isso exibe seu CPF e endereço no site: avalie usar um endereço comercial ou caixa postal se não quiser expor o residencial.
6. Não colocar dados sensíveis em campos livres que você mesmo lê. Se precisar abrir o banco para suporte, faça só com pedido do usuário.

## 4. Passos para publicar a parte nova (ordem importa)

1. Mesclar o site (branch refactor/fonte-modular) em `main`. O site novo envia o campo `aceite`, que o Worker antigo ignora.
2. Criar conta no Resend (plano grátis: 3.000 e-mails/mês, 100 por dia), verificar o domínio nowfind.dev no DNS da Cloudflare e criar uma chave de API.
3. No Worker: `npx wrangler secret put RESEND_API_KEY`; opcionalmente `EMAIL_REMETENTE` (ex.: `NowFind <nao-responda@nowfind.dev>`), `EMAIL_CONTATO` e `URL_SITE`.
4. Rodar a migração: `npx wrangler d1 execute NOME_DO_BANCO --remote --file=api/migrations/0001_redefinicao_e_aceites.sql`.
5. Fazer o deploy do Worker (workflow manual no GitHub). Só depois o cadastro passa a exigir o aceite.
