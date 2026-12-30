// A listing whose own board failed is carried over from the previous snapshot. It may re-enter the
// public index only when the same requisition is still listed by a healthy board of a different
// provider in the same run: that is live evidence the job is open, not a guess from an old snapshot.
import type { IndexedJob } from './israel-jobs-index.ts';

const REQUISITION = /^(workday|eightfold):([a-z0-9_-]+):([A-Za-z0-9][A-Za-z0-9_-]{2,})$/i;

export function requisitionKey(job: { id: string }): string | null {
  const match = REQUISITION.exec(job.id);
  return match ? `${match[2].toLowerCase()}:${match[3].toUpperCase()}` : null;
}

/** Returns the carried listings that another provider's healthy board confirmed in this run, stamped with `verifiedAt`. */
export function verifiedCarryOvers(carried: readonly IndexedJob[], fresh: readonly IndexedJob[], nowIso: string): IndexedJob[] {
  const seen = new Map<string, Set<string>>();
  for (const job of fresh) {
    const key = requisitionKey(job);
    if (!key) continue;
    const provider = job.id.split(':')[0].toLowerCase();
    const providers = seen.get(key) ?? new Set<string>();
    providers.add(provider);
    seen.set(key, providers);
  }
  return carried.map(job => {
    const key = requisitionKey(job);
    if (!key) return job;
    const provider = job.id.split(':')[0].toLowerCase();
    const providers = seen.get(key);
    if (!providers || ![...providers].some(other => other !== provider)) return job;
    return { ...job, verifiedAt: nowIso };
  });
}
