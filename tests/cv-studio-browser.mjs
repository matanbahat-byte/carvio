import assert from 'node:assert/strict';
import fs from 'node:fs';
const pwm=await import(process.env.CARVIO_PLAYWRIGHT_MODULE||'playwright');const chromium=pwm.chromium||pwm.default.chromium;
const browser=await chromium.launch({headless:true,executablePath:process.env.CARVIO_CHROME_PATH||undefined});
const base=process.env.CARVIO_BASE_URL||'http://127.0.0.1:3120';const shots=process.env.CARVIO_SHOTS||'';
const CV=`Dana Levi
dana@example.com | Tel Aviv
Summary
Product manager with 6 years of experience in B2B software.
Experience
Product Manager, Acme Ltd, 2021-2024
• Responsible for roadmap and worked on onboarding
• Led a team of 5 and reduced churn by 12%
Skills
SQL, Jira, Figma
Education
BSc Computer Science, Tel Aviv University`;
const JOB={id:'j1',company:'Beta',role:'Senior Product Manager',requirements:'',jobDescription:'Requirements:\n- 5+ years product management\n- Experience with SQL analytics\n- Kubernetes experience'};
try{for(const [w,lang] of [[1366,'en'],[390,'he']]){
 const ctx=await browser.newContext({viewport:{width:w,height:900},acceptDownloads:true}),page=await ctx.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));
 await ctx.addInitScript(({l,job})=>{try{if(sessionStorage.getItem('s'))return;sessionStorage.setItem('s','1');sessionStorage.setItem('carvio.language.v1',JSON.stringify(l));sessionStorage.setItem('carvio.applications.v1',JSON.stringify([job]));}catch{}},{l:lang,job:JOB});
 const T=(en,he)=>lang==='he'?he:en;
 const open=async()=>{await page.goto(`${base}/?workspace=1&demo=1`);const e=page.locator('#home-career-tools [data-home-career-tool="cv"]');await e.waitFor({state:'visible'});await e.click();await page.locator('#cv-lab .cvs').waitFor();};
 await open();
 // paste path
 await page.locator('#cv-lab summary',{hasText:T('Or paste the text','או הדביקו טקסט')}).click();
 await page.locator('#cvs-paste').fill(CV);
 await page.locator('#cv-lab .cvs-btn',{hasText:/Analy|Start|ניתוח|התחל|Use this/}).first().click();
 const wow=page.locator('.cvs-wow');await wow.waitFor({timeout:5000});
 assert.ok(await wow.locator('li').count()>=1&&await wow.locator('li').count()<=3);
 if(shots)await page.screenshot({path:`${shots}/work-${w}-${lang}.png`,fullPage:false});
 // preview renders text
 if(w>=900){const fr=page.frameLocator('.cvs-sheet iframe');await fr.locator('body').waitFor();assert.match(await fr.locator('body').innerText(),/Dana Levi/);}
 // refresh keeps data
 await page.waitForTimeout(1500);await open();
 assert.ok(await page.locator('#cv-lab [data-cv-studio]:not([data-start])').count()>0,'resume after reload');
 assert.match(await page.locator('#cv-lab textarea').first().inputValue(),/@|Dana|דנה/);

 if(lang==='en'&&w>=900){
  const rw=async()=>{await page.getByRole('tab',{name:'Rewrite'}).click();};
  await page.getByRole('button',{name:'Experience',exact:true}).click();
  const body=()=>page.locator('#cv-lab textarea').nth(0);
  const original=await body().inputValue();
  assert.match(original,/Responsible for roadmap/);
  await rw();await page.getByRole('button',{name:'Improve wording'}).click();
  const reject=page.getByRole('button',{name:'Reject'}).first();await reject.waitFor();
  assert.equal(await body().inputValue(),original,'no overwrite before approval');
  await reject.click();assert.equal(await body().inputValue(),original,'reject keeps text');
  await page.getByRole('button',{name:'Improve wording'}).click();
  await page.getByRole('button',{name:'Approve'}).first().click();
  const changed=await body().inputValue();assert.notEqual(changed,original,'approve applies');
  await page.getByRole('button',{name:'Undo',exact:true}).first().click();
  assert.equal(await body().inputValue(),original,'undo restores');
  // template switch keeps content
  const sel=page.getByLabel('Template');await sel.selectOption({index:2});
  assert.equal(await body().inputValue(),original);
  const fr=page.frameLocator('.cvs-sheet iframe');assert.match(await fr.locator('body').innerText(),/Acme/);
  // docx export
  const dl=page.waitForEvent('download');await page.getByRole('button',{name:'Export DOCX'}).click();const d=await dl;
  const path=await d.path();const buf=fs.readFileSync(path);assert.equal(buf.slice(0,2).toString(),'PK');
  // language switch keeps data
  await page.getByText('עברית',{exact:true}).first().click();
  await page.waitForTimeout(500);
  assert.ok(await page.locator('#cv-lab [data-cv-studio]:not([data-start])').count()>0);
  assert.match(await body().inputValue(),/Responsible for roadmap/);
  // job match
  await page.getByRole('tab',{name:'התאמה למשרה'}).click();
  await page.waitForTimeout(300);
  if(shots)await page.screenshot({path:`${shots}/jobmatch-${w}.png`});
 }
 assert.deepEqual(errs,[]);
 await ctx.close();
}console.log('cv-studio-browser ok');}finally{await browser.close();}
