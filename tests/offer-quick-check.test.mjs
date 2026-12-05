import test from 'node:test';import assert from 'node:assert/strict';
import {quickOfferCheck,emptyOfferQuick} from '../lib/offer-quick-check.ts';
test('lists known terms, missing terms and questions without inventing numbers',()=>{
 const r=quickOfferCheck({...emptyOfferQuick,role:'PM',company:'Acme',baseSalary:'30,000',expected:'35000',matters:'remote days'},'en');
 assert.deepEqual(r.terms.map(t=>t.key),['baseSalary']);
 assert.ok(r.missing.some(m=>m.key==='answerBy'));
 assert.ok(r.comparison.includes('14% below'));
 assert.ok(r.questions.some(q=>q.includes('remote days')));
 assert.ok(r.questions.some(q=>q.includes('room to improve')));
 assert.ok(r.brief.includes('Verify every term'));
});
test('no salary comparison without both numbers, hebrew text',()=>{
 const r=quickOfferCheck({...emptyOfferQuick,baseSalary:'40000'},'he');
 assert.equal(r.comparison,'');assert.ok(r.brief.includes('בדיקת הצעה'));
});
