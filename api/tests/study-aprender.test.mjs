import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Miniflare} from 'miniflare';
import worker from '../src/index.js';
import {limparPerguntas} from '../src/estudo.js';

const TEXTO = 'A fase clara da fotossíntese acontece nos tilacoides e libera oxigênio. A fase escura acontece no estroma e produz glicose com ATP e NADPH.';
const boa = n => ({pergunta: 'Pergunta ' + n + '?', resposta: 'Certa ' + n, erradas: ['A' + n, 'B' + n, 'C' + n], explicacao: 'Porque sim.'});

async function montar(t) {
  const mf = new Miniflare({workers:[{config:{name:"isolated",compatibilityDate:"2026-10-23",manifest:{mainModule:"index.js",modules:{"index.js":{type:"esm",contents:"export default {fetch(){return new Response('isolated')}}"}}},env:{DB:{type:"d1",id:"synthetic-estudos"}}}}],telemetry:{enabled:false}});
  t.after(() => mf.dispose());
  const DB = await mf.getD1Database('DB');
  const meta = JSON.stringify({materias: [{id: 'm1', nome: 'Biologia'}], provas: [
    {id: 'p1', materiaId: 'm1', tipo: 'prova', data: '2027-03-11', hora: '08:00', local: 'Sala 2', titulo: ''},
    {id: 'p2', materiaId: 'm1', tipo: 'trabalho', data: '2027-03-13', titulo: 'Maquete'},
    {id: 'p3', materiaId: 'm1', tipo: 'prova', data: '2027-03-14'},
    {id: 'p4', materiaId: 'zz', tipo: 'simulado', data: '2027-03-17', hora: ''}], postits: [], excluidos: {}});
  for (const s of [
    'CREATE TABLE usuarios(id TEXT PRIMARY KEY,nome TEXT,email TEXT,plano TEXT,plano_ate TEXT)',
    "INSERT INTO usuarios VALUES('u','Ana','ana@example.invalid','gratis',NULL),('v','Bia','bia@example.invalid','equipe',NULL),('x','Caio','caio@example.invalid','gratis',NULL)",
    'CREATE TABLE sessoes(token TEXT,usuario_id TEXT,expira_em TEXT)',
    "INSERT INTO sessoes VALUES('su','u','2099-01-01'),('sv','v','2099-01-01'),('sx','x','2099-01-01')",
    'CREATE TABLE espacos(id TEXT PRIMARY KEY,nome TEXT,dono_id TEXT,criado_em TEXT,tipo TEXT)',
    'CREATE TABLE membros(espaco_id TEXT,usuario_id TEXT,papel TEXT,criado_em TEXT)',
    "INSERT INTO espacos VALUES('ep','Meus estudos','u','2026-01-01','estudo_pessoal'),('eg','Turma ENEM','v','2026-01-01','estudo'),('et','Firma','u','2026-01-01','espaco')",
    "INSERT INTO membros VALUES('ep','u','dono',''),('eg','v','dono',''),('eg','u','membro',''),('et','u','dono','')",
    'CREATE TABLE projetos_espaco(id TEXT,espaco_id TEXT,conteudo TEXT,versao INTEGER,atualizado_em TEXT,PRIMARY KEY(id,espaco_id))',
    'CREATE TABLE uso_ia(usuario_id TEXT,dia TEXT,usos INTEGER,PRIMARY KEY(usuario_id,dia))',
    'CREATE TABLE push_chaves(id INTEGER PRIMARY KEY,publica TEXT,privada TEXT,criado_em TEXT)',
    'CREATE TABLE push_prefs(usuario_id TEXT PRIMARY KEY,eventos INTEGER,padrao_min INTEGER,espaco_min INTEGER,resumo_hora TEXT,prazos INTEGER,tz TEXT,atualizado_em TEXT)',
    'CREATE TABLE push_enviados(chave TEXT PRIMARY KEY,enviado_em TEXT)',
    'CREATE TABLE push_inscricoes(id TEXT,usuario_id TEXT,endpoint TEXT,p256dh TEXT,auth TEXT,ultimo_ok_em TEXT,falhas INTEGER)'
  ]) await DB.prepare(s).run();
  await DB.prepare("INSERT INTO projetos_espaco VALUES('meta','ep',?,1,'')").bind(meta).run();
  await DB.prepare("INSERT INTO projetos_espaco VALUES('meta','eg',?,1,'')").bind(JSON.stringify({materias: [], provas: [{id: 'g1', tipo: 'prova', data: '2027-03-11', titulo: 'P1 da turma'}]})).run();
  await DB.prepare("INSERT INTO projetos_espaco VALUES('meta','et','isto não é json',1,'')").run();
  const env = {DB, AI: {run: async () => ({response: JSON.stringify({perguntas: [boa(1), boa(2)]})})}};
  const call = (path, body, token = 'su') => worker.fetch(new Request('https://test.invalid/api/conta' + path, {
    method: body ? 'POST' : 'GET', headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + token}, body: body ? JSON.stringify(body) : undefined
  }), env).then(async r => ({status: r.status, j: await r.json()}));
  return {DB, env, call};
}

test('perguntas da IA: só entra o que dá para usar', () => {
  const r = limparPerguntas({perguntas: [boa(1), {...boa(1), pergunta: ' pergunta 1 '}, {pergunta: 'Sem resposta?'}, {pergunta: 'Q?', resposta: 'Sim', erradas: ['sim.', 'Não', 'Talvez']}, boa(9)]}, 10, ['Pergunta 9?']);
  assert.deepEqual(r.map(x => [x.pergunta, x.erradas.length]), [['Pergunta 1?', 3], ['Q?', 0]], 'repetida, sem resposta e já existente ficam fora; alternativa igual à certa não vira opção');
  assert.deepEqual(limparPerguntas(null, 5), []);
});

test('Grátis tem 3 amostras na conta toda; falha e material curto não gastam', async t => {
  const {DB, env, call} = await montar(t), pedir = (tk) => call('/estudo/cartoes', {materia: 'Biologia', titulo: 'Fotossíntese', texto: TEXTO, quantidade: 5}, tk);
  assert.deepEqual((await call('/estudo/ia')).j, {ok: true, pago: false, amostras: 3, restantes: 3});
  assert.equal((await call('/estudo/cartoes', {texto: 'curto'})).status, 400);
  const ia = env.AI.run;
  env.AI.run = async () => { throw new Error('fora do ar'); };
  assert.equal((await pedir()).status, 502);
  env.AI.run = ia;
  const um = await pedir();
  assert.equal(um.status, 200); assert.equal(um.j.perguntas.length, 2); assert.equal(um.j.restantes, 2);
  const juntos = await Promise.all([pedir(), pedir(), pedir(), pedir()]);
  assert.equal(juntos.filter(r => r.status === 200).length, 2, 'pedidos simultâneos não passam do limite');
  const fim = await pedir();
  assert.equal(fim.status, 403); assert.equal(fim.j.precisa_plano, true); assert.equal(fim.j.restantes, 0);
  assert.equal((await call('/estudo/assuntos', {conteudo: 'Tudo'})).j.precisa_plano, true);
  assert.equal((await call('/ia/estudo', {pergunta: 'Oi?', trechos: [{texto: TEXTO}]})).j.precisa_plano, true);
  assert.equal((await DB.prepare("SELECT usos FROM uso_ia WHERE usuario_id='u'").first()).usos, 3);
});

test('Time usa a cota do dia e o tutor recebe a conversa', async t => {
  const {DB, env, call} = await montar(t), pedidos = [];
  env.AI.run = async (m, p) => { pedidos.push(p.messages); return {response: p.messages[0].content.includes('"assuntos"') ? '{"assuntos":["Fase clara","fase clara","Fase escura"]}' : p.messages[0].content.includes('tutor') ? 'Mais simples assim.' : JSON.stringify({perguntas: [boa(1)]})}; };
  const c = await call('/estudo/cartoes', {texto: TEXTO, quantidade: 5, evitar: ['Pergunta 5?']}, 'sv');
  assert.equal(c.j.restantes, null);
  assert.match(pedidos[0][1].content, /não repita\):\n- Pergunta 5\?/);
  assert.deepEqual((await call('/estudo/assuntos', {materia: 'Bio', conteudo: 'Fotossíntese'}, 'sv')).j.assuntos, ['Fase clara', 'Fase escura']);
  const conversa = [{de: 'eu', texto: 'O que é a fase clara?'}, {de: 'tutor', texto: 'Ela ocorre nos tilacoides.'}];
  assert.equal((await call('/ia/estudo', {pergunta: 'Explica mais fácil', conversa, trechos: [{titulo: 'Aula', texto: TEXTO}]}, 'sv')).j.resposta, 'Mais simples assim.');
  assert.deepEqual(pedidos[2].map(m => m.role), ['system', 'user', 'assistant', 'user']);
  assert.equal((await DB.prepare("SELECT SUM(usos) n FROM uso_ia WHERE usuario_id='v'").first()).n, 3);
});

test('provas da área pessoal e dos grupos vão para a agenda, sem as de quem não participa', async t => {
  const {call} = await montar(t);
  const r = await call('/estudo/provas?inicio=2027-03-10&fim=2027-03-15');
  assert.deepEqual(r.j.provas.map(p => [p.id, p.nome, p.hora, p.grupo]).sort(), [['g1', 'P1 da turma', '', 'Turma ENEM'], ['p1', 'Prova de Biologia', '08:00', ''], ['p2', 'Maquete · Biologia', '', ''], ['p3', 'Prova de Biologia', '', '']]);
  assert.deepEqual((await call('/estudo/provas?inicio=2027-03-10&fim=2027-03-15', null, 'sx')).j.provas, []);
  assert.equal((await call('/estudo/provas?inicio=ontem&fim=2027-03-15')).status, 400);
});

test('aviso de prova sai uma vez às 9h, 7, 3 e 1 dia antes, e pode ser desligado', async t => {
  const {DB, env, call} = await montar(t), enviados = [];
  const par = await crypto.subtle.generateKey({name: 'ECDH', namedCurve: 'P-256'}, true, ['deriveBits']);
  await DB.prepare("INSERT INTO push_inscricoes VALUES('a','u','https://example.invalid/a',?,?,NULL,0)").bind(Buffer.from(await crypto.subtle.exportKey('raw', par.publicKey)).toString('base64url'), Buffer.alloc(16).toString('base64url')).run();
  t.mock.method(globalThis, 'fetch', async url => { enviados.push(url); return new Response('', {status: 201}); });
  const rodar = async iso => {
    t.mock.timers.enable({apis: ['Date'], now: new Date(iso)});
    const tarefas = []; await worker.scheduled({scheduledTime: Date.now()}, env, {waitUntil: p => tarefas.push(p)}); await Promise.all(tarefas);
    t.mock.timers.reset();
  };
  await rodar('2027-03-10T11:59:00Z'); assert.equal(enviados.length, 0, 'antes das 9h de Brasília, nada');
  await rodar('2027-03-10T12:00:00Z'); assert.equal(enviados.length, 4, 'p1 e a prova do grupo amanhã, p2 em 3 dias, p4 em 7 dias; p3, em 4 dias, espera');
  await rodar('2027-03-10T12:01:00Z'); assert.equal(enviados.length, 4, 'não repete');
  const chaves = (await DB.prepare("SELECT chave FROM push_enviados WHERE chave LIKE '%prova:%' ORDER BY chave").all()).results.map(x => JSON.parse(x.chave)[0]);
  assert.deepEqual(chaves, ['prova:g1:2027-03-11:1:u', 'prova:p1:2027-03-11:1:u', 'prova:p2:2027-03-13:3:u', 'prova:p4:2027-03-17:7:u']);
  assert.equal((await call('/push/prefs', {provas: false})).j.prefs.provas, 0);
  assert.equal((await call('/push/prefs', {eventos: true})).j.prefs.provas, 0, 'mexer em outra preferência não religa');
  await rodar('2027-03-13T12:00:00Z'); assert.equal(enviados.length, 4, 'desligado');
  assert.equal((await call('/push/prefs', {provas: true})).j.prefs.provas, 1);
});

test('o progresso de estudo de cada um no grupo é só dele e sai junto com a pessoa', async t => {
  const {DB, call} = await montar(t), gravar = (id, tk) => call('/espacos/projetos', {espaco_id: 'eg', projeto_id: id, conteudo: '{"c":{}}', versao: 0}, tk);
  assert.equal((await gravar('r_u')).j.ok, true); assert.equal((await gravar('r_v', 'sv')).j.ok, true); assert.equal((await gravar('c_m1')).j.ok, true);
  assert.equal((await gravar('r_v')).status, 403);
  assert.deepEqual((await call('/espacos/projetos?id=eg')).j.projetos.map(p => p.id).sort(), ['c_m1', 'meta', 'r_u']);
  assert.equal((await call('/espacos/remover', {espaco_id: 'eg'})).j.ok, true);
  assert.deepEqual((await DB.prepare("SELECT id FROM projetos_espaco WHERE espaco_id='eg' ORDER BY id").all()).results.map(x => x.id), ['c_m1', 'meta', 'r_v']);
});
