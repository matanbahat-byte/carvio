// Boards for already indexed, manually reviewed additions. These are only used
// for click-time verification, not by the scheduled index builder.
import type { ComeetBoard } from './comeet-jobs.ts';
import type { AshbyBoard } from './ashby-jobs.ts';
import type { PublicBoard } from './free-job-sources.ts';

export const ISRAEL_APPLY_ASHBY_BOARDS: readonly AshbyBoard[] = [
  { token: "huskeys", company: "Huskeys" },
  { token: "sensi-ai", company: "Sensi.AI" },
  { token: "echo.ai", company: "Echo" },
  { token: "irregular", company: "Irregular" },
  { token: "blaise", company: "Blaise" },
  { token: "ora", company: "Ora Labs" },
  { token: "semperis", company: "Semperis" },
  { token: "Omnea", company: "Omnea" },
];
export const ISRAEL_APPLY_PUBLIC_BOARDS: readonly PublicBoard[] = [
  { provider: "greenhouse", token: "avonai", company: "Avon AI" },
  { provider: "greenhouse", token: "khealthcareers", company: "K Health" },
];

export const ISRAEL_APPLY_COMEET_BOARDS: readonly ComeetBoard[] = [
  { slug: "earnix", uid: "93.00B" },
  { slug: "papayaglobal", uid: "16.005" },
  { slug: "incredibuild", uid: "66.00F" },
  { slug: "au10tix", uid: "3A.00C" },
  { slug: "nimbleway", uid: "09.00F" },
  { slug: "audiocodes", uid: "85.004" },
  { slug: "anyword", uid: "30.00B" },
];
