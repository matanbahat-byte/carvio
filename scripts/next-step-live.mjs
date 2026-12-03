// Live next-day reminder sender. OFF by default. Same switches and the same dev-only database guard as job-radar-live.mjs.
import {createClient} from '@supabase/supabase-js';
import {createNextStepWorker} from '../lib/next-step-worker.ts';
import {runRadarBatch} from '../lib/job-radar-runner.ts';
const DEV_URL='https://pzykndfxenwqnpvrbkby.supabase.co';
const blocked=(code)=>{console.log(JSON.stringify({mode:'live',blocked:code,sent:0}));process.exit(2);};
if(!process.argv.includes('--live')||process.env.RADAR_LIVE_ENABLED!=='yes-send-real-email')blocked('live_switches_off');
const {RADAR_SUPABASE_URL:url,RADAR_SUPABASE_SERVICE_ROLE_KEY:key,RADAR_GMAIL_CLIENT_ID:clientId,RADAR_GMAIL_CLIENT_SECRET:clientSecret,RADAR_GMAIL_REFRESH_TOKEN:refreshToken}=process.env;
if(url!==DEV_URL||!key)blocked('isolated_dev_database_credentials_required');
if(!clientId||!clientSecret||!refreshToken)blocked('gmail_oauth_missing');
const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const worker=createNextStepWorker(client,{credentials:{clientId,clientSecret,refreshToken},liveEnabled:true});
// Candidates: active Job Radar consent or reminder opt-in. The database re-checks consent per person.
const ids=new Set();
for(const [table,col] of [['job_radar_preferences','enabled'],['next_step_reminder_optins','enabled']]){
 for(let offset=0;offset<2000;offset+=100){
  const r=await client.from(table).select('user_id').eq(col,true).order('user_id').range(offset,offset+99).abortSignal(AbortSignal.timeout(10000));
  if(r.error)blocked('subscription_enumeration_unavailable');
  r.data.forEach(x=>ids.add(x.user_id));if(r.data.length<100)break;
 }
}
const summary=await runRadarBatch({userIds:[...ids].sort(),dispatch:id=>worker.dispatch(id,'live'),maxSends:Number(process.env.RADAR_MAX_SENDS_PER_RUN)||25,throttleMs:Number(process.env.RADAR_THROTTLE_MS)||3000});
console.log(JSON.stringify({mode:'live',kind:'next-step',...summary}));
