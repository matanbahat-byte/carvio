import assert from 'node:assert/strict';
const {chromium}=await import(process.env.CARVIO_PLAYWRIGHT_MODULE||'playwright');
let launch={headless:true};if(process.env.CARVIO_CHROMIUM_PACKAGE){const {default:c}=await import(process.env.CARVIO_CHROMIUM_PACKAGE);launch={...launch,args:c.args,executablePath:await c.executablePath()};}
const browser=await chromium.launch(launch),base=process.env.CARVIO_BASE_URL||'http://127.0.0.1:3120';
try{
for(const lang of ['he','en'])for(const width of [360,390]){
 const context=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'}),page=await context.newPage();
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`${base}/find?lang=${lang}`);
 assert.equal(await page.locator('#search-sources').count(),0);
 const role='qa-fixture-unmatched-role-8432',country=lang==='he'?'ישראל':'Israel',city=lang==='he'?'תל אביב':'Tel Aviv';
 await page.locator('#edit-search input[name=q]').fill(role);await page.locator('#edit-search select[name=country]').selectOption('Israel');await page.locator('#edit-search input[name=city]').fill(city);
 const submit=async query=>Promise.all([page.waitForURL(u=>u.searchParams.get('q')===query&&u.hash===''&&u.searchParams.has('searchedAt')),page.locator('form[data-find-search] button[type=submit]').click()]);
 await submit(role);
 const status=page.locator('#search-sources [role=status]');
 assert.equal(await status.innerText(),lang==='he'?'לא נמצאו התאמות במאגר CARVIO לחיפוש הזה.':'No matches in the CARVIO index for this search.');
 const first=page.locator('#search-sources a[data-search-provider]').first();await first.waitFor();
 const box=await first.boundingBox();assert.ok(box&&box.y>=0&&box.y<844,'Source links must be in the mobile viewport after submission');
 assert.equal(await page.evaluate(()=>scrollY),0,'Submission starts at the top; fallback remains reachable on the first screen');
 for(const [name,value] of [['q',role],['country','Israel'],['city',city]])assert.equal(await page.locator(`#edit-search ${name==='country'?'select':'input'}[name=${name}]`).inputValue(),value);
 assert.equal(new URL(page.url()).searchParams.get('lang'),lang);
 assert.ok(await page.locator('#search-sources').innerText().then(t=>t.includes(lang==='he'?'בדקו זמינות באתר המקור.':'Check availability at the source.')));
 // A second submission must keep locale/country and support an empty optional city.
 const next=lang==='he'?'מנהל מוצר':'Product Manager';await page.evaluate(()=>{const d=document.querySelector('#edit-search');if(d)d.open=true;});await page.locator('#edit-search input[name=q]').fill(next);await page.locator('#edit-search input[name=city]').fill('');await submit(next);
 assert.equal(await page.locator('#edit-search input[name=q]').inputValue(),next);assert.equal(await page.locator('#edit-search select[name=country]').inputValue(),'Israel');assert.equal(await page.locator('#edit-search input[name=city]').inputValue(),'');
 await page.reload();await status.waitFor({state:'attached'});assert.equal(await page.locator('#edit-search input[name=q]').inputValue(),next);
 const outer=page.locator('details:has(> #search-sources)'),hasMatches=await page.locator('[data-find-indexed-job]').count()>0;
 assert.equal(await outer.evaluate(el=>el.open),!hasMatches);
 if(hasMatches)await outer.locator(':scope > summary').click();
 await status.waitFor();
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);
 console.log(`PASS /find ${lang} ${width}: top-of-page sources, ready feedback, criteria/locale persistence, repeat and reload`);
 await context.close();
}
}finally{await browser.close();}
