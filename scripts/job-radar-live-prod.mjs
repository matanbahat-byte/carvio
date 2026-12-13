// Production live sender entry point. OFF by default and refuses to run unless every switch below is set on purpose.
// It only talks to the production database and only sends to users with saved explicit consent.
// Activating it requires the reviewed workflow change plus production secrets set by the repo owner.
// --dry-run uses the production database but never touches Gmail, OAuth or the public catalog; use it for QA.
import {createClient} from '@supabase/supabase-js';
import {createRadarWorker} from '../lib/job-radar-worker.ts';
import {runRadarBatch} from '../lib/job-radar-runner.ts';
import {radarDueToday,radarWindowState,radarJerusalemDate} from '../lib/job-radar-schedule.ts';
import {classifyRadarRun} from '../lib/job-radar-run-outcome.ts';
const PROD_URL='https://uvaurzhmziscgfqbgopt.supabase.co';
const dryRun=process.argv.includes('--dry-run');
const watchdog=process.argv.includes('--watchdog');
const blocked=(code)=>{console.log(JSON.stringify({mode:dryRun?'dry-run':'live',blocked:code,sent:0}));process.exit(2);};
const known=['--live','--dry-run','--watchdog'];
if(process.argv.slice(2).some(a=>!known.includes(a))||(!dryRun&&!watchdog&&!process.argv.includes('--live')))blocked(dryRun||watchdog?'invalid_arguments':'live_switches_off');
const now=new Date();
if(!dryRun&&!watchdog&&process.env.RADAR_LIVE_ENABLED!=='yes-send-real-email')blocked('live_switches_off');
if(!dryRun&&!watchdog&&process.env.RADAR_FORCE_SLOT_DATE&&process.env.RADAR_FORCE_SLOT_DATE!==radarJerusalemDate(now))blocked('force_slot_date_not_today');
const {RADAR_SUPABASE_URL:url,RADAR_SUPABASE_SERVICE_ROLE_KEY:key,RADAR_GMAIL_CLIENT_ID:clientId,RADAR_GMAIL_CLIENT_SECRET:clientSecret,RADAR_GMAIL_REFRESH_TOKEN:refreshToken,RADAR_POSTAL_ADDRESS:postalAddress}=process.env;
if(url!==PROD_URL||!key)blocked('production_database_credentials_required');
if(!dryRun&&!watchdog&&(!clientId||!clientSecret||!refreshToken))blocked('gmail_oauth_missing');
const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
// Watchdog is read-only: it reads preferences and dispatch rows, never touches Gmail, OAuth or the catalog, and sends nothing.
const prefs=[];
for(let offset=0;offset<2000;offset+=100){
 const r=await client.from('job_radar_preferences').select('user_id,frequency_per_week').eq('enabled',true).order('user_id').range(offset,offset+99).abortSignal(AbortSignal.timeout(10000));
 if(r.error)blocked('subscription_enumeration_unavailable');
 prefs.push(...r.data);if(r.data.length<100)break;
}
const ids=prefs.map(x=>x.user_id);
const dueToday=prefs.filter(x=>radarDueToday(now,x.frequency_per_week)).length;
const windowState=radarWindowState(now);
if(watchdog){
 const today=radarJerusalemDate(now);
 const d=await client.from('job_radar_dispatches').select('state').eq('slot_date',today).eq('mode','live').abortSignal(AbortSignal.timeout(10000));
 if(d.error)blocked('dispatch_read_unavailable');
 const states={};for(const x of d.data)states[x.state]=(states[x.state]||0)+1;
 // A due user with no live dispatch row for today means the morning trigger never ran in the window. No-match days still leave a skipped row.
 const outcome=dueToday===0?'nothing_due_today':windowState==='before'?'too_early_to_judge':d.data.length>0?'trigger_ran':'missed_trigger';
 console.log(JSON.stringify({mode:'watchdog',day:today,eligible:ids.length,dueToday,windowState,liveDispatchRows:d.data.length,states,outcome}));
 process.exit(outcome==='missed_trigger'?1:0);
}
// Dry run never instantiates Gmail transport, never refreshes OAuth and never publishes catalog rows.
const worker=dryRun?createRadarWorker(client):createRadarWorker(client,{credentials:{clientId,clientSecret,refreshToken},liveEnabled:true,postalAddress});
const summary=await runRadarBatch({userIds:ids,dispatch:id=>worker.dispatch(id,dryRun?'dry-run':'live'),maxSends:Number(process.env.RADAR_MAX_SENDS_PER_RUN)||25,throttleMs:Number(process.env.RADAR_THROTTLE_MS)||3000});
const outcome=classifyRadarRun({eligible:ids.length,dueToday,windowState,summary});
// No recipient, account ID, subject, body or token is logged.
console.log(JSON.stringify({mode:dryRun?'dry-run':'live',eligible:ids.length,dueToday,windowState,outcome,...summary}));
if(outcome==='send_failed')process.exit(1);
