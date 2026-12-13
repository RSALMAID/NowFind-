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
