export type PublicSearchSignupContext = {
  role: string; country: string; city?: string; since?: "24h" | "7d"; language: "he" | "en";
  /** Result counts already on screen. Used for the offer's own copy, never for the return path. */
  total?: number; freshWeek?: number;
};
export const PUBLIC_SEARCH_AUTH_RETURN_KEY = "carvio.public-search-auth-return.v1";
const MAX_AGE = 30 * 60 * 1000;
const clean = (value: unknown) => typeof value === "string" ? value.trim().slice(0, 80) : "";

export function searchSignupReturnPath(raw: string | null, now = Date.now()): string | null {
  if (!raw) return null;
  try {
    const pending = JSON.parse(raw) as Partial<PublicSearchSignupContext> & { startedAt?: number };
    const role = clean(pending.role), country = clean(pending.country), city = clean(pending.city);
    const started = pending.startedAt;
    const since = pending.since === "24h" || pending.since === "7d" ? pending.since : "";
    if (!role || !country || (pending.language !== "he" && pending.language !== "en") || typeof started !== "number" || !Number.isFinite(started) || started > now || now - started > MAX_AGE) return null;
    return `/find?${new URLSearchParams({ lang: pending.language, q: role, country, ...(city ? { city } : {}), ...(since ? { since } : {}) })}`;
  } catch { return null; }
}
