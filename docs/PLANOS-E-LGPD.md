# NowFind: planos, cobrança e LGPD (publicando como pessoa física)

Este documento é um guia prático, não é parecer jurídico nem contábil.

## 1. O que é grátis e o que é pago (proposta)

A regra: o que roda no aparelho e custa quase nada é grátis; o que gera custo por uso (IA, armazenamento, e-mail, push) ou valor de equipe é pago.

| Recurso | Grátis | Pro (pago) |
|---|---|---|
| Tarefas, projetos, notas, agenda, sincronização entre aparelhos | sim | sim |
| Exportar dados e excluir conta | sim (sempre, por lei) | sim |
| IA (organizar, chat, áudio, arquivos) | 15 pedidos/dia, sem áudio | 100 pedidos/dia, com áudio e arquivos |
| Espaços compartilhados | 1 espaço, até 3 pessoas | ilimitados, até 15 pessoas |
| Anexos no chat | não | sim |
| Lembretes com a tela fechada (push) | não | sim |
| Agenda externa (.ics) e feed no celular | não | sim |
| Diagnóstico de projetos | resumo | completo |

Pontos de decisão que dependem de você: valor do Pro (sugestão para começar: R$ 19/mês ou R$ 190/ano; ajuste depois de medir o custo real da IA), e se haverá teste grátis (sugestão: 14 dias do Pro, sem cartão).

Como encaixar no código: o Worker já tem a cota diária `uso_ia` (`LIMITE_IA_DIA = 100`). Basta uma coluna `plano` em `usuarios` e trocar o limite por `plano === 'pro' ? 100 : 15`. Os outros limites entram nas rotas de espaços, anexos, push e agenda.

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
