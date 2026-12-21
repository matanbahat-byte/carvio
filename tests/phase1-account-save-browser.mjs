import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdir} from 'node:fs/promises';
const {chromium}=await import(process.env.CARVIO_PLAYWRIGHT_MODULE||'playwright');
const base=process.env.CARVIO_BASE_URL||'http://127.0.0.1:3145',auth='http://127.0.0.1:3146';
assert.equal(new URL(base).hostname,'127.0.0.1','Fixture must call loopback only');
const out=process.env.CARVIO_ARTIFACT_DIR||'/tmp/carvio-phase1-auth';await mkdir(out,{recursive:true});
const id='27727727-7277-4277-8277-277277277277',email='phase1-fixture@example.test';
const user={id,email,aud:'authenticated',role:'authenticated',created_at:'2025-05-01T00:00:00Z',email_confirmed_at:'2025-05-01T00:00:00Z',app_metadata:{provider:'email'},user_metadata:{},is_anonymous:false};
const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const token=`${enc({alg:'HS256',typ:'JWT'})}.${enc({sub:id,role:'authenticated',aud:'authenticated',exp:Math.floor(Date.now()/1000)+3600})}.phase1-loopback`;
const session={access_token:token,refresh_token:'local-fixture',expires_in:3600,token_type:'bearer',user};
let receipt,row,writes=0,providerRequests=0;const unexpected=[];
const server=createServer(async(req,res)=>{
 const u=new URL(req.url,auth),m=req.method;let raw='';for await(const c of req)raw+=c;let body;try{body=JSON.parse(raw);}catch{}
 const headers={'x-supabase-api-version':'2024-01-01','content-type':'application/json','access-control-allow-origin':base,'access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,PATCH,OPTIONS'};
 const send=(x,status=200)=>{res.writeHead(status,headers);res.end(status===204?undefined:JSON.stringify(x));};
 if(m==='OPTIONS')return send(null,204);
 if(u.pathname==='/auth/v1/otp'){assert.equal(body.email,email);receipt={to:u.searchParams.get('redirect_to'),challenge:body.code_challenge};providerRequests++;return send({});}
 if(u.pathname==='/auth/v1/authorize'){
  providerRequests++;assert.equal(u.searchParams.get('provider'),'google');assert.ok(u.searchParams.get('code_challenge'));
  const callback=new URL(u.searchParams.get('redirect_to'));assert.equal(callback.origin,base);
  callback.searchParams.set('code','fixture-provider-code');res.writeHead(302,{location:callback.href});return res.end();
 }
 if(u.pathname==='/auth/v1/token'&&u.searchParams.get('grant_type')==='pkce'){
  if(typeof body?.code_verifier!=='string'||!body.code_verifier)return send({message:'fixture rejected callback'},400);
  if(body.auth_code==='fixture-expired-email')return send({code:'flow_state_expired',message:'fixture sign-in window expired'},422);
  if(body.auth_code!=='fixture-provider-code')return send({message:'fixture rejected callback'},400);
  return send(session);
 }
 if(u.pathname==='/auth/v1/user')return req.headers.authorization===`Bearer ${token}`?send(user):send({message:'no session'},401);
 if(u.pathname==='/rest/v1/user_workspaces'){
  if(req.headers.authorization!==`Bearer ${token}`)return send({message:'fixture account required'},401);
  if(m==='GET'){assert.equal(u.searchParams.get('user_id'),`eq.${id}`);return send(row?[row]:[]);}
  if(m==='POST'||m==='PATCH'){
   if((body.user_id??u.searchParams.get('user_id')?.slice(3))!==id)return send({message:'fixture ownership mismatch'},403);
   if(m==='POST'&&row)return send({code:'23505',message:'fixture duplicate'},409);
   if(m==='PATCH'&&u.searchParams.get('updated_at')!==`eq.${row?.updated_at}`)return send([]);
   row={...row,...body};writes++;return send([{updated_at:row.updated_at}],m==='POST'?201:200);
  }
 }
 if(u.pathname.startsWith('/rest/v1/'))return send([]);
 unexpected.push([m,u.pathname]);send({message:'unexpected fixture endpoint'},404);
});await new Promise(r=>server.listen(3146,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({headless:true,...(process.env.CARVIO_CHROMIUM_PATH?{executablePath:process.env.CARVIO_CHROMIUM_PATH}:{})});
 for (const [lang,width] of [['he',390],['en',1440]]) {
  receipt=row=undefined;writes=providerRequests=0;
  const context=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block',locale:lang==='he'?'he-IL':'en-US'});
  await context.route('**/*',r=>[base,auth].includes(new URL(r.request().url()).origin)?r.continue():r.abort());
  let savePosts=0;
  context.on('request',req=>{if(new URL(req.url()).pathname==='/api/israel-jobs/account-save'&&req.method()==='POST')savePosts++;});
  const p=await context.newPage();p.setDefaultTimeout(14000);
  const role=lang==='he'?'משרת סטודנט':'Student Position';const original=`${base}/find?${new URLSearchParams({lang,q:role,country:'Israel',utm_source:'linkedin',show:'5'})}`;
  await p.goto(original);
  const shownCard=p.locator('[data-find-indexed-job]').first();const firstTitle=(await shownCard.locator('a').innerText()).trim();
  const requestLink=async(page)=>{
   const dlg=page.getByRole('dialog');
   await page.locator('[data-save-indexed-job]').first().click();await dlg.waitFor();
   await dlg.getByText(lang==='he'?/לפני השליחה, פתחו את תיבת המייל/:/Before sending, have your inbox ready/).waitFor();
   await dlg.getByRole('textbox',{name:/Email address|כתובת מייל/}).fill(email);
   await dlg.getByRole('button',{name:/^Send link$|^שליחת קישור$/}).click();
   await dlg.getByText(lang==='he'?/המשרה עדיין לא נשמרה/:/The job has not been saved yet/).waitFor();
   return new URL(receipt.to);
  };
  const expired=await requestLink(p);assert.equal(providerRequests,1);expired.searchParams.set('code','fixture-expired-email');
  const sameContextTab=await context.newPage();await sameContextTab.goto(expired.href);
  await sameContextTab.waitForURL(v=>v.pathname==='/find'&&v.searchParams.has('focusJob')&&!v.searchParams.has('saveAuth'));
  await sameContextTab.getByRole('status').filter({hasText:lang==='he'?/פג הזמן להשלמת הכניסה.*המשרה לא נשמרה/:/The sign-in window expired.*This job was not saved/}).waitFor();
  assert.equal((await sameContextTab.locator('[data-find-indexed-job]').first().locator('a').innerText()).trim(),firstTitle);
  await sameContextTab.locator('[data-save-indexed-job][aria-pressed=false]').first().waitFor();
  assert.equal(await sameContextTab.locator('[data-save-indexed-job][aria-pressed=true]').count(),0);
  assert.equal(providerRequests,1);assert.equal(savePosts,0);assert.equal(writes,0);assert.equal(row,undefined);
  assert.equal(await sameContextTab.evaluate(()=>localStorage.getItem('carvio.phase1-indexed-save.v1')),null);
  await sameContextTab.screenshot({path:`${out}/phase1-email-expired-${lang}.png`,style:'nextjs-portal{display:none!important}'});
  const fresh=await requestLink(sameContextTab);assert.equal(providerRequests,2);assert.notEqual(fresh.searchParams.get('save'),expired.searchParams.get('save'));
  fresh.searchParams.set('code','fixture-provider-code');await sameContextTab.goto(fresh.href);
  await sameContextTab.getByRole('status').filter({hasText:/Job saved to your account|המשרה נשמרה בחשבון שלך/}).waitFor();
  assert.equal(savePosts,1);assert.equal(writes,1);assert.equal(row.workspace_data.applications.length,1);
  await sameContextTab.reload();await sameContextTab.locator('[data-save-indexed-job][aria-pressed=true]').first().waitFor();assert.equal(writes,1);
  console.log(JSON.stringify({provider:'email-expiry',lang,width,synthetic:true,exactProviderError:true,restoredCard:true,noExpiredWrite:true,noAutoResend:true,clearsExpiredIntent:true,userRequestedFreshFlow:true,freshFlowDurableAfterReload:true}));
  await context.close();
 }
 for(const [provider,lang,width] of [['email','he',390],['google','en',1440]]){
  receipt=row=undefined;writes=providerRequests=0;
  const context=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block',locale:lang==='he'?'he-IL':'en-US'});
  await context.route('**/*',r=>[base,auth].includes(new URL(r.request().url()).origin)?r.continue():r.abort());
  const p=await context.newPage();p.setDefaultTimeout(14000);
  const role=lang==='he'?'משרת סטודנט':'Student Position';const original=`${base}/find?${new URLSearchParams({lang,q:role,country:'Israel',utm_source:'linkedin',show:'5'})}`;
  await p.goto(original);const cards=p.locator('[data-find-indexed-job]');await cards.first().waitFor();
  const count=await cards.count();assert.ok(count>=2);const firstTitle=await cards.first().locator('a').innerText();
  const save=p.locator('[data-save-indexed-job]').first();await save.click();const dlg=p.getByRole('dialog');await dlg.waitFor();await p.keyboard.press('Escape');await dlg.waitFor({state:'hidden'});assert.equal(p.url(),original);assert.equal(writes,0);
  await save.click();await dlg.waitFor();
  if(width===390)await p.screenshot({path:`${out}/phase1-${provider}-${lang}-prompt.png`,style:'nextjs-portal{display:none!important}'});
  let completed=p;
  if(provider==='email'){
   await dlg.getByRole('textbox',{name:/Email address|כתובת מייל/}).fill(email);await dlg.getByRole('button',{name:/^Send link$|^שליחת קישור$/}).click();
   await dlg.getByText(/Check your inbox|בדקו את תיבת הדואר/i).waitFor();
   const redirect=new URL(receipt.to);assert.deepEqual([...redirect.searchParams.keys()],['save']);assert.ok(receipt.challenge);assert.equal(redirect.origin,base);
   redirect.searchParams.set('code','fixture-provider-code');completed=await context.newPage();await completed.goto(redirect.href);
  }else await dlg.getByRole('button',{name:'Continue with Google'}).click();
  await completed.waitForURL(v=>v.pathname==='/find'&&v.searchParams.has('focusJob'));
  await completed.getByRole('status').filter({hasText:/Job saved to your account|המשרה נשמרה בחשבון שלך/}).waitFor();
  assert.equal(writes,1);assert.equal(providerRequests,1);assert.equal(row.workspace_data.applications.length,1);assert.equal(row.workspace_data.applications[0].role,firstTitle);
  const stableId=row.workspace_data.applications[0].id;
  assert.equal(new URL(completed.url()).searchParams.get('q'),role);assert.equal(new URL(completed.url()).searchParams.get('utm_source'),'linkedin');
  await completed.reload();await completed.locator('[data-save-indexed-job][aria-pressed=true]').first().waitFor();assert.equal(row.workspace_data.applications[0].id,stableId);
  const second=completed.locator('[data-save-indexed-job]').nth(1);const previous=completed.url();
  await completed.route('**/api/israel-jobs/account-save',r=>r.request().method()==='POST'?r.abort():r.continue());
  await second.click();await completed.getByRole('status').filter({hasText:/could not verify|לא הצלחנו לאמת/i}).waitFor();assert.equal(writes,1);
  await completed.unroute('**/api/israel-jobs/account-save');await second.dblclick();await completed.locator('[data-indexed-save-undo]').waitFor();assert.equal(writes,2);assert.equal(completed.url(),previous);assert.equal(row.workspace_data.applications.length,2);
  await completed.locator('[data-indexed-save-undo]').click();await completed.getByRole('status').filter({hasText:/Save undone|השמירה בוטלה/}).waitFor();assert.equal(writes,3);assert.equal(row.workspace_data.applications.length,1);assert.equal(row.workspace_data.applications[0].id,stableId);
  await completed.evaluate(()=>localStorage.setItem('carvio.cloud-local-owner.v1','other-isolated-owner'));await second.click();await completed.getByRole('status').filter({hasText:/belongs to another|שייכת לחשבון אחר/}).waitFor();assert.equal(writes,3);
  console.log(JSON.stringify({provider,lang,width,synthetic:true,approvedProvider:false,authRoundTrip:true,crossTab:completed!==p,noGuestWrite:true,stableAfterReload:true,oneClickSignedIn:true,duplicateClickOneWrite:true,undo:true,networkNoFalseSuccess:true,ownerMismatchNoWrite:true}));
  await context.close();
 }
 assert.deepEqual(unexpected,[]);
}finally{await browser?.close();server.close();}
