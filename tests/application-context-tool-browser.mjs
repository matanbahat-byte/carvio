import assert from 'node:assert/strict';import {mkdir} from 'node:fs/promises';
const {chromium}=await import(process.env.CARVIO_PLAYWRIGHT_MODULE||'playwright'),browser=await chromium.launch({headless:true}),base=process.env.CARVIO_BASE_URL||'http://127.0.0.1:3120';
await mkdir('artifacts/context-tool',{recursive:true});
try{for(const width of [390,1366])for(const language of ['he','en']){
 const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'}),page=await context.newPage();
 const statuses=['Interview','Offer','Considering','Follow-up due','Applied','Follow-up due'];
 await context.addInitScript(({statuses,language})=>{if(sessionStorage.getItem('qa-context-tool'))return;sessionStorage.setItem('qa-context-tool','1');sessionStorage.setItem('carvio.language.v1',JSON.stringify(language));sessionStorage.setItem('carvio.profile.v1',JSON.stringify({name:'QA Candidate',targetRole:language==='he'?'':'QA Target Role',professionalSummary:'Saved professional summary',completed:true}));sessionStorage.setItem('carvio.search-profile.v1',JSON.stringify({role:'QA Target Role',country:'Israel',location:'Tel Aviv'}));sessionStorage.setItem('carvio.resumes.v1',JSON.stringify([{id:'qa-cv',name:'QA CV.txt',size:100,type:'text/plain',addedAt:'2026-11-28',extractedText:'Led a global engineering team\nqa@example.com',readState:'ready'}]));sessionStorage.setItem('carvio.cv-draft.v1',JSON.stringify({version:1,current:'SAVED CV MANUAL',previous:'PREVIOUS CV'}));sessionStorage.setItem('carvio.applications.v1',JSON.stringify(statuses.map((status,i)=>({id:`qa-${i}`,company:`QA Company ${i}`,role:`QA Role ${i}`,status,nextStep:'QA next action',requirements:'SQL experience',requirementEvidence:[{id:'r1',requirement:'SQL experience',evidence:'Saved real example'}],eventDateTime:'2026-12-04T10:00',interviewPreparation:{starStories:'SAVED STAR MANUAL',interviewerQuestions:'SAVED QUESTIONS',updatedAt:'2026-11-26'},offerDetails:{decisionBrief:'SAVED OFFER MANUAL'}}))));},{statuses,language});
 await page.goto(`${base}/?workspace=1&demo=1`);
 await page.getByRole('button',{name:language==='he'?'שמירת משרה מקישור':'Save a job from a link',exact:true}).click();await page.getByRole('dialog').waitFor();await page.keyboard.press('Escape');
 const home=page.locator('#home-career-tools');await home.waitFor({state:'visible'});
 await page.screenshot({path:`artifacts/context-tool/home-${language}-${width}.png`});
 for(const [id,target] of [['cv','#cv-lab'],['interview','#interview-prep'],['studio','#message-studio']]){
  await home.locator(`[data-home-career-tool="${id}"]`).click();
  await page.locator(target).waitFor({state:'visible'});
  if(id!=='studio'){const homeTab=width<768?(language==='he'?'בית':'Home'):(language==='he'?'סקירה':'Overview');await page.getByRole('button',{name:homeTab,exact:true}).click();await home.waitFor({state:'visible'});}
 }
 console.log(`PASS one-click homepage tools ${language} ${width}`);
 const quick=page.locator('#message-studio');
 const field=(he,en)=>quick.getByRole('textbox',{name:language==='he'?he:en,exact:true});
 const disclosure=quick.locator('.message-premium-disclosure').first();
 const setDetails=async open=>{if(await disclosure.evaluate(el=>el.open)!==open)await disclosure.locator('summary').click();};
 assert.equal(await disclosure.evaluate(el=>el.open),false);
 await setDetails(true);
 assert.equal(await field('השם שלך','Your name').inputValue(),'QA Candidate');
 assert.equal(await field('תפקיד היעד','Target role').inputValue(),'QA Target Role');
 assert.equal(await field('הערך המקצועי הרלוונטי ביותר','Your strongest relevant value').inputValue(),'Saved professional summary');
 await setDetails(false);
 await quick.getByRole('combobox',{name:language==='he'?'קישור הטיוטה למשרה (בחירה מפורשת)':'Link draft to an application (explicit choice)'}).selectOption('qa-3');
 assert.equal(await disclosure.evaluate(el=>el.open),false);
 await setDetails(true);
 assert.equal(await field('חברה','Company').inputValue(),'QA Company 3');
 assert.equal(await field('תפקיד היעד','Target role').inputValue(),'QA Role 3');
 assert.equal(await field('הערך המקצועי הרלוונטי ביותר','Your strongest relevant value').inputValue(),'Saved real example');
 await setDetails(false);
 const cvChoice=quick.getByRole('combobox',{name:language==='he'?'בחירת משפט מקורות החיים (רשות)':'Choose a line from your saved CV (optional)'});
 assert.equal(await cvChoice.locator('option').count(),2);
 await cvChoice.selectOption('Led a global engineering team');
 await setDetails(true);
 assert.equal(await field('הערך המקצועי הרלוונטי ביותר','Your strongest relevant value').inputValue(),'Led a global engineering team');
 await setDetails(false);
 assert.equal(await disclosure.evaluate(el=>el.open),false);
 await quick.getByRole('button',{name:language==='he'?'יצירת הפנייה':'Create my message',exact:true}).click();
 assert.match(await field('טיוטת פנייה ניתנת לעריכה','Editable outreach message').inputValue(),/Led a global engineering team/);
 await quick.getByRole('button',{name:language==='he'?'התחלת הודעה ריקה':'Start a blank message',exact:true}).click();
 console.log(`PASS personalized studio ${language} ${width}: profile, saved role, evidence, explicit CV choice, draft`);
 const open=async i=>{await page.keyboard.press('Control+k');await page.locator('.command-palette input').fill(`QA Role ${i}`);await page.locator('.command-results button').first().click();};
 for(let i=0;i<5;i++){
  await open(i);const dialog=page.getByRole('dialog'),button=dialog.locator('[data-application-context-tool]');
  assert.equal(await button.count(),i<4&&i!==1?1:0); // offer review is switched off, so the Offer application has no tool button
  assert.equal(await dialog.locator('details.workspace-more-context').evaluate(el=>el.open),false);
  if(i===4||i===1){await page.keyboard.press('Escape');continue;}
  const label=(language==='he'?['הכנה לראיון הזה','בדיקת ההצעה','התאמת קורות חיים למשרה','ניסוח הודעת מעקב']:['Prepare for this interview','Review this offer','Tailor CV to this role','Draft a follow-up message'])[i];assert.equal(await button.innerText(),label);
  const metrics=await button.evaluate(el=>{const r=el.getBoundingClientRect(),previous=el.previousElementSibling.getBoundingClientRect(),snapshot=el.parentElement.querySelector('.workspace-snapshot').getBoundingClientRect();return {top:r.top,bottom:r.bottom,previousBottom:previous.bottom,snapshotTop:snapshot.top,viewport:innerHeight,width:r.width};});
  assert.ok(metrics.top>=metrics.previousBottom&&metrics.bottom<=metrics.snapshotTop&&metrics.bottom<=metrics.viewport&&metrics.top>=0,JSON.stringify(metrics));
  await page.screenshot({path:`artifacts/context-tool/${language}-${width}-${i}.png`});await button.click();
  if(i===0){const prep=page.getByRole('dialog');assert.match(await prep.textContent(),/QA Role 0/);assert.match(await prep.textContent(),/QA Company 0/);assert.match(await prep.textContent(),/10:00/);assert.match(await prep.textContent(),/SQL experience/);const field=prep.locator('.interview-preparation-grid textarea').nth(1);assert.equal(await field.inputValue(),'SAVED STAR MANUAL');await field.fill('EDITED STAR MANUAL');await prep.getByRole('button',{name:language==='he'?'שמירת ההכנה':'Save preparation',exact:true}).click();await page.keyboard.press('Escape');await open(0);await page.getByRole('dialog').locator('[data-application-context-tool]').click();assert.equal(await page.getByRole('dialog').locator('.interview-preparation-grid textarea').nth(1).inputValue(),'EDITED STAR MANUAL');await page.keyboard.press('Escape');await page.keyboard.press('Escape');}
  if(i===1){const field=page.getByRole('textbox',{name:language==='he'?'מסמך החלטה על הצעה':'Offer decision brief',exact:true});assert.equal(await field.inputValue(),'SAVED OFFER MANUAL');await field.fill('EDITED OFFER MANUAL');await open(1);await page.getByRole('dialog').locator('[data-application-context-tool]').click();assert.equal(await field.inputValue(),'EDITED OFFER MANUAL');}
  if(i===2){const cv=page.locator('#cv-lab');assert.equal(await cv.getByRole('textbox',{name:language==='he'?'טיוטה נקייה להעתקה':'Clean draft to copy'}).inputValue(),'SAVED CV MANUAL');assert.equal(await cv.locator('#cv-evidence-details select').first().inputValue(),'qa-2');await cv.getByRole('textbox',{name:language==='he'?'טיוטה נקייה להעתקה':'Clean draft to copy'}).fill('EDITED CV MANUAL');await open(2);await page.getByRole('dialog').locator('[data-application-context-tool]').click();assert.equal(await cv.getByRole('textbox',{name:language==='he'?'טיוטה נקייה להעתקה':'Clean draft to copy'}).inputValue(),'EDITED CV MANUAL');}
  if(i===3){await setDetails(true);const studio=page.locator('#message-studio');const company=studio.getByRole('textbox',{name:language==='he'?'חברה':'Company',exact:true}),role=studio.getByRole('textbox',{name:language==='he'?'תפקיד היעד':'Target role',exact:true});assert.equal(await company.inputValue(),'QA Company 3');assert.equal(await role.inputValue(),'QA Role 3');const value=studio.getByRole('textbox',{name:language==='he'?'הערך המקצועי הרלוונטי ביותר':'Your strongest relevant value',exact:true});assert.equal(await value.inputValue(),'Saved real example');await value.fill('EDITED MESSAGE VALUE');await studio.locator('#message-personal-anchor').fill('QA saved reason for contacting this company');await studio.getByRole('button',{name:language==='he'?'יצירת הפנייה':'Create my message',exact:true}).click();const body=studio.getByRole('textbox',{name:language==='he'?'טיוטת פנייה ניתנת לעריכה':'Editable outreach message',exact:true});await body.fill('MANUAL FOLLOW-UP BODY');await open(3);await page.getByRole('dialog').locator('[data-application-context-tool]').click();await setDetails(true);assert.equal(await value.inputValue(),'EDITED MESSAGE VALUE');assert.equal(await body.inputValue(),'MANUAL FOLLOW-UP BODY');await open(5);await page.getByRole('dialog').locator('[data-application-context-tool]').click();await setDetails(true);assert.equal(await company.inputValue(),'QA Company 5');await open(3);await page.getByRole('dialog').locator('[data-application-context-tool]').click();assert.equal(await company.inputValue(),'QA Company 3');assert.equal(await body.inputValue(),'MANUAL FOLLOW-UP BODY');}
  console.log(`PASS contextual tool ${statuses[i]} ${language} ${width}: one visible button, selected role, preserved edits`);
 }
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await context.close();
}}finally{await browser.close();}
