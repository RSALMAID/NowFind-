import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const ctx=vm.createContext({});
vm.runInContext(fs.readFileSync(new URL('../src/js/066a-calculos-do-plano.js',import.meta.url),'utf8'),ctx);
const C=ctx.NFCalculo, puro=x=>JSON.parse(JSON.stringify(x)), H=C.num('2027-01-11');
const t=(id,inicio,prazo,deps=[],o={})=>({id,texto:id,status:'afazer',inicio,prazo,deps,...o});
const mover=(l,antes)=>{const r=C.mover(l,antes,H);return {...r,datas:Object.fromEntries(r.mudancas.map(m=>[m.id,m.para.prazo]))}};

test('dia vira número e volta, sem fuso; data impossível é recusada',()=>{
  assert.equal(C.iso(C.num('2028-02-29')),'2028-02-29'); assert.equal(C.num('2027-02-30'),null); assert.equal(C.num(''),null);
  assert.equal(C.hojeN(new Date(2027,0,11,23,59)),H);
});
test('atraso empurra a cadeia inteira e mostra o novo fim',()=>{
  const r=mover([t('a','2027-01-11','2027-01-18'),t('b','2027-01-16','2027-01-18',['a']),t('c','2027-01-19','2027-01-20',['b']),t('m',null,'2027-01-20',['c'],{marco:true})],{a:{inicio:'2027-01-11',prazo:'2027-01-15'}});
  assert.deepEqual(r.datas,{b:'2027-01-21',c:'2027-01-23',m:'2027-01-23'}); assert.equal(r.empurra,true);
  assert.equal(C.iso(r.fimAntes),'2027-01-20'); assert.equal(C.iso(r.fimDepois),'2027-01-23');
  assert.equal(r.mudancas[0].para.inicio,'2027-01-19'); assert.deepEqual(puro(r.culpadas),['a']);
  assert.equal('inicio' in r.mudancas[2].para,false);
});
test('folga é usada antes de empurrar; tarefa feita, sem data ou mudada à mão não anda',()=>{
  const antes={a:{inicio:'2027-01-11',prazo:'2027-01-12'}};
  assert.deepEqual(mover([t('a','2027-01-11','2027-01-14'),t('b','2027-01-20','2027-01-21',['a'])],antes).datas,{});
  assert.deepEqual(mover([t('a','2027-01-11','2027-01-22'),t('b','2027-01-20','2027-01-21',['a']),t('f','2027-01-13','2027-01-13',['a'],{status:'validado'}),t('s',null,null,['a'])],antes).datas,{b:'2027-01-24'});
  assert.deepEqual(mover([t('a','2027-01-11','2027-01-22'),t('b','2027-01-15','2027-01-16',['a'])],{...antes,b:{inicio:'2027-01-13',prazo:'2027-01-14'}}).datas,{});
});
test('terminar antes adianta só quem vinha colado, nunca para o passado',()=>{
  const antes={a:{inicio:'2027-01-08',prazo:'2027-01-18'}};
  const r=mover([t('a','2027-01-08','2027-01-14'),t('b','2027-01-19','2027-01-20',['a']),t('c','2027-01-25','2027-01-26',['a'])],antes);
  assert.deepEqual(r.datas,{b:'2027-01-16'}); assert.equal(r.empurra,false);
  assert.equal(mover([t('a','2027-01-01','2027-01-05'),t('b','2027-01-19','2027-01-20',['a'])],{a:{inicio:'2027-01-01',prazo:'2027-01-18'}}).mudancas[0].para.inicio,'2027-01-11');
});
test('sobreposição escolhida pela pessoa é mantida; espera a anterior que termina por último; ciclo não trava',()=>{
  assert.deepEqual(mover([t('a','2027-01-11','2027-01-17'),t('b','2027-01-14','2027-01-16',['a'])],{a:{inicio:'2027-01-11',prazo:'2027-01-15'}}).datas,{b:'2027-01-18'});
  assert.deepEqual(mover([t('a','2027-01-11','2027-01-14'),t('x','2027-01-11','2027-01-20'),t('b','2027-01-21','2027-01-22',['a','x'])],{a:{inicio:'2027-01-11',prazo:'2027-01-12'}}).datas,{});
  assert.deepEqual(mover([t('a','2027-01-11','2027-01-14'),t('b','2027-01-13','2027-01-13',['c','a']),t('c','2027-01-14','2027-01-14',['b'])],{a:{inicio:'2027-01-11',prazo:'2027-01-12'}}).datas,{});
});
test('aplicar e conferir de novo não pede mais nada (300 planos aleatórios)',()=>{
  let s=7; const al=n=>(s=(s*1103515245+12345)%2147483648)%n;
  for(let k=0;k<300;k++){
    const l=[]; for(let i=0;i<8;i++){const a=H+al(20),d=al(6);l.push(t('t'+i,C.iso(a),C.iso(a+d),Array.from({length:al(3)},()=>'t'+al(i||1)).filter(x=>x!=='t'+i&&i)))}
    const alvo=l[al(3)], antes={[alvo.id]:{inicio:alvo.inicio,prazo:alvo.prazo}}; alvo.prazo=C.iso(C.num(alvo.prazo)+1+al(9));
    const conf=x=>x.filter(b=>b.deps.some(p=>C.fim(x.find(q=>q.id===p))>=C.ini(b))).map(b=>b.id), jaEram=new Set(conf(l.map(q=>q===alvo?{...q,...antes[alvo.id]}:q)));
    C.mover(l,antes,H).mudancas.forEach(m=>Object.assign(l.find(q=>q.id===m.id),m.para));
    conf(l).forEach(id=>assert.ok(jaEram.has(id)||l.find(q=>q.id===id).deps.some(p=>jaEram.has(p)),'conflito novo em '+id));
  }
});
test('como está: em dia, atenção, risco, sem prazo e pronto',()=>{
  const e=(l,c)=>C.comoEsta(l,H,c);
  assert.match(e([t('a','2027-01-05','2027-01-08',[],{status:'validado'}),t('b','2027-01-11','2027-01-20')]).frase,/^Em dia: 1 de 2/);
  assert.equal(e([t('a','2027-01-05','2027-01-09'),t('b','2027-01-12','2027-01-20'),t('c','2027-01-12','2027-01-20'),t('d','2027-01-12','2027-01-20')]).nivel,'atencao');
  const r=e([t('a','2027-01-05','2027-01-09'),t('b','2027-01-10','2027-01-12',['a'])]); assert.equal(r.nivel,'risco'); assert.equal(C.iso(r.fimCadeia),'2027-01-14');
  assert.match(e([t('a',null,null)]).frase,/Nenhuma tarefa aberta tem prazo/); assert.equal(e([t('a',null,null,[],{status:'realizado'})]).nivel,'pronto'); assert.equal(e([]).nivel,'vazio');
  assert.equal(e([t('a',null,'2027-02-01')],[H-1,H-2]).fimRitmo,null); assert.equal(C.iso(e([t('a',null,'2027-02-01'),t('b',null,'2027-02-01')],[H-1,H-2,H-3,H-4]).fimRitmo),'2027-01-25');
  assert.ok(C.risco(r)>C.risco(e([t('b','2027-01-11','2027-01-20')])));
});
test('destrava mostra só o que pode ser feito agora e conta a cadeia uma vez',()=>{
  const r=C.destrava([t('a',null,'2027-01-12'),t('b',null,'2027-01-13',['a']),t('c',null,'2027-01-14',['a','b']),t('d',null,'2027-01-14',['c']),t('z',null,'2027-01-11')]);
  assert.equal(r.tarefa.id,'a'); assert.equal(r.libera,3); assert.equal(C.destrava([t('z',null,null)]),null);
});
test('lacunas saem do próprio plano e somem quando são resolvidas',()=>{
  const ruim=C.lacunas({objetivo:'<p> </p>'},[t('a','2027-01-11','2027-02-20'),t('b',null,null),t('c',null,'2027-01-20'),t('d',null,'2027-01-21'),t('e',null,'2027-01-22')],H,true).map(x=>x.id);
  assert.deepEqual(puro(ruim),['objetivo','prazo','dono','ordem','longa','conferir']);
  assert.deepEqual(puro(C.lacunas({objetivo:'Site no ar'},[t('a',null,'2027-01-12'),t('b',null,'2027-01-14',['a']),t('c',null,'2027-01-20',['b']),t('Revisão final',null,'2027-01-21',['c'])],H,false)),[]);
  assert.deepEqual(puro(C.lacunas({objetivo:'x'},[t('a','2027-01-01','2027-01-05'),t('b',null,'2027-01-12',['a'])],H).map(x=>x.id)),['travada']);
});
test('planejado e real: surpresas, prazo original e duração verdadeira',()=>{
  const c=d=>({criadoEm:d+'T12:00:00Z'}), l=[t('a','2027-01-01','2027-01-04',[],{status:'validado',...c('2026-12-20')}),t('b','2027-01-05','2027-01-15',['a'],{status:'realizado',prazo0:'2027-01-08',...c('2026-12-21')}),t('s',null,'2027-01-09',[],{status:'realizado',...c('2027-01-06')})];
  const real={a:{inicio:H-10,concl:H-7},b:{inicio:H-6,concl:H+1},s:null}, medir=x=>real[x.id], b=C.balanco(l,medir);
  assert.deepEqual([b.noPrazo,b.tarde,b.atrasoMedio,b.remarcadas],[1,1,4,1]); assert.deepEqual(puro(b.surpresas.map(x=>x.id)),['s']);
  assert.deepEqual(puro(C.desvios(l,medir)),[1,2]);
  let k=0; const n=C.deAntigo(l,medir,H+30,()=>'n'+k++); const nb=n.find(x=>x.texto==='b'), na=n.find(x=>x.texto==='a');
  assert.equal(C.num(nb.prazo)-C.num(nb.inicio)+1,8); assert.deepEqual(puro(nb.deps),[na.id]); assert.ok(nb.inicio>na.prazo); assert.equal(C.num(na.inicio),H+30); assert.equal(nb.duracaoReal,true);
});
test('repetição: atrasada pula para a próxima, dia 31 e fim de semana',()=>{
  const p=(r,b,dm)=>C.iso(C.proxima(r,C.num(b),H,dm)); // hoje: segunda, 11/01/2027
  assert.equal(p('semana','2027-01-11'),'2027-01-18'); assert.equal(p('semana','2026-12-23'),'2027-01-13'); assert.equal(p('dia','2027-01-10'),'2027-01-11');
  assert.equal(p('uteis','2027-01-15'),'2027-01-18'); assert.equal(p('mes','2027-01-31'),'2027-02-28'); assert.equal(p('mes','2027-02-28',31),'2027-03-31'); assert.equal(p('ano','2028-02-29'),'2029-02-28');
  assert.equal(C.proxima('xx',H,H),null);
  const a={id:'t1',texto:'Relatório',status:'realizado',repete:'semana',inicio:'2027-01-10',prazo:'2027-01-11',hist:[1],_m:'x',deps:['z'],responsaveis:['ana'],projetoId:'p'};
  const n=C.repetir(a,H,'agora'); assert.deepEqual(puro(n),{texto:'Relatório',repete:'semana',inicio:'2027-01-17',prazo:'2027-01-18',responsaveis:['ana'],projetoId:'p',id:'t1-r20270118',status:'afazer',criadoEm:'agora',atualizadoEm:'agora'});
  assert.equal(C.repetir({...n,status:'realizado'},H,'x').id,'t1-r20270125'); assert.equal(C.repetir(a,H,'depois').id,n.id);
});
test('concluir não é o mesmo que ser eficaz: estados e contagem separados',()=>{
  const e=(status,o)=>C.eficacia({status,...o},H);
  assert.equal(e('andamento'),null); assert.equal(e('realizado'),'falta'); assert.equal(e('realizado',{verificarEm:'2027-02-01'}),'marcada'); assert.equal(e('realizado',{verificarEm:'2027-01-11'}),'falta');
  assert.equal(e('realizado',{eficacia:{r:'nao'}}),'nao'); assert.equal(e('validado',{eficacia:{r:'nao'}}),'sim');
  assert.deepEqual(puro(C.resumoEficacia([t('a',null,null),t('b',null,null,[],{status:'realizado'}),t('c',null,null,[],{status:'validado'}),t('d',null,null,[],{status:'realizado',eficacia:{r:'nao'}}),t('m',null,null,[],{status:'realizado',marco:true})],H)),{concluidas:3,sim:1,nao:1,falta:1,conferidas:2});
});
test('tarefa em Realizado nunca aparece como atrasada',()=>{
  const src=fs.readFileSync(new URL('../src/js/007-espaco-compartilhado.js',import.meta.url),'utf8'), f=src.slice(src.indexOf('function atrasadaEsp(t){'),src.indexOf('function normalizarProj(d){'));
  const c=vm.createContext({NFCalculo:C,prazoValido:p=>/^\d{4}-\d{2}-\d{2}$/.test(p||''),Date}); vm.runInContext(f,c);
  const at=status=>c.atrasadaEsp({status,prazo:'2020-01-01'}); assert.deepEqual(['afazer','andamento','aguardando','realizado','validado'].map(at),[true,true,true,false,false]);
});
test('parado: 14 dias sem mexer, mas não quando tudo está no futuro; reagendar mantém os intervalos',()=>{
  const m=d=>({criadoEm:'2026-11-01T12:00:00Z',atualizadoEm:C.iso(H-d)+'T12:00:00Z'});
  assert.equal(C.parado([t('a',null,'2027-01-05',[],m(20)),t('b',null,null,[],m(30))],H),20); assert.equal(C.parado([t('a',null,'2027-01-05',[],m(13))],H),0);
  assert.equal(C.parado([t('a','2027-02-05','2027-02-09',[],m(40))],H),0); assert.equal(C.parado([t('a',null,null,[],{...m(40),status:'realizado'})],H),0);
  assert.equal(C.parado([t('a',null,null,[],m(40))],H,H-2),0);
  const r=C.reagendar([t('a','2027-01-01','2027-01-03'),t('b',null,'2027-01-08',['a']),t('c',null,null),t('f',null,'2026-12-01',[],{status:'validado'})],H);
  assert.equal(r.dias,10); assert.deepEqual(puro(r.mudancas.map(x=>[x.id,x.para])),[['a',{inicio:'2027-01-11',prazo:'2027-01-13'}],['b',{prazo:'2027-01-18'}]]); assert.equal(C.reagendar([t('a','2027-02-01','2027-02-03')],H).dias,0);
});
test('textos parecidos: acento, plural e tempo do verbo não atrapalham; palavra comum não conta',()=>{
  assert.ok(C.parecidas('Ninguém confirmou os convites','Mandar os convites')>=.5); assert.ok(C.parecidas('A autorização da prefeitura não saiu','Pedir autorizações na prefeitura')>=.5);
  assert.ok(C.parecidas('Fornecedor atrasou','Confirmar a data com o fornecedor')>=.5); assert.equal(C.parecidas('Faltou fazer o projeto','Projeto para fazer depois'),0); assert.equal(C.parecidas('Choveu no dia','Contratar o som'),0); assert.equal(C.parecidas('',''),0);
});
test('reunião: separa o que ficou pronto, entrou, mudou de data e passou do prazo desde a última',()=>{
  const d=n=>C.iso(H-n)+'T15:00:00Z', x=(id,p,o)=>t(id,null,p,[],{criadoEm:d(40),atualizadoEm:d(30),...o}), l=[x('velha','2026-12-01',{status:'validado'}),x('pronta','2027-01-08',{status:'realizado',atualizadoEm:d(2)}),x('nova','2027-01-13',{criadoEm:d(1)}),x('mudou','2027-01-30',{prazo0:'2027-01-20',atualizadoEm:d(3)}),x('tarde','2027-01-05'),x('espera',null,{status:'aguardando'})];
  const r=puro(Object.fromEntries(Object.entries(C.mudou(l,H-7,H,()=>null)).map(([k,v])=>[k,v.map(y=>y.id)]))); assert.deepEqual(r,{prontas:['pronta'],novas:['nova'],remarcadas:['mudou'],atrasadas:['tarde'],esperando:['espera'],proximas:['nova']});
});
