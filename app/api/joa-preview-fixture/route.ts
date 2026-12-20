import { initializeJoaIntake, runJoaFreeSync, applyIngestTombstones, JOA_SYNC_NOT_BEFORE, nextMonthUTC, type JoaIngestState } from '@/lib/joa-free-sync';
import { runJoaPreviewHourlyCheck, type JoaControl } from '@/lib/joa-preview-control';
import { JOA_REMOVAL_FEEDS } from '@/lib/joa-removal-proof';

export const dynamic='force-dynamic';
const headers={'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'};
function memory<T extends {revision:number}>(seed:T){
  let state=seed;
  return {read:async()=>structuredClone(state),replace:async(revision:number,next:T)=>{
    if(state.revision!==revision)return false;
    state=structuredClone(next);return true;
  }};
}

/** Stateless fixture. Fixed local inputs only. No key, request query, mail, database or external network. */
export async function GET(){
  if(process.env.VERCEL_ENV!=='preview' || process.env.VERCEL_GIT_COMMIT_REF!=='preview/joa-free-incremental')return new Response(null,{status:404,headers});
  const day=86_400_000, now=JOA_SYNC_NOT_BEFORE+day, clock=()=>now;
  const scope={category:'Operations & Admin',city:'Tel Aviv'} as const;
  const state=memory<JoaIngestState>(initializeJoaIntake(scope,now-3_600_000,now));
  const id='5a891803-6107-410f-8408-46d74d0bc555';
  const row={id,company:'Fictional employer',company_slug:'fictional-employer',country:'IL',status:'live',title:'Fictional operations role',apply_url:'https://jobs.example.test/123'};
  let fakeListingReads=0, fakeRemovalReads=0;
  const api={estimate:async()=>({month:'2027-01',used:800,totalEstimate:2}),readListings:async(q:URLSearchParams)=>{
    if(q.get('country')!=='IL'||q.get('category')!==scope.category||!q.get('listed_after')||!q.get('listed_before'))throw Error('Fixture scope assertion failed');
    fakeListingReads++;
    return {status:200,charged:1,used:801,remaining:199,resetAt:nextMonthUTC(now),data:{data:[row,row],has_more:false,next_cursor:null}};
  }};
  const intake=await runJoaFreeSync(state,api,scope,clock);
  const duplicateRun=await runJoaFreeSync(state,api,scope,clock);
  const start=new Date(now-3_600_000).toISOString(), end=new Date(now-60_000).toISOString();
  const seed={cursors:{[JOA_REMOVAL_FEEDS[0]]:start,[JOA_REMOVAL_FEEDS[1]]:start},removed:[]};
  const gate=memory<JoaControl>({revision:0,phase:'unqualified',seed,startedAt:null,completedAt:null,notices:[]});
  await runJoaPreviewHourlyCheck(gate,async(feed,q)=>{
    fakeRemovalReads++;
    const since=q.get('since');
    return feed.endsWith('/withdrawn')&&since===start?{data:[{id}],count:1,next_since:`${end}|${id}`}:{data:[],count:0,next_since:since};
  },clock);
  const removed=await applyIngestTombstones(state,await gate.read());
  const pass=intake.candidatesAdded===1&&intake.duplicateRows===1&&intake.alert80&&intake.remainingBeforeCeiling===198&&fakeListingReads===1&&duplicateRun.status==='not_due'&&removed===1&&fakeRemovalReads===3;
  return Response.json({fixture:true,pass,liveProviderRequests:0,mailSent:0,publicJobsAdded:0,publicJobsRemoved:0,fakeListingReads,fakeRemovalReads,
    simulatedRecords:intake.recordsUsed,simulatedRemainingOnProvider:intake.providerRemaining,simulatedRemainingBeforeLocalCeiling:intake.remainingBeforeCeiling,
    simulatedHeldCandidates:intake.candidatesAdded,simulatedCandidateRemovals:removed,simulatedDuplicateRows:intake.duplicateRows,simulatedUsageWarning:intake.alert80},
    {headers,status:pass?200:500});
}
