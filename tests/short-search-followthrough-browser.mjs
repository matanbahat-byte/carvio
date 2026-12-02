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
 const url='https://jobs.lever.co/qa/12345678-abcd-abcd-abcd-123456789012';
 const enter=async(link)=>{
  await page.goto(`${base}/find?lang=${lang}&q=Engineer&country=Israel`);
  await page.locator('details').filter({has:page.locator('#public-job-url')}).locator('summary').first().click();await page.locator('#public-job-url').fill(link);
  await page.locator('#public-job-url').locator('..').getByRole('button',{name:lang==='he'?'בדיקת הפרטים':'Review details',exact:true}).click();
 };
 await enter(url);await page.locator('#capture-company').waitFor();await page.waitForFunction(()=>document.querySelector('#capture-company')?.value==='QA company');
 await page.locator('#capture-company').fill('QA manual company');await page.waitForTimeout(200);
 // Closing the tab removes sessionStorage, so recovery must come from the guarded workspace storage.
 const replacement=await context.newPage();await page.close();page=replacement;
 await page.goto(`${base}/?workspace=1`);await page.locator('#capture-company').waitFor();assert.equal(await page.locator('#capture-company').inputValue(),'QA manual company');
 await page.getByRole('button',{name:lang==='he'?'שמירת המשרה':'Save job',exact:true}).click();await page.getByTestId('capture-career-tools').waitFor();
 await page.getByTestId('capture-career-tools').getByRole('button',{name:lang==='he'?'כתיבת פנייה':'Write outreach',exact:true}).click();await page.locator('#message-studio').waitFor();
 assert.ok((await page.locator('#message-studio').innerText()).includes('QA role'));
 await enter(url+'?utm_source=duplicate-check');await page.getByTestId('capture-career-tools').waitFor();
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('carvio.applications.v1')).length),1);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('carvio.applications.v1'))[0].company),'QA manual company');
 await page.getByTestId('capture-career-tools').getByRole('button',{name:lang==='he'?'הכנה לראיון':'Prepare for interview',exact:true}).click();
 const dialog=page.getByRole('dialog');await dialog.waitFor();assert.ok((await dialog.innerText()).includes('QA role'));
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 console.log(`PASS followthrough ${lang}: tab closure recovery, manual company preserved, outreach/interview context, canonical duplicate refused`);
 }finally{await browser.close();}
}
