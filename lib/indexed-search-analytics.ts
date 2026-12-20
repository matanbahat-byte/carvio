/** No role, city, dates, counts, job IDs or query text cross the analytics boundary. */
export const INDEXED_SEARCH_FORM = "form[data-indexed-search-form]";
export const INDEXED_SEARCH_ATTEMPT = "_ca_search_attempt";
export const INDEXED_SEARCH_STORAGE = "carvio.indexed-search.attempt.v1";
export const INDEXED_SEARCH_TTL_MS = 120_000;
const idPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
type StoragePort = Pick<Storage,"getItem"|"setItem"|"removeItem">;

/** Must be called only from a trusted submit event of the dedicated index role form. */
export function storeIndexedSearchAttempt(storage: StoragePort, role: string, id: string, now: number) {
  if (!role.trim() || !idPattern.test(id) || !Number.isFinite(now)) return false;
  try { storage.setItem(INDEXED_SEARCH_STORAGE, JSON.stringify({id, now})); return true; }
  catch { return false; }
}

/** One same-tab intentional result route response may consume the coarse marker. */
export function consumeIndexedSearchAttempt(storage: StoragePort, id: string | null, total: number | null, now: number) {
  if (!id || !idPattern.test(id) || !Number.isFinite(now)) return null;
  try {
    const attempt = JSON.parse(storage.getItem(INDEXED_SEARCH_STORAGE) || "null");
    if (!attempt || attempt.id !== id || typeof attempt.now !== "number" || !Number.isFinite(attempt.now)) return null;
    storage.removeItem(INDEXED_SEARCH_STORAGE);
    const elapsed = now - attempt.now;
    if (elapsed < 0 || elapsed >= INDEXED_SEARCH_TTL_MS || total === null || !Number.isSafeInteger(total) || total < 0) return null;
    return {eventName: "search_completed", properties: {screen: "israel_jobs_index", usableResult: total > 0}};
  } catch { return null; }
}

/** True when a native GET submission targets the current URL: it stays a same-document navigation and renders no new response. */
export function isUnchangedIndexedSearchResubmission(action: string, fields: [string, string][], currentHref: string): boolean {
  try {
    const target = new URL(action);
    target.search = new URLSearchParams(fields).toString();
    target.hash = "";
    const current = new URL(currentHref);
    current.hash = "";
    return target.href === current.href;
  } catch { return false; }
}
