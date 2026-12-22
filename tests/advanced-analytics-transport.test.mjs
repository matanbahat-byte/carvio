import test from 'node:test';
import assert from 'node:assert/strict';
import { consumePublicSearchProof,issuePublicSearchProof } from '../lib/advanced-search-proof.ts';
import { entryForCollector,searchProofForCollector } from '../lib/advanced-analytics-transport-server.ts';
import { entryTransport } from '../lib/advanced-entry-transport.ts';
import { validateGuestEvent } from '../lib/guest-analytics.ts';
import { searchResult } from '../lib/advanced-search-metrics.ts';
const secret='test-fixture-analytics-private-value-not-a-real-secret';
const eventId='f3000000-0000-4100-8000-000000000001';
const submittedAt='2026-12-22T19:11:00.000Z',now=Date.parse(submittedAt)+20;

test('sealed search submits preserve observed counts, expiry, privacy and canonical receipt ID',()=>{
 const proof=issuePublicSearchProof(secret,{submittedAt,role:'Product Manager',country:'Israel',location:'private street',result:searchResult({state:'indexed',total:8,direct:5,companies:4,shown:3})},now);
 assert.ok(proof);
 const decoded=Buffer.from(proof.split('.')[0],'base64url').toString('utf8');
 assert.doesNotMatch(decoded,/private street|Product Manager/);
 const raw={eventId,submittedAt,proof,selection:'explicit'};
 const sealed=consumePublicSearchProof(secret,proof,submittedAt,now);
 assert.equal(sealed.result.direct,5);assert.equal(sealed.result.shown,null);assert.equal(sealed.intent.role,'product manager');
 const fields=searchProofForCollector(secret,new Headers(),eventId,raw,now);
 assert.equal(fields.role,'product manager');assert.equal(fields.searchCountry,'IL');assert.equal(fields.region,null);
 assert.equal(searchProofForCollector(secret,new Headers({'sec-gpc':'1'}),eventId,raw,now),null);
 assert.equal(searchProofForCollector(secret,new Headers({'dnt':'1'}),eventId,raw,now),null);
 assert.equal(searchProofForCollector(secret,new Headers(),eventId,{...raw,eventId:'f3000000-0000-4100-8000-000000000718'},now),null);
 assert.equal(consumePublicSearchProof(secret,proof,submittedAt,now+600000),null);
 assert.equal(consumePublicSearchProof(secret,`${proof.slice(0,-1)}${proof.endsWith('1')?'0':'1'}`,submittedAt,now),null);
 const base=validateGuestEvent({id:eventId,eventName:'search_submitted',searchProof:raw,advanced:{total:123456}});
 assert.deepEqual(base.searchProof,raw);assert.equal(Object.hasOwn(base,'advanced'),false);
});

test('entry transports never reuse a guest attribution touch at an auth redirect or pass free text',()=>{
 const input={search:'?utm_source=whatsapp&utm_medium=messaging&utm_campaign=carvio_p0&utm_content=group&utm_term=private',pathname:'/find',referrer:'https://www.whatsapp.com/private',origin:'https://carvio.test',userAgent:'Mobile'};
 const entry=entryTransport(input);
 const verified=entryForCollector(new Headers({'accept-language':'he-IL','user-agent':'Mobile','x-vercel-forwarded-for':'192.0.2.1'}),entry);
 assert.deepEqual(verified,{source:'whatsapp',landing:'find',confidence:'tagged',campaignKey:4,language:'he',device:'mobile'});
 const auth=entryTransport({...input,isAuthContinuation:true});
 assert.deepEqual(auth,{source:'unknown',landing:'find',confidence:'none',campaignKey:null});
 assert.equal(entryForCollector(new Headers({'sec-gpc':'1'}),entry),null);
 assert.equal(entryForCollector(new Headers(),{...entry,source:'referral'}),null);
 assert.doesNotMatch(JSON.stringify(verified),/private|192\.0\.2\.1/);
});

test('standalone signup count is not represented as a guest conversion',async()=>{
 const {toAdvancedDashboardModel}=await import('../lib/advanced-dashboard-model.ts');
 const model=toAdvancedDashboardModel({signupCompletions:0},'en');
 assert.deepEqual(model.tables.signup.rows,[[null,null,0]]);
 assert.deepEqual(model.tables.funnel.rows,[['Completed signup (standalone)',0,null,null]]);
});

test('workspace search carries approved dimensions and never claims external counts',async()=>{
 const {workspaceForCollector}=await import('../lib/advanced-analytics-transport-server.ts');
 const candidate={eventId,submittedAt,role:'product manager',language:'he',searchCountry:'IL',region:'tel_aviv',selection:'restored',workModel:'hybrid',industry:'private-company-inc',total:999,skills:'private skill'};
 const actual=workspaceForCollector(new Headers(),eventId,candidate,now);
 assert.equal(actual.state,'external_unknown');assert.equal(actual.total,null);
 assert.equal(actual.workModel,'hybrid');assert.equal(actual.industry,null);assert.equal(actual.region,'tel_aviv');
 assert.equal(Object.hasOwn(actual,'skills'),false);
 assert.equal(workspaceForCollector(new Headers({'sec-gpc':'1'}),eventId,candidate,now),null);
 assert.equal(workspaceForCollector(new Headers(),eventId,candidate,now+600001),null);
});

test('guest visibility accepts only bounded control data and retains a larger count across an in-flight ack',async()=>{
 const {createGuestDelivery}=await import('../lib/guest-delivery.ts');
 const searchId='f3000000-0000-4100-8000-000000000002';
 const step=shown=>({searchStep:{eventId,step:'results_viewed',searchId,shown}});
 assert.equal(validateGuestEvent({id:eventId,eventName:'search_results_viewed',...step(51)}),null);
 assert.equal(validateGuestEvent({id:searchId,eventName:'search_results_viewed',...step(1)}),null);
 let resolve;const sent=[];const memory=new Map();
 const delivery=createGuestDelivery({storage:{getItem:key=>memory.get(key)||null,setItem:(key,v)=>memory.set(key,v),removeItem:key=>memory.delete(key)},id:()=>eventId,send:async(events)=>{sent.push(events);return new Promise(r=>{resolve=r});}});
 delivery.setEnabled(true);
 delivery.enqueue('search_results_viewed',step(1),eventId);
 const first=delivery.flush();
 delivery.enqueue('search_results_viewed',step(4),eventId);
 delivery.enqueue('search_results_viewed',step(3),eventId);
 resolve('accepted');await first;
 assert.equal(delivery.count(),1);
 const second=delivery.flush();
 assert.equal(sent[1][0].searchStep.shown,4);
 resolve('accepted');await second;
 assert.equal(delivery.count(),0);
});


test('server index measurement runs once and does not read the clock when off',async()=>{
 const {runPublicIndexLookup}=await import('../lib/advanced-analytics-transport-server.ts');
 let calls=0;
 const values=[2,9];
 assert.deepEqual(runPublicIndexLookup(()=>++calls,true,()=>values.shift()),{result:1,elapsedMs:7});
 assert.deepEqual(runPublicIndexLookup(()=>++calls,false,()=>{throw new Error('unexpected clock read');}),{result:2,elapsedMs:null});
});
