import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const ctx=vm.createContext({});
vm.runInContext(fs.readFileSync(new URL('../src/js/102-quadro-da-semana.js',import.meta.url),'utf8'),ctx);
const Q=ctx.NFQuadro, quarta=new Date(2027,0,13,9,0);
const t=(id,prioridade='geral',tipo='pessoal')=>({id,prioridade,tipo});
test('urgente hoje, importante até amanhã, resto no dia mais leve, baixa continua solta',()=>{
  const d=Q.arrumar([t('n'),t('u','urgente'),t('i','importante'),t('b','baixa')],[1,0,3,3,3,3,3],quarta);
  assert.equal(d.u,'2027-01-13'); assert.equal(d.i,'2027-01-14'); assert.equal(d.n,'2027-01-14'); assert.equal('b' in d,false);
});
test('trabalho não cai no fim de semana e dia cheio não recebe mais',()=>{
  const d=Q.arrumar([t('p','geral','profissional')],[5,5,5,0,0,5,5],quarta);
  assert.equal('p' in d,false);
  assert.equal(Q.arrumar([t('p')],[5,5,5,0,0,5,5],quarta).p,'2027-01-16');
  assert.equal(Q.arrumar([t('u','urgente')],[9,0,0,0,0,0,0],quarta).u,'2027-01-13');
});
test('lê marcador, prioridade, dia e hora de cada linha',()=>{
  const ler=(l,r)=>JSON.parse(JSON.stringify(Q.ler(l,r,quarta)));
  assert.deepEqual(ler('- Fechar orçamento urgente',s=>({titulo:s,temDia:false,minutos:null})),{titulo:'Fechar orçamento',dia:null,minutos:null,prioridade:'urgente'});
  assert.equal(ler('x 8h',()=>({titulo:'X',temDia:false,minutos:480})).dia,'2027-01-14');
  assert.equal(ler('x 10h',()=>({titulo:'X',temDia:false,minutos:600})).dia,'2027-01-13');
  assert.equal(Q.ler('   '),null); assert.equal(ler('urgente').titulo,'urgente');
});
