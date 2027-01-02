import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
const cases=JSON.parse(await readFile(new URL('./fixtures/search-quality.json',import.meta.url),'utf8'));
const {chromium}=await import(process.env.CARVIO_PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({headless:true}),base=process.env.CARVIO_BASE_URL||'http://127.0.0.1:3120',phase=process.env.CARVIO_AUDIT_PHASE||'after',rows=[];
const scenarios=cases.flatMap((_,i)=>process.env.CARVIO_AUDIT_MATRIX==='1'?['he','en'].flatMap(language=>[390,1366].map(width=>({i,language,width}))):[{i,language:i%10<5?'he':'en',width:i%2?1366:390}]);
try{for(const {i,language,width}of scenarios){
 const [role,country,city,translation,domain]=cases[i];
 const context=await browser.newContext({viewport:{width,height:844}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`${base}/find?lang=${language}`);
 for(const [name,value]of [['q',role],['country',country],['city',city]])name==='country' ? await page.locator('select[name=country]').selectOption(({ישראל:'Israel',גרמניה:'Germany',הולנד:'Netherlands',אירלנד:'Ireland',ספרד:'Spain',פורטוגל:'Portugal',קנדה:'Canada',בלגיה:'Belgium','ארצות הברית':'United States',italy:'Italy',israel:'Israel'})[value]||value) : await page.locator(`input[name=${name}]`).fill(value);
 await Promise.all([page.waitForURL(u=>u.searchParams.get('q')===role&&u.hash===''&&u.searchParams.has('searchedAt')),page.locator('form[data-find-search] button[type=submit]').click()]);
 const links=await page.locator('[data-search-provider]').evaluateAll(els=>els.map(el=>({id:el.dataset.searchProvider,url:el.href})));
 assert.equal(links.length,5);assert.deepEqual(links.slice(0,3).map(l=>l.id),['linkedin','indeed','glassdoor']);await page.locator('#search-sources details').first().locator('summary').click();
 const sourceText=await page.locator('#search-sources').innerText();
 const externalSearchNote=language==='he'?'הקישורים פותחים חיפוש באתר אחר, לא מודעת משרה.':'These links open searches on other sites, not individual jobs.';
 const availabilityNote=language==='he'?'בדקו זמינות באתר המקור.':'Check availability at the source.';
 assert.ok(sourceText.includes(externalSearchNote),'Explain that providers open searches, not individual jobs');
 assert.ok(sourceText.includes(availabilityNote),'Direct users to the source to verify availability');assert.deepEqual(errors,[]);
 const urls=Object.fromEntries(links.map(l=>[l.id,new URL(l.url)]));
 const keyword=urls.linkedin.searchParams.get('keywords'),indeed=urls.indeed.searchParams.get('q'),careers=urls.careers.searchParams.get('q');
 const checks={localIndeed:urls.indeed.hostname===domain,roleTranslation:[keyword,indeed].every(q=>q.includes(translation)),verifiedEmployerRoute:urls.careers.pathname==='/company-jobs'&&careers===role&&!!urls.careers.searchParams.get('country')&&!!urls.careers.searchParams.get('city'),noAutomaticAdjacentRoles:!(/Director|Head of/.test(keyword)&&!/Director|Head of/.test(role)),googleRoleParity:!keyword.includes(' OR ')||(()=>{const rolePart=keyword.startsWith('(')&&keyword.includes(')')?keyword.slice(1,keyword.indexOf(')')):keyword;const googleQuery=decodeURIComponent(urls.google.searchParams.get('q'));return rolePart.split(' OR ').every(term=>googleQuery.includes(term.replace(/[()]/g,'')))})(),noHorizontalOverflow:await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)};
 if(phase==='after')for(const [name,value]of Object.entries(checks))assert.ok(value,`${i+1} ${name}: ${keyword} / ${careers}`);
 rows.push({case:i+1,role,country,city,language,width,checks,links});await context.close();console.log(`AUDIT ${phase} ${i+1}/20 ${role}: ${JSON.stringify(checks)}`);
}}finally{await browser.close();}
await mkdir('docs/search-quality',{recursive:true});await writeFile(`docs/search-quality/${phase}.json`,JSON.stringify({phase,base,cases:rows},null,2)+'\n');
