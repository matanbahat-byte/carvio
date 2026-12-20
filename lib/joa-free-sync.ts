import { type JoaControl } from './joa-preview-control.ts';

const DAY = 86_400_000;
const MIN = 60_000;
export const JOA_FREE_ALLOWANCE = 1_000;
export const JOA_LOCAL_CEILING = JOA_FREE_ALLOWANCE - 1;
export const JOA_WARN_AT = 800;
export const JOA_SYNC_NOT_BEFORE = Date.parse('2027-01-01T00:00:00Z');
const MAX_CANDIDATES = 2_000;
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const CATEGORIES = ['Operations & Admin','Logistics & Transport','Skilled Technician','Finance','Healthcare','Retail'] as const;
type Category = (typeof CATEGORIES)[number];
export type JoaFixedScope = { category: Category; city?: string };
export type JoaSyncJob = { id:string; url:string; urlKey:string; title:string; company:string; employerKey:string; readAt:number; status:'held'|'removed' };
type SyncStatus = 'reserved'|'done'|'partial'|'not_due'|'budget_stop'|'scope_too_dense'|'source_refused'|'uncertain'|'invalid_response'|'operator_hold';
export type JoaSyncEvent = { day:string; status:SyncStatus; recordsUsed:number|null; recordsReserved:number; jobsAdded:number; jobsRemoved:number;
  candidatesAdded:number; candidatesRejected:number; duplicateRows:number; upperUsed:number; remainingBeforeCeiling:number; providerRemaining:number|null; alert80:boolean };
export type JoaIngestState = { revision:number; scopeKey:string; checkpoint:number; lastRunAt:number|null; attemptDay:string|null; meterMonth:string;
  meterUpperUsed:number; jobs:JoaSyncJob[]; reports:JoaSyncEvent[] };
export interface JoaIngestStore {
  read():Promise<JoaIngestState|null>;
  replace(expectedRevision:number,next:JoaIngestState):Promise<boolean>;
}
export type JoaMeta = { month:string; used:number; totalEstimate:number };
export type JoaListingResult = { status:number; charged:number|null; used:number|null; remaining:number|null; resetAt:number|null; data:unknown };
export interface JoaIntake {
  estimate(query:URLSearchParams):Promise<JoaMeta>;
  readListings(query:URLSearchParams):Promise<JoaListingResult>;
}
export const utcDay=(n:number)=>new Date(n).toISOString().slice(0,10);
export const utcMonth=(n:number)=>utcDay(n).slice(0,7);
export function nextMonthUTC(now:number) { const t=new Date(now); return Date.UTC(t.getUTCFullYear(), t.getUTCMonth()+1, 1); }
const int = (x:unknown, lo:number, hi:number):x is number => Number.isSafeInteger(x) && Number(x)>=lo && Number(x)<=hi;
const safeText=(s:unknown,max:number):s is string=>typeof s==='string' && s.length>0 && s.length<=max && !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(s) && !!s.trim();
const linkKey=(raw:unknown)=>{
  if (!safeText(raw,1500)) return null;
  try {
    const u=new URL(raw);
    if(u.protocol!=='https:'||u.username||u.password||u.port||!u.hostname.includes('.')) return null;
    u.hash='';
    for(const key of [...u.searchParams.keys()]) if (/^(utm_.*|gclid|fbclid|msclkid)$/i.test(key)) u.searchParams.delete(key);
    u.searchParams.sort();
    return u.href.replace(/\/(?=\?|$)/,'');
  }catch{return null;}
};
function scopeKey(scope:JoaFixedScope) {
  if(!CATEGORIES.includes(scope.category)|| (scope.city!==undefined && (!safeText(scope.city,65)|| !/^[\p{L}\p{M} .’'-]+$/u.test(scope.city)))) throw Error('Invalid narrow category or city');
  return `${scope.category}|${scope.city??''}`;
}
export function initializeJoaIntake(scope:JoaFixedScope,verifiedCheckpoint:number,now:number):JoaIngestState {
  if(!int(now,JOA_SYNC_NOT_BEFORE,8.64e15-1)||!int(verifiedCheckpoint,Math.max(JOA_SYNC_NOT_BEFORE,now-7*DAY),now)) throw Error('Require an explicit recent verified start; no full or legacy backfill');
  return {revision:0,scopeKey:scopeKey(scope),checkpoint:verifiedCheckpoint,lastRunAt:null,attemptDay:null,meterMonth:utcMonth(now),meterUpperUsed:0,jobs:[],reports:[]};
}
const WINDOW_OVERLAP=2*MIN;
function queryFor(scope:JoaFixedScope,lo:number,hi:number) {
  const q=new URLSearchParams({country:'IL',category:scope.category,listed_after:new Date(lo).toISOString(),listed_before:new Date(hi).toISOString()});
  if(scope.city) q.set('city',scope.city);
  return q;
}
function withReport(state:JoaIngestState,report:JoaSyncEvent):JoaIngestState {
  return {...state,revision:state.revision+1,reports:[...state.reports.filter(x=>x.day!==report.day),report].slice(-64)};
}
function event(day:string,status:SyncStatus,upperUsed:number,recordsReserved=0,recordsUsed:number|null=0,providerRemaining:number|null=null):JoaSyncEvent {
  return {day,status,recordsUsed,recordsReserved,jobsAdded:0,jobsRemoved:0,candidatesAdded:0,candidatesRejected:0,duplicateRows:0,upperUsed,
    remainingBeforeCeiling:Math.max(0,JOA_LOCAL_CEILING-upperUsed),providerRemaining,alert80:upperUsed>=JOA_WARN_AT};
}
function parsePage(payload:unknown,limit:number,now:number) {
  if(!payload||typeof payload!=='object') return null;
  const p=payload as {data?:unknown;next_cursor?:unknown;has_more?:unknown};
  if(!Array.isArray(p.data)||p.data.length>limit||typeof p.has_more!=='boolean' || (p.has_more ? !safeText(p.next_cursor,2000) : p.next_cursor!==null)) return null;
  const jobs:JoaSyncJob[]=[]; let rejected=0;
  for(const raw of p.data as Array<Record<string,unknown>>) {
    if(!raw||typeof raw!=='object'||!safeText(raw.id,36)||!UUID.test(raw.id)||raw.country!=='IL'||raw.status!=='live'||!safeText(raw.title,200)) return null;
    const company=raw.company;
    const url=raw.apply_url||raw.canonical_url;
    const canonical=linkKey(url);
    if(!canonical||typeof url!=='string'||!safeText(company,170)||!safeText(raw.company_slug,121)||!(/^[a-z0-9][a-z0-9-]{0,120}$/).test(raw.company_slug)) { rejected++; continue; }
    jobs.push({id:raw.id.toLowerCase(),url,urlKey:canonical,title:raw.title,company,employerKey:raw.company_slug,readAt:now,status:'held'});
  }
  return {jobs,rejected,hasMore:p.has_more};
}

/** Offline planner/runner. One metered request per rolling 24h AND calendar UTC day. Neither this nor cleanup publishes a job. */
export async function runJoaFreeSync(store:JoaIngestStore,api:JoaIntake,scope:JoaFixedScope,clock:()=>number):Promise<JoaSyncEvent> {
  const now=clock(), day=utcDay(now),month=utcMonth(now);
  if(now<JOA_SYNC_NOT_BEFORE) return event(day,'not_due',1000,0,0,0);
  const old=await store.read();
  if(!old || !int(old.revision,0,Number.MAX_SAFE_INTEGER-4)||old.scopeKey!==scopeKey(scope)||!int(old.checkpoint,JOA_SYNC_NOT_BEFORE,now)||old.checkpoint<now-7*DAY||old.meterMonth>month||!int(old.meterUpperUsed,0,1000)||!Array.isArray(old.jobs)||!Array.isArray(old.reports)) throw Error('Unknown sync state, scope or stale checkpoint; no intake');
  if(old.attemptDay===day || (old.lastRunAt!==null && (now-old.lastRunAt<DAY))) return event(day,'not_due',old.meterUpperUsed);
  // No blind replay after an incomplete or unaccounted pull. Preserve the exact previous outcome for operator review.
  if(['reserved','uncertain','partial','invalid_response','source_refused'].includes(old.reports.at(-1)?.status??''))return event(day,'operator_hold',old.meterUpperUsed,0,null);
  const initialUsed=old.meterMonth===month?old.meterUpperUsed:0;
  const lo=Math.max(JOA_SYNC_NOT_BEFORE-1,old.checkpoint-WINDOW_OVERLAP);
  const maxHi=Math.min(old.checkpoint+DAY,now-5*MIN);
  if(maxHi<=old.checkpoint) return event(day,'not_due',initialUsed);
  let hi=maxHi, used=initialUsed, providerRemaining:number|null=null, cap=0, chosen=false;
  const daysLeft=Math.ceil((nextMonthUTC(now)-Date.parse(day+'T00:00:00Z'))/DAY);
  for(let i=0;i<5;i++){
    const estimate=await api.estimate(queryFor(scope,lo,hi));
    if(estimate.month!==month||!int(estimate.used,0,1000)||!int(estimate.totalEstimate,0,Number.MAX_SAFE_INTEGER)) throw Error('Cannot verify account meter or zero-record estimate');
    used=Math.max(used,estimate.used);providerRemaining=1000-estimate.used;
    const budget=JOA_LOCAL_CEILING-used;
    cap=Math.min(40,Math.max(0,budget),Math.ceil(Math.max(0,budget)/daysLeft));
    if(!cap) break;
    if(estimate.totalEstimate<=cap) { chosen=true;break; }
    const next=old.checkpoint+Math.floor((hi-old.checkpoint)/2);
    if(next<old.checkpoint+MIN) break;
    hi=next;
  }
  const before={...old,lastRunAt:now,attemptDay:day,meterMonth:month,meterUpperUsed:used};
  if(!chosen){
    const final=event(day,cap?'scope_too_dense':'budget_stop',used,0,0,providerRemaining);
    if(!await store.replace(old.revision,withReport(before,final))) throw Error('Sync already claimed');
    return final;
  }
  if (utcMonth(clock())!==month || nextMonthUTC(now)-clock()<MIN) throw Error('Too close to meter reset');
  const reserved=event(day,'reserved',used+cap,cap,null,providerRemaining);
  if(!await store.replace(old.revision,withReport({...before,meterUpperUsed:used+cap},reserved))) throw Error('Sync already claimed');
  const q=queryFor(scope,lo,hi); q.set('limit',String(cap));
  let res:JoaListingResult|null=null;
  try{ if(utcMonth(clock())===month&&nextMonthUTC(now)-clock()>=MIN) res=await api.readListings(q); }catch{ /* Charge is uncertain; retain the full reservation. No retry. */ }
  const meterTrusted=!!res && int(res.charged,0,cap)&&int(res.used,res.charged,1000)&&int(res.remaining,0,1000)&&res.remaining+res.used===1000&&res.resetAt===nextMonthUTC(now)&&utcMonth(clock())===month;
  const upper=meterTrusted?Math.max(used+res!.charged!,res!.used!):used+cap;
  const page=res?.status===200&&meterTrusted?parsePage(res.data,cap,now):null;
  const phase:SyncStatus=!res?'uncertain':res.status!==200?'source_refused':!page?'invalid_response':page.hasMore?'partial':'done';
  for(let i=0;i<8;i++){
    const cur=await store.read();
    if(!cur||cur.attemptDay!==day||cur.lastRunAt!==now||cur.reports.at(-1)?.status!=='reserved') throw Error('Reservation superseded; no replay');
    const final=event(day,phase,upper,cap,meterTrusted?res!.charged:null,meterTrusted?res!.remaining:providerRemaining);
    final.candidatesRejected=page?.rejected??0;
    // A partial page is recorded but not retained. Without a stable complete window, don't freeze a quota-burning cursor across days.
    const candidates=[...cur.jobs]; const ids=new Set(candidates.map(x=>x.id)); const urls=new Set(candidates.filter(x=>x.status==='held').map(x=>x.urlKey));
    if(page&&!page.hasMore) for(const job of page.jobs){
      if(ids.has(job.id)||urls.has(job.urlKey)){final.duplicateRows++;continue;}
      candidates.push(job); ids.add(job.id); urls.add(job.urlKey); final.candidatesAdded++;
    }
    if(candidates.length>MAX_CANDIDATES){ final.status='scope_too_dense';final.candidatesAdded=0; }
    const applied=final.status==='done';
    if(await store.replace(cur.revision,withReport({...cur,checkpoint:applied?hi:cur.checkpoint,meterUpperUsed:upper,jobs:applied?candidates:cur.jobs},final))) {
      const persisted=(await store.read())?.reports.find(x=>x.day===day);
      if(!persisted||persisted.status!==final.status)throw Error('Daily outcome could not be verified; no replay');
      return persisted;
    }
  }
  throw Error('Reserved usage retained; could not commit daily outcome');
}

export function scrubRemovedIngestJobs(jobs:JoaSyncJob[],control:JoaControl) {
  const gone=new Set(control.seed.removed.map(s=>s.toLowerCase()));
  const employers=new Set(control.notices.flatMap(n=>n.employerKeys));
  let removed=0;
  const staged=jobs.map(j=>{
    if(j.status!=='held'||(!gone.has(j.id)&&!employers.has(j.employerKey)))return j;
    removed++;return {...j,url:'',urlKey:'',title:'',company:'',status:'removed' as const};
  });
  return {staged,removed};
}

/** Removes known staged rows only, following the existing two-feed / verified-notice control. Never alters the baseline. */
export async function applyIngestTombstones(store:JoaIngestStore,control:JoaControl):Promise<number> {
  if(control.phase!=='ready') throw Error('Cleanup checkpoint incomplete');
  for(let i=0;i<8;i++){
    const old=await store.read(); if(!old) throw Error('Intake state unavailable');
    const {staged,removed}=scrubRemovedIngestJobs(old.jobs,control);
    if(!removed) return 0;
    if(await store.replace(old.revision,{...old,revision:old.revision+1,jobs:staged})) return removed;
  }
  throw Error('Could not commit cleanup');
}
