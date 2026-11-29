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
 await page.goto(`${base}/find?lang=${lang}&q=Engineer&country=Israel&searchedAt=2026-11-28T10:00:00Z`);
 await page.waitForFunction(()=>JSON.parse(sessionStorage.getItem('qa.journey-events')||'[]').some(e=>e.eventName==='search_submitted'));
 await page.reload();await page.waitForFunction(()=>!document.querySelector('#public-job-url').form.querySelector('button').disabled);
 const [external]=await Promise.all([context.waitForEvent('page'),page.locator('[data-search-provider=linkedin]').click()]);await external.waitForLoadState();await external.close();await page.bringToFront();
 await page.locator('details').filter({has:page.locator('#public-job-url')}).locator('summary').first().click();await page.locator('#public-job-url').fill('https://jobs.lever.co/qa/12345678-abcd-abcd-abcd-123456789012');
 await page.locator('#public-job-url').dispatchEvent('paste');
 await page.locator('#public-job-url').locator('..').getByRole('button',{name:lang==='he'?'בדיקת הפרטים':'Review details',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('#capture-company')?.value==='QA company');
 await page.getByRole('button',{name:lang==='he'?'שמירת המשרה':'Save job',exact:true}).click();
 await page.getByTestId('capture-career-tools').getByRole('button',{name:lang==='he'?'התאמת קורות חיים':'Match CV',exact:true}).click();
 const events=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('qa.journey-events')));
 for(const name of ['search_submitted','search_opened_by_source','job_link_pasted','job_link_review_started','opportunity_saved','first_meaningful_action','career_tool_opened'])assert.equal(events.filter(e=>e.eventName===name).length,1,name);
 for(const e of events)for(const [key,value]of Object.entries(e.properties)){assert.ok(!/url|company|role|email|location/i.test(key));assert.ok(!/https?:\/\//.test(String(value)));}
 const first=events.find(e=>e.eventName==='first_meaningful_action');assert.ok(first.properties.elapsedSeconds>=0);assert.equal(events.filter(e=>e.eventName==='search_return_observed').length<=1,true);
 console.log(`PASS analytics ${lang}: one event per stage despite reload, elapsed time, no job URLs or personal fields; bridge only, no backend guest persistence claim`);
 }finally{await browser.close();}
}
