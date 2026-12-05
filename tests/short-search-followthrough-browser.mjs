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
 const track=async(role,company)=>{
  await page.goto(`${base}/find?lang=${lang}&q=Engineer&country=Israel`);
  await page.locator('#public-track-role').fill(role);await page.locator('#public-track-company').fill(company);
  await page.waitForFunction(()=>{const b=document.querySelector('form[data-public-job-track] button[type=submit]');return b&&!b.disabled;});
  await page.locator('form[data-public-job-track] button[type=submit]').click();
 };
 await track('QA role','QA manual company');await page.getByTestId('capture-saved-status').waitFor();
 await page.getByTestId('capture-career-tools').getByRole('button',{name:lang==='he'?'כתיבת פנייה':'Write outreach',exact:true}).click();await page.locator('#message-studio').waitFor();
 assert.ok((await page.locator('#message-studio').innerText()).includes('QA role'));
 await track('qa ROLE','QA Manual Company');await page.getByTestId('capture-career-tools').waitFor();
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('carvio.applications.v1')).length),1);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('carvio.applications.v1'))[0].company),'QA manual company');
 await page.getByTestId('capture-career-tools').getByRole('button',{name:lang==='he'?'הכנה לראיון':'Prepare for interview',exact:true}).click();
 const dialog=page.getByRole('dialog');await dialog.waitFor();assert.ok((await dialog.innerText()).includes('QA role'));
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 console.log(`PASS followthrough ${lang}: manual add from search, outreach/interview context, duplicate role+company opens the existing record`);
 }finally{await browser.close();}
}
