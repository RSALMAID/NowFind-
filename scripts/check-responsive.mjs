// Testa a interface real com o servidor de demonstração e uma sessão fictícia.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createPreview} from './preview.mjs';

const widths = [320, 390, 768, 1440];
const themes = ['nowfind', 'noite'];
const directory = process.env.NF_SCREENSHOTS;
const server = createPreview();
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
let browser;
const failures = [];

async function checkPublicAccount(browser, width) {
  const context = await browser.newContext({viewport:{width,height:810},serviceWorkers:'block'});
  const page = await context.newPage();
  page.setDefaultTimeout(5500);
  const requests = [];
  const files = new Set(['index.html','app.js','app.css','contato.js','ver-senha.js','privacidade.html','termos.html','excluir-conta.html','acompanhar/index.html','acompanhar/pagina.js','acompanhar/pagina.css']);
  // Serve a compilação real sem a sessão pré-carregada do preview. Nenhuma chamada externa.
  await context.route('**/*', async route => {
    const req = route.request();
    const url = new URL(req.url());
    const file = url.pathname.slice(1).replace(/\/$/,'/index.html') || 'index.html';
    if (url.origin === origin && files.has(file)) return route.fulfill({path:file});
    if (url.origin === origin && file.startsWith('assets/')) return route.continue();
    if (req.method() === 'POST' && url.pathname.startsWith('/api/conta/')) {
      requests.push([url.pathname,req.postDataJSON()]);
      return route.fulfill({json:{ok:false,erro:'Resposta simulada'}});
    }
    return route.abort();
  });
  try {
    await page.goto(origin);
    await page.locator('[data-lp=cadastro]:visible').first().click();
    await page.locator('#inNome').fill('Demonstração');
    await page.locator('#inEmail').fill('demo@example.invalid');
    await page.locator('#inSenha').fill('teste-local');
    await page.locator('#inConfirmar').fill('teste-local');
    // O olho mostra só a senha daquele campo, sem mexer no que foi digitado.
    const senha = page.locator('#inSenha'), olho = senha.locator('xpath=..').getByRole('button');
    await olho.click();
    assert.deepEqual([await senha.getAttribute('type'),await senha.inputValue(),await olho.getAttribute('aria-label')],['text','teste-local','Ocultar a senha']);
    assert.equal(await page.locator('#inConfirmar').getAttribute('type'),'password');
    await olho.click();
    assert.equal(await senha.getAttribute('type'),'password');
    if (width >= 900) await page.locator('#inCodigoConvite').fill(' DEMO ');
    await page.locator('#btnAuth').click();
    assert.match(await page.locator('#authMsg').innerText(),/aceite/);
    assert.equal(requests.length,0);
    await page.locator('#inAceite').check();
    await page.locator('#btnAuth').click();
    await page.locator('#authMsg').getByText('Resposta simulada').waitFor();
    assert.equal(requests[0][0],'/api/conta/cadastro');
    assert.equal(requests[0][1].codigo,width >= 900 ? 'DEMO' : '');
    assert.equal(requests[0][1].aceite,true);
    await page.locator('#btnTroca').click();
    await page.getByText('Esqueci minha senha',{exact:true}).click();
    await page.locator('#authMsg').getByText('Resposta simulada').waitFor();
    assert.deepEqual(requests[1],['/api/conta/esqueci',{email:'demo@example.invalid'}]);
    await page.goto(origin+'/?redefinir='+'a'.repeat(64));
    assert.equal(await page.locator('#nfRedSenha + button, #nfRedConf + button').count(),2);
    await page.locator('#nfRedOk').click();
    assert.match(await page.locator('#nfRedMsg').innerText(),/8 caracteres/);
    assert.equal(requests.length,2);
    await page.getByText('Voltar ao login',{exact:true}).click();
    await page.locator('#btnAuth').waitFor();
    assert.equal(new URL(page.url()).search,'');
    for (const doc of ['termos','privacidade','excluir-conta']) {
      await page.goto(origin+'/'+doc+'.html');
      const body = await page.locator('body').innerText();
      assert.match(body,/Configurações > Privacidade e dados|toque em Privacidade e dados/);
      assert.doesNotMatch(body,/preencher em contato|COLOQUE/);
      assert.ok(await page.locator('a[href^="mailto:"]').count());
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    }
    // Link de acompanhamento: abre sem conta, mostra só o que veio e avisa quando o link acabou.
    let ativo = true;
    await page.route('**/api/conta/acompanhar/ver',route=>route.fulfill(ativo?{json:{ok:true,projeto:{nome:'Reforma do escritório de contabilidade',total:4,feitas:1,atrasadas:1,fim:'2099-02-10',ate:'2099-03-01',mensagem:'Tudo caminhando.',atualizado_em:'2099-01-02T12:00:00Z',tarefas:[
      {texto:'Instalação elétrica com um nome bem comprido para caber em duas linhas',situacao:'andamento',prazo:'2099-01-01',atrasada:true},{texto:'Pintura',situacao:'afazer',prazo:'2099-01-20'},{texto:'Entrega das chaves',situacao:'afazer',marco:true,prazo:'2099-02-10'},{texto:'Demolição',situacao:'feita'}]}}}:{status:404,json:{ok:false}}));
    await page.goto(origin+'/acompanhar/#'+'a'.repeat(43));
    await page.getByRole('heading',{name:'Reforma do escritório de contabilidade'}).waitFor();
    assert.match(await page.locator('main').innerText(),/25%[\s\S]*1 de 4 tarefas prontas[\s\S]*era 01\/01/);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    assert.deepEqual([await page.evaluate(()=>document.cookie),(await context.cookies()).length],['',0]);
    ativo = false;
    await page.goto(origin+'/acompanhar/?outro#'+'b'.repeat(43));
    await page.getByText('Este link não está mais ativo').waitFor();
    console.log('OK conta e páginas legais',width);
  } finally { await context.close(); }
}

async function geometry(page, selector) {
  return page.locator(selector).evaluate(element => {
    const box = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return {left:box.left, right:box.right, top:box.top, bottom:box.bottom, height:box.height,
      width:box.width, background:style.backgroundColor, shadow:style.boxShadow, position:style.position};
  });
}

/* Configurações: no celular a lista abre primeiro e cada página volta para ela; no computador as duas ficam lado a lado. */
async function irConfig(page, painel) {
  const voltar = page.locator('#modalConfig [data-cfg=voltar]');
  if (await voltar.isVisible()) await voltar.click();
  await page.locator('#cfgMenu [data-painel="'+painel+'"]').click();
  await page.locator('#modalConfig .cfg-p[data-p="'+painel+'"]').waitFor();
}
async function abrirConfig(page, botao, painel) {
  await page.locator(botao).click();
  await page.getByRole('dialog',{name:'Configurações',exact:true}).waitFor();
  if (page.viewportSize().width < 800) assert.ok(await page.locator('#modalConfig .cfg-corpo').isHidden(), 'No celular, Configurações começa pela lista');
  await irConfig(page, painel);
}
async function verificarConfig(page) {
  const largura = page.viewportSize().width, janela = await geometry(page,'#modalConfig');
  assert.ok(janela.left >= -1 && janela.right <= largura + 1);
  for (const painel of ['conta','visual','avisos','agendas','plano','muse','dados']) {
    await irConfig(page, painel);
    assert.ok(await page.locator('#modalConfig .cfg-rola').evaluate(e => e.scrollWidth <= e.clientWidth), 'Sobra na lateral em ' + painel);
  }
  assert.equal(await page.getByRole('switch',{name:'Meus eventos'}).count(), 0); // só a página aberta fica ao alcance
  if (largura < 800) {
    await page.keyboard.press('Escape'); /* o mesmo caminho do gesto de voltar do Android */
    assert.ok(await page.locator('#cfgMenu').isVisible() && await page.locator('#modalConfig .cfg-corpo').isHidden());
  }
  await page.keyboard.press('Escape');
  await page.locator('#modalConfig').waitFor({state:'hidden'});
}
/* sino: junta o que pede atenção, zera o número ao abrir e resolve a tarefa ali mesmo */
async function verificarSino(page) {
  const sino = page.locator('.nf-sino');
  await sino.locator('.nf-sino-n').waitFor();
  await sino.click();
  const central = page.getByRole('dialog',{name:'Notificações',exact:true});
  await central.getByRole('heading',{name:'Convites',exact:true}).waitFor();
  await central.getByText('Pessoa convidou você para esta equipe').waitFor();
  assert.equal(await sino.locator('.nf-sino-n').count(), 0);
  const caixa = await central.boundingBox(), {width,height} = page.viewportSize();
  assert.ok(caixa.x >= -1 && caixa.x + caixa.width <= width + 1 && caixa.y >= -1 && caixa.y + caixa.height <= height + 1);
  const feito = central.getByRole('button',{name:/^Concluir: /}).first(), nome = await feito.getAttribute('aria-label');
  await feito.click();
  assert.equal(await central.getByRole('button',{name:nome,exact:true}).count(), 0);
  await central.getByRole('button',{name:'Desfazer'}).click();
  await central.getByRole('button',{name:nome,exact:true}).waitFor();
  await central.getByRole('button',{name:'Configurar notificações'}).click();
  await page.locator('#cfgAvisos').getByRole('switch',{name:/^Avisos neste/}).waitFor();
  await page.locator('#btnFecharConfig').click();
}
/* robô: fica onde a pessoa solta, sem grudar na borda nem se esconder, também depois de um tempo e de recarregar */
async function verificarRobo(page) {
  const antes = await page.locator('#nfFab').boundingBox();
  await page.mouse.move(antes.x + antes.width / 2, antes.y + antes.height / 2);
  await page.mouse.down(); await page.mouse.move(150, 300, {steps:6}); await page.mouse.up();
  const solto = await page.locator('#nfFab').boundingBox();
  assert.ok(Math.abs(solto.x + solto.width / 2 - 150) < 3 && Math.abs(solto.y + solto.height / 2 - 300) < 3);
  await page.waitForTimeout(5600);
  assert.deepEqual(await page.locator('#nfFab').boundingBox(), solto);
  await page.reload(); await page.locator('#nfFab').waitFor();
  assert.deepEqual(await page.locator('#nfFab').boundingBox(), solto);
  await page.evaluate(() => localStorage.removeItem('nowfind_robo_lugar'));
  await page.reload(); await page.locator('#nfHomeIndicadores .nf-home-kpi').nth(2).waitFor();
}

async function verificarProjeto(page, equipe) {
  const abas = page.locator('#abasProj');
  assert.equal(await abas.locator('button[disabled]').count(),0);
  assert.equal(await abas.locator('#arquivosProjeto').isVisible(),true);
  if (!equipe) {
    await abas.locator('#arquivosProjeto').click();
    await page.locator('dialog.nf-arqs button[aria-label="Fechar"]').click();
  }
  for (const aba of ['lista','linha','agenda','painel','detalhes','quadro']) {
    await abas.locator('[data-aba="'+aba+'"]').click();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1), 'Largura da página em '+aba);
    if (aba==='lista' && page.viewportSize().width < 800) {
      assert.ok(await page.locator('.nf-tb-rolagem').evaluate(el=>{
        el.scrollLeft=120;
        return el.scrollLeft>0 && window.scrollX===0;
      }));
    }
  }
}

async function checkWidth(page, width, theme) {
  await page.route('**/api/conta/espacos/convites', route => route.fulfill({json:{ok:true,convites:[{id:'convite-demo',espaco_nome:'Equipe fictícia',espaco_tipo:'espaco',de_nome:'Pessoa Convidada'}]}}));
  await page.goto(origin);
  await page.locator('#view-home').waitFor({state:'visible'});
  const themeButton = page.locator('#nfTemaRapido');
  await themeButton.waitFor();
  const isActive = () => page.locator('body').evaluate((body, value) => body.classList.contains('tema-' + value), theme);
  await themeButton.click();
  if (!(await isActive())) await themeButton.click();
  assert.equal(await page.locator('.home-ambientes, .home-ia, #homeDiagnostico').count(), 0);
  assert.ok(await page.locator('body').evaluate((body, value) => body.classList.contains('tema-' + value), theme));

  await page.locator('#nfHomeIndicadores .nf-home-kpi').nth(2).waitFor();
  assert.ok(await page.getByRole('heading',{name:'Minhas prioridades'}).isVisible());
  await page.getByRole('heading',{name:'Próximos compromissos',exact:true}).waitFor();
  const day = page.locator('#homeCalendario .cal-dia.nf-na-semana').first();
  await day.waitFor({state:'visible'});
  const calendar = await geometry(page, '#homeCalendario');
  assert.equal(await page.locator('.cal-semana span').first().textContent(),'Dom');
  const barraHome = await geometry(page,'.nf-topo');
  const foco = await geometry(page,'.nf-home-foco');
  assert.ok(barraHome.bottom <= foco.top + 1);
  if (width >= 900) {
    assert.ok(foco.left >= calendar.right);
    /* Visão geral nova: a semana fica em cima, a linha do dia logo abaixo e as listas na coluna lateral */
    assert.equal(await page.locator('#homeCalendario .cal-dia.nf-na-semana').count(), 7);
    const agenda = await geometry(page,'.home-agenda.nf-linha-dia');
    assert.ok(Math.abs(agenda.left - calendar.left) < 20 && agenda.top >= calendar.bottom);
    const listas = await geometry(page,'#nfListas');
    assert.ok(listas.left >= calendar.right);
    assert.ok(Math.abs(listas.left - foco.left) < 2 && Math.abs(listas.right - foco.right) < 2);
    const quadro = await geometry(page, '#nfQuadro');
    assert.ok(calendar.top >= quadro.bottom && Math.abs(quadro.left - agenda.left) < 20);
  }
  /* quadro da semana: despejar, arrumar e desfazer com dados fictícios */
  const quadroSemana = page.getByRole('region', {name:'O que é para hoje?'});
  assert.deepEqual(await quadroSemana.locator('.nfq-col h3').evaluateAll(l => l.map(h => h.firstChild.textContent)), ['Hoje','Amanhã','Esta semana']);
  const caixaQuadro = await geometry(page, '#nfQuadro');
  assert.ok(caixaQuadro.left >= -1 && caixaQuadro.right <= width + 1);
  await quadroSemana.getByLabel(/O que está na sua cabeça/).fill('Trocar o filtro\nLigar para o contador urgente\nComprar pão amanhã');
  await quadroSemana.getByRole('button', {name:'Adicionar'}).click();
  await quadroSemana.locator('.nfq-col').nth(1).getByRole('button', {name:'Comprar pão', exact:true}).waitFor();
  assert.ok(await quadroSemana.locator('.nfq-soltas').getByRole('button', {name:'Trocar o filtro', exact:true}).isVisible());
  await quadroSemana.getByRole('button', {name:'Arrumar'}).click();
  await quadroSemana.locator('.nfq-col').first().getByRole('button', {name:'Ligar para o contador', exact:true}).waitFor();
  assert.equal(await quadroSemana.locator('.nfq-soltas').getByRole('button', {name:'Trocar o filtro', exact:true}).count(), 0);
  await quadroSemana.getByRole('button', {name:'Desfazer'}).click();
  await quadroSemana.locator('.nfq-soltas').getByRole('button', {name:'Trocar o filtro', exact:true}).waitFor();
  for (const nome of ['Trocar o filtro','Ligar para o contador','Comprar pão']) await quadroSemana.getByRole('button', {name:'Concluir: '+nome}).click();
  assert.equal(await page.locator('.nf-home-ia-convite').count(), 0);
  const columns = await page.locator('#homeCalendario').evaluate(grid => getComputedStyle(grid).gridTemplateColumns.split(' ').length);
  if (width < 700) {
    const atalhos = await page.locator('#nnMenu .nn-item:visible').evaluateAll(items => items.map(b=>b.getBoundingClientRect().top));
    assert.equal(atalhos.length,5);
    assert.equal(new Set(atalhos).size,2);
    assert.ok((await geometry(page,'#nfHomeIndicadores')).width >= calendar.width - 1);
    assert.ok(await page.locator('.nf-busca input').isVisible());
  }
  assert.equal(columns, 7, 'O calendário deve manter sete colunas');
  assert.ok(calendar.left >= -1 && calendar.right <= width + 1, 'O calendário deve caber na tela');
  assert.ok(await page.locator('#homeListaNotas').isHidden());
  assert.ok(await page.locator('.home-grade-secundaria #nfListas').isVisible());
  await page.locator('#nfProximo').getByRole('button',{name:/Reunião fictícia de planejamento/}).waitFor();
  const coresEvento = await page.locator('#nfProximo .nf-prox-info strong').evaluate(title => ({
    texto: getComputedStyle(title).color,
    fundo: getComputedStyle(title.closest('#nfProximo')).backgroundColor
  }));
  assert.notEqual(coresEvento.texto, coresEvento.fundo);
  await page.locator('#nnMenu .nn-item.on').waitFor({state:'attached'});
  const fundoAntes = await geometry(page, '#app');
  await verificarSino(page);
  await page.unroute('**/api/conta/espacos/convites');
  if (width === 390 && theme === 'noite') await verificarRobo(page);
  await page.locator('#btnConfigHome').click();
  await verificarConfig(page);
  await abrirConfig(page, '#btnConfigHome', 'visual');
  await page.locator('#cfgAcento button[data-v="ac_vermelho"]').click();
  const cores = await page.evaluate(() => {
    const amostra = document.createElement('div');
    amostra.style.backgroundColor = 'var(--azul)';
    document.body.append(amostra);
    const destaque = getComputedStyle(amostra).backgroundColor;
    amostra.remove();
    return {
      destaque,
      tarefa: getComputedStyle(document.querySelector('.nf-topo-nova')).backgroundColor,
      menu: getComputedStyle(document.querySelector('#nnMenu .nn-item.on')).backgroundColor,
      calendario: getComputedStyle(document.querySelector('#homeCalendario .selecionado')).backgroundColor
    };
  });
  assert.equal(cores.destaque, 'rgb(220, 38, 38)');
  for (const cor of Object.values(cores)) assert.equal(cor, cores.destaque);
  assert.equal((await geometry(page, '#app')).background, fundoAntes.background);
  await page.locator('#cfgAcento button[data-v="noite"]').click();
  // Fundo com tom próprio: escurece só com a escolha, e Dia/Noite troca pelo par e volta ao mesmo.
  const temNoite = () => page.locator('body').evaluate(b => b.classList.contains('tema-noite'));
  await page.locator('#cfgFundo button[data-v="e_oceano"]').click();
  assert.equal((await geometry(page,'#app')).background, 'rgb(45, 67, 84)');
  assert.ok(await temNoite());
  await page.locator('#cfgTema button[data-v="nowfind"]').click();
  assert.equal((await geometry(page,'#app')).background, 'rgb(199, 227, 236)');
  assert.ok(!(await temNoite()));
  await page.locator('#cfgTema button[data-v="noite"]').click();
  assert.equal((await geometry(page,'#app')).background, 'rgb(45, 67, 84)');
  assert.equal(await page.locator('#cfgFundo button:visible').count(), 21);
  assert.equal(await page.locator('#cfgAcento button:visible').count(), 18);
  if (directory && width === 1440) await page.screenshot({path:directory+'/cores.png'});
  await page.locator('#cfgFundo button[data-v="neutro"]').click();
  await page.locator('#cfgTema button[data-v="'+theme+'"]').click();
  await page.route('**/api/conta/assinatura', route => route.fulfill({json:{
    ok:true, plano:'equipe', pagamento_ligado:true, precos:{pro:{mensal:40,anual:350}}
  }}));
  await irConfig(page, 'plano');
  await page.locator('.nf-plano-atual').getByText('Time').waitFor();
  assert.ok(await page.locator('#cfgVisual').isHidden());
  await irConfig(page, 'dados');
  assert.ok(await page.locator('.nf-plano').isHidden());
  await page.locator('#arquivoNotas').click();
  assert.equal(await page.locator('#homeNotaTitulo').inputValue(),'Bloco de notas de demonstração');
  await page.locator('#fecharNotas').click();
  await page.locator('#btnFecharConfig').click();
  await page.locator('#cfgAcento').waitFor({state:'hidden'});
  if (directory) await page.screenshot({path:`${directory}/inicio-${width}-${theme}.png`});
  if (width === 320 && theme === 'nowfind') {
    const modal = page.locator('#modalCaptura');
    await quadroSemana.getByRole('button', {name:'Teste afazer',exact:true}).click();
    await modal.getByRole('heading', {name:'Editar tarefa'}).waitFor();
    assert.equal(await modal.getByLabel('Título da tarefa').inputValue(), 'Teste afazer');
    await modal.getByRole('button', {name:'Fechar',exact:true}).click();
    for (const fase of ['afazer','andamento','aguardando']) {
      await quadroSemana.getByRole('button', {name:'Concluir: Teste ' + fase,exact:true}).click();
    }
    await page.getByRole('button', {name:'Nova tarefa'}).first().click();
    await modal.getByRole('heading', {name:'Nova tarefa',exact:true}).waitFor();
    await modal.getByRole('button', {name:'Fechar',exact:true}).click();
  }
  await page.getByRole('button',{name:'Abrir o assistente'}).click();
  const assistenteHome = page.getByRole('dialog',{name:'Assistente',exact:true});
  await assistenteHome.getByRole('button',{name:'Organizar minha semana'}).click();
  assert.equal(await page.locator('#nfAssistCampo').inputValue(),'Organizar minha semana');
  const fonte = () => page.locator('#nfAssistCampo').evaluate(el => parseFloat(getComputedStyle(el).fontSize));
  const fonteInicial = await fonte();
  const larguraInicial = (await geometry(page,'#nfFabFolha')).width;
  await assistenteHome.getByRole('button',{name:'Aumentar zoom'}).click();
  assert.ok(await fonte() > fonteInicial);
  if (width >= 900) assert.ok((await geometry(page,'#nfFabFolha')).width > larguraInicial);
  await assistenteHome.getByRole('button',{name:'Restaurar zoom. Atual: 120%'}).waitFor();
  await assistenteHome.getByRole('button',{name:'Fechar',exact:true}).click();

  if (width === 1440 && theme === 'nowfind') {
    let conectada = false;
    await page.route('**/api/conta/agenda-externa/**', async route => {
      const url = new URL(route.request().url());
      assert.equal(url.origin, origin);
      if (url.pathname.endsWith('/eventos')) return route.fulfill({json:{ok:true,eventos:[]}});
      if (url.pathname.endsWith('/adicionar')) conectada = true;
      if (url.pathname.endsWith('/remover')) conectada = false;
      const agendas = conectada ? [{id:'demo', nome:'Agenda fictícia'}] : [];
      return route.fulfill({json:{ok:true,agendas,proximos60dias:0}});
    });
    await abrirConfig(page, '#btnConfigHome', 'agendas');
    const externa = page.locator('#cfgAgFora');
    await externa.getByLabel('Nome').fill('Agenda fictícia');
    await externa.getByLabel('Link da agenda').fill('https://calendar.example.invalid/demo.ics');
    await externa.getByRole('button',{name:'Conectar agenda',exact:true}).click();
    await externa.getByText(/^Agenda fictícia/).waitFor();
    page.once('dialog', prompt => prompt.accept());
    await externa.getByRole('button',{name:'Remover',exact:true}).click();
    await externa.getByText('Agenda removida.').waitFor();
    assert.equal(await externa.getByText(/^Agenda fictícia/).count(), 0);
    await page.locator('#btnFecharConfig').click();
  }

  if (width === 1440) {
    // Observe o primeiro quadro com a consulta de eventos ainda em andamento.
    let liberar;
    const espera = new Promise(resolve => { liberar = resolve; });
    const atrasar = async route => { await espera; await route.continue(); };
    await page.route('**/eventos?*', atrasar);
    await page.locator('#nnMenu').getByRole('button',{name:'Agenda',exact:true}).click();
    const agenda = page.getByRole('dialog',{name:'Calendário',exact:true});
    const grade = agenda.locator('.nf-ct-grade');
    let topo;
    try {
      const carregando = agenda.locator('.nf-ct[aria-busy=true]');
      await carregando.waitFor();
      assert.equal(await carregando.evaluate(el => getComputedStyle(el).opacity), '1');
      topo = (await grade.boundingBox()).y;
    } finally {
      liberar();
      await page.unroute('**/eventos?*', atrasar);
    }
    await agenda.locator('.nf-ct[aria-busy=true]').waitFor({state:'hidden'});
    assert.ok(Math.abs((await grade.boundingBox()).y - topo) <= 1);
    await page.keyboard.press('Escape');
    await agenda.waitFor({state:'hidden'});
    await page.getByRole('button',{name:'Abrir calendário mensal'}).click();
    await agenda.waitFor();
    await page.keyboard.press('Escape');
    await agenda.waitFor({state:'hidden'});
    await page.locator('#nnMenu').getByRole('button', {name:'Equipes', exact:true}).click();
    await page.locator('#espHub').getByRole('button', {name:/Espaço fictício/}).click();
    await page.route('**/api/conta/espacos/projetos**', route => {
      if (route.request().method() === 'POST') return route.fulfill({json:{ok:true,versao:2}});
      const conteudo = JSON.stringify({nome:'Projeto da equipe fictícia',tarefas:[],removidas:[]});
      return route.fulfill({json:{ok:true,projetos:[{id:'projeto-equipe',versao:1,conteudo}]}});
    });
    await page.locator('#btnConfigLateral').click();
    await page.locator('#cfgAcento [data-v=ac_petroleo]').click();
    await page.locator('#cfgFundo [data-v=c_turquesa]').click();
    assert.equal((await geometry(page,'.nf-topo')).background,'rgba(0, 0, 0, 0)');
    await page.locator('#btnFecharConfig').click();
    await page.waitForFunction(()=>document.querySelector('#espAvatar').isConnected && getComputedStyle(document.querySelector('#espAvatar')).backgroundColor==='rgb(15, 118, 110)');
    const destaque = await page.evaluate(() => getComputedStyle(document.querySelector('#espAvatar')).backgroundColor);
    assert.equal(destaque,'rgb(15, 118, 110)');
    await page.locator('#view-espaco #btnVoltarHub').click();
    // A lista é redesenhada quando os dados chegam: lê a cor do elemento que está na tela agora.
    await page.waitForFunction(cor=>{const e=document.querySelector('#hubEspacos .pc-espaco'),i=document.createElement('i');if(!e)return false;i.style.color=e.style.getPropertyValue('--pc');return i.style.color===cor},destaque,{timeout:8000});
    await page.locator('#espHub').getByRole('button', {name:/Espaço fictício/}).click();
    await page.getByText('Projeto da equipe fictícia',{exact:true}).first().click();
    await verificarProjeto(page,true);
    await page.locator('#btnNovaTarefaProj').click();
    await page.locator('#teNome').waitFor();
    await page.locator('#btnFecharTarefaEsp').click();
    await page.locator('#abasProj [data-aba=analise]').click();
    await page.locator('#swotProjeto').click();
    await page.locator('#matrizSwot textarea').first().fill('Capacitar a equipe');
    if (directory) await page.screenshot({path:directory+'/swot-'+width+'.png'});
    await page.locator('#matrizSwot .mini-btn').first().click();
    assert.equal(await page.locator('#teNome').inputValue(),'Capacitar a equipe');
    const tarefaEquipe = page.getByRole('dialog',{name:'Nova tarefa',exact:true});
    await tarefaEquipe.getByText('Espaço fictício / Projeto da equipe fictícia').waitFor();
    assert.ok(!(await tarefaEquipe.locator('#teCampoProjeto').isVisible()));
    await tarefaEquipe.getByLabel('Título da tarefa').fill('Tarefa compartilhada fictícia');
    const gravacaoEquipe = page.waitForRequest(req => req.method() === 'POST' && new URL(req.url()).pathname.endsWith('/espacos/projetos'));
    await tarefaEquipe.getByRole('button',{name:'Criar tarefa',exact:true}).click();
    const gravada = (await gravacaoEquipe).postDataJSON();
    assert.equal(JSON.parse(gravada.conteudo).swot.Forças.texto,'Capacitar a equipe');
    assert.equal(gravada.projeto_id, 'projeto-equipe');
    assert.equal(gravada.espaco_id, 'demo-espaco');
    assert.equal(JSON.parse(gravada.conteudo).tarefas[0].status, 'afazer');
    await page.route('**/diagnostico/lista?*',route=>route.fulfill({json:{ok:true,membros:[],registros:[
      {id:'r1',tipo:'evento',ferramenta:'porques',estado:'rascunho',titulo:'Revisar orçamento'},
      {id:'r2',tipo:'evento',estado:'concluido',titulo:'Revisão recente',concluido_em:new Date().toISOString()},
      {id:'r3',tipo:'evento',estado:'concluido',titulo:'Revisão antiga',concluido_em:'2020-01-01'}
    ]}}));
    await page.route('**/diagnostico/tarefas?*',route=>route.fulfill({json:{ok:true,tarefas:[
      {id:'a1',titulo:'Confirmar prazo',status:'afazer',prazo:'2020-01-02'}
    ]}}));
    await page.route('**/espacos/projetos?*',route=>route.fulfill({json:{ok:true,projetos:[{
      id:'p1',conteudo:JSON.stringify({nome:'Entrega',tarefas:[
        {id:'a',texto:'Validar pedido',prazo:'2020-01-01',deps:['c']},
        {id:'b',texto:'Enviar',deps:['a']},
        {id:'c',texto:'Revisar',deps:['b','a']},
        {id:'d',texto:'Finalizada',deps:['a'],status:'realizado'}
      ]})
    }]}}));
    const opened = page.waitForRequest(r => new URL(r.url()).pathname.endsWith('/diagnostico/lista'));
    await page.getByRole('button', {name:'Diagnóstico de riscos', exact:true}).click();
    assert.equal(new URL((await opened).url()).searchParams.get('espaco'), 'demo-espaco');
    const diagnosis = page.getByRole('dialog', {name:'Diagnóstico de riscos e impactos'});
    await diagnosis.waitFor();
    await diagnosis.getByText('Revisar orçamento',{exact:true}).waitFor();
    await diagnosis.getByText('Gerar resumo',{exact:true}).click();
    const resumo = await diagnosis.locator('.dg-resumo').inputValue();
    assert.match(resumo,/Pode afetar 2 etapas/);
    assert.match(resumo,/Revisão recente/);
    assert.doesNotMatch(resumo,/Revisão antiga|vence em até 7 dias/);
    assert.match(resumo,/Atrasadas: 1/);
    await page.setViewportSize({width:320,height:740});
    assert.ok(await diagnosis.locator('#nfDgCorpo').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await diagnosis.getByText('Novo diagnóstico',{exact:true}).click();
    await page.locator('.dg-escolha [data-tipo=evento]').click();
    await page.locator('.nf-v-modal').getByText('Cancelar',{exact:true}).click();
    await page.setViewportSize({width,height:900});
    await diagnosis.getByRole('button', {name:'Espaço', exact:true}).click();
    await page.goto(origin);
    await page.locator('#view-home').waitFor({state:'visible'});
  }
  await page.locator('#nnMenu').getByRole('button', {name:'Tarefas', exact:true}).click();
  await page.locator('#nnEscolha').getByRole('button', {name:'Pessoal', exact:true}).click();
  if (width >= 900) {
    const marca = page.locator('nav .lateral-logo b');
    assert.equal(await marca.textContent(), 'NowFind');
    assert.ok(await marca.isVisible(), 'Nome da marca deve permanecer visível no ambiente');
    const eixos = await page.locator('#app>nav :is(.nav-rot,.voltar-rot,.nf-rot,#nomeLateral):visible').evaluateAll(els => els.map(el => el.getBoundingClientRect().left));
    assert.ok(eixos.length >= 6 && Math.max(...eixos)-Math.min(...eixos) <= 1, 'Rótulos alinhados na lateral');
    const dimensoes = await page.evaluate(() => {
      const nav = document.querySelector('#app>nav').getBoundingClientRect();
      const main = document.querySelector('#app>main').getBoundingClientRect();
      return {nav:nav.right, left:main.left, right:main.right, largura:innerWidth};
    });
    assert.ok(Math.abs(dimensoes.left-dimensoes.nav)<=2, 'Menu e conteúdo devem ser contíguos');
    assert.ok(Math.abs(dimensoes.right-dimensoes.largura)<=2, 'Área de trabalho deve ocupar a largura disponível');
  }
  assert.ok(!(await page.locator('#btnMais').isVisible()));
  assert.ok(!(await page.locator('#view-hoje .captura').isVisible()));
  if (width === 390 || width === 1440) {
    const busca = page.getByRole('searchbox', {name:'Buscar neste ambiente'});
    await busca.fill('cronograma');
    await page.getByText('Nada encontrado.', {exact:true}).waitFor();
    await busca.fill('Projeto pessoal fictício');
    await page.locator('.nf-busca-res').getByRole('button',{name:/Projeto pessoal fictício/}).click();
    await page.locator('#view-espaco #espProjeto').waitFor();
    await verificarProjeto(page,false);
    assert.ok(await isActive(), 'O tema geral deve acompanhar a navegação');
    await page.locator('#notasProjeto').click();
    assert.equal(await page.locator('#caderno .nota-pagina').count(),0);
    await page.locator('#btnNovaNotaHome').click();
    if (directory) await page.screenshot({path:directory+'/notas-'+width+'.png'});
    await page.locator('#homeNotaTitulo').fill('Registro do projeto');
    await page.keyboard.press('Escape');
    await page.locator('#notasProjeto').click();
    assert.equal(await page.locator('#homeNotaTitulo').inputValue(),'Registro do projeto');
    await page.keyboard.press('Escape');
    const fases = {
      afazer:'rgb(91, 107, 134)', andamento:'rgb(250, 204, 21)', aguardando:'rgb(249, 115, 22)',
      realizado:'rgb(21, 128, 61)', validado:'rgb(37, 99, 235)'
    };
    for (const [fase, cor] of Object.entries(fases)) {
      /* a cor da etapa fica na coluna; o cartão não leva faixa nem contorno */
      const coluna = page.locator('#aba-quadro .col-esp').filter({has:page.locator('.cards-esp[data-status="' + fase + '"]')});
      assert.equal(await coluna.locator('.col-n').evaluate(el => getComputedStyle(el).backgroundColor), cor);
      const card = coluna.locator('.card-esp').first();
      assert.deepEqual(await card.evaluate(el => [getComputedStyle(el).borderLeftWidth, getComputedStyle(el, '::before').content]), ['0px','none']);
    }
    const cartao = await page.locator('#aba-quadro .card-esp').first().elementHandle();
    const abaQuadro = page.locator('#abasProj button[data-aba="quadro"]');
    await abaQuadro.click();
    await abaQuadro.click();
    assert.ok(await cartao.evaluate(el => el.isConnected), 'Um quadro idêntico deve preservar a instância do cartão');
    // O objetivo é pedido na criação e, nos projetos que já existem, escrito na própria aba Análise.
    await page.locator('#btnVoltarProj').click();
    await page.locator('#btnNovoProjEsp').click();
    await page.locator('#modalNome').getByLabel('Nome',{exact:true}).fill('Projeto com objetivo');
    await page.locator('#modalNome').getByLabel('Objetivo',{exact:true}).fill('Loja aberta <até março>');
    assert.ok(await page.evaluate(()=>document.querySelector('#modalNome .folha').getBoundingClientRect().width<=640));
    // A cor do cartão também se escolhe na criação e depois muda pelo menu do cartão.
    await page.locator('#corNovo').getByRole('button',{name:'Violeta',exact:true}).click();
    if (directory) await page.screenshot({path:`${directory}/novo-projeto-${width}-${theme}.png`});
    await page.locator('#btnOkNome').click();
    assert.equal(await page.locator('.pv-objetivo').innerText(),'Loja aberta <até março>');
    await page.locator('#btnVoltarProj').click();
    const novo = page.locator('#gradeProj .proj-card').filter({hasText:'Projeto com objetivo'}).first(), corDoCartao = () => novo.evaluate(e => e.style.getPropertyValue('--pc'));
    assert.equal(await corDoCartao(),'#7C4DCE');
    await novo.getByRole('button',{name:/Opções do projeto/}).click();
    const menuCartao = page.locator('.pop'), caixaMenu = await menuCartao.boundingBox();
    assert.ok(caixaMenu.x >= 0 && caixaMenu.x + caixaMenu.width <= width + 1, 'O menu do cartão deve caber na tela');
    await menuCartao.getByRole('button',{name:'Verde',exact:true}).click();
    assert.equal(await corDoCartao(),'#25804F');
    await menuCartao.getByRole('button',{name:'Pausar projeto',exact:true}).click();
    assert.match(await novo.innerText(),/Pausado desde/);
    if (directory) await page.screenshot({path:`${directory}/projetos-${width}-${theme}.png`});
    await page.locator('#gradeProj').getByText('Projeto pessoal fictício',{exact:true}).click();
    await page.locator('#abasProj [data-aba=analise]').click();
    const mudarObjetivo = page.getByRole('button',{name:'Mudar objetivo',exact:true});
    if (await mudarObjetivo.count()) await mudarObjetivo.click();
    await page.getByLabel('O que precisa estar pronto para você dizer que acabou?').fill('Tudo entregue');
    await page.getByRole('button',{name:'Guardar objetivo',exact:true}).click();
    assert.equal(await page.locator('.pv-objetivo').innerText(),'Tudo entregue');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    if (directory) await page.screenshot({path:directory+'/analise-'+width+'.png'});
    await page.locator('#swotProjeto').click();
    await page.locator('#matrizSwot textarea').first().fill('Capacitar a equipe');
    if (directory) await page.screenshot({path:directory+'/swot-'+width+'.png'});
    await page.locator('#matrizSwot .mini-btn').first().click();
    assert.equal(await page.locator('#txtCaptura').inputValue(),'Capacitar a equipe');
    const tarefa = page.getByRole('dialog',{name:'Nova tarefa',exact:true});
    await tarefa.getByText('Pessoal / Projeto pessoal fictício').waitFor();
    assert.ok(!(await page.locator('#capDestino').isVisible()));
    assert.ok(!(await page.locator('#capCampoProjeto').isVisible()));
    const nome = 'Tarefa de teste ' + width + ' ' + theme;
    await tarefa.getByLabel('Título da tarefa').fill(nome);
    await tarefa.getByRole('button',{name:'Criar tarefa',exact:true}).click();
    await tarefa.waitFor({state:'hidden'});
    const salva = await page.evaluate(nome => {
      const dados = JSON.parse(localStorage.getItem('nowfind_dados_demo@example.invalid'));
      return dados.itens.find(item => item.texto === nome);
    }, nome);
    assert.deepEqual([salva.tipo, salva.projetoId, salva.status], ['pessoal','demo-pessoal','afazer']);
    assert.ok(await page.locator('#view-espaco #espProjeto').isVisible());
    if (directory) await page.screenshot({path:`${directory}/projeto-${width}-${theme}.png`});
  }
  await page.locator('nav [data-view="relatorios"]').click();
  await page.getByRole('heading', {name:'Relatórios', exact:true}).waitFor();
  const toolbar = await geometry(page, '.nf-topo');
  const kpis = await geometry(page, '.rel-kpis');
  assert.ok(toolbar.height > 0 && kpis.height > 0, 'Busca e indicadores devem estar visíveis');
  assert.ok(['relative','static'].includes(toolbar.position), 'A barra deve rolar com o conteúdo');
  assert.ok(toolbar.bottom <= kpis.top + 1, 'A barra não pode sobrepor os indicadores');
  assert.ok(kpis.left >= -1 && kpis.right <= width + 1, 'Os indicadores devem caber na tela');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    'Os relatórios não devem criar rolagem horizontal na página');

  const fab = page.getByRole('button', {name:'Abrir o assistente'});
  await fab.waitFor({state:'visible'});
  const button = await geometry(page, '#nfFab');
  const robot = await geometry(page, '#nfFab .nf-robo');
  for (const part of [button, robot]) {
    assert.equal(part.background, 'rgba(0, 0, 0, 0)', 'O robô deve ficar sobre fundo transparente');
    assert.equal(part.shadow, 'none');
  }
  if (width < 900) {
    const nav = await geometry(page, '#app > nav');
    assert.ok(nav.height > 0 && button.bottom <= nav.top + 1, 'O robô deve ficar acima do menu inferior');
  }
  if (directory) await page.screenshot({path:`${directory}/relatorios-${width}-${theme}.png`});
  await fab.click();
  const dialog = page.getByRole('dialog', {name:'Assistente', exact:true});
  await dialog.waitFor();
  await dialog.getByRole('button',{name:'Restaurar zoom. Atual: 120%'}).waitFor();
  await dialog.getByText('Pessoal',{exact:true}).waitFor();
  if (width === 1440 && theme === 'nowfind') {
    await page.route('**/api/conta/ia/assistente', route => route.fulfill({json:{ok:true,resposta:'Consulta fictícia.',acoes:[]}}));
    const pedido = page.waitForRequest(req => new URL(req.url()).pathname.endsWith('/ia/assistente'));
    await page.locator('#nfAssistCampo').fill('Quais tarefas tenho neste ambiente?');
    await page.locator('#nfAssistEnviar').click();
    const contexto = (await pedido).postDataJSON().contexto;
    assert.equal(contexto.ambiente, 'pessoal');
    assert.ok(contexto.tarefas.length);
    assert.ok(contexto.tarefas.every(t => t.tp === 'pessoal'));
    assert.ok(contexto.projetos.every(p => p.tp === 'pessoal'));
    assert.deepEqual(contexto.notas, []);
    assert.deepEqual(contexto.avulsos, []);
    await dialog.getByText('Consulta fictícia.', {exact:true}).waitFor();
  }
  const sheet = await geometry(page, '#nfFabFolha');
  assert.ok(sheet.left >= -1 && sheet.right <= width + 1, 'O painel do assistente deve caber na tela');
  await dialog.getByRole('button', {name:'Fechar', exact:true}).click();
  await dialog.waitFor({state:'hidden'});
  if (width >= 900) {
    for (const [nome,cor] of [['Pessoal','ac_vermelho'],['Profissional','ac_verde']]) {
      await page.locator('#btnVoltarHome').click();
      await page.locator('#nnMenu [data-nav=proj]').click();
      await page.locator('#nnEscolha').getByRole('button',{name:nome}).click();
      await page.locator('#btnConfigLateral').click();
      await page.locator('#cfgAcento [data-v='+cor+']').click();
      await page.locator('#btnFecharConfig').click();
    }
    await page.locator('#btnVoltarHome').click();
    await page.locator('#nnMenu [data-nav=proj]').click();
    assert.deepEqual(await page.locator('#nnEscolha i').evaluateAll(xs => xs.map(x => getComputedStyle(x).backgroundColor)),
      ['rgb(220, 38, 38)','rgb(22, 163, 74)']);
    await page.locator('#btnNovoEventoHome').evaluate(b=>b.click());
    await page.locator('#avisosEvento').click();
    await page.locator('#cfgAvisos').getByRole('switch',{name:'Som do lembrete'}).check();
    assert.equal(await page.evaluate(()=>localStorage.getItem('nf_som_agenda')),'1');
    await page.locator('#btnFecharConfig').click();
    await page.locator('#eventoHomeLembrete').selectOption('');
    assert.equal(await page.locator('#avisosEvento').isVisible(),false);
    await page.locator('#eventoHomeLembrete').selectOption('0');
    assert.equal(await page.locator('#avisosEvento').isVisible(),true);
    const tipos = page.locator('#eventoHomeTipos .evento-tipo');
    for (const [i,cor] of ['rgb(220, 38, 38)','rgb(22, 163, 74)'].entries()){
      await tipos.nth(i).click();
      assert.equal(await tipos.nth(i).locator('.evento-tipo-icone').evaluate(el=>getComputedStyle(el).backgroundColor),cor);
      assert.equal((await geometry(page,'#btnSalvarEventoHome')).background,cor);
    }
    await page.locator('#btnFecharEventoHome').click();
  }
}

try {
  if (directory) await mkdir(directory, {recursive:true});
  browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  for (const width of [320,1440]) await checkPublicAccount(browser,width);
  for (const width of widths) {
    for (const theme of themes) {
      server.reiniciar();
      const context = await browser.newContext({
        viewport:{width, height:width < 900 ? 800 : 900},
        serviceWorkers:'block', reducedMotion:'reduce'
      });
      await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
      const page = await context.newPage();
      page.setDefaultTimeout(7000);
      try {
        await checkWidth(page, width, theme);
        console.log('OK', width, theme);
      } catch (error) {
        console.error(error.message.slice(0,500));
        failures.push(`${width}px ${theme}: ${error.message}`);
        if (directory) await page.screenshot({path:`${directory}/falha-${width}-${theme}.png`}).catch(() => {});
      } finally {
        await context.close();
      }
    }
  }
  assert.deepEqual(failures, []);
} finally {
  await browser?.close();
  server.close();
}
