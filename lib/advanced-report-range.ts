import { israelMetricDay } from './advanced-retention-funnel.ts';
const DAY=86_400_000;
const PRESETS=['today','yesterday','7d','30d','custom'] as const;
type Preset=(typeof PRESETS)[number];
function dateOrdinal(value:unknown){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
 const ms=Date.parse(value+'T00:00:00Z');
 return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===value ? ms/DAY : null;
}
const day=(n:number)=>new Date(n*DAY).toISOString().slice(0,10);
export function advancedReportRange(query:{range?:unknown;from?:unknown;to?:unknown},now=new Date()){
 const today=israelMetricDay(now), end=dateOrdinal(today)!;
 const preset=PRESETS.find(p=>p===query.range)||'today';
 let from=end,to=end,invalidCustom=false;
 if(preset==='7d') from-=6;
 if(preset==='30d') from-=29;
 if(preset==='yesterday') from=to=end-1;
 if(preset==='custom'){
  const a=dateOrdinal(query.from),b=dateOrdinal(query.to);
  invalidCustom=a===null||b===null||b>end||a>b||b-a>=90||a<dateOrdinal('2000-01-01')!;
  if(!invalidCustom && a!==null && b!==null){from=a;to=b;}
 }
 const inclusiveDays=to-from+1;
 return {preset:preset as Preset,from:day(from),to:day(to),today,previousFrom:day(from-inclusiveDays),previousTo:day(from-1),invalidCustom};
}
export function comparablePercentChange(current:number|null,previous:number|null){
 if(current===null||previous===null||!Number.isFinite(current)||!Number.isFinite(previous)||previous<=0) return null;
 return (current-previous)/previous;
}
