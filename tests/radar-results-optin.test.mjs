import test from 'node:test';
import assert from 'node:assert/strict';
import {parsePendingAlert,searchResultsPending,optInAccountKind,ONE_CLICK_ALERT_FREQUENCY} from '../lib/job-alerts.ts';
test('pending from results keeps criteria and origin, never free text beyond the criteria',()=>{
 const p=searchResultsPending({role:' Product Manager ',country:'Israel',city:'Tel Aviv'},true,1000);
 assert.deepEqual(p,{role:'Product Manager',country:'Israel',city:'Tel Aviv',frequency:ONE_CLICK_ALERT_FREQUENCY,origin:'search_results',guest:true,at:1000});
 assert.deepEqual(parsePendingAlert(JSON.stringify(p)),p);
 assert.equal(searchResultsPending({role:'',country:'Israel',city:''},true),null);
 assert.equal(searchResultsPending({role:'PM',country:'',city:''},true),null);
});
test('legacy pending without origin still parses unchanged',()=>{
 assert.deepEqual(parsePendingAlert(JSON.stringify({role:'HR',country:'Israel',city:'',frequency:7})),{role:'HR',country:'Israel',city:'',frequency:7});
 assert.equal(parsePendingAlert('{bad'),null);
});
test('new account only when created after the guest clicked; signed-in never counts as signup',()=>{
 const at=Date.parse('2026-12-12T10:00:00Z');
 const guest=searchResultsPending({role:'PM',country:'Israel',city:''},true,at);
 assert.equal(optInAccountKind(guest,'2026-12-12T10:03:00Z'),'new_account');
 assert.equal(optInAccountKind(guest,'2026-01-01T00:00:00Z'),'existing_account');
 assert.equal(optInAccountKind(guest,undefined),'existing_account');
 assert.equal(optInAccountKind(searchResultsPending({role:'PM',country:'Israel',city:''},false,at),'2026-12-12T10:03:00Z'),'signed_in');
 assert.equal(optInAccountKind(null,'x'),'signed_in');
});
