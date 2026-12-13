import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
const engine=process.env.NF_WEBKIT ? webkit : chromium;
const browser=await engine.launch({executablePath:engine===webkit?webkit.executablePath():process.env.CHROMIUM_PATH});
try {
  const page=await browser.newPage({viewport:{width:390,height:820},serviceWorkers:'block'});
  const erros=[];
  page.on('pageerror',e=>erros.push(e.message));
  const livros=Array.from({length:10000},(_,i)=>({id:'l'+i,titulo:'Livro '+i,autores:['Autor'],estantes:[],status:'estante',obs:'Observação. '.repeat(41)}));
  let online=true;
  await page.route('**/*',r=>{
    const url=new URL(r.request().url());
    if(url.host==='demo.invalid' && url.pathname==='/library/') return r.fulfill({path:'library/index.html'});
    if(!online) return r.abort();
    if(url.pathname==='/api/conta/library/acervo') return r.fulfill({json:{ok:true,conteudo:JSON.stringify({library:{livros}}),atualizado_em:'v1'}});
    if(url.pathname==='/api/conta/library') return r.fulfill({json:{ok:true,limite:null,ligado:false}});
    if(url.pathname==='/api/conta/eu') return r.fulfill({json:{ok:true}});
    return r.abort();
  });
  await page.addInitScript(()=>{
    localStorage.setItem('nowfind_usuario',JSON.stringify({id:'teste',nome:'Teste'}));
    localStorage.setItem('nowfind_token','demo');
  });
  await page.goto('https://demo.invalid/library/#biblioteca');
  for(let i=0;i<2;i++){
    await page.locator('#resumoBib').getByText(/10000 livros/).waitFor();
    assert.equal(await page.locator('#livros [data-livro]').count(),60);
    await page.locator('#proximaLib').click();
    assert.match(await page.locator('#paginaLib').innerText(),/2 \/ 167/);
    await page.locator('#fBusca').fill('Livro 9999');
    await page.locator('#livros [data-livro=l9999]').waitFor();
    assert.equal(await page.locator('#livros [data-livro]').count(),1);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    if(!i) {
      await page.locator('#fBusca').fill('');
      online=false;
      await page.reload();
    }
  }
  assert.deepEqual(erros,[]);
  console.log('10.000 livros, paginação, busca e reabertura sem o servidor OK');
} finally {await browser.close();}
