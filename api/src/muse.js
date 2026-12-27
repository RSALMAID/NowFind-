// Servidor de ferramentas do NowFind para a IA da pessoa (Muse), no padrão MCP.
// O NowFind não roda IA aqui: só responde pedidos de quem recebeu permissão (permissao.js). Só no plano Pro.
import { aleatorio, conexaoDoToken, enderecoDaDescoberta } from './permissao.js';

const VERSOES_MCP = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
/* teto por pessoa: um agente travado repetindo pedidos não gasta a cota da Cloudflare de todo mundo */
const LIMITE_MINUTO = 60, LIMITE_DIA = 500;
const TAMANHO_MAX = 1800000; /* o mesmo limite de /api/conta/dados: acima disso o app não sincroniza */
const TENTATIVAS = 12;
const STATUS_FEITO = ['realizado', 'validado'];
const AMBIENTES = ['pessoal', 'profissional'];

const aparar = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
const semAcento = v => aparar(v, 200).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const estadoDe = p => (p.ciclo && p.ciclo.estado) || 'ativo';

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
    name: 'create_project',
    title: 'Criar projeto',
    description: 'Cria um projeto do usuário no NowFind (não cria em equipes). Para pôr tarefas nele, use create_task com o id devolvido. Se já existir um projeto com o mesmo nome no ambiente, não cria outro e devolve o que existe.',
    inputSchema: { type: 'object', properties: {
      nome: { type: 'string', minLength: 1, maxLength: 120 },
      ambiente: { type: 'string', enum: AMBIENTES, description: 'Padrão: pessoal.' },
      objetivo: { type: 'string', maxLength: 1500, description: 'O que precisa estar pronto para o projeto terminar.' }
    }, required: ['nome'], additionalProperties: false },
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
  const lista = (Array.isArray(dados.projetos) ? dados.projetos : []).filter(p => p && p.id).sort((a, b) => (estadoDe(a) !== 'ativo') - (estadoDe(b) !== 'ativo'));
  const alvo = semAcento(ref);
  if (!alvo) return null;
  const p = lista.find(x => x.id === ref) || lista.find(x => semAcento(x.nome) === alvo);
  if (p) return p;
  const parecidos = lista.filter(x => semAcento(x.nome).includes(alvo));
  if (parecidos.length === 1) return parecidos[0];
  const nomes = lista.slice(0, 15).map(x => x.nome).filter(Boolean).join(', ');
  throw new ErroUso('Projeto "' + aparar(ref, 60) + '" não encontrado.' + (nomes ? ' Projetos existentes: ' + nomes + '.' : ' Não há projetos.') + ' Para criar, use create_project.');
}

const resumoProjeto = p => ({ id: p.id, nome: p.nome || '', ambiente: p.tipo || 'pessoal', estado: estadoDe(p) });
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
      ...resumoProjeto(p),
      abertas: itens.filter(i => i.projetoId === p.id && !STATUS_FEITO.includes(i.status)).length
    }));
    return { projetos: lista, total: lista.length };
  }

  const filtro = args.filtro || 'abertas';
  if (!['abertas', 'atrasadas', 'hoje', 'semana', 'feitas', 'todas'].includes(filtro)) throw new ErroUso('Filtro inválido. Use: abertas, atrasadas, hoje, semana, feitas ou todas.');
  const limite = Math.min(100, Math.max(1, parseInt(args.limite, 10) || 50));
  const hoje = hojeBR(), fimSemana = somarDias(hoje, 7);
  const proj = args.projeto ? acharProjeto(dados, args.projeto) : null;
  /* como no app: projeto pausado ou encerrado sai das listas do dia */
  const parados = new Set(projetos.filter(p => estadoDe(p) !== 'ativo').map(p => p.id));
  const lista = itens.filter(i => {
    const feita = STATUS_FEITO.includes(i.status), temData = /^\d{4}-\d{2}-\d{2}$/.test(i.prazo || '');
    if (args.ambiente && (i.tipo || 'pessoal') !== args.ambiente) return false;
    if (proj && i.projetoId !== proj.id) return false;
    if (filtro === 'todas') return true;
    if (filtro === 'feitas') return feita;
    if (feita || (!proj && parados.has(i.projetoId))) return false;
    if (filtro === 'atrasadas') return temData && i.prazo < hoje;
    if (filtro === 'hoje') return temData && i.prazo === hoje;
    if (filtro === 'semana') return temData && i.prazo >= hoje && i.prazo <= fimSemana;
    return true;
  }).sort((a, b) => String(a.prazo || '9999').localeCompare(String(b.prazo || '9999')));
  return { hoje, filtro, total: lista.length, tarefas: lista.slice(0, limite).map(i => resumoTarefa(i, projetos)) };
}

/* igual ao campo simples do app: um "<" continua sendo só um sinal, não vira marcação na tela */
const textoSimples = v => v.indexOf('<') < 0 ? v : '<div>' + v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</div>';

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

  if (nome === 'create_project') {
    const titulo = aparar(args.nome, 120);
    if (!titulo) throw new ErroUso('Informe o nome do projeto.');
    if (args.ambiente != null && !AMBIENTES.includes(args.ambiente)) throw new ErroUso('Ambiente deve ser "pessoal" ou "profissional".');
    const tipo = args.ambiente || 'pessoal';
    const igual = dados.projetos.find(p => p && p.id && (p.tipo || 'pessoal') === tipo && estadoDe(p) !== 'encerrado' && semAcento(p.nome) === semAcento(titulo));
    if (igual) return { nada: true, resultado: { criado: false, aviso: 'Já existe um projeto com esse nome neste ambiente. Nada foi criado.', projeto: resumoProjeto(igual) } };
    const projeto = { id: 'p' + Date.now() + aleatorio(3), nome: titulo, tipo, objetivo: textoSimples(aparar(args.objetivo, 1500)), criadoEm: agora, _m: agora };
    dados.projetos.unshift(projeto);
    return { resultado: { criado: true, projeto: resumoProjeto(projeto) }, log: 'Criou o projeto: ' + titulo.slice(0, 80) };
  }

  if (nome === 'complete_task') {
    const id = aparar(args.id, 80);
    const item = dados.itens.find(i => i && i.id === id);
    if (!item) throw new ErroUso('Tarefa não encontrada. Use list_tasks para ver os ids.');
    if (STATUS_FEITO.includes(item.status)) return { nada: true, resultado: { concluida: resumoTarefa(item, dados.projetos), aviso: 'Já estava concluída.' } };
    item.status = 'realizado';
    item.concluidoEm = item.atualizadoEm = item._m = agora;
    return { resultado: { concluida: resumoTarefa(item, dados.projetos) }, log: 'Concluiu: ' + String(item.texto || '').slice(0, 80) };
  }
  throw new ErroUso('Ferramenta desconhecida.');
}

/* lê, altera e grava com a versão. Se o app ou outro pedido gravou no meio, espera um instante e refaz:
   a IA costuma mandar várias criações ao mesmo tempo, e nenhuma pode se perder. */
async function escrever(db, usuarioId, fn) {
  for (let t = 0; t < TENTATIVAS; t++) {
    if (t) await new Promise(r => setTimeout(r, Math.random() * 40 * t));
    const r = await db.prepare('SELECT conteudo, atualizado_em FROM dados_usuario WHERE usuario_id = ?').bind(usuarioId).first();
    let dados = r && r.conteudo ? JSON.parse(r.conteudo) : {};
    if (!dados || typeof dados !== 'object') dados = {};
    const saida = fn(dados);
    if (saida.nada) return saida;
    const quando = new Date().toISOString();
    dados._salvoEm = quando;
    const texto = JSON.stringify(dados);
    if (texto.length > TAMANHO_MAX) throw new ErroUso('A conta chegou ao limite de dados do NowFind. Apague tarefas antigas no app e tente de novo.');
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

/* conta o pedido numa linha só por pessoa; no limite, não grava mais nada */
async function gastar(db, usuarioId) {
  const dia = hojeBR(), minuto = new Date().toISOString().slice(0, 16);
  const ok = await db.prepare(
    'INSERT INTO conexoes_ia_cota (usuario_id, dia, n, minuto, nm) VALUES (?1, ?2, 1, ?3, 1) ' +
    'ON CONFLICT(usuario_id) DO UPDATE SET n = CASE WHEN dia = ?2 THEN n + 1 ELSE 1 END, nm = CASE WHEN minuto = ?3 THEN nm + 1 ELSE 1 END, dia = ?2, minuto = ?3 ' +
    'WHERE (dia <> ?2 OR n < ?4) AND (minuto <> ?3 OR nm < ?5) RETURNING n'
  ).bind(usuarioId, dia, minuto, LIMITE_DIA, LIMITE_MINUTO).first();
  if (ok) return null;
  const c = await db.prepare('SELECT dia, n FROM conexoes_ia_cota WHERE usuario_id = ?').bind(usuarioId).first();
  return c && c.dia === dia && c.n >= LIMITE_DIA
    ? 'Limite de ' + LIMITE_DIA + ' ações por dia atingido no NowFind. Pare de tentar e avise a pessoa: volta amanhã.'
    : 'Muitas ações em pouco tempo. Espere um minuto antes de continuar.';
}

/* ---------- servidor MCP (Streamable HTTP, sem sessão) ---------- */
const CABECALHOS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization, Mcp-Protocol-Version, Mcp-Session-Id', 'Access-Control-Expose-Headers': 'WWW-Authenticate', 'Cache-Control': 'no-store' };
const responder = (obj, status, mais) => new Response(obj == null ? null : JSON.stringify(obj), { status: status || 200, headers: { ...CABECALHOS, ...(obj == null ? {} : { 'Content-Type': 'application/json' }), ...mais } });
const erroRpc = (id, code, message) => ({ jsonrpc: '2.0', id: id == null ? null : id, error: { code, message } });
const texto = (obj, isError) => ({ content: [{ type: 'text', text: typeof obj === 'string' ? obj : JSON.stringify(obj, null, 1) }], ...(typeof obj === 'object' && !isError ? { structuredContent: obj } : {}), isError: !!isError });

export async function rotaMcp(request, env, { planoDe }) {
  const db = env.DB, token = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim();
  const cx = await conexaoDoToken(db, token);
  if (!cx) {
    return responder(erroRpc(null, -32001, 'Permissão ausente, vencida ou desligada. Conecte o NowFind de novo.'), 401, {
      'WWW-Authenticate': 'Bearer ' + (token ? 'error="invalid_token", ' : '') + 'resource_metadata="' + enderecoDaDescoberta(new URL(request.url).origin) + '"'
    });
  }
  if (request.method !== 'POST') return new Response('Use POST.', { status: 405, headers: { ...CABECALHOS, Allow: 'POST, OPTIONS' } });

  const bruto = await request.text();
  if (bruto.length > 200000) return responder(erroRpc(null, -32600, 'Pedido grande demais.'), 413);
  let corpo;
  try { corpo = JSON.parse(bruto); } catch (e) { return responder(erroRpc(null, -32700, 'JSON inválido.'), 400); }
  const lote = Array.isArray(corpo), mensagens = lote ? corpo : [corpo];
  if (!mensagens.length || mensagens.length > 20) return responder(erroRpc(null, -32600, 'Pedido inválido.'), 400);

  const respostas = [];
  for (const m of mensagens) {
    const r = await tratar(m);
    if (r) respostas.push(r);
  }
  /* "último uso" só precisa ser aproximado: grava no máximo a cada 10 minutos */
  if (!cx.ultimo_uso || Date.now() - Date.parse(cx.ultimo_uso) > 600000) {
    await db.prepare('UPDATE conexoes_ia SET ultimo_uso = ? WHERE id = ?').bind(new Date().toISOString(), cx.id).run();
  }
  if (!respostas.length) return responder(null, 202);
  return responder(lote ? respostas : respostas[0]);

  async function tratar(m) {
    if (!m || m.jsonrpc !== '2.0' || typeof m.method !== 'string') return m && m.id != null ? erroRpc(m.id, -32600, 'Pedido inválido.') : null;
    if (m.id === undefined) return null; /* notificação não tem resposta */
    const p = m.params || {}, certo = result => ({ jsonrpc: '2.0', id: m.id, result });

    if (m.method === 'initialize') {
      return certo({
        protocolVersion: VERSOES_MCP.includes(p.protocolVersion) ? p.protocolVersion : VERSOES_MCP[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'nowfind', title: 'NowFind', version: '1.1.0' },
        instructions: 'Ferramentas do NowFind (tarefas e projetos) do próprio usuário. Responda em português. Datas no formato AAAA-MM-DD, horário de Brasília. Para montar um projeto, use create_project e depois create_task com o id dele. Antes de concluir uma tarefa, confirme com o usuário qual é.'
      });
    }
    if (m.method === 'ping') return certo({});
    if (m.method === 'tools/list') return certo({ tools: FERRAMENTAS });
    if (m.method !== 'tools/call') return erroRpc(m.id, -32601, 'Método não suportado: ' + m.method);

    const nome = String(p.name || ''), args = p.arguments && typeof p.arguments === 'object' ? p.arguments : {};
    if (!FERRAMENTAS.some(f => f.name === nome)) return erroRpc(m.id, -32602, 'Ferramenta desconhecida: ' + nome);
    try {
      if ((await planoDe(env, cx.usuario_id)) !== 'pro') return certo(texto('A conexão com a IA faz parte do plano Pro do NowFind. Assine o Pro para usar.', true));
      const parar = await gastar(db, cx.usuario_id);
      if (parar) return certo(texto(parar, true));
      if (nome === 'list_tasks' || nome === 'list_projects') return certo(texto(executarLeitura(nome, args, await lerDados(db, cx.usuario_id))));
      const saida = await escrever(db, cx.usuario_id, d => aplicarEscrita(nome, args, d));
      if (saida.log) await db.prepare('INSERT INTO conexoes_ia_log (conexao_id, usuario_id, acao, detalhe, criado_em) VALUES (?, ?, ?, ?, ?)').bind(cx.id, cx.usuario_id, nome, saida.log, new Date().toISOString()).run();
      return certo(texto(saida.resultado));
    } catch (e) {
      if (e instanceof ErroUso) return certo(texto(e.message, true));
      console.error('mcp', nome, e && e.message);
      return certo(texto('Erro interno do NowFind. Tente de novo.', true));
    }
  }
}
