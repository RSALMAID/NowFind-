# NowFind — revisão de lançamento de 13/12/2026

**Recomendação** — manter o beta por convite. A abertura comercial depende da validação dos serviços externos e da recuperação dos dados.

## Evidências locais

| Verificação | Resultado e limite |
| --- | --- |
| Interface | Chromium em 320, 390, 768 e 1440 px, temas Dia e Noite, com dados fictícios. |
| Conta | Cadastro com convite e aceite, pedido de recuperação simulado, retorno ao login, páginas legais em 320 e 1440 px. Sem envio de mensagens reais. |
| Aplicação | 13 testes, incluindo primeira instalação e conservação da página offline após falha no download. A abertura offline não garante sincronização. |
| API | 23 testes isolados com Miniflare e D1 local, incluindo concorrência, recuperação, pagamentos e cancelamento. |
| Capacidade | 2.000 requisições ao servidor local em memória, concorrência 100, zero falhas, p95 de 400,6 ms. Não mede a capacidade de produção. |

## Verificações antes da abertura

1. **Operação e dados** — confirmar a versão do Worker e as migrações aplicadas, restaurar um backup em ambiente isolado, comparar contagens e ensaiar a reversão. Documentar tempos e responsáveis.
2. **Conta** — validar em homologação o recebimento do e-mail de recuperação, redefinição e login, exportação e exclusão com dados fictícios. Confirmar a transferência de espaço com outro membro e a revogação das sessões.
3. **Cobrança** — validar o ciclo completo no Asaas Sandbox dedicado, incluindo webhooks, renovação, estorno, cancelamento e conciliação. Conferir preços e limites antes de qualquer ativação comercial. Consultar [Validação P0](VALIDACAO-P0.md).
4. **Experiência real** — conferir instalação e atualização em Android e iOS, lembretes e sincronização entre aparelhos. Validar cotas e custo da IA e o comportamento em indisponibilidade.
5. **Operação assistida** — verificar atendimento, privacidade e prazos de retenção, medir latência e erros em ambiente equivalente à produção, definir alertas e executar um piloto restrito antes de ampliar o acesso.

Registrar data, versão e evidência de cada verificação. Não incluir credenciais ou dados pessoais no registro.
