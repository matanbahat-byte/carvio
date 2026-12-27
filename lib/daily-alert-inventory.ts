import { employerKey } from './public-job-inventory.ts';
import type { IsraelJobsIndex } from './israel-jobs-index.ts';
export type JobInventorySummary = { jobs: number; companies: number; new24h: number | null; firstSeenComplete: boolean; generatedAt: string; unavailableBoards: number };

// Count only rows from the current refresh. An unavailable board is not evidence of closure,
// but its carried-forward rows cannot be advertised as currently verified.
export function summarizeJobInventory(index:IsraelJobsIndex & { unavailableBoards?: string[] }):JobInventorySummary|null {
  const updated=Date.parse(index.generatedAt);
  if(!Number.isFinite(updated))return null;
  const unavailable=new Set(index.unavailableBoards);
  const ids=new Set<string>(),companies=new Set<string>();
  let new24h=0,knownFirstSeen=0;
  for(const job of index.jobs){
    if(!job.id||!job.company.trim()||ids.has(job.id)||unavailable.has(job.id.split(':',2).join(':')))continue;
    ids.add(job.id);companies.add(employerKey(job.company));
    const first=Date.parse(job.firstSeenAt||'');
    if(Number.isFinite(first)&&first<=updated){knownFirstSeen++;if(first>updated-86_400_000)new24h++;}
  }
  return {jobs:ids.size,companies:companies.size,new24h:knownFirstSeen===ids.size||new24h>0?new24h:null,firstSeenComplete:knownFirstSeen===ids.size,generatedAt:new Date(updated).toISOString(),unavailableBoards:unavailable.size};
}
