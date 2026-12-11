/* Painel executivo: métricas determinísticas sobre o estado atual autorizado. */
(function (root) {
  'use strict';
  var statuses = ['afazer','andamento','aguardando','realizado','validado'];
  function dia(v) {
    if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
    var p = v.split('-').map(Number), d = new Date(p[0], p[1]-1, p[2]);
    return d.getFullYear()===p[0] && d.getMonth()===p[1]-1 && d.getDate()===p[2] ? v : null;
  }
  function visao(input, hoje) {
    if (!dia(hoje)) throw new Error('Data de referência inválida.');
    var tarefas = (Array.isArray(input) ? input : []).filter(function(t){return t && typeof t==='object';});
    var fases = statuses.map(function(s){return {status:s,total:0,atrasadas:0};});
    fases.push({status:'outros',total:0,atrasadas:0});
    var concluido=0, validado=0, vencidas=0, vencidasFeitas=0, semPrazo=0, semResponsavel=0;
    var atrasadas=[], marcos=[];
    tarefas.forEach(function(t){
      var feito=t.status==='realizado'||t.status==='validado', prazo=dia(t.prazo);
      var fase=fases.find(function(f){return f.status===t.status;})||fases[fases.length-1];
      fase.total++;
      if(feito)concluido++;
      if(t.status==='validado')validado++;
      if(!prazo)semPrazo++;
      if(!feito&&(!Array.isArray(t.responsaveis)||!t.responsaveis.length))semResponsavel++;
      if(prazo&&prazo<=hoje){vencidas++;if(feito)vencidasFeitas++;}
      if(prazo&&prazo<hoje&&!feito){fase.atrasadas++;atrasadas.push(t);}
      if(t.marco)marcos.push({id:t.id,nome:String(t.texto||'Marco sem título'),prazo:prazo,feito:feito,atrasado:!!(prazo&&prazo<hoje&&!feito)});
    });
    atrasadas.sort(function(a,b){return a.prazo.localeCompare(b.prazo);});
    marcos.sort(function(a,b){return (a.prazo||'9999').localeCompare(b.prazo||'9999');});
    var total=tarefas.length, pct=function(n,d){return d?Math.round(n/d*100):null;};
    var maior=fases.slice().sort(function(a,b){return b.atrasadas-a.atrasadas;})[0];
    return {total:total,concluido:concluido,validado:validado,percentual:pct(concluido,total),percentualValidado:pct(validado,total),vencimentos:vencidas,vencimentosConcluidos:vencidasFeitas,percentualVencimentos:pct(vencidasFeitas,vencidas),semPrazo:semPrazo,semResponsavel:semResponsavel,atrasadas:atrasadas,marcos:marcos,fases:fases.filter(function(f){return f.total>0;}),maiorAtraso:maior.atrasadas?{status:maior.status,total:maior.atrasadas,percentual:pct(maior.atrasadas,atrasadas.length)}:null};
  }
  root.NFMetricasPainel=Object.freeze({visao:visao,dia:dia});
})(typeof window==='undefined'?globalThis:window);
