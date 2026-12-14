import app from './index.js';
import {sandboxCredentials, sandboxDiagnostic} from './staging-payment.js';

const routes = new Set(['/api/conta/library/acervo','/api/conta/library','/api/conta/cadastro','/api/conta/login','/api/conta/eu','/api/conta/sair','/api/conta/assinatura','/api/conta/assinar','/api/conta/webhook-asaas','/api/conta/cancelar-assinatura']);
const financial = new Set(['/api/conta/library','/api/conta/assinatura','/api/conta/assinar','/api/conta/webhook-asaas','/api/conta/cancelar-assinatura']);
export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (env.NF_AMBIENTE !== 'staging' || !env.STAGING_ACCESS_KEY || !routes.has(path))
      return new Response('Not found', {status:404});
    const credentials = sandboxCredentials(env);
    const gated = request.headers.get('X-Staging-Key') === env.STAGING_ACCESS_KEY;
    // The provider cannot supply X-Staging-Key; authenticate separately using its dedicated token.
    const provider = path === '/api/conta/webhook-asaas' && request.method === 'POST' &&
      credentials && request.headers.get('asaas-access-token') === credentials.ASAAS_WEBHOOK_TOKEN;
    if (!gated && !provider) return new Response('Not found', {status:404});
    if (credentials && path === '/api/conta/webhook-asaas' && !provider)
      return new Response('Unauthorized', {status:401});
    // Prevent arbitrary staging users from making provider-facing requests without a session.
    if (credentials && financial.has(path) && path !== '/api/conta/webhook-asaas' &&
        !request.headers.get('Authorization')?.startsWith('Bearer '))
      return new Response('Unauthorized', {status:401});
    try {
      await env.DB.prepare('SELECT assinatura_asaas, vencimento FROM pagamentos_asaas LIMIT 0').all();
      await env.DB.prepare('SELECT usuario_id, iniciado_em FROM operacoes_financeiras LIMIT 0').all();
    } catch {
      return new Response('Staging schema unavailable', {status:503});
    }
    if (path.startsWith('/api/conta/library') || (credentials && financial.has(path))) {
      try {
        await env.DB.prepare('SELECT id, usuario_id, estado, pagamento, pacote, link, vagas, valor, cliente, criado_em FROM library_pedidos LIMIT 0').all();
        await env.DB.prepare('SELECT usuario_id, versao, partes, quantidade FROM library_acervos LIMIT 0').all();
        await env.DB.prepare('SELECT usuario_id, versao, numero, texto FROM library_blocos LIMIT 0').all();
      } catch {
        return new Response('Library schema unavailable', {status:503});
      }
    }
    const isolated = { DB: env.DB, NF_AMBIENTE:'staging' };
    if (credentials && financial.has(path)) {
      if (path !== '/api/conta/webhook-asaas') {
        try {
          const session = request.headers.get('Authorization').slice(7).trim();
          const valid = await env.DB.prepare('SELECT 1 FROM sessoes s JOIN usuarios u ON u.id=s.usuario_id WHERE s.token=? AND s.expira_em>?').bind(session,new Date().toISOString()).first();
          if (!valid) return new Response('Unauthorized', {status:401});
        } catch { return new Response('Staging session unavailable', {status:503}); }
      }
      // Gate every financial request; never use production environment variables.
      const report=await sandboxDiagnostic(credentials);
      if (report.code!=='OK') return new Response('Sandbox isolation unverified', {
        status:503,headers:gated && provider ? {'X-Check':report.code+'-'+(report.status||0)} : {}
      });
      Object.assign(isolated, credentials, {LIBRARY_PAGAMENTOS:'true'});
    }
    return app.fetch(request, isolated);
  }
};
