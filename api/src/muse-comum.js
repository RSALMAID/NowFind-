// O que as ferramentas de tarefas (muse.js) e do Study (muse-estudos.js) usam em comum.
export class ErroUso extends Error {}

export const aparar = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
export const semAcento = v => aparar(v, 200).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/* datas no horário de Brasília */
export function hojeBR() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
export function somarDias(iso, n) { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
export function dataValida(s) { return /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + 'T12:00:00Z')) && new Date(s + 'T12:00:00Z').toISOString().slice(0, 10) === s; }

/* acha pelo id, pelo nome (sem ligar para acento e maiúscula) ou por um pedaço do nome que só sirva para um */
export function acharPorNome(lista, ref) {
  const alvo = semAcento(ref);
  if (!alvo) return null;
  const parecidos = lista.filter(x => semAcento(x.nome).includes(alvo));
  return lista.find(x => x.id === ref) || lista.find(x => semAcento(x.nome) === alvo) || (parecidos.length === 1 ? parecidos[0] : null);
}

/* grava com a versão lida. Se o app ou outro pedido gravou no meio, espera um instante e refaz:
   a IA costuma mandar várias criações ao mesmo tempo, e nenhuma pode se perder. */
const TENTATIVAS = 12;
export async function insistir(tentar) {
  for (let t = 0; t < TENTATIVAS; t++) {
    if (t) await new Promise(r => setTimeout(r, Math.random() * 40 * t));
    const saida = await tentar();
    if (saida) return saida;
  }
  throw new ErroUso('O NowFind estava salvando outra mudança. Tente de novo em alguns segundos.');
}
