import test from 'node:test';
import assert from 'node:assert/strict';
import { selectRadarJobs, configureRadarEmailFallback } from '../lib/job-radar-selection.ts';
const now = new Date('2026-11-27T09:00:00Z');
const board = {provider:'greenhouse',token:'fixture',company:'Fixture only'};
const job = (id, patch={}) => ({id,title:'Recruitment Manager',location:{name:'Tel Aviv, Israel'},absolute_url:`https://boards.greenhouse.io/fixture/jobs/${id}`,first_published:'2026-11-26T00:00:00Z',...patch});
const base = {subscription:{enabled:true,consentVersion:'job-radar-v1',preferences:{role:'מנהלת גיוס',country:'ישראל',city:'תל אביב',seniority:''}},sent:[],now,approvedBoards:[{board,permissionReference:'fixture-only'}]};
const run = (jobs, patch={}) => selectRadarJobs({...base,snapshots:[{board,fetchedAt:now.toISOString(),payload:{jobs}}],...patch});
test('a combined data and BI search treats each title as an alternative',()=>{
 const p={...base.subscription,preferences:{...base.subscription.preferences,role:'Data Engineer, BI Developer'}};
 const result=run([job(1,{title:'Data Engineer'}),job(2,{title:'BI Engineer'}),job(3,{title:'Data Scientist'})],{subscription:p});
 assert.deepEqual(result.jobs.map(x=>x.title),['Data Engineer','BI Engineer']);
});
test('explicit hybrid and senior preferences require matching employer evidence',()=>{
 const hybrid={...base.subscription,preferences:{...base.subscription.preferences,role:'HRBP',workModel:'היברידי'}};
 // An unstated work model is not evidence against the preference (Greenhouse carries no workplaceType);
 // an explicit OnSite or a remote-only description is.
 assert.deepEqual(run([job(1,{title:'HR Business Partner',workplaceType:'Hybrid'}),job(2,{title:'HR Business Partner',workplaceType:'OnSite'}),job(3,{title:'HR Business Partner'})],{subscription:hybrid}).jobs.map(x=>x.id),['greenhouse:fixture:1','greenhouse:fixture:3']);
 assert.equal(run([job(4,{title:'HR Business Partner',content:'This role is fully remote.'})],{subscription:hybrid}).jobs.length,0);
 const senior={...base.subscription,preferences:{...base.subscription.preferences,role:'User Acquisition',seniority:'Senior'}};
 assert.deepEqual(run([job(1,{title:'User Acquisition Manager',content:'5+ years of experience in user acquisition'}),job(2,{title:'User Acquisition Director'}),job(3,{title:'User Acquisition Manager',content:'2–4 years of experience'})],{subscription:senior}).jobs.map(x=>x.id),['greenhouse:fixture:1']);
});
test('production defaults block unapproved sources and never return search links',()=>{
 assert.deepEqual(run([job(1)],{approvedBoards:[]}).blockers,['no_authorized_source']);
 assert.equal(run([job(1,{absolute_url:'https://linkedin.com/jobs/search/?keywords=HR'})]).jobs.length,0);
});
test('Hebrew preferences match English equivalent titles and locations; capped at five',()=>{
 const result=run(Array.from({length:8},(_,i)=>job(i+1,{title:i%2?'Talent Acquisition Manager':'מנהלת גיוס'})));
 assert.equal(result.jobs.length,5);
 assert.equal(run([job(1)],{subscription:{...base.subscription,preferences:{role:'Recruitment Manager',country:'Israel',city:'Tel Aviv',seniority:''}}}).jobs.length,1);
});
test('wrong country, city, role, unknown dates and future dates stay excluded at every tier',()=>{
 const invalid=[job(1,{location:{name:'Tel Aviv, Germany'}}),job(2,{location:{name:'Haifa, Israel'}}),job(3,{title:'Product Manager'}),job(4,{first_published:null}),job(5,{first_published:'2026-12-01'}),job(7,{title:'Product Manager',first_published:'2026-08-01'})];
 assert.equal(run(invalid).jobs.length,0);
});
test('allowlisted Israel-only city names count as Israel evidence unless a foreign country is named',()=>{
 const anywhere={subscription:{...base.subscription,preferences:{...base.subscription.preferences,city:''}}};
 assert.equal(run([job(1,{location:{name:'Herzliya'}})],anywhere).jobs.length,1);
 assert.equal(run([job(1,{location:{name:'Tel Aviv'}})],anywhere).jobs.length,1);
 assert.equal(run([job(1,{location:{name:'Ramat Gan'}})],anywhere).jobs.length,1);
 assert.equal(run([job(1,{location:{name:'Herzliya, Germany'}})],anywhere).jobs.length,0);
});
test('deep fill admits titles carrying every significant token of one role term, in any wording',()=>{
 const sales={subscription:{...base.subscription,preferences:{role:'Sales Manager',country:'Israel',city:'',seniority:''}}};
 assert.deepEqual(run([job(1,{title:'Sales Enablement Manager',first_published:'2026-09-01T00:00:00Z'})],sales).jobs.map(j=>j.id),['greenhouse:fixture:1']);
 assert.equal(run([job(1,{title:'Enablement Manager',first_published:'2026-09-01T00:00:00Z'})],sales).jobs.length,0);
 const recruit={subscription:{...base.subscription,preferences:{role:'מנהלת גיוס',country:'ישראל',city:'',seniority:''}}};
 assert.deepEqual(run([job(1,{title:'Talent Acquisition Partner',first_published:'2026-11-08T00:00:00Z'})],recruit).jobs.map(j=>j.id),['greenhouse:fixture:1']);
});
test('employer-hosted postings that differ only in the job-id query param are not false duplicates',()=>{
 const j1=job(111,{title:'Data Scientist',absolute_url:'https://www.riskified.com/careers/job-description/?gh_jid=111',first_published:'2026-11-20T00:00:00Z'});
 const j2=job(222,{title:'Senior Data Scientist',absolute_url:'https://www.riskified.com/careers/job-description/?gh_jid=222',first_published:'2026-11-19T00:00:00Z'});
 const p={subscription:{...base.subscription,preferences:{role:'Data Science',country:'Israel',city:'',seniority:''}}};
 assert.deepEqual(run([j1,j2],p).jobs.map(j=>j.id),['greenhouse:fixture:111','greenhouse:fixture:222']);
});
test('postings older than the deep-fill window stay excluded at every tier',()=>{
 assert.equal(run([job(1,{first_published:'2026-07-01'})]).jobs.length,0);
});
test('scarce direct matches fill up to three with the closest jobs: seniority relaxed, newest fill first',()=>{
 const direct=job(1);
 const recentSenior=job(2,{title:'Senior Recruitment Manager',first_published:'2026-11-20T00:00:00Z'});
 const oldPlain=job(3,{title:'Talent Acquisition Manager',first_published:'2026-10-20T00:00:00Z'});
 const deepSenior=job(4,{title:'Senior Recruiting Manager',first_published:'2026-08-20T00:00:00Z'});
 const result=run([deepSenior,oldPlain,recentSenior,direct]);
 assert.deepEqual(result.jobs.map(j=>j.id),['greenhouse:fixture:1','greenhouse:fixture:2','greenhouse:fixture:3']);
});
test('fill only tops up to three and never displaces or pads direct matches',()=>{
 const directs=[job(1),job(2),job(3),job(4)];
 const fill=[job(5,{title:'Senior Recruitment Manager'}),job(6,{first_published:'2026-09-15T00:00:00Z'})];
 assert.deepEqual(run([...fill,...directs]).jobs.map(j=>j.id),['greenhouse:fixture:1','greenhouse:fixture:2','greenhouse:fixture:3','greenhouse:fixture:4']);
 const two=[job(1),job(2)];
 assert.deepEqual(run([...fill,...two]).jobs.map(j=>j.id),['greenhouse:fixture:1','greenhouse:fixture:2','greenhouse:fixture:5']);
});
test('uses latest active board snapshot and rejects stale, malformed or failed sources',()=>{
 assert.equal(run([job(1)],{snapshots:[{board,fetchedAt:'2026-11-27T08:00:00Z',payload:{jobs:[job(1)]}}]}).jobs.length,0);
 assert.equal(run([job(1)],{snapshots:[{board,fetchedAt:now.toISOString(),payload:null}]}).jobs.length,0);
 assert.equal(run([]).jobs.length,0);
});
test('deduplicates tracked postings and sent IDs or canonical URLs',()=>{
 const result=run([job(1),job(1,{absolute_url:'https://boards.greenhouse.io/fixture/jobs/1?utm_source=x'}),job(2),job(3)],{sent:[{id:'greenhouse:fixture:2',url:'https://example.org/jobs/2'},{id:'old-id',url:'https://boards.greenhouse.io/fixture/jobs/3?source=email'}]});
 assert.deepEqual(result.jobs.map(j=>j.id),['greenhouse:fixture:1']);
});
test('missing consent or history fails closed, histories are per user',()=>{
 assert.equal(run([job(1)],{subscription:{...base.subscription,enabled:false}}).jobs.length,0);
 assert.equal(run([job(1)],{sent:null}).jobs.length,0);
 assert.equal(run([job(1)],{sent:[{id:'greenhouse:fixture:1',url:'https://boards.greenhouse.io/fixture/jobs/1'}]}).jobs.length,0);
 assert.equal(run([job(1)]).jobs.length,1);
});
test('owner-requested role families: legal counsel, researcher, ML engineer match English titles',()=>{
 const legal={subscription:{...base.subscription,preferences:{role:'יועץ משפטי',country:'ישראל',city:'',seniority:''}}};
 assert.deepEqual(run([job(1,{title:'Legal Counsel'}),job(2,{title:'Legal & Compliance Counsel'}),job(3,{title:'Product Manager'})],legal).jobs.map(j=>j.id),['greenhouse:fixture:1','greenhouse:fixture:2']);
 const researcher={subscription:{...base.subscription,preferences:{role:'חוקר ראייה וקוגניציה',country:'Israel',city:'',seniority:''}}};
 assert.deepEqual(run([job(1,{title:'Threat Researcher',first_published:'2026-09-15T00:00:00Z'}),job(2,{title:'Product Manager'})],researcher).jobs.map(j=>j.id),['greenhouse:fixture:1']);
 const ds={subscription:{...base.subscription,preferences:{role:'Data Science',country:'Israel',city:'',seniority:''}}};
 assert.deepEqual(run([job(1,{title:'Machine Learning Engineer'}),job(2,{title:'Legal Counsel'})],ds).jobs.map(j=>j.id),['greenhouse:fixture:1']);
});
test('widened families: HRBP reaches Talent Acquisition and HR Operations; SCM reaches Procurement; DS reaches Data Engineer',()=>{
 const hrbp={subscription:{...base.subscription,preferences:{role:'Hrbp',country:'Israel',city:'',seniority:''}}};
 assert.deepEqual(run([job(1,{title:'Talent Acquisition Coordinator'}),job(2,{title:'HR Operations'}),job(3,{title:'Backend Engineer'})],hrbp).jobs.map(j=>j.id),['greenhouse:fixture:1','greenhouse:fixture:2']);
 const scm={subscription:{...base.subscription,preferences:{role:'Supply Chain Manager',country:'Israel',city:'',seniority:''}}};
 assert.deepEqual(run([job(1,{title:'Global Procurement Manager'}),job(2,{title:'Backend Engineer'})],scm).jobs.map(j=>j.id),['greenhouse:fixture:1']);
 const ds={subscription:{...base.subscription,preferences:{role:'Data Science',country:'Israel',city:'',seniority:''}}};
 assert.deepEqual(run([job(1,{title:'Data Engineer'}),job(2,{title:'Backend Engineer'})],ds).jobs.map(j=>j.id),['greenhouse:fixture:1']);
});
test('metro areas: a Tel Aviv subscriber also sees nearby Gush Dan towns, distant cities stay excluded',()=>{
 const rg=run([job(11,{location:{name:'Ramat Gan'}})],{}).jobs.length;
 const gv=run([job(12,{location:{name:'Givatayim, Israel'}})],{}).jobs.length;
 const hf=run([job(13,{location:{name:'Haifa, Israel'}})],{}).jobs.length;
 assert.equal(rg,1);assert.equal(gv,1);assert.equal(hf,0);
 const hg=run([job(14,{location:{name:'Tel Aviv'}})],{subscription:{...base.subscription,preferences:{...base.subscription.preferences,city:'חיפה'}}}).jobs.length;
 assert.equal(hg,0);
});


test('project manager seekers match project and program titles across languages, never product manager',()=>{
  const pm={subscription:{...base.subscription,preferences:{role:'מנהל פרויקט',country:'ישראל',city:'',seniority:''}}};
  const result=run([job(1,{title:'Technical Project Manager'}),job(2,{title:'Program Manager, Engineering Operations'}),job(3,{title:'Product Manager'}),job(4,{title:'מנהל פרויקטים'})],pm);
  assert.deepEqual(result.jobs.map(j=>j.id).sort(),['greenhouse:fixture:1','greenhouse:fixture:2','greenhouse:fixture:4']);
});

test('Hebrew role terms reach the English titles employer boards publish',()=>{
 const legal={...base.subscription,preferences:{...base.subscription.preferences,role:'יועץ משפטי',city:''}};
 assert.deepEqual(run([job(1,{title:'Legal Counsel'}),job(2,{title:'Product Manager'})],{subscription:legal}).jobs.map(x=>x.id),['greenhouse:fixture:1']);
 const procurement={...base.subscription,preferences:{...base.subscription.preferences,role:'מנהל רכש',city:''}};
 assert.equal(run([job(1,{title:'Procurement Manager'})],{subscription:procurement}).jobs.length,1);
});

test('a Hebrew city outside the old list matches the same city written in English',()=>{
 const beer={...base.subscription,preferences:{...base.subscription.preferences,role:'Project Coordinator',city:'באר שבע'}};
 assert.equal(run([job(1,{title:'Project Coordinator',location:{name:'Beer Sheva, Israel'}})],{subscription:beer}).jobs.length,1);
 // A different city no longer silently disappears: it comes back only as a labelled close match.
 const far=run([job(2,{title:'Project Coordinator',location:{name:'Tel Aviv, Israel'}})],{subscription:beer}).jobs;
 assert.ok(far.every(x=>x.matchQuality==='close'));
});

test('same-family terms only fill the lowest tier, so a direct match outranks them',()=>{
 const p={...base.subscription,preferences:{...base.subscription.preferences,role:'Backend Engineer',city:'',seniority:''}};
 const jobs=[job(1,{title:'Software Engineer',first_published:'2026-11-27T00:00:00Z'}),job(2,{title:'Backend Engineer',first_published:'2026-11-20T00:00:00Z'})];
 assert.deepEqual(run(jobs,{subscription:p}).jobs.map(x=>x.id),['greenhouse:fixture:2','greenhouse:fixture:1']);
});

test('a seniority word the matcher does not recognise does not exclude every posting',()=>{
 const management={...base.subscription,preferences:{...base.subscription.preferences,role:'מנהל רכש',city:'',seniority:'ניהול'}};
 assert.equal(run([job(1,{title:'Procurement Manager'})],{subscription:management}).jobs.length,1);
 // A recognised level still constrains: Junior keeps only entry titles.
 const junior={...base.subscription,preferences:{...base.subscription.preferences,role:'Project Coordinator',city:'',seniority:'Junior'}};
 assert.equal(run([job(2,{title:'Project Coordinator'}),job(3,{title:'Junior Project Coordinator'})],{subscription:junior}).jobs.map(x=>x.id).includes('greenhouse:fixture:2'),false);
});

test('with no direct or same-family match, adjacent roles come back marked as close matches',()=>{
 const ua={...base.subscription,preferences:{...base.subscription.preferences,role:'user acquisition',city:'',seniority:'Senior'}};
 const result=run([job(1,{title:'Growth Marketing Manager'}),job(2,{title:'Head of Digital Marketing'}),job(3,{title:'Backend Engineer'})],{subscription:ua});
 assert.equal(result.jobs.length,2);
 assert.ok(result.jobs.every(j=>j.matchQuality==='close'));
 assert.ok(result.jobs.every(j=>j.title!=='Backend Engineer'));
});

test('the city radius widens only when nothing matches nearby, and the result stays marked close',()=>{
 const beer={...base.subscription,preferences:{...base.subscription.preferences,role:'Project Coordinator',city:'באר שבע',seniority:''}};
 const result=run([job(1,{title:'Project Coordinator',location:{name:'Herzliya, Israel'}}),job(2,{title:'Project Coordinator',location:{name:'Berlin, Germany'}})],{subscription:beer});
 assert.deepEqual(result.jobs.map(x=>x.id),['greenhouse:fixture:1']);
 assert.equal(result.jobs[0].matchQuality,'close');
});

test('a direct match is never downgraded and the close pass never runs when something matched',()=>{
 const beer={...base.subscription,preferences:{...base.subscription.preferences,role:'Project Coordinator',city:'באר שבע',seniority:''}};
 const result=run([job(1,{title:'Project Coordinator',location:{name:'Beer Sheva, Israel'}}),job(2,{title:'Project Coordinator',location:{name:'Herzliya, Israel'}})],{subscription:beer});
 assert.deepEqual(result.jobs.map(x=>x.id),['greenhouse:fixture:1']);
 assert.equal(result.jobs[0].matchQuality,undefined);
});
// Production evidence (29 Dec dry run): a junior engineer in Ashkelon, a QA manager and a lab manager
// each had same-family postings in the pool and received nothing, because their role phrase had no
// family entry. These two tests pin the fallback and the rule that a direct match still wins.
test('a role phrase with no close family used to end in silence; junior engineering and QA now fall back to same-family roles marked close',()=>{
 // 28 Dec production: 58 software roles open in Israel and a junior engineer got nothing, because
 // "Junior Software Engineer" had no family entry and every posting was outside his city.
 const junior={...base.subscription,preferences:{role:'Junior Software Engineer',country:'Israel',city:'Ashkelon',seniority:''}};
 const software=run([job(1,{title:'Senior Software Engineer',location:{name:'Tel Aviv, Israel'}})],{subscription:junior});
 assert.equal(software.jobs.length,1);
 assert.equal(software.jobs[0].matchQuality,'close');
 const qa={...base.subscription,preferences:{role:'מנהל QA',country:'Israel',city:'',seniority:''}};
 const qaResult=run([job(2,{title:'Multilayer Systems QA Team Lead',location:{name:'Raanana, Israel'}})],{subscription:qa});
 assert.equal(qaResult.jobs.length,1);
 assert.equal(qaResult.jobs[0].matchQuality,'close');
});
test('the new families never outrank or replace a direct match',()=>{
 const junior={...base.subscription,preferences:{role:'Junior Software Engineer',country:'Israel',city:'Tel Aviv',seniority:''}};
 const result=run([job(3,{title:'Software Engineer',location:{name:'Tel Aviv, Israel'}}),job(4,{title:'Senior Software Engineer',location:{name:'Herzliya, Israel'}})],{subscription:junior});
 assert.equal(result.jobs[0].matchQuality,undefined);
 assert.equal(result.jobs[0].title,'Software Engineer');
});

test('last resort: with no approved email provider nothing is added, so the old contract holds', () => {
  const plumber={...base.subscription,preferences:{...base.subscription.preferences,role:'אינסטלטור',city:''}};
  configureRadarEmailFallback([{id:'greenhouse:acme:900',provider:'greenhouse',company:'Acme',title:'Maintenance Engineer',location:'Tel Aviv, Israel',url:'https://job-boards.greenhouse.io/acme/jobs/900',postedAt:'2026-11-26T00:00:00Z'}]);
  assert.equal(run([job(1,{title:'Recruitment Manager'})],{subscription:plumber,fallbackProviders:[]}).jobs.length,0);
});

test('last resort: an approved provider supplies labelled close jobs from the published index', () => {
  const plumber={...base.subscription,preferences:{...base.subscription.preferences,role:'אינסטלטור',city:''}};
  const index=[
    {id:'greenhouse:acme:900',provider:'greenhouse',company:'Acme',title:'Maintenance Engineer',location:'Tel Aviv, Israel',url:'https://job-boards.greenhouse.io/acme/jobs/900',postedAt:'2026-11-25T00:00:00Z'},
    {id:'greenhouse:acme:901',provider:'greenhouse',company:'Acme',title:'Installation Technician',location:'Haifa, Israel',url:'https://job-boards.greenhouse.io/acme/jobs/901',postedAt:'2026-11-26T00:00:00Z'},
    {id:'greenhouse:acme:902',provider:'greenhouse',company:'Acme',title:'Third Role',location:'Israel',url:'https://job-boards.greenhouse.io/acme/jobs/902',postedAt:'2026-11-24T00:00:00Z'},
    {id:'ashby:acme:903',provider:'ashby',company:'Acme',title:'Not Approved Provider',location:'Tel Aviv, Israel',url:'https://jobs.ashbyhq.com/acme/903',postedAt:'2026-11-26T00:00:00Z'},
    {id:'greenhouse:acme:904',provider:'greenhouse',company:'Acme',title:'Wrong Country',location:'Berlin, Germany',url:'https://job-boards.greenhouse.io/acme/jobs/904',postedAt:'2026-11-26T00:00:00Z'}
  ];
  configureRadarEmailFallback(index);
  const result=run([job(1,{title:'Recruitment Manager'})],{subscription:plumber,fallbackProviders:['greenhouse']});
  assert.deepEqual(result.jobs.map(x=>x.id),['greenhouse:acme:901','greenhouse:acme:900']);
  assert.ok(result.jobs.every(x=>x.matchQuality==='close'));
  // A job already in the subscriber's history is never resent by the fallback.
  const sent=[{id:'greenhouse:acme:901',url:'https://job-boards.greenhouse.io/acme/jobs/901'}];
  const again=run([job(1,{title:'Recruitment Manager'})],{subscription:plumber,fallbackProviders:['greenhouse'],sent});
  assert.deepEqual(again.jobs.map(x=>x.id),['greenhouse:acme:900','greenhouse:acme:902']);
  // A direct match never triggers the fallback.
  const matched=run([job(5,{title:'Recruitment Manager'})],{subscription:base.subscription,fallbackProviders:['greenhouse']});
  assert.deepEqual(matched.jobs.map(x=>x.id),['greenhouse:fixture:5']);
  configureRadarEmailFallback([]);
});
