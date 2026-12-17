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

async function garantir(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS movimentos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tipo TEXT NOT NULL,
    plano TEXT,
    motivo TEXT,
    comentario TEXT,
    criado_em TEXT NOT NULL
  )`).run();
  await db.prepare('CREATE INDEX IF NOT EXISTS movimentos_data ON movimentos(criado_em)').run();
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
    await garantir(db);
    const m = extra || {};
    await db.prepare('INSERT INTO movimentos (tipo, plano, motivo, comentario, criado_em) VALUES (?, ?, ?, ?, ?)')
      .bind(tipo, plano || null, m.motivo || null, m.comentario || null, new Date().toISOString()).run();
  } catch (e) {}
}

function mesesAte(mes, n) {
  const a = Number(mes.slice(0, 4)), m = Number(mes.slice(5, 7)), out = [];
  for (let i = n - 1; i >= 0; i--) out.push(new Date(Date.UTC(a, m - 1 - i, 1)).toISOString().slice(0, 7));
  return out;
}

// Dados do painel do titular: 12 meses de mudanças, evolução de contas e motivos do mês.
export async function estatisticasMovimentos(db, mes, titular) {
  const meses = mesesAte(mes, 12);
  const inicio = meses[0] + '-01T03:00:00.000Z';
  const vazio = () => Object.fromEntries(meses.map(x => [x, 0]));
  const mudancas = Object.fromEntries(TIPOS.map(t => [t, vazio()]));
  let motivos = [], comentarios = [];
  try {
    await garantir(db);
    const linhas = (await db.prepare(`SELECT strftime('%Y-%m', criado_em, '-3 hours') mes, tipo, COUNT(*) n
      FROM movimentos WHERE criado_em >= ? GROUP BY 1, 2`).bind(inicio).all()).results || [];
    for (const l of linhas) if (mudancas[l.tipo] && l.mes in mudancas[l.tipo]) mudancas[l.tipo][l.mes] = l.n;
    motivos = ((await db.prepare(`SELECT COALESCE(motivo, 'sem_resposta') motivo, COUNT(*) n FROM movimentos
      WHERE tipo IN ('cancelou','desistiu','library_desistiu','excluiu_conta') AND strftime('%Y-%m', criado_em, '-3 hours') = ?
      GROUP BY 1 ORDER BY 2 DESC`).bind(mes).all()).results || []).map(x => ({ motivo: x.motivo, rotulo: MOTIVOS[x.motivo] || 'Não respondeu', n: x.n }));
    comentarios = (await db.prepare(`SELECT tipo, motivo, comentario, criado_em FROM movimentos
      WHERE comentario IS NOT NULL AND strftime('%Y-%m', criado_em, '-3 hours') = ? ORDER BY criado_em DESC LIMIT 12`).bind(mes).all()).results || [];
    comentarios = comentarios.map(c => ({ ...c, rotulo: MOTIVOS[c.motivo] || 'Sem motivo marcado' }));
  } catch (e) {}

  // Evolução: contas existentes ao fim de cada mês (contas excluídas não entram) e assinantes estimados.
  const novasPorMes = vazio();
  let antes = 0, ativosAgora = 0;
  try {
    const r = (await db.prepare(`SELECT strftime('%Y-%m', criado_em, '-3 hours') mes, COUNT(*) n FROM usuarios WHERE id <> ? GROUP BY 1`).bind(titular).all()).results || [];
    for (const l of r) { if (l.mes in novasPorMes) novasPorMes[l.mes] = l.n; else if (l.mes < meses[0]) antes += l.n; }
    const a = await db.prepare(`SELECT COUNT(*) n FROM usuarios WHERE id <> ? AND plano IN ('equipe','pro')
      AND (plano_ate IS NULL OR julianday(plano_ate) > julianday('now'))`).bind(titular).first();
    ativosAgora = a ? a.n : 0;
  } catch (e) {}
  const contas = [];
  let soma = antes;
  for (const x of meses) { soma += novasPorMes[x]; contas.push(soma); }
  const assinantes = new Array(meses.length).fill(null);
  const atual = new Date(Date.now() - 10800000).toISOString().slice(0, 7);
  const idxAtual = meses.indexOf(atual);
  if (idxAtual >= 0) {
    assinantes[idxAtual] = ativosAgora;
    for (let i = idxAtual; i > 0; i--) {
      const entra = mudancas.assinou[meses[i]];
      const sai = mudancas.desistiu[meses[i]] + mudancas.estorno[meses[i]];
      assinantes[i - 1] = Math.max(0, assinantes[i] - entra + sai);
    }
  }
  return { meses, mudancas, motivos, comentarios, evolucao: { contas, novas: meses.map(x => novasPorMes[x]), assinantes } };
}
