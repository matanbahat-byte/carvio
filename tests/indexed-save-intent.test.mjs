import { test } from 'node:test';
import assert from 'node:assert/strict';
import { indexedSaveIntent, indexedSaveSearchPath, indexedSaveAfterAuthPath, parseIndexedSaveIntent, INDEXED_SAVE_TTL_MS } from '../lib/indexed-save-intent.ts';
const flow='abcdef0123456789abcdef0123456789';
const now=1_800_000_000_000;
const context={jobId:'comeet:rapyd:A3.E6F',q:'משרת סטודנט',country:'Israel',city:'תל אביב'};
test('indexed save carries minimal public context and expires',()=>{
 const intent=indexedSaveIntent(context,'he',flow,now);
 assert.deepEqual(Object.keys(intent).sort(),['city','country','expiresAt','flow','jobId','language','q']);
 assert.equal(intent.expiresAt,now+INDEXED_SAVE_TTL_MS);
 assert.equal(parseIndexedSaveIntent(JSON.stringify(intent),intent.expiresAt),null);
 const decoded=new URL(indexedSaveSearchPath(intent),'https://example.test');
 assert.equal(decoded.pathname,'/find');assert.equal(decoded.searchParams.get('q'),context.q);assert.equal(decoded.searchParams.get('city'),context.city);
});
test('invalid intents and arbitrary callback destinations are rejected',()=>{
 const intent=indexedSaveIntent(context,'en',flow,now);
 for(const edits of [{jobId:'https://other.test/abc'},{q:'a'.repeat(81)},{flow:'//other.test'},{country:'Germany'},{expiresAt:now+INDEXED_SAVE_TTL_MS+1}]){
  assert.equal(parseIndexedSaveIntent(JSON.stringify({...intent,...edits}),now),null);
 }
 assert.equal(indexedSaveAfterAuthPath(true,'https://other.test'), '/?workspace=1&cloud=connected');
 assert.equal(indexedSaveAfterAuthPath(true,flow), `/?workspace=1&cloud=connected&resumeSave=${flow}`);
 assert.equal(indexedSaveAfterAuthPath(false,flow), `/?auth=failed&resumeSave=${flow}`);
});
