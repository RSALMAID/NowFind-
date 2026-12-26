// Arquivos dos projetos compartilhados: do projeto inteiro ou de uma tarefa só.
// Nos projetos Pessoal e Profissional os arquivos ficam no aparelho e não passam por aqui.
const prontos = new WeakSet(), MB = 1048576;
export const POR_ARQUIVO = 5 * MB;
const PARTE = 1398104, POR_PROJETO = 200, POR_DONO = { equipe: 50 * MB, pro: 200 * MB }, TUDO = 400 * MB;
// O arquivo viaja em partes de texto (base64) de até 1 MB. Quem monta de volta é o aparelho, então o servidor só confere e guarda.

export async function garantirArquivos(db) {
  if (prontos.has(db)) return;
  for (const sql of [
    'CREATE TABLE IF NOT EXISTS projeto_arquivos (id TEXT PRIMARY KEY, espaco_id TEXT NOT NULL, projeto_id TEXT NOT NULL, tarefa_id TEXT, usuario_id TEXT NOT NULL, nome TEXT NOT NULL, tipo TEXT NOT NULL, tamanho INTEGER NOT NULL, criado_em TEXT NOT NULL)',
    'CREATE INDEX IF NOT EXISTS projeto_arquivos_projeto ON projeto_arquivos(espaco_id, projeto_id)',
    'CREATE TABLE IF NOT EXISTS projeto_arquivos_partes (arquivo_id TEXT NOT NULL, n INTEGER NOT NULL, dados TEXT NOT NULL, criado_em TEXT NOT NULL, PRIMARY KEY(arquivo_id, n))'
  ]) await db.prepare(sql).run();
  prontos.add(db);
}
export function apagarArquivos(db, espaco, projeto) {
  const onde = projeto ? 'espaco_id = ? AND projeto_id = ?' : 'espaco_id = ?', p = projeto ? [espaco, projeto] : [espaco];
  return [
    db.prepare(`DELETE FROM projeto_arquivos_partes WHERE arquivo_id IN (SELECT id FROM projeto_arquivos WHERE ${onde})`).bind(...p),
    db.prepare(`DELETE FROM projeto_arquivos WHERE ${onde}`).bind(...p)
  ];
}

export async function rotasArquivos({ env, u, request, url, json, cors, papelNoEspaco, plano }) {
  const db = env.DB, acao = url.pathname.split('/arquivos')[1].replace(/^\//, ''), q = k => url.searchParams.get(k) || '', erro = (texto, s) => json({ ok: false, erro: texto }, s);
  await garantirArquivos(db);
  const soma = async (sql, ...p) => Number((await db.prepare(sql).bind(...p).first())?.n || 0);
  const lista = async (e, p) => ((await db.prepare('SELECT a.id, a.tarefa_id, a.nome, a.tipo, a.tamanho, a.criado_em, a.usuario_id, us.nome AS quem FROM projeto_arquivos a LEFT JOIN usuarios us ON us.id = a.usuario_id WHERE a.espaco_id = ? AND a.projeto_id = ? ORDER BY a.criado_em DESC').bind(e, p).all()).results || []);

  if (request.method === 'GET' && !acao) {
    if (!(await papelNoEspaco(q('id')))) return erro('Você não participa deste espaço.', 403);
    return json({ ok: true, arquivos: await lista(q('id'), q('projeto')) });
  }
  if (request.method === 'GET' && acao === 'baixar') {
    const a = await db.prepare('SELECT espaco_id, tamanho FROM projeto_arquivos WHERE id = ?').bind(q('arquivo')).first();
    if (!a || !(await papelNoEspaco(a.espaco_id))) return erro('Arquivo não encontrado.', 404);
    const x = await db.prepare('SELECT dados FROM projeto_arquivos_partes WHERE arquivo_id = ? AND n = ?').bind(q('arquivo'), Number(q('n')) || 0).first();
    if (!x) return erro('O arquivo está incompleto.', 404);
    return new Response(x.dados, { headers: { ...cors, 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store' } });
  }
  if (request.method === 'POST' && acao === 'enviar') {
    const e = q('id'), p = q('projeto'), t = q('tarefa').slice(0, 80) || null, n = Number(q('n')) || 0, partes = Number(q('partes')) || 1, agora = new Date().toISOString();
    if (!(await papelNoEspaco(e))) return erro('Você não participa deste espaço.', 403);
    if (!(await db.prepare('SELECT 1 FROM projetos_espaco WHERE id = ? AND espaco_id = ?').bind(p, e).first())) return erro('Projeto não encontrado.', 404);
    async function cabe(tamanho) {
      if (!(tamanho > 0)) return erro('O arquivo está vazio.', 400);
      if (tamanho > POR_ARQUIVO) return erro('Cada arquivo pode ter até 5 MB.', 413);
      if (await soma('SELECT COUNT(*) n FROM projeto_arquivos WHERE espaco_id = ? AND projeto_id = ?', e, p) >= POR_PROJETO) return erro('Este projeto chegou a ' + POR_PROJETO + ' arquivos. Apague algum para enviar outro.', 409);
      const dono = (await db.prepare('SELECT dono_id FROM espacos WHERE id = ?').bind(e).first())?.dono_id, limite = POR_DONO[await plano(dono)] || 0;
      if (!limite) return json({ ok: false, plano: 'equipe', erro: 'Enviar arquivos em projetos compartilhados faz parte dos planos Time e Pro de quem criou o espaço. Os que já estão aqui continuam.' }, 402);
      if (await soma('SELECT SUM(tamanho) n FROM projeto_arquivos WHERE espaco_id IN (SELECT id FROM espacos WHERE dono_id = ?)', dono) + tamanho > limite) return erro('O espaço para arquivos deste plano, de ' + limite / MB + ' MB, está cheio. Apague algum para enviar outro.', 409);
      if (await soma('SELECT SUM(tamanho) n FROM projeto_arquivos') + tamanho > TUDO) return erro('Não foi possível receber arquivos agora. Tente mais tarde.', 507);
      return null;
    }
    let id = q('arquivo');
    if (n === 0) {
      const nao = await cabe(Number(q('tamanho'))); if (nao) return nao;
      id = 'aq' + crypto.randomUUID();
      // envios que pararam no meio não ficam guardados
      await db.prepare('DELETE FROM projeto_arquivos_partes WHERE criado_em < ? AND arquivo_id NOT IN (SELECT id FROM projeto_arquivos)').bind(new Date(Date.now() - 864e5).toISOString()).run();
    } else if (!/^aq[0-9a-f-]{36}$/.test(id) || n >= partes || partes > 8 || await db.prepare('SELECT 1 FROM projeto_arquivos WHERE id = ?').bind(id).first() || !(await db.prepare('SELECT 1 FROM projeto_arquivos_partes WHERE arquivo_id = ? AND n = 0').bind(id).first())) return erro('Envio inválido. Tente de novo.', 400);
    const dados = await request.text();
    if (!dados || dados.length > PARTE || dados.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(dados)) return erro('Envio inválido. Tente de novo.', 400);
    await db.prepare('INSERT OR REPLACE INTO projeto_arquivos_partes (arquivo_id, n, dados, criado_em) VALUES (?, ?, ?, ?)').bind(id, n, dados, agora).run();
    if (n < partes - 1) return json({ ok: true, id });
    const fatias = (await db.prepare('SELECT n, length(dados) l, substr(dados, -2) f FROM projeto_arquivos_partes WHERE arquivo_id = ? ORDER BY n').bind(id).all()).results || [];
    const tamanho = fatias.reduce((s, x) => s + x.l / 4 * 3 - (x.f.match(/=/g) || []).length, 0), nao = fatias.length !== partes ? erro('O envio ficou incompleto. Tente de novo.', 400) : await cabe(tamanho);
    if (nao) { await db.prepare('DELETE FROM projeto_arquivos_partes WHERE arquivo_id = ?').bind(id).run(); return nao; }
    const nome = q('nome').replace(/[\u0000-\u001f\u007f\\/]+/g, ' ').trim().slice(-160) || 'arquivo', tipo = /^[a-z0-9.+-]+\/[a-z0-9.+-]+$/i.test(q('tipo')) ? q('tipo').toLowerCase().slice(0, 100) : 'application/octet-stream';
    await db.prepare('INSERT INTO projeto_arquivos (id, espaco_id, projeto_id, tarefa_id, usuario_id, nome, tipo, tamanho, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(id, e, p, t, u.id, nome, tipo, tamanho, agora).run();
    return json({ ok: true, id, arquivos: await lista(e, p) });
  }
  if (request.method === 'POST' && acao === 'mudar') {
    const b = await request.json().catch(() => ({})), e = String(b.espaco_id || '');
    if (!(await papelNoEspaco(e))) return erro('Você não participa deste espaço.', 403);
    if (!b.tarefa_id || !b.nova || !(await db.prepare('SELECT 1 FROM projetos_espaco WHERE id = ? AND espaco_id = ?').bind(String(b.para || ''), e).first())) return erro('Projeto não encontrado.', 404);
    await db.prepare('UPDATE projeto_arquivos SET projeto_id = ?, tarefa_id = ? WHERE espaco_id = ? AND projeto_id = ? AND tarefa_id = ?').bind(String(b.para), String(b.nova).slice(0, 80), e, String(b.projeto_id || ''), String(b.tarefa_id)).run();
    return json({ ok: true });
  }
  if (request.method === 'POST' && acao === 'excluir') {
    const b = await request.json().catch(() => ({})), a = await db.prepare('SELECT * FROM projeto_arquivos WHERE id = ?').bind(String(b.id || '')).first(), papel = a && await papelNoEspaco(a.espaco_id);
    if (!papel) return erro('Arquivo não encontrado.', 404);
    if (a.usuario_id !== u.id && papel !== 'dono') return erro('Só quem enviou ou o dono do espaço pode apagar este arquivo.', 403);
    await db.batch([db.prepare('DELETE FROM projeto_arquivos_partes WHERE arquivo_id = ?').bind(a.id), db.prepare('DELETE FROM projeto_arquivos WHERE id = ?').bind(a.id)]);
    return json({ ok: true, arquivos: await lista(a.espaco_id, a.projeto_id) });
  }
  return erro('Rota não encontrada.', 404);
}
