import assert from 'node:assert/strict';
const pwm=await import(process.env.CARVIO_PLAYWRIGHT_MODULE||'playwright');const chromium=pwm.chromium||pwm.default.chromium;
const browser=await chromium.launch({headless:true,executablePath:process.env.CARVIO_CHROME_PATH||undefined});
const base=process.env.CARVIO_BASE_URL||'http://127.0.0.1:3120';const shots=process.env.CARVIO_SHOTS||'';
const CV='Dana Levi\ndana@example.com | Tel Aviv\nSummary\nProduct manager with 6 years of experience in B2B software.\nExperience\nProduct Manager, Acme Ltd, 2021-2024\n• Responsible for roadmap and worked on onboarding\n• Led a team of 5 and reduced churn by 12%\nSkills\nSQL, Jira, Figma\nEducation\nBSc Computer Science, Tel Aviv University';
const JOB={id:'j1',company:'Beta',role:'Senior Product Manager',requirements:'',jobDescription:'Requirements:\n- 5+ years product management\n- Experience with SQL analytics\n- Kubernetes experience'};
const widths=(process.env.CARVIO_WIDTHS||'360,390,768,1024,1440').split(',').map(Number);
try{for(const w of widths)for(const lang of ['en','he']){
 const ctx=await browser.newContext({viewport:{width:w,height:900}}),page=await ctx.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));
 await ctx.addInitScript(({l,job})=>{try{if(sessionStorage.getItem('s'))return;sessionStorage.setItem('s','1');sessionStorage.setItem('carvio.language.v1',JSON.stringify(l));sessionStorage.setItem('carvio.applications.v1',JSON.stringify([job]));}catch{}},{l:lang,job:JOB});
 await page.goto(`${base}/?workspace=1&demo=1`);
 await page.locator('#home-career-tools [data-home-career-tool="cv"]').click();
 const studio=page.locator('#cv-lab .cvs');await studio.waitFor();
 const clean=()=>page.evaluate(()=>{for(const e of document.querySelectorAll('body *')){const p=getComputedStyle(e).position;if((p==='fixed'||p==='sticky')){if(e.closest('.cvs'))e.style.position='static';else e.style.display='none';}}});
 const overflow=async(tag)=>{const o=await studio.evaluate(e=>({sw:e.scrollWidth,cw:e.clientWidth}));assert.ok(o.sw<=o.cw+1,`${tag} ${w} ${lang} horizontal overflow ${o.sw}>${o.cw}`);const page_=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);assert.ok(page_<=1,`${tag} ${w} ${lang} page overflow ${page_}`);};
 await overflow('entrance');
 const heading=await studio.locator('h3').first().innerText();assert.match(heading,lang==='he'?/דלתות/:/opens doors/);
 assert.equal(await studio.locator('.cvs-card').count(),3);
 await clean();await studio.scrollIntoViewIfNeeded();if(shots)await studio.screenshot({path:`${shots}/entrance-${w}-${lang}.png`});
 await page.locator('#cvs-paste').evaluate(e=>e.closest('details').open=true);await page.locator('#cvs-paste').fill(CV);
 await page.locator('#cv-lab .cvs-card button',{hasText:/Analy|ניתוח/}).first().click();
 await studio.locator('.cvs-wow').waitFor();await page.waitForTimeout(900);
 await clean();await overflow('workspace');
 if(shots)await studio.screenshot({path:`${shots}/workspace-${w}-${lang}.png`});
 if(w<1100){await page.locator('.cvs-tabs button').nth(1).click();await page.waitForTimeout(300);await overflow('tips');if(shots)await studio.screenshot({path:`${shots}/review-${w}-${lang}.png`});
  await page.locator('.cvs-tabs button').nth(2).click();await page.waitForTimeout(400);await overflow('preview');if(shots)await studio.screenshot({path:`${shots}/preview-${w}-${lang}.png`});
  await page.locator('.cvs-tabs button').nth(1).click();}
 await page.locator('.cvs-atabs [role=tab]').nth(3).click();await page.waitForTimeout(300);await overflow('job');
 if(shots)await studio.screenshot({path:`${shots}/jobmatch-${w}-${lang}.png`});
 // small touch targets
 const small=await studio.evaluate(e=>[...e.querySelectorAll('button,select,input:not([type=file]),textarea')].filter(x=>x.offsetParent&&x.getBoundingClientRect().height<32&&!x.closest('.cvs-sr')).length);assert.equal(small,0,`tiny controls ${w} ${lang}`);
 assert.deepEqual(errs,[]);await ctx.close();
}console.log('cv-studio-responsive ok');}finally{await browser.close();}
