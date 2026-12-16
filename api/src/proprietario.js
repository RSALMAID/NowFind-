// Benefício pessoal. Só altera limites do produto, nunca papéis ou acesso a dados.
export async function proprietario(env, usuario) {
  if (env.NF_AMBIENTE !== 'producao' || !/^[a-f0-9]{64}$/.test(env.NF_OWNER_SHA256 || '') ||
      !usuario?.id || !usuario.email) return false;
  const identity = JSON.stringify([usuario.id,usuario.email.trim().toLowerCase()]);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(identity));
  return Array.from(new Uint8Array(digest), b=>b.toString(16).padStart(2,'0')).join('') === env.NF_OWNER_SHA256;
}
