// Browser QA with a fictional mocked Supabase (no real accounts, mail or sends). The email-link return
// is SIMULATED by installing a session cookie; a real verification roundtrip is not covered here.
import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {setTimeout as delay} from 'node:timers/promises';import {mkdir} from 'node:fs/promises';
const {chromium}=await import(process.env.CARVIO_PLAYWRIGHT_MODULE||'playwright');
let launch={headless:true};if(process.env.CARVIO_CHROMIUM_PACKAGE){const {default:c}=await import(process.env.CARVIO_CHROMIUM_PACKAGE);launch={...launch,args:c.args,executablePath:await c.executablePath()};}
const port=15000+Math.floor(Math.random()*15000),base='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port',String(port)],{stdio:'ignore'});
for(let i=0;i<150;i++){try{if((await fetch(base+'/find')).ok)break;}catch{}await delay(100);}
const browser=await chromium.launch(launch);
const out=process.env.OPTIN_QA_OUTPUT||'/tmp/radar-optin-qa';await mkdir(out,{recursive:true});
const uid='22222222-2222-4222-8222-222222222222';
const mkUser=created=>({id:uid,email:'fixture@example.test',email_confirmed_at:created,created_at:created,is_anonymous:false,app_metadata:{provider:'email'},user_metadata:{},aud:'authenticated',role:'authenticated'});
const cookie=user=>({name:'sb-pzykndfxenwqnpvrbkby-auth-token',value:'base64-'+Buffer.from(JSON.stringify({access_token:'eyJhbGciOiJIUzI1NiJ9.'+Buffer.from(JSON.stringify({sub:uid,exp:4102444800,role:'authenticated'})).toString('base64url')+'.fixture',refresh_token:'fixture',expires_at:4102444800,expires_in:3600,token_type:'bearer',user})).toString('base64url'),url:base});
async function setup(width,{subscribed=false,user=null}={}){
 const ctx=await browser.newContext({viewport:{width,height:900}});
 const state={prefs:subscribed?{enabled:true,preferences:{role:'Data Analyst',country:'Israel',city:'Haifa',workModel:'',seniority:'',employmentType:''},frequency_per_week:7}:null,saves:[],events:[]};
 let current=user;
 await ctx.route('https://pzykndfxenwqnpvrbkby.supabase.co/**',async route=>{
  const req=route.request(),url=new URL(req.url());let body=[],status=200;
  if(req.method()==='OPTIONS'){return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}});}
  if(url.pathname==='/auth/v1/user'){if(current)body=current;else{status=401;body={message:'no session'};}}
  else if(url.pathname.endsWith('/job_radar_preferences'))body=state.prefs;
  else if(url.pathname.endsWith('/get_job_radar_workspace'))body={runtimeEnabled:false,jobs:[]};
  else if(url.pathname.endsWith('/save_job_radar_preferences')){const p=req.postDataJSON();state.saves.push(p);state.prefs={enabled:p.p_enabled,preferences:p.p_preferences,frequency_per_week:p.p_frequency};body=null;}
  await route.fulfill({status,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(body)});
 });
 await ctx.addInitScript(()=>{window.__ev=[];window.addEventListener('carvio:product-event',e=>window.__ev.push(e.detail));});
 return {ctx,state,signIn:async u=>{current=u;await ctx.addCookies([cookie(u)]);}};
}
const radarEvents=page=>page.evaluate(()=>window.__ev.filter(e=>/^job_alert_/.test(e.eventName)));
try{for(const language of ['he','en'])for(const width of [390,1280]){
 const he=language==='he';const cta=he?/קבלו משרות חדשות שמתאימות לחיפוש הזה/:/Get new jobs that match this search/;
 const q=he?'מנהל מוצר':'Product Manager';
 const find=`${base}/find?${new URLSearchParams({lang:language,q,country:'Israel',city:'Tel Aviv',searchedAt:'2026-12-12T10:00:00Z'})}`;
 // A. Guest: click, panel, simulated email-link return to the prefilled confirmation, explicit save.
 {const {ctx,state,signIn}=await setup(width);const page=await ctx.newPage();await page.goto(find);
  const button=page.getByRole('button',{name:cta});await button.waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await button.click();await page.locator('[data-radar-results-panel]').waitFor();
  const pending=await page.evaluate(()=>JSON.parse(localStorage.getItem('carvio.job-alerts.pending.v1')));
  assert.equal(pending.role,q);assert.equal(pending.country,'Israel');assert.equal(pending.city,'Tel Aviv');assert.equal(pending.origin,'search_results');assert.equal(pending.guest,true);
  assert.ok(await page.getByRole('button',{name:he?'המשך באמצעות Google':'Continue with Google'}).isVisible());
  if(width===390)await page.screenshot({path:`${out}/guest-panel-${language}-${width}.png`});
  let ev=await radarEvents(page);assert.deepEqual(ev.map(e=>[e.eventName,e.properties.method,e.properties.intent]),[['job_alert_join_clicked','search_results','guest']]);
  assert.equal(state.saves.length,0);
  const created=new Date(Date.now()+5000).toISOString();await signIn(mkUser(created));
  await page.goto(`${base}/?workspace=1&cloud=connected`);
  const banner=page.locator('[data-alert-source="search-results"]:visible').first();await banner.waitFor({timeout:20000});
  assert.ok((await banner.innerText()).includes(q));assert.equal(await page.locator('section[aria-label="Job Radar"]:visible').first().getByLabel(he?'תפקיד':'Role',{exact:true}).inputValue(),q);assert.equal(await page.locator('section[aria-label="Job Radar"]:visible').first().getByLabel(he?'עיר':'City',{exact:true}).inputValue(),'Tel Aviv');
  assert.equal(state.saves.length,0);
  if(width===390)await page.screenshot({path:`${out}/confirm-${language}-${width}.png`});
  await page.locator('section[aria-label="Job Radar"]:visible').first().getByRole('checkbox').check();await page.locator('section[aria-label="Job Radar"]:visible').first().getByRole('button',{name:he?'הפעלה ושמירה':'Enable and save',exact:true}).click();
  await page.waitForFunction(()=>window.__ev.some(e=>e.eventName==='job_alert_consent_saved'));
  assert.equal(state.saves.length,1);assert.equal(state.saves[0].p_preferences.role,q);assert.equal(state.saves[0].p_enabled,true);
  ev=await radarEvents(page);const names=ev.map(e=>e.eventName+':'+e.properties.method+':'+e.properties.intent);
  assert.equal(names.filter(n=>n==='job_alert_signup_completed:search_results:new_account').length,1,names.join());
  assert.equal(names.filter(n=>n.startsWith('job_alert_consent_saved:search_results:new_account')).length,1,names.join());
  assert.equal(await page.evaluate(()=>localStorage.getItem('carvio.job-alerts.pending.v1')),null);
  assert.ok(!JSON.stringify(ev).includes(q)&&!JSON.stringify(ev).includes('fixture@'),'no search text or email in events');
  await ctx.close();}
 // B. Existing signed-in user: no re-search, no signup event, goes straight to confirmation.
 {const {ctx,state}=await setup(width,{user:mkUser('2026-01-01T00:00:00Z')});await ctx.addCookies([cookie(mkUser('2026-01-01T00:00:00Z'))]);const page=await ctx.newPage();await page.goto(find);
  await page.getByRole('button',{name:cta}).click();await page.waitForURL(u=>u.pathname==='/'&&u.searchParams.get('workspace')==='1');
  await page.locator('[data-alert-source="search-results"]:visible').first().waitFor({timeout:20000});
  assert.equal(await page.locator('section[aria-label="Job Radar"]:visible').first().getByLabel(he?'תפקיד':'Role',{exact:true}).inputValue(),q);assert.equal(state.saves.length,0);
  await page.locator('section[aria-label="Job Radar"]:visible').first().getByRole('checkbox').check();await page.locator('section[aria-label="Job Radar"]:visible').first().getByRole('button',{name:he?'הפעלה ושמירה':'Enable and save',exact:true}).click();
  await page.waitForFunction(()=>window.__ev.some(e=>e.eventName==='job_alert_consent_saved'));
  const names=(await radarEvents(page)).map(e=>e.eventName+':'+e.properties.intent);
  assert.ok(names.includes('job_alert_consent_saved:signed_in'),names.join());assert.ok(!names.some(n=>n.startsWith('job_alert_signup_completed')),names.join());assert.equal(state.saves.length,1);
  await ctx.close();}
 // C. Already subscribed: saved settings shown, change only on explicit update, one upsert, no duplicate.
 {const u=mkUser('2026-01-01T00:00:00Z');const {ctx,state}=await setup(width,{subscribed:true,user:u});await ctx.addCookies([cookie(u)]);const page=await ctx.newPage();await page.goto(find);
  await page.getByRole('button',{name:cta}).click();await page.locator('[data-alert-source="search-results"]:visible').first().waitFor({timeout:20000});
  assert.equal(await page.locator('section[aria-label="Job Radar"]:visible').first().getByLabel(he?'תפקיד':'Role',{exact:true}).inputValue(),'Data Analyst');assert.equal(state.saves.length,0);
  if(width===390)await page.screenshot({path:`${out}/subscribed-${language}-${width}.png`});
  await page.locator('section[aria-label="Job Radar"]:visible').first().locator('[data-optin-use-search]').click();assert.equal(await page.locator('section[aria-label="Job Radar"]:visible').first().getByLabel(he?'תפקיד':'Role',{exact:true}).inputValue(),q);assert.equal(state.saves.length,0);
  await page.locator('section[aria-label="Job Radar"]:visible').first().getByRole('checkbox').check();await page.locator('section[aria-label="Job Radar"]:visible').first().getByRole('button',{name:he?'הפעלה ושמירה':'Enable and save',exact:true}).click();
  await page.waitForFunction(()=>window.__ev.some(e=>e.eventName==='job_alert_consent_saved'));assert.equal(state.saves.length,1);assert.equal(state.saves[0].p_preferences.role,q);
  await ctx.close();}
 // D. Cancel before confirmation leaves consent unchanged and drops the pending choice.
 {const {ctx,state,signIn}=await setup(width);const page=await ctx.newPage();await page.goto(find);
  await page.getByRole('button',{name:cta}).click();await page.locator('[data-radar-results-panel]').waitFor();
  await page.getByRole('button',{name:he?'לא עכשיו':'Not now',exact:true}).click();
  assert.equal(await page.evaluate(()=>localStorage.getItem('carvio.job-alerts.pending.v1')),null);assert.equal(await page.locator('[data-radar-results-panel]').count(),0);
  await page.getByRole('button',{name:cta}).click();await signIn(mkUser(new Date(Date.now()+5000).toISOString()));await page.goto(`${base}/?workspace=1&cloud=connected`);
  await page.locator('[data-alert-source="search-results"]:visible').first().waitFor({timeout:20000});await page.locator('section[aria-label="Job Radar"]:visible').first().getByRole('button',{name:he?'סגירה':'Close',exact:true}).click();
  assert.equal(await page.evaluate(()=>localStorage.getItem('carvio.job-alerts.pending.v1')),null);assert.equal(state.saves.length,0);assert.equal(await page.locator('[data-alert-source="search-results"]:visible').first().count(),0);
  await ctx.close();}
 console.log(`PASS ${language} ${width}: guest->panel->simulated return->prefilled explicit confirm; signed-in; subscribed update; cancel`);
}}finally{await browser.close();server.kill();}
