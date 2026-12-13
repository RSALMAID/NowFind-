import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
const engine=process.env.NF_WEBKIT ? webkit : chromium;
const browser=await engine.launch({executablePath:engine===webkit?webkit.executablePath():process.env.CHROMIUM_PATH});
try {
  for (const width of [320,390,1280]) {
    const page=await browser.newPage({viewport:{width,height:820},reducedMotion:'reduce',serviceWorkers:'block'});
    page.setDefaultTimeout(20000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    let acesso={ok:true,ligado:false,limite:50,ofertas:{ilimitado:{valor:9000,vagas:-1}}};
    const livros=Array.from({length:50},(_,i)=>({id:'l'+i,titulo:'Livro '+i,autores:[],estantes:[],status:'estante'}));
    let checkout;
    await page.route('**/*',r=>{
      const req=r.request(), url=new URL(req.url());
      if(url.host==='demo.invalid' && url.pathname==='/library/') return r.fulfill({path:'library/index.html'});
      if(url.pathname==='/api/conta/library') {
        if(req.method()==='POST'){
          checkout=req.postDataJSON();
          return r.fulfill({json:{ok:true,link:'https://sandbox.asaas.com/i/simulado'}});
        }
        return r.fulfill({json:acesso});
      }
      if(url.pathname==='/api/conta/library/acervo') return r.fulfill({status:404,json:{ok:false}});
      if(url.pathname==='/api/conta/dados') return r.fulfill({json:{ok:true,conteudo:JSON.stringify({library:{livros}})}});
      if(url.pathname==='/api/conta/eu') return r.fulfill({json:{ok:true}});
      if(url.href==='https://sandbox.asaas.com/i/simulado') return r.fulfill({body:'simulação'});
      return r.abort();
    });
    await page.addInitScript(()=>{
      localStorage.setItem('nowfind_usuario',JSON.stringify({id:'u',nome:'Teste'}));
      localStorage.setItem('nowfind_token','ficticio');
    });
    await page.goto('https://demo.invalid/library/#ajustes',{waitUntil:'domcontentloaded'});
    await page.locator('#ajUso').getByText('50',{exact:true}).waitFor();
    assert.equal(await page.locator('[data-pacote]').count(),0);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await page.locator('[data-acao=adicionar]:visible,[data-acao=escanear]:visible').first().click();
    await page.locator('#verOpcoes').click();
    acesso.ligado=true;
    await page.reload();
    await page.locator('[data-pacote=ilimitado]').click();
    await page.locator('#compraLib input').fill('52998224725');
    await page.locator('#compraLib button').click();
    await page.waitForURL('https://sandbox.asaas.com/i/simulado');
    assert.equal(checkout.pacote,'ilimitado');
    acesso.limite=null;
    await page.goto('https://demo.invalid/library/#ajustes',{waitUntil:'domcontentloaded'});
    await page.locator('#ajPlanoTxt').getByText(/não limita/).waitFor();
    assert.equal(await page.locator('[data-pacote]').count(),0);
    assert.deepEqual(errors,[]);
    console.log('Library OK',width);
    await page.close();
  }
} finally { await browser.close(); }
