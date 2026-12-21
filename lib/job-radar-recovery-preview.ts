// Review-only late recovery policy. No deployed entry point or environment variable reads this.
// An authorized scheduler would have to bind the day, cutoff and verified-history cohort.
import {RADAR_TIME_ZONE,RADAR_WINDOW_END_MIN,radarDueToday,radarJerusalemDate} from './job-radar-schedule.ts';

type Policy = Readonly<{enabled:true;day:string;cutoffLocal:string;verifiedHistoryUserIds:readonly string[]}>;
export type RadarRecoverySlot = (now:Date,userId:string,frequency:number)=>string|null;
const clock=new Intl.DateTimeFormat('en-GB',{timeZone:RADAR_TIME_ZONE,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});

export function createRadarRecoverySlot(policy?:Policy):RadarRecoverySlot {
 const never=()=>null;
 if(policy?.enabled!==true||!/^\d{4}-\d\d-\d\d$/.test(policy.day)||!Array.isArray(policy.verifiedHistoryUserIds))return never;
 if(!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(policy.cutoffLocal))return never;
 const [h,m]=policy.cutoffLocal.split(':').map(Number);
 const cutoff=h*60+m;
 if(cutoff<=RADAR_WINDOW_END_MIN)return never;
 const day=policy.day;
 const insured=new Set(policy.verifiedHistoryUserIds);
 return (now,userId,frequency)=>{
  if(!insured.has(userId)||!Number.isFinite(now.getTime())||radarJerusalemDate(now)!==day||!radarDueToday(now,frequency))return null;
  const p=clock.formatToParts(now);
  const minute=60*Number(p.find(x=>x.type==='hour')?.value)+Number(p.find(x=>x.type==='minute')?.value);
  return minute>=RADAR_WINDOW_END_MIN&&minute<cutoff?day:null;
 };
}

// Aggregate caller must first verify that both the selected due cohort and the *entire exact
// day's live ledger* were read completely. Every existing live state is a hard exclusion.
// A second caller can race after this filter; the worker must still acquire the shared claim.
export function radarRecoveryCandidates<T extends {userId:string;frequency:number}>(
 now:Date, policy:RadarRecoverySlot, eligible:readonly T[], allLiveClaims:ReadonlySet<string>, snapshotComplete:boolean,
):T[] {
 if(snapshotComplete!==true)return [];
 const seen=new Set<string>();
 return eligible.filter(item=>{
  if(allLiveClaims.has(item.userId)||seen.has(item.userId)||!policy(now,item.userId,item.frequency))return false;
  seen.add(item.userId);return true;
 });
}
