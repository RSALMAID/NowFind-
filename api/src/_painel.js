// Lembretes de manutenção. Só saem da API depois de confirmar o titular.
export const rotina = [
  ['Toda semana: IA e servidor', 'No Cloudflare, abra Workers AI e confira os Neurons. Em Billing, confira plano, cartão e faturas. No Worker nowfind-ia, veja erros e os alertas ia_orcamento_mensal, que aparecem quando uma conta Time passa de US$ 0,45 ou uma Pro passa de US$ 1,50 no mês.'],
  ['Toda semana: cobranças e e-mails', 'No Asaas, confira cobranças vencidas, estornos e falhas em Integrações, Logs de Webhooks. No Resend, veja entregas, rejeições e a franquia de envio.'],
  ['Todo mês: segurança e fechamento', 'Compare o extrato do Asaas com este painel. Lance as despesas, revise chaves perto do vencimento e confira o Time Travel do banco nowfind-db. Guarde uma cópia criptografada e teste a restauração em um banco isolado.']
];
