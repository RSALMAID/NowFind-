// Verificação somente de leitura com conta sintética no Worker isolado.
import assert from 'node:assert/strict';
const chave=process.env.STAGING_ACCESS_KEY;
const token=process.env.STAGING_LIBRARY_SESSION;
if(!chave || !token){
  console.error('Homologação indisponível. Faltam acesso ao staging e sessão sintética da Library.');
  process.exitCode=2;
} else {
  const base='https://nowfind-ia-staging.raul-almeida-siqueira.workers.dev/api/conta/library';
  const headers={'X-Staging-Key':chave,Authorization:'Bearer '+token};
  async function consultar(path){
    const res=await fetch(base+path,{headers,redirect:'error',signal:AbortSignal.timeout(20000)});
    assert.equal(res.status,200,'Ambiente de teste indisponível');
    const dados=await res.json();
    assert.ok(dados.ok);
    return dados;
  }
  const plano=await consultar('');
  assert.equal(plano.ligado,true,'Sandbox desativado');
  assert.deepEqual(plano.ofertas.ilimitado,{valor:9000,vagas:-1});
  assert.equal(plano.limite,50,'Use uma conta sintética gratuita');
  assert.equal(plano.pendente,null,'Conferir pedido pendente antes de continuar');
  const acervo=await consultar('/acervo');
  assert.ok(Array.isArray(JSON.parse(acervo.conteudo).library.livros));
  console.log('Sandbox habilitado e acervo acessível. Nenhuma cobrança criada.');
}
