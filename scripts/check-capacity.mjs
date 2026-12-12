// Mede somente o preview em memória. Nenhuma URL externa ou credencial real é aceita.
import assert from 'node:assert/strict';
import {createPreview} from './preview.mjs';

const total = 2000;
const concorrencia = 100;
const server = createPreview();
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origem = 'http://127.0.0.1:' + server.address().port;

try {
  const pagina = await (await fetch(origem)).text();
  const token = pagina.match(/preview-[\da-f-]{36}/)[0];
  const headers = {Authorization:'Bearer ' + token};
  const paths = ['/', '/app.css', '/app.js', '/api/conta/dados', '/api/conta/espacos'];
  const duracoes = [];
  let emitidas = 0;
  const inicio = performance.now();
  await Promise.all(Array.from({length:concorrencia}, async () => {
    while (emitidas < total) {
      const caminho = paths[emitidas++ % paths.length];
      const antes = performance.now();
      const resposta = await fetch(origem + caminho, {headers,signal:AbortSignal.timeout(15000)});
      assert.equal(resposta.status, 200, caminho);
      await resposta.arrayBuffer();
      duracoes.push(performance.now() - antes);
    }
  }));
  const segundos = (performance.now() - inicio) / 1000;
  duracoes.sort((a,b) => a-b);
  console.log(JSON.stringify({
    requisicoes:duracoes.length, concorrencia, falhas:0,
    segundos:Number(segundos.toFixed(2)), porSegundo:Math.round(total / segundos),
    p95Ms:Number(duracoes[Math.ceil(total * .95) - 1].toFixed(1))
  }));
} finally {
  await new Promise(resolve => server.close(resolve));
}
