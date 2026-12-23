import type { ClassifiedRole } from "./search-intent-analytics.ts";

export type ObservedSearchResult = { state: "indexed"; total: number; shown: number | null; direct: number; related: number; companies: number; elapsedMs: number | null };
export type SearchResult = ObservedSearchResult | { state: "external_unknown" | "failed" | "unobserved"; total: null; shown: null; direct: null; related: null; companies: null; elapsedMs: number | null };
export type SupplyTier = "critical" | "low" | "medium" | "good" | "high";
const trustedElapsed = (ms: unknown) => typeof ms === "number" && Number.isFinite(ms) && ms >= 0 && ms <= 600_000 ? Math.round(ms) : null;
const count = (n: unknown): n is number => Number.isSafeInteger(n) && typeof n === "number" && n >= 0 && n <= 1_000_000;

export function searchResult(input:
  | { state: "indexed"; total: number; shown?: number | null; direct: number; companies: number; elapsedMs?: number }
  | { state: "external_unknown" | "failed" | "unobserved"; elapsedMs?: number }
): SearchResult {
  const elapsedMs = trustedElapsed(input.elapsedMs);
  if (input.state === "indexed" && count(input.total) && count(input.direct) && count(input.companies) &&
    (input.shown == null || (count(input.shown) && input.shown <= input.total)) && input.direct <= input.total && input.companies <= input.total && (input.total === 0 || input.companies > 0)) {
    return { state:"indexed", total:input.total, shown:input.shown ?? null, direct:input.direct, related:input.total-input.direct, companies:input.companies, elapsedMs };
  }
  return { state:input.state === "indexed" ? "unobserved" : input.state, total:null, shown:null, direct:null, related:null, companies:null, elapsedMs };
}
export function supplyTier(result: SearchResult): SupplyTier | null {
  if (result.state !== "indexed") return null;
  if (result.direct === 0) return "critical";
  if (result.direct <= 3) return "low";
  if (result.direct <= 10) return "medium";
  if (result.direct <= 30) return "good";
  return "high";
}
export type DeviceClass = "mobile" | "desktop" | "tablet" | "unknown";
export function deviceClass(ua: string, clientHintMobile?: string | null): DeviceClass {
  if (/iPad|Tablet|Kindle|Silk\//i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) return "tablet";
  if (clientHintMobile === "?1" || /iPhone|iPod|Mobile|Windows Phone/i.test(ua)) return "mobile";
  return /Windows NT|Macintosh|X11|CrOS/i.test(ua) || clientHintMobile === "?0" ? "desktop" : "unknown";
}
export function analyticsLanguage(acceptLanguage: string | null) {
  const root = acceptLanguage?.split(",",1)[0]?.trim().match(/^([a-z]{2,3})(?:-[a-z0-9]{2,8})*(?:;.*)?$/i)?.[1]?.toLowerCase();
  if (root === "he" || root === "iw") return "he";
  if (root && ["en","ar","ru","es","fr","de","pt","hi","zh","ja","ko","uk","it"].includes(root)) return root;
  return root ? "other" : null;
}

export type SearchDemandInput = {
  id: string;
  actor: string;
  intent: ClassifiedRole;
  searchCountry: string | null;
  region: string | null;
  result: SearchResult;
  excluded?: boolean;
};
type DemandRow = {
  role: string;
  family: string;
  seniority: string | null;
  country: string;
  region: string | null;
  coveredSearches: number;
  uniqueActors: number;
  criticalSearches: number;
  lowSearches: number;
  unmetActors: number;
  priority: number;
};
/** Score exactly one worst observed severity per actor and role/geography/seniority group. */
export function unmetSearchDemand(rows: SearchDemandInput[]) {
  const seen = new Set<string>();
  const excludedActors = new Set(rows.filter(row=>row.excluded).map(row=>row.actor));
  const groups = new Map<string, { row: DemandRow; weight: Map<string, number> }>();
  let unclassifiable = 0, withoutCoverage = 0;
  for (const item of rows) {
    if (excludedActors.has(item.actor) || !item.id || !item.actor || seen.has(item.id)) continue;
    seen.add(item.id);
    if (item.result.state !== "indexed") { withoutCoverage++; continue; }
    const { role, family, seniority } = item.intent;
    if (!role || !item.searchCountry) { unclassifiable++; continue; }
    const key = JSON.stringify([role,seniority,item.searchCountry,item.region]);
    const group = groups.get(key) || {row:{role,family,seniority,country:item.searchCountry,region:item.region,coveredSearches:0,uniqueActors:0,criticalSearches:0,lowSearches:0,unmetActors:0,priority:0},weight:new Map<string,number>()};
    group.row.coveredSearches++;
    const tier = supplyTier(item.result);
    if (tier === "critical") group.row.criticalSearches++;
    if (tier === "low") group.row.lowSearches++;
    const severity = tier === "critical" ? 2 : tier === "low" ? 1 : 0;
    group.weight.set(item.actor,Math.max(severity,group.weight.get(item.actor) || 0));
    groups.set(key,group);
  }
  const priorities = [...groups.values()].map(({row,weight}) => {
    const values = [...weight.values()];
    return {...row,uniqueActors:values.length,unmetActors:values.filter(value=>value>0).length,priority:values.reduce((sum,value)=>sum+value,0)};
  }).filter(row=>row.priority>0).sort((a,b)=>b.priority-a.priority||b.unmetActors-a.unmetActors||a.role.localeCompare(b.role,"en")||a.country.localeCompare(b.country,"en"));
  return { priorities, withoutCoverage, unclassifiable };
}
