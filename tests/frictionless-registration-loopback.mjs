import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdir} from 'node:fs/promises';
const {chromium}=await import(process.env.CARVIO_PLAYWRIGHT_MODULE||'playwright');
let launch={headless:true};if(process.env.CARVIO_CHROMIUM_PACKAGE){const {default:c}=await import(process.env.CARVIO_CHROMIUM_PACKAGE);launch={...launch,args:c.args,executablePath:await c.executablePath()};}
// Loopback-only. Build and start the app with NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:3132 and a synthetic anon value, then run this test. No external identity or mail traffic.
const base='http://localhost:3131', backend='http://127.0.0.1:3132';
const out=process.env.CARVIO_ARTIFACT_DIR||'artifacts/frictionless-registration'; await mkdir(out,{recursive:true});
const id='27727727-7277-4277-8277-277277277277', email='carvio-qa-277@example.test';
const user={id,email,aud:'authenticated',role:'authenticated',email_confirmed_at:new Date().toISOString(),created_at:new Date().toISOString(),app_metadata:{provider:'email'},user_metadata:{},is_anonymous:false};
const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const access_token=enc({alg:'HS256',typ:'JWT'})+'.'+enc({sub:id,role:'authenticated',aud:'authenticated',exp:Math.floor(Date.now()/1000)+3600})+'.isolated-test-fixture';
const session={access_token,refresh_token:'loopback-fixture-refresh',expires_in:3600,token_type:'bearer',user};
let otp, exchange, row, writes=0, unexpected=[], tracks=[];
const server=createServer(async (req,res)=>{
 const u=new URL(req.url,backend), m=req.method; let raw='';for await (const c of req)raw+=c;let body;try{body=JSON.parse(raw);}catch{}
 const headers={'content-type':'application/json','access-control-allow-origin':base,'access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,PATCH,OPTIONS','access-control-expose-headers':'content-range'};
 const send=(x,status=200)=>{tracks.push([m,u.pathname,status]);res.writeHead(status,headers);res.end(status===204?undefined:JSON.stringify(x));};
 if(m==='OPTIONS')return send(null,204);
 if(u.pathname==='/auth/v1/otp'){otp={body,url:u};return send({});}
 if(u.pathname==='/auth/v1/token' && u.searchParams.get('grant_type')==='pkce'){
  exchange=body;
  if(body?.auth_code!=='local-callback-code'||typeof body?.code_verifier!=='string'||!body.code_verifier.length)return send({message:'fixture rejected callback'},400);
  return send(session);
 }
 if(u.pathname==='/auth/v1/user')return req.headers.authorization===`Bearer ${access_token}`?send(user):send({message:'no session'},401);
 if(u.pathname==='/rest/v1/user_workspaces'){
  if(req.headers.authorization!==`Bearer ${access_token}`)return send({message:'fixture account required'},401);
  if(m==='GET')return send(row?[u.searchParams.get('select')==='updated_at'?{updated_at:row.updated_at}:row]:[]);
  if(m==='POST'||m==='PATCH'){
   if((body.user_id??u.searchParams.get('user_id')?.slice(3))!==id)return send({message:'fixture ownership'},403);
   if(m==='POST'&&row)return send({code:'23505',message:'fixture duplicate'},409);
   row={...row,...body};writes++;return send([{updated_at:row.updated_at}],m==='POST'?201:200);
  }
 }
 if(u.pathname.startsWith('/rest/v1/'))return send([]);
 unexpected.push([m,u.pathname]);return send({message:'fixture unexpected endpoint'},404);
});await new Promise(r=>server.listen(3132,'127.0.0.1',r));
let browser;
try {
 browser=await chromium.launch(launch);
 for(const [lang,width,existing] of [['he',360,false],['en',390,false],['en',1280,true]]) {
  otp=exchange=row=undefined;writes=0;const h=lang==='he'; const role=h?'משרת סטודנט':'Student';const T=(he,en)=>h?he:en;
  const ctx=await browser.newContext({viewport:{width,height:width>1000?900:844},serviceWorkers:'block'});
  await ctx.route('**/*',r=>[base,backend].includes(new URL(r.request().url()).origin)?r.continue():r.abort());
  const p=await ctx.newPage();p.on("pageerror", e=>console.log("PAGEERROR",e.message));p.setDefaultTimeout(35000);const records=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('carvio.applications.v1')||'[]'));
  const homeStarted=performance.now();await p.goto(`${base}/?lang=${lang}`,{timeout:65000,waitUntil:"domcontentloaded"});const home=p.locator('[data-landing-public-search]');await home.waitFor().catch(async error=>{console.log((await p.locator("body").innerText()).slice(0,650));console.log(await p.locator("script[src]").evaluateAll(els=>els.slice(0,3).map(el=>el.src)));await p.screenshot({path:`${out}/candidate-diagnostic.png`});throw error;});await p.screenshot({path:`${out}/candidate-${lang}-${width}-home.png`});
  await home.locator('input[name=q]').fill(role); await home.locator('input[name=city]').fill('Tel Aviv'); const submit=performance.now(); await home.locator('button[type=submit]').click();
  const result=p.locator('[data-find-indexed-job]').first();await result.waitFor();const firstMs=Math.round(performance.now()-homeStarted), submitMs=Math.round(performance.now()-submit);const title=await result.locator('a').innerText(); const resultUrl=p.url();
  const useDetail=width===360||existing;
  if(useDetail){await result.locator('a').click();await p.getByRole('heading',{name:title,exact:true}).waitFor();}
  const searchOrDetail=p.url();const save=(useDetail?p:result).locator('[data-save-indexed-job]').first();await save.click();const dlg=p.locator('[data-indexed-save-prompt]');await dlg.waitFor().catch(async e=>{console.log("prompt debug",p.url(),await save.getAttribute("disabled"),await p.locator("dialog").count(),(await p.locator("body").innerText()).slice(0,950));throw e;});assert.equal((await records()).length,0);assert.equal(writes,0);await p.screenshot({path:`${out}/candidate-${lang}-${width}-prompt.png`});
  await p.keyboard.press('Escape');await dlg.waitFor({state:'hidden'});assert.equal(p.url(),searchOrDetail);assert.equal((await records()).length,0);await save.evaluate(el=>new Promise((done,reject)=>{const start=Date.now();const check=()=>el===document.activeElement?done(true):Date.now()-start>1500?reject(new Error("Focus was not restored")):requestAnimationFrame(check);check();}));
  await save.click();await dlg.waitFor();await dlg.getByRole('button',{name:/או קישור כניסה במייל|email link/i}).click();await dlg.locator('input[type=email]').fill(email);await dlg.getByRole('button',{name:T('שליחת קישור','Send link'),exact:true}).click();
  await dlg.getByText(/בדקו את תיבת הדואר|Check your inbox/i).waitFor();assert.equal(otp.body.email,email);assert.ok(otp.body.code_challenge);
  const u=new URL(otp.url.searchParams.get('redirect_to'));assert.equal(u.pathname,'/auth/callback');const flow=u.searchParams.get('save');assert.match(flow,/^[a-f\d]{32}$/);assert.equal(u.searchParams.size,1);
  const marker=await p.evaluate(()=>JSON.parse(localStorage.getItem('carvio.indexed-save-intent.v1')||'null'));assert.equal(marker.flow,flow);assert.equal(marker.language,lang);assert.equal(marker.city,'Tel Aviv');assert.equal(marker.q,role);assert.equal(writes,0);
  // A fabricated return with no authenticated session cannot commit the action.
  const probe=await ctx.newPage();await probe.goto(`${base}/?workspace=1&resumeSave=${flow}`);await probe.locator('[data-indexed-save-return]').waitFor();assert.equal(await probe.locator('[data-first-use-saved]').count(),0);await probe.close();assert.equal(writes,0);
  const callback=await ctx.newPage();u.searchParams.set('code','local-callback-code');await callback.goto(u.toString());assert.ok(exchange?.code_verifier);const saved=callback.locator('[data-first-use-saved]');await saved.waitFor().catch(async e=>{console.log("callback debug",callback.url(),tracks, await callback.locator("[data-indexed-save-return]").allTextContents(), (await callback.locator("body").innerText()).split("\n").filter(l=>/Sync|סנכר|הגישה/.test(l)).slice(0,15),await callback.evaluate(()=>({owner:!!localStorage.getItem("carvio.cloud-local-owner.v1"),appCount:JSON.parse(localStorage.getItem("carvio.applications.v1")||"[]").length})));throw e;});assert.ok((await saved.innerText()).includes(title));assert.equal(await callback.getByRole('dialog').count(),0);
  const rows=()=>callback.evaluate(()=>JSON.parse(localStorage.getItem('carvio.applications.v1')||'[]'));const after=await rows();assert.equal(after.length,1);assert.equal(after[0].role,title);assert.equal(after[0].status,'Considering');assert.match(after[0].jobUrl,/^https:\/\//);assert.ok(after[0].nextStepDue);assert.equal(await callback.evaluate(()=>localStorage.getItem('carvio.indexed-save-intent.v1')),null);
  for(let i=0;!row?.workspace_data?.applications?.some(a=>a.id===after[0].id)&&i<60;i++)await new Promise(r=>setTimeout(r,100));assert.equal(row?.workspace_data?.applications?.length,1);assert.equal(row.workspace_data.applications[0].id,after[0].id);assert.equal(row.workspace_data.searchProfile.role,role);assert.equal(row.workspace_data.searchProfile.location,'Tel Aviv');
  await callback.screenshot({path:`${out}/candidate-${lang}-${width}-completed.png`});
  await callback.goto(resultUrl);await callback.locator('[data-find-indexed-job]').first().locator('[data-save-indexed-job]').click();await callback.locator('[data-first-use-saved]').waitFor();assert.deepEqual((await rows()).map(x=>x.id),[after[0].id]);
  await callback.reload();await callback.locator('.home-search-first-form').waitFor();assert.deepEqual((await rows()).map(x=>x.id),[after[0].id]);
  console.log(JSON.stringify({lang,width,path:useDetail?'detail':'result',title,firstMs,submitMs,noAnonymousSave:true,cancelStayed:true,noAnonymousReturn:true,pkceCallback:true,cloudFixtureStore:true,noDuplicate:true,sameRecordAfterReload:true}));await ctx.close();
 }
 for(const lang of ['he','en']) {
  otp=exchange=row=undefined; writes=0;
  const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  await ctx.route('**/*',r=>[base,backend].includes(new URL(r.request().url()).origin)?r.continue():r.abort());
  const p=await ctx.newPage();const role=lang==='he'?'תפקיד בדיקה ידני':'Manual fixture role', company='Fictional Fixture Company';const T=(he,en)=>lang==='he'?he:en;
  const nav=`${base}/find?lang=${lang}&q=No+test+matches&country=Israel&city=Haifa`;
  const fill=async()=>{await p.goto(nav);await p.locator('#track-job > summary').click();await p.locator('#public-track-role').fill(role);await p.locator('#public-track-company').fill(company);await p.locator('[data-track-status=Applied]').click();};
  await fill();const submit=p.locator('[data-public-job-track] button[type=submit]');
  assert.equal(await p.locator('[data-indexed-save-prompt]').count(),0);await submit.click();const dlg=p.locator('[data-indexed-save-prompt]');await dlg.waitFor();assert.match(await dlg.innerText(),new RegExp(company));await p.screenshot({path:`${out}/manual-${lang}-prompt.png`});
  await p.keyboard.press('Escape');await dlg.waitFor({state:'hidden'});assert.equal(await p.locator('#public-track-role').inputValue(),role);assert.equal(await p.locator('#public-track-company').inputValue(),company);assert.equal(writes,0);
  await submit.click();await dlg.getByRole('button',{name:/או קישור כניסה במייל|email link/i}).click();await dlg.locator('input[type=email]').fill(email);await dlg.getByRole('button',{name:T('שליחת קישור','Send link'),exact:true}).click();await dlg.getByText(/בדקו את תיבת הדואר|Check your inbox/i).waitFor();
  const target=new URL(otp.url.searchParams.get('redirect_to'));const flow=target.searchParams.get('save');assert.equal(target.searchParams.size,1);assert.match(flow,/^[a-f0-9]{32}$/);
  const pending=await p.evaluate(()=>JSON.parse(localStorage.getItem('carvio.manual-save-intent.v1')));assert.equal(pending.role,role);assert.equal(pending.company,company);assert.equal(pending.status,'Applied');assert.equal(writes,0);
  const callback=await ctx.newPage();target.searchParams.set('code','local-callback-code');await callback.goto(target.toString());await callback.locator('[data-first-use-saved]').waitFor(); const after=await callback.evaluate(()=>JSON.parse(localStorage.getItem('carvio.applications.v1')||'[]'));assert.equal(after.length,1);assert.equal(after[0].role,role);assert.equal(after[0].company,company);assert.equal(after[0].status,'Applied');
  for(let i=0;!row?.workspace_data?.applications?.some(a=>a.id===after[0].id)&&i<60;i++)await new Promise(r=>setTimeout(r,100));assert.equal(row?.workspace_data?.applications?.length,1);assert.equal(row.workspace_data.applications[0].id,after[0].id);assert.equal(await callback.evaluate(()=>localStorage.getItem('carvio.manual-save-intent.v1')),null);
  await callback.screenshot({path:`${out}/manual-${lang}-completed.png`});
  await callback.getByRole('button',{name:T('לפתיחת המועמדות','Open my application'),exact:true}).click();
  const opened=callback.getByRole('dialog',{name:T('סביבת המועמדות','Application workspace')});await opened.waitFor();assert.ok((await opened.innerText()).includes(role));assert.ok((await opened.innerText()).includes(company));
  await fill();await submit.click();await p.locator('[data-first-use-saved]').waitFor();assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('carvio.applications.v1')||'[]').map(a=>a.id)),[after[0].id]);
  console.log(JSON.stringify({lang,width:390,path:'manual',promptAfterSaveOnly:true,cancelPreservedFields:true,callbackPreservedFields:true,cloudFixtureStore:true,noDuplicate:true}));await ctx.close();
 }
 assert.deepEqual(unexpected,[]);
}finally{await browser?.close();server.close();}
