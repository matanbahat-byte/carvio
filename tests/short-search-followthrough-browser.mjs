import {protectHostedPreview} from './hosted-preview-access.mjs';
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.CARVIO_PLAYWRIGHT_MODULE||'playwright');
let launch={headless:true};if(process.env.CARVIO_CHROMIUM_PACKAGE){const {default:c}=await import(process.env.CARVIO_CHROMIUM_PACKAGE);launch={...launch,args:c.args,executablePath:await c.executablePath()};}
const base=process.env.CARVIO_BASE_URL||'http://127.0.0.1:43661';
for(const lang of ['he','en']){
 const browser=await chromium.launch(launch);
 try{
 const context=await browser.newContext({serviceWorkers:"block",viewport:{width:390,height:900}});let page=await context.newPage();
 await protectHostedPreview(context,base);
 await context.route('**/api/job-availability',r=>r.fulfill({json:{status:'published',reason:'listed',checkedAt:new Date().toISOString(),details:{role:'QA role',company:'QA company',location:'Tel Aviv',jobDescription:'Requirements\nSQL',descriptionStatus:'available'}}}));
 const indexPage=`${base}/find?lang=${lang}&q=Bookkeeper&country=Israel`;
 await page.goto(indexPage);
 const card=page.locator('[data-find-indexed-job]').first();await card.waitFor();
 assert.ok((await card.boundingBox()).y<(await page.locator('#search-sources').boundingBox()).y,'Employer matches precede external fallback');
 const title=await card.locator('a').innerText();
 await Promise.all([page.waitForURL(url=>url.pathname.startsWith('/israel-jobs/job/')), card.locator('a').click()]);
 assert.equal(await page.locator('main h1').innerText(),title);
 await page.locator('[data-save-indexed-job]').click();
 const prompt=page.locator('[data-indexed-save-prompt]');await prompt.waitFor();assert.ok((await prompt.innerText()).includes(title));
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('carvio.applications.v1')||'[]').length),0);
 await page.keyboard.press('Escape');await prompt.waitFor({state:'hidden'});
 assert.ok(new URL(page.url()).pathname.startsWith('/israel-jobs/job/'));
 await page.goto(indexPage);await page.locator('[data-find-indexed-job] [data-save-indexed-job]').first().click();await prompt.waitFor();await page.keyboard.press('Escape');
 await page.goto(`${base}/find?lang=${lang}&q=qa-fixture-unmatched-role-8432&country=Israel`);
 assert.equal(await page.locator('[data-find-indexed-job]').count(),0);await page.locator('#paste-job input').waitFor();
 await page.goto(`${base}/find?lang=${lang}&q=Bookkeeper&country=Germany`);
 assert.equal(await page.locator('[data-find-indexed-job]').count(),0);await page.locator('#search-sources').waitFor();
 const track=async(role,company)=>{
  await page.goto(`${base}/find?lang=${lang}&q=Engineer&country=Israel`);
  await page.locator('#track-job > summary').click();await page.locator('#public-track-role').fill(role);await page.locator('#public-track-company').fill(company);
  await page.waitForFunction(()=>{const b=document.querySelector('form[data-public-job-track] button[type=submit]');return b&&!b.disabled;});
  await page.locator('form[data-public-job-track] button[type=submit]').click();
 };
 await track('QA role','QA manual company');await prompt.waitFor();await page.keyboard.press('Escape');await prompt.waitFor({state:'hidden'});
 assert.equal(await page.locator('#public-track-role').inputValue(),'QA role');
 assert.equal(await page.locator('#public-track-company').inputValue(),'QA manual company');
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('carvio.applications.v1')||'[]').length),0);
 console.log(`PASS followthrough ${lang}: value before prompt, job context, cancellation preserves draft, no guest write`);
 }finally{await browser.close();}
}
