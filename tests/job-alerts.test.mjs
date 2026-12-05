import test from 'node:test';import assert from 'node:assert/strict';
import {parsePendingAlert,alertFrequencyLabel,ALERT_CONSENT_VERSION,ONE_CLICK_ALERT_FREQUENCY,consentVersionForFrequency} from '../lib/job-alerts.ts';
test('pending alert accepts only a complete supported frequency',()=>{
 assert.deepEqual(parsePendingAlert(JSON.stringify({role:' PM ',country:'Israel',city:'',frequency:7})),{role:'PM',country:'Israel',city:'',frequency:7});
 assert.equal(parsePendingAlert(JSON.stringify({role:'PM',country:'Israel',frequency:3})).frequency,3);
 assert.equal(parsePendingAlert(JSON.stringify({role:'PM',country:'Israel',frequency:5})),null);
 assert.equal(parsePendingAlert(JSON.stringify({role:'',country:'Israel',frequency:1})),null);
 assert.equal(parsePendingAlert('not json'),null);
 assert.equal(parsePendingAlert(null),null);
});
test('pending alert has no consent field and clamps long values',()=>{
 const p=parsePendingAlert(JSON.stringify({role:'x'.repeat(500),country:'IL',frequency:1,consent:true}));
 assert.equal(p.role.length,120);assert.equal('consent' in p,false);
});
test('frequency labels and consent version',()=>{
 assert.equal(alertFrequencyLabel(7,false),'Every day');assert.equal(alertFrequencyLabel(1,true),'פעם בשבוע');
 assert.equal(alertFrequencyLabel(2,false),'Twice a week');assert.equal(ALERT_CONSENT_VERSION,'job-radar-v2');
});
test('one-click join cadence pairs with the matching consent statement',()=>{
 assert.equal(ONE_CLICK_ALERT_FREQUENCY,3);
 assert.equal(consentVersionForFrequency(3),'job-radar-v1');
 assert.equal(consentVersionForFrequency(2),'job-radar-v1');
 assert.equal(consentVersionForFrequency(7),'job-radar-v2');
 assert.equal(consentVersionForFrequency(1),'job-radar-v2');
});
