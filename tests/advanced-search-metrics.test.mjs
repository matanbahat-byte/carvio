import test from 'node:test';
import assert from 'node:assert/strict';
import { ROLE_FAMILIES, classifySearchRole } from '../lib/search-intent-analytics.ts';
import { analyticsLanguage, deviceClass, searchResult, supplyTier, unmetSearchDemand } from '../lib/advanced-search-metrics.ts';

test('Hebrew and English group by role while preserving seniority', () => {
 for (const [he,en,family] of [
  ['מהנדסת תוכנה','Software Engineer','software_development'], ['מנהלת מוצר','Product Manager','product_management'],
  ['מדען נתונים','Data Scientist','data_ai'], ['רואת חשבון','Accountant','finance'], ['מגייסת','Recruiter','hr_recruitment'],
  ['מנהלת שרשרת אספקה','Supply Chain Manager','supply_chain_logistics'], ['מנהל תפעול','Operations Manager','operations'],
  ['מנהלת שיווק','Marketing Manager','marketing'], ['מנהלת מכירות','Sales Manager','sales'],
  ['מנהלת הצלחת לקוחות','Customer Success Manager','customer_success'], ['אנליסטית סייבר','Security Analyst','cybersecurity'],
  ['מהנדסת חומרה','Hardware Engineer','engineering_hardware'], ['מנהלת משרד','Office Manager','administration'],
  ['עורכת דין','Legal Counsel','legal'], ['סטודנטית','Student','students_entry_level'], ['מנכ״ל','CEO','executive_management'],
 ]) {
  assert.equal(classifySearchRole(he).role,classifySearchRole(en).role);
  assert.equal(classifySearchRole(he).family,family);
  assert.equal(classifySearchRole(en).language,'en');
  assert.equal(classifySearchRole(he).language,'he');
 }
 assert.equal(ROLE_FAMILIES.length,17);
 assert.deepEqual(classifySearchRole('מהנדסת תוכנה בכירה'),{role:'software engineer',seniority:'senior',family:'software_development',language:'he'});
 assert.equal(classifySearchRole('Junior Software Engineer').seniority,'junior');
 assert.equal(classifySearchRole('HR Director').seniority,'director');
});

test('no raw or partially-redacted arbitrary query survives', () => {
 for(const phrase of ['Senior Developer Jane Doe','Product Manager jane@secret.test','Product Manager 050-123-4567','https://example.test/role','Data Analyst (Rachel)','שכנה שלי מנהלת מוצר','Unknown Talent Role']) {
  const result=classifySearchRole(phrase);
  assert.equal(result.role,null);
  assert.equal(result.family,'other');
  assert.equal(result.seniority,null);
  assert.doesNotMatch(JSON.stringify(result),/jane|Rachel|secret|123|https|שלי/);
 }
});

const result=(direct,related=0)=>searchResult({state:'indexed',total:direct+related,shown:Math.min(direct+related,3),direct,companies:direct+related?1:0,elapsedMs:45.1});
test('supply tiers use direct results, not related results or unobserved sources', () => {
 for(const [count,tier] of [[0,'critical'],[1,'low'],[3,'low'],[4,'medium'],[10,'medium'],[11,'good'],[30,'good'],[31,'high']]) assert.equal(supplyTier(result(count,2)),tier);
 assert.deepEqual(result(0,2),{state:'indexed',total:2,shown:2,direct:0,related:2,companies:1,elapsedMs:45});
 for(const state of ['external_unknown','failed','unobserved']) {const payload=searchResult({state});assert.equal(supplyTier(payload),null);assert.equal(payload.direct,null);}
 assert.equal(searchResult({state:'indexed',total:2,shown:3,direct:0,companies:1}).state,'unobserved');
});

test('demand totals unique actors and excludes retries, automation, missing coverage and unknown intent',()=>{
 const intent=classifySearchRole('Data Analyst');
 const rows=[
  {id:'1',actor:'a',intent,searchCountry:'IL',region:'tel_aviv',result:result(0,3)},
  {id:'1',actor:'a',intent,searchCountry:'IL',region:'tel_aviv',result:result(0,3)},
  {id:'2',actor:'a',intent,searchCountry:'IL',region:'tel_aviv',result:result(1)},
  {id:'3',actor:'b',intent,searchCountry:'IL',region:'tel_aviv',result:result(2)},
  {id:'4',actor:'c',intent,searchCountry:'IL',region:'tel_aviv',result:result(8)},
  {id:'5',actor:'d',intent,searchCountry:'US',region:null,result:searchResult({state:'external_unknown'})},
  {id:'6',actor:'e',intent,searchCountry:'IL',region:'tel_aviv',result:result(0),excluded:true},
  {id:'7',actor:'e',intent,searchCountry:'IL',region:'tel_aviv',result:result(0)},
  {id:'8',actor:'f',intent:classifySearchRole('unknown query'),searchCountry:'IL',region:null,result:result(0)},
 ];
 const actual=unmetSearchDemand(rows);
 assert.equal(actual.withoutCoverage,1);assert.equal(actual.unclassifiable,1);
 assert.deepEqual(actual.priorities.map(p=>[p.priority,p.uniqueActors,p.unmetActors,p.coveredSearches,p.criticalSearches,p.lowSearches]),[[3,3,2,4,1,2]]);
});

test('device and browser language are coarse, missing signals remain Unknown', () => {
 assert.equal(deviceClass('Mozilla iPad Mobile','?1'),'tablet');
 assert.equal(deviceClass('Mozilla Linux Android 14','?0'),'tablet');
 assert.equal(deviceClass('Mozilla Android Mobile','?1'),'mobile');
 assert.equal(deviceClass('Mozilla X11'),'desktop');
 assert.equal(deviceClass(''),'unknown');
 assert.equal(analyticsLanguage('iw-IL,he;q=0.7'),'he');
 assert.equal(analyticsLanguage('en-US,en;q=0.7'),'en');
 assert.equal(analyticsLanguage('de-DE,de;q=0.7'),'de');
 assert.equal(analyticsLanguage('sv-SE'),'other');
 assert.equal(analyticsLanguage('Jane@example.test'),null);
});

import { entryDimensions, publicSearchDimensions, workspaceSearchDimensions } from '../lib/advanced-analytics-dimensions.ts';
import { publicSearchReceipt, readPublicSearchReceiptDetails } from '../lib/public-search-measurement.ts';
test('entry strips unapproved tags and keeps country separate from searched country', () => {
 const headers=new Headers({'x-vercel-ip-country':'US','x-vercel-forwarded-for':'192.0.2.1','accept-language':'he-IL,en;q=0.5','user-agent':'Mobile','referer':'https://www.linkedin.com/sensitive-id?payload=private'});
 const url=new URL('https://carvio.test/find?q=private-name&utm_source=linkedin&utm_medium=organic_social&utm_campaign=carvio_p0&utm_content=comment&utm_term=private@example.test');
 const entry=entryDimensions({headers,url,environment:'production',analyticsAllowed:true});
 assert.deepEqual(entry,{visitorCountry:'US',browserLanguage:'he',device:'mobile',source:'linkedin',confidence:'tagged',landing:'find',campaign:{source:'linkedin',medium:'organic_social',campaign:'carvio_p0',content:'comment'}});
 const intent=publicSearchDimensions({role:'מנהלת מוצר',country:'ישראל',location:'תל אביב',selection:'default'});
 assert.equal(intent.searchCountry,'IL');assert.equal(intent.region,'tel_aviv');assert.equal(intent.intent.role,'product manager');assert.equal(intent.remote,null);
 assert.doesNotMatch(JSON.stringify(entry),/private|192\.0\.2\.1|sensitive/);
 assert.equal(entryDimensions({headers,url,analyticsAllowed:true}).visitorCountry,null);
 assert.equal(entryDimensions({headers,url,environment:'production',analyticsAllowed:null}),null);
 url.searchParams.append('utm_content','private');
 assert.equal(entryDimensions({headers,url,environment:'production',analyticsAllowed:true}).campaign,null);
 headers.set('sec-gpc','1');
 assert.equal(entryDimensions({headers,url,environment:'production',analyticsAllowed:true}),null);
 headers.delete('sec-gpc');headers.set('user-agent','HeadlessChrome');
 assert.equal(entryDimensions({headers,url,environment:'production',analyticsAllowed:true}),null);
});

test('opaque search ID can extend same receipt without putting query or ID into a URL', () => {
 const stamp='2026-12-22T15:10:00.000Z', now=Date.parse(stamp)+1000, id='f0c1202e-adbc-4dda-814a-1dc4cfec55c6';
 const pending=publicSearchReceipt(stamp,'home',{searchId:id,countrySelection:'explicit'});
 assert.deepEqual(readPublicSearchReceiptDetails(pending,stamp,now),{surface:'home',searchId:id,countrySelection:'explicit'});
 assert.deepEqual(readPublicSearchReceiptDetails(publicSearchReceipt(stamp,'home'),stamp,now),{surface:'home',searchId:null,countrySelection:null});
 assert.equal(readPublicSearchReceiptDetails(pending,'2026-12-22T15:10:00.200Z',now),null);
 assert.equal(readPublicSearchReceiptDetails(pending,stamp,now+600000),null);
 const malformed=publicSearchReceipt(stamp,'home',{searchId:'private@example.test',countrySelection:'explicit'});
 assert.deepEqual(readPublicSearchReceiptDetails(malformed,stamp,now),{surface:'home',searchId:null,countrySelection:null});
});

import { FUNNEL_STEPS, israelMetricDay, orderedConversionFunnel, summarizeRetention } from '../lib/advanced-retention-funnel.ts';
test('retention uses completed Israel days, distinct actors and maximum cumulative heartbeat',()=>{
 assert.equal(israelMetricDay(new Date('2026-12-22T22:00:01Z')),'2026-12-23');
 const days=new Set(Array.from({length:8},(_,i)=>`2026-12-${13+i}`));
 const visits=[
  {actor:'a',session:'a1',day:'2026-12-13',firstObserved:true},{actor:'b',session:'b1',day:'2026-12-13',firstObserved:true},
  {actor:'a',session:'a2',day:'2026-12-14',firstObserved:false},
  {actor:'a',session:'a3',day:'2026-12-20',firstObserved:false,activeSeconds:55},{actor:'a',session:'a3',day:'2026-12-20',firstObserved:false,activeSeconds:90},
  {actor:'c',session:'c1',day:'2026-12-20',firstObserved:true,activeSeconds:30},{actor:'d',session:'d1',day:'2026-12-20',firstObserved:false,activeSeconds:30,excluded:true},
 ];
 const coverage={entryDays:days,activeTimeDays:new Set(['2026-12-20'])};
 const metrics=summarizeRetention({visits,coverage,day:'2026-12-20',cohortDay:'2026-12-13'});
 assert.deepEqual({dau:metrics.dau,wau:metrics.wau,mau:metrics.mau,d1:metrics.d1,d7:metrics.d7,d14:metrics.d14,median:metrics.medianActiveSeconds,mean:metrics.averageActiveSeconds,new:metrics.newVisitors,returning:metrics.returningVisitors},{dau:2,wau:2,mau:null,d1:0.5,d7:0.5,d14:null,median:60,mean:60,new:1,returning:1});
 days.delete('2026-12-15');
 const unavailable=summarizeRetention({visits,coverage,day:'2026-12-20',cohortDay:'2026-12-13'});
 assert.equal(unavailable.d7,null);assert.equal(unavailable.wau,null);assert.equal(unavailable.d1,0.5);
});

test('funnel requires ordered stages and stops rates at a stage without coverage',()=>{
 const coverage=new Set(FUNNEL_STEPS.filter(s=>s!=='signup_complete'));
 const signals=[...FUNNEL_STEPS.map((step,at)=>({step,at,actor:'a'})),
  {step:'entry',at:2,actor:'b'},{step:'search_start',at:1,actor:'b'},
  {step:'entry',at:0,actor:'c',excluded:true},{step:'search_start',at:1,actor:'c'},
 ];
 const funnel=orderedConversionFunnel(signals,coverage);
 assert.deepEqual(funnel.slice(0,2),[{step:'entry',reached:2,conversion:null,abandonment:null},{step:'search_start',reached:1,conversion:.5,abandonment:.5}]);
 assert.equal(funnel[7].reached,1);assert.equal(funnel[8].reached,null);assert.equal(funnel[9].conversion,null);
});

import { advancedReportRange, comparablePercentChange } from '../lib/advanced-report-range.ts';
test('admin presets use calendar days and matched period lengths, reject invalid ranges',()=>{
 const now=new Date('2026-12-22T22:20:00Z');
 assert.deepEqual(advancedReportRange({range:'7d'},now),{preset:'7d',today:'2026-12-23',from:'2026-12-17',to:'2026-12-23',previousFrom:'2026-12-10',previousTo:'2026-12-16',invalidCustom:false});
 assert.equal(advancedReportRange({range:'custom',from:'2026-11-31',to:'2026-12-22'},now).invalidCustom,true);
 assert.equal(advancedReportRange({range:'custom',from:'2026-10-01',to:'2026-12-24'},now).invalidCustom,true);
 assert.equal(advancedReportRange({range:'custom',from:'2026-12-09',to:'2026-12-11'},now).previousFrom,'2026-12-06');
 assert.equal(comparablePercentChange(27,20),.35);
 assert.equal(comparablePercentChange(0,20),-1);
 assert.equal(comparablePercentChange(20,0),null);
 assert.equal(comparablePercentChange(null,20),null);
});

import { toAdvancedDashboardModel } from '../lib/advanced-dashboard-model.ts';
test('dashboard adapter preserves unknown, verified zero and bounded labeled values without rendering raw fields',()=>{
 const model=toAdvancedDashboardModel({current:{guestActors:3,accountActors:0,searches:null},previous:{guestActors:0,accountActors:null,searches:5},verifiedThrough:'2026-12-20',
  traffic:[{visitor_country:'US',guest_visits:0,account_visits:2,current_visits:2,previous_visits:1}],
  roles:[{canonical_role:'owner@private.example',seniority:'secret user',searches:1,actors:1}],
  outcomes:{indexed_nonempty:3,indexed_zero:0,failed:0,external_unknown:2,unobserved:1},
  retention:[{actor_type:'guest',dau:3,d7:.25,median_active_seconds:90}],
  email:{sent:0,failed:null,skipped:1},
 },'en');
 assert.deepEqual(model.current,{guestDau:3,accountDau:0,searches:null});
 assert.deepEqual(model.tables.traffic.rows[0],['United States',0,2,{percent:1}]);
 assert.deepEqual(model.tables.roles.rows[0],[null,null,1,1]);
 assert.deepEqual(model.tables.retention.rows.find(r=>r[0]==='D7 retention'),['D7 retention',{percent:.25},null]);
 assert.deepEqual(model.tables.alerts.rows.map(r=>r[3]),[null,0,null,1]);
 assert.doesNotMatch(JSON.stringify(model),/owner@|secret user/);
 assert.equal(toAdvancedDashboardModel(null,'he').current.accountDau,null);
});

test('workspace only records actual bounded filters and does not interpret private words as industry or geography',()=>{
 const selected=workspaceSearchDimensions({role:'Senior Data Scientist',country:'Israel',location:'Tel Aviv',selection:'explicit',workModel:'Remote',employmentType:'Part-time',seniority:'Mid-Senior level',industry:'בריאות',datePosted:'Past week',radius:'25',skills:'private skills list',skillsMode:'required',exclude:'private employer'});
 assert.deepEqual(selected.intent,{role:'data scientist',family:'data_ai',seniority:'senior',language:'en'});
 assert.equal(selected.workModel,'remote');assert.equal(selected.remote,true);assert.equal(selected.industry,'healthcare');
 assert.equal(selected.employment,'part_time');assert.equal(selected.experienceYears,null);assert.equal(selected.additionalCountries,null);
 assert.deepEqual(selected.filters,{requestedSeniority:'mid_senior',datePosted:'7d',radiusKm:25,skillsRequired:true,hasExclusions:true});
 assert.doesNotMatch(JSON.stringify(selected),/private|employer|skills list/);
 const covered=searchResult({state:'indexed',total:0,direct:0,companies:0});
 assert.equal(covered.state,'indexed');assert.equal(covered.shown,null);assert.equal(supplyTier(covered),'critical');
});
