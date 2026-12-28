import test from 'node:test';import assert from 'node:assert/strict';
import {MOVE_BUDGET_BYTES,MOVE_STATE_KEY,buildMoveUrl,collectMove,decodeMove,encodeMove,isLegacyHost,mergeMove,readMoveHash} from '../lib/domain-move.ts';

class MemoryStorage{
 constructor(entries={}){this.map=new Map(Object.entries(entries));}
 get length(){return this.map.size;}
 key(index){return [...this.map.keys()][index]??null;}
 getItem(key){return this.map.has(key)?this.map.get(key):null;}
 setItem(key,value){this.map.set(key,String(value));}
}

test('collects only carvio keys, skips the move state, empty values and oversized ones',()=>{
 const storage=new MemoryStorage({
  'carvio.applications.v1':'[{"id":"a1","company":"Acme"}]',
  'carvio.language.v1':'"he"',
  'sb-abc-auth-token':'session',
  'other.key':'x',
  'carvio.empty.v1':'',
  [MOVE_STATE_KEY]:'{"declined":true}',
  'carvio.resumes.v1':'x'.repeat(9000),
 });
 const {payload,skipped}=collectMove(storage);
 assert.deepEqual(Object.keys(payload).sort(),['carvio.applications.v1','carvio.language.v1']);
 assert.deepEqual(skipped,['carvio.resumes.v1']);
});

test('stops at the byte budget and names what it left behind',()=>{
 const entries={};for(let i=0;i<40;i+=1)entries[`carvio.bulk.${i}`]='y'.repeat(2000);
 const {payload,skipped}=collectMove(new MemoryStorage(entries));
 const bytes=Object.entries(payload).reduce((sum,[k,v])=>sum+k.length+v.length,0);
 assert.ok(bytes<=MOVE_BUDGET_BYTES);assert.ok(Object.keys(payload).length>0);
 assert.equal(Object.keys(payload).length+skipped.length,40);
});

test('round-trips Hebrew, quotes and newlines without corruption',()=>{
 const payload={'carvio.applications.v1':JSON.stringify([{role:'מפתח/ת תוכנה',note:'שורה\n"מצוטטת" ok',emoji:'🎯'}]),'carvio.language.v1':'"he"'};
 assert.deepEqual(decodeMove(encodeMove(payload)),payload);
});

test('rejects payloads it did not build',()=>{
 assert.equal(decodeMove(''),null);
 assert.equal(decodeMove('not-base64!!'),null);
 assert.equal(decodeMove(Buffer.from('[1,2]').toString('base64url')),null);
 assert.equal(decodeMove(Buffer.from(JSON.stringify({'evil.key':'1'})).toString('base64url')),null);
 assert.equal(decodeMove(Buffer.from(JSON.stringify({[MOVE_STATE_KEY]:'1'})).toString('base64url')),null);
 assert.equal(decodeMove(Buffer.from(JSON.stringify({'carvio.language.v1':5})).toString('base64url')),null);
});

test('builds a URL that carries the fragment and reads it back',()=>{
 const url=buildMoveUrl('/find','?q=Recruitment%20Manager',{'carvio.language.v1':'"en"'});
 const parsed=new URL(url);
 assert.equal(parsed.pathname,'/find');assert.equal(parsed.search,'?q=Recruitment%20Manager');
 assert.deepEqual(readMoveHash(parsed.hash),{'carvio.language.v1':'"en"'});
 assert.equal(readMoveHash('#something-else'),null);
 assert.equal(readMoveHash(''),null);
});

test('local data on the new host is never overwritten',()=>{
 const target=new MemoryStorage({'carvio.language.v1':'"en"','carvio.theme.v2':'"dark"'});
 const result=mergeMove(target,{'carvio.language.v1':'"he"','carvio.applications.v1':'[]'});
 assert.deepEqual(result.imported,['carvio.applications.v1']);
 assert.deepEqual(result.kept,['carvio.language.v1']);
 assert.equal(target.getItem('carvio.language.v1'),'"en"');
 assert.equal(target.getItem('carvio.applications.v1'),'[]');
 assert.equal(target.getItem('carvio.theme.v2'),'"dark"');
});

test('a guest handoff from the old host arrives complete and is idempotent',()=>{
 const oldHost=new MemoryStorage({
  'carvio.applications.v1':JSON.stringify([{id:'a1',company:'Acme',status:'Applied'},{id:'a2',company:'Beta'}]),
  'carvio.contacts.v1':'[{"name":"Dana"}]',
  'carvio.profile.v1':'{"name":"Matan"}',
  'carvio.search-profile.v1':'{"roles":["PM"]}',
  'carvio.cv-draft.v1':'{"summary":"draft"}',
  'carvio.language.v1':'"he"',
  'sb-xyz-auth-token':'never travels',
 });
 const newHost=new MemoryStorage();
 const {payload}=collectMove(oldHost);
 const url=buildMoveUrl('/workspace','',payload);
 const carried=readMoveHash(new URL(url).hash);
 const first=mergeMove(newHost,carried);
 assert.equal(first.imported.length,6);
 for(const [key,value] of Object.entries(payload))assert.equal(newHost.getItem(key),value);
 assert.equal(newHost.getItem('sb-xyz-auth-token'),null);
 const second=mergeMove(newHost,carried);
 assert.deepEqual(second.imported,[]);assert.equal(second.kept.length,6);
});

test('only the old production host counts as legacy',()=>{
 assert.equal(isLegacyHost('carvio-pi.vercel.app'),true);
 assert.equal(isLegacyHost('CARVIO-PI.VERCEL.APP'),true);
 assert.equal(isLegacyHost('carviojobs.com'),false);
 assert.equal(isLegacyHost('www.carviojobs.com'),false);
 assert.equal(isLegacyHost(''),false);
 assert.equal(isLegacyHost('carvio-pi-git-branch-matan.vercel.app'),false);
});
