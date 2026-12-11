# NowFind 2 — desenvolvimento, privacidade e custo zero adicional

Decisão do proprietário, 11/12/2026: conduzir autonomamente o desenvolvimento, sem contratar serviços, habilitar cobrança ou gerar consumo externo pago. Usar a infraestrutura existente, limites gratuitos e ferramentas locais. No produto comercial futuro, custo operacional zero não é garantido; não abrir novos serviços nem aumentar limites sem autorização específica para gasto.

## Preview isolado (primeira entrega técnica)

- Node.js 24, sem instalação de dependências: executar da raiz `node build.mjs`, depois `node scripts/preview.mjs`.
- Abrir a URL local informada no terminal. O servidor escuta exclusivamente 127.0.0.1, em porta aleatória por padrão. Reiniciar para uma sessão de demonstração nova. Não usar credenciais, dados ou arquivos reais.
- Serve a interface atual com um usuário fictício, duas tarefas, um evento e uma nota. O bundle entregue pelo preview tem o endereço do Worker substituído por rotas locais; nenhum arquivo versionado de produção é reescrito pelo servidor.
- API simulada mantém dados e eventos apenas em memória enquanto o servidor estiver ativo; o navegador também usa armazenamento local nesse origin separado. Não é staging completo, nem teste do backend real. A recorrência complexa, colaboração, autenticação real, pagamentos, recuperação de senha, notificações e IA não estão simulados. Recursos não previstos falham de forma explícita.
- Política CSP bloqueia fontes, scripts, imagens e conexões externas; service worker e manifesto bloqueados; sem proxy, sem credenciais, sem D1 remoto, sem log de conteúdo. Rotas externas e ações de integração não são executadas. Algumas funções que dependem de CDN podem não funcionar; fontes usam fallback. Não executar em host público.
- Teste: `node --test tests/preview.test.mjs`. Valida origem, CSP, ausência do Worker no bundle servido, bloqueio de arquivos privados, sessão fictícia, notas/sincronização e operações básicas de agenda, bloqueio das integrações.
- A renderização desktop/mobile ainda precisa de teste de navegador. Nenhuma publicação, migração ou chamada de produção faz parte deste preview.

## Privacidade por padrão

Base normativa: Lei 13.709/2018, especialmente arts. 6 e 46–49; guia gratuito de segurança para agentes de pequeno porte da ANPD. Aplicabilidade de eventuais regimes simplificados deve ser avaliada, não presumida. Documento de engenharia, não parecer jurídico; não declarar conformidade integral só porque existem termos e política de privacidade.

- [Lei Geral de Proteção de Dados](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm)
- [Guia e materiais gratuitos da ANPD](https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia-orientativo-sobre-seguranca-da-informacao-para-agentes-de-tratamento-de-pequeno-porte)

### Inventário inicial de tratamentos (validar antes de lançamento)
| Área | Dados mínimos e finalidade | Controle de engenharia |
| --- | --- | --- |
| Conta | Nome, e-mail, hash de senha, sessão, aceite | Separar credenciais, limitar tentativas, revogar sessões, não registrar senhas |
| Organização | Eventos, tarefas, notas, projetos e arquivos de usuário | Privado por padrão; escopo por objeto; exportar/excluir com integridade |
| Equipe | Membros, convites, mensagens, arquivos | Papéis no servidor, revogação, proteção contra busca/cache cruzado |
| IA | Somente o texto e contexto necessários ao pedido | Solicitação explícita, minimização, sem envio automático à busca externa, validar termos/retenção dos provedores |
| Cobrança | Identificação necessária e IDs de cobrança | Asaas hospedado; sem dados de cartão no NowFind; segregação de ambiente e reconciliação |
| Suporte e segurança | Solicitação do titular, eventos de segurança mínimos | Acesso restrito, prazo de guarda definido, nunca logs com secrets/payloads por padrão |

Na fase de lançamento: documentar finalidade, base legal aplicável, categorias de titulares, operadores, transferências, prazo de retenção, exclusão e responsável por cada operação; confirmar contratos/políticas dos fornecedores e efetividade dos controles. Permitir atendimento aos direitos dos titulares por canal de contato e testar exportação e exclusão incluindo dados derivados e dependências de cobrança. Não fazer afirmação de que provedores não treinam modelos com dados sem verificação. Consentimento não é base legal universal. Não inserir dados sensíveis ou documentos reais no preview.

### Lista de verificação antes de produção
- [ ] Teste negativo de autorização para todas as rotas e fontes, arquivos, índices, caches e permissões revogadas.
- [ ] Verificar políticas reais de retenção de IA/Exa e logs; reduzir coleta e sanitizar erros.
- [ ] Revisar registro de tratamentos e avisos de privacidade; canal para direitos dos titulares e procedimento de incidentes.
- [ ] Verificar exportação/exclusão e backups protegidos; reavaliar retenção e recorrência de assinatura.
- [ ] Verificar rate limits, limites de arquivo, cotas atômicas, alertas e testes de recuperação.
- [ ] Revisar integrações e condições de lançamento; não declarar aprovação sem evidência.

## Política de custo
1. Local primeiro: Node.js, build sem dependências, testes sintéticos, ferramentas e documentação gratuitas.
2. Nenhum ambiente ou conta nova paga, assinatura, API key de cobrança, domínio, inferência ou e-mail real para testar interface. O preview falha fechado.
3. GitHub develop para mudanças; não disparar deploy ou workflow de infraestrutura nesta etapa. Não alterar main, D1 ou fornecedores de produção.
4. IA comercial com franquias ponderadas, limites de tamanho, tentativas, concorrência e consumo; não usar IA para agenda, cálculo de progresso, filtros e permissões. Não habilitar uso ilimitado.
5. Antes de abrir o produto, medir custos reais por recurso, capacidade do plano gratuito, alertas e condições do provedor. Não confiar em preços ou limites históricos: verificar documentação atual na data de decisão. Qualquer custo adicional requer autorização específica.

Esta política complementa NOWFIND-2-ESPECIFICACAO-PRODUTO.md. Prioridade seguinte: revisão visual em preview, design system e dashboard com calendário, agenda e bloco de notas, mantendo os fluxos existentes.
