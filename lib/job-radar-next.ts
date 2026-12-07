// Next scheduled Job Radar report time (09:00 Jerusalem on a due day). Pure; used only to show an honest promise.
import {radarDueToday,radarJerusalemDate,RADAR_TIME_ZONE} from './job-radar-schedule.ts';
const hourMinute=(d:Date)=>new Intl.DateTimeFormat('en-GB',{timeZone:RADAR_TIME_ZONE,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(d);
export function radarNextRun(now:Date,frequency:number):Date|null{
  if(!Number.isFinite(now.getTime())||![1,2,3,7].includes(frequency))return null;
  const [y,m,d]=radarJerusalemDate(now).split('-').map(Number);
  for(let i=0;i<9;i++){
    for(const offset of [2,3]){
      const t=new Date(Date.UTC(y,m-1,d+i,9-offset,0));
      if(hourMinute(t)==='09:00'&&t.getTime()>now.getTime()&&radarDueToday(t,frequency))return t;
    }
  }
  return null;
}
export function radarNextRunLabel(next:Date,now:Date,he:boolean):string{
  const day=radarJerusalemDate(next),today=radarJerusalemDate(now);
  const tomorrow=radarJerusalemDate(new Date(now.getTime()+86400000));
  const name=day===today?(he?'היום':'today'):day===tomorrow?(he?'מחר':'tomorrow'):new Intl.DateTimeFormat(he?'he-IL':'en-GB',{timeZone:RADAR_TIME_ZONE,weekday:'long'}).format(next);
  return he?`${name} ב־09:00`:`${name} at 09:00`;
}
