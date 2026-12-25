// Link de acompanhamento: quem recebe vê o andamento de um projeto, sem conta e sem poder mexer.
// O código do link só existe na mão de quem recebeu; aqui fica apenas o resumo criptográfico dele.
const prontos = new WeakSet();
export async function garantirLinks(db) {
  if (prontos.has(db)) return;
  await db.prepare('CREATE TABLE IF NOT EXISTS links_projeto (id TEXT PRIMARY KEY, resumo TEXT NOT NULL UNIQUE, usuario_id TEXT NOT NULL, espaco_id TEXT, projeto_id TEXT NOT NULL, opcoes TEXT NOT NULL, ate TEXT NOT NULL, criado_em TEXT NOT NULL, visitas INTEGER NOT NULL DEFAULT 0, visto_em TEXT)').run();
  await db.prepare('CREATE INDEX IF NOT EXISTS links_projeto_usuario ON links_projeto(usuario_id)').run();
  prontos.add(db);
}
export const apagarLinks = (db, espaco, projeto) => projeto ? db.prepare('DELETE FROM links_projeto WHERE espaco_id = ? AND projeto_id = ?').bind(espaco, projeto) : db.prepare('DELETE FROM links_projeto WHERE espaco_id = ?').bind(espaco);

const aparar = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
const hoje = () => new Date(Date.now() - 3 * 36e5).toISOString().slice(0, 10);
const dataOk = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));
const FEITAS = ['realizado', 'validado'], VIVAS = ['afazer', 'andamento', 'aguardando', ...FEITAS];
async function resumo(codigo) { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(codigo)); return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join(''); }
function codigoNovo() { return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }

async function lerProjeto(db, usuario, espaco, projeto) {
  try {
    if (espaco) {
      if (!(await db.prepare('SELECT 1 FROM membros WHERE espaco_id = ? AND usuario_id = ?').bind(espaco, usuario).first())) return null;
      const r = await db.prepare('SELECT conteudo, atualizado_em FROM projetos_espaco WHERE id = ? AND espaco_id = ?').bind(projeto, espaco).first(); if (!r) return null;
      const d = JSON.parse(r.conteudo); return { nome: d.nome, ciclo: d.ciclo, tarefas: Array.isArray(d.tarefas) ? d.tarefas : [], em: r.atualizado_em };
    }
    const r = await db.prepare('SELECT conteudo, atualizado_em FROM dados_usuario WHERE usuario_id = ?').bind(usuario).first(); if (!r) return null;
    const d = JSON.parse(r.conteudo), p = (d.projetos || []).find(x => x && x.id === projeto); if (!p) return null;
    return { nome: p.nome, ciclo: p.ciclo, tarefas: (d.itens || []).filter(i => i && i.projetoId === projeto), em: r.atualizado_em };
  } catch { return null; }
}
// Só sai daqui o que a pessoa escolheu mostrar. Nunca saem nomes de pessoas, descrições, notas, arquivos ou comentários.
export function vitrine(p, o) {
  const ts = p.tarefas.filter(t => t && VIVAS.includes(t.status)), feitas = ts.filter(t => FEITAS.includes(t.status)), abertas = ts.filter(t => !FEITAS.includes(t.status)), h = hoje();
  const fim = abertas.map(t => t.prazo).filter(dataOk).sort().pop() || null, atrasadas = abertas.filter(t => dataOk(t.prazo) && t.prazo < h).length;
  const s = { nome: aparar(p.nome, 160) || 'Projeto', mensagem: aparar(o.mensagem, 400), atualizado_em: p.em, total: ts.length, feitas: feitas.length, encerrado: p.ciclo?.estado === 'encerrado', pausado: p.ciclo?.estado === 'pausado' };
  if (o.datas) s.fim = fim; if (o.atrasos) s.atrasadas = atrasadas;
  if (o.tarefas) s.tarefas = ts.map(t => ({ texto: aparar(t.texto, 200), situacao: FEITAS.includes(t.status) ? 'feita' : t.status === 'afazer' ? 'afazer' : t.status, marco: !!t.marco, ...(o.datas && dataOk(t.prazo) ? { prazo: t.prazo } : {}), ...(o.atrasos && dataOk(t.prazo) && t.prazo < h && !FEITAS.includes(t.status) ? { atrasada: true } : {}) })).slice(0, 300);
  else s.marcos = o.datas ? ts.filter(t => t.marco && dataOk(t.prazo)).map(t => ({ texto: aparar(t.texto, 200), prazo: t.prazo, situacao: FEITAS.includes(t.status) ? 'feita' : 'afazer' })).slice(0, 30) : [];
  return s;
}
// Cartão do projeto avulso na tela inicial das equipes, só para quem participa dele: cor, quanto está pronto e a próxima tarefa.
export function cartaoDoProjeto(texto) {
  let d; try { d = JSON.parse(texto); } catch { return null; }
  const ts = Array.isArray(d?.tarefas) ? d.tarefas.filter(Boolean) : [], ab = ts.filter(t => !FEITAS.includes(t.status)), fim = t => dataOk(t.prazo) ? t.prazo : dataOk(t.inicio) ? t.inicio : '9999';
  const px = ab.slice().sort((a, b) => fim(a).localeCompare(fim(b)) || (b.status === 'andamento') - (a.status === 'andamento'))[0];
  const r = { total: ts.length, feitas: ts.length - ab.length, estado: ['pausado', 'encerrado'].includes(d?.ciclo?.estado) ? d.ciclo.estado : 'ativo' };
  if (/^[a-z]{3,12}$/.test(d?.cor || '')) r.cor = d.cor;
  if (px) r.proxima = { texto: aparar(px.texto, 160), prazo: fim(px) === '9999' ? null : fim(px) };
  return r;
}
export async function cartoesAvulsos(db, espacos) {
  const l = espacos.filter(e => e.tipo === 'projeto').slice(0, 90); if (!l.length) return;
  try {
    const q = await db.prepare(`SELECT espaco_id, conteudo FROM projetos_espaco WHERE espaco_id IN (${l.map(() => '?').join(',')})`).bind(...l.map(e => e.id)).all(), por = {};
    for (const x of q.results || []) por[x.espaco_id] ||= cartaoDoProjeto(x.conteudo);
    for (const e of l) if (por[e.id]) e.cartao = por[e.id];
  } catch { /* sem o resumo, o cartão mostra só o nome */ }
}
const LIMITE = { gratis: 0, equipe: 1, pro: 50 };
const opcoesDe = b => ({ tarefas: !!b?.tarefas, datas: b?.datas !== false, atrasos: !!b?.atrasos, mensagem: aparar(b?.mensagem, 400) });

// Sem login: recebe o código e devolve a vitrine. Mesma resposta para código errado, vencido ou desligado.
export async function verLink({ env, request, json, plano }) {
  const b = await request.json().catch(() => ({})), codigo = String(b.codigo || ''), db = env.DB, fora = () => json({ ok: false, erro: 'Este link não está mais ativo. Peça um novo a quem enviou.' }, 404);
  if (!/^[A-Za-z0-9_-]{43}$/.test(codigo)) return fora();
  await garantirLinks(db);
  const l = await db.prepare('SELECT * FROM links_projeto WHERE resumo = ?').bind(await resumo(codigo)).first();
  if (!l || l.ate < hoje() || !LIMITE[await plano(l.usuario_id)]) return fora();
  const p = await lerProjeto(db, l.usuario_id, l.espaco_id, l.projeto_id); if (!p) return fora();
  await db.prepare('UPDATE links_projeto SET visitas = visitas + 1, visto_em = ? WHERE id = ?').bind(new Date().toISOString(), l.id).run();
  return json({ ok: true, projeto: { ...vitrine(p, JSON.parse(l.opcoes)), ate: l.ate } });
}

export async function rotasLinks({ env, u, request, url, json, plano }) {
  const db = env.DB, acao = url.pathname.slice('/api/conta/acompanhar'.length).replace(/^\//, ''), agora = new Date().toISOString();
  await garantirLinks(db);
  const lista = async () => ((await db.prepare('SELECT id, espaco_id, projeto_id, opcoes, ate, criado_em, visitas, visto_em FROM links_projeto WHERE usuario_id = ? AND ate >= ? ORDER BY criado_em DESC').bind(u.id, hoje()).all()).results || []).map(l => ({ ...l, opcoes: JSON.parse(l.opcoes) }));
  if (request.method === 'GET' && !acao) return json({ ok: true, links: await lista(), limite: LIMITE[await plano(u.id)] });
  if (request.method !== 'POST') return json({ ok: false, erro: 'Rota não encontrada.' }, 404);
  const b = await request.json().catch(() => ({}));
  if (acao === 'criar') {
    const nome = await plano(u.id), max = LIMITE[nome], espaco = b.espaco_id ? String(b.espaco_id) : null, projeto = String(b.projeto_id || ''), ate = String(b.ate || '');
    if (!max) return json({ ok: false, plano: 'equipe', erro: 'O link de acompanhamento faz parte dos planos Time e Pro.' }, 402);
    if (!dataOk(ate) || ate < hoje() || ate > new Date(Date.now() + 366 * 864e5).toISOString().slice(0, 10)) return json({ ok: false, erro: 'Escolha até quando o link vale, no máximo 1 ano.' }, 400);
    const p = await lerProjeto(db, u.id, espaco, projeto); if (!p) return json({ ok: false, erro: 'Projeto não encontrado. Se ele acabou de ser criado, aguarde a sincronização e tente de novo.' }, 404);
    if ((await lista()).length >= max) return json({ ok: false, plano: nome === 'equipe' ? 'pro' : null, erro: nome === 'equipe' ? 'O plano Time tem 1 link ativo por vez. Desligue o atual ou passe para o Pro.' : 'Você chegou ao limite de links ativos. Desligue um para criar outro.' }, 409);
    const codigo = codigoNovo(), id = crypto.randomUUID(), opcoes = opcoesDe(b.opcoes);
    await db.prepare('INSERT INTO links_projeto (id, resumo, usuario_id, espaco_id, projeto_id, opcoes, ate, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(id, await resumo(codigo), u.id, espaco, projeto, JSON.stringify(opcoes), ate, agora).run();
    return json({ ok: true, codigo, links: await lista(), previa: vitrine(p, opcoes) });
  }
  if (acao === 'desligar') { await db.prepare('DELETE FROM links_projeto WHERE id = ? AND usuario_id = ?').bind(String(b.id || ''), u.id).run(); return json({ ok: true, links: await lista() }); }
  return json({ ok: false, erro: 'Rota não encontrada.' }, 404);
}
