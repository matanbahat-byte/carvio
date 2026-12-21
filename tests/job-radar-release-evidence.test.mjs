import {createHash} from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import {radarApplicationIsVerified,radarHistoricalCoverage,radarPreviouslyExposed,radarVerifiedUrlKey} from '../lib/job-radar-release-evidence.ts';

const job={id:'greenhouse:fixture:123',url:'https://job-boards.greenhouse.io/fixture/jobs/123'};
const expected=job.url;
const evidence={url:expected,status:200,mime:'text/html; charset=UTF-8',visibleNotice:'Apply for this job',applicationFields:['first name','email address'],enabledSubmit:true,publicForm:true};

test('provider and exact wrapper dedupe; unknown employer alias remains unknown absent independently verified binding',()=>{
 const hash=createHash('sha256').update(job.id).digest('hex');
 const rawUrl='https://fictional.example.invalid/careers?gh_jid=123&utm_source=email';
 assert.equal(radarPreviouslyExposed(job,[{rawUrl:`https://carvio-pi.vercel.app/radar/jobs/${hash}?r=fixture&lang=he`}]),true);
 assert.equal(radarPreviouslyExposed(job,[{rawUrl:'https://boards.greenhouse.io/fixture/jobs/123?utm_source=test'}]),true);
 assert.equal(radarPreviouslyExposed(job,[{rawUrl}]),false);
 assert.equal(radarHistoricalCoverage(job,[{rawUrl}],true),'unresolved');
 assert.equal(radarHistoricalCoverage(job,[],false),'unresolved');
 assert.equal(radarHistoricalCoverage(job,[{rawUrl,verifiedPostingId:job.id}],true),'duplicate');
 assert.equal(radarPreviouslyExposed(job,[{rawUrl,verifiedPostingId:job.id}]),true);
 assert.equal(radarPreviouslyExposed({...job,id:'greenhouse:fixture:124',url:expected.replace('123','124')},[{rawUrl,verifiedPostingId:job.id}]),false);
 const a='https://fictional.example.invalid/open?a=1&gh_jid=3&utm_extra=test';
 assert.equal(radarVerifiedUrlKey(a),radarVerifiedUrlKey('https://fictional.example.invalid/open?gh_jid=3&a=1'));
 assert.notEqual(radarVerifiedUrlKey(a),radarVerifiedUrlKey('https://fictional.example.invalid/open?gh_jid=4&a=1'));
});

test('no open-form proof, soft-closed HTML, wrong exact job, redirect or login all fail closed',()=>{
 assert.equal(radarApplicationIsVerified(expected,evidence),true);
 for(const patch of [{visibleNotice:'Sorry, this position is no longer available.'},{visibleNotice:'Sign in to apply'},{url:expected.replace('123','124')},{url:'https://job-boards.greenhouse.io/fixture'},{status:404},{status:302},{mime:'application/json'},{applicationFields:[]},{applicationFields:['email']},{enabledSubmit:false},{publicForm:false}])assert.equal(radarApplicationIsVerified(expected,{...evidence,...patch}),false);
 const lever='https://jobs.lever.co/fixture/11111111-1111-4111-8111-111111111111';
 assert.equal(radarApplicationIsVerified(lever,{...evidence,url:`${lever}/apply`}),true);
});

test('verified release integration preserves direct-first, exact counts and real bilingual close basis without padding',async()=>{
 const {radarSelectVerifiedRelease}=await import('../lib/job-radar-release-evidence.ts');
 const {renderRadarEmail}=await import('../lib/job-radar-email.ts');
 const candidate=(i,over={})=>({job:{id:`greenhouse:fixture:${i}`,url:`https://job-boards.greenhouse.io/fixture/jobs/${i}`,provider:'greenhouse',title:`Synthetic role ${i}`,location:'Tel Aviv',company:'Fictional',postedAt:'2026-12-21T00:00:00Z'},ranking:i,verifiedForm:true,hardPreferencesVerified:true,history:'distinct',match:'direct',...over});
 const direct=radarSelectVerifiedRelease(Array.from({length:7},(_,i)=>candidate(i+1)));
 assert.deepEqual(direct.jobs.map(x=>x.title),[1,2,3,4,5].map(i=>`Synthetic role ${i}`));
 assert.equal(Object.keys(direct.closeBasis).length,0);
 const input=[candidate(10),candidate(11),candidate(1,{match:'related_role'}),candidate(2,{match:'permitted_nearby_city'}),candidate(3,{verifiedForm:false}),candidate(4,{hardPreferencesVerified:false}),candidate(5,{history:'unresolved'})];
 const selected=radarSelectVerifiedRelease(input);assert.deepEqual(selected.jobs.map(x=>x.title),[10,11,1].map(i=>`Synthetic role ${i}`));
 assert.deepEqual(radarSelectVerifiedRelease(input.slice(0,2)),{outcome:'insufficient_verified_matches',verifiedCount:2,jobs:[],closeBasis:{}});
 assert.equal(radarSelectVerifiedRelease([candidate(4,{hardPreferencesVerified:false})]).outcome,'no_verified_matches');
 for(const [language,label] of [['en','Close match: related role'],['he','התאמה קרובה: תפקיד דומה']]){
  const result=renderRadarEmail({...selected,language});
  assert.equal(result.listingIds.length,3);
  for(const value of [result.text,result.html])assert.equal(value.split(label).length,2);
  assert.ok(result.text.indexOf('Synthetic role 11')<result.text.indexOf('Synthetic role 1\n'));
 }
});
