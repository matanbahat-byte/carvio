'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bookmark, Check, Clock, Search } from 'lucide-react';
import type { PublicSearchContext } from '@/lib/public-search-context';
import { newJobSearchHref, prioritizeJourney, type AccountJourney, type RecentActivity, type Recommendation, type weeklyCounts } from '@/lib/phase2-returning';
import { phase2Observe } from '@/lib/phase2-product-events';

type Props = Pick<Parameters<typeof prioritizeJourney>[0],'applications'|'tasks'|'now'> & { language:'he'|'en'; name:string; journey:AccountJourney; hasCv:boolean; search:PublicSearchContext|null; weekly:ReturnType<typeof weeklyCounts>; onSnooze:(id:string)=>void; onHideJob:(id:string)=>void; onAction:(recommendation:Recommendation)=>void; onContinue:(activity:RecentActivity)=>void; };
type NewJob = {id:string;title:string;company:string;location:string;firstSeenAt?:string;postedAt?:string};
export function ReturningHome({language,name,journey,hasCv,search,weekly,applications,tasks,now,onSnooze,onHideJob,onAction,onContinue}:Props){
  const he=language==='he', t=(a:string,b:string)=>he?a:b;
  const marker=useRef<HTMLElement>(null), newJobs=useRef<HTMLElement>(null), emitted=useRef(false), jobsEmitted=useRef(false);
  const [state,setState]=useState<{key:string; available:boolean; count:number; jobs:NewJob[]}|null>(null);
  const [showJobs,setShowJobs]=useState(false);
  const avoid=[...new Set([...journey.seenJobs,...journey.hiddenJobs])].join(' ');
  const payload=search?.country==='Israel'&&journey.previousVisit>0?JSON.stringify({search,since:journey.previousVisit,exclude:avoid?avoid.split(' '):[]}):'';
  useEffect(()=>{
    if(!payload)return;
    const a=new AbortController();
    fetch('/api/israel-jobs/returning',{method:'POST',headers:{'Content-Type':'application/json'},body:payload,signal:a.signal}).then(r=>r.ok?r.json():null)
      .then(v=>{if(!a.signal.aborted)setState({key:payload,available:!!v?.available,count:Number(v?.count)||0,jobs:Array.isArray(v?.jobs)?v.jobs:[]});})
      .catch(()=>{if(!a.signal.aborted)setState({key:payload,available:false,count:0,jobs:[]});});
    return ()=>a.abort();
  },[payload]);
  useEffect(()=>{
    if(!marker.current||typeof IntersectionObserver==='undefined') return;
    const o=new IntersectionObserver(entries=>{if(!emitted.current&&document.visibilityState==='visible'&&entries.some(e=>e.isIntersecting)){emitted.current=true;phase2Observe('returning_user_home_viewed');}});
    o.observe(marker.current);return ()=>o.disconnect();
  },[]);
  const loaded=state?.key===payload&&state.available;
  useEffect(()=>{
    if(!loaded||!showJobs||!newJobs.current||typeof IntersectionObserver==='undefined')return;
    const o=new IntersectionObserver(entries=>{if(!jobsEmitted.current&&document.visibilityState==='visible'&&entries.some(e=>e.isIntersecting)){jobsEmitted.current=true;phase2Observe('new_jobs_since_last_visit_viewed');}});
    o.observe(newJobs.current);return ()=>o.disconnect();
  },[loaded,showJobs]);
  const recommendations=prioritizeJourney({applications,tasks,hasNewJobs:false,hasCv,snoozed:journey.snoozed,now});
  const activity=journey.activities.find(a=>a.kind==='search'||a.kind==='job'||(a.kind==='cv'&&hasCv)||(a.kind==='application'&&applications.some(x=>x.id===a.id)))||(search?{kind:'search',search,at:0} as const:undefined);
  const names={interview:t('הכנה לראיון','Prepare for the interview'),task:t('המשימה הבאה','Your next task'),followup:t('הכנת הודעת מעקב','Draft a follow-up'),saved:t('חזרה למשרה שמורה','Review a saved job'),newJobs:t('משרות חדשות במאגר','See what’s new in the index'),cv:t('המשך עריכת קורות החיים','Continue editing your CV')};
  const continueLabels={search:t('חזרה לחיפוש האחרון','Resume your last search'),job:t('חזרה למשרה האחרונה','Reopen your last job'),application:t('חזרה למועמדות האחרונה','Reopen your last application'),cv:t('חזרה לטיוטת קורות החיים','Resume your CV draft')};
  const weekRows=([[weekly.saved,t('משרות נשמרו','jobs saved')],[weekly.submitted,t('הגשות תועדו','applications logged')],[weekly.interviews,t('ראיונות השבוע','interviews this week')],[weekly.followups,t('צעדים הושלמו','next steps completed')]] as const).filter(([n])=>n>0);
  function pick(recommendation:Recommendation){
    phase2Observe('recommended_action_clicked');
    if(recommendation.kind==='newJobs'){setShowJobs(true);requestAnimationFrame(()=>newJobs.current?.focus());return;}
    onAction(recommendation);
  }
  return <section className="phase2-returning" ref={marker} data-phase2-returning aria-labelledby="phase2-return-title">
    <div><p className="phase2-return-kicker">CARVIO · {t('סביבת העבודה שלי','My workspace')}</p><h2 id="phase2-return-title">{t('טוב שחזרתם','Welcome back')}{name&&<>, <bdi>{name.trim().split(/\s+/)[0]}</bdi></>}</h2></div>
    {loaded&&state.count>0&&<div className="phase2-return-fresh"><div><strong>{he?state.count===1?'משרה אחת נוספה למאגר מאז הביקור האחרון':`${state.count} משרות נוספו למאגר מאז הביקור האחרון`:`${state.count} ${state.count===1?'job was':'jobs were'} added to the index since your last visit`}</strong><p>{t('לפי החיפוש האחרון שלכם. תאריך ההוספה למאגר אינו תאריך הפרסום.','Based on your last search. Added to the index is not the same as posted.')}</p></div><button className="phase2-text-control" type="button" aria-expanded={showJobs} onClick={()=>setShowJobs(v=>!v)}>{showJobs?t('סגירה','Hide list'):t('משרות חדשות','See new jobs')}</button></div>}
    {showJobs&&loaded&&state.count>0&&<section ref={newJobs} tabIndex={-1} className="min-w-0" aria-label={t('משרות חדשות במאגר','New in the index')}>
      <ul className="grid min-w-0 gap-2">{state.jobs.map(job=><li key={job.id} className="phase2-return-row"><div className="min-w-0"><Link className="font-bold underline" href={`/israel-jobs/job/${encodeURIComponent(job.id)}?lang=${language}`}><bdi>{job.title}</bdi></Link><p className="break-words text-xs"><bdi>{job.company}</bdi> · <bdi>{job.location}</bdi></p>{job.postedAt&&Number.isFinite(Date.parse(job.postedAt))&&<p className="text-xs">{t('פורסמה:','Posted:')} {new Intl.DateTimeFormat(he?'he-IL':'en-GB',{dateStyle:'medium'}).format(new Date(job.postedAt))}</p>}</div><button type="button" className="phase2-text-control" onClick={()=>onHideJob(job.id)}>{t('הסתרה','Hide')}</button></li>)}</ul>
    </section>}
    {recommendations.length>0&&<div><h3 className="mb-2 font-bold">{t('מה כדאי לעשות היום?','What’s worth doing today?')}</h3><ul className="grid gap-2">{recommendations.map(r=><li className="phase2-return-row" key={r.id}><button className="phase2-recommend-button" data-phase2-recommend={r.kind} type="button" onClick={()=>pick(r)}>{r.kind==='interview'?<Clock size={17}/>:r.kind==='saved'?<Bookmark size={17}/>:<Check size={17}/>}<span className="min-w-0"><strong>{names[r.kind]}</strong>{r.label&&<small><bdi>{r.label}</bdi>{r.detail&&<> · <bdi>{r.detail}</bdi></>}</small>}</span></button><button type="button" className="phase2-text-control" aria-label={`${t('דחייה ליום אחד','Snooze for a day')} · ${names[r.kind]}`} onClick={()=>onSnooze(r.id)}>{t('לא עכשיו','Later')}</button></li>)}</ul></div>}
    {activity ? activity.kind==='search'?<Link data-phase2-continue="search" href={newJobSearchHref(activity.search,language)} className="phase2-text-control w-fit gap-2" onClick={()=>phase2Observe('continue_previous_activity')}><Search size={16}/>{continueLabels.search} <bdi>{activity.search.q}</bdi></Link>:<button data-phase2-continue={activity.kind} type="button" className="phase2-text-control w-fit" onClick={()=>{phase2Observe('continue_previous_activity');onContinue(activity);}}>{continueLabels[activity.kind]}</button> : recommendations.length===0&&<p>{t('אין עדיין פעילות להמשיך ממנה. אפשר להתחיל בחיפוש או לשמור משרה מעניינת.','Nothing to pick up yet. Start a search or save a job that interests you.')}</p>}
    {weekRows.length>0&&<details><summary className="phase2-text-control cursor-pointer">{t('ההתקדמות שלכם בשבעת הימים האחרונים','Your progress over the last seven days')}</summary><ul className="ps-3 text-sm">{weekRows.map(([count,label])=><li key={label}>{count} {label}</li>)}</ul></details>}
  </section>;
}
