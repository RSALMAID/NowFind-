import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import worker from '../src/index.js';
function base(){
  const sql=new DatabaseSync(':memory:');
  sql.exec(`CREATE TABLE usuarios(id TEXT PRIMARY KEY,nome,email,plano,plano_ate);CREATE TABLE sessoes(token,usuario_id,expira_em);
    CREATE TABLE espacos(id TEXT PRIMARY KEY,nome,dono_id,tipo,criado_em);CREATE TABLE membros(espaco_id,usuario_id,papel,criado_em);CREATE TABLE convites(espaco_id,email);
    CREATE TABLE projetos_espaco(id TEXT NOT NULL,espaco_id TEXT NOT NULL,conteudo TEXT NOT NULL,versao INTEGER NOT NULL DEFAULT 1,atualizado_em TEXT NOT NULL,PRIMARY KEY(espaco_id,id));
    CREATE TABLE mensagens_espaco(id INTEGER PRIMARY KEY AUTOINCREMENT,espaco_id,usuario_id,texto,criado_em,canal TEXT NOT NULL DEFAULT '');
    CREATE TABLE chat_leitura(espaco_id,usuario_id,ultimo_id,PRIMARY KEY(espaco_id,usuario_id));
    CREATE TABLE chat_anexos(id INTEGER PRIMARY KEY AUTOINCREMENT,mensagem_id,espaco_id,nome,tipo,tamanho,dados,criado_em);
    CREATE TABLE dados_usuario(usuario_id TEXT PRIMARY KEY,conteudo,atualizado_em);
    CREATE TABLE agenda_espaco(id TEXT PRIMARY KEY,espaco_id,projeto_id,projeto_nome,titulo,inicio,fim,dia_inteiro,local,descricao,participantes,criado_por,criado_em,atualizado_em);
    CREATE TABLE eventos(id TEXT PRIMARY KEY,usuario_id,titulo,tipo,inicio,fim,dia_inteiro,local,descricao,lembrete_minutos,repeticao,repeticao_config,criado_em,atualizado_em);
    CREATE TABLE evento_projeto(evento_id TEXT PRIMARY KEY,usuario_id,projeto_id,projeto_nome,ambiente);
    CREATE TABLE diag_registros(id TEXT PRIMARY KEY,espaco_id,titulo,projeto_id,projeto_nome);CREATE TABLE diag_tarefas(id TEXT PRIMARY KEY,espaco_id,diag_id,titulo);
    CREATE TABLE diag_hist(espaco_id,projeto_id,tarefa_id,titulo,PRIMARY KEY(espaco_id,projeto_id,tarefa_id));
    INSERT INTO espacos VALUES('e','Obra','ana','espaco','x'),('f','Loja','bia','espaco','x'),('v','Festa','ana','projeto','x'),('n','Novo','ana','projeto','x');
    INSERT INTO membros VALUES('e','ana','dono','x'),('e','bia','membro','x'),('f','bia','dono','x'),('f','ana','membro','x'),('f','caio','membro','x'),('v','ana','dono','x'),('v','bia','membro','x'),('n','ana','dono','x');`);
  for(const n of ['ana','bia','caio']){sql.prepare('INSERT INTO usuarios VALUES(?,?,?,?,NULL)').run(n,n[0].toUpperCase()+n.slice(1),n+'@example.invalid','pro');sql.prepare("INSERT INTO sessoes VALUES(?,?,'2099-01-01')").run(n,n);}
  const proj=(id,e,nome)=>sql.prepare("INSERT INTO projetos_espaco VALUES(?,?,?,3,'x')").run(id,e,JSON.stringify({id,nome,tarefas:[{id:id+'t1',texto:'Um'},{id:id+'t2',texto:'Dois'}],removidas:[]}));
  proj('p1','e','Pilares');proj('p2','e','Telhado');proj('pv','v','Festa');
  for(const [id,e,p] of [['a1','e','p1'],['a2','e','p2'],['a3','v',null]])sql.prepare("INSERT INTO agenda_espaco VALUES(?,?,?,'','Visita','2027-01-10T12:00:00.000Z','2027-01-10T13:00:00.000Z',0,NULL,'Levar trena','[\"ana\",\"bia\"]','bia','x','x')").run(id,e,p);
  for(const [id,e,p] of [['d1','e','p1'],['d2','e','p2'],['d3','v',null],['d4','pessoal:ana:pessoal','m1']]){sql.prepare("INSERT INTO diag_registros VALUES(?,?,'Risco',?,'')").run(id,e,p);sql.prepare("INSERT INTO diag_tarefas VALUES(?,?,?,'Ver')").run('t'+id,e,id);if(p)sql.prepare("INSERT INTO diag_hist VALUES(?,?,'x','h')").run(e,p);}
  for(const [e,c,t] of [['e','','todos'],['e','p1','do projeto'],['e','p2','telhado'],['v','','da festa']])sql.prepare("INSERT INTO mensagens_espaco(espaco_id,usuario_id,texto,criado_em,canal) VALUES(?,'bia',?,'x',?)").run(e,t,c);
  const st=(q,p=[])=>({bind:(...a)=>st(q,a),first:async()=>sql.prepare(q).get(...p)??null,all:async()=>({results:sql.prepare(q).all(...p)}),run:async()=>{const r=sql.prepare(q).run(...p);return {meta:{changes:Number(r.changes)}}}});
  const env={DB:{prepare:q=>st(q),batch:async l=>{sql.exec('BEGIN');try{const o=[];for(const s of l)o.push(await s.run());sql.exec('COMMIT');return o}catch(e){sql.exec('ROLLBACK');throw e}}}};
  const api=async(quem,corpo)=>{const get=typeof corpo==='string',r=await worker.fetch(new Request('https://t.invalid/api/conta/espacos/projetos/mover'+(get?'?'+corpo:''),{method:get?'GET':'POST',headers:{Authorization:'Bearer '+quem},body:get?undefined:JSON.stringify(corpo)}),env,{waitUntil(){}});return {s:r.status,...await r.json()}};
  const um=q=>sql.prepare(q).get(), n=q=>Number(um('SELECT COUNT(*) n FROM '+q).n);
  const guardar=(quem,projeto,tipo,ids)=>sql.prepare('INSERT OR REPLACE INTO dados_usuario VALUES(?,?,?)').run(quem,JSON.stringify({projetos:[{id:projeto,tipo}],itens:ids.map(id=>({id,projetoId:projeto}))}),'x');
  return {sql,api,um,n,guardar};
}
const foto=sql=>JSON.stringify(sql.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map(t=>[t.name,sql.prepare('SELECT * FROM '+t.name).all()]));

test('do espaço para o Pessoal: só o dono, só depois da cópia guardada, e tudo acompanha',async()=>{
  const {sql,api,um,n,guardar}=base();
  assert.equal((await api('caio','de=e&projeto_id=p1')).s,403); assert.equal((await api('bia','de=e&projeto_id=p1')).s,403);
  const i=await api('ana','de=e&projeto_id=p1'); assert.equal(i.versao,3); assert.equal(i.eventos,1); assert.equal(i.mensagens,1); assert.deepEqual(i.pessoas.map(x=>x.id),['ana','bia']);
  sql.exec("INSERT INTO links_projeto VALUES('l1','r1','ana','e','p1','{}','2099','x',0,NULL),('l2','r2','bia','e','p1','{}','2099','x',0,NULL)");
  const antes=foto(sql), pede={de:'e',para:'profissional',projeto_id:'p1',versao:3};
  assert.equal((await api('bia',pede)).s,403); assert.equal((await api('ana',{...pede,versao:2})).conflito,true); assert.equal((await api('ana',pede)).espere,true);
  guardar('ana','p1','profissional',['p1t1']); assert.equal((await api('ana',pede)).espere,true);
  sql.exec('DELETE FROM dados_usuario'); assert.equal(foto(sql),antes);
  guardar('ana','p1','profissional',['p1t1','p1t2']);
  sql.exec("INSERT INTO projeto_arquivos VALUES('q1','e','p1','p1t1','bia','a.pdf','application/pdf',3,'x'),('q2','e','p2',NULL,'bia','b.pdf','application/pdf',3,'x');INSERT INTO projeto_arquivos_partes VALUES('q1',0,'AAAA','x'),('q2',0,'AAAA','x')");
  assert.equal((await api('ana',pede)).arquivos,1); assert.equal((await api('ana','de=e&projeto_id=p1')).arquivos[0].id,'q1');
  assert.equal((await api('ana',{...pede,arquivos:1})).ok,true); assert.equal(n('projeto_arquivos')+n('projeto_arquivos_partes'),2);
  assert.equal(n("projetos_espaco WHERE id='p1'"),0); assert.equal(n("projetos_espaco WHERE id='p2'"),1);
  assert.equal(um("SELECT tipo||usuario_id||descricao x FROM eventos WHERE id='a1'").x,'profissionalanaLevar trena\nCom Bia'); assert.equal(n("evento_projeto WHERE projeto_id='p1' AND ambiente='profissional'"),1); assert.equal(n('agenda_espaco'),2);
  assert.equal(um("SELECT espaco_id x FROM diag_registros WHERE id='d1'").x,'pessoal:ana:profissional'); assert.equal(um("SELECT espaco_id x FROM diag_tarefas WHERE id='td1'").x,'pessoal:ana:profissional'); assert.equal(um("SELECT espaco_id x FROM diag_registros WHERE id='d2'").x,'e');
  assert.equal(n("mensagens_espaco WHERE espaco_id='e'"),3); assert.equal(n("mensagens_espaco WHERE canal='p1'"),0); assert.equal(n("mensagens_espaco WHERE canal='p2'"),1);
  assert.deepEqual(sql.prepare('SELECT id,espaco_id FROM links_projeto').all().map(x=>({...x})),[{id:'l1',espaco_id:null}]);
});
test('do Pessoal para um espaço: chega inteiro, com riscos e pontos, e não duplica',async()=>{
  const {api,um,n}=base();
  const d={id:'m1',nome:'Meu',tarefas:[{id:'k',texto:'Oi'}],removidas:[],falta:{itens:[{id:'f',texto:'Licença',origem:'ia',estado:'tarefa',tarefaId:'k'}]}}, pede={de:'pessoal',para:'e',projeto_id:'m1',conteudo:JSON.stringify(d)};
  assert.equal((await api('caio',pede)).s,403); assert.equal((await api('ana',{...pede,conteudo:'{}'})).s,400);
  const r=await api('ana',pede); assert.equal(r.ok,true); assert.equal(r.versao,1);
  const c=JSON.parse(um("SELECT conteudo x FROM projetos_espaco WHERE id='m1'").x); assert.equal(c.tarefas[0].texto,'Oi'); assert.equal(c.falta,undefined);
  assert.equal(um("SELECT texto||origem||estado||tarefa_id x FROM falta_pontos WHERE projeto_id='m1'").x,'Licençaiatarefak');
  assert.equal(um("SELECT espaco_id||projeto_nome x FROM diag_registros WHERE id='d4'").x,'eMeu');
  assert.equal((await api('ana',pede)).ja,true); assert.equal(n("projetos_espaco WHERE id='m1'"),1);
});
test('de um espaço para outro: a conversa fica com quem já a lia',async()=>{
  const {api,um,n}=base();
  const r=await api('ana',{de:'e',para:'f',projeto_id:'p1',versao:3}); assert.equal(r.ok,true); assert.equal(r.versao,4);
  assert.equal(n("projetos_espaco WHERE id='p1'"),1); assert.equal(um("SELECT espaco_id||versao x FROM projetos_espaco WHERE id='p1'").x,'f4');
  assert.equal(um("SELECT espaco_id||projeto_nome x FROM agenda_espaco WHERE id='a1'").x,'fPilares'); assert.equal(n("mensagens_espaco WHERE espaco_id='f'"),0); assert.equal(n("mensagens_espaco WHERE espaco_id='e' AND canal=''"),2);
  assert.equal(n("diag_hist WHERE espaco_id='f' AND projeto_id='p1'"),1);
});
test('projeto avulso: pede confirmação antes de apagar a conversa e leva a agenda inteira',async()=>{
  const {sql,api,um,n}=base(), pede={de:'v',para:'f',projeto_id:'pv',versao:3};
  await api('ana','de=v&projeto_id=pv'); const antes=foto(sql);
  assert.equal((await api('ana',pede)).mensagens,1); assert.equal(foto(sql),antes);
  assert.equal((await api('ana',{...pede,apagar_conversa:true})).ok,true);
  assert.equal(um("SELECT espaco_id||projeto_id x FROM agenda_espaco WHERE id='a3'").x,'fpv'); assert.equal(um("SELECT espaco_id||projeto_id x FROM diag_registros WHERE id='d3'").x,'fpv');
  for(const t of ['membros','mensagens_espaco','projetos_espaco'])assert.equal(n(t+" WHERE espaco_id='v'"),0); assert.equal(n("espacos WHERE id='v'"),0);
});
test('avulso para um espaço com as mesmas pessoas: a conversa vai junto',async()=>{
  const {api,um,n}=base();
  assert.equal((await api('ana',{de:'v',para:'e',projeto_id:'pv',versao:3})).ok,true);
  assert.equal(um("SELECT espaco_id||canal x FROM mensagens_espaco WHERE texto='da festa'").x,'epv'); assert.equal(n("chat_canal_leitura WHERE espaco_id='e' AND canal='pv'"),2);
});
test('entre Pessoal e Profissional, riscos e eventos mudam junto',async()=>{
  const {sql,api,um}=base(); sql.exec("INSERT INTO eventos(id,usuario_id,tipo) VALUES('w','ana','pessoal'),('z','ana','pessoal');INSERT INTO evento_projeto VALUES('w','ana','m1','Meu','pessoal')");
  assert.equal((await api('ana',{de:'pessoal',para:'profissional',projeto_id:'m1',nome:'Meu'})).ok,true);
  assert.equal(um("SELECT espaco_id x FROM diag_registros WHERE id='d4'").x,'pessoal:ana:profissional'); assert.equal(um("SELECT group_concat(tipo) x FROM eventos ORDER BY id").x,'profissional,pessoal'); assert.equal(um('SELECT ambiente x FROM evento_projeto').x,'profissional');
});
test('rodada aberta impede a mudança',async()=>{
  const {sql,api}=base(); await api('ana','de=e&projeto_id=p1'); sql.exec("INSERT INTO falta_rodadas(id,espaco_id,projeto_id,aberta_por,estado,ate,criado_em) VALUES('r','e','p1','ana','aberta','2099','x')");
  assert.equal((await api('ana',{de:'e',para:'f',projeto_id:'p1',versao:3})).rodada,true);
});
