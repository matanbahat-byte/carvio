#!/usr/bin/env node
// Browser fixture only: loopback mock DB, synthetic catalog row, real Next detail/workspace.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright-core';
import {mkdir} from 'node:fs/promises';
import {renderRadarEmail} from '../lib/job-radar-email.ts';
const job={id:'greenhouse:fixture:101',title:'Recruitment Manager',company:'Example Company',location:'Tel Aviv, Israel',url:'https://job-boards.greenhouse.io/fixture/jobs/101',provider:'greenhouse',postedAt:'2026-12-15T07:00:00Z'};
const other={...job,id:'greenhouse:fixture:102',title:'People Operations Manager',url:'https://job-boards.greenhouse.io/fixture/jobs/102'};
const id=createHash('sha256').update(job.id).digest('hex');
const fake=createServer((req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1');
 res.setHeader('content-type','application/json');
 if(req.method==='GET'&&url.pathname==='/rest/v1/job_radar_listings'&&url.searchParams.get('id')==='eq.'+id){
  const value={id,source_id:job.id,title:job.title,company:job.company,location:job.location,provider:job.provider,source_url:job.url,posted_at:job.postedAt,expires_at:'2030-01-01T00:00:00Z',is_active:true};
  return res.end(JSON.stringify(req.headers.accept?.startsWith('application/vnd.pgrst.object')?value:[value]));
 }
 res.writeHead(404);res.end('{}');
});
await new Promise(resolve=>fake.listen(0,'127.0.0.1',resolve));
const db='http://127.0.0.1:'+fake.address().port;
const base='http://127.0.0.1:3174';
const output=process.env.RADAR_ARTIFACT_DIR||'/tmp/job-radar-48h';
await mkdir(output,{recursive:true});
const app=spawn(process.execPath,['node_modules/next/dist/bin/next','dev','--hostname','127.0.0.1','--port','3174'],{env:{HOME:process.env.HOME,PATH:process.env.PATH,NEXT_TELEMETRY_DISABLED:'1',NEXT_PUBLIC_SUPABASE_URL:db,NEXT_PUBLIC_SUPABASE_ANON_KEY:'synthetic-browser-key'}});
let log='';app.stdout.on('data',s=>log+=s);app.stderr.on('data',s=>log+=s);
let browser;
try {
 for(let i=0;i<50&&!/Ready in/.test(log);i++){assert.equal(app.exitCode,null,log);await delay(250);}
 const warm=await fetch(base+'/?workspace=1&captureReview=1',{signal:AbortSignal.timeout(35000)});
 assert.equal(warm.status,200);await warm.text();
 browser=await chromium.launch({headless:true,executablePath:process.env.RADAR_CHROMIUM_PATH||'/usr/bin/google-chrome',args:['--no-sandbox']});
 for(const [language,width,height] of [['he',390,900],['en',1280,960]]){
  if(process.env.RADAR_BROWSER_LANGUAGE&&process.env.RADAR_BROWSER_LANGUAGE!==language)continue;
  const context=await browser.newContext({viewport:{width,height},locale:language==='he'?'he-IL':'en-US'});
  await context.route('**/*',r=>r.request().url().startsWith(base)||r.request().url().startsWith(db)?r.continue():r.abort());
  const page=await context.newPage();
  page.setDefaultTimeout(12000);
  page.on('pageerror',e=>console.error('Browser fixture page error:',e.message));
  const token='11111111-1111-4111-8111-111111111111';
  const email=renderRadarEmail({jobs:[job,other],language,origin:base,trackingTokens:{[id]:token}});
  assert.doesNotMatch(email.html,/whatsapp\.com\/channel/);
  await page.setContent(email.html);
  await page.screenshot({path:`${output}/email-${language}.png`,fullPage:true});
  assert.equal(await page.locator('h2').count(),2);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const link=await page.getByRole('link',{name:job.title,exact:true}).getAttribute('href');
  assert.equal(link,base+'/radar/jobs/'+id+'?lang='+language+'&r='+token);
  await page.goto(link,{timeout:45000});
  await page.getByRole('heading',{name:job.title,exact:true}).waitFor({timeout:15000});
  await page.screenshot({path:`${output}/detail-${language}.png`});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const save=page.getByRole('button',{name:language==='he'?'שמירה למעקב':'Save to tracking',exact:true});
  await save.click({timeout:15000,noWaitAfter:true});
  console.log(`Opened ${language} workspace after clicking review`);
  await page.waitForFunction((role)=>[...document.querySelectorAll('input')].some(e=>e.value===role),job.title,{timeout:30000});
  assert.ok(await page.locator('input').evaluateAll((x,c)=>x.some(n=>n.value===c),job.company));
  assert.ok(await page.evaluate(()=>sessionStorage.getItem('carvio.capture-handoff.v1')===null));
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('carvio.applications.v1')||'[]').length),0,'review must not save automatically');
  await page.screenshot({path:`${output}/review-${language}.png`});
  console.log(`PASS ${language} at ${width}px: two digest cards, exact detail, save opens prefilled workspace review`);
  await context.close();
 }
} catch(error){console.error(log.slice(-6000));throw error;} finally {await browser?.close();app.kill();fake.closeAllConnections();fake.close();}
