import app from './index.js';

const routes = new Set(['/api/conta/cadastro','/api/conta/login','/api/conta/eu','/api/conta/sair','/api/conta/assinatura','/api/conta/assinar','/api/conta/webhook-asaas']);
export default {
  async fetch(request, env) {
    if (env.NF_AMBIENTE !== 'staging' || !env.STAGING_ACCESS_KEY ||
        request.headers.get('X-Staging-Key') !== env.STAGING_ACCESS_KEY) {
      return new Response('Not found', {status:404});
    }
    if (!routes.has(new URL(request.url).pathname)) return new Response('Not found',{status:404});
    // Schema-only probes; no user records are read.
    try {
      await env.DB.prepare('SELECT assinatura_asaas, vencimento FROM pagamentos_asaas LIMIT 0').all();
      await env.DB.prepare('SELECT usuario_id, iniciado_em FROM operacoes_financeiras LIMIT 0').all();
    } catch {
      return new Response('Staging schema unavailable', {status:503});
    }
    // Never forward real external-service credentials or production configuration.
    return app.fetch(request, { DB: env.DB, NF_AMBIENTE:'staging' });
  }
};
