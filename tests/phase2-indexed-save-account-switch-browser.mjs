import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {dirname, resolve} from 'node:path';

const base=process.env.CARVIO_BASE_URL||'http://127.0.0.1:3145';
const auth='http://127.0.0.1:3146';
assert.equal(new URL(base).hostname,'127.0.0.1','Synthetic fixture is loopback only');
const {chromium}=await import(process.env.CARVIO_PLAYWRIGHT_MODULE||'playwright');
const require=createRequire(import.meta.url);
const sdk=await readFile(resolve(dirname(require.resolve('@supabase/supabase-js')), 'umd/supabase.js'));
const ids={a:'142ee460-61d4-4010-87c0-413fa406fade',b:'37096b84-dd27-46ab-b8bd-91c0d5a33749'};
const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const sessions=Object.fromEntries(Object.entries(ids).map(([key,id])=>[key,{
  access_token:`${enc({alg:'HS256',typ:'JWT'})}.${enc({sub:id,role:'authenticated',exp:Math.floor(Date.now()/1000)+3600})}.fixture`,
  refresh_token:`fixture-${key}`,expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',
  user:{id,email:`account-${key}@example.test`,aud:'authenticated',role:'authenticated',created_at:'2026-01-01T00:00:00Z',app_metadata:{provider:'email'},user_metadata:{}},
}]));
const rows=new Map();
const bReads=[];
let writes=0;
const fixture=createServer(async(req,res)=>{
  const url=new URL(req.url,auth),method=req.method;
  let text='';for await(const chunk of req)text+=chunk;
  const body=text?JSON.parse(text):undefined;
  const send=(data,status=200)=>{res.writeHead(status,{'content-type':'application/json','access-control-allow-origin':base,'access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,PATCH,OPTIONS'});res.end(data===null?'':JSON.stringify(data));};
  if(method==='OPTIONS')return send(null,204);
  const s=Object.values(sessions).find(s=>req.headers.authorization===`Bearer ${s.access_token}`);
  if(url.pathname==='/auth/v1/user')return s?send(s.user):send({},401);
  if(!s||!url.pathname.endsWith('/user_workspaces'))return send({},404);
  const id=s.user.id;
  assert.equal(body?.user_id??url.searchParams.get('user_id')?.slice(3),id);
  if(method==='GET'){
    if(id===ids.b)bReads.push(id);
    return send(rows.has(id)?[rows.get(id)]:[]);
  }
  rows.set(id,{...rows.get(id),...body});writes++;
  return send([{updated_at:body.updated_at}],201);
});
await new Promise(r=>fixture.listen(3146,'127.0.0.1',r));
let browser;
try {
  browser=await chromium.launch({headless:true,...(process.env.CARVIO_CHROMIUM_PATH?{executablePath:process.env.CARVIO_CHROMIUM_PATH}:{})});
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  await context.route('**/*',r=>[base,auth].includes(new URL(r.request().url()).origin)?r.continue():r.abort());
  await context.route(`${base}/__fixture/account-switch`,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Synthetic account switch</title>'}));
  await context.route(`${base}/__fixture/provider.js`,r=>r.fulfill({contentType:'application/javascript',body:sdk}));
  await context.route(`${base}/__fixture/sign-in`,r=>{
    assert.equal(r.request().method(),'POST');
    assert.equal(r.request().postDataJSON().email,sessions.b.user.email);
    return r.fulfill({json:sessions.b});
  });
  await context.addCookies([{name:'sb-127-auth-token',value:'base64-'+enc(sessions.a),url:base}]);
  const p=await context.newPage();p.setDefaultTimeout(13000);
  await p.goto(`${base}/find?lang=en&q=Student+Position&country=Israel&show=5`);
  const card=p.locator('[data-find-indexed-job]').first();
  await p.locator('[data-indexed-saved-count]').filter({hasText:'Saved indexed jobs: 0'}).waitFor();
  const action=card.locator('[data-save-indexed-job]');
  const panel=card.locator('[data-phase2-indexed-saved]');
  await action.click();
  await panel.waitFor();
  assert.equal(writes,1);
  const aRecord=rows.get(ids.a);
  const aApplication=aRecord.workspace_data.applications[0];
  assert.ok(aApplication.indexedJobId);
  assert.equal(await card.locator('[data-indexed-save-undo]').count(),1);
  assert.equal(await card.getByRole('status').getByText('Job saved to your account.').count(),1);
  // B has independently saved the same public posting. Its saved state stays while A's transient UI must not.
  rows.set(ids.b,{...structuredClone(aRecord),user_id:ids.b,workspace_data:{...structuredClone(aRecord.workspace_data),applications:[{...aApplication,id:'indexed-b8f3a503-3361-48eb-9dcf-2595020a4190'}]}});
  await p.evaluate(()=>{window.__fixtureDocumentStarted=performance.timeOrigin;});
  const tab=await context.newPage();
  await tab.goto(`${base}/__fixture/account-switch`);
  await tab.addScriptTag({url:`${base}/__fixture/provider.js`});
  const switched=await tab.evaluate(async ({auth,email})=>{
    // Use the provider SDK's ordinary session change in a second same-origin tab. The HTTP endpoint is a loopback fixture.
    const storage={
      getItem:key=>{const value=document.cookie.split('; ').find(x=>x.startsWith(key+'='))?.slice(key.length+1);return value?.startsWith('base64-')?atob(value.slice(7).replace(/-/g,'+').replace(/_/g,'/')):null;},
      setItem:(key,value)=>{document.cookie=key+'=base64-'+btoa(value).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')+';path=/;SameSite=Lax';},
      removeItem:key=>{document.cookie=key+'=;path=/;max-age=0';},
    };
    const fixtureFetch=(input,init)=>{
      const url=new URL(input);
      if(url.origin!==auth||url.pathname!=='/auth/v1/token'||url.searchParams.get('grant_type')!=='password')throw new Error('Unexpected synthetic provider request');
      return fetch('/__fixture/sign-in',init);
    };
    const client=window.supabase.createClient(auth,'fixture-anonymous-public-key',{auth:{storage,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:fixtureFetch}});
    const {data,error}=await client.auth.signInWithPassword({email,password:'synthetic-no-secret'});
    if(error)throw error;
    return data.user.id;
  },{auth,email:sessions.b.user.email});
  assert.equal(switched,ids.b);
  for(let i=0;i<60&&!bReads.length;i++)await new Promise(r=>setTimeout(r,50));
  assert.ok(bReads.length,'Mounted results tab must refresh the new synthetic account');
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  await card.locator('[data-save-indexed-job][aria-pressed=true]').waitFor();
  assert.equal(await p.evaluate(()=>window.__fixtureDocumentStarted===performance.timeOrigin),true,'No page reload');
  assert.equal(writes,1,'Changing accounts must not write');
  const markers={panel:await panel.count(),undo:await card.locator('[data-indexed-save-undo]').count(),notice:await card.getByRole('status').getByText('Job saved to your account.').count(),pulse:await action.evaluate(e=>e.classList.contains('phase2-saved-pulse'))};
  console.log(JSON.stringify({synthetic:true,inPlace:true,previousAccountSavedUi:markers,retainedCurrentAccountSavedState:true,additionalWrites:0}));
  assert.deepEqual(markers,{panel:0,undo:0,notice:0,pulse:false},'Account A’s last-save UI must not survive account B’s readback');
  await context.close();
}finally{
  await browser?.close();
  await new Promise(r=>fixture.close(r));
}
