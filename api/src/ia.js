export const GEMMA = "@cf/google/gemma-4-26b-a4b-it";
export const GPT = "@cf/openai/gpt-oss-120b";
export const LLAMA = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
export const WHISPER = "@cf/openai/whisper-large-v3-turbo";

// Nanodólares por token de entrada e saída. Cloudflare Workers AI.
const tarifas = { [GEMMA]: [100,300], [GPT]: [350,750], [LLAMA]: [293,2253] };

async function registrar(env, conta, modelo, resultado) {
  const mes = new Date(Date.now() - 10800000).toISOString().slice(0,7);
  const uso = resultado?.usage;
  const entrada = uso?.prompt_tokens ?? uso?.input_tokens;
  const saida = uso?.completion_tokens ?? uso?.output_tokens;
  const audio = modelo === WHISPER;
  const medido = audio ? Number.isFinite(resultado?.duration) && resultado.duration > 0 :
    [entrada, saida].every(n => Number.isSafeInteger(n) && n >= 0);
  const custo = !medido ? 0 : audio ? Math.round(resultado.duration * 500000 / 60) :
    entrada * tarifas[modelo][0] + saida * tarifas[modelo][1];
  const gravar = env.DB.prepare(`INSERT INTO consumo_ia
    (usuario_id,mes,modelo,chamadas,falhas,sem_medicao,entrada,saida,nanos_usd)
    VALUES (?,?,?,1,?,?,?,?,?)
    ON CONFLICT(usuario_id,mes,modelo) DO UPDATE SET
      chamadas=chamadas+1, falhas=falhas+excluded.falhas,
      sem_medicao=sem_medicao+excluded.sem_medicao, entrada=entrada+excluded.entrada,
      saida=saida+excluded.saida, nanos_usd=nanos_usd+excluded.nanos_usd`)
    .bind(conta.id, mes, modelo, resultado == null ? 1 : 0, medido ? 0 : 1,
      medido && !audio ? entrada : 0, medido && !audio ? saida : 0, custo);
  const total = env.DB.prepare("SELECT SUM(nanos_usd) AS custo FROM consumo_ia WHERE usuario_id=? AND mes=?").bind(conta.id, mes);
  const [,res] = await env.DB.batch([gravar,total]);
  const acumulado = res.results[0].custo;
  const alerta = conta.plano === "pro" ? 1500000000 : 450000000;
  if (acumulado >= alerta && acumulado - custo < alerta)
    console.warn("ia_orcamento_mensal", {mes, plano:conta.plano, nanos_usd:acumulado});
}

export async function executarIA(env, conta, modelo, pedido, opcoes) {
  let resultado;
  try {
    resultado = await env.AI.run(modelo, pedido, opcoes);
    return resultado;
  } finally {
    // Falha de telemetria nunca deve provocar uma segunda inferência.
    try { await registrar(env, conta, modelo, resultado); }
    catch { console.warn("ia_medicao_indisponivel"); }
  }
}

// Somente intenções simples e explícitas em português usam a rota econômica.
export function modeloConversa(texto) {
  const pedido = texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  if (/\b(riscos?|analise|analisar|impactos?|dependencias?|estrategia|diagnostico)\b/.test(pedido)) return GPT;
  return /^(?:por favor,? )?(?:resuma|resumir|faca um resumo|priorize|priorizar|organize|organizar|planeje (?:o |meu )?dia|planejar (?:o |meu )?dia|liste (?:as |minhas )?prioridades)\b/.test(pedido) ? GEMMA : GPT;
}
