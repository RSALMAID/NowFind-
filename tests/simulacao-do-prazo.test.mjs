import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const J=new URL('../src/js/',import.meta.url), achar=p=>fs.readdirSync(J).find(f=>f.startsWith(p)), src=fs.readFileSync(new URL(achar('073-'),J),'utf8');
const corte=src.slice(src.indexOf('    function montarRede(proj)'),src.indexOf('  /* só mostra a chance'));
assert.ok(corte.length>1500);
const DIA=864e5, zero=new Date(2027,0,11);
const ctx=vm.createContext({hoje:()=>zero,Math,NFD:{feita:t=>t.status==='realizado'||t.status==='validado'},window:{},S:{ctx:{projetos:[]}},DES:{},
  U:{data:s=>{const [a,m,d]=s.split('-').map(Number);return new Date(a,m-1,d)},dif:(a,b)=>Math.round((b-a)/DIA)}});
vm.runInContext(fs.readFileSync(new URL('066a-calculos-do-plano.js',J),'utf8')+corte,ctx);
const d=n=>{const x=new Date(2027,0,11+n);return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`};
const t=(id,i,p,deps=[],o={})=>({id,texto:id,status:'afazer',inicio:i==null?'':d(i),prazo:p==null?'':d(p),deps,...o}), P={otimista:10,pessimista:40,iteracoes:4000};
const chance=(l,alvo,reais)=>{const r=ctx.simular(ctx.montarRede({tarefas:l}),P,reais).resultados;return r.filter(x=>x<=alvo+1).length/r.length}, fim=l=>ctx.cpm(ctx.montarRede({tarefas:l})).fim-1;
const seq=[0,1,2,3,4].map(n=>t('t'+n,n*3,n*3+2,n?['t'+(n-1)]:[]));

test('sem imprevistos, o fim calculado é o fim do plano',()=>{
  assert.equal(fim(seq),14); assert.equal(fim([...seq,t('fim',null,14,['t4'],{marco:true})]),14); assert.equal(fim([t('a',null,20)]),20);
  assert.equal(fim([t('m',null,9,[],{marco:true})]),9);
});
test('tarefa em andamento conta o que já passou; atrasada termina no mínimo hoje; não iniciada começa hoje',()=>{
  assert.equal(fim([t('a',-4,3,[],{status:'andamento'})]),3); assert.equal(fim([t('a',-6,-1,[],{status:'andamento'})]),0); assert.equal(fim([t('a',-6,-4)]),2);
  assert.equal(fim([t('a',-6,-1,[],{status:'andamento'}),t('b',1,3,['a'])]),3);
});
test('quem costuma cumprir o plano vê chance alta; quem costuma atrasar vê chance baixa',()=>{
  const emDia=[1,1,1,1,.9,1,.8,1], atrasa=[1.3,1.5,1.2,2,1.4,1.1,1.6,1.3];
  assert.ok(chance(seq,14,emDia)>.98); assert.ok(chance(seq,14,atrasa)<.02); assert.ok(chance(seq,24,atrasa)>.9);
  const meio=chance(seq,14,[.8,.9,1,1,1.1,1.2,.9,1.1]); assert.ok(meio>.3&&meio<.8,String(meio));
});
test('tarefa sem início e prazo é contada; marco não',()=>{ assert.equal(ctx.montarRede({tarefas:[t('a',null,null),t('b',0,1),t('m',null,3,['b'],{marco:true})]}).semDatas,1); });
