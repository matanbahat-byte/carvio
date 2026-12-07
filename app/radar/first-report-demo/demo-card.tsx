"use client";
import {JobRadarFirstReport} from '@/components/job-radar-first-report';
import {radarNextRun,radarNextRunLabel} from '@/lib/job-radar-next';
export function DemoCard({he,enabled}:{he:boolean;enabled:boolean}){
  const now=new Date();const next=radarNextRun(now,7);
  return <section dir={he?'rtl':'ltr'} className="mx-auto my-4 w-full max-w-5xl rounded-2xl border-2 border-teal-600 bg-gradient-to-br from-[#ccfbf1] via-[#f0fdfa] to-[#e0f2fe] p-5 text-base text-[#134e4a] shadow-lg shadow-teal-700/20 sm:p-6">
    <div className="mb-4 flex flex-wrap items-center gap-3"><h2 className="text-2xl font-extrabold">{he?'המשרות ש־CARVIO מחפש בשבילך':'Your CARVIO job alerts'}</h2><span className="rounded-full bg-teal-700 px-3 py-1 text-sm font-bold text-white">{he?'חדש':'New'}</span></div>
    <JobRadarFirstReport he={he} role={he?'מנהלת גיוס':'Recruitment manager'} place={he?'תל אביב':'Tel Aviv'} frequencyLabel={he?'כל יום':'Every day'} runtimeEnabled={enabled} sentCount={0} nextRunLabel={next?radarNextRunLabel(next,now,he):null} searchHref="/find" onManage={()=>{}} onPause={()=>{}}/>
  </section>;
}
