import type {SupabaseClient} from '@supabase/supabase-js';
import {Buffer} from 'node:buffer';
import {createQaOnlineFlow,type QaOnlineProofStore} from './job-radar-qa-online-flow.ts';
import {radarEdgeCredentialPinned} from './job-radar-edge.ts';
import {createRadarDispatchStore} from './job-radar-worker-store.ts';
import {createRadarSourceCollector,verifyRadarApplication} from './job-radar-sources.ts';
import {APPROVED_RADAR_BOARDS,type ApprovedRadarBoard} from './job-radar-selection.ts';
import {prepareRadarListingEmail,type RadarEmailInput} from './job-radar-email.ts';
import {runRadarDispatch} from './job-radar-dispatch.ts';

const dev='https://pzykndfxenwqnpvrbkby.supabase.co';
const required=(env:(key:string)=>string|undefined,key:string)=>env(key)||'';
function parsedTime(s:string){
 const stamp=Date.parse(s);if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d:00Z$/.test(s)||!Number.isFinite(stamp)||new Date(stamp).toISOString()!==s.replace('Z','.000Z'))throw Error('qa_clock_config_refused');
 return stamp;
}
export function createQaRuntimeStore(client:SupabaseClient):QaOnlineProofStore {
 async function rpc(name:string,args:Record<string,unknown>){
  const out=await client.rpc(name,args).abortSignal(AbortSignal.timeout(5000));if(out.error)throw Error('qa_runtime_store_unavailable');return out.data;
 }
 return {
  async putStateOnce(x){return await rpc('radar_qa_online_put_state',{p_run:x.runId,p_state:x.stateHash,p_browser:x.browserHash,p_proof:x.proof,p_expiry:x.expiresAt})===true;},
  async takeState(runId,stateHash,browserHash,_now){
   const out=await rpc('radar_qa_online_take_state',{p_run:runId,p_state:stateHash,p_browser:browserHash});
   if(!Array.isArray(out)||out.length!==1)return null;const row=out[0];
   return {runId:row.run_id,stateHash:row.state_hash,browserHash:row.browser_hash,proof:row.proof,expiresAt:Number(row.expires_at)};
  },
  async putLeaseOnce(x){return await rpc('radar_qa_online_put_lease',{p_run:x.runId,p_sealed:x.sealed,p_issued:x.issuedAt,p_expiry:x.expiresAt})===true;},
  async takeLease(runId,_now){
   const out=await rpc('radar_qa_online_take_lease',{p_run:runId});
   if(!Array.isArray(out)||out.length!==1)return null;const row=out[0];
   return {runId:row.run_id,sealed:row.sealed,issuedAt:Number(row.issued_at),expiresAt:Number(row.expires_at)};
  },
 };
}
function reviewedIds(raw:string){
 const ids=raw.split(',');if(ids.length!==3||new Set(ids).size!==3||ids.some(id=>!/^(?:greenhouse|lever):[a-z0-9_-]{1,100}:[a-z0-9_-]{1,100}$/i.test(id)))throw Error('qa_reviewed_jobs_required');return ids.sort();
}
export function prepareRadarQaCatalogEmail(client:SupabaseClient,runId:string,reviewed:string,input:RadarEmailInput){
 return prepareRadarListingEmail(client,input,async records=>{
  const ids=reviewedIds(reviewed);
  if(!input.dispatchId||!input.qaPreviewOrigin||records.length!==3||records.map(r=>r.source_id).sort().join(',')!==ids.join(','))throw Error('qa_reviewed_jobs_refused');
  const saved=await client.rpc('radar_qa_online_insert_catalog',{p_run:runId,p_dispatch:input.dispatchId,p_records:records}).abortSignal(AbortSignal.timeout(5000));
  if(saved.error||saved.data!==3)throw Error('qa_catalog_insert_refused');
 });
}

// Server-only; the Edge entry uses the platform-injected key for exact carvio-dev. No client
// credential is loaded at all in a disabled or non-dev function. Hosted setup is a later approval.
export function createRadarQaOnlineRuntime(makeClient:(url:string,key:string)=>SupabaseClient,runtimeEnv:(key:string)=>string|undefined,opts:{request?:typeof fetch;clock?:()=>number;approvedBoards?:readonly ApprovedRadarBoard[]}={}) {
 const unavailable=()=>new Response(null,{status:404,headers:{'Cache-Control':'no-store'}});
 try {
  if(runtimeEnv('SUPABASE_URL')!==dev||runtimeEnv('RADAR_SUPABASE_URL')!==dev||runtimeEnv('RADAR_EXPECTED_PROJECT_REF')!=='pzykndfxenwqnpvrbkby'||runtimeEnv('RADAR_QA_ONLINE_DEPLOY_ENABLED')!=='dev-online-only-reviewed')return unavailable;
  const env=(key:string)=>key==='RADAR_SUPABASE_SERVICE_ROLE_KEY'?runtimeEnv('SUPABASE_SERVICE_ROLE_KEY'):runtimeEnv(key);
  const key=required(env,'RADAR_SUPABASE_SERVICE_ROLE_KEY');
  if(!key||!radarEdgeCredentialPinned(env))return unavailable;
  const encryption=required(env,'RADAR_QA_ONLINE_ENCRYPTION_KEY');
  if(!/^[A-Za-z0-9_-]{43}$/.test(encryption))return unavailable;
  const tick=parsedTime(required(env,'RADAR_QA_LIVE_TICK_UTC'));
  const setupOpens=parsedTime(required(env,'RADAR_QA_SETUP_OPENS_UTC'));
  const setupCloses=parsedTime(required(env,'RADAR_QA_SETUP_CLOSES_UTC'));
  const proofStop=parsedTime(required(env,'RADAR_QA_PROOF_STOP_UTC'));
  const runId=required(env,'RADAR_QA_LIVE_RUN_ID');
  const request=opts.request||fetch;
  const approvedBoards=opts.approvedBoards||APPROVED_RADAR_BOARDS;
  const client=makeClient(dev,key);
  const store=createQaRuntimeStore(client);
  return createQaOnlineFlow({runId,setupOpens,setupCloses,tick,proofStop,env,clientId:required(env,'RADAR_QA_ONLINE_CLIENT_ID'),clientSecret:required(env,'RADAR_QA_ONLINE_CLIENT_SECRET'),setupNonce:required(env,'RADAR_QA_SETUP_NONCE'),localKey:Buffer.from(encryption,'base64url')},store,(id,liveTargetGuard,qaPreviewOrigin,transport,now)=>{
   const reviewed=required(env,'RADAR_QA_REVIEWED_JOB_IDS');
   reviewedIds(reviewed);
   const collectFresh=createRadarSourceCollector(request,approvedBoards);
   return runRadarDispatch(id,{store:createRadarDispatchStore(client),collectFresh,verifyApplication:job=>verifyRadarApplication(job,request),approvedBoards,liveEnabled:true,qaPreviewOrigin,liveTargetGuard,now,transport,publish:input=>prepareRadarQaCatalogEmail(client,runId,reviewed,input)},'live');
  },request,opts.clock||Date.now);
 }catch{return unavailable;}
}
