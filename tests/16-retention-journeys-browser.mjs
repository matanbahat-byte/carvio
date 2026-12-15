// Retention journeys on mobile, he and en. Fictional mocked account and history; no real accounts, no mail.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const pw=await import(process.env.CARVIO_PLAYWRIGHT_MODULE||'playwright');const chromium=pw.chromium||pw.default.chromium;
let launch={headless:true,args:['--no-sandbox']};
if(process.env.CARVIO_CHROMIUM_PATH)launch.executablePath=process.env.CARVIO_CHROMIUM_PATH;
if(process.env.CARVIO_CHROMIUM_PACKAGE){const {default:c}=await import(process.env.CARVIO_CHROMIUM_PACKAGE);launch={headless:true,args:c.args,executablePath:await c.executablePath()};}
const base=process.env.CARVIO_BASE_URL||'http://127.0.0.1:3120';
const out=process.env.RETENTION_QA_OUTPUT||'/tmp/carvio-retention-qa';await mkdir(out,{recursive:true});
const uid='11111111-1111-4111-8111-111111111111';
const user={id:uid,email:'fixture@example.test',email_confirmed_at:'2026-11-01T00:00:00Z',is_anonymous:false,app_metadata:{provider:'email'},user_metadata:{},aud:'authenticated',role:'authenticated'};
const SUPA='https://pzykndfxenwqnpvrbkby.supabase.co/**';
const browser=await chromium.launch(launch);
async function newCtx(lang,signedIn,{running=false,prefs=null}={}){
 const ctx=await browser.newContext({viewport:{width:390,height:800},isMobile:true,hasTouch:true,deviceScaleFactor:2,serviceWorkers:'block'});
 const state={saves:[],prefs};
 await ctx.addInitScript(l=>{try{localStorage.setItem('carvio.language.v1',JSON.stringify(l));}catch{}},lang);
 await ctx.route('**/api/job-availability',r=>r.fulfill({json:{status:'published',reason:'listed',checkedAt:new Date().toISOString(),details:{role:'QA role',company:'QA company',location:'Tel Aviv',jobDescription:'Requirements\nSQL',descriptionStatus:'available'}}}));
 const sign=async()=>{const token='eyJhbGciOiJIUzI1NiJ9.'+Buffer.from(JSON.stringify({sub:uid,exp:4102444800,role:'authenticated'})).toString('base64url')+'.fixture';
  await ctx.addCookies([{name:'sb-pzykndfxenwqnpvrbkby-auth-token',value:'base64-'+Buffer.from(JSON.stringify({access_token:token,refresh_token:'fixture',expires_at:4102444800,expires_in:3600,token_type:'bearer',user})).toString('base64url'),url:base}]);};
 if(signedIn)await sign();
 await ctx.route(SUPA,async route=>{
  const req=route.request(),url=new URL(req.url());let body=[];
  if(url.pathname==='/auth/v1/user')body=user;
  else if(url.pathname.endsWith('/job_radar_preferences'))body=state.prefs;
  else if(url.pathname.endsWith('/get_job_radar_workspace'))body={runtimeEnabled:running,jobs:[]};
  else if(url.pathname.endsWith('/save_job_radar_preferences')){const p=req.postDataJSON();state.saves.push(p);state.prefs=p.p_enabled?{enabled:true,preferences:p.p_preferences,frequency_per_week:p.p_frequency}:{...state.prefs,enabled:false};body=null;}
  await route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(body)});
 });
 return {ctx,state,sign};
}
const T=(lang,he,en)=>lang==='he'?he:en;
const searchUrl=lang=>`${base}/find?${new URLSearchParams({lang,q:'Recruitment Manager',country:'Israel',city:'Tel Aviv',searchedAt:'2026-12-05T09:00:00Z'})}`;
try{
 for(const lang of ['he','en']){
  const heading=T(lang,'רוצים לקבל משרות חדשות שמתאימות לחיפוש הזה?','Want new jobs that match this search?');
  const yes=T(lang,'כן, אשמח לקבל משרות מתאימות','Yes, I\'d like matching jobs');
  // Journey 1a: signed in, sending not running for this account -> honest pilot state.
  for(const running of [false,true]){
   const {ctx,state}=await newCtx(lang,true,{running});const page=await ctx.newPage();
   await page.goto(searchUrl(lang));
   await page.getByRole('heading',{name:heading,exact:true}).waitFor({timeout:20000});
   const prefs=await page.locator('[data-alert-offer-prefs]').innerText();assert.ok(prefs.includes('Recruitment Manager')&&prefs.includes('Tel Aviv'),'offer prefilled from the search: '+prefs);
   await page.locator('#search-sources').waitFor();// results stay one tap away
   assert.equal(await page.locator('[data-alert-pilot-note]').count(),1);
   if(!running)await page.screenshot({path:`${out}/offer-${lang}.png`});
   await page.getByRole('button',{name:yes,exact:true}).click();
   const expected=running?T(lang,'ההתראות הופעלו.','Alerts are on.'):T(lang,'ההעדפות נשמרו והאישור שלך התקבל.','Your preferences are saved and your confirmation is recorded.');
   await page.getByRole('status').filter({hasText:expected}).waitFor({timeout:10000}).catch(async e=>{console.log(await page.locator('section[aria-label="Job Radar"]').innerText());throw e;});
   assert.equal(state.saves.length,1);assert.equal(state.saves[0].p_enabled,true);assert.equal(state.saves[0].p_preferences.role,'Recruitment Manager');assert.equal(state.saves[0].p_preferences.city,'Tel Aviv');assert.equal(state.saves[0].p_frequency,3);assert.equal(state.saves[0].p_consent_version,'job-radar-v1');
   const text=await page.locator('section[aria-label="Job Radar"]').innerText();
   if(!running)assert.ok(text.includes(T(lang,'עוד לא יישלח מייל','no email will be sent yet')),'pilot state shown');
   else assert.ok(!text.includes(T(lang,'עוד לא יישלח מייל','no email will be sent yet')));
   await page.getByRole('button',{name:T(lang,'ניהול התראות','Manage alerts'),exact:true}).waitFor();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.screenshot({path:`${out}/confirmed-${running?'running':'pilot'}-${lang}.png`});
   await ctx.close();
  }
  // Journey 1b: guest says yes, signs in, comes back to confirm.
  {
   const {ctx,state,sign}=await newCtx(lang,false);const page=await ctx.newPage();
   await page.goto(searchUrl(lang));await page.getByRole('heading',{name:heading,exact:true}).waitFor({timeout:20000});
   await page.getByRole('button',{name:yes,exact:true}).click();
   await page.getByRole('status').filter({hasText:T(lang,'שמרנו את הבחירה במכשיר הזה','We saved your choice on this device')}).waitFor();
   assert.equal(state.saves.length,0,'a guest saves nothing remotely');
   const pending=await page.evaluate(()=>JSON.parse(localStorage.getItem('carvio.job-alerts.pending.v1')));assert.equal(pending.role,'Recruitment Manager');assert.equal(pending.city,'Tel Aviv');assert.equal(pending.frequency,3);
   await page.screenshot({path:`${out}/guest-signin-${lang}.png`});
   await sign();
   await page.goto(`${base}/?workspace=1&findLang=${lang}`);
   const role=page.locator('section[aria-label="Job Radar"]').getByLabel(T(lang,'תפקיד','Role'),{exact:true});await role.waitFor({timeout:20000});
   assert.equal(await role.inputValue(),'Recruitment Manager');
   assert.equal(await page.getByRole('checkbox').isChecked(),false,'consent is never pre-ticked');
   await page.getByRole('checkbox').check();
   await page.getByRole('button',{name:T(lang,'הפעלה ושמירה','Enable and save'),exact:true}).click();
   await page.getByRole('status').filter({hasText:T(lang,'עוד לא יישלח מייל','no email will be sent yet')}).first().waitFor({timeout:10000});
   assert.equal(state.saves.length,1);assert.equal(state.saves[0].p_frequency,3);assert.equal(state.saves[0].p_preferences.role,'Recruitment Manager');
   await page.screenshot({path:`${out}/guest-confirmed-${lang}.png`});await ctx.close();
  }
  // Journey 1c: user who already turned alerts on sees management, not another offer.
  {
   const {ctx}=await newCtx(lang,true,{prefs:{enabled:true,preferences:{role:'Recruitment Manager',country:'Israel',city:'Tel Aviv',workModel:'',seniority:'',employmentType:''},frequency_per_week:3}});const page=await ctx.newPage();
   await page.goto(searchUrl(lang));await page.getByRole('button',{name:T(lang,'ניהול התראות','Manage alerts'),exact:true}).waitFor({timeout:20000});
   assert.equal(await page.getByRole('heading',{name:heading,exact:true}).count(),0);await ctx.close();
  }
  // Journey 2: add an application, set a next step, leave and come back, open it from home, update the action.
  {
   const {ctx}=await newCtx(lang,false);let page=await ctx.newPage();
   await page.goto(`${base}/find?lang=${lang}&q=Engineer&country=Israel`);
   await page.locator('#track-job > summary').click();await page.locator('#public-track-role').fill('Product Manager');await page.locator('#public-track-company').fill('Acme');
   await page.waitForFunction(()=>{const b=document.querySelector('form[data-public-job-track] button[type=submit]');return b&&!b.disabled;});
   await page.locator('form[data-public-job-track] button[type=submit]').click();await page.getByTestId('capture-saved-status').waitFor();
   await page.close();page=await ctx.newPage();await page.goto(`${base}/`);// leave and come back as a new visit
   const area=page.locator('[data-next-step-area]');await area.waitFor({timeout:20000});
   assert.ok((await area.innerText()).includes('Acme'));
   await page.screenshot({path:`${out}/home-next-step-${lang}.png`});
   await area.locator('.next-step-item').first().click();
   const dialog=page.getByRole('dialog',{name:T(lang,'סביבת המועמדות','Application workspace')});await dialog.waitFor();assert.ok((await dialog.innerText()).includes('Product Manager'));
   await dialog.getByRole('button',{name:T(lang,'סימון כבוצע','Mark done'),exact:true}).click();
   await page.getByRole('textbox',{name:T(lang,'או כתבו פעולה משלכם','Or write your own')}).fill('Send follow-up');
   const tomorrow=new Date(Date.now()+2*86400000);const pad=n=>String(n).padStart(2,'0');
   await page.getByLabel(T(lang,'מתי ממשיכים?','When will you continue?')).fill(`${tomorrow.getFullYear()}-${pad(tomorrow.getMonth()+1)}-${pad(tomorrow.getDate())}T10:00`);
   await page.getByRole('button',{name:T(lang,'קביעת הפעולה הבאה','Schedule next move')}).click();
   const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem('carvio.applications.v1'))[0]);assert.equal(stored.nextStep,'Send follow-up');
   await page.goto(`${base}/`);await area.waitFor();assert.ok((await area.innerText()).includes('Send follow-up'));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.screenshot({path:`${out}/home-next-step-updated-${lang}.png`});await ctx.close();
  }
  // Sample applications board: new visitor, then returning user.
  {
   const {ctx}=await newCtx(lang,false);let page=await ctx.newPage();
   await page.goto(`${base}/`);
   const section=page.locator('.sample-board-section');await section.waitFor({timeout:20000});await section.scrollIntoViewIfNeeded();
   assert.equal(await section.getByText(T(lang,'לוח לדוגמה','Sample board'),{exact:true}).count(),1,'sample tag appears once');
   assert.equal(await section.locator('[data-sample-row]').count(),3,'three sample rows, all shown');
   assert.equal(await section.locator('[data-sample-cta="mine"]').count(),0,'new visitor has no my-applications shortcut');
   const geo=await page.evaluate(()=>{const s=document.querySelector('[data-sample-board-scroll]');const sb=s.getBoundingClientRect();return {fits:s.scrollHeight<=s.clientHeight+2,rows:[...document.querySelectorAll('[data-sample-row]')].map(r=>{const b=r.getBoundingClientRect();return {top:b.top-sb.top,bottom:b.bottom-sb.top};}),h:sb.height};});
   assert.ok(geo.fits&&geo.rows.every(r=>r.top>=-1&&r.bottom<=geo.h+1),'three full rows visible, no inner scroll: '+JSON.stringify(geo));
   assert.equal(await section.locator('[data-sample-fade]').count()+await section.locator('[data-sample-hint]').count(),0,'no scroll hint needed');
   await page.screenshot({path:`${out}/sample-board-start-${lang}.png`});
   // English role titles stay left-to-right inside the Hebrew page.
   assert.equal(await section.locator('[data-sample-row="people"] strong').evaluate(el=>getComputedStyle(el.querySelector('bdi')).unicodeBidi!==undefined&&el.getAttribute('dir')),'auto');
   await section.locator('[data-sample-row="people"] button').click();
   assert.ok((await section.locator('.sample-row-help').innerText()).length>10);
   await section.locator('[data-sample-row="people"] button').click();
   await page.screenshot({path:`${out}/sample-board-end-${lang}.png`});
   // Page scroll still works after the board reaches its end (no scroll trap).
   const y0=await page.evaluate(()=>scrollY);await page.mouse.move(200,300);await page.mouse.wheel(0,400);await page.waitForTimeout(300);assert.ok(await page.evaluate(()=>scrollY)!==y0||await page.evaluate(()=>scrollY+innerHeight>=document.documentElement.scrollHeight-2));
   await section.locator('[data-sample-cta="add"]').click();
   await page.getByRole('dialog').first().waitFor({timeout:10000});
   assert.equal(await page.locator('.sample-board-section').count(),0,'sample data lives only on the landing component');
   assert.equal(await page.evaluate(()=>(localStorage.getItem('carvio.applications.v1')||'[]')),'[]');
   await ctx.close();
   const r=await newCtx(lang,false);page=await r.ctx.newPage();
   await page.goto(`${base}/find?lang=${lang}&q=Engineer&country=Israel`);
   await page.locator('#track-job > summary').click();await page.locator('#public-track-role').fill('Product Manager');await page.locator('#public-track-company').fill('Acme');
   await page.waitForFunction(()=>{const b=document.querySelector('form[data-public-job-track] button[type=submit]');return b&&!b.disabled;});
   await page.locator('form[data-public-job-track] button[type=submit]').click();await page.getByTestId('capture-saved-status').waitFor();
   await page.close();page=await r.ctx.newPage();await page.goto(`${base}/`);
   const mine=page.locator('.sample-board-section [data-real-row]').first();await mine.waitFor({timeout:20000});await mine.scrollIntoViewIfNeeded();
   assert.equal(await page.locator('.sample-board-section [data-real-row]').count(),1,'saved application is a real row in the applications card');
   assert.ok((await page.locator('.sample-board-section').innerText()).includes('Acme'));
   assert.equal(await page.locator('[data-sample-row]').count(),0,'no sample rows once there is a saved application');
   assert.equal(await page.locator('.sample-board-section').count(),1,'one board only, no repeated section');
   await page.screenshot({path:`${out}/sample-board-returning-${lang}.png`});
   await mine.click();await page.locator('.applications-focus-strip, .application-focus-card, [data-application-card]').first().waitFor({timeout:10000}).catch(()=>{});
   assert.ok((await page.locator('body').innerText()).includes('Acme'));
   await r.ctx.close();
  }
  // Empty board, board without scheduled steps, interview shortcut.
  {
   const {ctx}=await newCtx(lang,false);const page=await ctx.newPage();
   await page.goto(`${base}/?workspace=1`);await page.locator('[data-next-step-area="empty"]').waitFor({timeout:20000});
   assert.ok((await page.locator('[data-next-step-area="empty"]').innerText()).includes(T(lang,'הוספה למעקב','Add to tracking')));
   await page.screenshot({path:`${out}/empty-board-${lang}.png`});
   const seed=extra=>page.evaluate(x=>{const base=JSON.parse(localStorage.getItem('carvio.applications.v1')||'[]');localStorage.setItem('carvio.applications.v1',JSON.stringify(x));},extra);
   // Reuse a real saved record as the template so every required field exists.
   await page.goto(`${base}/find?lang=${lang}&q=Engineer&country=Israel`);
   await page.locator('#track-job > summary').click();await page.locator('#public-track-role').fill('Designer');await page.locator('#public-track-company').fill('Beta');
   await page.waitForFunction(()=>{const b=document.querySelector('form[data-public-job-track] button[type=submit]');return b&&!b.disabled;});
   await page.locator('form[data-public-job-track] button[type=submit]').click();await page.getByTestId('capture-saved-status').waitFor();
   await page.evaluate(()=>{const a=JSON.parse(localStorage.getItem('carvio.applications.v1'));a[0].nextStep='';a[0].nextStepDue='';a[0].eventDateTime='';localStorage.setItem('carvio.applications.v1',JSON.stringify(a));});
   await page.goto(`${base}/`);const area=page.locator('[data-next-step-area="unscheduled"]');await area.waitFor({timeout:20000});
   await page.screenshot({path:`${out}/unscheduled-${lang}.png`});
   await area.locator('.next-step-item').first().click();await page.getByRole('dialog',{name:T(lang,'סביבת המועמדות','Application workspace')}).waitFor();
   await page.evaluate(()=>{const a=JSON.parse(localStorage.getItem('carvio.applications.v1'));a[0].status='Interview';a[0].eventType='Interview';a[0].eventDateTime=new Date(Date.now()+3*86400000).toISOString().slice(0,16);localStorage.setItem('carvio.applications.v1',JSON.stringify(a));});
   await page.goto(`${base}/`);const interview=page.locator('[data-next-step-kind="event"]');await interview.waitFor({timeout:20000});
   await page.screenshot({path:`${out}/interview-${lang}.png`});
   await interview.getByRole('button',{name:T(lang,'הכנה לראיון','Prepare for interview'),exact:true}).click();
   const d=page.getByRole('dialog',{name:T(lang,'מרכז הכנה לראיון','Interview preparation workspace')});await d.waitFor();assert.ok((await d.innerText()).includes('Designer'));
   await ctx.close();
  }
  console.log(`PASS ${lang}: offer prefilled, pilot vs running state, guest sign-in return, managed state, next-step add/update/open, empty and unscheduled boards, interview shortcut`);
 }
}finally{await browser.close();}
