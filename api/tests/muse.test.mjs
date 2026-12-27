import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import worker from '../src/index.js';

function base(){
  const sql = new DatabaseSync(':memory:');
  sql.exec(`CREATE TABLE usuarios(id TEXT PRIMARY KEY,nome,email,plano,plano_ate);CREATE TABLE sessoes(token,usuario_id,expira_em);
    CREATE TABLE dados_usuario(usuario_id TEXT PRIMARY KEY,conteudo,atualizado_em);
    INSERT INTO usuarios VALUES('ana','Ana','ana@example.invalid','pro',NULL),('bia','Bia','bia@example.invalid','gratis',NULL);
    INSERT INTO sessoes VALUES('sa','ana','2099-01-01'),('sb','bia','2099-01-01');`);
  const dados = {itens:[
    {id:'t1',texto:'Pagar conta',tipo:'pessoal',projetoId:'p1',status:'afazer',prazo:'2020-01-01'},
    {id:'t2',texto:'Relatório',tipo:'profissional',projetoId:null,status:'realizado',prazo:null}],
    projetos:[{id:'p1',nome:'Casa',tipo:'pessoal'}], adesivos:[], library:{x:1}};
  sql.prepare("INSERT INTO dados_usuario VALUES('ana',?,'v1')").run(JSON.stringify(dados));
  sql.prepare("INSERT INTO dados_usuario VALUES('bia','{\"itens\":[{\"id\":\"b1\",\"texto\":\"Segredo da Bia\"}]}','v1')").run();
  const st=(q,p=[])=>({bind:(...a)=>st(q,a),first:async()=>sql.prepare(q).get(...p)??null,all:async()=>({results:sql.prepare(q).all(...p)}),run:async()=>{const r=sql.prepare(q).run(...p);return {meta:{changes:Number(r.changes)}}}});
  const env={DB:{prepare:q=>st(q),batch:async l=>{sql.exec('BEGIN');try{const o=[];for(const s of l)o.push(await s.run());sql.exec('COMMIT');return o}catch(e){sql.exec('ROLLBACK');throw e}}}};
  const conta=async(sessao,caminho,corpo)=>{const r=await worker.fetch(new Request('https://t.invalid/api/conta/conexoes-ia'+caminho,{method:corpo?'POST':'GET',headers:{Authorization:'Bearer '+sessao},body:corpo?JSON.stringify(corpo):undefined}),env,{waitUntil(){}});return {s:r.status,...await r.json()}};
  let n=0;
  const mcp=async(token,method,params,notif)=>{const r=await worker.fetch(new Request('https://t.invalid/mcp',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(notif?{jsonrpc:'2.0',method}:{jsonrpc:'2.0',id:++n,method,params})}),env,{waitUntil(){}});const t=await r.text();return {s:r.status,j:t?JSON.parse(t):null}};
  const ler=u=>JSON.parse(sql.prepare('SELECT conteudo FROM dados_usuario WHERE usuario_id=?').get(u).conteudo);
  return {sql,conta,mcp,ler};
}

test('Conexão com a IA: só Pro, token próprio, revogável', async()=>{
  const {sql,conta,mcp,ler}=base();
  const g=await conta('sb','/criar',{nome:'Muse'});
  assert.equal(g.s,403);
  const l0=await conta('sb','');
  assert.equal(l0.liberado,false);

  const c=await conta('sa','/criar',{nome:'Muse'});
  assert.equal(c.s,200); assert.match(c.token,/^nf_[0-9a-f]{48}$/); assert.equal(c.endereco,'https://t.invalid/mcp');
  const guardado=sql.prepare('SELECT token_hash FROM conexoes_ia').get().token_hash;
  assert.notEqual(guardado,c.token);

  assert.equal((await mcp('nf_'+'0'.repeat(48),'tools/list')).s,401);
  assert.equal((await mcp('','tools/list')).s,401);

  const ini=await mcp(c.token,'initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'t',version:'1'}});
  assert.equal(ini.j.result.protocolVersion,'2025-06-18'); assert.ok(ini.j.result.capabilities.tools);
  assert.equal((await mcp(c.token,'notifications/initialized',null,true)).s,202);
  const tl=await mcp(c.token,'tools/list');
  assert.deepEqual(tl.j.result.tools.map(t=>t.name),['list_tasks','create_task','complete_task','list_projects']);

  const at=await mcp(c.token,'tools/call',{name:'list_tasks',arguments:{filtro:'atrasadas'}});
  assert.equal(at.j.result.isError,false);
  assert.deepEqual(at.j.result.structuredContent.tarefas.map(t=>t.id),['t1']);
  assert.equal(at.j.result.structuredContent.tarefas[0].projeto,'Casa');

  const errado=await mcp(c.token,'tools/call',{name:'create_task',arguments:{titulo:'X',prazo:'31/12'}});
  assert.equal(errado.j.result.isError,true); assert.match(errado.j.result.content[0].text,/AAAA-MM-DD/);
  const semProj=await mcp(c.token,'tools/call',{name:'create_task',arguments:{titulo:'X',projeto:'Inexistente'}});
  assert.equal(semProj.j.result.isError,true); assert.match(semProj.j.result.content[0].text,/Casa/);

  const cr=await mcp(c.token,'tools/call',{name:'create_task',arguments:{titulo:'Dentista 9h30',prazo:'2027-01-08',projeto:'casa'}});
  assert.equal(cr.j.result.isError,false);
  const nova=cr.j.result.structuredContent.criada;
  let d=ler('ana');
  const it=d.itens.find(i=>i.id===nova.id);
  assert.equal(it.texto,'Dentista 9h30'); assert.equal(it.projetoId,'p1'); assert.equal(it.prazo,'2027-01-08'); assert.ok(it._m); assert.ok(d._salvoEm);
  assert.deepEqual(d.library,{x:1});

  const co=await mcp(c.token,'tools/call',{name:'complete_task',arguments:{id:'t1'}});
  assert.equal(co.j.result.isError,false);
  d=ler('ana'); assert.equal(d.itens.find(i=>i.id==='t1').status,'realizado');
  assert.equal((await mcp(c.token,'tools/call',{name:'complete_task',arguments:{id:'b1'}})).j.result.isError,true);
  assert.equal(ler('bia').itens[0].texto,'Segredo da Bia');

  const pj=await mcp(c.token,'tools/call',{name:'list_projects',arguments:{}});
  assert.equal(pj.j.result.structuredContent.projetos[0].abertas,1);

  const l=await conta('sa','');
  assert.equal(l.conexoes.length,1); assert.equal(l.log.length,2); assert.equal(l.conexoes[0].token_hash,undefined);

  // plano venceu: o acesso continua, mas as ferramentas param
  sql.exec("UPDATE usuarios SET plano='gratis' WHERE id='ana'");
  assert.equal((await mcp(c.token,'tools/call',{name:'list_tasks',arguments:{}})).j.result.isError,true);
  sql.exec("UPDATE usuarios SET plano='pro' WHERE id='ana'");

  assert.equal((await conta('sb','/revogar',{id:c.id})).s,404);
  assert.equal((await conta('sa','/revogar',{id:c.id})).s,200);
  assert.equal((await mcp(c.token,'tools/list')).s,401);
});

test('Conexão com a IA: limite por minuto', async()=>{
  const {conta,mcp}=base();
  const c=await conta('sa','/criar',{});
  let ultimo;
  for(let i=0;i<61;i++) ultimo=await mcp(c.token,'ping');
  assert.equal(ultimo.s,429);
});
