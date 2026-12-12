// Needs a build with NEXT_PUBLIC_GUEST_ANALYTICS_ENABLED=true and the mocked Supabase env. Collector is stubbed: no real telemetry.
import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {setTimeout as delay} from 'node:timers/promises';
const {chromium}=await import(process.env.CARVIO_PLAYWRIGHT_MODULE||'playwright');
let launch={headless:true};if(process.env.CARVIO_CHROMIUM_PACKAGE){const {default:c}=await import(process.env.CARVIO_CHROMIUM_PACKAGE);launch={...launch,args:c.args,executablePath:await c.executablePath()};}
const port=15000+Math.floor(Math.random()*15000),base='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port',String(port)],{stdio:'ignore'});
for(let i=0;i<150;i++){try{if((await fetch(base+'/find')).ok)break;}catch{}await delay(100);}
const browser=await chromium.launch(launch);
try{for(const language of ['he','en']){
 const ctx=await browser.newContext({viewport:{width:390,height:900}});const posted=[];
 await ctx.route('https://pzykndfxenwqnpvrbkby.supabase.co/**',route=>route.request().method()==='OPTIONS'?route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}}):route.fulfill({status:/auth\/v1\/user/.test(route.request().url())?401:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{}'}));
 await ctx.route('**/api/guest-events',async route=>{try{posted.push(...route.request().postDataJSON().events);}catch{}await route.fulfill({status:200,contentType:'application/json',body:'{"accepted":true}'});});
 const page=await ctx.newPage();const he=language==='he';
 await page.goto(`${base}/find?${new URLSearchParams({lang:language,q:'Secret Role Text',country:'Israel',city:'Tel Aviv',searchedAt:'2026-12-12T10:00:00Z'})}`);
 const btn=page.getByRole('button',{name:he?/קבלו משרות חדשות שמתאימות לחיפוש הזה/:/Get new jobs that match this search/});await btn.waitFor();
 await btn.click();await page.locator('[data-radar-results-panel]').waitFor();await page.waitForTimeout(2500);
 const joins=posted.filter(e=>e.eventName==='job_alert_join_clicked');
 assert.equal(joins.length,1,JSON.stringify(posted));assert.equal(joins[0].method,'search_results');
 assert.deepEqual(Object.keys(joins[0]).sort(),['eventName','id','method']);
 assert.ok(!JSON.stringify(posted).includes('Secret Role')&&!JSON.stringify(posted).includes('Tel Aviv')&&!JSON.stringify(posted).includes('@'));
 assert.match(joins[0].id,/^[0-9a-f-]{36}$/);
 console.log(`PASS guest capture ${language}: one stable-id join event, method search_results, no search text/email`);await ctx.close();
}}finally{await browser.close();server.kill();}
