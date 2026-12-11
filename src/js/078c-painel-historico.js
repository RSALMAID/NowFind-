/* Histórico de observações agregadas, sem nomes, IDs de tarefas ou conteúdo. */
(function(root){
  'use strict';
  var LIMITE=180;
  var campos=['total','concluido','validado','atrasadas','semPrazo','vencimentos','vencimentosConcluidos'];
  function diaBrasilia(instante){
    var d=new Date(instante);
    if(!Number.isFinite(d.getTime()))throw new Error('Instante inválido.');
    var p=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d);
    function v(t){return p.find(function(x){return x.type===t;}).value;}
    return v('year')+'-'+v('month')+'-'+v('day');
  }
  function validar(r){
    if(!r||r.v!==1||typeof r.em!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(r.em))return null;
    var d=new Date(r.em);
    if(!Number.isFinite(d.getTime())||d.toISOString()!==r.em||diaBrasilia(d)!==r.dia)return null;
    if(campos.some(function(k){return !Number.isSafeInteger(r[k])||r[k]<0||r[k]>r.total;}))return null;
    if(r.validado>r.concluido||r.atrasadas>r.total-r.concluido||r.vencimentosConcluidos>r.vencimentos||r.vencimentosConcluidos>r.concluido||r.atrasadas>r.vencimentos-r.vencimentosConcluidos)return null;
    var out={v:1,em:r.em,dia:r.dia};
    campos.forEach(function(k){out[k]=r[k];});
    return out;
  }
  function mesclar(a,b){
    var mapa=new Map();
    [a,b].forEach(function(lista){
      (Array.isArray(lista)?lista:[]).forEach(function(r){
        var novo=validar(r);if(!novo)return;
        var velho=mapa.get(novo.dia);
        if(!velho||novo.em>velho.em||(novo.em===velho.em&&JSON.stringify(novo)>JSON.stringify(velho)))mapa.set(novo.dia,novo);
      });
    });
    return Array.from(mapa.values()).sort(function(a,b){return a.dia.localeCompare(b.dia);}).slice(-LIMITE);
  }
  function registrar(lista,tarefas,instante){
    var d=new Date(instante), dia=diaBrasilia(d);
    var m=root.NFMetricasPainel.visao(tarefas,dia);
    var r={v:1,em:d.toISOString(),dia:dia,total:m.total,concluido:m.concluido,validado:m.validado,atrasadas:m.atrasadas.length,semPrazo:m.semPrazo,vencimentos:m.vencimentos,vencimentosConcluidos:m.vencimentosConcluidos};
    return mesclar(lista,[r]);
  }
  function percentual(r){return r.total?Math.round(100*r.concluido/r.total):null;}
  function comparar(lista){
    var h=mesclar(lista,[]), atual=h[h.length-1], anterior=h[h.length-2];
    if(!anterior)return null;
    var p=percentual(atual), a=percentual(anterior);
    return {de:anterior.dia,ate:atual.dia,escopo:atual.total-anterior.total,concluido:atual.concluido-anterior.concluido,atrasadas:atual.atrasadas-anterior.atrasadas,pp:p===null||a===null?null:p-a};
  }
  root.NFHistoricoPainel=Object.freeze({mesclar:mesclar,registrar:registrar,comparar:comparar,percentual:percentual,diaBrasilia:diaBrasilia,limite:LIMITE});
})(typeof window==='undefined'?globalThis:window);
