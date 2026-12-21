import {radarEdgeAuthorized,radarEdgeCredentialPinned} from './job-radar-edge.ts';
import type {RadarLiveTargetGuard} from './job-radar-dispatch.ts';
import {radarQaLinkOrigin} from './job-radar-qa-origin.ts';
import {radarScheduleSlot} from './job-radar-schedule.ts';

const DEV_REF='pzykndfxenwqnpvrbkby';
const DEV_ORIGIN=`https://${DEV_REF}.supabase.co`;
const HEADERS={'Cache-Control':'no-store'};
type Env=(name:string)=>string|undefined;
type RunOne=(userId:string,guard:RadarLiveTargetGuard,now:()=>Date,previewOrigin:string)=>Promise<{status:string}>;
const reply=(status:number,error:string)=>Response.json({error,sent:0},{status,headers:HEADERS});
const isDev=(value:string|undefined)=>value===DEV_ORIGIN||value===`${DEV_ORIGIN}/`;

// Separate, default-off, temporary QA endpoint. No body/query recipient, no enumeration,
// no watchdog/heartbeat or general live mode. Configure only after an exact owner approval.
export function createRadarQaLiveHandler(env:Env,runOne:RunOne,now:()=>Date=()=>new Date()) {
 return async function handle(request:Request):Promise<Response> {
  if(request.method!=='POST')return reply(405,'method_refused');
  if(!radarEdgeAuthorized(request.headers.get('authorization'),env('RADAR_QA_LIVE_NONCE')))return reply(401,'unauthorized');
  if(new URL(request.url).search)return reply(400,'query_refused');
  if(env('RADAR_QA_LIVE_ENABLED')!=='one-approved-qa-attempt'||env('RADAR_FORCE_SLOT_DATE'))return reply(403,'qa_switches_off');
  if(!isDev(env('SUPABASE_URL'))||!isDev(env('RADAR_SUPABASE_URL'))||env('RADAR_EXPECTED_PROJECT_REF')!==DEV_REF||!radarEdgeCredentialPinned(env))return reply(403,'dev_project_required');
  const runId=env('RADAR_QA_LIVE_RUN_ID')||'';
  if(!/^[a-z0-9][a-z0-9-]{11,63}$/.test(runId)||request.headers.get('x-radar-qa-run')!==runId)return reply(403,'qa_run_refused');
  const id=env('RADAR_QA_LIVE_USER_ID')||'';
  const email=env('RADAR_QA_LIVE_EMAIL')||'';
  const tick=env('RADAR_QA_LIVE_TICK_UTC')||'';
  const previewOrigin=radarQaLinkOrigin(env('RADAR_QA_LIVE_LINK_ORIGIN'));
  if(!previewOrigin)return reply(403,'qa_link_origin_required');
  const starts=Date.parse(tick);
  if(!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id)||!/^carvio\.team\+qa[a-z0-9._-]{0,35}@gmail\.com$/.test(email)||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:00Z$/.test(tick)||!Number.isFinite(starts)||new Date(starts).toISOString()!==tick.replace('Z','.000Z'))return reply(403,'qa_binding_required');
  const slot=radarScheduleSlot(new Date(starts),7);
  const clock=()=>{const at=now();return !!slot&&at.getTime()>=starts&&at.getTime()<starts+180_000&&radarScheduleSlot(at,7)===slot;};
  if(!clock())return reply(409,'qa_window_closed');
  const guard:RadarLiveTargetGuard=(targetId,targetEmail)=>targetId===id&&targetEmail===email&&clock();
  try {
   const result=await runOne(id,guard,now,previewOrigin);
   const outcome=['sent','failed','unknown','skipped','cancelled','blocked'].includes(result.status)?result.status:'unexpected_qa_outcome';
   // Only terminal provider acceptance plus a durable finish returns sent from the worker.
   return Response.json({mode:'qa-live',outcome,sent:outcome==='sent'?1:0},{status:outcome==='sent'?200:422,headers:HEADERS});
  } catch {return reply(500,'qa_run_failed');}
 };
}
