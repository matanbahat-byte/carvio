const DAY_MS=86_400_000;
const tz=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jerusalem',year:'numeric',month:'2-digit',day:'2-digit'});
export function israelMetricDay(instant: Date) { return tz.format(instant); }
function ordinal(day:string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const ms=Date.parse(day+'T00:00:00Z');
  return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===day ? ms/DAY_MS : null;
}
function toDay(n:number) {return new Date(n*DAY_MS).toISOString().slice(0,10);}
function allDays(covered:ReadonlySet<string>,from:number,to:number){
  for (let d=from;d<=to;d++) if (!covered.has(toDay(d))) return false;
  return true;
}
const ratio=(n:number,d:number)=>d?n/d:null;
const mean=(items:number[])=>items.length?items.reduce((a,b)=>a+b,0)/items.length:null;
const median=(items:number[])=>{
  const sorted=[...items].sort((a,b)=>a-b), i=Math.floor(sorted.length/2);
  return !i&&!sorted.length?null:sorted.length%2?sorted[i]:(sorted[i-1]+sorted[i])/2;
};
export type ActivityVisit={actor:string;session:string;day:string;firstObserved:boolean;activeSeconds?:number;excluded?:boolean};
export type RetentionCoverage={entryDays:ReadonlySet<string>;activeTimeDays:ReadonlySet<string>};
/** One pseudonymous identity segment at a time; does not infer guest→account links. */
export function summarizeRetention(input:{visits:ActivityVisit[];day:string;cohortDay:string;coverage:RetentionCoverage}){
  const {visits,day,cohortDay,coverage}=input;
  const today=ordinal(day),cohort=ordinal(cohortDay);
  if(today===null||cohort===null||cohort>today) throw new TypeError('Expected valid Israel reporting days');
  const excluded=new Set(visits.filter(v=>v.excluded).map(v=>v.actor));
  const covered=visits.filter(v=>v.actor&&v.session&&!excluded.has(v.actor)&&coverage.entryDays.has(v.day)&&ordinal(v.day)!==null&&(ordinal(v.day) as number)<=today);
  const actorsPerDay=new Map<string,Set<string>>();
  const firstSeen=new Map<string,string>();
  for(const row of covered) {
    const actors=actorsPerDay.get(row.day)||new Set<string>();actors.add(row.actor);actorsPerDay.set(row.day,actors);
    if(row.firstObserved && (!firstSeen.has(row.actor)||(firstSeen.get(row.actor) as string)>row.day)) firstSeen.set(row.actor,row.day);
  }
  const who=(date:string)=>actorsPerDay.get(date)||new Set<string>();
  const windowActors=(days:number)=>{
    if(!allDays(coverage.entryDays,today-days+1,today)) return null;
    const combined=new Set<string>();for(let d=today-days+1;d<=today;d++) for(const actor of who(toDay(d))) combined.add(actor);
    return combined.size;
  };
  const cohortActors=[...who(cohortDay)].filter(actor=>firstSeen.get(actor)===cohortDay);
  const cohortRetention=(from:number,to:number)=>{
    if(cohort+to>today||!allDays(coverage.entryDays,cohort,cohort+to)) return null;
    return ratio(cohortActors.filter(actor=>{
      for(let d=from;d<=to;d++) if(who(toDay(cohort+d)).has(actor)) return true;
      return false;
    }).length,cohortActors.length);
  };
  const todaysVisits=new Map<string,{actor:string;seconds:number|null}>();
  for(const row of covered.filter(v=>v.day===day)) {
    const key=JSON.stringify([row.actor,row.session]);
    const previous=todaysVisits.get(key)?.seconds??null;
    const next=typeof row.activeSeconds==='number'&&Number.isFinite(row.activeSeconds)&&row.activeSeconds>=0&&row.activeSeconds<=86400 ? row.activeSeconds : null;
    todaysVisits.set(key,{actor:row.actor,seconds:next===null?previous:Math.max(next,previous??0)});
  }
  const perActorActive=new Map<string,number>();
  const sessions=[...todaysVisits.values()];
  for(const {actor,seconds} of sessions) if(seconds!==null) perActorActive.set(actor,seconds+(perActorActive.get(actor)||0));
  const completeActive=coverage.activeTimeDays.has(day)&&coverage.entryDays.has(day)&&sessions.every(s=>s.seconds!==null);
  const todayCovered=coverage.entryDays.has(day);
  return {day,cohortDay,dau:windowActors(1),wau:windowActors(7),mau:windowActors(30),
    newVisitors:todayCovered?[...who(day)].filter(a=>firstSeen.get(a)===day).length:null,
    returningVisitors:todayCovered?[...who(day)].filter(a=>firstSeen.has(a)&&(firstSeen.get(a) as string)<day).length:null,
    unknownFirstVisit:todayCovered?[...who(day)].filter(a=>!firstSeen.has(a)).length:null,
    averageVisitsPerActor:todayCovered?ratio(sessions.length,who(day).size):null,
    averageActiveSeconds:completeActive?mean([...perActorActive.values()]):null,
    medianActiveSeconds:completeActive?median([...perActorActive.values()]):null,
    d1:cohortRetention(1,1),d7:cohortRetention(7,7),d14:cohortRetention(14,14),d30:cohortRetention(30,30),weekOneReturn:cohortRetention(1,7)};
}

export const FUNNEL_STEPS=['entry','search_start','search_submit','results','job_open','job_save','employer_click','signup_start','signup_complete','alert_join','return'] as const;
export type FunnelStep=(typeof FUNNEL_STEPS)[number];
export type FunnelSignal={actor:string;step:FunnelStep;at:number;excluded?:boolean};
/** A strict ordered cohort, not a claim that everyone must walk each route. Missing stage coverage stops downstream rates. */
export function orderedConversionFunnel(signals:FunnelSignal[],covered:ReadonlySet<FunnelStep>){
  const rejected=new Set(signals.filter(s=>s.excluded).map(s=>s.actor));
  const rowsByActor=new Map<string,FunnelSignal[]>();
  for(const signal of signals) {
    if(!signal.actor||rejected.has(signal.actor)||!Number.isFinite(signal.at)) continue;
    const pile=rowsByActor.get(signal.actor)||[];pile.push(signal);rowsByActor.set(signal.actor,pile);
  }
  const cohorts=Array<number>(FUNNEL_STEPS.length).fill(0);
  for(const journey of rowsByActor.values()) {
    let last=-Infinity;
    for(const [index,step] of FUNNEL_STEPS.entries()) {
      if(!covered.has(step)) break;
      let first=Infinity;
      for(const row of journey) if(row.step===step&&row.at>=last&&row.at<first) first=row.at;
      if(!Number.isFinite(first)) break;
      last=first;cohorts[index]++;
    }
  }
  let coveredSoFar=true;
  return FUNNEL_STEPS.map((step,index)=>{
    coveredSoFar=coveredSoFar&&covered.has(step);
    const reached=coveredSoFar?cohorts[index]:null;
    const conversion=coveredSoFar&&index>0?ratio(cohorts[index],cohorts[index-1]):null;
    return {step,reached,conversion,abandonment:conversion===null?null:1-conversion};
  });
}
