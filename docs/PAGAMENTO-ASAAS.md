# Pagamento com Asaas

Fluxo: Configurações > Assinatura > Assinar > página de pagamento do Asaas (cartão, Pix ou boleto) > o Asaas avisa o Worker (`/api/conta/webhook-asaas`) > o plano muda sozinho.

- O plano vale até `usuarios.plano_ate`. Cada pagamento confirmado soma 34 dias (mensal) ou 368 dias (anual). Passou da data, volta ao Grátis.
- Contas sem `plano_ate` (testadores) não vencem.
- Cancelar renovação: o plano continua até a data paga.

## Variáveis do Worker (Settings > Variables and Secrets)
| Nome | Tipo | Valor |
|---|---|---|
| ASAAS_API_KEY | Segredo | chave da API (teste: `$aact_hmlg_...`; real: `$aact_prod_...`) |
| ASAAS_WEBHOOK_TOKEN | Segredo | uma senha longa inventada por você (32+ caracteres) |
| ASAAS_URL | Texto | teste: `https://api-sandbox.asaas.com/v3` (para produção, apague a variável) |

## Webhook no Asaas
Integrações > Webhooks > criar: URL `https://nowfind-ia.raul-almeida-siqueira.workers.dev/api/conta/webhook-asaas`, token de autenticação = o mesmo ASAAS_WEBHOOK_TOKEN, versão v3, eventos de cobrança e de assinatura, fila ativada.

## Banco
Rodar `api/migrations/0003_assinaturas.sql` no D1 antes de publicar o Worker.
