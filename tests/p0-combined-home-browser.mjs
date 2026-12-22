import assert from 'node:assert/strict';
const {chromium}=await import(process.env.CARVIO_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.CARVIO_BASE_URL||'http://127.0.0.1:43661';
assert.equal(new URL(base).hostname,'127.0.0.1','Run this fixture only over loopback');
const browser=await chromium.launch({headless:true});
try {
 for(const [lang,width] of [['he',390],['en',1440]]){
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width,height:900},locale:lang==='he'?'he-IL':'en-GB'});
  try {
   await context.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
   await context.addInitScript(({lang})=>{
    localStorage.setItem('carvio.language.v1',JSON.stringify(lang));
    window.addEventListener('carvio:product-event',event=>{
      const key='qa.home-funnel.events';const events=JSON.parse(sessionStorage.getItem(key)||'[]');events.push(event.detail);sessionStorage.setItem(key,JSON.stringify(events));
    });
   },{lang});
   const page=await context.newPage();
   const events=()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('qa.home-funnel.events')||'[]'));
   await page.goto(`${base}/?utm_source=linkedin&utm_medium=organic_social&utm_campaign=carvio_p0&utm_content=post`,{waitUntil:'domcontentloaded',timeout:60000});
   const home=page.locator('form[data-search-surface=home]');
   await home.waitFor();
   await page.locator('[data-home-inventory]').waitFor();
   assert.ok(await home.locator('[name=q]').isVisible());
   if(process.env.CARVIO_MATRIX_IMAGES==='1')await page.screenshot({path:`/downloads/carvio-combined-entry-${lang}-${width}.png`});
   assert.equal((await events()).filter(e=>e.eventName.startsWith('search_')).length,0);
   await home.locator('[name=q]').fill('Engineer');
   await home.locator('[name=country]').selectOption('Israel');
   await home.locator('[type=submit]').click({timeout:55000});
   await page.waitForURL(/\/find\?[^#]*searchedAt=/);
   await page.waitForFunction(()=>JSON.parse(sessionStorage.getItem('qa.home-funnel.events')||'[]').some(e=>e.eventName==='search_results_viewed'));
   let observed=await events();
   assert.equal(observed.filter(e=>e.eventName==='search_started'&&e.properties.screen==='home').length,1);
   assert.equal(observed.filter(e=>e.eventName==='search_submitted'&&e.properties.screen==='home').length,1);
   assert.equal(observed.filter(e=>e.eventName==='search_results_viewed'&&e.properties.screen==='find').length,1);
   await page.reload({waitUntil:'domcontentloaded'});
   await page.locator('#search-sources').waitFor();
   observed=await events();
   assert.equal(observed.filter(e=>e.eventName==='search_submitted').length,1);
   assert.equal(observed.filter(e=>e.eventName==='search_results_viewed').length,1);
   console.log(`PASS home → /find ${lang} ${width}px: one home start, one native submit, one visible result, no reload duplicate`);
  }finally{await context.close();}
 }
}finally{await browser.close();}
