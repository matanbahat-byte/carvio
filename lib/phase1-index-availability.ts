import type { IndexAvailability } from './israel-jobs-index.ts';

// Bounded employer-board verification for this release candidate only. The full
// benchmark records both source URLs and distinguishes an absent ID from a failed board.
const verifiedAt=Date.parse('2026-12-20T19:04:18.817Z');
const closures=new Map<string,IndexAvailability>([
  ['greenhouse:unframe:5042725101','not-published'],
  ['comeet:quantummachines:DD.673','not-published'],
]);
const empty=new Map<string,IndexAvailability>();
export function phase1Availability(now=Date.now()):ReadonlyMap<string,IndexAvailability>{
  return now>=verifiedAt&&now-verifiedAt<72*60*60_000?closures:empty;
}
