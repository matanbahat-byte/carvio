// Pending action contains only the public index reference and public search inputs.
// The opaque ID correlates the action with the return; it grants no access.
export const INDEXED_SAVE_INTENT_KEY = "carvio.indexed-save-intent.v1";
export const INDEXED_SAVE_TTL_MS = 30 * 60_000;
export type IndexedSaveContext = { jobId: string; q: string; country: "Israel"; city: string };
export type IndexedSaveIntent = IndexedSaveContext & { flow: string; language: "he" | "en"; expiresAt: number };
export const isIndexedSaveFlow = (value: unknown): value is string => typeof value === "string" && /^[a-f0-9]{32}$/.test(value);
export const isIndexedSaveJobId = (value: unknown): value is string => typeof value === "string" && /^[a-z][a-z0-9_-]{1,23}:[a-zA-Z0-9_.:-]{1,180}$/.test(value);

export function parseIndexedSaveIntent(raw: string | null, now = Date.now()): IndexedSaveIntent | null {
  try {
    const { flow, jobId, language, country, q, city, expiresAt } = JSON.parse(raw || "null");
    if (!isIndexedSaveFlow(flow) || !isIndexedSaveJobId(jobId) || (language !== "he" && language !== "en") || country !== "Israel" ||
      typeof q !== "string" || q.length > 80 || typeof city !== "string" || city.length > 80 ||
      !Number.isSafeInteger(expiresAt) || expiresAt <= now || expiresAt > now + INDEXED_SAVE_TTL_MS) return null;
    return { flow, jobId, language, country, q, city, expiresAt };
  } catch { return null; }
}

export function indexedSaveIntent(context: IndexedSaveContext, language: "he" | "en", flow: string, now = Date.now()): IndexedSaveIntent | null {
  return parseIndexedSaveIntent(JSON.stringify({ ...context, q: context.q.slice(0, 80), city: context.city.slice(0, 80), language, flow, expiresAt: now + INDEXED_SAVE_TTL_MS }), now);
}

export function indexedSaveSearchPath(intent: Pick<IndexedSaveIntent, "language" | "q" | "city"> & {country:string}) {
  return `/find?${new URLSearchParams({ lang: intent.language, ...(intent.q ? { q: intent.q, country: intent.country, ...(intent.city ? { city: intent.city } : {}) } : {}) })}`;
}

export function indexedSaveAfterAuthPath(success: boolean, flow: string | null) {
  const callback = success ? "/?workspace=1&cloud=connected" : "/?auth=failed";
  return isIndexedSaveFlow(flow) ? `${callback}&resumeSave=${flow}` : callback;
}
