import { searchIsraelJobs, type IndexedJob, type IsraelJobsIndex, type IndexAvailability, type IndexCriteria } from './israel-jobs-index.ts';
export function recentIndexedMatches(index:IsraelJobsIndex,criteria:IndexCriteria,excluded:ReadonlySet<string>,priorVisit:number,now:number,availability:ReadonlyMap<string,IndexAvailability>){
  if(!criteria.role.trim()||!Number.isFinite(priorVisit)||priorVisit<=0||priorVisit>=now) return [];
  const staleBoards=new Set(index.unavailableBoards);
  const eligible=index.jobs.filter(job=>{
    const first=Date.parse(job.firstSeenAt||'');
    return first>priorVisit&&first<=now&&!excluded.has(job.id)&&!staleBoards.has(job.id.split(':',2).join(':'))&&availability.get(job.id)!=='not-published';
  });
  return searchIsraelJobs({...index,jobs:eligible},{...criteria,exact:true,now,availabilityById:availability,limit:5000}).jobs;
}
export function publicNewJob(job:IndexedJob){return {id:job.id,title:job.title,company:job.company,location:job.location,postedAt:job.postedAt,firstSeenAt:job.firstSeenAt};}
