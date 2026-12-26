import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import worker from '../src/index.js';
function base(){
  const sql=new DatabaseSync(':memory:');
  sql.exec(`CREATE TABLE usuarios(id TEXT PRIMARY KEY,nome,email,plano,plano_ate);CREATE TABLE sessoes(token,usuario_id,expira_em);
    CREATE TABLE espacos(id TEXT PRIMARY KEY,nome,dono_id,tipo,criado_em);CREATE TABLE membros(espaco_id,usuario_id,papel,criado_em);CREATE TABLE convites(espaco_id,email);
    CREATE TABLE projetos_espaco(id,espaco_id,conteudo,versao,atualizado_em,PRIMARY KEY(espaco_id,id));
    CREATE TABLE mensagens_espaco(id INTEGER PRIMARY KEY AUTOINCREMENT,espaco_id,usuario_id,texto,criado_em);CREATE TABLE chat_leitura(espaco_id,usuario_id,ultimo_id);CREATE TABLE chat_anexos(id INTEGER PRIMARY KEY,mensagem_id,espaco_id);
    CREATE TABLE diag_registros(id,espaco_id);CREATE TABLE diag_tarefas(id,espaco_id);CREATE TABLE diag_hist(espaco_id);CREATE TABLE agenda_espaco(id,espaco_id);
    INSERT INTO espacos VALUES('e','Obra','ana','espaco','x'),('g','Outro','caio','espaco','x');INSERT INTO membros VALUES('e','ana','dono','x'),('e','bia','membro','x'),('g','caio','dono','x');
    INSERT INTO projetos_espaco VALUES('p1','e','{}',1,'x'),('p2','e','{}',1,'x'),('p3','g','{}',1,'x');`);
  for(const [n,pl] of [['ana','equipe'],['bia','gratis'],['caio','gratis']]){sql.prepare('INSERT INTO usuarios VALUES(?,?,?,?,NULL)').run(n,n,n+'@example.invalid',pl);sql.prepare("INSERT INTO sessoes VALUES(?,?,'2099-01-01')").run(n,n);}
  const st=(q,p=[])=>({bind:(...a)=>st(q,a),first:async()=>sql.prepare(q).get(...p)??null,all:async()=>({results:sql.prepare(q).all(...p)}),run:async()=>{const r=sql.prepare(q).run(...p);return {meta:{changes:Number(r.changes)}}}});
  const env={DB:{prepare:q=>st(q),batch:async l=>{const o=[];for(const s of l)o.push(await s.run());return o}}};
  const crua=(quem,rota,corpo,tipo)=>worker.fetch(new Request('https://t.invalid/api/conta/espacos/'+rota,{method:corpo?'POST':'GET',headers:{Authorization:'Bearer '+quem,...(tipo?{'Content-Type':tipo}:{})},body:corpo}),env,{waitUntil(){}});
  const api=async(...a)=>{const r=await crua(...a);return {s:r.status,...await r.json()}};
  return {sql,api,crua,n:t=>Number(sql.prepare('SELECT COUNT(*) n FROM '+t).get().n)};
}
const P=1048575, bytes=n=>Buffer.from(new Uint8Array(n).map((_,i)=>(i*7)%251));
async function enviar(api,quem,qs,dados,extra={}){ // como o aplicativo faz: em partes de texto
  const partes=Math.max(1,Math.ceil(dados.length/P)); let id='',r;
  for(let n=0;n<partes;n++){r=await api(quem,`arquivos/enviar?${qs}&n=${n}&partes=${partes}&tamanho=${extra.diz??dados.length}&arquivo=${id}`,dados.subarray(n*P,(n+1)*P).toString('base64')); if(!r.ok)return r; id=r.id;}
  return r;
}
test('arquivo da tarefa vai inteiro, em partes, e volta igual só para quem participa',async()=>{
  const {api,crua,n}=base(), a=bytes(2.6*1048576|0);
  const r=await enviar(api,'bia','id=e&projeto=p1&tarefa=t1&tipo=application/pdf&nome='+encodeURIComponent('laudo final.pdf'),a); assert.equal(r.ok,true); assert.equal(n('projeto_arquivos_partes'),3);
  assert.deepEqual([r.arquivos[0].tarefa_id,r.arquivos[0].nome,r.arquivos[0].quem,r.arquivos[0].tamanho,r.arquivos[0].tipo],['t1','laudo final.pdf','bia',a.length,'application/pdf']);
  const volta=[]; for(let i=0;i<3;i++){const x=await crua('ana','arquivos/baixar?arquivo='+r.id+'&n='+i); assert.match(x.headers.get('content-type'),/^text\/plain/); volta.push(Buffer.from(await x.text(),'base64'));} assert.ok(Buffer.concat(volta).equals(a));
  assert.equal((await api('caio','arquivos/baixar?arquivo='+r.id)).s,404); assert.equal((await api('caio','arquivos?id=e&projeto=p1')).s,403); assert.equal((await enviar(api,'caio','id=e&projeto=p1&nome=x',bytes(3))).s,403);
  assert.equal((await api('ana','arquivos?id=e&projeto=p2')).arquivos.length,0);
});
test('limites de tamanho, de plano, de formato e de quem apaga',async()=>{
  const {sql,api,n}=base(), x='id=e&projeto=p1&nome=x';
  assert.equal((await enviar(api,'ana',x,bytes(5*1048576+1))).s,413); assert.equal((await enviar(api,'ana',x,bytes(5*1048576+1),{diz:10})).s,413); assert.equal(n('projeto_arquivos')+n('projeto_arquivos_partes'),0);
  assert.equal((await enviar(api,'ana','id=e&projeto=nada&nome=x',bytes(3))).s,404); assert.equal((await enviar(api,'caio','id=g&projeto=p3&nome=x',bytes(3))).s,402); assert.equal((await api('ana','arquivos/enviar?'+x+'&tamanho=5','<b>oi')).s,400);
  const r=await enviar(api,'ana',x,bytes(3)); assert.equal(r.arquivos[0].tamanho,3); assert.equal((await api('ana','arquivos/enviar?'+x+'&n=1&partes=2&arquivo='+r.id,'AAAA')).s,400);
  assert.equal((await api('bia','arquivos/excluir',JSON.stringify({id:r.id}))).s,403); assert.equal((await api('caio','arquivos/excluir',JSON.stringify({id:r.id}))).s,404);
  sql.exec("UPDATE projeto_arquivos SET tamanho=52428799"); assert.equal((await enviar(api,'ana',x,bytes(3))).s,409);
  assert.equal((await api('ana','arquivos/excluir',JSON.stringify({id:r.id}))).ok,true); assert.equal(n('projeto_arquivos')+n('projeto_arquivos_partes'),0);
});
test('apagar o projeto ou o espaço apaga os arquivos dele e só dele',async()=>{
  const {api,n}=base(); for(const p of ['p1','p2'])await enviar(api,'ana','id=e&projeto='+p+'&nome=x',bytes(3));
  assert.equal((await api('ana','projetos/excluir',JSON.stringify({espaco_id:'e',projeto_id:'p1'}))).ok,true); assert.equal(n('projeto_arquivos'),1); assert.equal(n('projeto_arquivos_partes'),1);
  assert.equal((await api('ana','excluir',JSON.stringify({espaco_id:'e'}))).ok,true); assert.equal(n('projeto_arquivos')+n('projeto_arquivos_partes'),0);
});
