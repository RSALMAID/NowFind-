// Permissão para a IA da pessoa entrar na conta dela, sem chave e sem senha na IA.
// É o OAuth 2.1 que o Muse usa em servidores MCP: ele se registra sozinho, abre a tela "Permitir" do NowFind
// (nowfind.dev/conectar) e recebe um código de uso único, que só ele consegue trocar por acesso (PKCE).
// No banco ficam só os resumos (hash) de códigos e acessos.

/* Quem pode pedir permissão. O código só volta para estes endereços, exatamente como estão aqui. */
const APPS = {
  muse: {
    nome: 'Muse',
    retornos: [
      'https://agent.meta.ai/api/hatch/oauth/callback',
      'https://muse.ai/api/hatch/oauth/callback',
      'https://muse.ai/connect/oauth-callback',
      'https://muse.ai/connect/ac-oauth-callback'
    ]
  }
};
/* o que a tela "Permitir" mostra hoje. Conexões de antes do Study ficam só com 'tarefas' até a pessoa permitir de novo. */
const ESCOPO = 'tarefas estudos';
export const planoLibera = plano => plano === 'equipe' || plano === 'pro';
const MINUTO = 60000, DIA = 86400000;
const VALE_CODIGO = 5 * MINUTO;
const VALE_ACESSO = 8 * 60 * MINUTO;
const VALE_RENOVAR = 90 * DIA;     /* parado por 90 dias, o acesso cai sozinho */
const TOLERANCIA = 5 * MINUTO;     /* dois pedidos ao mesmo tempo podem usar a mesma renovação */
const GUARDAR_LOG = 90 * DIA;      /* prazo que a Política de Privacidade informa */
const CAMPOS = ['response_type', 'client_id', 'redirect_uri', 'state', 'scope', 'code_challenge', 'code_challenge_method', 'resource'];

const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const resumir = t => crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
const sha256 = async t => hex(await resumir(t));
const emBreve = ms => new Date(Date.now() + ms).toISOString();
export function aleatorio(n) { const a = new Uint8Array(n); crypto.getRandomValues(a); return hex(a.buffer); }

const prontos = new WeakSet();
export async function garantirConexoes(db) {
  if (prontos.has(db)) return;
  await db.batch([
    'CREATE TABLE IF NOT EXISTS conexoes_ia (id TEXT PRIMARY KEY, usuario_id TEXT NOT NULL, nome TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE, criado_em TEXT NOT NULL, ultimo_uso TEXT, revogado_em TEXT, escopo TEXT)',
    'CREATE INDEX IF NOT EXISTS conexoes_ia_usuario ON conexoes_ia(usuario_id)',
    'CREATE TABLE IF NOT EXISTS conexoes_ia_log (id INTEGER PRIMARY KEY AUTOINCREMENT, conexao_id TEXT NOT NULL, usuario_id TEXT NOT NULL, acao TEXT NOT NULL, detalhe TEXT, criado_em TEXT NOT NULL)',
    'CREATE INDEX IF NOT EXISTS conexoes_ia_log_usuario ON conexoes_ia_log(usuario_id, criado_em)',
    'CREATE TABLE IF NOT EXISTS conexoes_ia_codigos (codigo_hash TEXT PRIMARY KEY, usuario_id TEXT NOT NULL, app TEXT NOT NULL, retorno TEXT NOT NULL, desafio TEXT NOT NULL, expira_em TEXT NOT NULL, usado_em TEXT)',
    'CREATE TABLE IF NOT EXISTS conexoes_ia_tokens (token_hash TEXT PRIMARY KEY, conexao_id TEXT NOT NULL, tipo TEXT NOT NULL, app TEXT NOT NULL, expira_em TEXT NOT NULL, trocado_em TEXT)',
    'CREATE INDEX IF NOT EXISTS conexoes_ia_tokens_conexao ON conexoes_ia_tokens(conexao_id)',
    'CREATE TABLE IF NOT EXISTS conexoes_ia_cota (usuario_id TEXT PRIMARY KEY, dia TEXT NOT NULL, n INTEGER NOT NULL, minuto TEXT NOT NULL, nm INTEGER NOT NULL)',
    'DROP TABLE IF EXISTS conexoes_ia_uso' /* contador antigo, trocado por conexoes_ia_cota */
  ].map(sql => db.prepare(sql)));
  const colunas = (await db.prepare("PRAGMA table_info('conexoes_ia')").all()).results || [];
  if (!colunas.some(c => c.name === 'escopo')) await db.prepare('ALTER TABLE conexoes_ia ADD COLUMN escopo TEXT').run().catch(e => { if (!/duplicate/i.test(String(e && e.message))) throw e; });
  prontos.add(db);
}

/* excluir a conta leva tudo junto */
export function apagarConexoes(db, usuarioId) {
  return [
    db.prepare('DELETE FROM conexoes_ia_tokens WHERE conexao_id IN (SELECT id FROM conexoes_ia WHERE usuario_id = ?)').bind(usuarioId),
    db.prepare('DELETE FROM conexoes_ia_codigos WHERE usuario_id = ?').bind(usuarioId),
    db.prepare('DELETE FROM conexoes_ia_cota WHERE usuario_id = ?').bind(usuarioId),
    db.prepare('DELETE FROM conexoes_ia_log WHERE usuario_id = ?').bind(usuarioId),
    db.prepare('DELETE FROM conexoes_ia WHERE usuario_id = ?').bind(usuarioId)
  ];
}

/* senha redefinida: quem tinha entrado com a conta perde também a IA conectada */
export async function desligarConexoes(db, usuarioId) {
  await garantirConexoes(db);
  await db.batch([
    db.prepare('UPDATE conexoes_ia SET revogado_em = ? WHERE usuario_id = ? AND revogado_em IS NULL').bind(new Date().toISOString(), usuarioId),
    db.prepare('DELETE FROM conexoes_ia_codigos WHERE usuario_id = ? AND usado_em IS NULL').bind(usuarioId)
  ]);
}

/* faxina diária, chamada pelo scheduled() */
export async function limparConexoes(db) {
  await garantirConexoes(db);
  const agora = new Date().toISOString();
  await db.batch([
    db.prepare('DELETE FROM conexoes_ia_codigos WHERE expira_em < ?').bind(agora),
    db.prepare('DELETE FROM conexoes_ia_tokens WHERE expira_em < ? OR trocado_em < ?').bind(agora, emBreve(-7 * DIA)),
    /* 90 dias sem uso: a conexão sai da lista da pessoa, venha da permissão ou da chave antiga */
    db.prepare("UPDATE conexoes_ia SET revogado_em = ?1 WHERE revogado_em IS NULL AND ((token_hash LIKE 'permissao:%' AND id NOT IN (SELECT conexao_id FROM conexoes_ia_tokens)) OR (token_hash NOT LIKE 'permissao:%' AND COALESCE(ultimo_uso, criado_em) < ?2))").bind(agora, emBreve(-VALE_RENOVAR)),
    db.prepare('DELETE FROM conexoes_ia_log WHERE criado_em < ?').bind(emBreve(-GUARDAR_LOG))
  ]);
}

/* ---------- quem está chamando o servidor de ferramentas ---------- */
export async function conexaoDoToken(db, token) {
  const nova = /^nfa_[0-9a-f]{48}$/.test(token);
  if (!nova && !/^nf_[0-9a-f]{48}$/.test(token)) return null; /* nem chega ao banco */
  await garantirConexoes(db);
  const resumo = await sha256(token);
  const c = nova
    ? await db.prepare("SELECT c.id, c.usuario_id, c.ultimo_uso, c.escopo FROM conexoes_ia_tokens t JOIN conexoes_ia c ON c.id = t.conexao_id WHERE t.token_hash = ? AND t.tipo = 'acesso' AND t.expira_em > ? AND c.revogado_em IS NULL").bind(resumo, new Date().toISOString()).first()
    /* chaves geradas antes da tela "Permitir": valem até a pessoa desconectar ou permitir de novo */
    : await db.prepare('SELECT id, usuario_id, ultimo_uso, escopo FROM conexoes_ia WHERE token_hash = ? AND revogado_em IS NULL').bind(resumo).first();
  return c ? { ...c, study: veStudy(c.escopo) } : null;
}
const veStudy = escopo => String(escopo || '').split(' ').includes('estudos');

/* ---------- conferência do pedido de permissão ---------- */
const lerPedido = o => Object.fromEntries(CAMPOS.filter(k => o[k] != null && o[k] !== '').map(k => [k, String(o[k]).slice(0, 4096)]));
function recursoValido(recurso, origem) {
  try { const r = new URL(recurso); return r.origin === origem && ['/', '/mcp', '/mcp/'].includes(r.pathname); } catch (e) { return false; }
}
function conferir(p, origem) {
  const id = Object.hasOwn(APPS, p.client_id || '') ? p.client_id : null;
  if (!id || !APPS[id].retornos.includes(p.redirect_uri)) return { invalido: true }; /* nunca devolve nada a endereço desconhecido */
  const voltar = dados => {
    const u = new URL(p.redirect_uri);
    for (const [k, v] of Object.entries(dados)) u.searchParams.set(k, v);
    if (p.state) u.searchParams.set('state', p.state);
    return u.toString();
  };
  if (p.response_type !== 'code') return { erro: voltar({ error: 'unsupported_response_type' }) };
  if (p.code_challenge_method !== 'S256' || !/^[A-Za-z0-9_-]{43}$/.test(p.code_challenge || '')) return { erro: voltar({ error: 'invalid_request', error_description: 'PKCE S256 required' }) };
  if (p.resource && !recursoValido(p.resource, origem)) return { erro: voltar({ error: 'invalid_target' }) };
  return { id, nome: APPS[id].nome, voltar };
}

/* ---------- telas do NowFind: ver, permitir e desconectar ---------- */
/* o que a pessoa cola no chat do Muse. O app e o Study mostram este mesmo texto. */
const pedidoParaIA = origem => [
  'Crie um conector personalizado (Custom Connector):',
  'Nome: NowFind',
  'Transporte: remote streamable HTTP (servidor MCP)',
  'URL: ' + origem + '/mcp',
  'Auth: OAuth',
  'Não precisa de chave: abra a tela do NowFind para eu permitir. Depois, liste meus projetos e minhas próximas provas para testar.'
].join('\n');

export async function rotasConexoes({ env, u, request, url, json, planoDe }) {
  const db = env.DB, rota = url.pathname.slice('/api/conta/conexoes-ia'.length), agora = new Date().toISOString();
  await garantirConexoes(db);

  if (request.method === 'GET' && rota === '') {
    const plano = await planoDe(env, u.id);
    const conexoes = (await db.prepare("SELECT id, nome, criado_em, ultimo_uso, escopo, token_hash NOT LIKE 'permissao:%' AS chave FROM conexoes_ia WHERE usuario_id = ? AND revogado_em IS NULL ORDER BY criado_em DESC").bind(u.id).all()).results || [];
    const log = (await db.prepare('SELECT acao, detalhe, criado_em FROM conexoes_ia_log WHERE usuario_id = ? ORDER BY criado_em DESC LIMIT 20').bind(u.id).all()).results || [];
    return json({ ok: true, liberado: planoLibera(plano), pedido: pedidoParaIA(url.origin), conexoes: conexoes.map(({ escopo, ...c }) => ({ ...c, chave: !!c.chave, study: veStudy(escopo) })), log });
  }
  if (request.method !== 'POST') return json({ ok: false, erro: 'Rota não encontrada.' }, 404);
  const b = await request.json().catch(() => null) || {};

  if (rota === '/pedido' || rota === '/permitir') {
    const p = lerPedido(b), c = conferir(p, url.origin);
    if (!c.id) return json({ ok: false, invalido: true, erro: 'Este pedido de conexão não é válido. Volte ao Muse e comece de novo.' }, 400);
    const liberado = planoLibera(await planoDe(env, u.id));
    if (rota === '/pedido') return json({ ok: true, app: c.nome, conta: { nome: u.nome, email: u.email }, liberado, cancelar: c.voltar({ error: 'access_denied' }) });
    if (!liberado) return json({ ok: false, erro: 'A conexão com o ' + c.nome + ' faz parte dos planos Time e Pro.' }, 403);
    const codigo = 'nfk_' + aleatorio(24);
    await db.prepare('INSERT INTO conexoes_ia_codigos (codigo_hash, usuario_id, app, retorno, desafio, expira_em) VALUES (?, ?, ?, ?, ?, ?)').bind(await sha256(codigo), u.id, c.id, p.redirect_uri, p.code_challenge, emBreve(VALE_CODIGO)).run();
    return json({ ok: true, destino: c.voltar({ code: codigo }) });
  }

  if (rota === '/revogar') {
    const r = await db.prepare('UPDATE conexoes_ia SET revogado_em = ? WHERE id = ? AND usuario_id = ? AND revogado_em IS NULL').bind(agora, String(b.id || '').slice(0, 40), u.id).run();
    if (!r.meta || !r.meta.changes) return json({ ok: false, erro: 'Conexão não encontrada.' }, 404);
    return json({ ok: true });
  }
  return json({ ok: false, erro: 'Rota não encontrada.' }, 404);
}

/* ---------- a parte que conversa com o Muse ---------- */
const LIVRE = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' };
const responder = (obj, status) => Response.json(obj, { status: status || 200, headers: LIVRE });
const recusar = (erro, detalhe, status) => responder({ error: erro, ...(detalhe ? { error_description: detalhe } : {}) }, status || 400);

/* endereço que um 401 informa para o Muse descobrir como pedir permissão */
export const enderecoDaDescoberta = origem => origem + '/.well-known/oauth-protected-resource/mcp';

export async function rotasPermissao(request, url, env) {
  const rota = url.pathname.replace(/\/+$/, ''), origem = url.origin;
  if (request.method === 'GET') {
    if (rota === '/.well-known/oauth-protected-resource' || rota === '/.well-known/oauth-protected-resource/mcp') {
      return responder({ resource: origem + '/mcp', resource_name: 'NowFind', authorization_servers: [origem], scopes_supported: ESCOPO.split(' '), bearer_methods_supported: ['header'] });
    }
    if (rota === '/.well-known/oauth-authorization-server' || rota === '/.well-known/oauth-authorization-server/mcp') {
      return responder({
        issuer: origem,
        authorization_endpoint: origem + '/oauth/authorize',
        token_endpoint: origem + '/oauth/token',
        registration_endpoint: origem + '/oauth/register',
        revocation_endpoint: origem + '/oauth/revoke',
        response_types_supported: ['code'],
        grant_types_supported: ['authorization_code', 'refresh_token'],
        code_challenge_methods_supported: ['S256'],
        token_endpoint_auth_methods_supported: ['none'],
        revocation_endpoint_auth_methods_supported: ['none'],
        scopes_supported: ESCOPO.split(' ')
      });
    }
    if (rota === '/oauth/authorize') {
      const p = lerPedido(Object.fromEntries(url.searchParams)), c = conferir(p, origem);
      if (c.invalido) return new Response('Este pedido de conexão não é válido. O NowFind só aceita conexões do Muse. Volte ao Muse e comece de novo.', { status: 400, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      if (c.erro) return Response.redirect(c.erro, 302);
      const tela = new URL(String(env.URL_SITE || 'https://nowfind.dev').replace(/\/+$/, '') + '/conectar/');
      for (const k of Object.keys(p)) tela.searchParams.set(k, p[k]);
      return Response.redirect(tela.toString(), 302);
    }
  }
  if (request.method === 'POST') {
    if (rota === '/oauth/register') return await registrar(request);
    if (rota === '/oauth/token') return await trocar(request, env.DB);
    if (rota === '/oauth/revoke') return await desligar(request, env.DB);
  }
  return recusar('not_found', 'Rota não encontrada.', 404);
}

/* registro automático: não grava nada, porque só existem os aplicativos da lista APPS */
async function registrar(request) {
  const b = await request.json().catch(() => null);
  const pedidos = b && Array.isArray(b.redirect_uris) ? b.redirect_uris : [];
  const id = Object.keys(APPS).find(k => pedidos.some(r => APPS[k].retornos.includes(r)));
  if (!id) {
    console.warn('conexao_ia: endereço de retorno recusado', JSON.stringify(pedidos.slice(0, 3)).slice(0, 300));
    return recusar('invalid_redirect_uri', 'O NowFind só aceita conexões do Muse.');
  }
  return responder({
    client_id: id, client_id_issued_at: Math.floor(Date.now() / 1000), client_name: APPS[id].nome,
    redirect_uris: pedidos.filter(r => APPS[id].retornos.includes(r)),
    grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none', scope: ESCOPO
  }, 201);
}

async function lerFormulario(request) {
  const texto = (await request.text()).slice(0, 8000);
  if (/json/i.test(request.headers.get('Content-Type') || '')) { try { const j = JSON.parse(texto); return j && typeof j === 'object' ? j : {}; } catch (e) { return {}; } }
  return Object.fromEntries(new URLSearchParams(texto));
}

async function novoPar(db, conexaoId, app, escopo) {
  const acesso = 'nfa_' + aleatorio(24), renovar = 'nfr_' + aleatorio(24);
  const gravar = async (token, tipo, vale) => db.prepare('INSERT INTO conexoes_ia_tokens (token_hash, conexao_id, tipo, app, expira_em) VALUES (?, ?, ?, ?, ?)').bind(await sha256(token), conexaoId, tipo, app, emBreve(vale));
  return {
    passos: [await gravar(acesso, 'acesso', VALE_ACESSO), await gravar(renovar, 'renovar', VALE_RENOVAR)],
    resposta: { access_token: acesso, token_type: 'Bearer', expires_in: VALE_ACESSO / 1000, refresh_token: renovar, scope: escopo }
  };
}
const derrubar = (db, id) => db.prepare('UPDATE conexoes_ia SET revogado_em = ? WHERE id = ? AND revogado_em IS NULL').bind(new Date().toISOString(), id).run();

async function trocar(request, db) {
  const f = await lerFormulario(request), agora = new Date().toISOString();
  /* o client_id pode faltar na renovação; se vier, tem de ser o mesmo que recebeu a permissão */
  const cliente = f.client_id ? String(f.client_id) : '';
  if (cliente && !Object.hasOwn(APPS, cliente)) return recusar('invalid_client', null, 401);

  if (f.grant_type === 'authorization_code') {
    if (!/^nfk_[0-9a-f]{48}$/.test(f.code || '') || !/^[A-Za-z0-9._~-]{43,128}$/.test(f.code_verifier || '')) return recusar('invalid_grant');
    await garantirConexoes(db);
    const resumo = await sha256(f.code);
    const c = await db.prepare('SELECT usuario_id, app, retorno, desafio, expira_em FROM conexoes_ia_codigos WHERE codigo_hash = ? AND usado_em IS NULL').bind(resumo).first();
    if (!c) return recusar('invalid_grant');
    const prova = btoa(String.fromCharCode(...new Uint8Array(await resumir(f.code_verifier)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    if (c.expira_em <= agora || (cliente && c.app !== cliente) || prova !== c.desafio || (f.redirect_uri && f.redirect_uri !== c.retorno)) return recusar('invalid_grant');
    const usado = await db.prepare('UPDATE conexoes_ia_codigos SET usado_em = ? WHERE codigo_hash = ? AND usado_em IS NULL').bind(agora, resumo).run();
    if (!usado.meta || !usado.meta.changes) return recusar('invalid_grant'); /* vale uma vez só */
    const id = 'cx' + aleatorio(8);
    const nome = APPS[c.app].nome, par = await novoPar(db, id, c.app, ESCOPO);
    await db.batch([
      /* uma conexão por aplicativo: a nova desliga a anterior, inclusive a que usava chave */
      db.prepare('UPDATE conexoes_ia SET revogado_em = ? WHERE usuario_id = ? AND nome = ? AND revogado_em IS NULL').bind(agora, c.usuario_id, nome),
      db.prepare('INSERT INTO conexoes_ia (id, usuario_id, nome, token_hash, criado_em, escopo) VALUES (?, ?, ?, ?, ?, ?)').bind(id, c.usuario_id, nome, 'permissao:' + id, agora, ESCOPO),
      ...par.passos
    ]);
    return responder(par.resposta);
  }

  if (f.grant_type === 'refresh_token') {
    if (!/^nfr_[0-9a-f]{48}$/.test(f.refresh_token || '')) return recusar('invalid_grant');
    await garantirConexoes(db);
    const resumo = await sha256(f.refresh_token);
    const t = await db.prepare("SELECT t.app, t.expira_em, t.trocado_em, c.id, c.escopo FROM conexoes_ia_tokens t JOIN conexoes_ia c ON c.id = t.conexao_id WHERE t.token_hash = ? AND t.tipo = 'renovar' AND c.revogado_em IS NULL").bind(resumo).first();
    if (!t || (cliente && t.app !== cliente) || t.expira_em <= agora) return recusar('invalid_grant');
    if (t.trocado_em && Date.parse(agora) - Date.parse(t.trocado_em) > TOLERANCIA) { await derrubar(db, t.id); return recusar('invalid_grant'); }
    const par = await novoPar(db, t.id, t.app, t.escopo || 'tarefas');
    await db.batch([
      db.prepare('UPDATE conexoes_ia_tokens SET trocado_em = COALESCE(trocado_em, ?) WHERE token_hash = ?').bind(agora, resumo),
      ...par.passos
    ]);
    return responder(par.resposta);
  }
  return recusar('unsupported_grant_type');
}

/* o Muse desconectou do lado dele */
async function desligar(request, db) {
  const f = await lerFormulario(request);
  if (/^nf[ar]_[0-9a-f]{48}$/.test(f.token || '')) {
    await garantirConexoes(db);
    const t = await db.prepare('SELECT conexao_id FROM conexoes_ia_tokens WHERE token_hash = ?').bind(await sha256(f.token)).first();
    if (t) await derrubar(db, t.conexao_id);
  }
  return new Response(null, { status: 200, headers: LIVRE });
}
