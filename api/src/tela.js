// Conversas por projeto e tela compartilhada.
// A imagem vai direto de um participante para o outro (WebRTC). Aqui passa só o aperto de mão,
// apagado quando a transmissão termina. Nada da tela é gravado.
const prontos = new WeakSet();
export async function garantirChat(db) {
  if (prontos.has(db)) return;
  const colunas = (await db.prepare("PRAGMA table_info('mensagens_espaco')").all()).results || [];
  if (!colunas.some(c => c.name === 'canal')) await db.prepare("ALTER TABLE mensagens_espaco ADD COLUMN canal TEXT NOT NULL DEFAULT ''").run().catch(e => { if (!/duplicate/i.test(String(e?.message))) throw e; });
  for (const sql of [
    'CREATE INDEX IF NOT EXISTS mensagens_canal ON mensagens_espaco(espaco_id, canal, id)',
    'CREATE TABLE IF NOT EXISTS chat_canal_leitura (espaco_id TEXT NOT NULL, canal TEXT NOT NULL, usuario_id TEXT NOT NULL, ultimo_id INTEGER NOT NULL, PRIMARY KEY(espaco_id, canal, usuario_id))',
    'CREATE TABLE IF NOT EXISTS chat_telas (id TEXT PRIMARY KEY, espaco_id TEXT NOT NULL, canal TEXT NOT NULL, usuario_id TEXT NOT NULL, visto_em INTEGER NOT NULL)',
    'CREATE UNIQUE INDEX IF NOT EXISTS chat_telas_canal ON chat_telas(espaco_id, canal)',
    'CREATE TABLE IF NOT EXISTS chat_sinais (id INTEGER PRIMARY KEY AUTOINCREMENT, tela_id TEXT NOT NULL, de TEXT NOT NULL, para TEXT NOT NULL, dados TEXT NOT NULL)',
    'CREATE INDEX IF NOT EXISTS chat_sinais_para ON chat_sinais(tela_id, para, id)'
  ]) await db.prepare(sql).run();
  prontos.add(db);
}

// '' é a conversa de todos do espaço; os demais canais são projetos daquele espaço.
export async function canalValido(db, espaco, canal) {
  if (!canal) return true;
  return !!(await db.prepare('SELECT 1 FROM projetos_espaco WHERE id = ? AND espaco_id = ?').bind(canal, espaco).first());
}
export function apagarConversas(db, espaco) {
  return [
    db.prepare('DELETE FROM chat_canal_leitura WHERE espaco_id = ?').bind(espaco),
    db.prepare('DELETE FROM chat_sinais WHERE tela_id IN (SELECT id FROM chat_telas WHERE espaco_id = ?)').bind(espaco),
    db.prepare('DELETE FROM chat_telas WHERE espaco_id = ?').bind(espaco)
  ];
}
export function apagarCanal(db, espaco, canal) {
  return [
    db.prepare('DELETE FROM chat_anexos WHERE mensagem_id IN (SELECT id FROM mensagens_espaco WHERE espaco_id = ? AND canal = ?)').bind(espaco, canal),
    db.prepare('DELETE FROM mensagens_espaco WHERE espaco_id = ? AND canal = ?').bind(espaco, canal),
    db.prepare('DELETE FROM chat_canal_leitura WHERE espaco_id = ? AND canal = ?').bind(espaco, canal),
    db.prepare('DELETE FROM chat_sinais WHERE tela_id IN (SELECT id FROM chat_telas WHERE espaco_id = ? AND canal = ?)').bind(espaco, canal),
    db.prepare('DELETE FROM chat_telas WHERE espaco_id = ? AND canal = ?').bind(espaco, canal)
  ];
}

const VALE = 75000; // sem notícia de quem transmite por este tempo, a transmissão acabou
const encerrar = (db, id) => db.batch([
  db.prepare('DELETE FROM chat_sinais WHERE tela_id = ?').bind(id),
  db.prepare('DELETE FROM chat_telas WHERE id = ?').bind(id)
]);
export async function telaAtiva(db, espaco, canal) {
  return await db.prepare('SELECT t.id, t.usuario_id, us.nome FROM chat_telas t LEFT JOIN usuarios us ON us.id = t.usuario_id WHERE t.espaco_id = ? AND t.canal = ? AND t.visto_em > ?')
    .bind(espaco, canal, Date.now() - VALE).first();
}

async function servidores(env) {
  const padrao = [{ urls: ['stun:stun.cloudflare.com:3478'] }];
  if (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) return { lista: padrao, ponte: false };
  try {
    const r = await fetch('https://rtc.live.cloudflare.com/v1/turn/keys/' + encodeURIComponent(env.TURN_KEY_ID) + '/credentials/generate-ice-servers', {
      method: 'POST', redirect: 'error', headers: { Authorization: 'Bearer ' + env.TURN_KEY_API_TOKEN, 'Content-Type': 'application/json' }, body: '{"ttl":14400}'
    });
    const j = await r.json();
    if (r.ok && Array.isArray(j.iceServers)) return { lista: j.iceServers, ponte: true };
  } catch (e) {}
  return { lista: padrao, ponte: false };
}

export async function rotasTela({ env, u, request, url, json, papelNoEspaco }) {
  const db = env.DB, acao = url.pathname.split('/chat/tela/')[1];
  const negar = () => json({ ok: false, erro: 'Você não participa deste espaço.' }, 403);
  if (acao === 'sinais' && request.method === 'GET') {
    const id = url.searchParams.get('tela') || '', par = url.searchParams.get('par') || '', depois = Math.max(0, Number(url.searchParams.get('depois')) || 0);
    const t = await db.prepare('SELECT espaco_id, usuario_id, visto_em FROM chat_telas WHERE id = ?').bind(id).first();
    if (!t || t.visto_em < Date.now() - VALE) { if (t) await encerrar(db, id); return json({ ok: true, ativa: false, sinais: [] }); }
    if (!(await papelNoEspaco(t.espaco_id))) return negar();
    // Batimento só de quem transmite, no máximo a cada 15 segundos.
    if (t.usuario_id === u.id && t.visto_em < Date.now() - 15000) await db.prepare('UPDATE chat_telas SET visto_em = ? WHERE id = ?').bind(Date.now(), id).run();
    // Cada pessoa só recebe o que foi endereçado a ela.
    const s = (await db.prepare('SELECT id, de, dados FROM chat_sinais WHERE tela_id = ? AND para = ? AND id > ? ORDER BY id LIMIT 30').bind(id, u.id + ':' + par.slice(0, 40), depois).all()).results || [];
    return json({ ok: true, ativa: true, sinais: s.map(x => ({ id: x.id, de: x.de, dados: JSON.parse(x.dados) })) });
  }
  if (request.method !== 'POST') return json({ ok: false, erro: 'Rota da tela não encontrada.' }, 404);
  const b = await request.json().catch(() => ({}));
  if (acao === 'iniciar') {
    const espaco = String(b.espaco_id || ''), canal = String(b.canal || '');
    if (!(await papelNoEspaco(espaco))) return negar();
    if (!(await canalValido(db, espaco, canal))) return json({ ok: false, erro: 'Projeto não encontrado.' }, 404);
    const atual = await telaAtiva(db, espaco, canal);
    if (atual && atual.usuario_id !== u.id) return json({ ok: false, erro: (atual.nome || 'Outra pessoa').split(' ')[0] + ' já está compartilhando a tela nesta conversa.' }, 409);
    const velha = await db.prepare('SELECT id FROM chat_telas WHERE espaco_id = ? AND canal = ?').bind(espaco, canal).first();
    if (velha) await encerrar(db, velha.id);
    const id = crypto.randomUUID();
    const r = await db.prepare('INSERT OR IGNORE INTO chat_telas (id, espaco_id, canal, usuario_id, visto_em) VALUES (?, ?, ?, ?, ?)').bind(id, espaco, canal, u.id, Date.now()).run();
    if (!r.meta.changes) return json({ ok: false, erro: 'Outra pessoa começou a compartilhar agora.' }, 409);
    return json({ ok: true, id, ...(await servidores(env)) });
  }
  const id = String(b.tela || '');
  const t = await db.prepare('SELECT espaco_id, usuario_id FROM chat_telas WHERE id = ?').bind(id).first();
  if (!t) return json({ ok: false, encerrada: true, erro: 'A transmissão terminou.' }, 410);
  if (!(await papelNoEspaco(t.espaco_id))) return negar();
  if (acao === 'parar') {
    if (t.usuario_id !== u.id) return json({ ok: false, erro: 'Só quem está compartilhando pode parar.' }, 403);
    await encerrar(db, id);
    return json({ ok: true });
  }
  if (acao === 'entrar') return json({ ok: true, ...(await servidores(env)) });
  if (acao === 'sinal') {
    const para = String(b.para || ''), par = String(b.par || '').slice(0, 40), dados = JSON.stringify(b.dados ?? null);
    if (!/^[a-zA-Z0-9-]{1,64}:[a-zA-Z0-9-]{0,40}$/.test(para) || dados.length > 24000) return json({ ok: false, erro: 'Sinal inválido.' }, 400);
    // Quem assiste só fala com quem transmite, e quem transmite só fala com participantes.
    const destino = para.split(':')[0];
    if (u.id !== t.usuario_id && destino !== t.usuario_id) return json({ ok: false, erro: 'Destino inválido.' }, 403);
    if (!(await db.prepare('SELECT 1 FROM membros WHERE espaco_id = ? AND usuario_id = ?').bind(t.espaco_id, destino).first())) return json({ ok: false, erro: 'Destino inválido.' }, 403);
    const n = await db.prepare('SELECT COUNT(*) n FROM chat_sinais WHERE tela_id = ? AND de LIKE ?').bind(id, u.id + ':%').first();
    if (n.n > (u.id === t.usuario_id ? 400 : 60)) return json({ ok: false, erro: 'Muitas tentativas. Aguarde um pouco.' }, 429);
    await db.prepare('INSERT INTO chat_sinais (tela_id, de, para, dados) VALUES (?, ?, ?, ?)').bind(id, u.id + ':' + par, para, dados).run();
    return json({ ok: true });
  }
  return json({ ok: false, erro: 'Rota da tela não encontrada.' }, 404);
}
