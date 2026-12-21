import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
const engine=await import(process.env.CARVIO_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.CARVIO_BASE_URL||'http://127.0.0.1:3145';
const out=process.env.CARVIO_ARTIFACT_DIR||'/tmp/carvio-phase1-browser';
await mkdir(out,{recursive:true});
const widths=[360,390,430,768,1440];
const filterEngine=process.env.CARVIO_ENGINE||'chromium';
const browser=await engine[filterEngine].launch({headless:true,...(filterEngine==='chromium'&&process.env.CARVIO_CHROMIUM_PATH?{executablePath:process.env.CARVIO_CHROMIUM_PATH}:{})});
async function iso(lang,width){
 const c=await browser.newContext({locale:lang==='he'?'he-IL':'en-US',viewport:{width,height:width===1440?960:844},serviceWorkers:'block',reducedMotion:'reduce'});
 await c.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin&&['GET','HEAD'].includes(r.request().method())&&!/^\/api\/(?:guest-events|country-events|radar-events|israel-jobs\/account-save)/.test(new URL(r.request().url()).pathname)?r.continue():r.abort());
 return c;
}
let bad=0;
try{
  const jobs=[];for(const lang of ['he','en'])for(const width of widths)jobs.push([lang,width]);
  for(let k=0;k<jobs.length;k+=3)await Promise.all(jobs.slice(k,k+3).map(async ([lang,width])=>{
    const he=lang==='he',c=await iso(lang,width),p=await c.newPage();p.setDefaultTimeout(16000);
    try{
    const start=performance.now();await p.goto(`${base}/?lang=${lang}&utm_source=linkedin&utm_medium=referral`,{waitUntil:'domcontentloaded'});
    const hero=p.locator('.carvio-welcome [data-landing-public-search]');await hero.waitFor();
    const title=p.locator('.carvio-welcome h1').first();assert.match(await title.innerText(),he?/העבודה הבאה/:/Your next job/);
    const field=hero.locator('input[name=q]'),submit=hero.locator('button[type=submit]');
    const box=await submit.boundingBox();assert.ok(box&&box.height>=44&&box.y+box.height<=844);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.equal(await p.getByRole('dialog').count(),0);
    if(width===390||width===1440)await p.screenshot({path:`${out}/${filterEngine}-${lang}-${width}-home.png`});
    await field.fill(he?'משרת סטודנט':'Student Position');const submitted=performance.now();await field.press('Enter');
    const result=p.locator('[data-find-indexed-job]');await result.first().waitFor();
    const elapsed=performance.now()-start, nav=performance.now()-submitted;
    let u=new URL(p.url());assert.equal(u.searchParams.get('utm_source'),'linkedin');assert.equal(u.searchParams.get('lang'),lang);
    assert.equal(await p.locator('#edit-search input[name=q]').isVisible(),true);
    assert.match(await p.locator('[data-find-indexed] [role=status]').innerText(),he?/מתוך/:/Showing/);
    let count=await result.count();const more=p.locator('[data-search-show-more]');
    if(await more.isVisible()){await more.click();await p.waitForURL(v=>v.searchParams.has('show'));await result.nth(count).waitFor();assert.ok(await result.count()>count);count=await result.count();}
    if(width===390||width===1440)await p.screenshot({path:`${out}/${filterEngine}-${lang}-${width}-results.png`});
    const card=result.first();const save=card.locator('[data-save-indexed-job]');await save.click();const prompt=p.locator('[data-indexed-save-prompt]');await prompt.waitFor();
    if(width===390)await p.screenshot({path:`${out}/${filterEngine}-${lang}-${width}-prompt.png`});
    await p.keyboard.press('Escape');await prompt.waitFor({state:'hidden'});assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('carvio.applications.v1')||'[]').length),0);
    const link=card.locator('[data-search-detail-link]');await link.click();await p.waitForURL(v=>v.pathname.startsWith('/israel-jobs/job/'));
    await p.locator('[data-indexed-back-to-search]').click();await p.waitForURL(v=>v.pathname==='/find'&&v.searchParams.has('focusJob'));
    await p.waitForFunction(()=>document.activeElement?.hasAttribute('data-search-detail-link'));
    assert.equal(await result.count(),count);assert.equal(new URL(p.url()).searchParams.get('utm_source'),'linkedin');
    await p.goto(`${base}/find?lang=${lang}&q=zz+fixture+missing+role&country=Israel&posted=7d`);await p.locator('#search-sources').waitFor();assert.equal(await p.locator('[data-find-indexed-job]').count(),0);assert.ok(await p.locator('[data-search-provider]').first().isVisible());
    assert.equal(await p.locator('select[name=posted]').inputValue(),'7d');
    console.log(JSON.stringify({engine:filterEngine,lang,width,pass:true,firstValueMs:Math.round(elapsed),submitMs:Math.round(nav),resultCount:count,guestCancel:true,returnWithFocus:true}));
    }catch(e){bad++;console.error(JSON.stringify({engine:filterEngine,lang,width,at:p.url(),error:String(e)}));await p.screenshot({path:`${out}/${filterEngine}-${lang}-${width}-error.png`}).catch(()=>{});}
    await c.close();
  }));
  const c=await iso('en',390);await c.addInitScript(()=>{
    localStorage.setItem('carvio.cloud-local-owner.v1','different-fixture-owner');
    localStorage.setItem('carvio.applications.v1',JSON.stringify([{role:'PRIVATE FIXTURE MUST NOT APPEAR'}]));
  });const p=await c.newPage();
  await p.goto(`${base}/?lang=en`);await p.getByRole('heading',{name:'This local workspace is locked'}).waitFor();
  assert.doesNotMatch(await p.locator('body').innerText(),/PRIVATE FIXTURE/);
  const search=p.locator('[data-landing-public-search]');await search.locator('input[name=q]').fill('Student Position');await search.locator('button[type=submit]').click();await p.locator('[data-find-indexed-job]').first().waitFor();
  assert.doesNotMatch(await p.locator('body').innerText(),/PRIVATE FIXTURE/);assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('carvio.applications.v1'))[0].role),'PRIVATE FIXTURE MUST NOT APPEAR');
  console.log(JSON.stringify({engine:filterEngine,protectedWorkspace:true,publicSearch:true,privateFixtureUnchanged:true}));await c.close();
}finally{await browser.close();}
if(bad)process.exitCode=1;
