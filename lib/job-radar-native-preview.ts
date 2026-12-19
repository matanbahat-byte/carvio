import {radarEdgeAuthorized,radarEdgeHandle,type EdgeRun,type EdgeRunMode} from './job-radar-edge.ts';
import {radarWindowState} from './job-radar-schedule.ts';

const DEV_REF='pzykndfxenwqnpvrbkby';
const DEV_ORIGIN=`https://${DEV_REF}.supabase.co`;
const headers={'Cache-Control':'no-store'};
type Env=(key:string)=>string|undefined;

// No caller input can select a mode, project, user, time or recovery override.
// This surface is for the one approved carvio-dev QA tick, not the production sender.
export function createRadarNativePreview(env:Env, makeRun:(env:Env)=>EdgeRun, clock=()=>new Date()) {
  return async (req:Request):Promise<Response>=>{
    const secret=env('RADAR_NATIVE_PREVIEW_NONCE');
    const authorization=req.headers.get('authorization');
    if(!radarEdgeAuthorized(authorization,secret)) return Response.json({error:'unauthorized'},{status:401,headers});
    const url=new URL(req.url);
    const proof=env('RADAR_NATIVE_PREVIEW_RUN_ID');
    if(req.method!=='POST'||url.search||url.hash||!proof||!/^[a-z0-9-]{8,72}$/.test(proof)||req.headers.get('x-radar-preview-run')!==proof) {
      return Response.json({error:'preview_request_refused'},{status:403,headers});
    }
    const tick=env('RADAR_NATIVE_PREVIEW_TICK_UTC')||'';
    const start=Date.parse(tick);
    const now=clock();
    if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00Z$/.test(tick)||!Number.isFinite(start)||now.getTime()<start||now.getTime()>=start+180000||radarWindowState(now)!=='in') {
      return Response.json({error:'preview_window_closed'},{status:409,headers});
    }
    const backend=env('SUPABASE_SERVICE_ROLE_KEY');
    const user=env('RADAR_NATIVE_PREVIEW_QA_ID');
    if(env('SUPABASE_URL')?.replace(/\/$/,'')!==DEV_ORIGIN||!backend||!user||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user)||env('RADAR_FORCE_SLOT_DATE')) {
      return Response.json({error:'carvio_dev_qa_config_required'},{status:403,headers});
    }
    const allowed:Env=key=>({RADAR_CRON_SECRET:secret,RADAR_EXPECTED_PROJECT_REF:DEV_REF,RADAR_SUPABASE_URL:DEV_ORIGIN,RADAR_SUPABASE_SERVICE_ROLE_KEY:backend,RADAR_PROBE_USER_IDS:user,RADAR_PROBE_EMAIL_PREFIX:'carvio.team+qa'} as Record<string,string|undefined>)[key];
    const response=await radarEdgeHandle(new Request(`${DEV_ORIGIN}/?mode=dry-run`,{method:'POST',headers:{authorization:authorization!}}),allowed,(mode:EdgeRunMode)=>{
      if(mode!=='dry-run') throw new Error('preview_mode_refused');
      return makeRun(allowed)(mode);
    });
    const summary=await response.json();
    return Response.json({...summary,proof},{status:response.status,headers});
  };
}
