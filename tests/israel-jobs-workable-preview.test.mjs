import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { searchIsraelJobs } from '../lib/israel-jobs-index.ts';
import { inspectRadarPreviewCandidate, APPROVED_RADAR_BOARDS } from '../lib/job-radar-selection.ts';
import { workablePreviewIndex } from '../lib/israel-jobs-workable-preview.ts';
const data = name => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const base = data('israel-jobs-index');
const feed = data('israel-jobs-workable-preview');
const env = {VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'preview/p0-dec16-workable-proof'};
const at = Date.parse('2026-12-16T10:00:00Z');
const fixtureBase = { generatedAt: feed.baseGeneratedAt, jobs: Array.from({length:feed.baseJobCount},(_,i) => ({ id:`other:${i}`, title:'existing unrelated', company:'existing company', url:'https://example.com/'+i, location:'Israel', postedAt:null })), boardCount:1, companyCount:1 };
const matchingBase = base.generatedAt === feed.baseGeneratedAt && base.jobs.length === feed.baseJobCount ? base : fixtureBase;
const admitted = (b=matchingBase, input=feed, runtime=env, now=at) => workablePreviewIndex(b,input,runtime,now);
const all = admitted();
test('five single-ref, authorized, exact-form target jobs add five to the search projection',()=> {
 assert.equal(all.jobs.length, matchingBase.jobs.length+5);
 assert.equal(all.companyCount, matchingBase.companyCount+5);
 for (const [i, row] of feed.rows.entries()) {
   const job = all.jobs.find(j=>j.id==='workable:'+row.ref);
   const criteria={role:row.title,city:row.city,exact:true,limit:50};
   const plain=searchIsraelJobs(matchingBase,criteria), proof=searchIsraelJobs(all,criteria);
   assert.equal(proof.total,plain.total+1); assert(proof.jobs.some(j=>j.id===job.id));
   assert.equal(job.url,row.applyUrl);
   if(i===4) assert(searchIsraelJobs(all,{role:'סטודנט',city:row.city,exact:true,limit:50}).jobs.some(j=>j.id===job.id));
 }
});
test('preview gate fails closed on wrong deploy, unrelated base, source failure, outdated/future evidence or oversized batch',()=>{
 for(const runtime of [{},{...env,VERCEL_ENV:'production'},{...env,VERCEL_GIT_COMMIT_REF:'main'}]) assert.equal(admitted(matchingBase,feed,runtime),matchingBase);
 for(const input of [null,{...feed,baseGeneratedAt:'other'},{...feed,source:'other'},{...feed,expiresAt:'x'},{...feed,expiresAt:'2026-12-16T11:17:00Z'},{...feed,rows:[...feed.rows,feed.rows[0]]}]) assert.equal(admitted(matchingBase,input),matchingBase);
 for(const c of [Date.parse(feed.expiresAt),Date.parse(feed.lastFormCheckAt)-1,NaN]) assert.equal(admitted(matchingBase,feed,env,c),matchingBase);
});
test('feed absence, conflicting references, collision, forged URL and wrong country are excluded',()=>{
 const [r,...others]=feed.rows; const id='workable:'+r.ref;
 const without={...feed,rows:others}; assert.equal(admitted(matchingBase,without).jobs.some(j=>j.id===id),false);
 for (const invalid of [[r,r], [{...r,country:'US'}], [{...r,applyUrl:'https://apply.workable.com/other/j/'+r.ref+'/apply/'}]]) {
   const replaced={...feed,rows:[...invalid,...others.slice(0,3)]}; assert.equal(admitted(matchingBase,replaced).jobs.some(j=>j.id===id),false);
 }
 const old=[...matchingBase.jobs]; old[0]={...old[0],company:r.company.toUpperCase(),title:r.title.toLowerCase()};
 assert.equal(admitted({...matchingBase,jobs:old}).jobs.some(j=>j.id===id),false);
});
test('actual shared Radar role/location rules parse five genuine rows (synthetic preferences, no subscribers or sending)',()=>{
 assert(APPROVED_RADAR_BOARDS.every(({board})=>board.provider!=='workable'));
 const tiers=[];
 for (const r of feed.rows) {
   const job=all.jobs.find(j=>j.id==='workable:'+r.ref);
   const p={role:r.title,country:'Israel',city:r.city,seniority:''};
   const subscription={enabled:true,consentVersion:'job-radar-v2',preferences:p};
   const args={job,subscription,now:new Date(at),sent:[]};
   tiers.push(inspectRadarPreviewCandidate(args));
   for (const sent of [null,[{id:job.id,url:'https://example.com/'}],[{id:'other',url:job.url+'?utm_source=another'}]]) assert.equal(inspectRadarPreviewCandidate({...args,sent}),null);
   for (const preferences of [{...p,country:'United States'},{...p,workModel:'remote'}]) assert.equal(inspectRadarPreviewCandidate({...args,subscription:{...subscription,preferences}}),null);
 }
 assert(tiers.every(Boolean)); console.log('local Workable Radar role/location tiers',tiers);
});
