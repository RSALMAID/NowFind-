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
  return (await sandboxDiagnostic(credentials, fetcher)).code === 'OK';
}

export async function sandboxDiagnostic(credentials, fetcher = fetch) {
  try {
    if (!credentials?.ASAAS_API_KEY) return {code:'KEY'};
    const result = await fetcher('https://api-sandbox.asaas.com/v3/webhooks?limit=100', {
      method: 'GET', redirect: 'error', cache:'no-store',
      headers: { access_token: credentials.ASAAS_API_KEY, 'User-Agent': 'NowFind-Staging/1.0', Accept: 'application/json' },
      signal: AbortSignal.timeout(10000)
    });
    if (result.status !== 200) return {code:'ACCESS',status:result.status};
    const body = await result.json();
    if (!Array.isArray(body.data) || body.hasMore !== false ||
        (body.totalCount != null && body.totalCount !== body.data.length)) return {code:'LIST'};
    if (body.data.length === 0) return {code:'EMPTY'};
    if (body.data.length !== 1) return {code:'MULTIPLE'};
    const [hook] = body.data;
    if (hook?.url !== STAGING_WEBHOOK) return {code:'DESTINATION'};
    if (hook.enabled !== true || hook.interrupted !== false) return {code:'QUEUE'};
    if (hook.apiVersion !== 3) return {code:'VERSION'};
    if (!Array.isArray(hook.events)) return {code:'LIST'};
    const missing = REQUIRED_EVENTS.filter(event => !hook.events.includes(event));
    return missing.length ? {code:'EVENTS', missing} : {code:'OK'};
  } catch { return {code:'UNAVAILABLE'}; }
}
