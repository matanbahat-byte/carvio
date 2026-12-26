import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stageIsraelDelta} from '../lib/joa-delta.ts';
const since="2026-12-26T08:00:00Z",now=Date.parse(since)+600000;
const seed={since,jobs:[],removals:{removed:[],cursors:{'/v1/jobs/expired':since,'/v1/jobs/withdrawn':since}}};
const read=balance=>async(path,q)=>{
 if(path==='/v1/me')return {plan:'Explore'};
 if(path.endsWith('estimate'))return {remaining_this_month:balance,remaining_unlimited:false};
 if(path==='/v1/jobs'){
   assert.equal(q.get('limit'),'2');assert.ok(q.has('listed_after'));assert.equal(q.get('country'),'IL');
   return {data:[{id:'abc'}],next_cursor:null};
 }
 return {data:[],count:0,next_since:q.get('since')};
};
test('delta only, bounded by free balance minus reserve',async()=>assert.equal((await stageIsraelDelta(seed,read(12),now)).consumed,1));
test('unknown balance and low balance fail closed',async()=>{for(const n of [undefined,10,0])await assert.rejects(stageIsraelDelta(seed,read(n),now),/balance/)});
test('missing starting point never triggers full import',async()=>await assert.rejects(stageIsraelDelta({...seed,since:''},read(12),now),/watermark/));
