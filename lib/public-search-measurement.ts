export type PublicSearchSurface = "home" | "find";
export const PUBLIC_SEARCH_RECEIPT = "carvio.public-search-pending.v2";
export const PUBLIC_SEARCH_MAX_RECEIPT_AGE_MS = 10 * 60 * 1000;

export function publicSearchReceipt(searchedAt: string, surface: PublicSearchSurface) {
  return JSON.stringify({ searchedAt, surface });
}

export function readPublicSearchReceipt(raw: string | null, searchedAt: string, now = Date.now()): PublicSearchSurface | null {
  if (!raw || raw.length > 100 || !searchedAt) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || parsed.searchedAt !== searchedAt || (parsed.surface !== "home" && parsed.surface !== "find")) return null;
    const age = now - Date.parse(searchedAt);
    return Number.isFinite(age) && age >= 0 && age <= PUBLIC_SEARCH_MAX_RECEIPT_AGE_MS ? parsed.surface : null;
  } catch { return null; }
}
