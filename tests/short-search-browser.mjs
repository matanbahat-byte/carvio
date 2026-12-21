import {protectHostedPreview} from './hosted-preview-access.mjs';
import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const axeSource=await readFile(process.env.CARVIO_AXE_SOURCE||require.resolve('axe-core/axe.min.js'),'utf8');
const {chromium}=await import(process.env.CARVIO_PLAYWRIGHT_MODULE||'playwright');
let launch={headless:true};if(process.env.CARVIO_CHROMIUM_PACKAGE){const {default:c}=await import(process.env.CARVIO_CHROMIUM_PACKAGE);launch={...launch,args:c.args,executablePath:await c.executablePath()};}
const base=process.env.CARVIO_BASE_URL||'http://127.0.0.1:43661';
const artifactDir=process.env.CARVIO_ARTIFACT_DIR||'artifacts/short-search';
await mkdir(artifactDir,{recursive:true});
for(const lang of ['he','en'])for(const width of [320,360,390,430,768,1024,1440]){
 const browser=await chromium.launch(launch);
 try {
 const context=await browser.newContext({serviceWorkers:"block",viewport:{width,height:900}}),page=await context.newPage();
 await protectHostedPreview(context,base);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 // Explicit network fixture, never presented as live results or saved to a customer account.
 await context.route('https://www.linkedin.com/**',r=>r.fulfill({contentType:'text/html',body:'<title>External source test boundary</title>'}));
 await context.route('**/api/job-availability',r=>r.fulfill({json:{status:'published',reason:'listed',checkedAt:new Date().toISOString(),details:{role:'QA source role',company:'QA source company',location:'Tel Aviv',jobDescription:'Requirements\nSQL\n3 years of experience',descriptionStatus:'available'}}}));
 await page.goto(`${base}/find?lang=${lang}`);await page.locator('input[name=q]').fill('qa-fixture-unmatched-role-8432');await page.locator('select[name=country]').selectOption('Israel');await page.locator('input[name=city]').fill(lang==='he'?'תל אביב':'Tel Aviv');
 await Promise.all([page.waitForURL(u=>u.searchParams.has('searchedAt')),page.locator('form[data-find-search] button[type=submit]').click()]);
 await page.locator('form[data-public-job-track]').waitFor({state:'attached'});await page.waitForTimeout(500);
 assert.equal(await page.evaluate(()=>scrollY),0,'Search starts at top');
 const sources=page.locator('a[data-search-provider]');assert.equal(await sources.first().getAttribute('data-search-provider'),'linkedin');
 for(const source of await sources.all()){assert.equal(await source.getAttribute('target'),'_blank');} const more=page.locator('#search-sources details').first().locator('summary');await more.click();for(const source of await sources.all()){assert.ok(await source.isVisible());const box=await source.boundingBox();assert.ok(box&&box.height>=44,`Source touch target ${await source.getAttribute('data-search-provider')}: ${box?.height}`);}await more.click();
 assert.ok((await sources.first().boundingBox()).y<650,'At least the first external provider is visible without scrolling when no indexed results exist');
 for(const control of await page.locator('main a, main button, main input:not([type=hidden])').all()){
  const box=await control.boundingBox();if(!box||!await control.isVisible())continue;assert.ok(box.height>=44,`44px touch target: ${await control.evaluate(el=>el.outerHTML.slice(0,500))} height=${box.height}`);assert.ok(box.x>=-1&&box.x+box.width<=width+1,'Control is not clipped');
 }
 await page.addScriptTag({content:axeSource});
 const violations=await page.evaluate(async()=> (await window.axe.run(document.querySelector('main'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations);
 assert.deepEqual(violations.map(v=>({id:v.id,nodes:v.nodes.length})),[],'Public search accessibility');
 if([390,1440].includes(width))await page.screenshot({path:`${artifactDir}/after-${lang}-${width}.png`,fullPage:true,caret:'initial'});
 await page.reload();assert.equal(await page.locator('input[name=q]').inputValue(),'qa-fixture-unmatched-role-8432');
 const [external]=await Promise.all([context.waitForEvent('page'),sources.first().click()]);await external.waitForLoadState();await external.close();await page.bringToFront();
 const manualRole=lang==='he'?'תפקיד בדיקה ידני':'QA manual role';
 await page.locator('#track-job > summary').click();
 if(width<768) assert.equal(await page.locator('.phase2-public-navigation').isVisible(),false,'Mobile dock does not cover the open manual form');
 await page.waitForFunction(()=>{const b=document.querySelector('form[data-public-job-track] button[type=submit]');return b&&!b.disabled;});
 await page.locator('#public-track-role').fill(manualRole);
 await page.locator('#public-track-company').fill(lang==='he'?'חברת בדיקה':'QA company');
 // Do not wait for the selected-status DOM update before saving: verify the rapid click sequence.
 await page.locator('[data-track-status="Applied"]').click();
 await page.locator('form[data-public-job-track] button[type=submit]').click();
 await page.getByTestId('capture-saved-status').waitFor();
 await page.addScriptTag({content:axeSource});
 const reviewViolations=await page.evaluate(async()=> (await window.axe.run(document.querySelector('[data-first-use-saved]'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations);
 assert.deepEqual(reviewViolations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})),[],'Saved application accessibility');
 for(const control of await page.locator('[data-first-use-saved]').locator('button,input,select,summary').all()){
  const box=await control.boundingBox();if(!box)continue;assert.ok(box.height>=44,'Saved dialog control touch target');assert.ok(box.x>=-1&&box.x+box.width<=width+1,'Saved dialog control not horizontally clipped');
 }
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('carvio.applications.v1')));assert.equal(saved.length,1);assert.equal(saved[0].role,manualRole);assert.equal(saved[0].status,'Applied');
 await page.getByTestId('capture-career-tools').waitFor();
 await page.getByTestId('capture-career-tools').getByRole('button',{name:lang==='he'?'התאמת קורות חיים':'Match CV',exact:true}).click();
 await page.locator('#cv-lab').waitFor();
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`No overflow ${lang} ${width}`);
 assert.deepEqual(errors,[]);
 console.log(`PASS short journey ${lang} ${width}: top, sources, return, manual track, save, CV context, overflow`);
 } finally {await browser.close();}
}
