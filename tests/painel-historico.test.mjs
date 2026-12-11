import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const context=vm.createContext({});
context.window=context;
for(const f of ['078a-painel-metricas.js','078c-painel-historico.js','042-nucleo-sync-dados.js']){
 const raw=fs.readFileSync(new URL('../src/js/'+f,import.meta.url),'utf8');
 vm.runInContext(f.startsWith('042')?raw.slice(raw.indexOf('function dataRegistro'),raw.indexOf('/* aplica neste aparelho')):raw,context);
}
context.LISTAS_SYNC=['itens','projetos'];
const H=context.NFHistoricoPainel;
const t=[{id:'private',texto:'segredo',status:'realizado'},{status:'afazer',prazo:'2026-12-09'}];
const a='2026-12-10T14:00:00.000Z',b='2026-12-11T14:00:00.000Z';
test('checkpoint stores aggregate only and tracks removed scope',()=>{
 const h=H.registrar(H.registrar([],t,a),t.slice(0,1),b);
 assert.equal(h.length,2);assert.equal(h[0].total,2);assert.equal(h[1].total,1);
 assert.equal(H.comparar(h).escopo,-1);assert.equal(H.comparar(h).pp,50);
 assert.ok(!JSON.stringify(h).includes('segredo'));assert.ok(!JSON.stringify(h).includes('private'));
});
test('timezone, same-day replacement, no backfill, invalid and unknown fields discarded',()=>{
 const old=H.registrar([],t,'2026-12-11T02:59:00.000Z');
 assert.equal(old[0].dia,'2026-12-10');
 const next=H.registrar(old,t,'2026-12-11T03:00:00.000Z');
 assert.equal(next.length,2);
 const later=H.registrar(next,[],b);
 assert.equal(later.length,2);assert.equal(later[1].total,0);assert.equal(H.comparar(later).pp,null);
 assert.equal(H.mesclar(later,[{...later[0],total:-1}]).length,2);
 assert.equal(H.mesclar([{...later[0],nome:'não armazenar'}],[])[0].nome,undefined);
});
test('merge is deterministic and bounded, preserves history independent of project metadata',()=>{
 const h1=H.registrar([],t,a),h2=H.registrar([],[],b);
 assert.equal(JSON.stringify(H.mesclar(h1,h2)),JSON.stringify(H.mesclar(h2,h1)));
 let rows=[];for(let i=0;i<185;i++)rows=H.registrar(rows,t,new Date(Date.UTC(2026,0,i+1,12)));
 assert.equal(rows.length,180);
 const local={projetos:[{id:'p',nome:'novo',_m:b,historicoPainel:h1}],itens:[]};
 const remoto={projetos:[{id:'p',nome:'velho',_m:a,historicoPainel:h2}],itens:[]};
 const merged=context.mesclarDados(local,remoto);
 assert.equal(merged.projetos[0].nome,'novo');assert.equal(merged.projetos[0].historicoPainel.length,2);
 assert.equal(local.projetos[0].historicoPainel.length,1);
 const deleted=context.mesclarDados({projetos:[],itens:[],excluidos:{'projetos:p':'2099-01-01'}},remoto);
 assert.equal(deleted.projetos.length,0);
});
