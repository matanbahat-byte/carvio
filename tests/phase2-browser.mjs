import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {createServer} from 'node:http';
import {performance} from 'node:perf_hooks';
const {chromium}=await import(process.env.CARVIO_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.CARVIO_BASE_URL||'http://127.0.0.1:3145',auth='http://127.0.0.1:3146';
assert.equal(new URL(base).hostname,'127.0.0.1');
const out=process.env.CARVIO_ARTIFACT_DIR||'/tmp/carvio-phase2-browser';await mkdir(out,{recursive:true});
const uid='33333333-3333-4333-8333-333333333333',other='44444444-4444-4444-8444-444444444444';
const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const session=id=>{const user={id,email:`${id.slice(0,4)}@example.test`,aud:'authenticated',role:'authenticated',created_at:'2026-01-01',email_confirmed_at:'2026-01-01',app_metadata:{provider:'email'},user_metadata:{},is_anonymous:false};return {access_token:`${enc({alg:'HS256',typ:'JWT'})}.${enc({sub:id,role:'authenticated',aud:'authenticated',exp:Math.floor(Date.now()/1000)+3600})}.fixture`,refresh_token:'loopback-mock',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user};};
const rows=new Map();const fixture=createServer(async(req,res)=>{
 const u=new URL(req.url,auth),m=req.method;let raw='';for await(const c of req)raw+=c;let body;try{body=JSON.parse(raw);}catch{}
 const send=(x,status=200)=>{res.writeHead(status,{'content-type':'application/json','access-control-allow-origin':base,'access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,PATCH,OPTIONS'});res.end(status===204?undefined:JSON.stringify(x));};
 if(m==='OPTIONS')return send(null,204);
 const id=[uid,other].find(id=>req.headers.authorization===`Bearer ${session(id).access_token}`)||[uid,other].find(id=>{try{return JSON.parse(Buffer.from(req.headers.authorization.split('.')[1],'base64url')).sub===id;}catch{return false;}});
 if(u.pathname==='/auth/v1/user')return id?send(session(id).user):send({message:'fixture session missing'},401);
 if(u.pathname==='/rest/v1/user_workspaces'&&id){
   const row=rows.get(id);if(m==='GET')return send(row?[row]:[]);
   const requested=body?.user_id||u.searchParams.get('user_id')?.slice(3);if(requested!==id)return send({message:'fixture mismatch'},403);
   if(m==='PATCH'&&u.searchParams.get('updated_at')!==`eq.${row?.updated_at}`)return send([]);
   rows.set(id,{...row,...body});return send([{updated_at:body.updated_at}],m==='POST'?201:200);
 }
 if(u.pathname.startsWith('/rest/v1/'))return send([]);
 return send({error:'unexpected fixture call'},404);
});await new Promise(r=>fixture.listen(3146,'127.0.0.1',r));
const browser=await chromium.launch({headless:true,...(process.env.CARVIO_CHROMIUM_PATH?{executablePath:process.env.CARVIO_CHROMIUM_PATH}:{})});
const common={serviceWorkers:'allow',reducedMotion:'reduce'};
const errors=[];const test=(p,label)=>p.on('pageerror',e=>errors.push(`${label}: ${e.message}`));
const publicRoutes=async c=>{
 await c.route('**/*',r=>[base,auth].includes(new URL(r.request().url()).origin)?r.continue():r.abort());
 await c.route('**/api/job-availability',r=>{
   const payload=r.request().postDataJSON();assert.deepEqual(Object.keys(payload),['url']);
   return r.fulfill({json:{status:'published',details:{jobDescription:'Responsibilities\nHelp with backend services.\nRequirements\n- Experience with TypeScript\n- Experience with SQL\n- 3 years of experience with testing'}}});
 });
};
const ensureWidth=async p=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`horizontal overflow at ${p.url()}`);
const saveScreen=(p,name)=>p.screenshot({path:`${out}/${name}.png`,style:'nextjs-portal{display:none!important}'});
const listeners=()=>{globalThis.__p2=[];window.addEventListener('carvio:product-event',e=>{if(e.detail?.eventName?.startsWith('phase2_'))globalThis.__p2.push(e.detail);});};
const metadata='Engineering candidate\nExperience\nBuilt TypeScript and SQL workflows for reporting.\nTested APIs with focused regression checks.';
let failures=0;
async function check(label,fn){try{await fn();console.log(JSON.stringify({label,pass:true}));}catch(e){failures++;console.error(JSON.stringify({label,pass:false,error:e.stack||String(e)}));}}
try{
 await check('mobile navigation, search, focus, CV handoff and local match',async()=>{
   const c=await browser.newContext({...common,viewport:{width:390,height:844},locale:'en-US'});await c.addInitScript(listeners);await publicRoutes(c);
   const p=await c.newPage();test(p,'mobile');p.setDefaultTimeout(9000);
   try{
    const started=performance.now();await p.goto(`${base}/?lang=en`);await p.locator('.carvio-welcome').waitFor();
    const dock=p.locator('.phase2-mobile-nav');await dock.waitFor();assert.equal(await dock.locator('button,a').count(),4);
    for(const target of await dock.locator('button,a').all())assert.ok((await target.boundingBox()).height>=44);
    const input=p.locator('.carvio-welcome input[name=q]');await input.fill('Student Position');
    await dock.waitFor({state:'hidden'});await input.press('Enter');await p.locator('[data-find-indexed-job]').first().waitFor();await ensureWidth(p);
    const link=p.locator('[data-find-indexed-job] [data-search-detail-link]').first();const role=(await link.innerText()).trim();await link.click();
    await p.locator('[data-phase2-indexed-tool=cv]').click();
    const editor=p.locator('[data-phase2-cv-context]');await editor.waitFor();
    assert.equal(await editor.getByRole('textbox',{name:'Role',exact:true}).inputValue(),role);
    const company=await editor.getByRole('textbox',{name:'Company',exact:true}).inputValue();assert.ok(company);
    assert.match(await editor.getByRole('textbox',{name:'Job link',exact:true}).inputValue(),/^https:\/\//);
    assert.ok(await editor.getByRole('textbox',{name:'Location',exact:true}).inputValue());
    const requirements=editor.getByRole('textbox',{name:'Job requirements',exact:true});
    await p.waitForFunction(()=>document.querySelector('[data-phase2-cv-context] textarea:last-of-type')?.value||[...document.querySelectorAll('[data-phase2-cv-context] textarea')].some(x=>x.value.includes('TypeScript')));
    assert.match(await requirements.inputValue(),/TypeScript/);
    await requirements.fill('Must have: TypeScript experience and SQL');await requirements.blur();
    await editor.scrollIntoViewIfNeeded();await ensureWidth(p);await saveScreen(p,'phase2-cv-mobile');
    await p.getByText('Or paste the text',{exact:true}).click();await p.locator('#cvs-paste').fill(metadata);
    await p.getByRole('button',{name:'Analyze',exact:true}).click();
    const run=p.locator('[data-context-cv-run]');await run.waitFor();await run.click();
    await p.locator('.cvs-reqs li').first().waitFor();assert.match(await p.locator('.cvs-reqs').innerText(),/TypeScript/);
    assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('carvio.applications.v1')||'[]').length),0,'opening CV must not save an application');
    const events=await p.evaluate(()=>globalThis.__p2);
    for(const name of ['phase2_autofill_used','phase2_tool_started','phase2_tool_completed'])assert.equal(events.filter(e=>e.eventName===name).length,1,`${name}: ${JSON.stringify(events)}`);
    assert.ok(events.every(e=>JSON.stringify(e.properties)==='{}'));
    await p.goBack();await p.locator('[data-phase2-indexed-tool=cv]').waitFor();
    console.log(JSON.stringify({localChromiumCV:true,firstValueMs:Math.round(performance.now()-started)}));
   }finally{await c.close();}
 });
 await check('applied tracking, reminder, interview nudge, status persistence and undo',async()=>{
   const c=await browser.newContext({...common,viewport:{width:1440,height:940}});await c.addInitScript(listeners);await publicRoutes(c);
   const p=await c.newPage();test(p,'tracker');p.setDefaultTimeout(9000);
   try{
    await p.goto(`${base}/find?lang=en&q=Student+Position&country=Israel`);await p.locator('[data-search-detail-link]').first().click();
    const link=p.locator('[data-mark-job-applied]');await link.click();await p.locator('[data-phase2-status-actions]').waitFor();
    if(await p.getByRole('dialog').isVisible())await p.keyboard.press('Escape');
    const banner=p.locator('[data-phase2-status-actions]');
    await banner.getByRole('button',{name:/follow-up reminder/i}).click();
    const reminder=p.getByRole('dialog',{name:'Follow-up reminder'});await reminder.waitFor();assert.equal(await reminder.getByText('Action completed',{exact:true}).count(),0);
    await reminder.locator('input[type=datetime-local]').fill('2026-12-29T10:00');await reminder.getByRole('button',{name:'Schedule next move'}).click();
    await p.waitForFunction(()=>JSON.parse(localStorage.getItem('carvio.applications.v1')||'[]')[0]?.nextStepDue==='2026-12-29T10:00');
    await banner.getByRole('button',{name:'Manage application'}).click();if(await p.getByRole('dialog').isVisible())await p.keyboard.press('Escape');
    await p.locator('select[aria-label^="Status for"]').first().selectOption('Interview');
    await banner.getByRole('button',{name:'Prepare for an interview for free'}).waitFor();
    assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('carvio.applications.v1'))[0].status),'Interview');
    await banner.getByRole('button',{name:'Prepare for an interview for free'}).click();
    await p.getByRole('dialog').filter({hasText:/interview/i}).waitFor();await saveScreen(p,'phase2-interview-desktop');await p.keyboard.press('Escape');
    if(await p.getByRole('dialog').isVisible())await p.keyboard.press('Escape');
    await banner.getByRole('button',{name:'Undo status change'}).click();
    await p.waitForFunction(()=>JSON.parse(localStorage.getItem('carvio.applications.v1'))[0].status==='Applied');
    const events=await p.evaluate(()=>globalThis.__p2.map(e=>e.eventName));assert.equal(events.filter(e=>e==='phase2_follow_up_created').length,1);assert.equal(events.filter(e=>e==='phase2_application_status_updated').length,1);
   }finally{await c.close();}
 });
 await check('private returning data, newer jobs, snooze, continue search and account swap',async()=>{
   const c=await browser.newContext({...common,viewport:{width:390,height:844},locale:'he-IL'});await c.addInitScript(listeners);await publicRoutes(c);
   await c.addCookies([{name:'sb-127-auth-token',value:'base64-'+enc(session(uid)),url:base}]);
   await c.addInitScript(({owner})=>{
     if(localStorage.getItem('fixture-init'))return;localStorage.setItem('fixture-init','1');
     const now=Date.now(); localStorage.setItem('carvio.cloud-local-owner.v1',owner);
     localStorage.setItem('carvio.profile.v1',JSON.stringify({name:'נועה בדיקה'}));
     localStorage.setItem('carvio.account-journey.v1:'+owner,JSON.stringify({latestVisit:now-86_400_000,previousVisit:0,activities:[{kind:'search',at:now-86_400_000,search:{q:'Product Manager',country:'Israel',city:'Tel Aviv',language:'he',posted:'',show:3}}],seenJobs:[],hiddenJobs:[],snoozed:{}}));
     localStorage.setItem('carvio.applications.v1',JSON.stringify([{id:'fixture-interview',role:'תפקיד בדיקה',company:'חברה לדוגמה',status:'Interview',eventType:'Interview',eventDateTime:new Date(now+86_400_000).toISOString(),appliedDate:new Date(now-172_800_000).toISOString().slice(0,10)},{id:'fixture-saved',role:'Product Manager',company:'Saved Fixture',status:'Considering',capturedAt:new Date(now-86_400_000).toISOString()}]));
   },{owner:uid});
   await c.route('**/api/israel-jobs/returning',r=>{const data=r.request().postDataJSON();assert.deepEqual(Object.keys(data).sort(),['exclude','search','since']);assert.equal(data.search.q,'Product Manager');return r.fulfill({json:{available:true,count:1,jobs:[{id:'greenhouse:fixture:123',company:'Synthetic Employer',title:'Product Manager',location:'Tel Aviv'}]}});});
   const p=await c.newPage();test(p,'returning');p.setDefaultTimeout(9000);
   try{
    await p.goto(`${base}/?workspace=1&lang=he`);const card=p.locator('[data-phase2-returning]');await card.waitFor();assert.match(await card.innerText(),/נועה/);await ensureWidth(p);
    const first=card.locator('[data-phase2-recommend=interview]');await first.waitFor();
    await first.locator('..').getByRole('button',{name:/דחייה ליום אחד/}).click();await first.waitFor({state:'hidden'});
    await card.getByRole('button',{name:'משרות חדשות',exact:true}).click();await card.getByText('Synthetic Employer').waitFor();
    await card.scrollIntoViewIfNeeded();await saveScreen(p,'phase2-returning-he-mobile');
    const events=await p.evaluate(()=>globalThis.__p2);assert.equal(events.filter(e=>e.eventName==='phase2_returning_user_home_viewed').length,1);
    await card.locator('[data-phase2-continue=search]').click();await p.waitForURL(u=>u.pathname==='/find'&&u.searchParams.get('q')==='Product Manager');await p.goBack();await first.waitFor({state:'hidden'});
    await c.addCookies([{name:'sb-127-auth-token',value:'base64-'+enc(session(other)),url:base}]);await p.reload();
    await p.getByRole('heading',{name:'סביבת העבודה המקומית נעולה'}).waitFor();assert.doesNotMatch(await p.locator('body').innerText(),/נועה|חברה לדוגמה|Synthetic Employer/);
   }finally{await c.close();}
 });
 await check('empty registered return has no fabricated counts',async()=>{
   const c=await browser.newContext({...common,viewport:{width:1440,height:940}});await publicRoutes(c);
   await c.addCookies([{name:'sb-127-auth-token',value:'base64-'+enc(session(other)),url:base}]);
   await c.addInitScript(({owner})=>localStorage.setItem('carvio.account-journey.v1:'+owner,JSON.stringify({latestVisit:Date.now()-24*3600_000,activities:[],seenJobs:[],hiddenJobs:[],snoozed:{}})),{owner:other});
   const p=await c.newPage();p.setDefaultTimeout(9000);try{await p.goto(`${base}/?workspace=1&lang=en`);const card=p.locator('[data-phase2-returning]');await card.getByText(/Nothing to pick up/).waitFor();assert.doesNotMatch(await card.innerText(),/jobs were added|last seven days/);await saveScreen(p,'phase2-empty-en-desktop');}finally{await c.close();}
 });
 assert.deepEqual(errors,[]);
}finally{await browser.close();await new Promise(resolve=>fixture.close(resolve));}
if(failures)process.exitCode=1;
