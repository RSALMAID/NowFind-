import {capacidade} from './library.js';

// Mantém cada linha bem abaixo de 2 MB mesmo com caracteres multibyte.
function separar(texto) {
  const partes=[];
  for (let i=0;i<texto.length;) {
    let fim=Math.min(i+240000,texto.length);
    if (fim<texto.length && /[\uD800-\uDBFF]/.test(texto[fim-1])) fim--;
    partes.push(texto.slice(i,fim));
    i=fim;
  }
  return partes;
}

export async function acervo(db,uid,req,json,ilimitado=false) {
  const stmt=(sql,...args)=>db.prepare(sql).bind(...args);
  const meta=()=>stmt('SELECT * FROM library_acervos WHERE usuario_id=?',uid).first();
  const ler=async()=>{
    for(let tentativa=0;tentativa<3;tentativa++){
      const atual=await meta();
      if (!atual) {
        const antigo=await stmt('SELECT conteudo,atualizado_em FROM dados_usuario WHERE usuario_id=?',uid).first();
        if(await meta()) continue;
        const library=antigo && JSON.parse(antigo.conteudo).library;
        return {conteudo:JSON.stringify({library:library || {livros:[]}}),atualizado_em:'origem:'+(antigo?.atualizado_em||''),migrar:!!library};
      }
      const partes=[];
      for(let i=0;i<atual.partes;i++) {
        const parte=await stmt('SELECT texto FROM library_blocos WHERE usuario_id=? AND versao=? AND numero=?',uid,atual.versao,i).first();
        if (!parte) break;
        partes.push(parte.texto);
      }
      if (partes.length===atual.partes) return {conteudo:partes.join(''),atualizado_em:atual.versao};
    }
    throw new Error('Não foi possível ler uma versão completa do acervo.');
  };
  if(req.method==='GET') return json({ok:true,...await ler()});
  if(req.method!=='POST') return json({ok:false},405);
  const b=await req.json().catch(()=>null);
  let lib;
  try {lib=JSON.parse(b.conteudo).library;} catch {return json({ok:false},400);}
  if(!Array.isArray(lib?.livros) || !lib.livros.every(l=>l && typeof l.id==='string' && l.id) ||
      typeof b.base!=='string') return json({ok:false},400);
  const antigo=await meta();
  const conflito=async()=>json({ok:false,conflito:true,...await ler()},409);
  if (antigo ? b.base!==antigo.versao : !b.base.startsWith('origem:')) return conflito();
  let anterior=antigo?.quantidade || 0;
  if(!antigo) {
    const origem=await stmt('SELECT conteudo,atualizado_em FROM dados_usuario WHERE usuario_id=?',uid).first();
    if (b.base!=='origem:'+(origem?.atualizado_em||'')) return conflito();
    anterior=origem && JSON.parse(origem.conteudo).library?.livros?.length || 0;
  }
  const n=lib.livros.length;
  if(!ilimitado && n>Math.max(50,anterior)){
    const limite=await capacidade(db,uid);
    if(limite!==null && n>limite) return json({ok:false,limite,erro:'Limite de livros atingido.'},403);
  }
  const conteudo=JSON.stringify({library:lib});
  if(conteudo.length>12000000) return json({ok:false,erro:'Acervo excede o tamanho de sincronização.'},413);
  const partes=separar(conteudo), v=crypto.randomUUID();
  // O lote do D1 é transacional. Só o vencedor da troca de versão grava ou remove blocos.
  const comandos=[antigo ?
    stmt('UPDATE library_acervos SET versao=?,partes=?,quantidade=? WHERE usuario_id=? AND versao=?',v,partes.length,n,uid,b.base) :
    stmt(`INSERT OR IGNORE INTO library_acervos(usuario_id,versao,partes,quantidade)
          SELECT ?,?,?,? WHERE COALESCE((SELECT atualizado_em FROM dados_usuario WHERE usuario_id=?),'')=?`,
          uid,v,partes.length,n,uid,b.base.slice(7))];
  const guarda='EXISTS(SELECT 1 FROM library_acervos WHERE usuario_id=? AND versao=?)';
  for (const [i,parte] of partes.entries())
    comandos.push(stmt('INSERT INTO library_blocos SELECT ?,?,?,? WHERE '+guarda,uid,v,i,parte,uid,v));
  if(antigo) comandos.push(stmt('DELETE FROM library_blocos WHERE usuario_id=? AND versao=? AND '+guarda,uid,antigo.versao,uid,v));
  else comandos.push(stmt(`UPDATE dados_usuario SET conteudo=json_remove(conteudo,'$.library'),atualizado_em=?
      WHERE usuario_id=? AND json_type(conteudo,'$.library') IS NOT NULL AND `+guarda,new Date().toISOString(),uid,uid,v));
  const [resultado]=await db.batch(comandos);
  if (!resultado.meta.changes) return conflito();
  return json({ok:true,atualizado_em:v});
}
