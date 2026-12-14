// Apenas links HTTPS emitidos pelo ambiente correspondente.
export function checkoutValido(env, link) {
  const origem = env.ASAAS_AMBIENTE === 'sandbox-isolado' && env.NF_AMBIENTE === 'staging'
    ? 'https://sandbox.asaas.com'
    : env.ASAAS_AMBIENTE === 'producao' && env.NF_AMBIENTE !== 'staging'
      ? 'https://www.asaas.com' : null;
  if (!origem || typeof link !== 'string' || !link.startsWith(origem + '/')) return false;
  try {
    const url = new URL(link);
    return url.origin === origem && url.pathname.length > 1;
  } catch { return false; }
}
