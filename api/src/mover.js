// Mover um projeto entre Pessoal, Profissional e os espaços compartilhados.
// Tudo que muda no banco vai num lote só: ou o projeto chega inteiro do outro lado, ou nada muda.
import {garantirChat, apagarConversas} from './tela.js';
import {garantirFalta, apagarFalta} from './falta.js';
import {garantirLinks, apagarLinks} from './acompanhar.js';
import {garantirArquivos, apagarArquivos} from './arquivos.js';

const LOCAIS = ['pessoal', 'profissional'], ESTADOS = ['aberto', 'visto', 'fora', 'tarefa'];
const aparar = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);

export async function rotasMover({ env, u, request, url, json, papelNoEspaco, tipoDoEspaco }) {
  const db = env.DB, erro = (texto, s, mais) => json({ ok: false, erro: texto, ...mais }, s), agora = new Date().toISOString();
  await garantirChat(db); await garantirFalta(db); await garantirLinks(db); await garantirArquivos(db);
  const lista = async (sql, ...p) => (await db.prepare(sql).bind(...p).all()).results || [];
  const contar = async (sql, ...p) => Number((await db.prepare(sql).bind(...p).first())?.n || 0);
  // riscos e histórico dos projetos pessoais ficam nesta chave, que só a própria pessoa abre
  const chave = l => LOCAIS.includes(l) ? 'pessoal:' + u.id + ':' + l : l;
  const membros = e => lista('SELECT m.usuario_id AS id, us.nome FROM membros m JOIN usuarios us ON us.id = m.usuario_id WHERE m.espaco_id = ? ORDER BY us.nome', e);
  // no projeto avulso, a agenda, a conversa e os riscos são todos dele
  const doProjeto = avulso => avulso ? 'espaco_id = ?1 AND ?2 = ?2' : 'espaco_id = ?1 AND projeto_id = ?2';
  const ler = (e, p) => db.prepare('SELECT conteudo, versao FROM projetos_espaco WHERE espaco_id = ? AND id = ?').bind(e, p).first();
  async function conversa(e, p, avulso) {
    const onde = avulso ? 'espaco_id = ?1 AND ?2 = ?2' : 'espaco_id = ?1 AND canal = ?2';
    return { mensagens: await contar('SELECT COUNT(*) n FROM mensagens_espaco WHERE ' + onde, e, p) };
  }

  const b = request.method === 'POST' ? await request.json().catch(() => ({})) : null, ler1 = k => String((b ? b[k] : url.searchParams.get(k)) || '');
  const de = ler1('de'), projeto = ler1('projeto_id'), deLocal = LOCAIS.includes(de);
  if (!projeto || !de) return erro('Projeto não informado.', 400);

  let avulso = false;
  if (!deLocal) {
    const papel = await papelNoEspaco(de);
    // o conteúdo é de quem participa; tirar do espaço, só o dono
    if (!papel) return erro('Você não participa deste espaço.', 403);
    if (papel !== 'dono') return erro('Só o dono do espaço pode mover projetos dele.', 403);
    const tipo = await tipoDoEspaco(de); if (tipo !== 'espaco' && tipo !== 'projeto') return erro('Projeto não encontrado.', 404);
    avulso = tipo === 'projeto';
  }

  /* o que existe ligado ao projeto, para avisar antes de mover */
  if (request.method === 'GET') {
    if (deLocal) return json({ ok: true, eventos: await contar('SELECT COUNT(*) n FROM evento_projeto WHERE usuario_id = ? AND projeto_id = ?', u.id, projeto) });
    const x = await ler(de, projeto); if (!x) return erro('Projeto não encontrado.', 404);
    const pontos = await lista('SELECT id, texto, porque, tarefa, origem, vistos, de, estado, tarefa_id FROM falta_pontos WHERE espaco_id = ? AND projeto_id = ? ORDER BY criado_em LIMIT 200', de, projeto);
    const arquivos = await lista('SELECT id, tarefa_id, nome, tipo, tamanho, criado_em FROM projeto_arquivos WHERE espaco_id = ? AND projeto_id = ?', de, projeto);
    return json({ ok: true, arquivos, conteudo: x.conteudo, versao: x.versao, pontos, pessoas: await membros(de), ...(await conversa(de, projeto, avulso)),
      eventos: await contar('SELECT COUNT(*) n FROM agenda_espaco WHERE ' + doProjeto(avulso), de, projeto),
      rodada: !!(await db.prepare("SELECT 1 FROM falta_rodadas WHERE espaco_id = ? AND projeto_id = ? AND estado IN ('aberta', 'montando')").bind(de, projeto).first()) });
  }
  if (request.method !== 'POST') return erro('Rota não encontrada.', 404);

  const para = String(b.para || ''), paraLocal = LOCAIS.includes(para), A = chave(de), Z = chave(para);
  if (!para || para === de) return erro('Escolha outro ambiente.', 400);
  let gente = [];
  if (!paraLocal) {
    if (!(await papelNoEspaco(para))) return erro('Você não participa do espaço escolhido.', 403);
    const tipo = await tipoDoEspaco(para); if (tipo !== 'espaco' && tipo !== 'projeto') return erro('Espaço não encontrado.', 404);
    if (tipo === 'projeto' && await contar('SELECT COUNT(*) n FROM projetos_espaco WHERE espaco_id = ?', para)) return erro('Um projeto avulso tem um único projeto.', 403);
    if (await ler(para, projeto)) return erro('Este projeto já está no espaço escolhido.', 409, { ja: true });
    gente = await membros(para);
  }

  const passos = [], p = (sql, ...v) => passos.push(db.prepare(sql).bind(...v));
  let nome = aparar(b.nome, 160), conversaVai = false;

  if (deLocal && !paraLocal) {
    const texto = String(b.conteudo || ''); let d = null; try { d = JSON.parse(texto); } catch {}
    if (!d || !Array.isArray(d.tarefas) || d.id !== projeto) return erro('Projeto sem conteúdo.', 400);
    // no espaço, os pontos de "O que falta" ficam no servidor
    const itens = Array.isArray(d.falta?.itens) ? d.falta.itens.slice(-80) : []; delete d.falta; nome = aparar(d.nome, 160);
    const conteudo = JSON.stringify(d);
    if (conteudo.length > 1800000) return erro('Este projeto ficou grande demais para sincronizar.', 413);
    p('INSERT INTO projetos_espaco (id, espaco_id, conteudo, versao, atualizado_em) VALUES (?, ?, ?, 1, ?)', projeto, para, conteudo, agora);
    for (const x of itens) if (x && aparar(x.texto, 1)) p('INSERT INTO falta_pontos (id, espaco_id, projeto_id, rodada_id, texto, porque, tarefa, origem, vistos, de, estado, tarefa_id, criado_em, atualizado_em) VALUES (?, ?, ?, NULL, ?, ?, ?, ?, 1, 1, ?, ?, ?, ?)',
      crypto.randomUUID(), para, projeto, aparar(x.texto, 300), aparar(x.porque, 600), aparar(x.tarefa, 200), x.origem === 'ia' ? 'ia' : 'equipe', ESTADOS.includes(x.estado) ? x.estado : 'aberto', x.tarefaId ? String(x.tarefaId) : null, x.em || agora, agora);
  }

  if (!deLocal) {
    const x = await ler(de, projeto); if (!x) return erro('Projeto não encontrado.', 404, { sumiu: true });
    if (Number(b.versao) !== Number(x.versao)) return erro('Alguém mudou este projeto agora há pouco.', 409, { conflito: true });
    if (await db.prepare("SELECT 1 FROM falta_rodadas WHERE espaco_id = ? AND projeto_id = ? AND estado IN ('aberta', 'montando')").bind(de, projeto).first()) return erro('Há uma rodada de “O que falta” aberta neste projeto. Termine ou cancele a rodada antes de mover.', 409, { rodada: true });
    let d = {}; try { d = JSON.parse(x.conteudo); } catch {}
    // só sai do espaço depois que a cópia está guardada nos dados da pessoa, com todas as tarefas
    if (paraLocal) {
      let meus = {}; try { meus = JSON.parse((await db.prepare('SELECT conteudo FROM dados_usuario WHERE usuario_id = ?').bind(u.id).first())?.conteudo || '{}'); } catch {}
      const tenho = new Set((meus.itens || []).filter(i => i && i.projetoId === projeto).map(i => i.id));
      if (!(meus.projetos || []).some(q => q && q.id === projeto && q.tipo === para) || !(d.tarefas || []).every(t => tenho.has(t.id))) return erro('A cópia do projeto ainda não chegou à sua conta. Tente de novo em instantes.', 409, { espere: true });
    }
    // os arquivos do espaço vão para o aparelho; só são apagados daqui quando todos já foram copiados
    if (paraLocal) { const q = await contar('SELECT COUNT(*) n FROM projeto_arquivos WHERE espaco_id = ? AND projeto_id = ?', de, projeto); if (q !== Number(b.arquivos || 0)) return erro('Os arquivos deste projeto ainda não foram copiados.', 409, { arquivos: q }); }
    if (avulso) d.nome = aparar((await db.prepare('SELECT nome FROM espacos WHERE id = ?').bind(de).first())?.nome, 160) || d.nome;
    nome = aparar(d.nome, 160);
    const vem = (await membros(de)).map(m => m.id), { mensagens } = await conversa(de, projeto, avulso);
    // a conversa só acompanha o projeto quando ninguém novo passaria a ler o que foi escrito
    conversaVai = avulso && !paraLocal && gente.every(g => vem.includes(g.id));
    if (avulso && mensagens && !conversaVai && !b.apagar_conversa) return erro('A conversa deste projeto não pode ir junto.', 409, { mensagens });
    // se outra pessoa gravou neste instante, a versão não bate, o conteúdo vira nulo e o lote inteiro é desfeito
    if (paraLocal) p('UPDATE projetos_espaco SET conteudo = CASE WHEN versao = ? THEN conteudo ELSE NULL END WHERE espaco_id = ? AND id = ?', x.versao, de, projeto);
    else p('INSERT INTO projetos_espaco (id, espaco_id, conteudo, versao, atualizado_em) SELECT id, ?, CASE WHEN versao = ? THEN ? ELSE NULL END, versao + 1, ? FROM projetos_espaco WHERE espaco_id = ? AND id = ?', para, x.versao, JSON.stringify(d), agora, de, projeto);

    if (paraLocal) {
      const nomes = Object.fromEntries((await membros(de)).map(m => [m.id, m.nome]));
      for (const e of await lista('SELECT * FROM agenda_espaco WHERE ' + doProjeto(avulso), de, projeto)) {
        let quem = []; try { quem = JSON.parse(e.participantes || '[]').filter(i => i !== u.id && nomes[i]).map(i => nomes[i]); } catch {}
        p("INSERT INTO eventos (id, usuario_id, titulo, tipo, inicio, fim, dia_inteiro, local, descricao, lembrete_minutos, repeticao, criado_em, atualizado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 'nenhuma', ?, ?)",
          e.id, u.id, e.titulo, para, e.inicio, e.fim, e.dia_inteiro, e.local, [e.descricao || '', quem.length ? 'Com ' + quem.join(', ') : ''].filter(Boolean).join('\n') || null, e.criado_em, agora);
        p('INSERT INTO evento_projeto (evento_id, usuario_id, projeto_id, projeto_nome, ambiente) VALUES (?, ?, ?, ?, ?)', e.id, u.id, projeto, nome, para);
      }
      p('DELETE FROM agenda_espaco WHERE ' + doProjeto(avulso), de, projeto);
      passos.push(...apagarArquivos(db, de, projeto), ...apagarFalta(db, de, projeto)); // os pontos já foram guardados dentro do projeto
    } else {
      p('UPDATE agenda_espaco SET espaco_id = ?3, projeto_id = ?2, projeto_nome = ?4 WHERE ' + doProjeto(avulso), de, projeto, para, nome);
      p('UPDATE projeto_arquivos SET espaco_id = ? WHERE espaco_id = ? AND projeto_id = ?', para, de, projeto);
      p('UPDATE falta_rodadas SET espaco_id = ? WHERE espaco_id = ? AND projeto_id = ?', para, de, projeto);
      p('UPDATE falta_pontos SET espaco_id = ? WHERE espaco_id = ? AND projeto_id = ?', para, de, projeto);
    }
    // conversa: num espaço, passa para a conversa de todos, com as mesmas pessoas que já a liam
    p('DELETE FROM chat_sinais WHERE tela_id IN (SELECT id FROM chat_telas WHERE espaco_id = ? AND (canal = ? OR ?))', de, projeto, avulso ? 1 : 0);
    p('DELETE FROM chat_telas WHERE espaco_id = ? AND (canal = ? OR ?)', de, projeto, avulso ? 1 : 0);
    if (!avulso) {
      p("UPDATE mensagens_espaco SET canal = '' WHERE espaco_id = ? AND canal = ?", de, projeto);
      p('DELETE FROM chat_canal_leitura WHERE espaco_id = ? AND canal = ?', de, projeto);
    } else if (conversaVai) {
      p('UPDATE chat_anexos SET espaco_id = ? WHERE espaco_id = ?', para, de);
      p('UPDATE mensagens_espaco SET espaco_id = ?, canal = ? WHERE espaco_id = ?', para, projeto, de);
      for (const g of gente) p('INSERT OR REPLACE INTO chat_canal_leitura (espaco_id, canal, usuario_id, ultimo_id) SELECT ?1, ?2, ?3, COALESCE(MAX(id), 0) FROM mensagens_espaco WHERE espaco_id = ?1 AND canal = ?2', para, projeto, g.id);
    }
  }

  // riscos, tarefas de risco e histórico de prazos acompanham o projeto
  p(`UPDATE diag_tarefas SET espaco_id = ?3 WHERE espaco_id = ?1 AND (${avulso ? '?2 = ?2' : 'diag_id IN (SELECT id FROM diag_registros WHERE espaco_id = ?1 AND projeto_id = ?2)'})`, A, projeto, Z);
  p('UPDATE diag_registros SET espaco_id = ?3, projeto_id = ?2, projeto_nome = ?4 WHERE ' + doProjeto(avulso), A, projeto, Z, nome);
  p('UPDATE OR REPLACE diag_hist SET espaco_id = ? WHERE espaco_id = ? AND projeto_id = ?', Z, A, projeto);

  // links de acompanhamento continuam valendo para quem segue com o projeto
  if (paraLocal) p('UPDATE links_projeto SET espaco_id = NULL WHERE usuario_id = ? AND projeto_id = ? AND espaco_id IS ?', u.id, projeto, deLocal ? null : de);
  else p('UPDATE links_projeto SET espaco_id = ?1 WHERE projeto_id = ?2 AND espaco_id IS ?3 AND usuario_id IN (SELECT usuario_id FROM membros WHERE espaco_id = ?1) AND (?3 IS NOT NULL OR usuario_id = ?4)', para, projeto, deLocal ? null : de, u.id);
  if (deLocal && paraLocal) {
    p('UPDATE eventos SET tipo = ? WHERE usuario_id = ? AND id IN (SELECT evento_id FROM evento_projeto WHERE usuario_id = ? AND projeto_id = ?)', para, u.id, u.id, projeto);
    p('UPDATE evento_projeto SET ambiente = ? WHERE usuario_id = ? AND projeto_id = ?', para, u.id, projeto);
  }

  if (!deLocal) {
    passos.push(apagarLinks(db, de, projeto));
    p('DELETE FROM projetos_espaco WHERE espaco_id = ? AND id = ?', de, projeto);
    // o espaço do projeto avulso existia só para ele
    if (avulso) {
      passos.push(...apagarArquivos(db, de), ...apagarConversas(db, de), ...apagarFalta(db, de), apagarLinks(db, de));
      for (const t of ['chat_anexos', 'mensagens_espaco', 'chat_leitura', 'convites', 'membros']) p('DELETE FROM ' + t + ' WHERE espaco_id = ?', de);
      p('DELETE FROM espacos WHERE id = ?', de);
    }
  }
  try { await db.batch(passos); }
  catch (e) {
    if (/NOT NULL/i.test(String(e?.message)) && /conteudo/.test(String(e.message))) return erro('Alguém mudou este projeto agora há pouco.', 409, { conflito: true });
    throw e;
  }
  return json({ ok: true, espaco_id: paraLocal ? null : para, versao: deLocal ? 1 : Number(b.versao) + 1 });
}
