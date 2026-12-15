// Correção pontual do Worker anterior às migrações 0004–0008.
import {readFileSync, writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const file=process.argv[2];
let src=readFileSync(file,'utf8');
const marker='    /* ===== ASSINATURA (Asaas) ===== */';
const flag='pagamento_ligado: !!env.ASAAS_API_KEY';
for(const needle of [marker,flag]) assert.equal(src.split(needle).length,2);
src=src.replace(marker,marker+`
    // Este build anterior às migrações não pode receber nem iniciar pagamentos.
    if (request.method === "POST" && ["/api/conta/assinar","/api/conta/cancelar-assinatura","/api/conta/webhook-asaas"].includes(url.pathname)) {
      return json({ok:false, codigo:"PAGAMENTOS_PAUSADOS", erro:"Pagamentos temporariamente indisponíveis."},503);
    }`).replace(flag,'pagamento_ligado: false');
// Publicar a modalidade sem convite já prevista no cadastro. A versão
// anterior mantém o convite configurado para uma eventual reversão.
const gate='const CODIGO = String(env.CODIGO_CONVITE || "").trim();';
assert.equal(src.split(gate).length,2);
assert.ok(src.includes('dentroDoLimite("cadastro-ip|"'));
src=src.replace(gate,'const CODIGO = env.CADASTRO_PUBLICO === "sim" ? "" : String(env.CODIGO_CONVITE || "").trim();');
// Comparação literal para e-mails longos e caracteres especiais no D1.
const anterior='passos.push(env.DB.prepare("DELETE FROM tentativas_login WHERE chave LIKE ? OR chave = ?").bind(u.email + "|%", "esqueci-email|" + String(u.email || "").toLowerCase()));';
assert.equal(src.split(anterior).length,2);
src=src.replace(anterior,'passos.push(env.DB.prepare("DELETE FROM tentativas_login WHERE instr(chave, ?) = 1 OR chave = ?").bind(u.email + "|", "esqueci-email|" + String(u.email || "").toLowerCase()));');
writeFileSync(file,src);
const {default:worker}=await import(pathToFileURL(file));
const env={ASAAS_URL:'https://api-sandbox.asaas.com/v3',ASAAS_API_KEY:'test',ASAAS_WEBHOOK_TOKEN:'test'};
globalThis.fetch=()=>assert.fail('Chamada externa inesperada');
for (const route of ['assinar','cancelar-assinatura','webhook-asaas']) {
  const url='https://example.invalid/api/conta/'+route;
  const res=await worker.fetch(new Request(url,{method:'POST',body:'{}'}),env);
  assert.equal(res.status,503);
  assert.equal((await res.json()).codigo,'PAGAMENTOS_PAUSADOS');
  assert.equal((await worker.fetch(new Request(url,{method:'OPTIONS'}),env)).status,200);
}
assert.equal((await worker.fetch(new Request('https://example.invalid/api/conta/eu'),env)).status,401);
console.log('Bloqueio validado sem acesso ao D1 ou ao Asaas.');

const cadastro = await worker.fetch(new Request('https://example.invalid/api/conta/cadastro',
  {method:'POST',body:'{}'}),{...env,CADASTRO_PUBLICO:"sim",CODIGO_CONVITE:'apenas-teste'});
assert.equal(cadastro.status,400);
assert.match((await cadastro.json()).erro,/Preencha nome/);
