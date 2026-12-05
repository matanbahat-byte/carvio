import test from 'node:test';import assert from 'node:assert/strict';
import {homeNextSteps} from '../lib/home-next-steps.ts';
const now=new Date(2026,11,5,12,0).getTime(); // Saturday 5 Dec 2026
const app=o=>({id:'a',role:'PM',company:'Acme',status:'Applied',nextStep:'',nextStepDue:'',eventDateTime:'',eventType:'',...o});
test('orders saved interview, overdue step and today step, at most three',()=>{
 const out=homeNextSteps([app({id:'5',nextStep:'Send CV',nextStepDue:'2026-12-05'}),app({id:'2',nextStep:'Follow up',nextStepDue:'2026-12-04'}),app({id:'1',status:'Interview',eventType:'Interview',eventDateTime:'2026-12-08T10:00'}),app({id:'3'}),app({id:'6',nextStep:'Later',nextStepDue:'2026-12-20'})],'he',now);
 assert.deepEqual(out.map(x=>x.applicationId),['1','2','5']);
 assert.equal(out[0].label,'ראיון ביום שלישי');assert.equal(out[0].interview,true);
 assert.equal(out[1].when,'באיחור');assert.equal(out[2].when,'היום');
});
test('english wording and closed applications are skipped',()=>{
 const out=homeNextSteps([app({id:'1',status:'Interview',eventDateTime:'2026-12-08T10:00'}),app({id:'2',status:'Rejected',nextStep:'x',nextStepDue:'2026-12-05'})],'en',now);
 assert.equal(out.length,1);assert.equal(out[0].label,'Interview on Tuesday');
});
test('applications without scheduled steps get a set-next-step prompt, nothing invented',()=>{
 const out=homeNextSteps([app({id:'1',company:'Beta'})],'en',now);
 assert.equal(out[0].kind,'set-step');assert.equal(out[0].label,'Set a next step for Beta');
 assert.deepEqual(homeNextSteps([],'en',now),[]);
});
test('past events are ignored and an undated saved step still shows',()=>{
 const out=homeNextSteps([app({id:'1',eventDateTime:'2026-12-01T10:00',nextStep:'Prepare'})],'en',now);
 assert.equal(out[0].kind,'due');assert.equal(out[0].label,'Prepare');assert.equal(out[0].when,'');
});
