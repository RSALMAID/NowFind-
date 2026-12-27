import {test} from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import worker from '../src/index.js';
import {apagarConexoes,limparConexoes} from '../src/permissao.js';

const O='https://t.invalid', RET='https://agent.meta.ai/api/hatch/oauth/callback';
const sha=t=>crypto.createHash('sha256').update(t).digest('hex');

function base(){
  const sql=new DatabaseSync(':memory:');
  sql.exec(`CREATE TABLE usuarios(id TEXT PRIMARY KEY,nome,email,plano,plano_ate,senha_hash,senha_salt);CREATE TABLE sessoes(token,usuario_id,expira_em);
    CREATE TABLE dados_usuario(usuario_id TEXT PRIMARY KEY,conteudo,atualizado_em);
    CREATE TABLE redefinicoes_senha(token_hash TEXT PRIMARY KEY,usuario_id,expira_em);
    CREATE TABLE tentativas_login(chave TEXT PRIMARY KEY,falhas INTEGER,desde);
    CREATE TABLE espacos(id TEXT PRIMARY KEY,nome TEXT,dono_id TEXT,criado_em TEXT,tipo TEXT);CREATE TABLE membros(espaco_id TEXT,usuario_id TEXT,papel TEXT,criado_em TEXT,PRIMARY KEY(espaco_id,usuario_id));
    CREATE TABLE projetos_espaco(id TEXT,espaco_id TEXT,conteudo TEXT,versao INTEGER,atualizado_em TEXT,PRIMARY KEY(espaco_id,id));
    INSERT INTO usuarios VALUES('ana','Ana','ana@example.invalid','pro',NULL,'x','y'),('bia','Bia','bia@example.invalid','gratis',NULL,'x','y'),('caio','Caio','caio@example.invalid','equipe',NULL,'x','y');
    INSERT INTO sessoes VALUES('sa','ana','2099-01-01'),('sb','bia','2099-01-01'),('sc','caio','2099-01-01');`);
  const dados={itens:[
    {id:'t1',texto:'Pagar conta',tipo:'pessoal',projetoId:'p1',status:'afazer',prazo:'2020-01-01'},
    {id:'t2',texto:'Relatório',tipo:'profissional',projetoId:null,status:'realizado',prazo:null},
    {id:'t3',texto:'Do projeto parado',tipo:'pessoal',projetoId:'p2',status:'afazer',prazo:'2020-01-01'}],
    projetos:[{id:'p1',nome:'Casa',tipo:'pessoal'},{id:'p2',nome:'Mudança',tipo:'pessoal',ciclo:{estado:'pausado'}},{id:'p3',nome:'Natal',tipo:'pessoal',ciclo:{estado:'encerrado'}}], adesivos:[], library:{x:1}};
  sql.prepare("INSERT INTO dados_usuario VALUES('ana',?,'v1')").run(JSON.stringify(dados));
  sql.prepare("INSERT INTO dados_usuario VALUES('bia','{\"itens\":[{\"id\":\"b1\",\"texto\":\"Segredo da Bia\"}]}','v1')").run();
  let consultas=0;
  const st=(q,p=[])=>({bind:(...a)=>st(q,a),first:async()=>{consultas++;return sql.prepare(q).get(...p)??null},all:async()=>{consultas++;return {results:sql.prepare(q).all(...p)}},run:async()=>{consultas++;const r=sql.prepare(q).run(...p);return {meta:{changes:Number(r.changes)}}}});
  const env={DB:{prepare:q=>st(q),batch:async l=>{sql.exec('BEGIN');try{const o=[];for(const s of l)o.push(await s.run());sql.exec('COMMIT');return o}catch(e){sql.exec('ROLLBACK');throw e}}}};
  const ir=(caminho,o={})=>worker.fetch(new Request(O+caminho,{redirect:'manual',...o}),env,{waitUntil(){}});
  const conta=async(sessao,caminho,corpo)=>{const r=await ir('/api/conta/conexoes-ia'+caminho,{method:corpo?'POST':'GET',headers:{Authorization:'Bearer '+sessao},body:corpo?JSON.stringify(corpo):undefined});return {s:r.status,...await r.json()}};
  const registrar=async uris=>{const r=await ir('/oauth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({client_name:'Qualquer',redirect_uris:uris})});return {s:r.status,...await r.json()}};
  const trocar=async campos=>{const r=await ir('/oauth/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:'muse',...campos}).toString()});return {s:r.status,...await r.json()}};
  const pedido=(mais={})=>{const verificador=crypto.randomBytes(32).toString('base64url');return {verificador,p:{response_type:'code',client_id:'muse',redirect_uri:RET,state:'e&s=1',code_challenge:crypto.createHash('sha256').update(verificador).digest('base64url'),code_challenge_method:'S256',resource:O+'/mcp',...mais}}};
  const codigo=async(sessao='sa')=>{const {p,verificador}=pedido(),r=await conta(sessao,'/permitir',p);return {...r,verificador,destino:r.destino&&new URL(r.destino),code:r.destino&&new URL(r.destino).searchParams.get('code')}};
  const entrar=async sessao=>{const c=await codigo(sessao);return trocar({grant_type:'authorization_code',code:c.code,code_verifier:c.verificador,redirect_uri:RET})};
  let n=0;
  const mcp=async(token,method,params,notif)=>{const r=await ir('/mcp',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(notif?{jsonrpc:'2.0',method}:{jsonrpc:'2.0',id:++n,method,params})});const t=await r.text();return {s:r.status,h:r.headers,j:t?JSON.parse(t):null}};
  const usar=async(token,name,args={})=>{const r=await mcp(token,'tools/call',{name,arguments:args});return {erro:r.j.result.isError,texto:r.j.result.content[0].text,...r.j.result.structuredContent}};
  const ler=u=>JSON.parse(sql.prepare('SELECT conteudo FROM dados_usuario WHERE usuario_id=?').get(u).conteudo);
  const um=q=>sql.prepare(q).get();
  return {sql,env,ir,conta,registrar,trocar,pedido,codigo,entrar,mcp,usar,ler,um,consultas:()=>consultas};
}

test('Permissão: o Muse descobre sozinho como pedir e só ele recebe o código', async()=>{
  const {ir,registrar,pedido,conta,mcp,consultas}=base();
  const r=await mcp('','tools/list');
  assert.equal(r.s,401); assert.match(r.h.get('WWW-Authenticate'),/resource_metadata="https:\/\/t\.invalid\/\.well-known\/oauth-protected-resource\/mcp"/);
  assert.equal((await mcp('lixo','tools/list')).s,401);
  assert.equal((await ir('/mcp')).status,401);
  const rec=await (await ir('/.well-known/oauth-protected-resource/mcp')).json();
  assert.equal(rec.resource,O+'/mcp'); assert.deepEqual(rec.authorization_servers,[O]);
  for(const c of ['/.well-known/oauth-authorization-server','/.well-known/oauth-authorization-server/mcp']){
    const s=await (await ir(c)).json();
    assert.equal(s.issuer,O); assert.deepEqual(s.code_challenge_methods_supported,['S256']); assert.deepEqual(s.token_endpoint_auth_methods_supported,['none']);
  }
  const reg=await registrar([RET,'https://malvado.example/cb']);
  assert.equal(reg.s,201); assert.equal(reg.client_id,'muse'); assert.deepEqual(reg.redirect_uris,[RET]); assert.equal(reg.client_name,'Muse');
  for(const u of ['https://malvado.example/cb','https://agent.meta.ai.malvado.example/api/hatch/oauth/callback','https://agent.meta.ai/api/hatch/oauth/callback?x=1','http://agent.meta.ai/api/hatch/oauth/callback','javascript:alert(1)'])
    assert.equal((await registrar([u])).error,'invalid_redirect_uri',u);
  assert.equal((await registrar(undefined)).s,400);

  const {p}=pedido();
  const a=await ir('/oauth/authorize?'+new URLSearchParams(p));
  assert.equal(a.status,302); const tela=new URL(a.headers.get('Location'));
  assert.equal(tela.origin+tela.pathname,'https://nowfind.dev/conectar/'); assert.deepEqual(Object.fromEntries(tela.searchParams),p);
  // endereço desconhecido nunca recebe nada, nem o erro
  for(const mau of [{redirect_uri:'https://malvado.example/cb'},{client_id:'outro'},{client_id:'__proto__'},{client_id:''}]){
    const x=await ir('/oauth/authorize?'+new URLSearchParams({...p,...mau}));
    assert.equal(x.status,400); assert.equal(x.headers.get('Location'),null);
  }
  for(const [mau,erro] of [[{code_challenge:''},'invalid_request'],[{code_challenge_method:'plain'},'invalid_request'],[{response_type:'token'},'unsupported_response_type'],[{resource:'https://outro.example/mcp'},'invalid_target']]){
    const v=new URL((await ir('/oauth/authorize?'+new URLSearchParams({...p,...mau}))).headers.get('Location'));
    assert.equal(v.origin+v.pathname,RET); assert.equal(v.searchParams.get('error'),erro); assert.equal(v.searchParams.get('state'),'e&s=1');
  }
  assert.equal(consultas(),0); // nada disso, feito por desconhecidos, encosta no banco
  assert.equal((await conta('invalida','/pedido',p)).s,401);
});

test('Permissão: a pessoa vê o que está permitindo, e só Time e Pro permitem', async()=>{
  const {pedido,conta,um}=base(), {p}=pedido();
  const v=await conta('sa','/pedido',p);
  assert.equal(v.app,'Muse'); assert.equal(v.conta.email,'ana@example.invalid'); assert.equal(v.liberado,true);
  const c=new URL(v.cancelar); assert.equal(c.searchParams.get('error'),'access_denied'); assert.equal(c.searchParams.get('state'),'e&s=1');
  assert.equal((await conta('sc','/pedido',p)).liberado,true); assert.equal((await conta('sc','')).liberado,true); // Time
  assert.equal((await conta('sb','/pedido',p)).liberado,false); assert.equal((await conta('sb','')).liberado,false);
  assert.equal((await conta('sb','/permitir',p)).s,403);
  assert.equal((await conta('sa','/permitir',{...p,redirect_uri:'https://malvado.example/cb'})).s,400);
  assert.equal((await conta('sa','/permitir',{...p,code_challenge:['a']})).s,400);
  assert.equal((await conta('sa','/criar',{nome:'Muse'})).s,404); // não existe mais jeito de gerar chave
  assert.equal(um('SELECT COUNT(*) n FROM conexoes_ia_codigos').n,0);
});

test('Permissão: o código vale uma vez, por pouco tempo e só com a prova de quem pediu', async()=>{
  const {sql,codigo,trocar,mcp,um}=base();
  const c=await codigo(); assert.equal(c.destino.origin+c.destino.pathname,RET); assert.equal(c.destino.searchParams.get('state'),'e&s=1');
  const certo={grant_type:'authorization_code',code:c.code,code_verifier:c.verificador,redirect_uri:RET};
  assert.equal((await trocar({...certo,code_verifier:crypto.randomBytes(32).toString('base64url')})).error,'invalid_grant');
  assert.equal((await trocar({...certo,redirect_uri:'https://muse.ai/connect/oauth-callback'})).error,'invalid_grant');
  assert.equal((await trocar({...certo,client_id:'outro'})).error,'invalid_client');
  assert.equal((await trocar({...certo,grant_type:'password'})).error,'unsupported_grant_type');
  const t=await trocar(certo);
  assert.equal(t.s,200); assert.equal(t.token_type,'Bearer'); assert.equal(t.expires_in,28800); assert.match(t.access_token,/^nfa_[0-9a-f]{48}$/); assert.match(t.refresh_token,/^nfr_[0-9a-f]{48}$/);
  assert.equal((await trocar(certo)).error,'invalid_grant');
  assert.equal((await mcp(t.access_token,'tools/list')).s,200); // repetir o código não derruba quem já entrou
  assert.equal((await mcp(t.refresh_token,'tools/list')).s,401); // renovação não serve de acesso
  const tudo=JSON.stringify([sql.prepare('SELECT * FROM conexoes_ia').all(),sql.prepare('SELECT * FROM conexoes_ia_tokens').all(),sql.prepare('SELECT * FROM conexoes_ia_codigos').all()]);
  for(const segredo of [c.code,t.access_token,t.refresh_token]) assert.ok(!tudo.includes(segredo)&&tudo.includes(sha(segredo)));
  const v=await codigo(); sql.exec("UPDATE conexoes_ia_codigos SET expira_em='2020-01-01'");
  assert.equal((await trocar({grant_type:'authorization_code',code:v.code,code_verifier:v.verificador})).error,'invalid_grant');
  const dois=await codigo(), corrida=await Promise.all([1,2,3].map(()=>trocar({grant_type:'authorization_code',code:dois.code,code_verifier:dois.verificador})));
  assert.equal(corrida.filter(x=>x.s===200).length,1);
  assert.equal(um('SELECT COUNT(*) n FROM conexoes_ia WHERE revogado_em IS NULL').n,1);
});

test('Permissão: o acesso vence e se renova; renovação copiada derruba a conexão', async()=>{
  const {sql,entrar,trocar,mcp,um}=base(), t=await entrar('sa');
  sql.exec("UPDATE conexoes_ia_tokens SET expira_em='2020-01-01' WHERE tipo='acesso'");
  const venc=await mcp(t.access_token,'tools/list'); assert.equal(venc.s,401); assert.match(venc.h.get('WWW-Authenticate'),/error="invalid_token"/);
  const renovar=r=>trocar({grant_type:'refresh_token',refresh_token:r});
  const [a,b]=await Promise.all([renovar(t.refresh_token),renovar(t.refresh_token)]); // dois pedidos juntos: os dois continuam
  for(const x of [a,b]) assert.equal((await mcp(x.access_token,'ping')).s,200);
  const c=await trocar({grant_type:'refresh_token',refresh_token:a.refresh_token,client_id:''}); assert.equal(c.s,200); // cliente público pode omitir o client_id
  assert.equal((await trocar({grant_type:'refresh_token',refresh_token:c.refresh_token,client_id:'outro'})).error,'invalid_client');
  sql.exec("UPDATE conexoes_ia_tokens SET trocado_em='2026-01-01T00:00:00.000Z' WHERE trocado_em IS NOT NULL");
  assert.equal((await renovar(t.refresh_token)).error,'invalid_grant');
  assert.equal((await mcp(c.access_token,'ping')).s,401); assert.equal((await renovar(c.refresh_token)).error,'invalid_grant');
  assert.equal(um('SELECT COUNT(*) n FROM conexoes_ia WHERE revogado_em IS NULL').n,0);
  const d=await entrar('sa'); sql.exec("UPDATE conexoes_ia_tokens SET expira_em='2020-01-01' WHERE tipo='renovar'"); // 90 dias parado
  assert.equal((await renovar(d.refresh_token)).error,'invalid_grant');
});

test('Permissão: desconectar por qualquer lado encerra o acesso', async()=>{
  const {sql,ir,entrar,conta,mcp,env,um}=base();
  // chave gerada antes da tela "Permitir": funciona até a pessoa permitir do jeito novo
  await conta('sa',''); const chave='nf_'+'ab'.repeat(24);
  sql.prepare("INSERT INTO conexoes_ia(id,usuario_id,nome,token_hash,criado_em) VALUES('velha','ana','Muse',?,'2026-12-27')").run(sha(chave));
  assert.equal((await mcp(chave,'ping')).s,200); assert.equal((await conta('sa','')).conexoes[0].chave,true);
  const t=await entrar('sa');
  assert.equal((await mcp(chave,'ping')).s,401); assert.equal((await mcp(t.access_token,'ping')).s,200);
  const l=await conta('sa',''); assert.equal(l.conexoes.length,1); assert.equal(l.conexoes[0].chave,false); assert.equal(l.conexoes[0].nome,'Muse'); assert.equal(l.conexoes[0].token_hash,undefined);
  assert.equal((await conta('sb','/revogar',{id:l.conexoes[0].id})).s,404); // conta alheia não mexe
  assert.equal((await conta('sa','/revogar',{id:l.conexoes[0].id})).s,200); assert.equal((await mcp(t.access_token,'ping')).s,401);
  const u=await entrar('sa');
  assert.equal((await ir('/oauth/revoke',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'token='+u.refresh_token})).status,200);
  assert.equal((await mcp(u.access_token,'ping')).s,401);
  // redefinir a senha desliga a IA junto com as sessões
  const w=await entrar('sa'), link='c'.repeat(64);
  sql.prepare("INSERT INTO redefinicoes_senha VALUES(?,'ana','2099-01-01')").run(sha(link));
  const red=await ir('/api/conta/redefinir',{method:'POST',body:JSON.stringify({token:link,senha:'novasenha1',confirmar:'novasenha1'})});
  assert.equal((await red.json()).ok,true); assert.equal((await mcp(w.access_token,'ping')).s,401); assert.equal(um('SELECT COUNT(*) n FROM sessoes WHERE usuario_id=\'ana\'').n,0);
  // faxina diária: some o que venceu, fica o que vale
  sql.exec("INSERT INTO sessoes VALUES('sa','ana','2099-01-01')"); const z=await entrar('sa'); sql.exec("INSERT INTO conexoes_ia_log(conexao_id,usuario_id,acao,criado_em) VALUES('x','ana','velho','2020-01-01'),('x','ana','novo','2099-01-01');UPDATE conexoes_ia_tokens SET expira_em='2020-01-01' WHERE conexao_id NOT IN (SELECT id FROM conexoes_ia WHERE revogado_em IS NULL)");
  await limparConexoes(env.DB);
  assert.deepEqual(sql.prepare('SELECT acao FROM conexoes_ia_log').all().map(x=>x.acao),['novo']); assert.equal(um('SELECT COUNT(*) n FROM conexoes_ia_tokens').n,2); assert.equal((await mcp(z.access_token,'ping')).s,200);
  assert.equal((await conta('sa','')).conexoes.length,1);
  sql.exec("INSERT INTO conexoes_ia(id,usuario_id,nome,token_hash,criado_em) VALUES('k1','ana','Muse','abandonada','2020-01-01'),('k2','ana','Muse','recente','2099-01-01');UPDATE conexoes_ia_tokens SET expira_em='2020-01-01'");
  await limparConexoes(env.DB); assert.deepEqual((await conta('sa','')).conexoes.map(c=>c.id),['k2']); // 90 dias sem uso: sai da lista
  // excluir a conta não deixa nada
  await env.DB.batch(apagarConexoes(env.DB,'ana'));
  for(const tab of ['conexoes_ia','conexoes_ia_tokens','conexoes_ia_codigos','conexoes_ia_cota','conexoes_ia_log']) assert.equal(um('SELECT COUNT(*) n FROM '+tab).n,0,tab);
});

test('Ferramentas: vê, cria e conclui só o que é da própria pessoa', async()=>{
  const {sql,entrar,mcp,usar,ler,conta}=base(), {access_token:k}=await entrar('sa');
  const ini=await mcp(k,'initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'t',version:'1'}});
  assert.equal(ini.j.result.protocolVersion,'2025-06-18'); assert.ok(ini.j.result.capabilities.tools);
  assert.equal((await mcp(k,'notifications/initialized',null,true)).s,202);
  const nomes=(await mcp(k,'tools/list')).j.result.tools.map(t=>t.name);
  assert.deepEqual(nomes,['list_tasks','create_task','complete_task','create_project','list_projects','list_subjects','create_subject','list_exams','create_exam','search_materials','read_material','create_note']);
  assert.ok(!nomes.some(x=>/delete|remove|exclu/.test(x)));

  const at=await usar(k,'list_tasks',{filtro:'atrasadas'}); // a do projeto pausado não entra, como no app
  assert.deepEqual(at.tarefas.map(t=>t.id),['t1']); assert.equal(at.tarefas[0].projeto,'Casa');
  assert.deepEqual((await usar(k,'list_tasks',{projeto:'mudanca'})).tarefas.map(t=>t.id),['t3']);

  const ruim=await usar(k,'create_task',{titulo:'X',prazo:'31/12'}); assert.equal(ruim.erro,true); assert.match(ruim.texto,/AAAA-MM-DD/);
  const sem=await usar(k,'create_task',{titulo:'X',projeto:'Inexistente'}); assert.equal(sem.erro,true); assert.match(sem.texto,/Casa/); assert.match(sem.texto,/create_project/);
  const cr=await usar(k,'create_task',{titulo:'Dentista 9h30',prazo:'2027-01-08',projeto:'casa'}); assert.equal(cr.erro,false);
  let d=ler('ana'); const it=d.itens.find(i=>i.id===cr.criada.id);
  assert.equal(it.texto,'Dentista 9h30'); assert.equal(it.projetoId,'p1'); assert.equal(it.prazo,'2027-01-08'); assert.ok(it._m); assert.ok(d._salvoEm); assert.deepEqual(d.library,{x:1});

  assert.equal((await usar(k,'complete_task',{id:'t1'})).erro,false);
  d=ler('ana'); assert.equal(d.itens.find(i=>i.id==='t1').status,'realizado');
  const antes=sql.prepare("SELECT atualizado_em a FROM dados_usuario WHERE usuario_id='ana'").get().a;
  assert.match((await usar(k,'complete_task',{id:'t1'})).aviso,/Já estava/);
  assert.equal(sql.prepare("SELECT atualizado_em a FROM dados_usuario WHERE usuario_id='ana'").get().a,antes); // nada mudou, nada gravado
  assert.equal((await usar(k,'complete_task',{id:'b1'})).erro,true); assert.equal(ler('bia').itens[0].texto,'Segredo da Bia');

  const l=await conta('sa',''); assert.deepEqual(l.log.map(x=>x.acao).sort(),['complete_task','create_task']); assert.ok(l.conexoes[0].ultimo_uso);
  sql.exec("UPDATE usuarios SET plano='gratis' WHERE id='ana'"); // plano venceu: a conexão fica, as ferramentas param
  const p=await usar(k,'list_tasks'); assert.equal(p.erro,true); assert.match(p.texto,/planos Time e Pro/);
  sql.exec("UPDATE usuarios SET plano='equipe' WHERE id='ana'"); assert.equal((await usar(k,'list_tasks')).erro,false);
});

test('Ferramentas: cria projeto sem duplicar e sem deixar marcação entrar na tela', async()=>{
  const {entrar,usar,ler,conta}=base(), {access_token:k}=await entrar('sa');
  const c=await usar(k,'create_project',{nome:'  Reforma   da sala ',objetivo:'Sala pronta <img src=x onerror=alert(1)> até março'});
  assert.equal(c.criado,true); assert.equal(c.projeto.nome,'Reforma da sala'); assert.equal(c.projeto.ambiente,'pessoal');
  let p=ler('ana').projetos[0]; assert.equal(p.id,c.projeto.id); assert.ok(p._m&&p.criadoEm); assert.ok(!p.objetivo.includes('<img')); assert.match(p.objetivo,/&lt;img/);
  const de=await usar(k,'create_project',{nome:'reforma da SALA'}); assert.equal(de.criado,false); assert.equal(de.projeto.id,c.projeto.id);
  assert.equal((await usar(k,'create_project',{nome:'Reforma da sala',ambiente:'profissional'})).criado,true); // outro ambiente é outro projeto
  assert.equal((await usar(k,'create_project',{nome:'Natal'})).criado,true); // o do ano passado está encerrado
  assert.equal((await usar(k,'create_project',{nome:' '})).erro,true); assert.equal((await usar(k,'create_project',{nome:'X',ambiente:'equipe'})).erro,true);
  const t=await usar(k,'create_task',{titulo:'Comprar tinta',projeto:c.projeto.id}); assert.equal(t.criada.projeto,'Reforma da sala');
  const natal=await usar(k,'create_task',{titulo:'Ceia',projeto:'natal'}); assert.notEqual(ler('ana').itens.find(i=>i.id===natal.criada.id).projetoId,'p3'); // entre dois iguais, vale o ativo
  assert.equal((await usar(k,'list_projects',{ambiente:'pessoal'})).projetos.find(x=>x.id===c.projeto.id).abertas,1);
  assert.match((await conta('sa','')).log.map(x=>x.detalhe).join('|'),/Criou o projeto: Reforma da sala/);
});

test('Ferramentas: várias criações ao mesmo tempo, nenhuma se perde', async()=>{
  const {entrar,usar,ler}=base(), {access_token:k}=await entrar('sa');
  const r=await Promise.all(Array.from({length:12},(_,i)=>i?usar(k,'create_task',{titulo:'Junto '+i}):usar(k,'create_project',{nome:'Festa'})));
  assert.equal(r.filter(x=>x.erro).length,0);
  const d=ler('ana'); assert.equal(d.itens.filter(i=>/^Junto/.test(i.texto)).length,11); assert.equal(d.projetos.filter(p=>p.nome==='Festa').length,1);
  assert.equal(new Set(d.itens.map(i=>i.id)).size,d.itens.length);
});

test('Study: do plano Time, cria matéria, prova e anotação sem duplicar, mesmo tudo junto', async()=>{
  const {sql,entrar,usar,um,conta}=base(), {access_token:k,scope}=await entrar('sc'); assert.equal(scope,'tarefas estudos');
  const vazio=await usar(k,'list_subjects'); assert.equal(vazio.erro,false); assert.equal(vazio.total,0); assert.equal((await usar(k,'search_materials',{busca:'x'})).total,0);
  assert.equal(um('SELECT COUNT(*) n FROM espacos').n,0); // só olhar não cria nada
  const sem=await usar(k,'create_exam',{materia:'Biologia',data:'2099-01-10'}); assert.equal(sem.erro,true); assert.match(sem.texto,/create_subject/);
  const m=await Promise.all(['Biologia','BIOLOGIA','biologia','Física','fisica'].map(nome=>usar(k,'create_subject',{nome})));
  assert.equal(m.filter(x=>x.erro).length,0); assert.equal(m.filter(x=>x.criada).length,2);
  assert.equal(um("SELECT COUNT(*) n FROM espacos WHERE dono_id='caio' AND tipo='estudo_pessoal'").n,1); assert.equal(um("SELECT papel FROM membros WHERE usuario_id='caio'").papel,'dono');
  const p=await Promise.all([1,2,3,4,1].map(i=>usar(k,'create_exam',{materia:'biologia',data:'2099-01-1'+i,hora:'08:30',titulo:'P'+i,conteudo:'Cap. '+i})));
  assert.equal(p.filter(x=>x.erro).length,0); assert.equal(p.filter(x=>x.marcada).length,4);
  for(const [mau,erro] of [[{data:'10/01/2099'},/AAAA-MM-DD/],[{data:'2099-01-10',hora:'8h'},/HH:MM/],[{data:'2099-01-10',tipo:'festa'},/Tipo inválido/]]) assert.match((await usar(k,'create_exam',{materia:'biologia',...mau})).texto,erro);
  await usar(k,'create_exam',{materia:'fis',data:'2020-05-05',tipo:'trabalho'});
  const prox=await usar(k,'list_exams'); assert.equal(prox.total,4); assert.deepEqual(prox.provas.map(x=>x.titulo),['P1','P2','P3','P4']); assert.equal(prox.provas[0].materia,'Biologia'); assert.equal(prox.provas[0].hora,'08:30');
  assert.deepEqual((await usar(k,'list_exams',{filtro:'passadas'})).provas.map(x=>x.materia),['Física']);
  const n=await Promise.all(Array.from({length:8},(_,i)=>usar(k,'create_note',{materia:'Biologia',titulo:'Resumo '+i,texto:'Linha 1\nLinha "2" '+i})));
  assert.equal(n.filter(x=>x.erro).length,0);
  const l=await usar(k,'list_subjects'); assert.deepEqual(l.materias.map(x=>[x.nome,x.materiais,x.proxima_prova&&x.proxima_prova.titulo]),[['Biologia',8,'P1'],['Física',0,null]]);
  // no formato que o Study lê e mescla entre aparelhos
  const bloco=JSON.parse(um("SELECT conteudo FROM projetos_espaco WHERE id LIKE 'k_%'").conteudo); const it=bloco.itens[0];
  assert.deepEqual(Object.keys(it).sort(),['arquivo','atualizadoEm','autor','criadoEm','id','texto','tipo','titulo','url']); assert.match(it.texto,/^Linha 1\nLinha "2"/); assert.deepEqual(bloco.excluidos,{});
  assert.equal(um("SELECT versao FROM projetos_espaco WHERE id LIKE 'k_%'").versao,9); // cada gravação muda a versão: o Study aberto percebe
  const meta=JSON.parse(um("SELECT conteudo FROM projetos_espaco WHERE id='meta'").conteudo); assert.equal(meta.provas.length,5); assert.deepEqual(meta.postits,[]); assert.ok(meta.materias.every(x=>x.cor&&x.criadoEm&&x.atualizadoEm));
  assert.match((await conta('sc','')).log.map(x=>x.detalhe).join('|'),/Study: marcou P\d de Biologia para 1\d\/01\/2099/);
  sql.exec("UPDATE projetos_espaco SET conteudo=json_set(conteudo,'$.itens[0].texto',printf('%.*c',1699900,'a')) WHERE id LIKE 'k_%'");
  assert.match((await usar(k,'create_note',{materia:'Biologia',titulo:'A mais',texto:'b'.repeat(500)})).texto,/limite de dados do Study/);
});

test('Study: procura e lê só os materiais da própria pessoa, sem abrir os grupos', async()=>{
  const {sql,entrar,usar}=base(), grava=sql.prepare('INSERT INTO projetos_espaco VALUES(?,?,?,1,\'2026-01-01\')');
  sql.exec(`INSERT INTO espacos VALUES('eA','Meus estudos','ana','2026-01-01','estudo_pessoal'),('eB','Meus estudos','bia','2026-01-01','estudo_pessoal'),('eG','Turma','ana','2026-01-01','estudo');
    INSERT INTO membros VALUES('eA','ana','dono',''),('eB','bia','dono',''),('eG','ana','dono',''),('eG','bia','membro','')`);
  const longo='Introdução. '+'x '.repeat(9000)+'A FOTOSSÍNTESE usa luz para produzir glicose.'+' y'.repeat(9000);
  grava.run('meta','eA',JSON.stringify({materias:[{id:'m1',nome:'Biologia'},{id:'m2',nome:'História'}],provas:[]}));
  grava.run('k_m1','eA',JSON.stringify({itens:[{id:'i1',tipo:'arquivo',titulo:'Capítulo 3',texto:longo,criadoEm:'2026-01-01'},{id:'i2',tipo:'nota',titulo:'Célula',texto:'Membrana e núcleo',criadoEm:'2026-02-01'}]}));
  grava.run('k_m2','eA',JSON.stringify({itens:[{id:'i3',tipo:'link',titulo:'Vídeo',url:'https://example.invalid/v',criadoEm:'2026-03-01'}]}));
  grava.run('k_z','eB',JSON.stringify({itens:[{id:'b1',titulo:'Da Bia',texto:'fotossintese da Bia'}]}));
  grava.run('k_g','eG',JSON.stringify({itens:[{id:'g1',titulo:'Do grupo',texto:'fotossíntese do grupo'}]}));
  const {access_token:k}=await entrar('sa');
  const r=await usar(k,'search_materials',{busca:'fotossintese GLICOSE'}); assert.deepEqual(r.materiais.map(x=>x.id),['i1']);
  assert.match(r.materiais[0].trecho,/FOTOSSÍNTESE usa luz/); assert.ok(r.materiais[0].trecho.length<=360); assert.equal(r.materiais[0].materia,'Biologia'); assert.equal(r.materiais[0].tamanho,longo.length);
  assert.deepEqual((await usar(k,'search_materials',{busca:'celula'})).materiais.map(x=>x.id),['i2']); // pelo título
  assert.deepEqual((await usar(k,'search_materials')).materiais.map(x=>x.id),['i3','i2','i1']); assert.deepEqual((await usar(k,'search_materials',{materia:'historia'})).materiais.map(x=>x.url),['https://example.invalid/v']);
  assert.match((await usar(k,'search_materials',{busca:"'; DROP TABLE espacos;--"})).aviso,/Nada encontrado/); assert.match((await usar(k,'search_materials',{busca:'50%'})).aviso,/Nada/);
  const a=await usar(k,'read_material',{id:'i1'}); assert.equal(a.texto.length,15000); assert.equal(a.continua_em,15000);
  let tudo=a.texto, de=a.continua_em; while(de){ const x=await usar(k,'read_material',{id:'i1',inicio:de}); tudo+=x.texto; de=x.continua_em; } assert.equal(tudo,longo);
  for(const id of ['b1','g1','nada']) assert.equal((await usar(k,'read_material',{id})).erro,true,id);
});

test('Study: quem conectou antes precisa permitir de novo', async()=>{
  const {sql,entrar,usar,conta,trocar}=base(), t=await entrar('sa'), k=t.access_token;
  sql.exec('UPDATE conexoes_ia SET escopo=NULL'); // como ficam as conexões que já existiam
  const r=await usar(k,'list_exams'); assert.equal(r.erro,true); assert.match(r.texto,/conectar de novo/);
  assert.equal((await usar(k,'list_tasks')).erro,false); assert.equal((await conta('sa','')).conexoes[0].study,false);
  assert.equal((await trocar({grant_type:'refresh_token',refresh_token:t.refresh_token})).scope,'tarefas'); // renovar não amplia
  const n=await entrar('sa'); assert.equal((await usar(n.access_token,'list_exams')).erro,false); assert.equal((await conta('sa','')).conexoes[0].study,true);
  assert.match((await conta('sa','')).pedido,/https:\/\/t\.invalid\/mcp/);
});

test('Banco que já existia ganha a coluna nova sem perder conexão', async()=>{
  const {sql,conta}=base();
  sql.exec("CREATE TABLE conexoes_ia(id TEXT PRIMARY KEY,usuario_id TEXT NOT NULL,nome TEXT NOT NULL,token_hash TEXT NOT NULL UNIQUE,criado_em TEXT NOT NULL,ultimo_uso TEXT,revogado_em TEXT);INSERT INTO conexoes_ia VALUES('c','ana','Muse','permissao:c','2026-12-27',NULL,NULL)");
  const l=await conta('sa',''); assert.deepEqual(l.conexoes.map(c=>[c.id,c.study,c.chave]),[['c',false,false]]);
});

test('Custo: teto por minuto e por dia, e no limite nada mais é gravado', async()=>{
  const {sql,entrar,usar,mcp,um}=base(), {access_token:k}=await entrar('sa');
  for(let i=0;i<60;i++) assert.equal((await usar(k,'list_projects')).erro,false,i);
  const m=await usar(k,'list_projects'); assert.equal(m.erro,true); assert.match(m.texto,/Espere um minuto/); assert.equal(um('SELECT nm FROM conexoes_ia_cota').nm,60);
  assert.equal((await mcp(k,'tools/list')).s,200);
  sql.exec("UPDATE conexoes_ia_cota SET minuto='x',n=500");
  const d=await usar(k,'create_task',{titulo:'A mais'}); assert.equal(d.erro,true); assert.match(d.texto,/volta amanhã/); assert.equal(um('SELECT n FROM conexoes_ia_cota').n,500);
  const outra=await entrar('sa'); assert.equal((await usar(outra.access_token,'list_projects')).erro,true); // reconectar não zera
  sql.exec("UPDATE conexoes_ia_cota SET dia='2020-01-01'"); assert.equal((await usar(outra.access_token,'list_projects')).erro,false); assert.equal(um('SELECT n FROM conexoes_ia_cota').n,1);
});
