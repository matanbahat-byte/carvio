import {test} from 'node:test';
import assert from 'node:assert/strict';
import {activeJoa15PreviewJobs,checkJoa15Apply,JOA15_VERIFIED_AT,JOA15_EXPIRES_AT,JOA15_ATTRIBUTION} from '../lib/israel-joa-dec15.ts';
const now=Date.parse(JOA15_VERIFIED_AT)+1;
const rows=activeJoa15PreviewJobs([],true,now,'');
test('the bounded licensed batch fails closed on absent withdrawal check, time or feature gate',()=>{
 assert.equal(rows.length,320); assert.equal(JOA15_ATTRIBUTION.label,'Data: Job Opportunities API');
 for(const [enabled,at,withdrawals] of [[false,now,''],[true,now,null],[true,Date.parse(JOA15_EXPIRES_AT),''],[true,now-2,'']]) assert.deepEqual(activeJoa15PreviewJobs([],enabled,at,withdrawals),[]);
});
test('dedupes by candidate identity and hides withdrawn rows immediately by either id form',()=>{
 const active=activeJoa15PreviewJobs([rows[0]],true,now,rows[1].id); assert.ok(!active.some(j=>j.id===rows[0].id||j.id===rows[1].id)); assert.equal(active.length,318);
 const dup=activeJoa15PreviewJobs([{...rows[2],id:'other:id',url:rows[2].url}],true,now,''); assert.ok(!dup.some(j=>j.id===rows[2].id));
});
test('Apply follows only pages still showing the job and fails closed otherwise',async()=>{
 const job=rows[0];
 const html=`<html><head><title>${job.title} - ${job.company}</title></head><body><form>${job.company} ${job.title}</form></body></html>`;
 assert.equal(await checkJoa15Apply(job,async()=>new Response(html)),303);
 assert.equal(await checkJoa15Apply(job,async()=>new Response('<html><body>other job</body></html>')),410);
 assert.equal(await checkJoa15Apply(job,async()=>new Response('',{status:404})),410);
 assert.equal(await checkJoa15Apply(job,async()=>new Response('',{status:403})),503);
 assert.equal(await checkJoa15Apply({...job,url:'https://example.invalid/x'},async()=>new Response(html)),410);
});
