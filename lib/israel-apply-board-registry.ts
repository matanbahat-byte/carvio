// Reviewed boards shared by the scheduled refresh and click-time verification.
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
  { provider: "lever", token: "mobileye", region: "eu", company: "Mobileye" },
  { provider: "greenhouse", token: "avonai", company: "Avon AI" },
];
