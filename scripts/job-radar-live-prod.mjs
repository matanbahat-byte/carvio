// Production live sender entry point. OFF by default and refuses to run unless every switch below is set on purpose.
// It only talks to the production database and only sends to users with saved explicit consent.
// Activating it requires the reviewed workflow change plus production secrets set by the repo owner.
// --dry-run uses the production database but never touches Gmail, OAuth or the public catalog; use it for QA.
import {createClient} from '@supabase/supabase-js';
import {createRadarWorker} from '../lib/job-radar-worker.ts';
import {runRadarBatch} from '../lib/job-radar-runner.ts';
const PROD_URL='https://uvaurzhmziscgfqbgopt.supabase.co';
const dryRun=process.argv.includes('--dry-run');
const blocked=(code)=>{console.log(JSON.stringify({mode:dryRun?'dry-run':'live',blocked:code,sent:0}));process.exit(2);};
const known=['--live','--dry-run'];
if(process.argv.slice(2).some(a=>!known.includes(a))||(!dryRun&&!process.argv.includes('--live')))blocked(dryRun?'invalid_arguments':'live_switches_off');
if(!dryRun&&process.env.RADAR_LIVE_ENABLED!=='yes-send-real-email')blocked('live_switches_off');
const {RADAR_SUPABASE_URL:url,RADAR_SUPABASE_SERVICE_ROLE_KEY:key,RADAR_GMAIL_CLIENT_ID:clientId,RADAR_GMAIL_CLIENT_SECRET:clientSecret,RADAR_GMAIL_REFRESH_TOKEN:refreshToken,RADAR_POSTAL_ADDRESS:postalAddress}=process.env;
if(url!==PROD_URL||!key)blocked('production_database_credentials_required');
if(!dryRun&&!clientId||!dryRun&&!clientSecret||!dryRun&&!refreshToken)blocked('gmail_oauth_missing');
const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
// Dry run never instantiates Gmail transport, never refreshes OAuth and never publishes catalog rows.
const worker=dryRun?createRadarWorker(client):createRadarWorker(client,{credentials:{clientId,clientSecret,refreshToken},liveEnabled:true,postalAddress});
const ids=[];
for(let offset=0;offset<2000;offset+=100){
 const r=await client.from('job_radar_preferences').select('user_id').eq('enabled',true).order('user_id').range(offset,offset+99).abortSignal(AbortSignal.timeout(10000));
 if(r.error)blocked('subscription_enumeration_unavailable');
 ids.push(...r.data.map(x=>x.user_id));if(r.data.length<100)break;
}
const summary=await runRadarBatch({userIds:ids,dispatch:id=>worker.dispatch(id,dryRun?'dry-run':'live'),maxSends:Number(process.env.RADAR_MAX_SENDS_PER_RUN)||25,throttleMs:Number(process.env.RADAR_THROTTLE_MS)||3000});
// No recipient, account ID, subject, body or token is logged.
console.log(JSON.stringify({mode:dryRun?'dry-run':'live',...summary}));
