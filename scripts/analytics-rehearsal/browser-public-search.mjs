import assert from 'node:assert/strict';
const {chromium}=await import(process.env.CARVIO_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.CARVIO_BASE_URL||'http://127.0.0.1:43678';
assert.equal(new URL(base).hostname,'127.0.0.1','This test only drives loopback');
assert.equal(new URL(base).origin,base,'Use a loopback origin without path');
const browser=await chromium.launch({headless:true});
try{
 for(const privacy of [false,true]){
  const ctx=await browser.newContext({serviceWorkers:'block',userAgent:'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',viewport:{width:390,height:850},...(privacy?{extraHTTPHeaders:{'Sec-GPC':'1'}}:{})});
  const batches=[];
  if(privacy)await ctx.addInitScript(()=>Object.defineProperty(Navigator.prototype,'globalPrivacyControl',{get:()=>true}));
  await ctx.addInitScript(()=>window.addEventListener('carvio:product-event',e=>{const k='advanced.qa.events';const events=JSON.parse(sessionStorage.getItem(k)||'[]');events.push(e.detail);sessionStorage.setItem(k,JSON.stringify(events));}));
  await ctx.route('**/*',async r=>{
   const url=new URL(r.request().url());
   if(url.origin!==base)return r.abort();
   if(url.pathname==='/api/guest-events'){batches.push(...r.request().postDataJSON().events);return r.fulfill({status:200,contentType:'application/json',body:'{"accepted":true}'});}
   if(url.pathname.startsWith('/api/'))return r.fulfill({status:404});
   return r.continue();
  });
  const page=await ctx.newPage();
  await page.goto(`${base}/find?lang=en`,{waitUntil:'networkidle',timeout:55000});
  const form=page.locator('form[data-find-search]');
  await form.locator('[name=q]').fill('Software Engineer');
  await form.locator('[name=country]').selectOption('Israel');
  await form.locator('[type=submit]').click();
  await page.waitForURL(/searchedAt=/);
  assert.equal(new URL(page.url()).searchParams.has('searchId'),false);
  await page.locator('[data-find-indexed],#search-sources').first().waitFor();
  await page.locator('[data-find-indexed],#search-sources').first().scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>JSON.parse(sessionStorage.getItem('advanced.qa.events')||'[]').some(e=>e.eventName==='search_results_viewed'),{},{timeout:15000});
  const get=()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('advanced.qa.events')||'[]'));
  const first=await get();
  const submit=first.find(e=>e.eventName==='search_submitted');assert.ok(submit);
  if(!privacy){
   const step=first.find(e=>e.eventName==='search_results_viewed').searchStep;
   assert.equal(step.searchId,submit.searchProof.eventId);
   assert.ok(Number.isInteger(step.shown));
   await new Promise(r=>setTimeout(r,400));
   assert.ok(batches.some(e=>e.eventName==='search_results_viewed'&&e.searchStep.searchId===submit.searchProof.eventId));
   assert.ok(batches.some(e=>e.eventName==='search_submitted'&&e.id===submit.searchProof.eventId));
  }else{
   assert.equal(first.some(e=>e.searchProof||e.searchStep),false);
   assert.equal(batches.some(e=>e.searchProof||e.searchStep||e.entry),false);
  }
  await page.reload({waitUntil:'networkidle'});
  assert.equal((await get()).filter(e=>e.eventName==='search_submitted').length,1);
  console.log(`PASS loopback advanced public search, GPC=${privacy}: receipt, observed cards, guest transport, privacy and reload`);
  await ctx.close();
 }
}finally{await browser.close();}
