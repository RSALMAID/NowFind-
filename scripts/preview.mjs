// Preview de interface exclusivamente local. Não usa Worker, banco, segredo ou serviço externo.
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const CSP="default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; media-src 'self' blob: data:; worker-src 'none'; frame-src 'none'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'; object-src 'none'; manifest-src 'none'";
const STATIC=/^\/(?:index\.html|app\.js|app\.css|contato\.js|ver-senha\.js|favicon\.png|logo-icone\.png|logo-moldura\.png|apple-touch-icon\.png|icon-192\.png|icon-512\.png|assets\/brand\/[a-z0-9-]+\.svg|assets\/fonts\/(?:nf-display|nf-digitos)\.woff2|assets\/fonts\/inter-(?:regular|bold)\.woff)$/;
const MIME={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',png:'image/png',svg:'image/svg+xml',woff:'font/woff',woff2:'font/woff2'};
const PREFIX='/api/conta';
const iso=(d)=>d.toISOString();
const today=(hour,offset=0)=>{const d=new Date(); d.setDate(d.getDate()+offset); d.setHours(hour,0,0,0); return iso(d)};
const date=()=>new Date().toLocaleDateString('sv-SE');
const safeJSON=(obj)=>JSON.stringify(obj).replaceAll('<','\\u003c');
function fixture(){
 const now=iso(new Date());
 return {itens:[{id:'demo-tarefa-1',texto:'Revisar cronograma de demonstração',tipo:'profissional',status:'afazer',prazo:date(),prioridade:'alta',criadoEm:now,atualizadoEm:now},{id:'demo-tarefa-2',texto:'Organizar ideias da semana',tipo:'pessoal',status:'andamento',prazo:date(),criadoEm:now,atualizadoEm:now},...['afazer','andamento','aguardando','realizado','validado'].map(status=>({id:'demo-fase-'+status,texto:'Teste '+status,tipo:'pessoal',projetoId:'demo-pessoal',status,criadoEm:now,atualizadoEm:now}))],projetos:[{id:'demo-pessoal',nome:'Projeto pessoal fictício',tipo:'pessoal'},{id:'demo-profissional',nome:'Projeto profissional fictício',tipo:'profissional'}],notas:[{id:'demo-nota-1',titulo:'Bloco de notas de demonstração',html:'<p>Estas informações são fictícias. Experimente editar esta nota.</p>',criadoEm:now,atualizadoEm:now}],ultimaRevisao:null};
}
function demoEvents(){return [{id:'demo-evento-1',titulo:'Reunião fictícia de planejamento',tipo:'profissional',inicio:today(9,1),fim:today(10,1),dia_inteiro:0,local:'Ambiente de teste',descricao:'Dados fictícios',repeticao:'nenhuma',repeticao_config:null,lembrete_minutos:null}]}
async function body(req){
 let length=0; const chunks=[];
 for await(const c of req){length+=c.length;if(length>1_900_000)throw Object.assign(new Error('Limite de corpo'),{status:413});chunks.push(c)}
 try{return JSON.parse(Buffer.concat(chunks).toString()||'{}')}catch{throw Object.assign(new Error('JSON inválido'),{status:400})}
}
export function createPreview(){
 const token='preview-'+randomUUID();
 const user={id:'preview-user',nome:'Pessoa de Demonstração',email:'demo@example.invalid',plano:'pro',plano_ate:null};
 const start=fixture();
 let saved={conteudo:JSON.stringify(start),atualizado_em:iso(new Date())};
 let events=demoEvents();
 const server=http.createServer(async(req,res)=>{
  const send=(status,value,mime=MIME.js)=>{
   res.writeHead(status,{'Content-Type':mime,'Content-Security-Policy':CSP,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=()','Cross-Origin-Resource-Policy':'same-origin'});
   res.end(value);
  };
  const json=(status,v)=>send(status,JSON.stringify(v),'application/json; charset=utf-8');
  const fail=(status,erro)=>json(status,{ok:false,erro});
  try{
   // Rejeita DNS rebinding, origem estrangeira e caminhos de proxy.
   const addr=server.address(), origin='http://127.0.0.1:'+addr.port;
   if(req.headers.host!=='127.0.0.1:'+addr.port || (req.headers.origin&&req.headers.origin!==origin) || req.headers['sec-fetch-site']==='cross-site')return fail(403,'Preview apenas local.');
   if(typeof req.url!=='string'||!req.url.startsWith('/')||req.url.startsWith('//'))return fail(400,'Caminho inválido.');
   const url=new URL(req.url,origin), p=url.pathname,m=req.method;
   if(p.startsWith('/api/')){
    if(req.headers.authorization!=='Bearer '+token)return fail(401,'Sessão de demonstração inválida.');
    if(p===PREFIX+'/eu'&&m==='GET')return json(200,{ok:true,usuario:user});
    if(p===PREFIX+'/dados'){
     if(m==='GET')return json(200,{ok:true,...saved});
     if(m==='POST'){
      const b=await body(req);
      if(typeof b.conteudo!=='string')return fail(400,'Conteúdo inválido.');
      let parsed;try{parsed=JSON.parse(b.conteudo)}catch{return fail(400,'Conteúdo inválido.')}
      if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))return fail(400,'Conteúdo inválido.');
      if(b.base!==saved.atualizado_em)return json(409,{ok:false,conflito:true,...saved});
      saved={conteudo:b.conteudo,atualizado_em:iso(new Date(Math.max(Date.now(),Date.parse(saved.atualizado_em)+1)))};
      return json(200,{ok:true,atualizado_em:saved.atualizado_em});
     }
    }
    if(p===PREFIX+'/eventos'&&m==='GET'){
     const ini=Date.parse(url.searchParams.get('inicio')),fim=Date.parse(url.searchParams.get('fim')),tipo=url.searchParams.get('tipo');
     if(!Number.isFinite(ini)||!Number.isFinite(fim)||fim<=ini)return fail(400,'Período inválido.');
     return json(200,{ok:true,eventos:events.filter(e=>Date.parse(e.inicio)<fim&&Date.parse(e.fim)>=ini&&(!['pessoal','profissional'].includes(tipo)||tipo===e.tipo))});
    }
    if(p===PREFIX+'/eventos/abrir'&&m==='GET'){
     const evento=events.find(e=>e.id===url.searchParams.get('id'));return evento?json(200,{ok:true,evento}):fail(404,'Evento não encontrado.');
    }
    if(p===PREFIX+'/eventos/salvar'&&m==='POST'){
     const b=await body(req);
     if(typeof b.titulo!=='string'||!b.titulo.trim()||b.titulo.length>200||!['pessoal','profissional'].includes(b.tipo)||!Number.isFinite(Date.parse(b.inicio))||!Number.isFinite(Date.parse(b.fim))||Date.parse(b.fim)<=Date.parse(b.inicio))return fail(400,'Dados do evento inválidos.');
     const id=b.id||'demo-'+randomUUID();
     if(b.id&&!events.some(e=>e.id===b.id))return fail(404,'Evento não encontrado.');
     const evento={...b,id};events=events.filter(e=>e.id!==id).concat(evento);return json(200,{ok:true,id,evento});
    }
    if(p===PREFIX+'/eventos/excluir'&&m==='POST'){
     const b=await body(req);events=events.filter(e=>e.id!==b.id);return json(200,{ok:true});
    }
    const espaco={id:'demo-espaco',nome:'Espaço fictício',tipo:'espaco',papel:'dono',dono_id:user.id};
    const membros=[{id:user.id,usuario_id:user.id,nome:user.nome,papel:'dono'}];
    if(m==='GET'&&url.searchParams.get('id')===espaco.id){
     if(p===PREFIX+'/espacos/membros')return json(200,{ok:true,membros});
     if(p===PREFIX+'/espacos/projetos')return json(200,{ok:true,projetos:[]});
    }
    if(m==='GET'&&url.searchParams.get('espaco')===espaco.id){
     if(p===PREFIX+'/diagnostico/lista')return json(200,{ok:true,registros:[],membros});
     if(p===PREFIX+'/diagnostico/tarefas')return json(200,{ok:true,tarefas:[]});
    }
    if(m==='POST'&&p===PREFIX+'/diagnostico/snapshot'){
     const b=await body(req);
     return b.espaco_id===espaco.id ? json(200,{ok:true,historico:[]}) : fail(403,'Espaço fictício inválido.');
    }
    const reads={'/espacos':{espacos:[espaco]},'/eventos/projetos':{projetos:[]},'/eventos/convites':{convites:[]},'/eventos/lembretes':{lembretes:[]},'/espacos/agenda/todos':{eventos:[]},'/espacos/chat/resumo':{resumo:[],espacos:[]},'/agenda-externa':{agendas:[]}};
    const key=p.slice(PREFIX.length);
    if(m==='GET'&&p.startsWith(PREFIX+'/')&&Object.hasOwn(reads,key))return json(200,{ok:true,...reads[key]});
    if(m==='POST'&&p===PREFIX+'/sair')return json(200,{ok:true});
    // Sem fallback genérico, sem proxy, sem chamada de rede: pagamentos, IA, e-mail e outros ficam bloqueados.
    return fail(501,'Recurso desativado no preview: nenhuma integração externa será chamada.');
   }
   if(m!=='GET'&&m!=='HEAD')return fail(405,'Método não permitido.');
   const path=p==='/'?'/index.html':p;
   if(!STATIC.test(path))return fail(404,'Arquivo não disponível no preview.');
   const ext=path.split('.').at(-1);
   let content=await readFile(resolve(ROOT,'.'+path));
   if(path==='/app.js'){
    const code=content.toString();
    if(!code.includes('https://nowfind-ia.raul-almeida-siqueira.workers.dev'))throw Error('Origem da API mudou: revisar isolamento.');
    content=code.replaceAll('https://nowfind-ia.raul-almeida-siqueira.workers.dev','');
   }
   if(path==='/index.html'){
    const bootstrap='<script>try{if(sessionStorage.getItem("nf-preview-session")!=='+safeJSON(token)+'){for(var k=localStorage.length-1;k>=0;k--){var key=localStorage.key(k);if(key&&key.startsWith("nowfind_"))localStorage.removeItem(key);}sessionStorage.setItem("nf-preview-session",'+safeJSON(token)+');localStorage.setItem("nowfind_token",'+safeJSON(token)+');localStorage.setItem("nowfind_politica","2099-01-01");localStorage.setItem("nowfind_usuario",JSON.stringify('+safeJSON(user)+'));localStorage.setItem("nowfind_dados_"+'+safeJSON(user.email)+','+safeJSON(JSON.stringify(start))+');}}catch(e){};document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[href]");if(a&&new URL(a.href,location.href).origin!==location.origin){e.preventDefault();alert("Link externo bloqueado no preview.");}},true);window.open=function(){return null;};</script>';
    content=content.toString().replace(/<head[^>]*>/i,match=>match+bootstrap).replace(/<link\b[^>]*href=["']https?:\/\/[^"']+["'][^>]*>/gi,'').replace(/<link\b[^>]*rel=["']manifest["'][^>]*>/gi,'').replace(/<\/body>/i,'<aside role="status" style="position:fixed;bottom:0;left:0;right:0;z-index:2147483647;background:#1e3a8a;color:white;text-align:center;font:12px system-ui;padding:4px;pointer-events:none">PREVIEW LOCAL • Dados fictícios • IA, pagamentos e e-mail desativados • Não insira dados reais</aside></body>');
   }
   send(200,m==='HEAD'?'':content,MIME[ext]);
  }catch(e){fail(e.status||500,e.status?e.message:'Falha local de demonstração.')}
 });
 /* cada conferência começa dos mesmos dados fictícios */
 server.reiniciar=()=>{saved={conteudo:JSON.stringify(fixture()),atualizado_em:iso(new Date())};events=demoEvents()};
 return server;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const port=Number(process.env.NF_PREVIEW_PORT||0);
 if(!Number.isInteger(port)||port<0||port>65535)throw Error('Porta inválida.');
 const server=createPreview();
 server.listen(port,'127.0.0.1',()=>console.log('Preview fictício: http://127.0.0.1:'+server.address().port));
}
