import assert from 'node:assert/strict';
const {chromium}=await import(process.env.CARVIO_PLAYWRIGHT_MODULE||'playwright');
let launch={headless:true};if(process.env.CARVIO_CHROMIUM_PACKAGE){const {default:c}=await import(process.env.CARVIO_CHROMIUM_PACKAGE);launch={...launch,args:c.args,executablePath:await c.executablePath()};}
const browser=await chromium.launch(launch),base=process.env.CARVIO_BASE_URL||'http://127.0.0.1:3120';
try{for(const language of ['he','en'])for(const width of [390,1440]){
 const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
 await context.addInitScript(language=>{if(!sessionStorage.getItem('labels-fixture')){sessionStorage.setItem('labels-fixture','1');sessionStorage.setItem('carvio.language.v1',JSON.stringify(language));sessionStorage.setItem('carvio.applications.v1',JSON.stringify([{id:'qa-labels',company:'QA Existing Company',role:'QA Existing Role',source:'Company careers',priority:'Medium',status:'Considering',jobUrl:'https://boards.greenhouse.io/qa/jobs/123456'}]));sessionStorage.setItem('carvio.search-profile.v1',JSON.stringify({role:'Software Engineer',country:'Israel',location:'Tel Aviv'}));}},language);
 await page.goto(`${base}/?workspace=1&demo=1`);
 const mobile=width<768;
 const applications=mobile?page.locator('.calm-mobile-nav').getByRole('button',{name:language==='he'?'הגשות':'Applications',exact:true}):page.locator('.calm-desktop-nav .calm-nav-applications');
 await applications.click();await page.getByRole('button',{name:mobile?(language==='he'?'פתיחת המועמדות':'Open application'):(language==='he'?'פתיחה':'Open'),exact:true}).first().click();
 const snapshot=page.locator('.workspace-snapshot');await snapshot.waitFor();const text=await snapshot.innerText();
 assert.ok(text.includes(language==='he'?'בינונית':'Medium'));assert.ok(text.includes(language==='he'?'אתר החברה':'Company careers'));
 const original=await page.evaluate(()=>{const a=JSON.parse(sessionStorage.getItem('carvio.applications.v1'))[0];return {source:a.source,priority:a.priority,jobUrl:a.jobUrl};});
 assert.equal(original.source,'Company careers');assert.equal(original.priority,'Medium');
 await page.keyboard.press('Escape');
 // The mobile Search dock now opens the public form; keep this assertion for the internal country field.
 if(mobile) await page.goto(`${base}/?workspace=1&demo=1&view=search&lang=${language}`);
 else await page.locator('.calm-desktop-nav .calm-nav-button').nth(2).click();
 const countries=page.getByRole('combobox',{name:language==='he'?'מדינה':'Country',exact:true});
 assert.equal(await countries.inputValue(),'Israel');assert.ok((await countries.locator('option[value=Israel]').innerText()).endsWith(language==='he'?'ישראל':'Israel'));assert.ok((await countries.locator('option[value="United States"]').innerText()).endsWith(language==='he'?'ארצות הברית':'United States'));
 const stored=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('carvio.search-profile.v1')));assert.equal(stored.country,'Israel');assert.equal(stored.location,'Tel Aviv');
 assert.deepEqual(await page.evaluate(()=>{const a=JSON.parse(sessionStorage.getItem('carvio.applications.v1'))[0];return {source:a.source,priority:a.priority,jobUrl:a.jobUrl};}),original);
 await page.goto(`${base}/find?lang=${language}`);
 const form=page.locator('form[data-find-search]');
 const roleField=form.getByRole('textbox',{name:language==='he'?'איזו משרה מחפשים?':'Job title',exact:true});
 await roleField.waitFor();assert.equal(await roleField.inputValue(),'');
 await form.getByRole('button',{name:language==='he'?'חיפוש משרות':'Search jobs',exact:true}).waitFor();
 console.log(`PASS labels ${language} ${width}: existing job source/priority, country label/value, public search labels; stored values intact`);await context.close();
}}finally{await browser.close();}
