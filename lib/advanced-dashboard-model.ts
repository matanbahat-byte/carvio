import type { AnalyticsDashboardModel } from '../components/admin-advanced-analytics.tsx';
import { FUNNEL_STEPS } from './advanced-retention-funnel.ts';
import { comparablePercentChange } from './advanced-report-range.ts';
import { analyticsCountryCode } from './country-options.ts';
import { CANONICAL_SEARCH_ROLES } from './search-intent-analytics.ts';

const roles=new Set<string>(CANONICAL_SEARCH_ROLES);
const levels=new Set(['student','intern','entry','junior','mid','senior','lead','manager','director','executive']);
const acquisition=new Set(['linkedin','whatsapp','facebook','instagram','google','email','referral','direct','unknown']);
const allowedRegions=new Map([['tel_aviv','Tel Aviv'],['jerusalem','Jerusalem'],['haifa','Haifa'],['herzliya','Herzliya'],['ramat_gan','Ramat Gan'],['netanya','Netanya'],['beer_sheva','Beer Sheva'],['rishon_lezion','Rishon LeZion'],['rehovot','Rehovot'],['kfar_saba','Kfar Saba']]);
const empty=()=>({guestDau:null,accountDau:null,searches:null});
const obj=(value:unknown):Record<string,unknown> | null => value && typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:null;
const number=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=Number.MAX_SAFE_INTEGER ? value : null;
const count=(value:unknown)=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0 ? value : null;
const pct=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=1 ? {percent:value}:null;
const change=(current:unknown,previous:unknown)=>{const value=comparablePercentChange(count(current),count(previous));return value===null?null:{percent:value};};
const member=(value:unknown,set:Set<string>)=>typeof value==='string'&&set.has(value)?value:null;
const rows=(value:unknown,max:number)=>Array.isArray(value)&&value.length<=max&&value.every(row=>obj(row)) ? value as Record<string,unknown>[]:null;
const verifiedDay=(value:unknown)=>{
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const d=Date.parse(value+'T00:00:00Z');
  return Number.isFinite(d)&&new Date(d).toISOString().slice(0,10)===value?value:null;
};
const steps=[['Entry','כניסה'],['Search start','תחילת חיפוש'],['Submit search','ביצוע חיפוש'],['Results seen','צפייה בתוצאות'],['Open job','פתיחת משרה'],['Save job','שמירת משרה'],['Employer click','מעבר למעסיק'],['Start signup','תחילת הרשמה'],['Complete signup','השלמת הרשמה'],['Join alerts','הצטרפות להתראות'],['Return','חזרה לאתר']] as const;
const retentionLabels=[['dau','Daily active','פעילים ביום'],['wau','Weekly active','פעילים בשבוע'],['mau','Monthly active','פעילים בחודש'],['d1','D1 retention','שימור ביום 1'],['d7','D7 retention','שימור ביום 7'],['d14','D14 retention','שימור ביום 14'],['d30','D30 retention','שימור ביום 30'],['first_week_return_rate','First-week return','חזרה בשבוע הראשון'],['mean_active_seconds','Average active seconds','שניות פעילות בממוצע'],['median_active_seconds','Median active seconds','חציון שניות פעילות']] as const;

/** Adapt the trusted aggregate endpoint defensively; no uncontrolled strings or raw rows render. */
export function toAdvancedDashboardModel(wire:unknown,lang:'en'|'he'):AnalyticsDashboardModel {
  const input=obj(wire);
  if(!input) return {current:empty(),previous:empty(),verifiedThrough:null,tables:{}};
  const loc=new Intl.DisplayNames([lang],{type:'region'});
  const country=(value:unknown)=>typeof value==='string'&&value.length===2&&analyticsCountryCode(value)===value?loc.of(value)||value:null;
  const t=(en:string,he:string)=>lang==='he'?he:en;
  const metric=(value:unknown)=>{
    const field=obj(value);
    return field?{guestDau:count(field.guestActors),accountDau:count(field.accountActors),searches:count(field.searches)}:empty();
  };
  const tables:AnalyticsDashboardModel['tables']={};
  const traffic=rows(input.traffic,250),sources=rows(input.sources,15),countries=rows(input.countries,100),roleRows=rows(input.roles,20),demand=rows(input.demand,20);
  if(traffic) tables.traffic={coverage:'verified',rows:traffic.map(r=>[country(r.visitor_country),count(r.guest_visits),count(r.account_visits),change(r.current_visits,r.previous_visits)])};
  if(sources) tables.sources={coverage:'partial',rows:sources.map(r=>[member(r.acquisition_source,acquisition),count(r.current_visits),null,change(r.current_visits,r.previous_visits)])};
  if(countries) tables.countries={coverage:'verified',rows:countries.map(r=>[country(r.visitor_country),country(r.search_country),count(r.searches),count(r.actors)])};
  if(roleRows) tables.roles={coverage:'verified',rows:roleRows.map(r=>[member(r.canonical_role,roles),member(r.seniority,levels),count(r.searches),count(r.actors)])};
  if(demand) tables.demand={coverage:'verified',rows:demand.map(r=>{
    const nation=country(r.search_country),region=typeof r.region==='string'?allowedRegions.get(r.region):null,level=member(r.seniority,levels),role=member(r.canonical_role,roles);
    return [role&&level?`${role} (${level})`:role,region&&nation?`${nation} / ${region}`:nation,count(r.unmet),count(r.score)];
  })};
  const outcomes=obj(input.outcomes);
  if(outcomes) tables.outcomes={coverage:'verified',rows:[
    [t('Indexed, results found','נמצאו תוצאות במאגר'),count(outcomes.indexed_nonempty)],
    [t('Indexed, zero results','אפס תוצאות במאגר'),count(outcomes.indexed_zero)],
    [t('External, count unknown','חיצוני, מספר התוצאות לא ידוע'),count(outcomes.external_unknown)],
    [t('Technical failure','כשל טכני'),count(outcomes.failed)],
    [t('Outcome unobserved','התוצאה לא נמדדה'),count(outcomes.unobserved)],
  ]};
  const completedSignups=count(input.signupCompletions);
  if(completedSignups!==null) tables.signup={coverage:'partial',rows:[[null,null,completedSignups]]};
  const funnel=rows(input.funnel,2*FUNNEL_STEPS.length);
  if(funnel||completedSignups!==null) {
    let allCovered=Boolean(funnel);
    const table:AnalyticsDashboardModel['tables']['funnel']={coverage:'partial',rows:[]};
    table.rows=(funnel?(['guest','account'] as const):[]).flatMap(segment=>{
      const name=segment==='guest'?t('Guests','אורחים'):t('Accounts','חשבונות');
      let last:number|null=null;
      return steps.map(([en,he],i)=>{
        const candidate=funnel?.find(row=>row.actor_type===segment&&row.stage===i+1&&row.name===FUNNEL_STEPS[i]);
        const reached=candidate?.covered===true?count(candidate.reached):null;
        const rate=last!==null&&last>0&&reached!==null&&reached<=last?reached/last:null;
        last=reached;
        if(reached===null) allCovered=false;
        return [`${name}: ${t(en,he)}`,reached,rate===null?null:{percent:rate},rate===null?null:{percent:1-rate}];
      });
    });
    if(completedSignups!==null) table.rows=[...table.rows,[t('Completed signup (standalone)','השלמת הרשמה (ספירה נפרדת)'),completedSignups,null,null]];
    table.coverage=allCovered?'verified':'partial';
    tables.funnel=table;
  }
  const retention=rows(input.retention,2);
  if(retention) {
    const segments=['guest','account'].map(type=>retention.find(row=>row.actor_type===type));
    tables.retention={coverage:'partial',rows:retentionLabels.map(([key,en,he])=>[t(en,he),...segments.map(row=>{
      const value=row?.[key];
      return key.startsWith('d')&&key!=='dau'||key==='first_week_return_rate'?pct(value):number(value);
    })])};
  }
  const email=obj(input.email);
  if(email) tables.alerts={coverage:'partial',rows:[
    [t('Confirmed alert subscriptions','הרשמות מאומתות להתראות'),null,null,count(email.consent_joined)],
    [t('Emails sent','מיילים שנשלחו'),null,null,count(email.sent)],
    [t('Emails failed','מיילים שנכשלו'),null,null,count(email.failed)],
    [t('Emails skipped','מיילים שדולגו'),null,null,count(email.skipped)],
  ]};
  return {current:metric(input.current),previous:metric(input.previous),verifiedThrough:verifiedDay(input.verifiedThrough),tables};
}
