// Study para a IA da pessoa (Muse): matérias, provas e materiais da área pessoal.
// Grupos de estudo guardam conteúdo de outras pessoas e ficam de fora.
// Um material pode ter megabytes: quem procura e corta o texto é o banco, e o Worker só recebe o pedaço pedido.
import { aleatorio } from './permissao.js';
import { ErroUso, acharPorNome, aparar, dataValida, hojeBR, insistir, semAcento } from './muse-comum.js';

const TIPOS = ['prova', 'trabalho', 'simulado', 'apresentacao', 'recuperacao'];
const CORES = ['#3B6FF5', '#16A34A', '#E11D48', '#F59E0B', '#7C3AED', '#0891B2', '#EA580C', '#DB2777', '#475569', '#65A30D']; /* as do Study */
const LIMITE_BLOCO = 1700000; /* o mesmo do Study: acima disso ele não sincroniza */
const PEDACO = 15000;

const daMateria = { type: 'string', description: 'Id ou nome de uma matéria existente.' };
export const FERRAMENTAS_STUDY = [
  {
    name: 'list_subjects',
    title: 'Study: listar matérias',
    description: 'Lista as matérias que o usuário estuda no NowFind Study, com quantos materiais há em cada uma e a próxima prova.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'create_subject',
    title: 'Study: criar matéria',
    description: 'Cria uma matéria no Study. Se já existir uma com o mesmo nome, não cria outra e devolve a que existe.',
    inputSchema: { type: 'object', properties: { nome: { type: 'string', minLength: 1, maxLength: 60 } }, required: ['nome'], additionalProperties: false },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true }
  },
  {
    name: 'list_exams',
    title: 'Study: listar provas',
    description: 'Lista provas, trabalhos e simulados do Study. Sem filtro, traz os próximos.',
    inputSchema: { type: 'object', properties: {
      filtro: { type: 'string', enum: ['proximas', 'passadas', 'todas'], description: 'Padrão: proximas.' },
      materia: daMateria
    }, additionalProperties: false },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'create_exam',
    title: 'Study: marcar prova',
    description: 'Marca uma prova, trabalho ou simulado em uma matéria do Study.',
    inputSchema: { type: 'object', properties: {
      materia: daMateria,
      data: { type: 'string', description: 'AAAA-MM-DD' },
      hora: { type: 'string', description: 'HH:MM' },
      tipo: { type: 'string', enum: TIPOS, description: 'Padrão: prova.' },
      titulo: { type: 'string', maxLength: 100, description: 'Nome, se tiver. Ex.: P2.' },
      local: { type: 'string', maxLength: 100 },
      conteudo: { type: 'string', maxLength: 1200, description: 'O que cai.' }
    }, required: ['materia', 'data'], additionalProperties: false },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true }
  },
  {
    name: 'search_materials',
    title: 'Study: procurar nos materiais',
    description: 'Procura nas anotações, PDFs, fotos e links que o usuário guardou no Study e devolve os trechos. Sem busca, lista os materiais mais recentes. Use antes de explicar uma matéria e diga de qual material veio a resposta.',
    inputSchema: { type: 'object', properties: {
      busca: { type: 'string', maxLength: 120, description: 'Uma a três palavras funcionam melhor.' },
      materia: daMateria
    }, additionalProperties: false },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'read_material',
    title: 'Study: ler material',
    description: 'Lê o texto de um material do Study. Textos longos vêm em partes: para continuar, repita com inicio igual ao continua_em devolvido.',
    inputSchema: { type: 'object', properties: { id: { type: 'string', minLength: 1 }, inicio: { type: 'integer', minimum: 0 } }, required: ['id'], additionalProperties: false },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'create_note',
    title: 'Study: guardar anotação',
    description: 'Guarda uma anotação (resumo, explicação, lista de exercícios) em uma matéria do Study.',
    inputSchema: { type: 'object', properties: {
      materia: daMateria,
      titulo: { type: 'string', minLength: 1, maxLength: 160 },
      texto: { type: 'string', minLength: 1, maxLength: 40000 }
    }, required: ['materia', 'titulo', 'texto'], additionalProperties: false },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false }
  }
];

/* uma área pessoal por pessoa; dois pedidos juntos não criam duas. Sem nome, só procura. */
export async function areaDeEstudos(db, usuarioId, nome) {
  const ler = () => db.prepare("SELECT id, nome, dono_id, tipo FROM espacos WHERE dono_id = ? AND tipo = 'estudo_pessoal' LIMIT 1").bind(usuarioId).first();
  const ja = await ler();
  if (ja || !nome) return ja;
  const id = 'e' + aleatorio(8), quando = new Date().toISOString();
  await db.batch([
    db.prepare("INSERT INTO espacos (id, nome, dono_id, criado_em, tipo) SELECT ?1, ?2, ?3, ?4, 'estudo_pessoal' WHERE NOT EXISTS (SELECT 1 FROM espacos WHERE dono_id = ?3 AND tipo = 'estudo_pessoal')").bind(id, nome, usuarioId, quando),
    db.prepare("INSERT INTO membros (espaco_id, usuario_id, papel, criado_em) SELECT id, dono_id, 'dono', criado_em FROM espacos WHERE id = ?").bind(id)
  ]);
  return await ler();
}

/* o bloco "meta" guarda matérias, provas e post-its; o texto dos materiais fica em um bloco "k_" por matéria */
async function lerMeta(db, area) {
  const r = area ? await db.prepare("SELECT conteudo, versao FROM projetos_espaco WHERE espaco_id = ? AND id = 'meta'").bind(area.id).first() : null;
  let m = null;
  try { m = r && JSON.parse(r.conteudo); } catch (e) { /* bloco ilegível conta como vazio na leitura */ }
  const lista = k => m && Array.isArray(m[k]) ? m[k].filter(x => x && x.id) : [];
  return { versao: r ? r.versao : 0, legivel: !r || !!m, meta: { ...m, materias: lista('materias'), provas: lista('provas'), postits: lista('postits'), excluidos: (m && m.excluidos) || {} } };
}

async function mudarMeta(db, usuarioId, mudar) {
  const area = await areaDeEstudos(db, usuarioId, 'Meus estudos');
  return await insistir(async () => {
    const { meta, versao, legivel } = await lerMeta(db, area);
    if (!legivel) throw new ErroUso('Não consegui ler o Study desta conta. Abra o Study no NowFind e tente de novo.');
    const saida = mudar(meta);
    if (saida.nada) return saida;
    const conteudo = JSON.stringify(meta), quando = new Date().toISOString();
    if (conteudo.length > LIMITE_BLOCO) throw new ErroUso('O Study chegou ao limite de dados. Apague provas ou post-its antigos e tente de novo.');
    const g = versao
      ? await db.prepare("UPDATE projetos_espaco SET conteudo = ?, versao = versao + 1, atualizado_em = ? WHERE espaco_id = ? AND id = 'meta' AND versao = ?").bind(conteudo, quando, area.id, versao).run()
      : await db.prepare("INSERT OR IGNORE INTO projetos_espaco (id, espaco_id, conteudo, versao, atualizado_em) VALUES ('meta', ?, ?, 1, ?)").bind(area.id, conteudo, quando).run();
    return g.meta && g.meta.changes ? saida : null;
  });
}

function acharMateria(meta, ref) {
  const lista = meta.materias.filter(m => !m.removida);
  const m = acharPorNome(lista, ref);
  if (m) return m;
  if (!semAcento(ref)) throw new ErroUso('Informe a matéria.');
  const nomes = lista.slice(0, 20).map(x => x.nome).filter(Boolean).join(', ');
  throw new ErroUso('Matéria "' + aparar(ref, 60) + '" não encontrada.' + (nomes ? ' Matérias existentes: ' + nomes + '.' : ' Não há matérias no Study.') + ' Para criar, use create_subject.');
}
const nomeDa = (meta, id) => (meta.materias.find(m => m.id === id) || {}).nome || null;
const resumoProva = (meta, p) => ({ id: p.id, materia: nomeDa(meta, p.materiaId), tipo: p.tipo || 'prova', titulo: p.titulo || '', data: p.data, hora: p.hora || null, local: p.local || null, conteudo: p.conteudo || null, nota: p.nota || null });
const porData = (a, b) => (a.data + (a.hora || '')).localeCompare(b.data + (b.hora || ''));

/* o texto e a busca comparados sem acento e em minúscula. Cada troca é de uma letra por uma, então a posição do trecho continua certa. */
const TROCAS = 'áaàaâaãaäaÁaÀaÂaÃaÄaéeèeêeëeÉeÈeÊeËeíiìiîiïiÍiÌiÎiÏióoòoôoõoöoÓoÒoÔoÕoÖoúuùuûuüuÚuÙuÛuÜuçcÇcñnÑn'.match(/../g);
const simples = campo => TROCAS.reduce((s, [de, para]) => `replace(${s},'${de}','${para}')`, `lower(${campo})`);
const MATERIAIS = `SELECT substr(p.id, 3) AS materia, json_extract(i.value, '$.id') AS id, json_extract(i.value, '$.tipo') AS tipo,
    COALESCE(json_extract(i.value, '$.titulo'), '') AS titulo, COALESCE(json_extract(i.value, '$.texto'), '') AS texto,
    json_extract(i.value, '$.url') AS url, json_extract(i.value, '$.criadoEm') AS criado
  FROM projetos_espaco p, json_each(p.conteudo, '$.itens') i WHERE p.espaco_id = ?1 AND p.id LIKE 'k\\_%' ESCAPE '\\'`;

async function procurar(db, area, meta, args) {
  const materia = args.materia ? acharMateria(meta, args.materia) : null, busca = semAcento(aparar(args.busca, 120));
  const palavras = [...new Set(busca.split(/[^a-z0-9]+/).filter(p => p.length > 2))].slice(0, 6);
  if (busca && !palavras.length) palavras.push(busca);
  const bloco = materia ? 'k_' + materia.id : null, tem = n => `(instr(corpo, ?${n}) > 0 OR instr(cabeca, ?${n}) > 0)`;
  const achados = await db.prepare(`WITH m AS (${MATERIAIS} AND (?2 IS NULL OR p.id = ?2))` + (palavras.length
    ? `, b AS (SELECT *, ${simples('texto')} AS corpo, ${simples('titulo')} AS cabeca FROM m)
       SELECT materia, id, tipo, titulo, url, length(texto) AS tamanho, substr(texto, max(1, instr(corpo, ?3) - 120), 360) AS trecho FROM b
       WHERE ${palavras.map((_, i) => tem(i + 3)).join(' AND ')} ORDER BY instr(cabeca, ?3) > 0 DESC, criado DESC LIMIT 20`
    : ' SELECT materia, id, tipo, titulo, url, length(texto) AS tamanho, substr(texto, 1, 160) AS trecho FROM m ORDER BY criado DESC LIMIT 40'
  )).bind(area.id, bloco, ...palavras).all();
  const materiais = (achados.results || []).map(x => ({ id: x.id, materia: nomeDa(meta, x.materia), titulo: x.titulo, tipo: x.tipo, ...(x.url ? { url: x.url } : {}), tamanho: x.tamanho, trecho: aparar(x.trecho, 360) }));
  return { total: materiais.length, materiais, ...(materiais.length || !busca ? {} : { aviso: 'Nada encontrado. Tente uma palavra só, ou chame sem busca para ver os materiais.' }) };
}

async function ler(db, area, meta, args) {
  const inicio = Math.max(0, parseInt(args.inicio, 10) || 0), id = aparar(args.id, 80);
  const x = area && await db.prepare(`WITH m AS (${MATERIAIS} AND json_extract(i.value, '$.id') = ?2) SELECT materia, id, tipo, titulo, url, length(texto) AS tamanho, substr(texto, ?3, ?4) AS texto FROM m LIMIT 1`).bind(area.id, id, inicio + 1, PEDACO).first();
  if (!x) throw new ErroUso('Material não encontrado. Use search_materials para ver os ids.');
  return { id: x.id, materia: nomeDa(meta, x.materia), titulo: x.titulo, tipo: x.tipo, ...(x.url ? { url: x.url } : {}), tamanho: x.tamanho, texto: x.texto, continua_em: inicio + PEDACO < x.tamanho ? inicio + PEDACO : null };
}

async function guardarNota(db, usuarioId, args) {
  const titulo = aparar(args.titulo, 160), texto = String(args.texto == null ? '' : args.texto).replace(/\r\n?/g, '\n').trim().slice(0, 40000);
  if (!titulo || !texto) throw new ErroUso('Informe o título e o texto da anotação.');
  const area = await areaDeEstudos(db, usuarioId), { meta } = await lerMeta(db, area), m = acharMateria(meta, args.materia);
  const quando = new Date().toISOString(), bloco = 'k_' + m.id;
  const item = JSON.stringify({ id: 'ia' + Date.now().toString(36) + aleatorio(3), tipo: 'nota', titulo, texto, url: '', arquivo: '', criadoEm: quando, atualizadoEm: quando, autor: '' });
  /* acrescenta direto no banco, numa operação só: o bloco pode ser grande e nada que o Study gravou se perde */
  const r = await db.batch([
    db.prepare(`INSERT OR IGNORE INTO projetos_espaco (id, espaco_id, conteudo, versao, atualizado_em) VALUES (?, ?, '{"itens":[],"excluidos":{}}', 1, ?)`).bind(bloco, area.id, quando),
    db.prepare("UPDATE projetos_espaco SET conteudo = json_insert(conteudo, '$.itens[#]', json(?1)), versao = versao + 1, atualizado_em = ?2 WHERE espaco_id = ?3 AND id = ?4 AND length(conteudo) + length(?1) <= ?5").bind(item, quando, area.id, bloco, LIMITE_BLOCO)
  ]);
  if (!r[1].meta || !r[1].meta.changes) throw new ErroUso('A matéria ' + m.nome + ' chegou ao limite de dados do Study. Apague materiais antigos e tente de novo.');
  return { resultado: { guardada: { titulo, materia: m.nome, tamanho: texto.length } }, log: 'Study: guardou "' + titulo.slice(0, 60) + '" em ' + m.nome };
}

/* cada ferramenta devolve { resultado, log? }; só o que grava tem log */
export async function usarStudy(db, usuarioId, nome, args) {
  if (nome === 'create_note') return await guardarNota(db, usuarioId, args);

  if (nome === 'create_subject') {
    const titulo = aparar(args.nome, 60), agora = new Date().toISOString();
    if (!titulo) throw new ErroUso('Informe o nome da matéria.');
    return await mudarMeta(db, usuarioId, meta => {
      const ativas = meta.materias.filter(m => !m.removida), igual = ativas.find(m => semAcento(m.nome) === semAcento(titulo));
      if (igual) return { nada: true, resultado: { criada: false, aviso: 'Já existe uma matéria com esse nome. Nada foi criado.', materia: { id: igual.id, nome: igual.nome } } };
      const m = { id: 'ia' + Date.now().toString(36) + aleatorio(3), nome: titulo, cor: CORES[ativas.length % CORES.length], criadoEm: agora, atualizadoEm: agora };
      meta.materias.push(m);
      return { resultado: { criada: true, materia: { id: m.id, nome: m.nome } }, log: 'Study: criou a matéria ' + titulo };
    });
  }

  if (nome === 'create_exam') {
    const data = aparar(args.data, 10), hora = aparar(args.hora, 5), tipo = args.tipo || 'prova', agora = new Date().toISOString();
    if (!dataValida(data)) throw new ErroUso('Data inválida. Use o formato AAAA-MM-DD, por exemplo ' + hojeBR() + '.');
    if (hora && !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) throw new ErroUso('Horário inválido. Use HH:MM, por exemplo 08:30.');
    if (!TIPOS.includes(tipo)) throw new ErroUso('Tipo inválido. Use: ' + TIPOS.join(', ') + '.');
    const dados = { tipo, titulo: aparar(args.titulo, 100), data, hora, local: aparar(args.local, 100), conteudo: String(args.conteudo == null ? '' : args.conteudo).trim().slice(0, 1200) };
    return await mudarMeta(db, usuarioId, meta => {
      const m = acharMateria(meta, args.materia);
      const igual = meta.provas.find(p => p.materiaId === m.id && p.data === data && (p.tipo || 'prova') === tipo && semAcento(p.titulo) === semAcento(dados.titulo));
      if (igual) return { nada: true, resultado: { marcada: false, aviso: 'Essa prova já estava marcada. Nada foi criado.', prova: resumoProva(meta, igual) } };
      const p = { id: 'ia' + Date.now().toString(36) + aleatorio(3), nota: '', criadoEm: agora, materiaId: m.id, ...dados, atualizadoEm: agora };
      meta.provas.push(p);
      return { resultado: { marcada: true, prova: resumoProva(meta, p) }, log: 'Study: marcou ' + (dados.titulo || tipo) + ' de ' + m.nome + ' para ' + data.split('-').reverse().join('/') };
    });
  }

  const area = await areaDeEstudos(db, usuarioId), { meta } = await lerMeta(db, area), hoje = hojeBR();
  if (nome === 'list_subjects') {
    const contagem = area ? (await db.prepare("SELECT substr(id, 3) AS materia, json_array_length(conteudo, '$.itens') AS n FROM projetos_espaco WHERE espaco_id = ? AND id LIKE 'k\\_%' ESCAPE '\\'").bind(area.id).all()).results || [] : [];
    const materias = meta.materias.filter(m => !m.removida).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).map(m => {
      const prova = meta.provas.filter(p => p.materiaId === m.id && p.data >= hoje).sort(porData)[0];
      return { id: m.id, nome: m.nome, materiais: (contagem.find(c => c.materia === m.id) || {}).n || 0, proxima_prova: prova ? { data: prova.data, tipo: prova.tipo || 'prova', titulo: prova.titulo || '' } : null };
    });
    return { resultado: { hoje, total: materias.length, materias } };
  }
  if (nome === 'list_exams') {
    const filtro = args.filtro || 'proximas', materia = args.materia ? acharMateria(meta, args.materia) : null;
    if (!['proximas', 'passadas', 'todas'].includes(filtro)) throw new ErroUso('Filtro inválido. Use: proximas, passadas ou todas.');
    const provas = meta.provas.filter(p => p.data && (!materia || p.materiaId === materia.id) && (filtro === 'todas' || (filtro === 'proximas') === (p.data >= hoje))).sort(porData);
    if (filtro === 'passadas') provas.reverse();
    return { resultado: { hoje, filtro, total: provas.length, provas: provas.slice(0, 60).map(p => resumoProva(meta, p)) } };
  }
  if (nome === 'search_materials') return { resultado: area ? await procurar(db, area, meta, args) : { total: 0, materiais: [], aviso: 'O Study desta conta ainda está vazio.' } };
  if (nome === 'read_material') return { resultado: await ler(db, area, meta, args) };
  throw new ErroUso('Ferramenta desconhecida.');
}
