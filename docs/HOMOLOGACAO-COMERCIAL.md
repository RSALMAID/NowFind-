# Decisão de lançamento comercial

Manter a venda em espera até concluir as verificações externas. Não registrar dados pessoais, segredos ou cópias de produção neste repositório.

| Frente | Evidência | Critério para liberar |
|---|---|---|
| Asaas | API local com provedor simulado, incluindo duplicidade, renovação, cancelamento e estorno. O staging documentado bloqueia pagamentos. | Em D1 separado com Asaas Sandbox, validar Pix, cartão e boleto, da cobrança ao webhook, incluindo atraso, cancelamento e estorno. Conferir acesso e conciliação. |
| Banco | Restauração SQLite em base separada com registros fictícios, integridade, chaves estrangeiras e comparação de dados. | Exportar D1 real com proteção de acesso, restaurar em destino isolado sem integrações externas, comparar contagens e integridade, medir tempo e eliminar a cópia conforme retenção. |
| Comunicação | Recuperação real entregue no lixo eletrônico do iCloud. Push simulado. | Verificar alinhamento SPF/DKIM nos cabeçalhos. A consulta pública não encontrou DMARC. Iniciar monitoramento com TXT em _dmarc.nowfind.dev, valor `v=DMARC1; p=none`, após conferir o DNS autoritativo. Retestar entrada e push com app fechado. |
| Celulares | Emulação Chromium e WebKit. | Em Android e iOS físicos, instalar PWA, verificar teclado, agenda, retomada offline, sincronização e abertura pelo toque na notificação. |
| IA | Cotas por usuário testadas com concorrência e expiração. | Medir tokens, tentativas adicionais, áudio e gasto por plano no provedor. Definir limite financeiro e alerta antes da venda. |

## Custo de IA em cenário de uso integral

[Tarifas do Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/). Valores em dólares. Para 2.000 tokens de entrada e 500 de saída, multiplicar as tarifas por milhão por 0,002 e 0,0005 respectivamente e somar. Uma chamada por ação, 30 dias, sem cache, franquia ou áudio.

| Modelo | Entrada / saída por milhão | Time (30/dia) | Pro (100/dia) |
|---|---:|---:|---:|
| Kimi K2.6 | 0,95 / 4,00 | 3,51 | 11,70 |
| Llama 3.3 70B FP8 Fast | 0,293 / 2,253 | 1,54 | 5,14 |
| GPT OSS 120B | 0,35 / 0,75 | 0,97 | 3,23 |
| Gemma 4 26B A4B | 0,10 / 0,30 | 0,32 | 1,05 |

O plano grátis tem cota zero. O Kimi exige faturamento habilitado. Com dólar hipotético a R$ 5, o Kimi custaria R$ 17,55 por usuário Time e R$ 58,50 por usuário Pro. Isso supera os preços mensais de R$ 15 e R$ 40 e o equivalente mensal do Pro anual de R$ 29,17. Respostas mais longas e tentativas adicionais podem aumentar o gasto. O cenário não representa fatura real nem teto de custo.

## Configuração econômica do Worker

Aplicar a migração 0006 após as anteriores, primeiro no D1 isolado. A publicação do Worker depende também da transição financeira documentada em VALIDACAO-P0.md. Até a publicação, a configuração anterior continua ativa.

- Gemma 4 para organização, revisão e instruções de tarefa. No chat e no assistente, pedidos explícitos de resumo, organização, priorização e planejamento diário também seguem para Gemma.
- GPT-OSS 120B para conversa geral, perguntas sobre documentos, etapas de projeto e diagnóstico. Llama 3.3 é a única reserva de texto. Whisper permanece em áudio.
- Limites de saída em tokens por tentativa de texto, de 1.400 para instruções até 4.096 para revisão e organização. Mantêm-se as cotas por solicitação. A proporção de 80% e 20% é uma hipótese de uso.
- A tabela mensal soma tentativas por conta e modelo, sem prompts. O log ia_orcamento_mensal sinaliza o cruzamento de US$ 0,45 no Time ou US$ 1,50 no Pro por conta e mês de Brasília. São alertas internos sem bloqueio. Falhas de gravação geram ia_medicao_indisponivel.
- Valores estimados pelas tarifas unitárias. Sem franquia, busca web ou conversão de arquivos. Respostas sem tokens ou duração informada ficam em sem_medicao e exigem conferência com a fatura. Áudio estimado a US$ 0,0005 por minuto.

Consulta mensal para o operador do D1

```sql
SELECT mes, modelo, SUM(chamadas) AS tentativas, SUM(falhas) AS falhas,
       SUM(sem_medicao) AS incompletas, SUM(nanos_usd)/1e9 AS usd_estimado
FROM consumo_ia GROUP BY mes, modelo ORDER BY mes DESC;
```

Antes de liberar, testar com Workers AI em ambiente isolado. Usar dados fictícios em português e conferir se o resumo preserva nomes e datas, se a priorização respeita prazos, se o diagnóstico evita culpabilizar pessoas e se o assistente só sugere ações solicitadas. Comparar os tokens retornados pelo provedor com a consulta acima.

## Library · compra avulsa

A conta começa com 50 livros. O plano ilimitado custa R$ 90 uma vez. A hipótese de R$ 5 por 10 vagas e R$ 10 por 30 vagas só existe no Sandbox isolado. Confirmar valores e periodicidade antes de ampliar o catálogo comercial.

Aplicar a migração 0007 no D1 isolado e configurar o webhook separado do Asaas Sandbox. Testar uma compra única com Pix, cartão e boleto, validar confirmação, duplicidade, estorno, exclusão de cobrança pendente, contestação e retorno do checkout. Conferir pedidos em estado criando pela referência externa antes de qualquer reenvio. A autorização de produção é separada pela variável LIBRARY_PAGAMENTOS. Mantê-la desligada até concluir a homologação e o backup.

Enquanto o servidor anterior estiver ativo, /dados comporta 1.800.000 caracteres compartilhados com o NowFind. Após o backup e as migrações até 0008, o novo Worker oferece /library/acervo. O limite de segurança é de 12 milhões de unidades UTF-16 por acervo serializado, independente da cota comercial de livros. Capas e anotações também ocupam espaço. Exceder o teto resulta em HTTP 413, sem substituição do acervo anterior.

A primeira sincronização migra os livros e remove a chave library de dados_usuario no mesmo lote transacional. Uma conta já migrada deve manter a API nova disponível. Antes de reverter o Worker, suspender gravações e restaurar serviço compatível com as tabelas library_acervos e library_blocos. Restaurar as tabelas juntas a partir do mesmo instantâneo. Validar quantidade, versão e leitura dos blocos antes de reabrir.

No D1 local, a suíte testa 10.000 livros, acesso gratuito e ilimitado, rollback após erro, concorrência e preservação dos demais dados. A interface usa IndexedDB e exibe até 60 livros por página. Executar `node scripts/check-library-volume.mjs` em Chromium e com `NF_WEBKIT=1` em WebKit. Para o ambiente isolado, `node api/scripts/check-library-staging.mjs` verifica acesso e plano usando STAGING_ACCESS_KEY e STAGING_LIBRARY_SESSION configurados no ambiente. Essa verificação de leitura não comprova uma cobrança real.

Para executar os testes de interface com o provedor simulado, usar `node scripts/check-library.mjs` com Playwright e Chromium ou `NF_WEBKIT=1 node scripts/check-library.mjs` com WebKit. Os testes não acessam o provedor real.

## Verificação prévia do Sandbox

O webhook do Sandbox observado em 09/12 apontava para o Worker de produção. A mesma conta pode ser usada após isolar as integrações. Antes da troca, conferir recorrências e filas, registrar o destino anterior e verificar se existe dependência do ambiente publicado. Não reenviar eventos antigos para produção. A execução 49183547884 no staging confirmou 50 livros, bloqueio do 51º, controle de versões e leitura em outra sessão, com pagamento desabilitado.

Na conta Sandbox, conferir em Integrações → Webhooks o destino exclusivo indicado em api/src/staging-payment.js. O operador pode usar um gerenciador de segredos para fornecer STAGING_ASAAS_API_KEY ao processo e executar `node api/scripts/check-asaas-staging.mjs`. Nunca copiar a chave para a conversa, arquivo versionado ou linha de comando. O script só consulta a lista de webhooks do Sandbox, recusa redirecionamentos, não altera configuração nem cria cobranças. Se houver mais de um destino ou o destino divergir, preservar a conta e investigar. Uma lista vazia por si só não prova que a conta é exclusiva. O resultado OK não confirma o token do webhook, a entrega, a conciliação ou o pagamento.

Em 14/12/2026, o único webhook do Sandbox foi redirecionado para o Worker de homologação com a fila de sincronização pausada. A releitura no painel confirmou a URL, a pausa e os sete eventos selecionados. A recorrência de teste anterior foi preservada. O diagnóstico deve retornar QUEUE durante a pausa. Antes da reativação, configurar as credenciais exclusivas no Worker de teste, confirmar que a produção deixou de usar o Sandbox e revisar os eventos acumulados. A entrega autenticada ainda precisa ser validada.
