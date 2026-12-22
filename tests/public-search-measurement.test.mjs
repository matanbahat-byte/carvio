import test from 'node:test';
import assert from 'node:assert/strict';
import {publicSearchReceipt,readPublicSearchReceipt,PUBLIC_SEARCH_MAX_RECEIPT_AGE_MS} from '../lib/public-search-measurement.ts';
const now=Date.parse('2026-12-22T10:00:00Z');
const stamp=new Date(now-1000).toISOString();
test('receipt is bounded, matches the actual navigation and carries only the surface',()=>{
 const receipt=publicSearchReceipt(stamp,'home');
 assert.deepEqual(JSON.parse(receipt),{searchedAt:stamp,surface:'home'});
 assert.equal(readPublicSearchReceipt(receipt,stamp,now),'home');
 assert.equal(readPublicSearchReceipt(publicSearchReceipt(stamp,'find'),stamp,now),'find');
 assert.equal(readPublicSearchReceipt(receipt,new Date(now).toISOString(),now),null);
 assert.equal(readPublicSearchReceipt(receipt,stamp,now+PUBLIC_SEARCH_MAX_RECEIPT_AGE_MS),null);
 assert.equal(readPublicSearchReceipt(publicSearchReceipt(stamp,'arbitrary'),stamp,now),null);
 assert.equal(readPublicSearchReceipt(null,stamp,now),null);
});
