import {protectHostedPreview} from './hosted-preview-access.mjs';
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.CARVIO_PLAYWRIGHT_MODULE||'playwright');
let launch={headless:true};if(process.env.CARVIO_CHROMIUM_PACKAGE){const {default:c}=await import(process.env.CARVIO_CHROMIUM_PACKAGE);launch={...launch,args:c.args,executablePath:await c.executablePath()};}
const base=process.env.CARVIO_BASE_URL||'http://127.0.0.1:43661';
for(const lang of ['he','en']){
 const browser=await chromium.launch(launch);
 try{
 const context=await browser.newContext({serviceWorkers:"block",viewport:{width:390,height:900}}),page=await context.newPage();
 await protectHostedPreview(context,base);
 await context.addInitScript(()=>window.addEventListener('carvio:product-event',event=>{
  const events=JSON.parse(sessionStorage.getItem('qa.journey-events')||'[]');events.push(event.detail);sessionStorage.setItem('qa.journey-events',JSON.stringify(events));
 }));
 await context.route('https://www.linkedin.com/**',r=>r.fulfill({contentType:'text/html',body:'<title>External test boundary</title>'}));
 await context.route('**/api/job-availability',r=>r.fulfill({json:{status:'published',reason:'listed',checkedAt:new Date().toISOString(),details:{role:'QA role',company:'QA company',location:'Tel Aviv',jobDescription:'Requirements\nSQL',descriptionStatus:'available'}}}));
 await page.goto(`${base}/find?lang=${lang}&q=Engineer&country=Israel&searchedAt=2026-11-28T10:00:00Z`, {waitUntil:"domcontentloaded",timeout:65000});
 await page.locator('#search-sources').waitFor();
 assert.equal(await page.evaluate(()=>JSON.parse(sessionStorage.getItem('qa.journey-events')||'[]').filter(e=>e.eventName==='search_submitted').length),0,'shared results do not count as submissions');
 await page.goto(`${base}/find?lang=${lang}`);
 const form=page.locator('form[data-find-search]');
 await form.locator('[name=q]').fill('Engineer');
 await form.locator('[name=country]').selectOption('Israel');
 await form.locator('[type=submit]').click();
 await page.waitForURL(/searchedAt=/);
 await page.waitForFunction(()=>JSON.parse(sessionStorage.getItem('qa.journey-events')||'[]').some(e=>e.eventName==='search_submitted'));
 await page.reload();await page.waitForFunction(()=>{const b=document.querySelector('form[data-public-job-track] button[type=submit]');return b&&!b.disabled;});
 const [external]=await Promise.all([context.waitForEvent('page'),page.locator('[data-search-provider=linkedin]').click()]);await external.waitForLoadState();await external.close();await page.bringToFront();
 await page.locator('#track-job > summary').click();await page.locator('#public-track-role').fill('QA role');await page.locator('#public-track-company').fill('QA company');
 await page.locator('form[data-public-job-track] button[type=submit]').click();
 await page.getByTestId('capture-career-tools').locator('..').locator('summary').click();await page.getByTestId('capture-career-tools').waitFor();
 await page.getByTestId('capture-career-tools').getByRole('button',{name:lang==='he'?'התאמת קורות חיים':'Match CV',exact:true}).click();
 const events=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('qa.journey-events')));
 for(const name of ['search_submitted','search_opened_by_source','job_link_review_started','opportunity_saved','first_meaningful_action','career_tool_opened'])assert.equal(events.filter(e=>e.eventName===name).length,1,name);
 for(const e of events)for(const [key,value]of Object.entries(e.properties)){assert.ok(!/url|company|role|email|location/i.test(key));assert.ok(!/https?:\/\//.test(String(value)));}
 const first=events.find(e=>e.eventName==='first_meaningful_action');assert.ok(first.properties.elapsedSeconds>=0);assert.equal(events.filter(e=>e.eventName==='search_return_observed').length<=1,true);
 console.log(`PASS analytics ${lang}: one event per stage despite reload, elapsed time, no job URLs or personal fields, manual add-to-tracking form; bridge only, no backend guest persistence claim`);
 }finally{await browser.close();}
}
