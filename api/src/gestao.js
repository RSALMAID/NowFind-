// Exclusivo do titular. Nenhum identificador de cliente sai do Worker.
async function financeiro(env, asaas, mes) {
  const totais={nowfind:0,library:0,liquido:0,quantidade:0};
  const ids=new Set();
  // Paginação limitada. Em caso de falha, nunca apresentar uma soma parcial.
  for(let offset=0;offset<2000;offset+=100){
    const {status,j}=await asaas(env,'/payments?status=RECEIVED&limit=100&offset='+offset,'GET');
    if(status!==200 || !Array.isArray(j.data))return null;
    for(const p of j.data){
      const ref=p.externalReference||'';
      const app=/^library-[a-f0-9-]{36}$/.test(ref)?'library':
        /^u[a-f0-9]+:(equipe:mensal|pro:mensal|pro:anual)$/.test(ref)?'nowfind':null;
      if(!app || p.status!=='RECEIVED')continue;
      if(!p.id || ids.has(p.id) || !p.creditDate)return null;
      ids.add(p.id);
      if(p.creditDate.slice(0,7)!==mes)continue;
      if(!Number.isFinite(p.value)||!Number.isFinite(p.netValue))return null;
      totais[app]+=Math.round(p.value*100);
      totais.liquido+=Math.round(p.netValue*100);
      totais.quantidade++;
    }
    if(j.hasMore===false)return totais;
    if(!j.hasMore || j.data.length!==100)return null;
  }
  return null;
}

export async function gestao(env, titular, mes, asaas){
  const db=env.DB;
  const contas=await db.prepare(`SELECT COUNT(*) total,
    COUNT(CASE WHEN strftime('%Y-%m',criado_em,'-3 hours')=? THEN 1 END) novas,
    COUNT(CASE WHEN id<>? AND plano='equipe' AND (plano_ate IS NULL OR julianday(plano_ate)>julianday('now')) THEN 1 END) time,
    COUNT(CASE WHEN id<>? AND plano='pro' AND (plano_ate IS NULL OR julianday(plano_ate)>julianday('now')) THEN 1 END) pro
    FROM usuarios`).bind(mes,titular,titular).first();
  const ia=(await db.prepare(`SELECT modelo,SUM(chamadas) chamadas,SUM(falhas) falhas,
    SUM(sem_medicao) lacunas,SUM(nanos_usd) nanos,SUM(entrada) entrada,SUM(saida) saida
    FROM consumo_ia WHERE mes=? GROUP BY modelo ORDER BY 5 DESC`).bind(mes).all()).results;
  const uso=await db.prepare(`SELECT COUNT(DISTINCT usuario_id) pessoas,COALESCE(SUM(usos),0) pedidos
    FROM uso_ia WHERE dia>=? AND dia<=?`).bind(mes+'-01',mes+'-31').first();
  const acervos=await db.prepare('SELECT COUNT(*) total,COALESCE(SUM(quantidade),0) livros FROM library_acervos').first().catch(()=>null);
  const estudos=await db.prepare("SELECT COUNT(DISTINCT dono_id) pessoas FROM espacos WHERE tipo='estudo_pessoal'").first().catch(()=>null);
  const caixa=asaas?await financeiro(env,asaas,mes).catch(()=>null):null;
  return {ok:true,mes,contas,ia,uso,acervos,estudos,caixa};
}
