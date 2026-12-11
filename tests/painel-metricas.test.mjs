import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const context=vm.createContext({});
vm.runInContext(fs.readFileSync(new URL('../src/js/078a-painel-metricas.js',import.meta.url),'utf8'),context);
const M=context.NFMetricasPainel;
test('estado atual: concluído e validado distintos, vencimento hoje não é atraso',()=>{
 const t=[{id:'a',status:'realizado',prazo:'2026-12-10'},{id:'b',status:'validado',prazo:'2026-12-11'},{id:'c',status:'aguardando',prazo:'2026-12-10',marco:true},{id:'d',status:'andamento',prazo:'2026-12-11'},{id:'e',status:'afazer',prazo:'2026-12-12',responsaveis:['u']},{id:'f',status:'afazer',prazo:'2026-02-30'},{id:'g',status:'novo',prazo:'2026-12-09'}];
 const before=JSON.stringify(t),s=M.visao(t,'2026-12-11');
 assert.equal(s.total,7);assert.equal(s.concluido,2);assert.equal(s.validado,1);assert.equal(s.percentual,29);
 assert.equal(s.vencimentos,5);assert.equal(s.vencimentosConcluidos,2);assert.equal(s.percentualVencimentos,40);
 assert.equal(s.atrasadas.length,2);assert.equal(s.atrasadas[0].id,'g');assert.equal(s.semPrazo,1);
 assert.equal(s.semResponsavel,4);assert.equal(s.marcos[0].atrasado,true);assert.equal(s.maiorAtraso.percentual,50);
 assert.equal(s.fases.find(f=>f.status==='outros').atrasadas,1);
 assert.equal(JSON.stringify(t),before);
});
test('sem denominador não informa zero ou meta falsa',()=>{
 const s=M.visao([],'2026-12-11');assert.equal(s.percentual,null);assert.equal(s.percentualVencimentos,null);assert.equal(s.maiorAtraso,null);
 assert.throws(()=>M.visao([],'2026-02-30'));assert.equal(M.dia('2024-02-29'),'2024-02-29');
});
