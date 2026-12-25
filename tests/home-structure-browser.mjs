// Local isolated integration: no live requests, account changes or email.
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.CARVIO_PLAYWRIGHT_MODULE || 'playwright');
const base = new URL(process.env.CARVIO_BASE_URL || 'http://127.0.0.1:3222');
assert.ok(['127.0.0.1','localhost'].includes(base.hostname));
const compare = process.env.CARVIO_TEST_FIVE_NAV === '1';
const browser = await chromium.launch({ headless: true });
const order=['header','climber','hero','trust','search','free-search','quick-search','radar','whatsapp-inline','tools','tracking','professions','insights','whatsapp-footer','footer'];
const pages=[];
async function device(lang, viewport, fixture={}) {
  const ctx=await browser.newContext({viewport,locale:lang==='he'?'he-IL':'en-US',reducedMotion:'reduce',extraHTTPHeaders:{'x-vercel-ip-country':'IL',DNT:'1','Sec-GPC':'1'}});
  await ctx.route('**/*',route=>{
    const request=route.request(), url=new URL(request.url());
    return url.origin===base.origin && ['GET','HEAD'].includes(request.method()) && !/\/_vercel\//.test(url.pathname) ? route.continue() : route.abort();
  });
  await ctx.addInitScript(({country,seed})=>{
    if(country) localStorage.setItem('carvio.home-search-country.v1',country);
    if(seed) localStorage.setItem('carvio.search-profile.v1', JSON.stringify({role:'Data Analyst',country:'United States',location:'Boston',lastSearchedAt:'2026-12-25T10:15:00.000Z'}));
    window.homeEvents=[];
    window.addEventListener('carvio:product-event',e=>window.homeEvents.push(e.detail));
  },fixture);
  const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));pages.push({lang,errors});
  return {ctx,p};
}
try {
 for(const lang of ['he','en']) {
  const {ctx,p}=await device(lang,{width:320,height:568});
  await p.goto(`${base}?lang=${lang}&nav=six`);
  await p.locator('.carvio-welcome [data-home-inventory="verified"]').waitFor();
  const metrics=await p.evaluate(()=>{
   const r=s=>document.querySelector(s).getBoundingClientRect();
   return {sections:[...document.querySelectorAll('.carvio-welcome [data-home-section]')].map(n=>n.dataset.homeSection), nav:r('.calm-mobile-nav').top,cta:r('.home-search-form .home-search-primary').bottom,free:r('.home-search-form .home-search-free').bottom, overflow:document.documentElement.scrollWidth>innerWidth+1};
  });
  assert.deepEqual(metrics.sections,order);assert.ok(metrics.free<metrics.nav&&metrics.cta<metrics.nav&&!metrics.overflow);
  assert.equal(await p.locator('#job-alerts').count(),1);
  assert.equal(await p.locator('#job-alerts details').evaluate(el=>el.open),false);
  await p.locator('#job-alerts summary').click();
  assert.equal(await p.locator('#job-alerts details').evaluate(el=>el.open),true);
  assert.equal(await p.locator('#job-alerts input[type="radio"]').count(),2);
  assert.equal(await p.locator('.home-ordered-sections .home-career-tool').count(),5);
  assert.equal(await p.locator('a[data-landing-action="paste"]').count(),1);
  assert.equal(await p.locator('[data-sample-row]').count(),3);
  const links=await p.locator('.home-profession-grid a').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href')));
  assert.equal(new Set(links).size,17);assert.ok(links.every(x=>x.startsWith('/israel-jobs/')));
  assert.equal(await p.locator('a[data-whatsapp-channel-link]').count(),2);
  for (const href of await p.locator('a[data-whatsapp-channel-link]').evaluateAll(nodes=>nodes.map(n=>n.href))) assert.equal(new URL(href).hostname,'whatsapp.com');
  await p.locator('.mkt').scrollIntoViewIfNeeded();await p.locator('[data-chart="sectors"]').waitFor();
  assert.equal(await p.locator('[data-chart="time"]').isVisible(),false);
  await p.locator('.mkt-expand summary').click(); await p.locator('[data-chart="time"]').waitFor();
  for (const href of [links[0],lang==='he'?'/privacy?lang=he':'/privacy?lang=en']) assert.ok((await fetch(new URL(href,base))).ok,href);
  const raw=await (await fetch(`${base}?lang=${lang}`)).text();
  assert.equal(new Set([...raw.matchAll(/href="(\/israel-jobs\/[a-z0-9-]+)(?:\?[^"<>]*)?"/g)].map(m=>m[1])).size,17);
  await ctx.close();
  const ret=await device(lang,{width:390,height:844},{country:'United States',seed:true});
  await ret.p.goto(`${base}?lang=${lang}&nav=${compare?'five':'six'}`);
  await ret.p.locator('.carvio-welcome').waitFor();
  assert.equal(await ret.p.locator('select[name=country]').inputValue(),'United States');
  if(compare) {
    assert.equal(await ret.p.locator('.calm-mobile-nav').getAttribute('data-nav-variant'),'five');
    assert.equal(await ret.p.locator('.calm-mobile-nav button').count(),5);
    await ret.p.locator('[data-nav-alerts]').click();
    assert.equal(await ret.p.locator('#job-alerts summary').evaluate(el=>el===document.activeElement),true);
  }else await ret.p.locator('#job-alerts summary').click();
  const prefill=await ret.p.locator('#job-alerts form input').evaluateAll(nodes=>nodes.slice(0,3).map(n=>n.value));
  assert.deepEqual(prefill,['Data Analyst','United States','Boston']);
  await ret.p.locator('.home-search-form input[name=q]').focus();
  await ret.p.locator('.calm-mobile-nav').waitFor({state:'hidden'});
  await ret.p.locator('.home-search-form input[name=q]').blur();
  await ret.p.locator('.calm-mobile-nav').waitFor({state:'visible'});
  if(compare){
    await ret.p.locator('.calm-mobile-nav button').last().click();
    await ret.p.locator('.mobile-more-menu button').filter({hasText:/Networking|נטוורקינג/}).click();
    await ret.p.locator('#networking').waitFor({state:'visible'});
    assert.equal(await ret.p.locator('.calm-mobile-nav button').count(),5);
    await ret.p.locator('.calm-mobile-nav button').last().click();
    await ret.p.locator('.mobile-more-menu button').filter({hasText:/Insights|תובנות/}).click();
    await ret.p.locator('.calm-mobile-nav button').last().waitFor();
    assert.equal(await ret.p.locator('.calm-mobile-nav button').count(),5);
  }
  await ret.ctx.close();
  const quick=await device(lang,{width:390,height:844},{country:'United States'});
  await quick.p.goto(`${base}?lang=${lang}`);
  await quick.p.locator('.home-search-featured button').first().waitFor();
  await quick.p.locator('.home-search-featured button').first().click();
  await quick.p.waitForURL(url=>url.pathname==='/find');
  const submitted=new URL(quick.p.url());
  assert.equal(submitted.searchParams.get('country'),'United States');
  assert.equal(submitted.searchParams.get('lang'),lang);
  assert.ok(submitted.searchParams.get('q'));
  await quick.ctx.close();
 }
 assert.deepEqual(pages.flatMap(x=>x.errors),[]);
 console.log('PASS: EN/HE guest order, 320px clearance, 17 crawlable links, one progressive Radar, return prefill, five tools, labeled tracking, disclosures and both mobile navigation options.');
} finally { await browser.close(); }
