// Conexão com a IA pessoal do usuário (Muse da Meta, ou qualquer cliente MCP).
// O NowFind não roda IA aqui: só responde pedidos de quem tem um acesso válido.
// Disponível só no plano Pro. Cada acesso é um token pessoal, guardado em hash e revogável.

const VERSOES_MCP = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const LIMITE_POR_MINUTO = 60;
const MAX_ACESSOS = 5;
const STATUS_FEITO = ['realizado', 'validado'];
const AMBIENTES = ['pessoal', 'profissional'];

const aparar = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const sha256 = async t => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
function aleatorio(n) { const a = new Uint8Array(n); crypto.getRandomValues(a); return hex(a); }

export async function garantirConexoes(db) {
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS conexoes_ia (id TEXT PRIMARY KEY, usuario_id TEXT NOT NULL, nome TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE, criado_em TEXT NOT NULL, ultimo_uso TEXT, revogado_em TEXT)'),
    db.prepare('CREATE INDEX IF NOT EXISTS conexoes_ia_usuario ON conexoes_ia(usuario_id)'),
    db.prepare('CREATE TABLE IF NOT EXISTS conexoes_ia_log (id INTEGER PRIMARY KEY AUTOINCREMENT, conexao_id TEXT NOT NULL, usuario_id TEXT NOT NULL, acao TEXT NOT NULL, detalhe TEXT, criado_em TEXT NOT NULL)'),
    db.prepare('CREATE INDEX IF NOT EXISTS conexoes_ia_log_usuario ON conexoes_ia_log(usuario_id, criado_em)'),
    db.prepare('CREATE TABLE IF NOT EXISTS conexoes_ia_uso (conexao_id TEXT NOT NULL, minuto TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (conexao_id, minuto))')
  ]);
}

export function apagarConexoes(db, usuarioId) {
  return [
    db.prepare('DELETE FROM conexoes_ia_uso WHERE conexao_id IN (SELECT id FROM conexoes_ia WHERE usuario_id = ?)').bind(usuarioId),
    db.prepare('DELETE FROM conexoes_ia_log WHERE usuario_id = ?').bind(usuarioId),
    db.prepare('DELETE FROM conexoes_ia WHERE usuario_id = ?').bind(usuarioId)
  ];
}

/* ---------- telas do app: listar, criar e revogar acessos ---------- */
export async function rotasConexoes({ env, u, request, url, json, planoDe }) {
  const db = env.DB;
  await garantirConexoes(db);
  const agora = new Date().toISOString();

  if (request.method === 'GET' && url.pathname === '/api/conta/conexoes-ia') {
    const plano = await planoDe(env, u.id);
    const lista = (await db.prepare('SELECT id, nome, criado_em, ultimo_uso FROM conexoes_ia WHERE usuario_id = ? AND revogado_em IS NULL ORDER BY criado_em DESC').bind(u.id).all()).results || [];
    const log = (await db.prepare('SELECT l.acao, l.detalhe, l.criado_em, c.nome FROM conexoes_ia_log l LEFT JOIN conexoes_ia c ON c.id = l.conexao_id WHERE l.usuario_id = ? ORDER BY l.id DESC LIMIT 20').bind(u.id).all()).results || [];
    return json({ ok: true, liberado: plano === 'pro', endereco: new URL('/mcp', request.url).toString(), conexoes: lista, log });
  }

  if (request.method === 'POST' && url.pathname === '/api/conta/conexoes-ia/criar') {
    if ((await planoDe(env, u.id)) !== 'pro') return json({ ok: false, erro: 'A conexão com a sua IA faz parte do plano Pro.' }, 403);
    const b = await request.json().catch(() => ({}));
    const nome = aparar(b.nome, 40) || 'Muse';
    const ativos = await db.prepare('SELECT COUNT(*) n FROM conexoes_ia WHERE usuario_id = ? AND revogado_em IS NULL').bind(u.id).first();
    if (Number(ativos?.n || 0) >= MAX_ACESSOS) return json({ ok: false, erro: 'Você já tem ' + MAX_ACESSOS + ' acessos ativos. Revogue um antes de criar outro.' }, 400);
    const token = 'nf_' + aleatorio(24);
    const id = 'cx' + aleatorio(8);
    await db.prepare('INSERT INTO conexoes_ia (id, usuario_id, nome, token_hash, criado_em) VALUES (?, ?, ?, ?, ?)').bind(id, u.id, nome, await sha256(token), agora).run();
    return json({ ok: true, id, nome, token, endereco: new URL('/mcp', request.url).toString() });
  }

  if (request.method === 'POST' && url.pathname === '/api/conta/conexoes-ia/revogar') {
    const b = await request.json().catch(() => ({}));
    const r = await db.prepare('UPDATE conexoes_ia SET revogado_em = ? WHERE id = ? AND usuario_id = ? AND revogado_em IS NULL').bind(agora, aparar(b.id, 40), u.id).run();
    if (!r.meta || !r.meta.changes) return json({ ok: false, erro: 'Acesso não encontrado.' }, 404);
    return json({ ok: true });
  }

  return json({ ok: false, erro: 'Rota não encontrada.' }, 404);
}

/* ---------- datas no horário de Brasília ---------- */
function hojeBR() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
function somarDias(iso, n) { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function dataValida(s) { return /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + 'T12:00:00Z')) && new Date(s + 'T12:00:00Z').toISOString().slice(0, 10) === s; }

/* ---------- ferramentas que a IA enxerga ---------- */
const FERRAMENTAS = [
  {
    name: 'list_tasks',
    title: 'Listar tarefas',
    description: 'Lista as tarefas do usuário no NowFind. Use filtro para ver só abertas, atrasadas, de hoje, da semana, feitas ou todas.',
    inputSchema: { type: 'object', properties: {
      filtro: { type: 'string', enum: ['abertas', 'atrasadas', 'hoje', 'semana', 'feitas', 'todas'], description: 'Padrão: abertas.' },
      ambiente: { type: 'string', enum: AMBIENTES, description: 'Pessoal ou profissional. Sem ele, traz os dois.' },
      projeto: { type: 'string', description: 'Id ou nome do projeto.' },
      limite: { type: 'integer', minimum: 1, maximum: 100, description: 'Padrão: 50.' }
    }, additionalProperties: false },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'create_task',
    title: 'Criar tarefa',
    description: 'Cria uma tarefa no NowFind. O prazo é uma data no formato AAAA-MM-DD (horário de Brasília); se houver horário, inclua no título.',
    inputSchema: { type: 'object', properties: {
      titulo: { type: 'string', minLength: 1, maxLength: 300 },
      prazo: { type: 'string', description: 'AAAA-MM-DD' },
      projeto: { type: 'string', description: 'Id ou nome de um projeto existente.' },
      ambiente: { type: 'string', enum: AMBIENTES, description: 'Padrão: pessoal (ou o do projeto).' },
      urgente: { type: 'boolean' }
    }, required: ['titulo'], additionalProperties: false },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false }
  },
  {
    name: 'complete_task',
    title: 'Concluir tarefa',
    description: 'Marca uma tarefa como realizada. Use o id que aparece em list_tasks.',
    inputSchema: { type: 'object', properties: { id: { type: 'string', minLength: 1 } }, required: ['id'], additionalProperties: false },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true }
  },
  {
    name: 'list_projects',
    title: 'Listar projetos',
    description: 'Lista os projetos do usuário no NowFind, com quantas tarefas estão abertas em cada um.',
    inputSchema: { type: 'object', properties: { ambiente: { type: 'string', enum: AMBIENTES } }, additionalProperties: false },
    annotations: { readOnlyHint: true }
  }
];

class ErroUso extends Error {}

function acharProjeto(dados, ref) {
  const lista = Array.isArray(dados.projetos) ? dados.projetos : [];
  const alvo = aparar(ref, 120).toLowerCase();
  if (!alvo) return null;
  const p = lista.find(x => x && x.id === ref) || lista.find(x => x && String(x.nome || '').trim().toLowerCase() === alvo);
  if (p) return p;
  const parecidos = lista.filter(x => x && String(x.nome || '').toLowerCase().includes(alvo));
  if (parecidos.length === 1) return parecidos[0];
  const nomes = lista.slice(0, 15).map(x => x.nome).filter(Boolean).join(', ');
  throw new ErroUso('Projeto "' + aparar(ref, 60) + '" não encontrado.' + (nomes ? ' Projetos existentes: ' + nomes + '.' : ' Não há projetos.'));
}

function resumoTarefa(i, projetos) {
  const p = projetos.find(x => x && x.id === i.projetoId);
  return { id: i.id, titulo: i.texto || '', status: i.status || 'afazer', ambiente: i.tipo || 'pessoal', prazo: i.prazo || null, urgente: !!i.urgente, projeto: p ? p.nome : null };
}

function executarLeitura(nome, args, dados) {
  const itens = Array.isArray(dados.itens) ? dados.itens.filter(i => i && i.id) : [];
  const projetos = Array.isArray(dados.projetos) ? dados.projetos.filter(p => p && p.id) : [];
  if (args.ambiente != null && !AMBIENTES.includes(args.ambiente)) throw new ErroUso('Ambiente deve ser "pessoal" ou "profissional".');

  if (nome === 'list_projects') {
    const lista = projetos.filter(p => !args.ambiente || (p.tipo || 'pessoal') === args.ambiente).map(p => ({
      id: p.id, nome: p.nome || '', ambiente: p.tipo || 'pessoal', estado: (p.ciclo && p.ciclo.estado) || 'ativo',
      abertas: itens.filter(i => i.projetoId === p.id && !STATUS_FEITO.includes(i.status)).length
    }));
    return { projetos: lista, total: lista.length };
  }

  const filtro = args.filtro || 'abertas';
  if (!['abertas', 'atrasadas', 'hoje', 'semana', 'feitas', 'todas'].includes(filtro)) throw new ErroUso('Filtro inválido. Use: abertas, atrasadas, hoje, semana, feitas ou todas.');
  const limite = Math.min(100, Math.max(1, parseInt(args.limite, 10) || 50));
  const hoje = hojeBR(), fimSemana = somarDias(hoje, 7);
  const proj = args.projeto ? acharProjeto(dados, args.projeto) : null;
  const lista = itens.filter(i => {
    const feita = STATUS_FEITO.includes(i.status), temData = /^\d{4}-\d{2}-\d{2}$/.test(i.prazo || '');
    if (args.ambiente && (i.tipo || 'pessoal') !== args.ambiente) return false;
    if (proj && i.projetoId !== proj.id) return false;
    if (filtro === 'todas') return true;
    if (filtro === 'feitas') return feita;
    if (feita) return false;
    if (filtro === 'atrasadas') return temData && i.prazo < hoje;
    if (filtro === 'hoje') return temData && i.prazo === hoje;
    if (filtro === 'semana') return temData && i.prazo >= hoje && i.prazo <= fimSemana;
    return true;
  }).sort((a, b) => String(a.prazo || '9999').localeCompare(String(b.prazo || '9999')));
  return { hoje, filtro, total: lista.length, tarefas: lista.slice(0, limite).map(i => resumoTarefa(i, projetos)) };
}

function aplicarEscrita(nome, args, dados) {
  dados.itens = Array.isArray(dados.itens) ? dados.itens : [];
  dados.projetos = Array.isArray(dados.projetos) ? dados.projetos : [];
  const agora = new Date().toISOString();

  if (nome === 'create_task') {
    const titulo = aparar(args.titulo, 300);
    if (!titulo) throw new ErroUso('Informe o título da tarefa.');
    let prazo = null;
    if (args.prazo != null && args.prazo !== '') {
      prazo = aparar(args.prazo, 10);
      if (!dataValida(prazo)) throw new ErroUso('Prazo inválido. Use o formato AAAA-MM-DD, por exemplo ' + hojeBR() + '.');
    }
    if (args.ambiente != null && !AMBIENTES.includes(args.ambiente)) throw new ErroUso('Ambiente deve ser "pessoal" ou "profissional".');
    const proj = args.projeto ? acharProjeto(dados, args.projeto) : null;
    const tipo = proj ? (proj.tipo || 'pessoal') : (args.ambiente || 'pessoal');
    const item = { id: 'ia' + Date.now().toString(36) + aleatorio(3), texto: titulo, tipo, projetoId: proj ? proj.id : null, origem: 'conexao_ia', status: 'afazer', prazo, urgente: !!args.urgente, importante: false, criadoEm: agora, _m: agora };
    dados.itens.unshift(item);
    return { resultado: { criada: resumoTarefa(item, dados.projetos) }, log: 'Criou: ' + titulo.slice(0, 80) };
  }

  if (nome === 'complete_task') {
    const id = aparar(args.id, 80);
    const item = dados.itens.find(i => i && i.id === id);
    if (!item) throw new ErroUso('Tarefa não encontrada. Use list_tasks para ver os ids.');
    if (!STATUS_FEITO.includes(item.status)) {
      item.status = 'realizado';
      item.concluidoEm = agora;
      item.atualizadoEm = agora;
      item._m = agora;
    }
    return { resultado: { concluida: resumoTarefa(item, dados.projetos) }, log: 'Concluiu: ' + String(item.texto || '').slice(0, 80) };
  }
  throw new ErroUso('Ferramenta desconhecida.');
}

/* lê, altera e grava com a versão; se o app salvou no meio, tenta de novo */
async function escrever(db, usuarioId, fn) {
  for (let t = 0; t < 4; t++) {
    const r = await db.prepare('SELECT conteudo, atualizado_em FROM dados_usuario WHERE usuario_id = ?').bind(usuarioId).first();
    let dados = {};
    try { dados = r && r.conteudo ? JSON.parse(r.conteudo) : {}; } catch (e) { throw new Error('dados ilegíveis'); }
    if (!dados || typeof dados !== 'object') dados = {};
    const saida = fn(dados);
    const quando = new Date().toISOString();
    dados._salvoEm = quando;
    const texto = JSON.stringify(dados);
    const g = r
      ? await db.prepare('UPDATE dados_usuario SET conteudo = ?, atualizado_em = ? WHERE usuario_id = ? AND atualizado_em IS ?').bind(texto, quando, usuarioId, r.atualizado_em).run()
      : await db.prepare('INSERT OR IGNORE INTO dados_usuario (usuario_id, conteudo, atualizado_em) VALUES (?, ?, ?)').bind(usuarioId, texto, quando).run();
    if (g.meta && g.meta.changes) return saida;
  }
  throw new ErroUso('O NowFind estava salvando outra mudança. Tente de novo em alguns segundos.');
}

async function lerDados(db, usuarioId) {
  const r = await db.prepare('SELECT conteudo FROM dados_usuario WHERE usuario_id = ?').bind(usuarioId).first();
  try { const d = r && r.conteudo ? JSON.parse(r.conteudo) : {}; return d && typeof d === 'object' ? d : {}; } catch (e) { return {}; }
}

/* ---------- servidor MCP (Streamable HTTP, sem sessão) ---------- */
const CABECALHOS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization, Mcp-Protocol-Version, Mcp-Session-Id', 'Cache-Control': 'no-store' };
const responder = (obj, status) => new Response(obj == null ? null : JSON.stringify(obj), { status: status || 200, headers: { ...CABECALHOS, ...(obj == null ? {} : { 'Content-Type': 'application/json' }) } });
const erroRpc = (id, code, message) => ({ jsonrpc: '2.0', id: id == null ? null : id, error: { code, message } });
const texto = (obj, isError) => ({ content: [{ type: 'text', text: typeof obj === 'string' ? obj : JSON.stringify(obj, null, 1) }], ...(typeof obj === 'object' && !isError ? { structuredContent: obj } : {}), isError: !!isError });

export async function rotaMcp(request, env, { planoDe }) {
  if (request.method === 'OPTIONS') return new Response(null, { headers: CABECALHOS });
  if (request.method !== 'POST') return new Response('Use POST.', { status: 405, headers: { ...CABECALHOS, Allow: 'POST, OPTIONS' } });

  const db = env.DB;
  await garantirConexoes(db);
  const token = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim();
  const sem = msg => new Response(JSON.stringify(erroRpc(null, -32001, msg)), { status: 401, headers: { ...CABECALHOS, 'Content-Type': 'application/json', 'WWW-Authenticate': 'Bearer realm="NowFind"' } });
  if (!/^nf_[0-9a-f]{48}$/.test(token)) return sem('Acesso do NowFind ausente ou inválido. Gere um em Configurações > Conectar minha IA.');
  const cx = await db.prepare('SELECT id, usuario_id, nome FROM conexoes_ia WHERE token_hash = ? AND revogado_em IS NULL').bind(await sha256(token)).first();
  if (!cx) return sem('Este acesso foi revogado ou não existe. Gere um novo em Configurações > Conectar minha IA.');

  const minuto = new Date().toISOString().slice(0, 16);
  const uso = await db.prepare('INSERT INTO conexoes_ia_uso (conexao_id, minuto, n) VALUES (?, ?, 1) ON CONFLICT(conexao_id, minuto) DO UPDATE SET n = n + 1 RETURNING n').bind(cx.id, minuto).first();
  if (Number(uso?.n || 0) > LIMITE_POR_MINUTO) return responder(erroRpc(null, -32002, 'Muitos pedidos em pouco tempo. Espere um minuto.'), 429);

  let corpo;
  try { corpo = await request.json(); } catch (e) { return responder(erroRpc(null, -32700, 'JSON inválido.'), 400); }
  const lote = Array.isArray(corpo);
  const mensagens = lote ? corpo : [corpo];
  if (!mensagens.length || mensagens.length > 20) return responder(erroRpc(null, -32600, 'Pedido inválido.'), 400);

  const respostas = [];
  for (const m of mensagens) {
    const r = await tratar(m);
    if (r) respostas.push(r);
  }
  await db.prepare('UPDATE conexoes_ia SET ultimo_uso = ? WHERE id = ?').bind(new Date().toISOString(), cx.id).run();
  await db.prepare('DELETE FROM conexoes_ia_uso WHERE minuto < ?').bind(new Date(Date.now() - 10 * 60000).toISOString().slice(0, 16)).run();
  if (!respostas.length) return responder(null, 202);
  return responder(lote ? respostas : respostas[0]);

  async function tratar(m) {
    if (!m || m.jsonrpc !== '2.0' || typeof m.method !== 'string') return m && m.id != null ? erroRpc(m.id, -32600, 'Pedido inválido.') : null;
    const notificacao = m.id === undefined;
    if (notificacao) return null;
    const p = m.params || {};

    if (m.method === 'initialize') {
      const versao = VERSOES_MCP.includes(p.protocolVersion) ? p.protocolVersion : VERSOES_MCP[0];
      return { jsonrpc: '2.0', id: m.id, result: {
        protocolVersion: versao,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'nowfind', title: 'NowFind', version: '1.0.0' },
        instructions: 'Ferramentas do NowFind (tarefas e projetos) do próprio usuário. Responda em português. Datas no formato AAAA-MM-DD, horário de Brasília. Antes de concluir uma tarefa, confirme com o usuário qual é.'
      } };
    }
    if (m.method === 'ping') return { jsonrpc: '2.0', id: m.id, result: {} };
    if (m.method === 'tools/list') return { jsonrpc: '2.0', id: m.id, result: { tools: FERRAMENTAS } };
    if (m.method === 'tools/call') {
      const nome = String(p.name || ''), args = p.arguments && typeof p.arguments === 'object' ? p.arguments : {};
      if (!FERRAMENTAS.some(f => f.name === nome)) return erroRpc(m.id, -32602, 'Ferramenta desconhecida: ' + nome);
      if ((await planoDe(env, cx.usuario_id)) !== 'pro') return { jsonrpc: '2.0', id: m.id, result: texto('A conexão com a IA faz parte do plano Pro do NowFind. Assine o Pro para usar.', true) };
      try {
        if (nome === 'list_tasks' || nome === 'list_projects') {
          return { jsonrpc: '2.0', id: m.id, result: texto(executarLeitura(nome, args, await lerDados(db, cx.usuario_id))) };
        }
        const saida = await escrever(db, cx.usuario_id, d => aplicarEscrita(nome, args, d));
        await db.prepare('INSERT INTO conexoes_ia_log (conexao_id, usuario_id, acao, detalhe, criado_em) VALUES (?, ?, ?, ?, ?)').bind(cx.id, cx.usuario_id, nome, saida.log, new Date().toISOString()).run();
        return { jsonrpc: '2.0', id: m.id, result: texto(saida.resultado) };
      } catch (e) {
        if (e instanceof ErroUso) return { jsonrpc: '2.0', id: m.id, result: texto(e.message, true) };
        return { jsonrpc: '2.0', id: m.id, result: texto('Erro interno do NowFind. Tente de novo.', true) };
      }
    }
    return erroRpc(m.id, -32601, 'Método não suportado: ' + m.method);
  }
}
