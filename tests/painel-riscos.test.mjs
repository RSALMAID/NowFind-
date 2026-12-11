import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const ctx=vm.createContext({});
vm.runInContext(fs.readFileSync(new URL('../src/js/078b-painel-riscos.js',import.meta.url),'utf8'),ctx);
const C=ctx.NFRiscosPainel;
const risk=(id,p,i,mitigacao='')=>({id,titulo:'Risco '+id,probabilidade:p,impacto:i,mitigacao});
const record=(id,opts={})=>({id,espaco_id:'a',projeto_id:'p',tipo:'preditivo',ferramenta:'riscos_ia',estado:'concluido',titulo:'Diagnóstico',dados:{riscos:[risk('1',5,3,'Revisar'),risk('2',2,2),risk('2',2,2),risk('3',0,5),risk('4','5',5)],candidatos:[risk('c',5,5)]},...opts});
test('isolamento por espaço e projeto; não mistura rascunhos, candidatos ou outras ferramentas',()=>{
 const data=[record('r1'),record('r1'),record('r2',{espaco_id:'b'}),record('r3',{projeto_id:'q'}),record('r4',{projeto_id:''}),record('r5',{estado:'rascunho'}),record('r6',{tipo:'evento'}),record('r7',{ferramenta:'montecarlo'})];
 const before=JSON.stringify(data);const m=C.consolidar(data,'a','p');
 assert.equal(m.total,4);assert.equal(m.criticos,1);assert.equal(m.semAvaliacao,2);assert.equal(m.semMitigacao,3);assert.equal(m.rascunhos,1);
 assert.equal(m.celulas[0][2],1);assert.equal(m.celulas[3][1],1);assert.equal(m.riscos[0].score,15);
 assert.equal(m.celulas.flat().reduce((a,b)=>a+b,0),2);assert.equal(JSON.stringify(data),before);
});
test('privado, avulsas e escopo ausente não consultáveis; resposta limitada sinalizada',()=>{
 assert.equal(C.consolidar([], '__local','p'),null);assert.equal(C.consolidar([], 'a','avulsas'),null);assert.equal(C.consolidar([], '', 'p'),null);
 assert.equal(C.consolidar([], 'a','p').total,0);
 assert.equal(C.consolidar(Array(300).fill(record('x',{projeto_id:'q'})),'a','p').limitePossivel,true);
});
test('consulta é explícita, projeto privado não solicita dados e resposta stale não renderiza',async()=>{
 class E{
  constructor(tag){this.tag=tag;this.children=[];this.isConnected=true;this.textContent='';}
  appendChild(e){this.children.push(e);return e;}
  replaceChildren(){this.children=[];this.textContent='';}
  setAttribute(){}
 }
 ctx.document={createElement:t=>new E(t)};
 let count=0,resolve,scope=true;
 ctx.NFD={api:()=>{count++;return new Promise(r=>{resolve=r})}};
 const p=C.montar('__local','p',()=>true);assert.equal(p.children.length,3);assert.equal(count,0);
 const c=C.montar('a','p',()=>scope),btn=c.children[2],area=c.children[3];assert.equal(count,0);
 const pending=btn.onclick();assert.equal(count,1);scope=false;resolve({status:200,j:{ok:true,registros:[record('x')]}});
 await pending;assert.equal(area.children.length,0);
});
test('renderiza dados autorizados, células e detalhes sem HTML interpretado',async()=>{
 class E{
  constructor(tag){this.tag=tag;this.children=[];this.isConnected=true;this.textContent='';}
  appendChild(e){this.children.push(e);return e;}
  replaceChildren(){this.children=[];this.textContent='';}
  setAttribute(){}
 }
 ctx.document={createElement:t=>new E(t)};
 ctx.NFD={api:async(path,method)=>{assert.equal(path,'/lista?espaco=a');assert.equal(method,'GET');return {status:200,j:{ok:true,registros:[record('x',{dados:{riscos:[{...risk('1',5,3),titulo:'<img src=x onerror=alert(1)>'}]}}),record('y',{projeto_id:'other'})]}}}};
 const c=C.montar('a','p',()=>true);
 await c.children[2].onclick();
 const area=c.children[3],walk=(e)=>[e,...e.children.flatMap(walk)],nodes=walk(area);
 assert.ok(nodes.some(e=>e.tag==='table'));
 assert.equal(nodes.filter(e=>e.tag==='td').length,25);
 assert.ok(nodes.some(e=>e.textContent==='<img src=x onerror=alert(1)>'));
 assert.ok(!nodes.some(e=>e.tag==='img'));
 assert.ok(nodes.some(e=>e.textContent.startsWith('1 riscos registrados')));
});
