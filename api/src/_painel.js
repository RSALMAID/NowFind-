// Modelo fixo sem dados de usuários. Enviado pela API após validar o titular.
export const painel = `
<header><nav><img src="/icon-192.png" width="32" height="32" alt="">NowFind <span>Gestão</span><a href="/">Voltar ao app ↗</a></nav></header>
<main>
<div class="top"><div><small>ÁREA DO PROPRIETÁRIO</small><h1>Visão geral</h1></div>
<div class="actions"><input type="month" aria-label="Mês de referência" id="mes"><button id="reload">Atualizar</button></div></div>
<p role="status" id="status">Verificando acesso…</p>

<div id="dados" hidden>
<section class="kpis">
<article class="lead"><h2>Crédito líquido</h2><strong id="net"></strong><span id="creditos"></span></article>
<article><h2>Receita bruta</h2><strong id="gross"></strong><span>Créditos do mês</span></article>
<article><h2>Contas atuais</h2><strong id="total"></strong><span id="novas"></span></article>
<article><h2>IA estimada</h2><strong id="custo"></strong><span id="calls"></span></article>
</section>
<article class="links"><h2>Acessos rápidos</h2><div><a href="https://dash.cloudflare.com/" target="_blank" rel="noopener noreferrer">Cloudflare ↗<span>IA, faturas e banco D1</span></a><a href="https://www.asaas.com/" target="_blank" rel="noopener noreferrer">Asaas ↗<span>Cobranças e extrato</span></a><a href="https://resend.com/emails" target="_blank" rel="noopener noreferrer">Resend ↗<span>Entregas de e-mail</span></a><a href="https://github.com/RSALMAID/NowFind-" target="_blank" rel="noopener noreferrer">GitHub ↗<span>Código do NowFind</span></a><a href="https://github.com/RSALMAID/NowFind-/actions" target="_blank" rel="noopener noreferrer">GitHub Actions ↗<span>Testes e publicações</span></a><a href="https://developers.cloudflare.com/workers-ai/platform/pricing/" target="_blank" rel="noopener noreferrer">Workers AI ↗<span>Preços e franquia</span></a></div></article>
<section class="pair">
<article><h2>Recebimentos <a href="https://www.asaas.com/" target="_blank" rel="noopener">Asaas ↗</a></h2>
<div id="vendas"></div>
<p>Inclui cobranças dos apps com status RECEIVED pela data de crédito. O Study faz parte da assinatura do NowFind. Confira estornos, antecipações e ajustes no extrato.</p>
</article>
<article><h2>Acesso aos aplicativos <small>AGORA</small></h2>
<div id="apps"></div>
<p>Os planos indicam acesso vigente e podem incluir testes. A conta de proprietário fica fora dos planos comerciais. Os três apps compartilham o cadastro.</p>
</article>
</section>
<section class="pair">
<article><h2>Uso de IA <a href="https://dash.cloudflare.com/" target="_blank" rel="noopener">Cloudflare ↗</a></h2>
<div id="modelos"></div><p id="uso"></p><p id="falhas"></p>
<p>Estimativa em dólares antes da franquia. Uma solicitação pode gerar várias chamadas. Os registros de contas excluídas deixam de aparecer.</p>
</article>
<article><h2>Orçamento de IA</h2>
<label>Meta mensal em US$ <input id="meta" type="number" min="0.01" step="0.01" placeholder="Definir"></label>
<progress id="bar" max="100" value="0"></progress>
<p id="alerta" aria-live="polite"></p>
<p>A meta fica neste navegador. O aviso aparece ao abrir ou atualizar o painel e não bloqueia o serviço.</p>
<h3>Quando pagar</h3>
<p>Workers AI inclui 10.000 Neurons por dia. A franquia volta às 21h de Brasília. No Free, o serviço pode parar até a renovação. No Paid, o excedente custa US$ 0,011 por mil Neurons, além do plano.</p>
<a href="https://developers.cloudflare.com/workers-ai/platform/pricing/" target="_blank" rel="noopener">Consultar tarifas ↗</a>
</article>
</section>
<article><h2>Resultado do mês</h2><p>Informe despesas em reais, incluindo a fatura efetiva de IA, hospedagem, e-mail e impostos. As taxas descontadas pelo Asaas já estão no líquido.</p>
<label>Despesas em R$ <input id="despesas" type="number" min="0" step="0.01" placeholder="Informar"></label>
<div id="saldo"></div><p>Simulação salva por mês neste navegador. Confira os valores no fechamento.</p>
</article>
<article><h2>Rotina de manutenção</h2>
<details open><summary>Semanal · IA e infraestrutura</summary><p>Na <a href="https://dash.cloudflare.com/">Cloudflare</a>, selecione sua conta e abra Workers AI para conferir os Neurons. Em Billing, confira plano, cartão e faturas. No Worker nowfind-ia, verifique erros e os alertas ia_orcamento_mensal. Eles aparecem ao cruzar US$ 0,45 por conta Time ou US$ 1,50 por Pro no mês. As cotas diárias são 30 e 100 pedidos, respectivamente.</p></details>
<details><summary>Semanal · Cobranças e e-mails</summary><p>No <a href="https://www.asaas.com/">Asaas</a>, confira cobranças vencidas, estornos e falhas em Integrações → Logs de Webhooks. Em <a href="https://resend.com/emails">Resend</a>, revise entregas, rejeições e franquia de envio.</p></details>
<details><summary>Mensal · Segurança e fechamento</summary><p>Confira o extrato com os créditos acima. Lance as despesas, revise as chaves próximas do vencimento e confira o Time Travel do D1 nowfind-db. Guarde uma cópia criptografada e teste a restauração em banco isolado.</p></details>
</article>
</div>
</main>`;
