import assert from 'node:assert/strict';
const {chromium}=await import(process.env.CARVIO_PLAYWRIGHT_MODULE||'playwright');
let launch={headless:true};if(process.env.CARVIO_CHROMIUM_PACKAGE){const {default:c}=await import(process.env.CARVIO_CHROMIUM_PACKAGE);launch={...launch,args:c.args,executablePath:await c.executablePath()};}
const base=process.env.CARVIO_BASE_URL||'http://127.0.0.1:3120';
const browser=await chromium.launch(launch);
try{
 for(const lang of ['he','en'])for(const width of [320,390,1366]){
  const context=await browser.newContext({viewport:{width,height:844}}),page=await context.newPage();
  const role=lang==='he'?'מנהל שרשרת אספקה':'Supply Chain Manager',city=lang==='he'?'תל אביב':'Tel Aviv';
  await page.goto(`${base}/?workspace=1`);
  if(lang==='he')await page.locator('.carvio-language-switch').first().getByText('עברית').click();
  const form=page.locator('.home-search-first-form');
  await form.locator('input').first().fill(role);
  await form.locator('select').selectOption('Israel');
  await form.locator('input[list]').fill(city);
  await Promise.all([page.waitForURL(/\/find\?/),form.locator('button[type=submit]').click()]);
  const url=new URL(page.url());
  assert.equal(url.searchParams.get('lang'),lang,'language preserved');
  assert.equal(url.searchParams.get('q'),role);assert.equal(url.searchParams.get('country'),'Israel');assert.equal(url.searchParams.get('city'),city);
  assert.ok(url.searchParams.get('searchedAt'),'search time recorded');
  await page.locator('form[data-public-job-track]').waitFor({state:'attached'});await page.waitForTimeout(400);
  assert.equal(await page.evaluate(()=>scrollY),0,'Search starts at top');
  const sources=page.locator('a[data-search-provider]');
  assert.equal(await sources.first().getAttribute('data-search-provider'),'linkedin');
  assert.equal(await sources.first().getAttribute('target'),'_blank');
  const box=await sources.first().boundingBox();assert.ok(box.y<500&&box.height>=44,'LinkedIn above the fold');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No horizontal overflow');
  assert.equal(await page.locator('input[name=q]').inputValue(),role,'role shown in the search form');
  console.log(`PASS home search entry ${lang} ${width}: same /find flow, query, city and language preserved, top, sources above fold`);
  await context.close();
 }
}finally{await browser.close();}
