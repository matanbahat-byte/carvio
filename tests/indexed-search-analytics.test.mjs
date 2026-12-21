import test from 'node:test';
import assert from 'node:assert/strict';
import {consumeIndexedSearchAttempt,isUnchangedIndexedSearchResubmission,storeIndexedSearchAttempt,INDEXED_SEARCH_STORAGE,INDEXED_SEARCH_TTL_MS} from '../lib/indexed-search-analytics.ts';
import {sanitizeAnalyticsProperties} from '../lib/product-analytics.ts';
import {productIntelligence} from '../lib/product-intelligence.ts';
const makeStorage=()=>new Map();
const storageFor=m=>({getItem:key=>m.get(key),setItem:(key,value)=>m.set(key,value),removeItem:key=>m.delete(key)});
const id='aaaaaaaa-0000-4000-8000-000000000001';
const other='aaaaaaaa-0000-4000-8000-000000000002';
test('a deliberate same-tab result is one-shot and never stores search criteria', () => {
  const m=makeStorage(), s=storageFor(m);
  assert.equal(storeIndexedSearchAttempt(s,' ',id,100),false);
  assert.equal(storeIndexedSearchAttempt(s,'private criteria',id,100),true);
  assert.deepEqual(JSON.parse(m.get(INDEXED_SEARCH_STORAGE)),{id,now:100});
  assert.equal(consumeIndexedSearchAttempt(s,other,1,150),null);
  assert.equal(consumeIndexedSearchAttempt(storageFor(makeStorage()),id,1,150),null);
  assert.equal(consumeIndexedSearchAttempt(s,null,1,150),null);
  assert.deepEqual(consumeIndexedSearchAttempt(s,id,6,150),{eventName:'search_completed',properties:{screen:'israel_jobs_index',usableResult:true}});
  assert.equal(consumeIndexedSearchAttempt(s,id,6,151),null);
});
test('empty result, expired marker, unavailable storage and malformed properties fail safely', () => {
  const s=storageFor(makeStorage());
  storeIndexedSearchAttempt(s,'role',id,100);
  assert.equal(consumeIndexedSearchAttempt(s,id,0,150).properties.usableResult,false);
  storeIndexedSearchAttempt(s,'role',id,100);
  assert.equal(consumeIndexedSearchAttempt(s,id,5,100+INDEXED_SEARCH_TTL_MS),null);
  assert.equal(storeIndexedSearchAttempt({setItem(){throw Error('denied');}},'role',id,500),false);
  assert.deepEqual(sanitizeAnalyticsProperties({usableResult:'true',q:'private',channel:'direct'}),{channel:'direct'});
  assert.deepEqual(sanitizeAnalyticsProperties({usableResult:false,screen:'israel_jobs_index'}),{usableResult:false,screen:'israel_jobs_index'});
});
test('primary action metric and concrete-search-inclusive diagnostic cannot be confused', () => {
  const event=(id,userId,name,properties={})=>({id,userId,name,properties,environment:'production',actorKind:'user',occurredAt:'2026-12-10T10:00:00Z'});
  const result=productIntelligence({asOf:'2026-12-11T06:00:00Z',registrations:null,events:[
    event('a','action','job_saved'),event('b','both','cv_exported'),event('c','both','search_completed',{screen:'israel_jobs_index',usableResult:true}),
    event('d','search-only','search_completed',{screen:'israel_jobs_index',usableResult:true}),event('e','empty','search_completed',{screen:'israel_jobs_index',usableResult:false}),
    event('f','external','search_opened_by_source'),event('g','passive','session_started'),event('h','unverified','search_completed',{usableResult:true}),
  ]});
  assert.equal(result.weeklyMeaningfullyActiveJobSeekers,2);
  assert.equal(result.weeklyAccountsWithQualifyingActionOrConcreteSearch,3);
});

test('an unchanged GET re-submission stays same-document and must not arm a marker', () => {
  const action='https://app.example/israel-jobs';
  const current='https://app.example/israel-jobs?lang=en&since=7d&q=Product+Manager&city=Tel+Aviv';
  const same=[['lang','en'],['since','7d'],['q','Product Manager'],['city','Tel Aviv']];
  assert.equal(isUnchangedIndexedSearchResubmission(action,same,current),true);
  assert.equal(isUnchangedIndexedSearchResubmission(action,same,current+'#_ca_search_attempt=aaaaaaaa-0000-4000-8000-000000000001'),true);
  assert.equal(isUnchangedIndexedSearchResubmission(action,[['lang','en'],['since','7d'],['q','Product Manager'],['city','Haifa']],current),false);
  assert.equal(isUnchangedIndexedSearchResubmission(action,[['lang','en'],['since','3d'],['q','Product Manager'],['city','Tel Aviv']],current),false);
  assert.equal(isUnchangedIndexedSearchResubmission(action,[['lang','he'],['since','7d'],['q','מנהל מוצר'],['city','תל אביב']],current),false);
  assert.equal(isUnchangedIndexedSearchResubmission('not a url',same,current),false);
});


test('missing result is unavailable and retires the one-shot receipt; zero is a real empty result', () => {
  const s=storageFor(makeStorage());
  assert.equal(storeIndexedSearchAttempt(s,'role',id,100),true);
  assert.equal(consumeIndexedSearchAttempt(s,id,null,150),null);
  assert.equal(consumeIndexedSearchAttempt(s,id,12,151),null,'unavailable result cannot later be replayed');
  assert.equal(storeIndexedSearchAttempt(s,'role',other,100),true);
  assert.equal(consumeIndexedSearchAttempt(s,other,0,155).properties.usableResult,false);
});

test('a copied searchedAt URL or language switch without a form receipt is not a new indexed search', () => {
  const anotherTab=storageFor(makeStorage());
  const copied=new URL('https://app.example/israel-jobs?q=Engineer&lang=he&searchedAt=123');
  const marker=()=>new URLSearchParams(copied.hash.slice(1)).get('_ca_search_attempt');
  assert.equal(consumeIndexedSearchAttempt(anotherTab,marker(),12,150),null);
  copied.searchParams.set('lang','en');
  assert.equal(consumeIndexedSearchAttempt(anotherTab,marker(),12,150),null);
  copied.hash=`_ca_search_attempt=${id}`;
  assert.equal(consumeIndexedSearchAttempt(anotherTab,marker(),12,150),null,'copying even the fragment to another tab is not a receipt');
});
