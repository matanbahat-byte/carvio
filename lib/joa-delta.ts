import {reconcileJoaRemovals, type RemovalSeed} from "./joa-removal-proof.ts";
type Row = {id:string; [field:string]:unknown};
type State = {since:string; removals:RemovalSeed; jobs:Row[]};
type Reader = (path:string,query:URLSearchParams)=>Promise<unknown>;

// Staging only. Persist the complete result atomically under a single writer.
// Never fetch without a recent explicit watermark, or publish directly to search.
export async function stageIsraelDelta(state:State,read:Reader,now:number) {
  const start=Date.parse(state.since);
  if(!Number.isFinite(start)||!Number.isFinite(now)||start>=now||now-start>86400000)
    throw Error('Missing or stale watermark');
  const me=await read('/v1/me',new URLSearchParams()) as {plan:string};
  if(me.plan?.toLowerCase()!=='explore')throw Error('Free plan not confirmed');
  const removals=await reconcileJoaRemovals(state.removals,read,now);
  const jobs=new Map(state.jobs.map(row=>[row.id.toLowerCase(),row]));
  for(const id of removals.removed)jobs.delete(id);
  const query=new URLSearchParams({country:'IL',listed_after:new Date(start-120000).toISOString()});
  const seen=new Set<string>();
  let consumed=0;
  for(let page=0;page<20;page++){
    const meter=await read('/v1/me/export-estimate',new URLSearchParams({country:'IL'})) as {remaining_this_month:number;remaining_unlimited:boolean};
    const balance=meter.remaining_this_month;
    if(meter.remaining_unlimited!==false||!Number.isSafeInteger(balance)||balance<=10)
      throw Error('Insufficient verified balance');
    const limit=Math.min(100,balance-10);
    query.set('limit',String(limit));
    const result=await read('/v1/jobs',new URLSearchParams(query)) as {data:Row[];next_cursor:string|null};
    if(!Array.isArray(result.data)||result.data.length>limit)throw Error('Malformed page');
    consumed+=result.data.length;
    for(const row of result.data){
      if(typeof row.id!=='string'||!row.id)throw Error('Missing id');
      const id=row.id.toLowerCase();
      if(!removals.removed.includes(id))jobs.set(id,row);
    }
    const next=result.next_cursor;
    if(next===null)return {jobs:[...jobs.values()],removals,since:new Date(now).toISOString(),consumed};
    if(typeof next!=='string'||!next||seen.has(next))throw Error('Invalid cursor');
    seen.add(next);query.set('cursor',next);
  }
  throw Error('Page cap reached');
}
