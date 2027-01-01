import fs from 'node:fs';
import {metroLocations} from '../lib/nyc-market.ts';
const boards='a:abridge a:airwallex a:cohere a:decagon a:elevenlabs a:fireworks a:gamma a:harvey a:kalshi a:langchain a:lovable a:modal a:notion a:openai a:perplexity a:plaid a:polymarket a:ramp a:watershed a:zip achievementfirst adyen affirm alphasights anthropic appian asana betterhelp betterment bombas braze brex bseglobal buzzfeed cais charlesriverassociates charliehealth chime clear cockroachlabs coinbase coreweave databricks datadog discord doordashusa drsquatch duolingo elastic fanduel figma fiveringsllc flexport gemini generalatlantic glossier guidepoint gusto harrys healthie hellofresh icapitalnetwork imc janestreet justworks klaviyo lucidmotors lyft majorleaguebaseball mediabrands mixpanel mongodb nasdaq natera nearwatercapital nebius ogilvy okta onemedical oscar payoneer peloton pinterest point72 prosek purestorage reddit renttherunway robinhood samsara scaleai schonfeld seatgeek sofi spacex squarepointcapital squarespace stripe sweetgreen taboola talkspace thefarmersdog thenewyorktimes thetradedesk thirdbridge towerresearchcapital twitch vaynermedia verkada virtu voxmedia waymo wizinc wppmedia yext zetaglobal ziprecruiter zocdoc'.split(' ');
const path='data/nyc-openings.json', now=Date.now(), cache=process.argv.includes('--local');
const rows=[], failed=[];
async function get(url,file){
 if(cache)return JSON.parse(fs.readFileSync('/tmp/'+file+'.json','utf8'));
 const r=await fetch(url,{signal:AbortSignal.timeout(30000),headers:{Accept:'application/json'}});
 if(!r.ok)throw Error(String(r.status));
 return r.json();
}
const tracks=[
 ['Finance & accounting',/financ|budget|revenue|taxpayer|capital planning|accountant|accounting|audit|tax\b|investment|trader|trading|treasury|capital markets|banking|credit|actuar|portfolio|underwrit|quantitative|equity research|fp&a|payroll|bookkeep|budget/i],
 ['Data & analytics',/data|analyt|analyst|statistic|business intelligence|economist/i],
 ['Marketing & communications',/marketin|communications|journalis|editor|social media|advertis|brand|public relations|copywriter|reporter|content|design|creative/i],
 ['Healthcare & social services',/nurs|clinic|social work|health|counsel|therap|psycho|case manag|pharmac|physician|medical|community|direct care|pharmacy|family service|child welfare/i],
 ['Supply chain & operations',/supply|operation|procurement|logistic|transportation|vendor|purchas|fulfillment|warehouse|sourcing|planning|buyer/i],
 ['Software & IT',/software|cyber|desktop support|helpdesk|digital forensics|security engineer|full.?stack|platform engineer|infra|developer|machine learning|backend|frontend|technology|information system|network|cloud|\bIT\b|technical support|devops|computer|artificial intelligence|\bAI\b|SRE|QA\b/i],
 ['Engineering & science',/engineer|architect|scientist|laboratory|chemist|construct|environment|scientist|microbiolog|biolog|research|mechanic|electric/i],
 ['Education',/teacher|teach|school|tutor|education|professor|college aide|literacy/i],
 ['HR & administration',/human resources|recruit|talent|people |clerk|learning & development|administrat|assistant|coordinator|human capital|\bHR\b/i],
 ['Law & public policy',/legal|counsel|lawyer|adjudication|court clerk|attorney|policy|compliance|regulatory|investigator|paralegal/i],
 ['Business & sales',/business|sales|customer|account|product|project|client|partnership|success|strategy|program|commercial|consult/i],
];
function add(title,company,place,url,date,until,level){
 const location=metroLocations(place||'');
 if(!location||!title?.trim()||!company?.trim()||!url?.startsWith('https://')||!date||!(Date.parse(date)<=now&&Date.parse(date)>now-180*86400000))return;
 if(until&&!(Date.parse(until)>now))return;
 if(/talent (pool|community|network)|open application|general application|future opportunit|expression of interest|join our|prospect pool|resume drop|test posting|neurips 2026|summer 2026|fall 2026 internship|internal only|agency only|permanent only/i.test(title))return;
 const tagged=level!==undefined?['Student','Entry-Level'].includes(level):/\b(interns?|internship|graduates?|new grad|recent grad|early career|college grad|entry[- ]level|campus hire|class of 2027|trainee|apprentice|junior)\b/i.test(title)&&!/\b(senior|sr|director|principal|lead|staff engineer|VP)\b/i.test(title);
 const early=tagged&&(!/\b(manager|supervisor|senior|director|principal|physician|chief|sr|II|III|lead)\b/i.test(title)||/\b(intern|internship|junior|college aide)\b/i.test(title));
 rows.push({title:title.trim(),company:company.trim(),location,url,date,track:tracks.find(([,re])=>re.test(title))?.[0]||'Other',early,until:until||''});
}
async function employer(key){
 const ash=key.startsWith('a:'), name=key.replace(/^a:/,'');
 const feed=await get(ash?'https://api.ashbyhq.com/posting-api/job-board/'+name:'https://boards-api.greenhouse.io/v1/boards/'+name+'/jobs','nyc/'+key);
 for(const j of feed.jobs){
 if(ash){
 if(j.isListed===true&&j.jobUrl?.startsWith('https://jobs.ashbyhq.com/'+name+'/')&&j.jobUrl.endsWith('/'+j.id))
 add(j.title,({openai:'OpenAI',airwallex:'Airwallex',elevenlabs:'ElevenLabs',langchain:'LangChain'})[name]||name[0].toUpperCase()+name.slice(1),j.location,j.jobUrl,j.publishedAt);
 }else if(j.id&&j.absolute_url?.includes(String(j.id))&&j.internal_job_id)
 add(j.title,j.company_name,j.location.name,j.absolute_url,j.first_published,j.application_deadline);
 }
}
async function municipal(){
 let total=1;
 for(let offset=0;offset<total&&offset<5000;offset+=100){
 const page=await get('https://api.smartrecruiters.com/v1/companies/CityOfNewYork/postings?limit=100&offset='+offset,'smartny/'+offset);
 total=page.totalFound;
 for(const j of page.content){
 const fields=Object.fromEntries(j.customField.map(f=>[f.fieldLabel,f.valueLabel]));
 if(j.visibility!=='PUBLIC'||fields['Applicant Type']!=='External (NYC Careers)'||j.location.region!=='NY'||!/^\d+$/.test(j.id))continue;
 const end=fields['Expire Date'];
 add(j.name,fields.Agency||'City of New York',j.location.city+', NY','https://jobs.smartrecruiters.com/CityOfNewYork/'+j.id,j.releasedDate,end?end.slice(0,10)+'T23:59:59-04:00':'',fields.Experience||'Unknown');
 }
 if(!cache) await new Promise(r=>setTimeout(r,700));
 }
}
let next=0;
async function regional(name,region){
 const feed=await get('https://api.smartrecruiters.com/v1/companies/'+name+'/postings?country=us&region='+region+'&limit=100&offset=0',region.toLowerCase()+'/'+name);
 for(const j of feed.content){
 if(j.visibility!=='PUBLIC'||j.location.country!=='us'||j.location.region!==region||j.company.identifier!==name||!/^\d+$/.test(j.id))continue;
 const entry=['entry_level','internship'].includes(j.experienceLevel?.id);
 add(j.name,j.company.name,j.location.city+', '+region,'https://jobs.smartrecruiters.com/'+name+'/'+j.id,j.releasedDate,'',entry?'Entry-Level':undefined);
 }
}
const extra=['NY','NJ'].flatMap(region=>['KIPP','SGS','Eurofins','AbbVie','Equinox','RedBull'].map(name=>({name,region})));
for(const {name,region} of extra)try{await regional(name,region)}catch{failed.push(name+region)}
await Promise.all([municipal().catch(()=>failed.push('city')),...Array.from({length:5},async()=>{while(next<boards.length){const k=boards[next++];try{await employer(k)}catch{failed.push(k)}}})]);
const seen=new Set(),links=new Set();
const jobs=rows.sort((a,b)=>Number(b.early)-Number(a.early)||Date.parse(b.date)-Date.parse(a.date)).filter(j=>{
 const key=[j.company,j.title,j.location].join('|').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}|]/gu,'');
 if(seen.has(key)||links.has(j.url))return false;
 seen.add(key);links.add(j.url);return true;
});
console.log(jobs.length,jobs.filter(j=>j.early).length,failed);
if(failed.length>boards.length*.2||jobs.length<2000||(fs.existsSync(path)&&jobs.length<JSON.parse(fs.readFileSync(path)).jobs.length*.8))throw Error('Partial refresh');
fs.writeFileSync(path,JSON.stringify({checked:new Date(now).toISOString(),jobs}));
