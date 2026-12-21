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
 assert.ok((await card.boundingBox()).y<(await page.locator('#search-sources').locator('..').boundingBox()).y,'Employer matches precede external fallback');
 const title=await card.locator('a').innerText();
 const results=page.url();
 await Promise.all([page.waitForURL(url=>url.pathname.startsWith('/israel-jobs/job/')), card.locator('a').click()]);
 assert.equal(await page.locator('main h1').innerText(),title);
 const detail=page.url();
 await page.locator('[data-save-indexed-job]').first().click();
 await page.locator('[data-indexed-save-prompt]').waitFor();
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('carvio.applications.v1')||'[]').length),0,'Guest intent is not a completed cloud save');
 await page.keyboard.press('Escape');
 await page.locator('[data-indexed-save-prompt]').waitFor({state:'hidden'});
 assert.equal(page.url(),detail,'Cancellation stays on the job');
 await page.locator('[data-indexed-back-to-search]').click();
 await page.waitForURL(v=>v.pathname==='/find'&&v.searchParams.has('focusJob'));
 assert.equal(new URL(page.url()).searchParams.get('q'),new URL(results).searchParams.get('q'));
 await card.locator('[data-save-indexed-job]').click();await page.locator('[data-indexed-save-prompt]').waitFor();
 await page.keyboard.press('Escape');
 await page.locator('[data-indexed-save-prompt]').waitFor({state:'hidden'});
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('carvio.applications.v1')||'[]').length),0);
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
 await track('QA role','QA manual company');await page.getByTestId('capture-saved-status').waitFor();
 await page.getByTestId('capture-career-tools').getByRole('button',{name:lang==='he'?'כתיבת פנייה':'Write outreach',exact:true}).click();await page.locator('#message-studio').waitFor();
 assert.ok((await page.locator('#message-studio').innerText()).includes('QA role'));
 await track('qa ROLE','QA Manual Company');await page.getByTestId('capture-career-tools').waitFor();
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('carvio.applications.v1')).length),1);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('carvio.applications.v1'))[0].company),'QA manual company');
 await page.setViewportSize({width:1440,height:900});
 await page.locator('[data-first-use-saved]').getByRole('button',{name:lang==='he'?'למשרה ששמרתי':'Open the job I saved',exact:true}).click();
 if(await page.getByRole('dialog').isVisible()) await page.keyboard.press('Escape');
 const status=page.locator(lang==='he'?'select[aria-label^="סטטוס עבור"]':'select[aria-label^="Status for"]');
 await status.selectOption('Interview');
 const interview=page.locator('[data-phase2-status-actions]').getByRole('button',{name:lang==='he'?'הכנה לראיון בחינם':'Prepare for an interview for free',exact:true});
 await interview.click();
 const dialog=page.getByRole('dialog');await dialog.waitFor();assert.ok((await dialog.innerText()).includes('QA role'));
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 console.log(`PASS followthrough ${lang}: manual add from search, outreach/interview context, duplicate role+company opens the existing record`);
 }finally{await browser.close();}
}
