import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import worker from '../src/index.js';
function base(){
  const sql=new DatabaseSync(':memory:');
  sql.exec(`CREATE TABLE usuarios(id TEXT PRIMARY KEY,nome,email,plano,plano_ate,senha_hash,senha_salt,criado_em);CREATE TABLE sessoes(token,usuario_id,expira_em);CREATE TABLE dados_usuario(usuario_id TEXT PRIMARY KEY,conteudo,versao);
    CREATE TABLE espacos(id TEXT PRIMARY KEY,nome,dono_id,tipo,criado_em);CREATE TABLE membros(espaco_id,usuario_id,papel,criado_em);CREATE TABLE projetos_espaco(id,espaco_id,conteudo,versao,atualizado_em);
    CREATE TABLE uso_ia(usuario_id,dia,usos,PRIMARY KEY(usuario_id,dia));CREATE TABLE consumo_ia(usuario_id,mes,modelo,chamadas,falhas,sem_medicao,entrada,saida,nanos_usd,PRIMARY KEY(usuario_id,mes,modelo));
    CREATE TABLE diag_hist(espaco_id,projeto_id,tarefa_id,titulo,prazo,status,mudancas_prazo DEFAULT 0,reaberturas DEFAULT 0,ultima_mudanca_em,atualizado_em,PRIMARY KEY(espaco_id,projeto_id,tarefa_id));
    CREATE TABLE diag_registros(id TEXT PRIMARY KEY,espaco_id,tipo,ferramenta,titulo,projeto_id,projeto_nome,severidade,estado,dados,criado_por,criado_em,atualizado_em,concluido_em);
    CREATE TABLE diag_tarefas(id TEXT PRIMARY KEY,espaco_id,diag_id,titulo,descricao,responsavel_id,prazo,status,origem,criado_por,criado_em,atualizado_em);`);
  for(const [n,p] of [['ana','pro'],['bia','equipe'],['caio','gratis']]){sql.prepare('INSERT INTO usuarios(id,nome,email,plano) VALUES(?,?,?,?)').run(n,n[0].toUpperCase()+n.slice(1),n+'@example.invalid',p);sql.prepare("INSERT INTO sessoes VALUES(?,?,'2099-01-01')").run(n,n)}
  const st=(q,p=[])=>({bind:(...a)=>st(q,a.map(x=>x===undefined?null:x)),first:async()=>sql.prepare(q).get(...p)??null,all:async()=>({results:sql.prepare(q).all(...p)}),run:async()=>{if(/^\s*SELECT|RETURNING/i.test(q))return {results:sql.prepare(q).all(...p),meta:{changes:0}};const r=sql.prepare(q).run(...p);return {meta:{changes:Number(r.changes)}}}});
  const env={DB:{prepare:q=>st(q),batch:async l=>{const o=[];for(const s of l)o.push(await s.run());return o}},AI:{run:async()=>{throw Error('sem IA')}}};
  const api=async(quem,rota,corpo)=>{const r=await worker.fetch(new Request('https://t.invalid/api/conta/'+rota,{method:corpo?'POST':'GET',headers:{Authorization:'Bearer '+quem},body:corpo&&JSON.stringify(corpo)}),env,{waitUntil(){}});return {s:r.status,...await r.json()}};
  return {sql,api};
}
const novo=e=>({espaco_id:e,tipo:'preditivo',ferramenta:'riscos_ia',titulo:'Riscos da mudança',projeto_id:'pp',projeto_nome:'Mudança',severidade:'media',estado:'concluido',dados:{riscos:[{texto:'Chuva no dia'}]}});
test('diagnóstico nos projetos pessoais: só a própria pessoa vê, e os dados seguem a conta',async()=>{
  const {sql,api}=base(), meu='pessoal:bia:pessoal';
  const r=await api('bia','diagnostico/salvar',novo(meu)); assert.equal(r.ok,true); const id=r.registro.id;
  const l=await api('bia','diagnostico/lista?espaco='+meu); assert.deepEqual([l.registros.length,l.membros],[1,[{id:'bia',nome:'Bia'}]]);
  assert.equal((await api('bia','diagnostico/lista?espaco=pessoal:bia:profissional')).registros.length,0);
  for(const [rota,corpo] of [['diagnostico/lista?espaco='+meu],['diagnostico/tarefas?espaco='+meu],['diagnostico/salvar',novo(meu)],['diagnostico/excluir',{espaco_id:meu,id}],['diagnostico/snapshot',{espaco_id:meu,itens:[]}],['diagnostico/ia',{espaco_id:meu}]]) assert.equal((await api('ana',rota,corpo)).s,403,rota);
  assert.equal((await api('bia','diagnostico/lista?espaco=pessoal:bia:qualquer')).s,403); assert.equal((await api('bia','diagnostico/lista?espaco=pessoal::pessoal')).s,403);
  assert.equal((await api('bia','diagnostico/tarefas/gerar',{espaco_id:meu,diag_id:id,tarefas:[{titulo:'Ver a previsão do tempo',responsavel_id:'bia'}]})).criadas,1); assert.equal((await api('bia','diagnostico/tarefas/gerar',{espaco_id:meu,diag_id:id,tarefas:[{titulo:'x',responsavel_id:'ana'}]})).s,400);
});
test('no Grátis não se cria diagnóstico; quem já tinha continua vendo e pode excluir',async()=>{
  const {sql,api}=base(), meu='pessoal:bia:pessoal'; const x=await api('caio','diagnostico/salvar',novo('pessoal:caio:pessoal')); assert.deepEqual([x.s,x.plano],[403,true]);
  const id=(await api('bia','diagnostico/salvar',novo(meu))).registro.id; sql.exec("UPDATE usuarios SET plano='gratis' WHERE id='bia'");
  assert.equal((await api('bia','diagnostico/lista?espaco='+meu)).registros.length,1); for(const r of ['salvar','tarefas/gerar','tarefas/salvar','ia']) assert.equal((await api('bia','diagnostico/'+r,{...novo(meu),diag_id:id,id,tarefas:[{titulo:'x'}]})).plano,true,r);
  assert.equal((await api('bia','diagnostico/excluir',{espaco_id:meu,id})).ok,true); assert.equal((await api('bia','diagnostico/lista?espaco='+meu)).registros.length,0);
});
