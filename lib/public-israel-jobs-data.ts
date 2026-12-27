import { israelJobsIndex } from './israel-jobs-data';
import { verifiedPublicIndex } from './public-job-inventory';

// Public surfaces count the same latest employer refresh. Historical job links and Radar retain their own paths.
export const publicIsraelJobsIndex = verifiedPublicIndex(israelJobsIndex);
export const publicJobInventoryCoverage = { carryForward: israelJobsIndex.jobs.filter(job => publicIsraelJobsIndex.unavailableBoards.includes(job.id.split(':', 2).join(':'))).length };
