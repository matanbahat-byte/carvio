export type PublicSearchSurface = "home" | "find";
export const PUBLIC_SEARCH_RECEIPT = "carvio.public-search-pending.v2";
export const PUBLIC_SEARCH_MAX_RECEIPT_AGE_MS = 10 * 60 * 1000;

const PUBLIC_SEARCH_ATTEMPT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export type PublicSearchReceiptDetails = {surface: PublicSearchSurface; searchId: string | null; countrySelection: "explicit" | "default" | "restored" | null};

export function publicSearchReceipt(searchedAt: string, surface: PublicSearchSurface, attempt?: Pick<PublicSearchReceiptDetails, "searchId" | "countrySelection">) {
  return JSON.stringify({ searchedAt, surface, ...(attempt ? {searchId:attempt.searchId, countrySelection:attempt.countrySelection} : {}) });
}

export function readPublicSearchReceiptDetails(raw: string | null, searchedAt: string, now = Date.now()): PublicSearchReceiptDetails | null {
  if (!raw || raw.length > 200 || !searchedAt) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || parsed.searchedAt !== searchedAt || (parsed.surface !== "home" && parsed.surface !== "find")) return null;
    const age = now - Date.parse(searchedAt);
    if (!Number.isFinite(age) || age < 0 || age > PUBLIC_SEARCH_MAX_RECEIPT_AGE_MS) return null;
    const searchId = typeof parsed.searchId === "string" && PUBLIC_SEARCH_ATTEMPT_ID.test(parsed.searchId) ? parsed.searchId.toLowerCase() : null;
    const selection = parsed.countrySelection;
    return {surface:parsed.surface,searchId,countrySelection:searchId && (selection === "explicit" || selection === "default" || selection === "restored") ? selection : null};
  } catch { return null; }
}

export function readPublicSearchReceipt(raw: string | null, searchedAt: string, now = Date.now()): PublicSearchSurface | null {
  return readPublicSearchReceiptDetails(raw, searchedAt, now)?.surface ?? null;
}
