import type { AcquisitionSource } from "./acquisition-attribution.ts";

export const P0_FUNNEL_EVENTS = [
  "landing_view", "search_started", "search_submitted", "search_results_viewed", "job_opened", "job_saved",
  "signup_clicked", "signup_started", "signup_completed", "email_verified", "job_alert_started", "job_alert_consent_saved",
  "cv_uploaded", "cv_analysis_completed", "application_created", "return_visit",
] as const;
export type FunnelEventName = (typeof P0_FUNNEL_EVENTS)[number];
type KnownDevice = "mobile" | "desktop" | "unknown";
export type EligibleFunnelRow = {
  id: string;
  /** Opaque server-normalized actor; never an IP, email, or inferred cross-browser link. */
  actor: string;
  visit: string;
  event: FunnelEventName;
  at: number;
  /** Calendar day in the report timezone, stamped by the trusted observer. */
  day: string;
  source?: AcquisitionSource;
  device?: KnownDevice;
  attempt?: string;
  excluded?: "internal" | "test" | "automated";
};
type Coverage = Partial<Record<FunnelEventName, boolean>>;
const eligibleAction = new Set<FunnelEventName>(["job_opened", "job_saved", "cv_analysis_completed", "application_created", "job_alert_consent_saved"]);
const allowed = new Set<string>(P0_FUNNEL_EVENTS);
const DAY = 86_400_000;
function dayStamp(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const stamp = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0, 10) === value ? stamp : NaN;
}
function rate(num: number, den: number) {
  return { numerator: num, denominator: den, rate: den ? num / den : null };
}

/** Aggregate a bounded, already-authorized cohort with its observation follow-up.
 * Coverage comes from verified transport/observer evidence, never row presence.
 * cohortStartDay/cohortEndDay and observedThroughDay are inclusive. */
export function summarizeP0Funnel(rows: EligibleFunnelRow[], config: {
  coverage: Coverage;
  cohortStartDay: string;
  cohortEndDay: string;
  observedThroughDay: string;
}) {
  const start = dayStamp(config.cohortStartDay), end = dayStamp(config.cohortEndDay), observed = dayStamp(config.observedThroughDay);
  if (![start, end, observed].every(Number.isFinite) || start > end || end > observed) throw new RangeError("Invalid funnel dates");
  const covered = (...events: FunnelEventName[]) => events.every(event => config.coverage[event] === true);
  const seen = new Set<string>();
  const excludedActors = new Set(rows.filter(row => row.excluded).map(row => row.actor));
  const ordered = rows.filter(row => allowed.has(row.event) && row.id && row.actor && row.visit && !excludedActors.has(row.actor) && Number.isFinite(row.at) && dayStamp(row.day) <= observed).sort((a,b) => a.at - b.at);
  const streams = new Map<string, EligibleFunnelRow[]>();
  for (const row of ordered) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    const stream = streams.get(row.actor) || [];
    stream.push(row);
    streams.set(row.actor, stream);
  }
  let visitors = 0, searchers = 0, signups = 0, consented = 0, attempts = 0, opened = 0;
  let unpairedSubmissions = 0;
  const timingSeconds: number[] = [];
  const retention = [{ offset: 1, n: 0, d: 0 }, { offset: 7, n: 0, d: 0 }];
  const stages: FunnelEventName[] = ["landing_view", "signup_clicked", "signup_started", "signup_completed", "email_verified"];
  const stageCounts = stages.map(() => 0);
  const dimensionCounts = new Map<string, {dimension: "source" | "device"; value: string; visitors: number; searchers: number; signups: number}>();
  for (const stream of streams.values()) {
    const entry = stream.find(row => row.event === "landing_view");
    if (!entry) continue;
    const entryDay = dayStamp(entry.day);
    if (entryDay < start || entryDay > end) continue;
    const cohort = stream.filter(row => row.at >= entry.at);
    visitors++;
    const byAttempt = new Map<string, number>();
    let searched = false;
    for (const row of cohort) {
      if (row.event !== "search_submitted") continue;
      searched = true;
      if (!row.attempt) unpairedSubmissions++;
      if (row.attempt && !byAttempt.has(row.attempt)) byAttempt.set(row.attempt, row.at);
    }
    attempts += byAttempt.size;
    const openedAttempts = new Set<string>();
    for (const row of cohort) {
      const submitted = row.attempt ? byAttempt.get(row.attempt) : undefined;
      if (row.event === "job_opened" && row.attempt && submitted !== undefined && row.at >= submitted) openedAttempts.add(row.attempt);
    }
    opened += openedAttempts.size;
    if (searched) searchers++;
    const signup = cohort.find(row => row.event === "signup_completed");
    if (signup) {
      signups++;
      if (cohort.some(row => row.event === "job_alert_consent_saved" && row.at >= signup.at)) consented++;
    }
    let cursor = entry.at;
    stages.forEach((stage, i) => {
      if (!Number.isFinite(cursor)) return;
      const match = cohort.find(row => row.event === stage && row.at >= cursor);
      if (match) stageCounts[i]++;
      cursor = match ? match.at : Infinity;
    });
    const action = cohort.find(row => row.visit === entry.visit && eligibleAction.has(row.event));
    if (action) timingSeconds.push((action.at - entry.at) / 1000);
    for (const period of retention) {
      const day = entryDay + period.offset * DAY;
      if (day > observed) continue;
      period.d++;
      if (cohort.some(row => row.event === "return_visit" && dayStamp(row.day) === day)) period.n++;
    }
    for (const [dimension,value] of [["source",entry.source || "unknown"], ["device",entry.device || "unknown"]] as const) {
      const key = `${dimension}:${value}`;
      const counts = dimensionCounts.get(key) || {dimension,value,visitors:0,searchers:0,signups:0};
      counts.visitors++; if (searched) counts.searchers++; if (signup) counts.signups++;
      dimensionCounts.set(key, counts);
    }
  }
  timingSeconds.sort((a,b) => a-b);
  const center = Math.floor(timingSeconds.length / 2);
  const median = !timingSeconds.length ? null : timingSeconds.length % 2 ? timingSeconds[center] : (timingSeconds[center-1]+timingSeconds[center])/2;
  return {
    visitorToSearch: covered("landing_view", "search_submitted") ? rate(searchers, visitors) : null,
    searchToJob: covered("landing_view", "search_submitted", "job_opened") && !unpairedSubmissions ? rate(opened, attempts) : null,
    unpairedSubmissions: covered("landing_view", "search_submitted") ? unpairedSubmissions : null,
    visitorToSignup: covered("landing_view", "signup_completed") ? rate(signups, visitors) : null,
    signupToConsent: covered("landing_view", "signup_completed", "job_alert_consent_saved") ? rate(consented, signups) : null,
    signupStages: stages.map((event, i) => ({ event, count: covered(...stages.slice(0,i+1)) ? stageCounts[i] : null })),
    meaningfulAction: covered("landing_view", ...eligibleAction) ? { medianSeconds: median, observedFirstActions: timingSeconds.length, eligibleEntrants: visitors } : null,
    retention: retention.map(p => ({day:p.offset, result: covered("landing_view", "return_visit") ? rate(p.n, p.d) : null})),
    dimensions: covered("landing_view") ? [...dimensionCounts.values()].map(group => ({
      dimension: group.dimension, value: group.value, visitors: group.visitors,
      visitorToSearch: covered("search_submitted") ? rate(group.searchers, group.visitors) : null,
      visitorToSignup: covered("signup_completed") ? rate(group.signups, group.visitors) : null,
    })) : [],
  };
}
