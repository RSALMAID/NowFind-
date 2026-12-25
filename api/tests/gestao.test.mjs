// O painel só serve se as contas fecharem. Monta históricos ao acaso e confere todas as somas.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {gestao} from '../src/gestao.js';

export function banco() {
  const sql=new DatabaseSync(':memory:');
  sql.exec(`CREATE TABLE usuarios(id TEXT PRIMARY KEY,plano TEXT DEFAULT 'gratis',plano_ate TEXT,criado_em TEXT);
    CREATE TABLE uso_ia(usuario_id TEXT,dia TEXT,usos INTEGER);
    CREATE TABLE assinaturas(usuario_id TEXT PRIMARY KEY,assinatura_asaas TEXT,plano TEXT,ciclo TEXT,status TEXT,atualizado_em TEXT);
    CREATE TABLE pagamentos_asaas(id TEXT PRIMARY KEY,usuario_id TEXT,recebido_em TEXT,assinatura_asaas TEXT);`);
  for(const f of ['0006_consumo_ia.sql','0007_library.sql'])sql.exec(readFileSync(new URL('../migrations/'+f,import.meta.url),'utf8'));
  const stmt=(q,p=[])=>({bind:(...a)=>stmt(q,a),run:async()=>/^(SELECT|PRAGMA)/i.test(q)?{results:sql.prepare(q).all(...p)}:{meta:{changes:Number(sql.prepare(q).run(...p).changes)}},all:async()=>({results:sql.prepare(q).all(...p)})});
  return {sql,DB:{prepare:q=>stmt(q),batch:l=>Promise.all(l.map(s=>s.run()))}};
}
const DIA=86400000,AGORA=Date.parse('2026-12-25T15:00:00-03:00'),iso=ms=>new Date(ms).toISOString(),dia=ms=>iso(ms-10800000).slice(0,10);
const asaas=(lista,saldo=0)=>async(_,c)=>c.startsWith('/finance')?{status:200,j:{balance:saldo}}:
  {status:200,j:(o=>({data:lista.slice(o,o+100),hasMore:o+100<lista.length}))(+/offset=(\d+)/.exec(c)[1])};

test('contas, assinaturas e dinheiro fecham em todos os meses, com qualquer histórico',async()=>{
  let semente=7; const acaso=n=>(semente=(semente*48271)%2147483647)%n;
  for(let rodada=0;rodada<40;rodada++){
    const {sql,DB}=banco(),lista=[]; let vivos=0;
    await gestao({DB},'dono',null,AGORA);
    sql.exec("INSERT INTO usuarios VALUES('dono','pro',NULL,'2026-01-01')");
    for(let i=0;i<25;i++){
      const uid='u'+(i+16).toString(16)+'ab',nasceu=AGORA-acaso(300)*DIA,sub='sub'+i;
      let ate=null,plano='gratis',status=null,ultimo=0;
      if(acaso(4)===0)plano='pro';
      else if(acaso(2)){
        const [p,c,v,d]=[['equipe','mensal',15,34],['pro','mensal',40,34],['pro','anual',350,368]][acaso(3)];
        let t=nasceu+acaso(20)*DIA,fim=0; plano=p; status='ativa';
        for(let k=0;k<1+acaso(5)&&t<AGORA;k++,t+=(c==='anual'?365:31+acaso(8))*DIA){
          const cartao=acaso(2),caiu=!cartao||AGORA-t>32*DIA,volta=acaso(9)===0;
          const id='pay'+i+'_'+k; ultimo=t;
          lista.push({id,subscription:sub,externalReference:`${uid}:${p}:${c}`,status:volta?'REFUNDED':caiu?'RECEIVED':'CONFIRMED',value:v,netValue:v-1.99,
            confirmedDate:dia(t),creditDate:caiu?dia(cartao?t+32*DIA:t):null,estimatedCreditDate:dia(t+32*DIA),refunds:volta?[{dateCreated:dia(Math.min(AGORA,t+3*DIA))+' 10:00:00',status:'DONE',value:v}]:null});
          sql.prepare('INSERT INTO pagamentos_asaas VALUES(?,?,?,?)').run(id,uid,iso(t),sub);
          fim=Math.max(t,fim)+d*DIA;
          if(volta){fim=Math.min(AGORA,t+3*DIA);status='estornada';break}
        }
        if(fim)ate=iso(fim); else {plano='gratis';status='aguardando'}
        sql.prepare('INSERT INTO assinaturas VALUES(?,?,?,?,?,?)').run(uid,sub,p,c,status,iso(ultimo||nasceu));
      }
      if(status!=='ativa' && acaso(5)===0)sql.prepare("INSERT INTO movimentos(tipo,criado_em,desde) VALUES('excluiu_conta',?,?)").run(iso(nasceu+acaso(Math.max(1,(AGORA-nasceu)/DIA|0))*DIA),dia(nasceu).slice(0,7));
      else {sql.prepare('INSERT INTO usuarios VALUES(?,?,?,?)').run(uid,plano,ate,iso(nasceu));vivos++}
    }
    lista.push({id:'fora',status:'RECEIVED',value:99,netValue:98,confirmedDate:'2026-12-02',creditDate:'2026-12-02'},{id:'aberta',status:'PENDING',value:40,netValue:39,subscription:'sub1'});
    lista.push({id:'lib',externalReference:'library-'+'a'.repeat(36),status:'CONFIRMED',value:90,netValue:87,confirmedDate:'2026-12-20',estimatedCreditDate:'2027-01-21'});
    const {visao:v}=await gestao({DB},'dono',asaas(lista),AGORA),n=v.meses.length-1;
    assert.equal(v.contas.agora,vivos); assert.equal(v.contas.fim[n],vivos);
    const p=v.planos; assert.equal(p.gratis+p.cortesia.equipe+p.cortesia.pro+p.pagando.equipe+p.pagando.pro,vivos);
    for(const b of [v.contas,{...v.assinaturas,chegaram:v.assinaturas.entraram,excluidas:v.assinaturas.sairam}])v.meses.forEach((_,i)=>{
      assert.equal(b.inicio[i]+b.chegaram[i]-b.excluidas[i],b.fim[i]); assert.ok(b.fim[i]>=0);
      if(i)assert.equal(b.inicio[i],b.fim[i-1]);
    });
    v.assinaturas.porque.forEach((x,i)=>assert.equal(x.venceu+x.devolvido+x.excluiu,v.assinaturas.sairam[i]));
    assert.equal(v.assinaturas.fim[n],p.pagando.equipe+p.pagando.pro,'Asaas e banco concordam sobre quem paga');
    assert.deepEqual(v.conferencia,{pagouSemPlano:0,planoSemCobranca:0,semRegistro:1});
    for(const m of v.dinheiro.meses){
      assert.equal(m.novas.v+m.renovacoes.v+m.trocas.v+m.library.v,m.vendido.v);
      assert.equal(m.novas.n+m.renovacoes.n+m.trocas.n+m.library.n,m.vendido.n);
      assert.equal(m.vendido.v-m.devolvido.v-m.taxas,m.liquido);
    }
    const t=v.dinheiro.total; assert.equal(t.vendido-t.devolvido-t.taxas,t.caiu+v.dinheiro.aCair.v);
    assert.equal(v.dinheiro.meses[n].fora.n,1);
  }
});
test('cartão conta como venda no dia e como dinheiro só quando cai; troca de plano não vira assinatura nova',async()=>{
  const {sql,DB}=banco(); await gestao({DB},'dono',null,AGORA);
  sql.exec("INSERT INTO usuarios VALUES('uaa','pro','2027-02-20','2026-11-01')");
  const base={status:'CONFIRMED',value:15,netValue:14,subscription:'s1',externalReference:'uaa:equipe:mensal'};
  const {visao:v}=await gestao({DB},'dono',asaas([{...base,id:'a',confirmedDate:'2026-12-01',estimatedCreditDate:'2027-01-02'},
    {...base,id:'b',subscription:'s2',externalReference:'uaa:pro:mensal',value:40,netValue:39,confirmedDate:'2026-12-10',estimatedCreditDate:'2027-01-11'}]),AGORA);
  const m=v.dinheiro.meses.at(-1);
  assert.deepEqual([m.novas.n,m.trocas.n,m.vendido.v,m.caiu.v],[1,1,5500,0]);
  assert.deepEqual(v.dinheiro.aCair.datas,[{dia:'2027-01-02',v:1400},{dia:'2027-01-11',v:3900}]);
  assert.equal(v.assinaturas.entraram.at(-1),1);
});
test('lista incompleta do Asaas não vira soma parcial',async()=>{
  const {DB}=banco();
  const {visao:v}=await gestao({DB},'dono',async(_,c)=>c.includes('offset=0')?{status:200,j:{data:Array.from({length:100},(_,i)=>({id:'p'+i,status:'PENDING'})),hasMore:true}}:{status:500,j:{}},AGORA);
  assert.equal(v.dinheiro,null); assert.equal(v.assinaturas,null);
});
