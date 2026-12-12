const caminho = '/api/conta/espacos/documentos';
const chave = id => 'documentos/v1/' + id;
const maxArquivo = 5 * 1024 * 1024;
const limites = { acesso: 2000, envio: 100, download: 500 };

const formatos = new Map([
  ['pdf', ['application/pdf', [37, 80, 68, 70, 45]]],
  ['png', ['image/png', [137, 80, 78, 71, 13, 10, 26, 10]]],
  ['jpg', ['image/jpeg', [255, 216, 255]]],
  ['jpeg', ['image/jpeg', [255, 216, 255]]],
  ['docx', ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', [80, 75, 3, 4]]],
  ['xlsx', ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', [80, 75, 3, 4]]],
  ['pptx', ['application/vnd.openxmlformats-officedocument.presentationml.presentation', [80, 75, 3, 4]]],
  ['txt', ['text/plain', null]]
]);

function habilitado(env) {
  return env.NF_DOCUMENTOS === 'ativo' && !!env.DOCUMENTOS;
}

function sql(env, consulta, ...params) {
  const stmt = env.DB.prepare(consulta);
  return params.length ? stmt.bind(...params) : stmt;
}

const equipe = "FROM membros m JOIN espacos e ON e.id = m.espaco_id WHERE m.espaco_id = ? AND m.usuario_id = ? AND e.tipo = 'espaco'";

async function consumir(env, tipo) {
  const r = await sql(env, `INSERT INTO documentos_orcamento (tipo, dia, usos) VALUES (?, date('now'), 1)
    ON CONFLICT(tipo) DO UPDATE SET dia = excluded.dia,
      usos = CASE WHEN documentos_orcamento.dia = excluded.dia THEN usos + 1 ELSE 1 END
    WHERE documentos_orcamento.dia < excluded.dia OR (documentos_orcamento.dia = excluded.dia AND usos < ?)`,
    tipo, limites[tipo]).run();
  return r.meta.changes === 1;
}

async function lerArquivo(body, tamanho) {
  if (!body) return null;
  const reader = body.getReader();
  const dados = new Uint8Array(tamanho);
  let usados = 0;
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) return usados === tamanho ? dados : null;
      if (value.byteLength > tamanho - usados) {
        await reader.cancel();
        return null;
      }
      dados.set(value, usados);
      usados += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
}

function formatoValido(dados, assinatura) {
  if (assinatura) return assinatura.every((byte, i) => dados[i] === byte);
  try {
    return !new TextDecoder('utf-8', {fatal: true}).decode(dados).includes('\0');
  } catch {
    return false;
  }
}

export async function documentosEquipe(request, env, url, usuarioId, cors) {
  const headers = {...cors, 'Cache-Control': 'private, no-store'};
  const json = (body, status = 200) => Response.json(body, {status, headers});
  const erro = (status, mensagem, codigo) => json({ok: false, erro: mensagem, codigo}, status);
  const indisponivel = () => erro(503, 'Documentos está temporariamente indisponível.', 'indisponivel');
  if (!habilitado(env)) return erro(503, 'Documentos ainda não está ativado.', 'desativado');

  const id = url.searchParams.get('espaco') || '';
  const doc = url.searchParams.get('documento') || '';
  const rota = url.pathname.slice(caminho.length);
  const operacao = {
    'GET ': 'lista', 'GET /baixar': 'download', 'POST /enviar': 'envio', 'POST /excluir': 'excluir'
  }[request.method + ' ' + rota];
  if (!operacao) return erro(404, 'Operação não encontrada.');
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id)) return erro(400, 'Informe uma equipe válida.');
  if ((operacao === 'download' || operacao === 'excluir') && !/^[a-f0-9-]{36}$/.test(doc)) {
    return erro(400, 'Informe um documento válido.');
  }

  try {
    const membro = await sql(env, 'SELECT m.papel ' + equipe, id, usuarioId).first();
    if (!['dono', 'membro'].includes(membro?.papel)) return erro(403, 'Você não tem acesso aos documentos desta equipe.');
    const limite = () => erro(429, 'Limite diário de Documentos atingido. Tente novamente após 00:00 UTC.');
    if (!await consumir(env, 'acesso')) return limite();

    if (operacao === 'lista') {
      const {results} = await sql(env, `SELECT d.id, d.nome, d.bytes, d.criado_em,
        (d.autor_id = ? OR m.papel = 'dono') AS pode_excluir
        FROM documentos_equipe d JOIN membros m ON m.espaco_id = d.espaco_id AND m.usuario_id = ?
        WHERE d.espaco_id = ? AND d.estado = 'pronto' ORDER BY d.criado_em DESC, d.id DESC LIMIT 50`,
        usuarioId, usuarioId, id).all();
      return json({ok: true, documentos: results});
    }

    if (operacao === 'excluir') {
      const r = await sql(env, `UPDATE documentos_equipe SET estado = 'excluir', nome = NULL, autor_id = NULL
        WHERE id = ? AND espaco_id = ? AND estado = 'pronto' AND EXISTS
        (SELECT 1 ${equipe} AND (m.papel = 'dono' OR documentos_equipe.autor_id = ?))`,
        doc, id, id, usuarioId, usuarioId).run();
      return r.meta.changes === 1 ? json({ok: true}, 202) : erro(404, 'Documento indisponível para exclusão.');
    }

    if (operacao === 'download') {
      const arq = await sql(env, `SELECT nome FROM documentos_equipe WHERE id = ? AND espaco_id = ?
        AND estado = 'pronto' AND EXISTS (SELECT 1 ${equipe})`, doc, id, id, usuarioId).first();
      if (!arq) return erro(404, 'Documento não encontrado.');
      if (!await consumir(env, 'download')) return limite();
      const objeto = await env.DOCUMENTOS.get(chave(doc));
      if (!objeto) return erro(404, 'Documento não encontrado.');
      let podeBaixar;
      try {
        podeBaixar = await sql(env, `SELECT 1 FROM documentos_equipe WHERE id = ? AND espaco_id = ?
          AND estado = 'pronto' AND EXISTS (SELECT 1 ${equipe})`, doc, id, id, usuarioId).first();
      } finally {
        if (!podeBaixar) await objeto.body.cancel();
      }
      if (!podeBaixar) return erro(404, 'Documento não encontrado.');
      const codificado = encodeURIComponent(arq.nome).replace(/['()*]/g,
        c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
      return new Response(objeto.body, {headers: {
        ...headers, 'Content-Type': 'application/octet-stream',
        'Content-Disposition': "attachment; filename*=UTF-8''" + codificado,
        'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'"
      }});
    }

    const tamanho = Number(url.searchParams.get('bytes'));
    if (!Number.isSafeInteger(tamanho) || tamanho < 1 || tamanho > maxArquivo) {
      return erro(413, 'Envie um arquivo de até 5 MiB.');
    }
    let nome;
    try { nome = decodeURIComponent(request.headers.get('X-NowFind-Nome') || '').normalize('NFC').trim(); }
    catch { return erro(400, 'Nome de arquivo inválido.'); }
    if (!nome || nome.length > 160 || /[\p{Cc}\p{Cf}\\/]/u.test(nome)) return erro(400, 'Nome de arquivo inválido.');
    const formato = formatos.get(nome.split('.').pop().toLowerCase());
    if (!formato || !nome.includes('.')) return erro(415, 'Formato de arquivo não permitido.');
    if (!await consumir(env, 'envio')) return limite();
    const dados = await lerArquivo(request.body, tamanho);
    if (!dados) return erro(400, 'O tamanho do conteúdo difere do tamanho informado.');
    if (!formatoValido(dados, formato[1])) return erro(415, 'O conteúdo não corresponde à extensão informada.');

    const arquivoId = crypto.randomUUID();
    const criado = new Date().toISOString();
    const reserva = await sql(env, `INSERT INTO documentos_equipe
      (id, espaco_id, mime, bytes, criado_em, estado) SELECT ?, ?, ?, ?, ?, 'reservado'
      WHERE EXISTS (SELECT 1 ${equipe} AND m.papel IN ('dono', 'membro'))`,
      arquivoId, id, formato[0], tamanho, criado, id, usuarioId).run();
    if (reserva.meta.changes !== 1) return erro(403, 'Seu acesso a esta equipe mudou.');

    // Se o Worker parar durante o PUT, a reserva continua ocupando a cota.
    // Um resultado ambíguo é reconciliado offline antes de liberar espaço.
    await env.DOCUMENTOS.put(chave(arquivoId), dados, {storageClass: 'Standard'});
    const salvo = await sql(env, `UPDATE documentos_equipe SET estado = 'pronto', nome = ?, autor_id = ?
      WHERE id = ? AND estado = 'reservado' AND EXISTS
        (SELECT 1 ${equipe} AND m.papel IN ('dono', 'membro'))`,
      nome, usuarioId, arquivoId, id, usuarioId).run();
    if (salvo.meta.changes !== 1) {
      await sql(env, "UPDATE documentos_equipe SET estado = 'excluir' WHERE id = ? AND estado = 'reservado'", arquivoId).run();
      return erro(403, 'Seu acesso a esta equipe mudou.');
    }
    return json({ok: true, documento: {id: arquivoId}}, 201);
  } catch (e) {
    if (String(e.message).includes('DOCUMENTOS_CAPACIDADE')) {
      return erro(409, 'O limite de armazenamento da equipe ou do NowFind foi atingido.');
    }
    console.error('documentos_operacao_indisponivel');
    return indisponivel();
  }
}

export async function limparDocumentos(env) {
  if (!habilitado(env)) return;
  const {results} = await sql(env, "SELECT id FROM documentos_equipe WHERE estado = 'excluir' ORDER BY id LIMIT 100").all();
  if (!results.length) return;
  const ids = results.map(r => r.id);
  await env.DOCUMENTOS.delete(ids.map(chave));
  await sql(env, `DELETE FROM documentos_equipe WHERE estado = 'excluir' AND id IN (${ids.map(() => '?').join(',')})`, ...ids).run();
}
