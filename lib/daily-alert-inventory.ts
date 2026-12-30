import { employerKey } from './public-job-inventory.ts';
import type { IsraelJobsIndex } from './israel-jobs-index.ts';
export type JobInventorySummary = { jobs: number; companies: number; new24h: number | null; firstSeenComplete: boolean; generatedAt: string; unavailableBoards: number };

// Count only rows from the current refresh. An unavailable board is not evidence of closure, and a
// carried-forward row counts only when a different provider confirmed it within the last 48 hours
// (the same rule the public site uses), so the API and the site never disagree.
export function summarizeJobInventory(index:IsraelJobsIndex & { unavailableBoards?: string[] }):JobInventorySummary|null {
  const updated=Date.parse(index.generatedAt);
  if(!Number.isFinite(updated))return null;
  const unavailable=new Set(index.unavailableBoards);
  const ids=new Set<string>(),companies=new Set<string>();
  let new24h=0,knownFirstSeen=0;
  for(const job of index.jobs){
    const verified=typeof job.verifiedAt==='string'?Date.parse(job.verifiedAt):NaN;
    const carryVerified=Number.isFinite(verified)&&verified<=updated&&updated-verified<=48*3600e3;
    if(!job.id||!job.company.trim()||ids.has(job.id)||(unavailable.has(job.id.split(':',2).join(':'))&&!carryVerified))continue;
    ids.add(job.id);companies.add(employerKey(job.company));
    const first=Date.parse(job.firstSeenAt||'');
    if(Number.isFinite(first)&&first<=updated){knownFirstSeen++;if(first>updated-86_400_000)new24h++;}
  }
  return {jobs:ids.size,companies:companies.size,new24h:knownFirstSeen===ids.size||new24h>0?new24h:null,firstSeenComplete:knownFirstSeen===ids.size,generatedAt:new Date(updated).toISOString(),unavailableBoards:unavailable.size};
}
