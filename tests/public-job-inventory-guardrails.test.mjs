import {test} from 'node:test';
import assert from 'node:assert/strict';
import {hasEmployerCollectionMetadata,snapshotAllowed,verifiedPublicIndex,intakeJobs,trustworthyJobDate} from '../lib/public-job-inventory.ts';
import {homeInventoryStatus} from '../lib/home-search.ts';
import {validateGuestEvent} from '../lib/guest-analytics.ts';
import {HOME_UX_METHODS} from '../lib/home-ux-metrics.ts';
import {cleanSearchReturn,rememberSearchReturn,consumeSearchReturn} from '../lib/auth-search-return.ts';
import {authContinuation,readAuthFlowMarker} from '../lib/supabase/auth-continuation.ts';
const ts='2026-12-25T09:02:00.000Z', now=Date.parse(ts);
const job=(id,opts={})=>({id,title:'Product Manager',company:'Employer',location:'Israel',url:'https://jobs.example.org/'+id,provider:'lever',postedAt:null,...opts});
const index={generatedAt:ts,boardCount:3,companyCount:99,unavailableBoards:['lever:paused'],jobs:[
 job('lever:first:1',{firstSeenAt:ts}),job('lever:first:2',{url:'https://jobs.example.org/lever:first:1/?utm_source=tool#top'}),
 job('lever:first:3',{url:'https://jobs.example.org/list?job_id=3',company:'  EMPLOYER  ',firstSeenAt:'2026-12-24T09:02:00.000Z'}),
 job('lever:first:4',{url:'https://jobs.example.org/list?job_id=4',firstSeenAt:'2026-12-24T10:00:00.000Z',postedAt:'2026-12-01T10:00:00.000Z'}),
 job('lever:paused:5',{firstSeenAt:ts}),job('lever:first:6',{status:'expired'}),job('lever:first:7',{closedAt:ts}),
 job('lever:first:8',{firstSeenAt:'2026-12-26T10:00:00.000Z'}),job('lever:first:9',{url:'https://jobs.example.org/lever:first:1'})]};

test('fixture tape requires preview runtime plus explicit opt in, cannot load on production or default runtime',()=>{
 for (const platform of ['production','test',undefined]) assert.equal(snapshotAllowed('review_fixture',{platform,optIn:'1'}),false);
 for (const platform of ['preview','development']) {assert.equal(snapshotAllowed('review_fixture',{platform,optIn:'1'}),true);assert.equal(snapshotAllowed('review_fixture',{platform}),false);}
 assert.equal(snapshotAllowed('unknown',{platform:'preview',optIn:'1'}),false);
 assert.equal(hasEmployerCollectionMetadata(index),true);
 assert.equal(hasEmployerCollectionMetadata({...index,unavailableBoards:undefined}),false);
 assert.equal(snapshotAllowed(undefined,{platform:'production'}),true);
});

test('fresh cohort excludes duplicate URLs/IDs, expired and failed boards before counting',()=>{
 const checked=verifiedPublicIndex(index); assert.equal(checked.companyCount,1);
 assert.deepEqual(checked.jobs.map(j=>j.id),['lever:first:1','lever:first:3','lever:first:4','lever:first:8']);
 assert.equal(verifiedPublicIndex({...index,generatedAt:''}).jobs.length,0);
 assert.equal(intakeJobs(checked).complete,false);
 const stable={...checked,jobs:checked.jobs.slice(0,-1)};
 assert.equal(intakeJobs(stable).complete,true);
 assert.deepEqual(intakeJobs(stable).jobs.map(j=>j.id),['lever:first:1','lever:first:4']);
 assert.deepEqual(trustworthyJobDate(stable.jobs[2],ts),{kind:'posted',iso:'2026-12-01T10:00:00.000Z'});
 assert.equal(trustworthyJobDate(checked.jobs[3], ts),null);
 assert.equal(homeInventoryStatus({jobs:3,companies:1,generatedAt:ts,firstSeenComplete:false,new24h:2}, false, now).new24h,null);
 assert.equal(homeInventoryStatus({jobs:3,companies:1,generatedAt:ts,firstSeenComplete:true,new24h:2}, false, now).new24h,2);
 assert.equal(homeInventoryStatus({jobs:0,companies:0,generatedAt:ts},false,now).jobs,null);
});

test('UX vocabulary passes same guest validator on submit and replay and raw PII-like properties do not survive',()=>{
 const id='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa';
 for (const label of HOME_UX_METHODS) {
  const method=`ux_${label}`; const event=validateGuestEvent({id,eventName:'landing_cta_clicked',method,email:'private@example.test',q:'test role'});
  assert.deepEqual(event,{id,eventName:'landing_cta_clicked',method});
  assert.deepEqual(validateGuestEvent(event),event);
  assert.equal(validateGuestEvent({id,eventName:'search_submitted',method}),null);
 }
 assert.equal(validateGuestEvent({id,eventName:'landing_cta_clicked',method:'ux_x@y.example'}),null);
});

test('signup continuation keeps only existing find filters, once, never an external redirect',()=>{
 const mem=new Map(), storage={setItem:(k,v)=>mem.set(k,v),getItem:k=>mem.get(k),removeItem:k=>mem.delete(k)};
 const path='/find?lang=en&q=C%2B%2B&country=Israel&city=Tel+Aviv&next=https://external.invalid';
 assert.equal(rememberSearchReturn(storage,path,now),true);
 assert.equal(consumeSearchReturn(storage,now),'/find?lang=en&q=C%2B%2B&country=Israel&city=Tel+Aviv#find-indexed-heading');
 assert.equal(consumeSearchReturn(storage,now),null);
 assert.equal(cleanSearchReturn('//external.invalid/find?q=engineering',now),null);
 assert.equal(rememberSearchReturn(storage,path,now),true);assert.equal(consumeSearchReturn(storage,now+46*60_000),null);
 assert.deepEqual(readAuthFlowMarker('carvio_auth_flow=search-return.en'),{flow:'search-return',lang:'en'});
 assert.equal(authContinuation('search-return','he','connected'),'/auth/search-return?lang=he&auth=connected');
});
