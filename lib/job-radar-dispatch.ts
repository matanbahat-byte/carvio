import process from 'node:process';
import type {PublicJob} from './free-job-sources.ts';
import type {RadarPreferences, RadarSnapshot, ApprovedRadarBoard, SentRadarJob} from './job-radar-selection.ts';
import {selectRadarJobs,radarJobUrlKey,APPROVED_RADAR_BOARDS,RADAR_FILL_TARGET} from './job-radar-selection.ts';
import {radarScheduleSlot,radarDueToday,radarJerusalemDate,radarConsentCovers,RADAR_SENDER} from './job-radar-schedule.ts';
import {renderRadarEmail, type RadarEmailInput} from './job-radar-email.ts';
import type {RadarMessage} from './job-radar-gmail.ts';
export type DispatchMode='dry-run'|'live';
export type RadarWorkerSubscription={userId:string;enabled:boolean;consentVersion:string;updatedAt:string;preferences:RadarPreferences;frequency:number;language:'he'|'en';email:string;verified:boolean;unsubscribeToken?:string};
export type DispatchOutcome='dry_run_ready'|'sent'|'failed'|'unknown'|'skipped'|'cancelled';
export type RadarDispatchStore={
 read(userId:string,mode:DispatchMode):Promise<{subscription:RadarWorkerSubscription|null;sent:SentRadarJob[]|null}>;
 claim(userId:string,slot:string,mode:DispatchMode,version:string):Promise<string|null>;
 reserve(id:string,jobs:PublicJob[]):Promise<boolean>;
 gate(id:string,version:string):Promise<boolean>;
 finish(id:string,state:DispatchOutcome,code:string,providerId?:string):Promise<void>;
};
type Dependencies={store:RadarDispatchStore;collectFresh:(jobIds?:readonly string[])=>Promise<{snapshots:RadarSnapshot[];blockers:string[]}>;publish:(input:RadarEmailInput)=>Promise<RadarMessage|null>;transport?:{verifySender:()=>Promise<string>;send:(to:string,message:RadarMessage,id:string)=>Promise<string>};approvedBoards?:readonly ApprovedRadarBoard[];verifyApplication?:(job:PublicJob)=>Promise<string|null>;now?:()=>Date;liveEnabled?:boolean;postalAddress?:string;probeEmailPrefix?:string};
function radarDispatchSlot(now:Date,frequency:number):string|null {
  // One-off override for an owner-approved late manual run: RADAR_FORCE_SLOT_DATE (YYYY-MM-DD) replaces the
  // windowed 09:00-10:29 slot for users due on the authorised Jerusalem date.
  const forced=process.env.RADAR_FORCE_SLOT_DATE;
  if(forced&&/^\d{4}-\d{2}-\d{2}$/.test(forced))return forced===radarJerusalemDate(now)&&radarDueToday(now,frequency)?forced:null;
  return radarScheduleSlot(now,frequency);
}
// Boards the collector reported as stale or unavailable, resolved back to their approved board so a
// retry can name them with the board's own token case. Blocker shapes:
// fresh_snapshot_required:provider:token:region, source_unavailable:token, source_backoff:token.
function staleBoardIds(blockers:readonly string[],approved:readonly ApprovedRadarBoard[]=APPROVED_RADAR_BOARDS):string[] {
  const wanted=new Set<string>();
  for(const blocker of blockers) {
    const full=/^(?:fresh_snapshot_required):([\w-]+):([\w-]+)(?::[\w-]+)?$/.exec(blocker);
    if(full) { wanted.add(`${full[1]}:${full[2].toLowerCase()}`); continue; }
    const tokenOnly=/^(?:source_unavailable|source_backoff):([\w-]+)$/.exec(blocker);
    if(tokenOnly) wanted.add(`:${tokenOnly[1].toLowerCase()}`);
  }
  if(!wanted.size) return [];
  const boards=new Set<string>();
  for(const {board} of approved) {
    const providerToken=`${board.provider}:${board.token.toLowerCase()}`;
    if(wanted.has(providerToken)||wanted.has(`:${board.token.toLowerCase()}`)) boards.add(`${board.provider}:${board.token}:retry`);
  }
  return [...boards];
}
// Merge retried snapshots over the first pass, newest per board wins.
function mergeSnapshots(base:readonly RadarSnapshot[],extra:readonly RadarSnapshot[]):RadarSnapshot[] {
  const byBoard=new Map<string,RadarSnapshot>();
  for(const snapshot of [...base,...extra]) {
    const key=`${snapshot.board.provider}:${snapshot.board.token.toLowerCase()}:${snapshot.board.region||'global'}`;
    const seen=byBoard.get(key);
    if(!seen||Date.parse(snapshot.fetchedAt)>=Date.parse(seen.fetchedAt)) byBoard.set(key,snapshot);
  }
  return [...byBoard.values()];
}
export async function runRadarDispatch(userId:string,deps:Dependencies,mode:DispatchMode='dry-run') {
  if(!['dry-run','live'].includes(mode))return {status:'blocked',code:'invalid_mode'};
  if(mode==='live'&&!deps.liveEnabled)return {status:'blocked',code:'live_disabled'};
  const now=()=>deps.now?.()||new Date();
  let dispatchId:string|null=null;
  let sendStarted=false;
  let providerId:string|undefined;
  try {
    const initial=await deps.store.read(userId,mode);
    const s=initial.subscription;
    if(!s?.enabled||!radarConsentCovers(s.consentVersion,s.frequency)||!s.verified)return {status:'skipped',code:'consent_or_verified_account_required'};
    // Dry-run is a probe: the account's email must match the QA-alias pattern, not just an id list.
    if(mode==='dry-run'&&deps.probeEmailPrefix&&!s.email.toLowerCase().startsWith(deps.probeEmailPrefix.toLowerCase()))return {status:'skipped',code:'probe_domain_required'};
    if(mode==='live'&&!s.unsubscribeToken)return {status:'blocked',code:'unsubscribe_required'};
    const slot=radarDispatchSlot(now(),s.frequency);
    if(!slot)return {status:'skipped',code:'outside_schedule'};
    dispatchId=await deps.store.claim(userId,slot,mode,s.updatedAt);
    if(!dispatchId)return {status:'skipped',code:'duplicate_or_revoked'};
    const selection=(snapshots:RadarSnapshot[],sent:SentRadarJob[]|null)=>selectRadarJobs({subscription:{enabled:s.enabled,consentVersion:s.consentVersion,preferences:s.preferences},snapshots,sent,now:now(),approvedBoards:deps.approvedBoards,forReleaseVerification:mode==='live'});
    const collected=await deps.collectFresh();
    let picked=selection(collected.snapshots,initial.sent);
    // One targeted retry of the boards that came back stale or unavailable. A single slow ATS
    // response used to zero the whole send for that subscriber, and re-collecting every board made
    // the retry useless because the collector served the failure from its backoff cache. Only the
    // stale boards are asked for again, so a healthy board is never fetched twice.
    let snapshotsForRetry=collected.snapshots;
    const retryBoards=staleBoardIds(collected.blockers,deps.approvedBoards);
    if(retryBoards.length&&picked.jobs.length<RADAR_FILL_TARGET) {
      const retry=await deps.collectFresh(retryBoards);
      if(retry.snapshots.length) {
        snapshotsForRetry=mergeSnapshots(collected.snapshots,retry.snapshots);
        picked=selection(snapshotsForRetry,initial.sent);
      }
    }
    if(!picked.jobs.length){
      // A stale board only removes that board's postings from consideration. When other boards were
      // searched, the honest reason is that nothing new matched, not that a source was stale; the
      // stale board is only the reason when no board could be searched at all.
      const code=snapshotsForRetry.length?'no_new_jobs':(picked.blockers[0]||collected.blockers[0]||'no_new_jobs');
      await deps.store.finish(dispatchId,'skipped',code);return {status:'skipped',code};
    }
    // Fresh API-only snapshot revalidation. Do not call the existing HTML fallback.
    const fresh=await deps.collectFresh(picked.jobs.map(job=>job.id));
    const allowed=new Set(picked.jobs.map(j=>j.id));
    const selected=selection(fresh.snapshots,initial.sent);
    picked={...selected,jobs:selected.jobs.filter(j=>allowed.has(j.id))};
    if(!picked.jobs.length){await deps.store.finish(dispatchId,'skipped','no_active_relevant_jobs');return {status:'skipped',code:'no_active_relevant_jobs'};}
    if(mode==='live') {
      const verified:PublicJob[]=[];
      const seenUrls=new Set((initial.sent||[]).map(job=>radarJobUrlKey(job.url)));
      const verify=deps.verifyApplication;
      // Owner rule is 1-3 verified jobs per send, so one verified application is enough to send.
      // Keep trying for a second (target) and stop early when the ranked pool cannot produce one.
      const VERIFY_TARGET=2;
      const VERIFY_MAX_ATTEMPTS=8;
      let attempts=0;
      if(verify)for(let i=0;i<picked.jobs.length&&verified.length<VERIFY_TARGET&&attempts<VERIFY_MAX_ATTEMPTS;i+=3) {
        const group=picked.jobs.slice(i,i+3);
        attempts+=group.length;
        const urls=await Promise.all(group.map(verify));
        for(const [index,url] of urls.entries()) {
          if(!url||verified.length===VERIFY_TARGET)continue;
          const key=radarJobUrlKey(url);
          if(seenUrls.has(key))continue;
          seenUrls.add(key);
          verified.push({...group[index],url});
        }
      }
      if(verified.length<1) {
        await deps.store.finish(dispatchId,'skipped','no_active_relevant_jobs');
        return {status:'skipped',code:'no_active_relevant_jobs'};
      }
      picked.jobs=verified;
    }
    if(!await deps.store.reserve(dispatchId,picked.jobs))return {status:'skipped',code:'duplicate_or_revoked'};
    const input={jobs:picked.jobs,closeJobIds:picked.jobs.filter(job=>job.matchQuality==='close').map(job=>job.id),language:s.language,dispatchId,unsubscribeToken:s.unsubscribeToken,postalAddress:deps.postalAddress};
    // Dry run never writes public catalog rows or invokes Gmail (including OAuth).
    const message=mode==='dry-run'?renderRadarEmail(input):await deps.publish(input);
    if(!message)throw new Error('empty_message');
    if(mode==='live') {
      if(!deps.transport||await deps.transport.verifySender()!==RADAR_SENDER)throw new Error('wrong_sender');
    }
    // Re-read verified email, consent and history immediately before the durable send gate.
    const latest=await deps.store.read(userId,mode);
    const current=latest.subscription;
    const same=current?.enabled&&current.verified&&current.consentVersion===s.consentVersion&&current.updatedAt===s.updatedAt&&current.email===s.email&&radarDispatchSlot(now(),current.frequency)===slot;
    // The store's history includes this dispatch's reservations: the atomic gate
    // checks real deliveries and consent under a database row lock.
    const freshEnough=fresh.snapshots.length>0&&fresh.snapshots.every(snapshot=>{const age=now().getTime()-Date.parse(snapshot.fetchedAt);return Number.isFinite(age)&&age>=0&&age<=60000;});
    if(!same||!freshEnough||!await deps.store.gate(dispatchId,s.updatedAt)){
      await deps.store.finish(dispatchId,'cancelled','preferences_changed');return {status:'cancelled',code:'preferences_changed'};
    }
    if(mode==='dry-run'){
      await deps.store.finish(dispatchId,'dry_run_ready','simulated_success');return {status:'dry_run_ready',jobs:picked.jobs.length};
    }
    sendStarted=true;
    providerId=await deps.transport!.send(current!.email,message,dispatchId);
    await deps.store.finish(dispatchId,'sent','gmail_accepted',providerId);
    return {status:'sent',jobs:picked.jobs.length};
  } catch(error) {
    const allowedErrors=new Set(['wrong_sender','gmail_oauth_missing','gmail_oauth_failed','gmail_identity_unavailable','empty_message','dispatch_database_unavailable','preferences_unavailable','account_unavailable']);
    const rawDetail=error instanceof Error?(error as {detail?:unknown}).detail:undefined;
    const detail=typeof rawDetail==='string'?rawDetail.replace(/[^a-z0-9_:-]/g,'').slice(0,30):'';
    const code=sendStarted?`delivery_requires_reconciliation${detail?':'+detail:''}`:error instanceof Error&&allowedErrors.has(error.message)?error.message:'preparation_failed';
    // Provider acceptance followed by DB failure is also uncertain. Never resend.
    if(dispatchId){try{await deps.store.finish(dispatchId,sendStarted?'unknown':'failed',code,providerId);}catch{/* Existing claim/reservations remain; future runs cannot resend it. */}}
    return {status:sendStarted?'unknown':'failed',code};
  }
}
