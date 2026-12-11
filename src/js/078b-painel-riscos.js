/* Matriz executiva de riscos: somente diagnósticos persistidos do projeto e espaço atuais. */
(function (root) {
  'use strict';
  function nota(v) { return typeof v==='number'&&Number.isInteger(v)&&v>=1&&v<=5?v:null; }
  function faixa(n) { return n>=15?'critico':n>=8?'alto':n>=4?'moderado':'baixo'; }
  function consolidar(registros, espaco, projeto) {
    if(!espaco||!projeto||espaco==='__local'||projeto==='avulsas')return null;
    var lista=Array.isArray(registros)?registros:[], vistos=new Set(), riscos=[], rascunhos=0, semAvaliacao=0, semMitigacao=0;
    var celulas=Array.from({length:5},function(){return [0,0,0,0,0];});
    lista.forEach(function(r){
      if(!r||r.espaco_id!==espaco||r.projeto_id!==projeto||r.tipo!=='preditivo'||r.ferramenta!=='riscos_ia'||typeof r.id!=='string'||!r.id||vistos.has(r.id))return;
      vistos.add(r.id);
      var rs=r.dados&&Array.isArray(r.dados.riscos)?r.dados.riscos:[];
      if(r.estado==='rascunho'){rascunhos++;return;}
      if(r.estado!=='concluido')return;
      var ids=new Set();
      rs.forEach(function(x){
        if(!x||typeof x!=='object'||typeof x.titulo!=='string'||!x.titulo.trim())return;
        if(typeof x.id==='string'&&x.id){if(ids.has(x.id))return;ids.add(x.id);}
        var p=nota(x.probabilidade),i=nota(x.impacto),score=p&&i?p*i:null;
        var mitigacao=typeof x.mitigacao==='string'?x.mitigacao.trim():'';
        if(score===null)semAvaliacao++;else celulas[5-p][i-1]++;
        if(!mitigacao)semMitigacao++;
        riscos.push({titulo:x.titulo.trim(),diagnostico:String(r.titulo||'Diagnóstico'),atualizado:String(r.atualizado_em||''),p:p,i:i,score:score,faixa:score===null?'sem-avaliacao':faixa(score),mitigacao:mitigacao});
      });
    });
    riscos.sort(function(a,b){return (b.score??-1)-(a.score??-1);});
    return {riscos:riscos,celulas:celulas,total:riscos.length,criticos:riscos.filter(function(r){return r.faixa==='critico';}).length,semAvaliacao:semAvaliacao,semMitigacao:semMitigacao,rascunhos:rascunhos,limitePossivel:lista.length>=300};
  }
  function montar(espaco,projeto,verificarEscopo){
    var d=root.document;
    function el(tag,cls,txt){var e=d.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;}
    var card=el('section','nf-pn-cart nf-risk-card');
    card.appendChild(el('h4','','Riscos do projeto · matriz P × I'));
    card.appendChild(el('p','nf-pn-sub','Registros concluídos vinculados a este projeto. Não é contagem de riscos abertos ou encerrados.'));
    if(!espaco||!projeto||espaco==='__local'||projeto==='avulsas'){
      card.appendChild(el('p','nf-pn-vazio','A integração de diagnóstico existente atende projetos compartilhados. Não há registro consultável para este tipo de projeto.'));
      return card;
    }
    var btn=el('button','nf-exec-tarefa','Consultar riscos registrados');btn.type='button';
    var area=el('div','nf-risk-conteudo');area.setAttribute('aria-live','polite');
    card.appendChild(btn);card.appendChild(area);
    var vigente=function(){return card.isConnected&&typeof verificarEscopo==='function'&&verificarEscopo();};
    function pintar(m){
      area.replaceChildren();
      area.appendChild(el('p','nf-risk-resumo',m.total+' riscos registrados · '+m.criticos+' críticos (P × I ≥ 15) · '+m.semMitigacao+' sem mitigação descrita'));
      if(m.rascunhos)area.appendChild(el('p','nf-pn-nota',m.rascunhos+' diagnóstico(s) em rascunho excluído(s) da matriz.'));
      if(m.limitePossivel)area.appendChild(el('p','nf-pn-nota','Resultado possivelmente parcial: a API limita a consulta aos 300 diagnósticos mais recentes do espaço.'));
      if(!m.total){area.appendChild(el('p','nf-pn-vazio','Nenhum risco encontrado nos diagnósticos concluídos deste projeto nesta consulta. Isso não comprova ausência de risco.'));return;}
      var matriz=el('table','nf-risk-matriz');
      matriz.appendChild(el('caption','','Quantidade de riscos por probabilidade e impacto (escala ordinal de 1 a 5)'));
      var thead=el('thead'), tr=el('tr'), eixo=el('th','','P / I');eixo.scope='col';tr.appendChild(eixo);
      for(var i=1;i<=5;i++){var th=el('th','',String(i));th.scope='col';tr.appendChild(th);}
      thead.appendChild(tr);matriz.appendChild(thead);
      var tbody=el('tbody'), lista=el('div','nf-risk-lista');
      function detalhes(p,i){
        lista.replaceChildren();
        var rs=p?m.riscos.filter(function(r){return r.p===p&&r.i===i;}):m.riscos;
        lista.appendChild(el('h5','',p?'P '+p+' × I '+i+' · '+rs.length+' risco(s)':'Riscos priorizados · '+rs.length));
        rs.slice(0,20).forEach(function(r){
          var item=el('article','nf-risk-item');
          item.appendChild(el('strong','',r.titulo));
          item.appendChild(el('small','',r.score===null?'P/I não avaliados ou inválidos':'P '+r.p+' × I '+r.i+' = '+r.score+' · '+r.faixa.replace('critico','crítico')));
          item.appendChild(el('small','','Diagnóstico: '+r.diagnostico+(r.atualizado?' · '+r.atualizado.slice(0,10):'')));
          item.appendChild(el('p','',r.mitigacao?'Mitigação: '+r.mitigacao:'Decisão necessária: definir mitigação.'));
          lista.appendChild(item);
        });
        if(rs.length>20)lista.appendChild(el('p','nf-pn-nota','Exibidos 20 de '+rs.length+'. Consulte o diagnóstico original para a lista completa.'));
      }
      for(var p=5;p>=1;p--){
        var row=el('tr'), label=el('th','',String(p));label.scope='row';row.appendChild(label);
        for(var j=1;j<=5;j++){
          (function(p,i){
            var n=m.celulas[5-p][i-1], td=el('td','nf-risk-'+faixa(p*i)), b=el('button','',String(n));b.type='button';
            b.disabled=!n;b.setAttribute('aria-label',n+' riscos, probabilidade '+p+', impacto '+i+', faixa '+faixa(p*i));
            b.onclick=function(){detalhes(p,i);};td.appendChild(b);row.appendChild(td);
          })(p,j);
        }
        tbody.appendChild(row);
      }
      matriz.appendChild(tbody);area.appendChild(matriz);
      area.appendChild(el('p','nf-pn-nota','Faixas: 1–3 baixo · 4–7 moderado · 8–14 alto · 15–25 crítico. P/I são classificações registradas, não probabilidades estatísticas. Valores padrão podem exigir revisão.'));
      if(m.semAvaliacao)area.appendChild(el('p','nf-pn-nota',m.semAvaliacao+' registro(s) sem avaliação válida; não posicionados na matriz.'));
      var todos=el('button','nf-exec-tarefa','Mostrar todos os riscos');todos.type='button';todos.onclick=function(){detalhes();};area.appendChild(todos);area.appendChild(lista);detalhes();
    }
    btn.onclick=async function(){
      if(!vigente())return;
      area.textContent='Consultando diagnósticos…';btn.disabled=true;
      try{
        if(!root.NFD||typeof root.NFD.api!=='function')throw Error('indisponivel');
        var r=await root.NFD.api('/lista?espaco='+encodeURIComponent(espaco),'GET');
        if(!vigente())return;
        if(!r||r.status!==200||!r.j||!r.j.ok||!Array.isArray(r.j.registros)){
          area.textContent='Não foi possível consultar os riscos. Verifique acesso e conexão.';return;
        }
        pintar(consolidar(r.j.registros,espaco,projeto));
      }catch(e){if(vigente())area.textContent='Consulta de riscos indisponível.';}
      finally{if(vigente()){btn.disabled=false;btn.textContent='Atualizar riscos registrados';}}
    };
    return card;
  }
  root.NFRiscosPainel=Object.freeze({consolidar:consolidar,montar:montar});
})(typeof window==='undefined'?globalThis:window);
