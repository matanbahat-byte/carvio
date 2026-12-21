import { publicSearchUrl, type PublicSearchContext } from './public-search-context.ts';

const DAY = 86_400_000;
const CLOSED = new Set(['Rejected','Withdrawn','Accepted']);
export const SEARCH_RECEIPT_KEY='carvio.phase2-explicit-search.v1';
export const RETURNING_PREFIX = 'carvio.account-journey.v1:';
export type RecentActivity = { kind:'search'; search:PublicSearchContext; at:number } | { kind:'job'; id:string; at:number } | { kind:'application'; id:string; at:number } | { kind:'cv'; at:number };
export type AccountJourney = { latestVisit:number; previousVisit:number; activities:RecentActivity[]; seenJobs:string[]; hiddenJobs:string[]; snoozed:Record<string,number> };
const blank = (): AccountJourney => ({latestVisit:0,previousVisit:0,activities:[],seenJobs:[],hiddenJobs:[],snoozed:{}});
const isId = (v:unknown):v is string => typeof v==='string' && /^[a-zA-Z0-9_.:-]{1,220}$/.test(v);
const clip=(v:unknown, n=80)=>typeof v==='string'?v.trim().slice(0,n):'';
const stamp=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:0;
export function journeySearch(input: Partial<PublicSearchContext>): PublicSearchContext | null {
  const q=clip(input.q),country=clip(input.country); if(!q||!country) return null;
  return {language:input.language==='he'?'he':'en',q,country,city:clip(input.city),show:3,posted:input.posted==='24h'||input.posted==='7d'?input.posted:'',seniority:clip(input.seniority),experience:clip(input.experience),workMode:clip(input.workMode)};
}
export function readJourney(storage:Pick<Storage,'getItem'>, account: string): AccountJourney {
  try {
    const v = JSON.parse(storage.getItem(RETURNING_PREFIX+account)||'null'); if(!v||typeof v!=='object')return blank();
    const activities:RecentActivity[]= (Array.isArray(v.activities)?v.activities.slice(0,8):[]).flatMap((a:Record<string,unknown>)=>{
      const at=stamp(a?.at);if(!at)return [];
      if(a.kind==='search'&&a.search&&typeof a.search==='object'){const search=journeySearch(a.search as PublicSearchContext);return search?[{kind:'search',search,at}]:[];}
      if((a.kind==='application'||a.kind==='job')&&isId(a.id))return [{kind:a.kind,id:a.id,at}];
      if(a.kind==='cv')return [{kind:'cv',at}];
      return [];
    });
    const ids=(x:unknown)=>Array.isArray(x)?x.filter(isId).slice(-100):[];
    const snoozed=Object.fromEntries(Object.entries(v.snoozed||{}).filter(([k,t])=>isId(k)&&stamp(t)>0).slice(-40));
    return {latestVisit:stamp(v.latestVisit),previousVisit:stamp(v.previousVisit),activities,seenJobs:ids(v.seenJobs),hiddenJobs:ids(v.hiddenJobs),snoozed:snoozed as Record<string,number>};
  } catch { return blank(); }
}
export function writeJourney(storage:Pick<Storage,'getItem'|'setItem'>,account:string, change:(prev:AccountJourney)=>AccountJourney){
  const state=change(readJourney(storage,account));
  try {storage.setItem(RETURNING_PREFIX+account,JSON.stringify(state));} catch { /* no false success or other-account fallback */ }
  return state;
}
export function enterJourney(prev:AccountJourney,now:number,visitAlreadyStarted:boolean):AccountJourney{
  if(visitAlreadyStarted)return prev;
  return {...prev,latestVisit:now,previousVisit:prev.latestVisit||0};
}
export function addActivity(prev:AccountJourney,activity:RecentActivity):AccountJourney {
  return {...prev,activities:[activity,...prev.activities.filter(a=>a.kind!==activity.kind)].slice(0,8),seenJobs:activity.kind==='job'?[...prev.seenJobs.filter(id=>id!==activity.id),activity.id].slice(-100):prev.seenJobs};
}
export function newJobSearchHref(search:PublicSearchContext,language:'en'|'he'){return publicSearchUrl({...search,language});}

type Application = {id:string; role:string; company:string; status:string; appliedDate:string; capturedAt:string; lastActivityAt?:string; nextStep:string; nextStepDue:string; eventDateTime:string; eventType:string};
type Task = {id:string; action:string; due:string; completed:boolean};
export type Recommendation = { id:string; kind:'interview'|'task'|'followup'|'saved'|'newJobs'|'cv'; target?:string; label:string; detail?:string };
export function prioritizeJourney({ applications,tasks,hasNewJobs,hasCv,snoozed,now }: { applications:Application[]; tasks:Task[];hasNewJobs:boolean;hasCv:boolean;snoozed:Record<string,number>;now:number }):Recommendation[] {
  const active=applications.filter(a=>!CLOSED.has(a.status));
  const deadline=(a:Application)=>Date.parse(a.nextStepDue||'');
  const awaiting=(a:Application)=>['Applied','Screening','Follow-up due'].includes(a.status);
  const interviews=active.filter(a=> (a.status==='Interview'||/interview|ראיון/i.test(a.eventType)) && Date.parse(a.eventDateTime)>=now && Date.parse(a.eventDateTime)<=now+7*DAY).sort((a,b)=>Date.parse(a.eventDateTime)-Date.parse(b.eventDateTime));
  const dated=tasks.filter(t=>!t.completed&&t.action&&Number.isFinite(Date.parse(t.due))&&Date.parse(t.due)<=now+DAY).sort((a,b)=>Date.parse(a.due)-Date.parse(b.due));
  const followups=active.filter(a=>awaiting(a)&&(a.nextStepDue?(a.nextStep.trim()&&deadline(a)<=now):Math.max(Date.parse(a.appliedDate||'')||0,Date.parse(a.lastActivityAt||'')||0)>0&&Math.max(Date.parse(a.appliedDate||'')||0,Date.parse(a.lastActivityAt||'')||0)<=now-7*DAY));
  const saved=active.filter(a=>a.status==='Considering'&&!a.appliedDate).sort((a,b)=>(Date.parse(b.capturedAt)||0)-(Date.parse(a.capturedAt)||0));
  return ([
    ...interviews.map(a=>({id:`interview:${a.id}`,kind:'interview',target:a.id,label:a.role,detail:a.company} as const)),
    ...dated.map(t=>({id:`task:${t.id}`,kind:'task',target:t.id,label:t.action} as const)),
    ...followups.map(a=>({id:`followup:${a.id}`,kind:'followup',target:a.id,label:a.role,detail:a.company} as const)),
    ...saved.map(a=>({id:`saved:${a.id}`,kind:'saved',target:a.id,label:a.role,detail:a.company} as const)),
    ...(hasNewJobs?[{id:'newJobs',kind:'newJobs',label:''} as const]:[]),
    ...(hasCv?[{id:'cv',kind:'cv',label:''} as const]:[]),
  ] satisfies Recommendation[]).filter(a=>(snoozed[a.id]||0)<=now).slice(0,3);
}
export function weeklyCounts(applications:Application[],events:{name:string;targetId:string;occurredAt:string}[],now:number){
  const week=(s:string)=>{const d=Date.parse(s||'');return d>now-7*DAY&&d<=now;};
  return { saved:applications.filter(a=>week(a.capturedAt)).length,
    submitted:applications.filter(a=>week(a.appliedDate)).length,
    interviews:applications.filter(a=> (a.status==='Interview'||/interview|ראיון/i.test(a.eventType))&&week(a.eventDateTime)).length,
    followups:new Set(events.filter(e=>e.name==='application_action_completed'&&week(e.occurredAt)).map(e=>e.targetId)).size };
}
