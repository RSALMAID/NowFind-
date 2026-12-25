import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import worker from '../src/index.js';
import {agrupar,mesmaCoisa,quemFoiCitado} from '../src/falta.js';
import {vitrine} from '../src/acompanhar.js';
const HOJE=()=>new Date(Date.now()-3*36e5).toISOString().slice(0,10), mais=n=>new Date(Date.now()+n*864e5).toISOString().slice(0,10);
function base(ia){
  const sql=new DatabaseSync(':memory:');
  sql.exec(`CREATE TABLE usuarios(id TEXT PRIMARY KEY,nome,email,plano,plano_ate,senha_hash,senha_salt,criado_em);CREATE TABLE sessoes(token,usuario_id,expira_em);CREATE TABLE dados_usuario(usuario_id TEXT PRIMARY KEY,conteudo,atualizado_em);
    CREATE TABLE espacos(id TEXT PRIMARY KEY,nome,dono_id,tipo,criado_em);CREATE TABLE membros(espaco_id,usuario_id,papel,criado_em);CREATE TABLE projetos_espaco(id,espaco_id,conteudo,versao,atualizado_em);
    CREATE TABLE uso_ia(usuario_id,dia,usos,PRIMARY KEY(usuario_id,dia));CREATE TABLE consumo_ia(usuario_id,mes,modelo,chamadas,falhas,sem_medicao,entrada,saida,nanos_usd,PRIMARY KEY(usuario_id,mes,modelo));
    INSERT INTO espacos VALUES('e','Obra','ana','espaco','x'),('z','Outro','fora','espaco','x');`);
  for(const [n,p] of [['ana','pro'],['bia','equipe'],['caio','gratis'],['fora','pro']]){sql.prepare('INSERT INTO usuarios(id,nome,email,plano) VALUES(?,?,?,?)').run(n,n[0].toUpperCase()+n.slice(1)+' Silva',n+'@example.invalid',p);sql.prepare("INSERT INTO sessoes VALUES(?,?,'2099-01-01')").run(n,n);}
  for(const n of ['ana','bia','caio'])sql.prepare("INSERT INTO membros VALUES('e',?,?,'x')").run(n,n==='ana'?'dono':'editor');
  const tarefas=[{id:'1',texto:'Comprar o aço',status:'realizado',prazo:mais(-5),responsaveis:['bia'],descricao:'<p>segredo</p>'},{id:'2',texto:'Montar os pilares',status:'andamento',prazo:mais(-1),responsaveis:['caio']},{id:'3',texto:'Entregar',status:'afazer',prazo:mais(9),marco:true}];
  sql.prepare('INSERT INTO projetos_espaco VALUES(?,?,?,1,?)').run('p','e',JSON.stringify({nome:'Galpão',objetivo:'Entregar até março',tarefas}),'2026-12-20');
  sql.prepare('INSERT INTO dados_usuario VALUES(?,?,?)').run('bia',JSON.stringify({projetos:[{id:'pes',nome:'Mudança'},{id:'outro',nome:'Diário'}],itens:[{id:'a',texto:'Encaixotar',status:'afazer',projetoId:'pes',prazo:mais(3)},{id:'b',texto:'Consulta médica',status:'afazer',projetoId:'outro'},{id:'c',texto:'Solta',status:'afazer'}]}),'2026-12-20');
  const st=(q,p=[])=>({bind:(...a)=>st(q,a.map(x=>x===undefined?null:x)),first:async()=>sql.prepare(q).get(...p)??null,all:async()=>({results:sql.prepare(q).all(...p)}),run:async()=>{if(/^\s*SELECT|RETURNING/i.test(q))return {results:sql.prepare(q).all(...p)};const r=sql.prepare(q).run(...p);return {meta:{changes:Number(r.changes)}}}});
  const pedidos=[], env={DB:{prepare:q=>st(q),batch:async l=>{const o=[];for(const s of l)o.push(await s.run());return o}},AI:{run:async(m,p)=>{pedidos.push(p);if(!ia)throw Error('sem IA');return {response:JSON.stringify(ia(p))}}}};
  const api=async(quem,rota,corpo)=>{const r=await worker.fetch(new Request('https://t.invalid/api/conta/'+rota,{method:corpo?'POST':'GET',headers:quem?{Authorization:'Bearer '+quem}:{},body:corpo&&JSON.stringify(corpo)}),env,{waitUntil(){}});return {s:r.status,...await r.json()}};
  return {sql,api,pedidos};
}
const ver=(api,q)=>api(q,'falta?espaco=e&projeto=p');

test('junta o que é igual e conta pessoas, não linhas',()=>{
  assert.ok(mesmaCoisa('A autorização da prefeitura não saiu','Autorização da prefeitura atrasou')); assert.ok(!mesmaCoisa('O fornecedor do aço atrasou','Choveu na concretagem'));
  const g=agrupar([['Autorização da prefeitura atrasou','A autorização da prefeitura não saiu','Choveu muito'],['Não saiu a autorização da prefeitura'],['Choveu muito'],['Faltou soldador']]);
  assert.deepEqual(g.map(x=>x.vistos),[1,2,2]);
  assert.equal(g.length,3); assert.equal(g.find(x=>/autoriza/i.test(x.texto)).vistos,2); assert.equal(g.find(x=>/Faltou/.test(x.texto)).vistos,1);
  // a IA só diz quais números andam juntos: número inválido ou repetido é ignorado e nada some
  const h=agrupar([['a obra parou'],['licença vencida'],['documento da prefeitura']],[[1,2,2,9,-1,'x'],[1]]); assert.equal(h.length,2); assert.equal(h.find(x=>x.vistos===2).porque.includes('Também escreveram'),true);
});
test('rodada: ninguém vê resposta antes da hora, nem quem escreveu depois',async()=>{
  const {sql,api}=base();
  assert.equal((await api('caio','falta/abrir',{espaco_id:'e',projeto_id:'p'})).s,402); assert.equal((await api('fora','falta/abrir',{espaco_id:'e',projeto_id:'p'})).s,403);
  let r=await api('bia','falta/abrir',{espaco_id:'e',projeto_id:'p',dias:3}); assert.equal(r.rodada.pessoas,3); const id=r.rodada.id; assert.equal((await api('ana','falta/abrir',{espaco_id:'e',projeto_id:'p'})).s,409);
  r=await api('bia','falta/responder',{rodada:id,itens:['O aço atrasou','  ','O aço atrasou']}); assert.deepEqual(r.rodada.minha,['O aço atrasou']); assert.equal(r.rodada.responderam,1);
  assert.equal((await api('bia','falta/montar',{rodada:id})).s,400); assert.equal((await api('caio','falta/montar',{rodada:id})).s,403); assert.equal((await api('fora','falta/responder',{rodada:id,itens:['espiar']})).s,403);
  r=await ver(api,'ana'); assert.equal(r.rodada.minha,null); assert.equal(r.rodada.responderam,1); assert.ok(!JSON.stringify(r).includes('aço')); assert.ok(!JSON.stringify(r).includes('bia'));
  await api('ana','falta/responder',{rodada:id,itens:['Atrasou o aço','Falta licença']}); r=await api('caio','falta/responder',{rodada:id,itens:['Falta licença']});
  assert.equal(r.rodada,null); assert.equal(r.ultima.respostas,3); assert.deepEqual(r.pontos.map(p=>[p.vistos,p.de]),[[2,3],[2,3]]);
  const tudo=JSON.stringify(r)+JSON.stringify(sql.prepare('SELECT * FROM falta_pontos').all()); for(const n of ['"ana"','"bia"','"caio"','Silva']) assert.ok(!tudo.includes(n),n);
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM falta_respostas').get().n,0);
  assert.equal((await api('caio','falta/responder',{rodada:id,itens:['tarde']})).s,409); assert.equal((await ver(api,'fora')).s,403);
});
test('ninguém é apontado: resposta que cita alguém da equipe volta para ser reescrita',async()=>{
  assert.equal(quemFoiCitado(['A Bía vai atrasar'],['Ana','Bia']),'Bia'); assert.equal(quemFoiCitado(['Falta de ciano na tinta','Semana cheia'],['Ana','Bia']),'');
  const {api,sql}=base(); const id=(await api('ana','falta/abrir',{espaco_id:'e',projeto_id:'p'})).rodada.id, r=await api('ana','falta/responder',{rodada:id,itens:['O aço atrasou','O caio sempre esquece']});
  assert.equal(r.s,422); assert.match(r.erro,/"Caio"/); assert.equal(sql.prepare('SELECT COUNT(*) n FROM falta_respostas').get().n,0);
});
test('pontos: viram tarefa, saem do mapa, juntam; quem é de fora não mexe',async()=>{
  const {api}=base(); let r=await api('ana','falta/abrir',{espaco_id:'e',projeto_id:'p'}); const id=r.rodada.id;
  await api('ana','falta/responder',{rodada:id,itens:['Faltou soldador','Choveu demais']}); await api('bia','falta/responder',{rodada:id,itens:['Equipe sem gente para soldar']}); r=await api('ana','falta/montar',{rodada:id}); assert.equal(r.pontos.length,3); assert.ok(r.pontos.every(p=>p.vistos===1));
  const [a,b]=[r.pontos.find(p=>/soldador/.test(p.texto)),r.pontos.find(p=>/soldar/.test(p.texto))]; r=await api('caio','falta/juntar',{fica:a.id,sai:b.id}); const j=r.pontos.find(p=>p.id===a.id); assert.equal(r.pontos.length,2); assert.equal(j.vistos,2); assert.match(j.porque,/soldar/);
  assert.equal((await api('fora','falta/ponto',{id:a.id,estado:'fora'})).s,403); assert.equal((await api('caio','falta/ponto',{id:a.id,estado:'tarefa'})).s,400);
  r=await api('caio','falta/ponto',{id:a.id,estado:'tarefa',tarefa_id:'t9'}); assert.deepEqual([r.pontos.find(p=>p.id===a.id).estado,r.pontos.find(p=>p.id===a.id).tarefa_id],['tarefa','t9']); r=await api('caio','falta/ponto',{id:a.id,estado:'aberto'}); assert.equal(r.pontos.find(p=>p.id===a.id).tarefa_id,null);
});
test('prazo vencido monta sozinho com 2 respostas; com 1 espera quem abriu',async()=>{
  const {sql,api}=base(); let r=await api('ana','falta/abrir',{espaco_id:'e',projeto_id:'p'}); const id=r.rodada.id; await api('ana','falta/responder',{rodada:id,itens:['Um motivo']}); sql.prepare("UPDATE falta_rodadas SET ate='2020-01-01'").run();
  r=await ver(api,'caio'); assert.equal(r.rodada.venceu,true); assert.equal(r.pontos.length,0); r=await api('ana','falta/prorrogar',{rodada:id}); assert.equal(r.rodada.venceu,false);
  await api('bia','falta/responder',{rodada:id,itens:['Outro problema']}); sql.prepare("UPDATE falta_rodadas SET ate='2020-01-01'").run(); r=await ver(api,'caio'); assert.equal(r.rodada,null); assert.equal(r.pontos.length,2);
  r=await api('ana','falta/abrir',{espaco_id:'e',projeto_id:'p'}); await api('bia','falta/responder',{rodada:r.rodada.id,itens:['Mudei de ideia']}); r=await api('ana','falta/cancelar',{rodada:r.rodada.id}); assert.equal(r.rodada,null); assert.equal(sql.prepare('SELECT COUNT(*) n FROM falta_respostas').get().n,0); assert.equal(r.pontos.length,2);
});
test('IA: cota do plano, sem nomes no pedido, sem repetir tarefa nem citar gente',async()=>{
  const {sql,api,pedidos}=base(()=>({pontos:[{texto:'Licença da prefeitura',porque:'Sem ela a obra para.',tarefa:'Pedir a licença'},{texto:'Comprar o aço',porque:'x',tarefa:'x'},{texto:'Caio pode faltar',porque:'x',tarefa:'x'},{texto:'Já visto antes',porque:'',tarefa:''}]}));
  const projeto={nome:'Galpão',objetivo:'<b>Entregar</b>',tarefas:[{texto:'Comprar o aço',status:'afazer',responsaveis:['bia']}]};
  assert.equal((await api('caio','falta/ideias',{projeto})).plano,'equipe'); assert.equal(pedidos.length,0);
  let r=await api('bia','falta/ideias',{projeto,ja:['Já visto antes']}); assert.deepEqual(r.pontos.map(p=>p.texto),['Licença da prefeitura','Caio pode faltar']); assert.ok(!JSON.stringify(pedidos).includes('bia'));
  r=await api('bia','falta/ideias',{espaco_id:'e',projeto_id:'p',projeto}); assert.deepEqual(r.pontos.map(p=>[p.texto,p.origem,p.vistos]),[['Licença da prefeitura','ia',0],['Já visto antes','ia',0]]); assert.equal(sql.prepare("SELECT usos FROM uso_ia WHERE usuario_id='bia'").get().usos,2);
  assert.equal((await api('bia','falta/ideias',{espaco_id:'z',projeto_id:'p',projeto})).s,403);
});
test('link: mostra só o escolhido, vale até o dia, e desligar corta na hora',async()=>{
  const {sql,api}=base(); assert.equal((await api('caio','acompanhar/criar',{espaco_id:'e',projeto_id:'p',ate:mais(30)})).s,402);
  let r=await api('bia','acompanhar/criar',{espaco_id:'e',projeto_id:'p',ate:mais(30),opcoes:{tarefas:true,datas:true,mensagem:'Obra seguindo.'}}); assert.equal(r.ok,true); const {codigo}=r; assert.ok(!JSON.stringify(sql.prepare('SELECT * FROM links_projeto').all()).includes(codigo));
  const v=await api(null,'acompanhar/ver',{codigo}); assert.deepEqual([v.projeto.nome,v.projeto.feitas,v.projeto.total,v.projeto.tarefas.length,v.projeto.mensagem],['Galpão',1,3,3,'Obra seguindo.']); assert.ok(!('atrasadas' in v.projeto)); for(const n of ['bia','caio','segredo','responsaveis','descricao','março']) assert.ok(!JSON.stringify(v).includes(n),n);
  assert.equal((await api('bia','acompanhar/criar',{espaco_id:'e',projeto_id:'p',ate:mais(30)})).plano,'pro'); assert.equal((await api('bia','acompanhar')).links[0].visitas,1);
  assert.equal((await api(null,'acompanhar/ver',{codigo:codigo.slice(0,-1)+(codigo.endsWith('A')?'B':'A')})).s,404); assert.equal((await api(null,'acompanhar/ver',{codigo:"' OR 1=1"})).s,404);
  sql.prepare("UPDATE usuarios SET plano='gratis' WHERE id='bia'").run(); assert.equal((await api(null,'acompanhar/ver',{codigo})).s,404); sql.prepare("UPDATE usuarios SET plano='equipe' WHERE id='bia'").run(); sql.prepare("UPDATE links_projeto SET ate='2020-01-01'").run(); assert.equal((await api(null,'acompanhar/ver',{codigo})).s,404);
  r=await api('bia','acompanhar/criar',{projeto_id:'pes',ate:mais(5),opcoes:{tarefas:true}}); const p=await api(null,'acompanhar/ver',{codigo:r.codigo}); assert.deepEqual(p.projeto.tarefas.map(t=>t.texto),['Encaixotar']); assert.ok(!JSON.stringify(p).includes('Consulta'));
  assert.equal((await api('ana','acompanhar/desligar',{id:r.links[0].id})).ok,true); assert.equal((await api(null,'acompanhar/ver',{codigo:r.codigo})).ok,true); await api('bia','acompanhar/desligar',{id:r.links[0].id}); assert.equal((await api(null,'acompanhar/ver',{codigo:r.codigo})).s,404);
  assert.equal((await api('ana','acompanhar/criar',{projeto_id:'pes',ate:mais(5)})).s,404); assert.equal((await api(null,'acompanhar')).s,401);
});
test('sem tarefas à mostra, a vitrine traz só números e marcos',()=>{
  const v=vitrine({nome:'X',tarefas:[{texto:'Interna',status:'afazer',prazo:HOJE()},{texto:'Entrega',status:'afazer',marco:true,prazo:mais(9)},{texto:'Nota',status:'conhecimento'}],em:'x'},{datas:true}); assert.equal(v.total,2); assert.deepEqual(v.marcos.map(m=>m.texto),['Entrega']); assert.ok(!JSON.stringify(v).includes('Interna')); assert.ok(!('tarefas' in v));
  assert.deepEqual(vitrine({nome:'X',tarefas:[{texto:'E',status:'afazer',marco:true,prazo:mais(9)}]},{datas:false}).marcos,[]);
});
test('sair do espaço leva junto a resposta e o link da pessoa; excluir o espaço apaga tudo',async()=>{
  const {sql,api}=base(); sql.exec(['diag_tarefas','diag_registros','diag_hist','agenda_espaco','convites','chat_leitura','chat_anexos'].map(t=>`CREATE TABLE ${t}(id,espaco_id,usuario_id,mensagem_id,ultimo_id)`).join(';')+";CREATE TABLE mensagens_espaco(id INTEGER PRIMARY KEY,espaco_id,usuario_id,texto,criado_em);INSERT INTO diag_registros(id,espaco_id) VALUES('d','e'),('d2','z')");
  const r=await api('ana','falta/abrir',{espaco_id:'e',projeto_id:'p'}); await api('bia','falta/responder',{rodada:r.rodada.id,itens:['Algo']}); await api('bia','acompanhar/criar',{espaco_id:'e',projeto_id:'p',ate:mais(3)});
  assert.equal((await api('bia','espacos/remover',{espaco_id:'e'})).ok,true); assert.equal(sql.prepare('SELECT (SELECT COUNT(*) FROM falta_respostas)+(SELECT COUNT(*) FROM links_projeto) n').get().n,0);
  assert.equal((await api('ana','espacos/excluir',{espaco_id:'e'})).ok,true); assert.equal(sql.prepare("SELECT (SELECT COUNT(*) FROM falta_rodadas)+(SELECT COUNT(*) FROM falta_pontos)+(SELECT COUNT(*) FROM diag_registros WHERE espaco_id='e') n").get().n,0); assert.equal(sql.prepare("SELECT COUNT(*) n FROM diag_registros WHERE espaco_id='z'").get().n,1);
});
