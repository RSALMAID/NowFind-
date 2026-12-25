// Movimentos de plano e motivos de saída. Anônimos: nenhuma linha guarda quem fez.
export const MOTIVOS = {
  preco: 'Está caro para mim',
  nao_uso: 'Não estou usando',
  faltou: 'Faltou um recurso',
  dificil: 'Difícil de usar',
  problema: 'Tive erro ou problema',
  outro_app: 'Vou usar outro app',
  temporario: 'Só precisava por um tempo',
  outro: 'Outro motivo'
};
const TIPOS = ['assinou', 'renovou', 'cancelou', 'desistiu', 'library_desistiu', 'estorno', 'excluiu_conta'];

export async function garantirMovimentos(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS movimentos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tipo TEXT NOT NULL,
    plano TEXT,
    motivo TEXT,
    comentario TEXT,
    criado_em TEXT NOT NULL,
    desde TEXT
  )`).run();
  await db.prepare('CREATE INDEX IF NOT EXISTS movimentos_data ON movimentos(criado_em)').run();
  // Mês em que a conta excluída foi criada. Sem ele, o total dos meses passados não fecha.
  const colunas = (await db.prepare("PRAGMA table_info('movimentos')").all()).results;
  if (!colunas.some(c => c.name === 'desde')) await db.prepare('ALTER TABLE movimentos ADD COLUMN desde TEXT').run();
}

export function lerMotivo(corpo) {
  const motivo = Object.prototype.hasOwnProperty.call(MOTIVOS, corpo && corpo.motivo) ? corpo.motivo : null;
  let comentario = String((corpo && corpo.comentario) || '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, 500);
  // Evita guardar e-mail ou telefone digitados por engano no comentário.
  comentario = comentario.replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[e-mail]').replace(/\+?\d[\d\s().-]{7,}\d/g, '[número]');
  return { motivo, comentario: comentario || null };
}

// Nunca interrompe a operação principal: falhas aqui são silenciosas.
export async function registrarMovimento(db, tipo, plano, extra) {
  if (!TIPOS.includes(tipo)) return;
  try {
    await garantirMovimentos(db);
    const m = extra || {};
    await db.prepare('INSERT INTO movimentos (tipo, plano, motivo, comentario, criado_em, desde) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(tipo, plano || null, m.motivo || null, m.comentario || null, new Date().toISOString(), m.desde || null).run();
  } catch (e) {}
}
