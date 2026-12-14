// Opt-in integration for a dedicated Asaas Sandbox account. No production credentials.
export const STAGING_WEBHOOK = 'https://nowfind-ia-staging.raul-almeida-siqueira.workers.dev/api/conta/webhook-asaas';
export const REQUIRED_EVENTS = ['PAYMENT_CONFIRMED','PAYMENT_RECEIVED','PAYMENT_OVERDUE','PAYMENT_REFUNDED','PAYMENT_CHARGEBACK_REQUESTED','SUBSCRIPTION_DELETED','SUBSCRIPTION_INACTIVATED'];

export function sandboxCredentials(env) {
  if (env.NF_AMBIENTE !== 'staging' || env.STAGING_ASAAS_ENABLED !== 'true' ||
      typeof env.STAGING_ASAAS_API_KEY !== 'string' || !env.STAGING_ASAAS_API_KEY.trim() ||
      env.STAGING_ASAAS_API_KEY === env.STAGING_ACCESS_KEY ||
      typeof env.STAGING_ASAAS_WEBHOOK_TOKEN !== 'string' ||
      env.STAGING_ASAAS_WEBHOOK_TOKEN.length < 32 ||
      (env.STAGING_ASAAS_WEBHOOK_TOKEN === env.STAGING_ACCESS_KEY ||
       env.STAGING_ASAAS_WEBHOOK_TOKEN === env.STAGING_ASAAS_API_KEY)) return null;
  return {
    ASAAS_API_KEY: env.STAGING_ASAAS_API_KEY,
    ASAAS_WEBHOOK_TOKEN: env.STAGING_ASAAS_WEBHOOK_TOKEN,
    ASAAS_URL: 'https://api-sandbox.asaas.com/v3',
    ASAAS_AMBIENTE: 'sandbox-isolado'
  };
}

// Read only. Fail closed on errors, pagination, unknown state or additional destinations.
// Never return or log provider response content.
export async function sandboxTopologyOK(credentials, fetcher = fetch) {
  try {
    if (!credentials) return false;
    const result = await fetcher('https://api-sandbox.asaas.com/v3/webhooks?limit=100', {
      method: 'GET', redirect: 'error',
      headers: { access_token: credentials.ASAAS_API_KEY, 'User-Agent': 'NowFind-Staging/1.0', Accept: 'application/json' },
      signal: AbortSignal.timeout(10000)
    });
    if (result.status !== 200) return false;
    const body = await result.json();
    if (body.hasMore !== false || !Array.isArray(body.data) ||
        body.data.some(h => typeof h.enabled !== 'boolean')) return false;
    const enabled = body.data.filter(h => h.enabled);
    if (body.data.length !== 1 || enabled.length !== 1) return false;
    const h = enabled[0];
    return h.url === STAGING_WEBHOOK && h.interrupted === false &&
      h.apiVersion === 3 && Array.isArray(h.events) &&
      REQUIRED_EVENTS.every(event => h.events.includes(event));
  } catch { return false; }
}
