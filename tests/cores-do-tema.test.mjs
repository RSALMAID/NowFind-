import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const J=new URL('../src/js/',import.meta.url), le=f=>fs.readFileSync(new URL(f,J),'utf8'), ctx=vm.createContext({Math});
vm.runInContext(le('005z-cores-do-tema.js'),ctx); const N=ctx.NFCores;
const seis=le(fs.readdirSync(J).find(f=>f.startsWith('006-'))), pega=(nome)=>{const i=seis.indexOf('var '+nome+' = ['),f=seis.indexOf('];',i);assert.ok(i>0,nome);return vm.runInNewContext('('+seis.slice(seis.indexOf('[',i),f+1)+')')};
const CORES=pega('LISTA_CORES'), FUNDOS=pega('FUNDOS_FIXOS');
const lab=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4),x=[(.4124564*c[0]+.3575761*c[1]+.1804375*c[2])/.95047,.2126729*c[0]+.7151522*c[1]+.072175*c[2],(.0193339*c[0]+.119192*c[1]+.9503041*c[2])/1.08883].map(t=>t>216/24389?Math.cbrt(t):(24389/27*t+16)/116);return [116*x[1]-16,500*(x[0]-x[1]),200*(x[1]-x[2])]};
const longe=(a,b)=>Math.hypot(...lab(a).map((v,i)=>v-lab(b)[i]));
test('mudar o tom mantém a cor válida e anda para o lado certo',()=>{
  for(const c of CORES){const L=N.claridade(c[2]);assert.match(N.tom(c[2],L+.1),/^#[0-9A-F]{6}$/);assert.ok(N.lum(N.tom(c[2],L+.1))>N.lum(c[2]));assert.ok(longe(N.tom(c[2],L),c[2])<3,c[1])}
});
test('nenhum destaque ou fundo repetido',()=>{
  const vis=CORES.filter(c=>!c[4]); for(const l of [vis.map(c=>[c[1],c[2]]),FUNDOS.filter(f=>f[2]==='nowfind').map(f=>[f[1],f[3]]).concat([['Neutro','#F4F6FA']]),FUNDOS.filter(f=>f[2]==='noite').map(f=>[f[1],f[3]]).concat([['Noite','#090D16']])])
    l.forEach((a,i)=>l.slice(i+1).forEach(b=>assert.ok(longe(a[1],b[1])>7,a[0]+' × '+b[0]+' '+longe(a[1],b[1]).toFixed(1))));
  assert.equal(new Set(CORES.map(c=>c[0])).size,CORES.length); assert.equal(new Set(FUNDOS.map(f=>f[0])).size,FUNDOS.length);
});
test('todo fundo tem par do outro tom, textos legíveis e destaque visível',()=>{
  const id=Object.fromEntries(FUNDOS.map(f=>[f[0],f]));
  for(const f of FUNDOS){
    assert.ok(id[f[4]]&&id[f[4]][2]!==f[2],'par de '+f[1]); const esc=f[2]==='noite', s=N.superficies(f[3],esc);
    for(const b of [s.bg,s.card,s.card2,s.side,s.in]) assert.ok(N.contraste(s.tx,b)>=6,f[1]+' texto '+b); for(const b of [s.bg,s.card,s.card2]) for(const k of ['mut','sub','item']) assert.ok(N.contraste(s[k],b)>=4.5,f[1]+' '+k);
    for(const c of CORES){const d=N.destaque(c[2],c[3],[s.card,s.bg,s.card2],esc);assert.ok(N.contraste(d.a,s.card)>=1.9,f[1]+' '+c[1]);assert.ok(N.contraste(d.sobre,d.b)>=3.2,c[1]+' letra na ponta do degradê '+N.contraste(d.sobre,d.b).toFixed(2));assert.ok(N.contraste(d.sobre,d.a)>=3.5,c[1]+' letra no botão '+N.contraste(d.sobre,d.a).toFixed(2));for(const b of [s.bg,s.card,s.card2])assert.ok(N.contraste(d.tx,b)>=4.5,f[1]+' '+c[1]+' texto')}
  }
});
