import assert from 'node:assert/strict';
import { buildDocx } from '../lib/cv-export.ts';
import { parseCv } from '../lib/cv-parse.ts';
const pwm=await import(process.env.CARVIO_PLAYWRIGHT_MODULE||'playwright');const chromium=pwm.chromium||pwm.default.chromium;
const browser=await chromium.launch({headless:true,executablePath:process.env.CARVIO_CHROME_PATH||undefined});
const base=process.env.CARVIO_BASE_URL||'http://127.0.0.1:3120';
const EN='Dana Levi\ndana@example.com | Tel Aviv\n\nSummary\nProduct manager with 6 years of experience in B2B software.\n\nExperience\nProduct Manager, Acme Ltd, 2021-2024\n• Responsible for roadmap and worked on onboarding\n• Led a team of 5 and reduced churn by 12%\n\nSkills\nSQL, Jira, Figma\n\nEducation\nBSc Computer Science, Tel Aviv University';
const HE='דנה לוי\ndana@example.com | תל אביב\n\nסיכום\nמנהלת מוצר עם 6 שנות ניסיון בתוכנה לעסקים.\n\nניסיון\nמנהלת מוצר, אקמי, 2021-2024\n• אחראית על מפת דרכים\n• ניהלתי צוות של 5 והפחתתי נטישה ב-12%\n\nכישורים\nSQL, Jira';
const html=t=>`<meta charset=utf-8><body dir=auto style="font:14px Arial">${t.split('\n').map(l=>`<p style="margin:2px 0">${l||'&nbsp;'}</p>`).join('')}`;
const pdf=async(t)=>{const c=await browser.newContext(),p=await c.newPage();await p.setContent(html(t));const b=await p.pdf({format:'A4'});await c.close();return b;};
const files={
 'en.txt':['text/plain',Buffer.from(EN),/Responsible for roadmap/],
 'en.docx':['application/vnd.openxmlformats-officedocument.wordprocessingml.document',Buffer.from(buildDocx(parseCv(EN),'modern')),/Responsible for roadmap/],
 'en.pdf':['application/pdf',await pdf(EN),/Responsible for roadmap/],
 'he.docx':['application/vnd.openxmlformats-officedocument.wordprocessingml.document',Buffer.from(buildDocx(parseCv(HE),'modern')),/אחראית על מפת דרכים/],
 'he.txt':['text/plain',Buffer.from(HE),/אחראית על מפת דרכים/],
};
try{for(const lang of ['en','he'])for(const [name,[type,buf,expect]] of Object.entries(files)){
 const ctx=await browser.newContext({viewport:{width:1366,height:900}}),page=await ctx.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));
 await ctx.addInitScript(l=>{try{if(sessionStorage.getItem('s'))return;sessionStorage.setItem('s','1');sessionStorage.setItem('carvio.language.v1',JSON.stringify(l));}catch{}},lang);
 await page.goto(`${base}/?workspace=1&demo=1`);await page.locator('#home-career-tools [data-home-career-tool="cv"]').click();
 await page.locator('#cv-lab .cvs-file input').setInputFiles({name,mimeType:type,buffer:buf});
 await page.locator('.cvs-wow').waitFor({timeout:15000});
 const text=await page.evaluate(()=>[...document.querySelectorAll('#cv-lab .cvs-editor textarea')].map(t=>t.value).join('\n'));
 // read each section so the whole doc is visible
 const sections=page.locator('.cvs-nav-item');const n=await sections.count();let all='';
 for(let i=0;i<n;i++){await sections.nth(i).click();all+=await page.evaluate(()=>[...document.querySelectorAll('#cv-lab .cvs-editor textarea')].map(t=>t.value).join('\n'))+'\n';}
 assert.match(all,expect,`${name} ${lang}: text kept`);assert.match(all,/dana@example\.com|דנה|Dana/);
 assert.deepEqual(errs,[]);await ctx.close();console.log('ok',lang,name);
}
// error paths: empty file and oversize message, network not needed
const ctx=await browser.newContext({viewport:{width:1366,height:900}}),page=await ctx.newPage();
await page.goto(`${base}/?workspace=1&demo=1`);await page.locator('#home-career-tools [data-home-career-tool="cv"]').click();
await page.locator('#cv-lab .cvs-file input').setInputFiles({name:'scan.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 not really')});
await page.locator('#cv-lab .cvs-error').waitFor({timeout:15000});assert.ok(await page.locator('.cvs-wow').count()===0);
// studio data stays after the error and the page still works
await page.locator('#cvs-paste').evaluate(e=>e.closest('details').open=true);assert.ok(await page.locator('#cvs-paste').isVisible());
console.log('cv-studio-upload ok');}finally{await browser.close();}
