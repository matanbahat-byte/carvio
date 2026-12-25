import { spawn } from 'node:child_process';
import { performance } from 'node:perf_hooks';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import assert from 'node:assert/strict';

// Run in a disposable checkout of the Search First UI. Never supply production secrets.
const [command, checkoutArg, outputArg, ...variants] = process.argv.slice(2);
const checkout = resolve(checkoutArg || '.');
const output = resolve(outputArg || './demo-captures');
const port = 18784, base = `http://127.0.0.1:${port}`;
const now = new Date().toISOString();
const job = (id,title,company,location) => ({id:`greenhouse:carvio-example:${id}`,title,company,location,url:`https://jobs.example.test/${id}`,provider:'greenhouse',postedAt:null,firstSeenAt:now,description:'Lead customer discovery, define a product roadmap and partner with engineering. Use product analytics to measure adoption.'});
const fixture = {dataset:'review_fixture',generatedAt:now,boardCount:1,companyCount:3,jobs:[job('product','Product Manager','Northstar Labs','Tel Aviv, Israel'),job('design','Product Designer','Cedar Studio','Haifa, Israel'),job('data','Data Analyst','Atlas Studio','Tel Aviv, Israel')]};
if (command === 'fixture') {
  assert.ok(variants.includes('--disposable'), 'Fixture creation requires --disposable: it replaces one local job snapshot.');
  await writeFile(join(checkout,'data/israel-jobs-index.json'),JSON.stringify(fixture));
  process.exit(0);
}
assert.equal(command,'record');
const { chromium } = await import(process.env.CARVIO_PLAYWRIGHT_MODULE || 'playwright');
const env = { PATH: process.env.PATH, HOME: process.env.HOME, NODE_ENV:'production', NEXT_TELEMETRY_DISABLED:'1', CARVIO_LOCAL_PREVIEW_CONTEXT:'development', CARVIO_REVIEW_JOB_FIXTURE:'1' };
const browser = await chromium.launch({executablePath:process.env.CARVIO_CHROME || undefined,timeout:12000,args:['--no-sandbox','--disable-gpu','--renderer-process-limit=2']});
const server = spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port',String(port)],{cwd:checkout,stdio:'inherit',env});
let alive = true; server.once('exit',()=>{alive=false;});
const fps = 24;
const resume = {id:'fixture-cv',name:'Sample CV.txt',size:448,type:'text/plain',addedAt:now,readState:'ready',extractedText:'Product Manager\nLed customer discovery for a mobile platform.\nBuilt a product roadmap with engineering and design.\nUsed product analytics to test onboarding changes and measure adoption.\nLaunched new features with a distributed team.'};
try {
  let started = false;
  for(let n=0;n<40&&alive;n++){
    try { if ((await fetch(base,{signal:AbortSignal.timeout(300)})).ok) { started=true; break; } } catch { /* waiting */ }
    await wait(250);
  }
  assert.ok(started,'Loopback production build did not start');
  const market = await (await fetch(`${base}/api/israel-jobs/inventory?home=1`)).json();
  assert.equal(market.sample, true, 'Refusing to record without the synthetic job fixture');
  for(const variant of variants.length?variants:['en-mobile','he-mobile','en-desktop','he-desktop']) await record(variant);
} finally { server.kill(); await browser.close(); }

async function record(variant) {
  const [lang,format] = variant.split('-'); assert.ok(['he','en'].includes(lang)&&['mobile','desktop'].includes(format));
  const he = lang === 'he', mobile = format === 'mobile', t = (a,b)=>he?a:b;
  const viewport = mobile ? {width:390,height:755} : {width:1160,height:596};
  const ctx = await browser.newContext({ viewport, deviceScaleFactor:mobile?2:1, isMobile:mobile, hasTouch:mobile, locale:he?'he-IL':'en-GB',timezoneId:'Asia/Jerusalem',extraHTTPHeaders:{'x-vercel-ip-country':'IL'},serviceWorkers:'block' });
  const dir = join(output,variant); await mkdir(dir,{recursive:true});
  try {
    // No calls can leave loopback. In addition block local mutation/API paths; only public inventory is needed.
    await ctx.route('**/*',route=>{
      const req=route.request(), url=new URL(req.url());
      return url.origin===base && req.method()==='GET' && (!url.pathname.startsWith('/api/') || url.pathname==='/api/israel-jobs/inventory') ? route.continue() : route.abort();
    });
    await ctx.addInitScript(({lang,resume})=>{
      localStorage.setItem('carvio.language.v1',JSON.stringify(lang));
      if(!localStorage.getItem('carvio.resumes.v1')) localStorage.setItem('carvio.resumes.v1',JSON.stringify([resume]));
      window.addEventListener('pointerdown',e=>{
        const ring=document.createElement('div');
        ring.style.cssText=`position:fixed;pointer-events:none;z-index:2147483647;left:${e.clientX-9}px;top:${e.clientY-9}px;width:18px;height:18px;border:2px solid #047857;border-radius:50%;background:#a7f3d080;box-shadow:0 0 0 2px #fff;`;
        document.documentElement.append(ring);
        ring.animate([{transform:'scale(.75)',opacity:1},{transform:'scale(2.2)',opacity:0}],{duration:620,easing:'ease-out'}).finished.then(()=>ring.remove());
      },true);
    },{lang,resume});
    const page=await ctx.newPage(); page.setDefaultTimeout(7000);
    const cdp=await ctx.newCDPSession(page);
    await cdp.send('Page.enable');
    let frames=null, startedAt=0, hold=false;
    cdp.on('Page.screencastFrame',event=>{
      void cdp.send('Page.screencastFrameAck',{sessionId:event.sessionId}).catch(()=>{});
      if(frames && !hold) frames.push({at:performance.now()-startedAt,bytes:Buffer.from(event.data,'base64')});
    });
    async function film(i,duration,actions){
      const first=await page.screenshot({type:'jpeg',quality:94});
      const count=duration*fps;
      frames=[{at:0,bytes:first}]; startedAt=performance.now();
      await cdp.send('Page.startScreencast',{format:'jpeg',quality:94,everyNthFrame:1});
      await actions(pausing => { hold=pausing; });
      await wait(Math.max(0,duration*1000-(performance.now()-startedAt)));
      await cdp.send('Page.stopScreencast');
      const captured=frames; frames=null;
      // Capture real frames but repeat unchanged ones for a constant-rate clip.
      const filmPath=join(dir,`scene-${i}.mkv`);
      const encoder=spawn(process.env.FFMPEG || 'ffmpeg',['-y','-loglevel','error','-framerate',String(fps),'-f','image2pipe','-vcodec','mjpeg','-i','-','-an','-vf',`scale=${viewport.width*(mobile?2:1)}:${viewport.height*(mobile?2:1)},setsar=1`,'-c:v','libx264','-threads','2','-preset','ultrafast','-crf','15',filmPath],{stdio:['pipe','inherit','inherit']});
      const finished = new Promise((ok,fail)=>{encoder.on('error',fail);encoder.on('exit',code=>code===0?ok():fail(Error(`Encoder ${code}`)));});
      for(let n=0,k=0;n<count;n++){
        while(k+1<captured.length&&captured[k+1].at<=n*1000/fps)k++;
        if(!encoder.stdin.write(captured[k].bytes)) await new Promise(r=>encoder.stdin.once('drain',r));
      }
      encoder.stdin.end(); await finished;
      console.log(variant,`scene ${i}: ${captured.length} real frames`);
    }
    const center=locator=>locator.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    const btn=(name,scope=page)=>scope.getByRole('button',{name,exact:true}).filter({visible:true}).first();
    const input=page.locator('input[name=q]');
    await page.goto(`${base}/?lang=${lang}`,{waitUntil:'domcontentloaded'});
    await input.waitFor();
    await page.locator('[data-home-public-search] select').selectOption('Israel');
    if(mobile) await page.locator('[data-home-public-search]').evaluate(el=>window.scrollTo(0,Math.max(0,el.getBoundingClientRect().top-38)));
    const result=page.locator('[data-find-indexed-job]').first();
    await film(1,3,async()=>{
      await wait(220); await input.click(); await input.pressSequentially('Product Manager',{delay:41}); await wait(380);
      await page.locator('[data-home-public-search] button[type=submit]').click(); await result.waitFor();
      await result.getByText('Northstar Labs',{exact:true}).waitFor();
    });
    const save=page.locator('[data-save-indexed-job]').first();
    await film(2,3,async(pause)=>{
      await wait(240); await result.locator('[data-funnel-indexed-job]').click(); await page.waitForURL('**/israel-jobs/job/**');
      await save.waitFor(); await wait(560); pause(true); await save.click();
      await page.locator('.first-use-saved-card, [data-first-use-saved]').filter({visible:true}).first().waitFor().catch(async()=>{await page.getByText(t(/נשמר.*במכשיר/,/Job saved on this device/)).first().waitFor();});
      pause(false);
      frames.push({at:performance.now()-startedAt,bytes:await page.screenshot({type:'jpeg',quality:94})});
    });
    await page.goBack();
    await page.locator('[data-tailor-cv-for-job]').first().click();
    await page.waitForURL('**/?workspace=1&cvMatch=1*');
    const cvSaved=page.locator('#cvs-saved'); await cvSaved.selectOption('fixture-cv');
    const openCv=btn(t('פתיחה','Open'),page.locator('[data-cv-studio]'));
    await center(openCv);
    await film(3,4,async()=>{
      await wait(260); await openCv.click();
      const missing=page.locator('#cvs-missing-job-description');
      await page.locator('#cvs-jobpick').waitFor();
      if (await missing.isVisible()) {
        await missing.fill(t('דרישות התפקיד:\n- מחקר לקוחות\n- בניית מפת דרכים למוצר\n- ניסיון עם אנליטיקת מוצר','Requirements:\n- Lead customer discovery\n- Build a product roadmap\n- Use product analytics'));
      }
      const pane=page.locator('.cvs-counts').filter({visible:true}).first();
      await pane.waitFor(); await center(pane);
    });
    const apps=page.getByRole('button',{name:t(/^מועמדויות/,/^Applications/)}).filter({visible:true}).last();
    await apps.click();
    const card=page.locator('.mobile-record-card').filter({hasText:'Northstar Labs'});
    const row=page.locator('.application-table-row').filter({hasText:'Northstar Labs'});
    const entry=mobile?card:row;
    await entry.waitFor(); await center(entry);
    if(mobile) {
      await entry.locator('button.mobile-workspace-trigger').click();
      const edit=btn(t('עריכת המועמדות','Edit application'));
      await edit.waitFor(); await edit.click();
      const stage=page.locator('.application-stage-signal select').filter({visible:true}).first();
      await center(stage);
      await film(4,3,async()=>{
        await wait(380); await stage.selectOption('Interview'); await wait(360);
        await page.locator('[role=dialog] button[type=submit]').filter({visible:true}).last().click();
        await card.waitFor(); await center(card);
      });
    } else {
      const stage=row.locator('select');
      await film(4,3,async()=>{await wait(620);await stage.selectOption('Interview');await wait(150);await stage.blur();await center(row);});
      await row.locator('.applications-v2-open-button').click();
    }
    const prep=page.locator('[data-application-context-tool=interview]').filter({visible:true}).first();
    if(!await prep.isVisible()) await entry.locator(mobile?'button.mobile-workspace-trigger':'.applications-v2-open-button').click();
    await prep.waitFor(); await center(prep);
    await film(5,3,async()=>{
      await wait(390); await prep.click();
      const panel=page.locator('.interview-quick-panel').filter({visible:true}).first();
      await panel.waitFor(); await center(panel);
    });
    await page.goto(`${base}/?lang=${lang}#job-alerts`,{waitUntil:'domcontentloaded'});
    const alerts=page.locator('#job-alerts');
    const summary=alerts.locator('summary'); await summary.waitFor(); await center(summary);
    await film(6,3,async()=>{
      await wait(290); await summary.click();
      const email=alerts.locator('input[type=email]');
      await center(email); await alerts.getByLabel(t('תפקיד','Role'),{exact:true}).fill('Product Manager');
      await alerts.getByLabel(t('מדינה','Country'),{exact:true}).fill(t('ישראל','Israel'));
      await email.fill('demo@example.test');
      await alerts.locator('fieldset label').last().click();
    });
    await page.screenshot({path:join(dir,'alerts-final.png')});
  } finally { await ctx.close(); }
}
