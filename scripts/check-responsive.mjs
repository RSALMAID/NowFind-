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

async function geometry(page, selector) {
  return page.locator(selector).evaluate(element => {
    const box = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return {left:box.left, right:box.right, top:box.top, bottom:box.bottom, height:box.height,
      width:box.width, background:style.backgroundColor, shadow:style.boxShadow, position:style.position};
  });
}

async function checkWidth(page, width, theme) {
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
  const day = page.locator('#homeCalendario .cal-dia').first();
  await day.waitFor({state:'visible'});
  const calendar = await geometry(page, '#homeCalendario');
  assert.equal(await page.locator('.cal-semana span').first().textContent(),'Dom');
  const barraHome = await geometry(page,'.nf-topo');
  const foco = await geometry(page,'.nf-home-foco');
  assert.ok(barraHome.bottom <= foco.top + 1);
  if (width >= 900) assert.ok(foco.left >= calendar.right);
  const columns = await page.locator('#homeCalendario').evaluate(grid => getComputedStyle(grid).gridTemplateColumns.split(' ').length);
  assert.equal(columns, 7, 'O calendário deve manter sete colunas');
  assert.ok(calendar.left >= -1 && calendar.right <= width + 1, 'O calendário deve caber na tela');
  assert.ok(await page.locator('#homeListaNotas').isVisible(), 'O bloco de notas deve aparecer no início');
  assert.ok(await page.locator('.home-grade-secundaria #nfListas').isVisible());
  await page.locator('#nfProximo').getByRole('button',{name:/Reunião fictícia de planejamento/}).waitFor();
  const coresEvento = await page.locator('#nfProximo .nf-prox-info strong').evaluate(title => ({
    texto: getComputedStyle(title).color,
    fundo: getComputedStyle(title.closest('#nfProximo')).backgroundColor
  }));
  assert.notEqual(coresEvento.texto, coresEvento.fundo);
  await page.locator('#nnMenu .nn-item.on').waitFor({state:'attached'});
  const fundoAntes = await geometry(page, '#app');
  await page.locator('#btnConfigHome').click();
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
      calendario: getComputedStyle(document.querySelector('#homeCalendario .selecionado')).backgroundColor,
      sugestoes: getComputedStyle(document.getElementById('nfSugestoesHome')).backgroundColor
    };
  });
  assert.equal(cores.destaque, 'rgb(220, 38, 38)');
  for (const cor of Object.values(cores)) assert.equal(cor, cores.destaque);
  assert.equal((await geometry(page, '#app')).background, fundoAntes.background);
  await page.locator('#cfgAcento button[data-v="noite"]').click();
  await page.locator('#btnFecharConfig').click();
  await page.locator('#cfgAcento').waitFor({state:'hidden'});
  if (directory) await page.screenshot({path:`${directory}/inicio-${width}-${theme}.png`});
  await page.getByRole('button',{name:'Ver sugestões'}).click();
  const assistenteHome = page.getByRole('dialog',{name:'Assistente',exact:true});
  await assistenteHome.getByRole('button',{name:'Organizar minha semana'}).click();
  assert.equal(await page.locator('#nfAssistCampo').inputValue(),'Organizar minha semana');
  await assistenteHome.getByRole('button',{name:'Fechar',exact:true}).click();

  if (width === 390 || width === 1440) {
    let arquivo = null;
    await page.route('**/api/conta/espacos/documentos**', async route => {
      const url = new URL(route.request().url());
      assert.equal(url.origin, origin);
      assert.equal(url.searchParams.get('espaco'), 'demo-espaco');
      if (url.pathname.endsWith('/enviar')) {
        assert.equal(route.request().postData(), 'Documento fictício');
        arquivo = {id:'demo',nome:'pauta.txt',bytes:19,criado_em:'2026-12-12',pode_excluir:true};
      }
      if (url.pathname.endsWith('/baixar')) {
        assert.equal(url.searchParams.get('documento'), 'demo');
        return route.fulfill({body:'Documento fictício'});
      }
      if (url.pathname.endsWith('/excluir')) arquivo = null;
      return route.fulfill({json:{ok:true,documentos:arquivo ? [arquivo] : []}});
    });
    await page.locator('#nnMenu').getByRole('button', {name:'Equipes', exact:true}).click();
    await page.locator('#espHub').getByRole('button', {name:/Espaço fictício/}).click();
    await page.getByRole('button',{name:'Documentos',exact:true}).click();
    const documentos = page.getByRole('dialog',{name:'Documentos'});
    await documentos.getByText('Esta equipe ainda não tem documentos.').waitFor();
    const caixa = await geometry(page,'#nfDocumentos');
    assert.ok(caixa.left >= 0 && caixa.right <= width);
    await documentos.getByLabel('Enviar arquivo').setInputFiles({name:'pauta.txt',mimeType:'text/plain',buffer:Buffer.from('Documento fictício')});
    await documentos.getByRole('button',{name:'Enviar',exact:true}).click();
    await documentos.getByText('Arquivo enviado.').waitFor();
    const download = page.waitForEvent('download');
    await documentos.getByRole('button',{name:'Baixar pauta.txt'}).click();
    assert.equal((await download).suggestedFilename(), 'pauta.txt');
    page.once('dialog', prompt => prompt.accept());
    await documentos.getByRole('button',{name:'Excluir pauta.txt'}).click();
    await documentos.getByText(/Documento removido/).waitFor();
    await documentos.getByRole('button',{name:'Fechar',exact:true}).click();
    await documentos.waitFor({state:'hidden'});
    await page.goto(origin);
    await page.locator('#view-home').waitFor({state:'visible'});
  }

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
    await page.locator('#btnConfigHome').click();
    await page.locator('#cfgAgExtSec button').click();
    const externa = page.getByRole('dialog',{name:'Agenda externa',exact:true});
    await externa.getByPlaceholder('Nome (ex.: Família)').fill('Agenda fictícia');
    await externa.getByPlaceholder('Cole o link da agenda (webcal:// ou https://...)').fill('https://calendar.example.invalid/demo.ics');
    await externa.getByRole('button',{name:'Conectar',exact:true}).click();
    await externa.getByText('Agenda fictícia', {exact:true}).waitFor();
    page.once('dialog', prompt => prompt.accept());
    await externa.getByRole('button',{name:'Remover',exact:true}).click();
    await externa.getByText('Nenhuma agenda conectada ainda.').waitFor();
    await externa.getByRole('button',{name:'Fechar',exact:true}).click();
  }

  if (width === 1440) {
    await page.locator('#nnMenu').getByRole('button',{name:'Agenda',exact:true}).click();
    const agenda = page.getByRole('dialog',{name:'Calendário',exact:true});
    await agenda.waitFor();
    await page.keyboard.press('Escape');
    await agenda.waitFor({state:'hidden'});
    await page.getByRole('button',{name:'Abrir calendário mensal'}).click();
    await agenda.waitFor();
    await page.keyboard.press('Escape');
    await agenda.waitFor({state:'hidden'});
    await page.locator('#nnMenu').getByRole('button', {name:'Equipes', exact:true}).click();
    await page.locator('#espHub').getByRole('button', {name:/Espaço fictício/}).click();
    const opened = page.waitForRequest(r => new URL(r.url()).pathname.endsWith('/diagnostico/lista'));
    await page.getByRole('button', {name:'Diagnóstico de riscos', exact:true}).click();
    assert.equal(new URL((await opened).url()).searchParams.get('espaco'), 'demo-espaco');
    const diagnosis = page.getByRole('dialog', {name:'Diagnóstico de riscos e impactos'});
    await diagnosis.waitFor();
    await diagnosis.getByRole('button', {name:'Espaço', exact:true}).click();
    await page.goto(origin);
    await page.locator('#view-home').waitFor({state:'visible'});
  }
  await page.locator('#nnMenu').getByRole('button', {name:'Tarefas', exact:true}).click();
  await page.locator('#nnEscolha').getByRole('button', {name:'Pessoal', exact:true}).click();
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
  const sheet = await geometry(page, '#nfFabFolha');
  assert.ok(sheet.left >= -1 && sheet.right <= width + 1, 'O painel do assistente deve caber na tela');
  await dialog.getByRole('button', {name:'Fechar', exact:true}).click();
  await dialog.waitFor({state:'hidden'});
}

try {
  if (directory) await mkdir(directory, {recursive:true});
  browser = await chromium.launch();
  for (const width of widths) {
    for (const theme of themes) {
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
