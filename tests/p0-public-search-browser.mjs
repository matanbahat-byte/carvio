import assert from 'node:assert/strict';
const {chromium}=await import(process.env.CARVIO_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.CARVIO_BASE_URL||'http://127.0.0.1:43661';
assert.equal(new URL(base).hostname,'127.0.0.1','Run this fixture only over loopback');
const browser=await chromium.launch({headless:true});
try {
 for(const width of [360,390,430,768,1440])for(const lang of ['he','en']){
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width,height:900}});
  try {
   await context.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
   await context.addInitScript(()=>window.addEventListener('carvio:product-event',event=>{
    const key='qa.funnel.events';const events=JSON.parse(sessionStorage.getItem(key)||'[]');events.push(event.detail);sessionStorage.setItem(key,JSON.stringify(events));
   }));
   const page=await context.newPage();
   const shared=`${base}/find?lang=${lang}&q=Engineer&country=Israel`;
   await page.goto(shared,{waitUntil:'domcontentloaded',timeout:65000});
   await page.waitForFunction(()=>JSON.parse(sessionStorage.getItem('qa.funnel.events')||'[]').some(e=>e.eventName==='search_results_viewed'));
   assert.equal(await page.evaluate(()=>JSON.parse(sessionStorage.getItem('qa.funnel.events')||'[]').some(e=>e.eventName==='search_submitted')),false);
   await page.goto(`${base}/find?lang=${lang}`,{waitUntil:'domcontentloaded'});
   const form=page.locator('form[data-find-search]');
   await form.locator('[name=q]').fill('Engineer');
   await form.locator('[name=country]').selectOption('Israel');
   assert.equal(await page.evaluate(()=>JSON.parse(sessionStorage.getItem('qa.funnel.events')||'[]').filter(e=>e.eventName==='search_started').length),1);
   await form.locator('[type=submit]').click({timeout:45000});
   await page.waitForURL(/searchedAt=/);
   await page.waitForFunction(()=>JSON.parse(sessionStorage.getItem('qa.funnel.events')).filter(e=>e.eventName==='search_results_viewed').length===2);
   await page.reload({waitUntil:'domcontentloaded'});
   await page.locator('#search-sources').waitFor();
   const results=await page.evaluate(()=>({events:JSON.parse(sessionStorage.getItem('qa.funnel.events')),receipt:sessionStorage.getItem('carvio.public-search-pending.v2'),dir:document.querySelector('main').dir}));
   assert.equal(results.events.filter(e=>e.eventName==='search_submitted').length,1);
   assert.equal(results.events.filter(e=>e.eventName==='search_results_viewed').length,2);
   assert.equal(results.receipt,null);
   assert.equal(results.dir,lang==='he'?'rtl':'ltr');
   console.log(`PASS ${lang} ${width}px: one start, one genuine submit, share/reload dedup, visible results and direction`);
  }finally{await context.close();}
 }
}finally{await browser.close();}
