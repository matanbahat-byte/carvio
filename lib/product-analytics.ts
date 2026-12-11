export const PRODUCT_EVENT_CHANNEL = "carvio:product-event";

export type AnalyticsProperty = string | number | boolean;
export type AnalyticsProperties = Record<string, AnalyticsProperty>;

const allowedProperties = new Set([
  "activeSeconds",
  "channel",
  "count",
  "days",
  "durationBucket",
  "elapsedSeconds",
  "intent",
  "method",
  "readiness",
  "screen",
  "sessionId",
  "sourceType",
  "status",
  "usableResult",
]);

export function acquisitionChannel(search = "", referrer = "") {
  const params = new URLSearchParams(search);
  const tagged = `${params.get("utm_source") || ""} ${params.get("utm_medium") || ""}`.toLowerCase();
  const source = `${tagged} ${referrer}`.toLowerCase();
  if (/linkedin/.test(source)) return "linkedin";
  if (/facebook|fb\b|instagram|meta/.test(source)) return "meta";
  if (/whatsapp|wa\.me/.test(source)) return "whatsapp";
  // Campaign partner links use a coarse category, never a partner name or full URL.
  if (/\bcommunity\b/.test(tagged)) return "community";
  if (/google|bing|duckduckgo|search/.test(source)) return "search";
  return referrer || tagged.trim() ? "referral" : "direct";
}

export function sanitizeAnalyticsProperties(properties: Record<string, unknown> = {}) {
  return Object.fromEntries(
    Object.entries(properties).filter(
      ([key, value]) => allowedProperties.has(key)
        && (key !== "usableResult" || typeof value === "boolean")
        && (typeof value === "boolean"
          || (typeof value === "number" && Number.isFinite(value))
          || (typeof value === "string" && value.length <= 128)),
    ),
  ) as AnalyticsProperties;
}

export function activeDurationBucket(activeSeconds: number) {
  if (activeSeconds < 30) return "under_30s";
  if (activeSeconds < 120) return "30s_to_2m";
  if (activeSeconds < 300) return "2m_to_5m";
  if (activeSeconds < 900) return "5m_to_15m";
  return "15m_plus";
}

// The brand's own inbox and its QA plus-addresses (carvio.team+qa…@gmail.com) are internal
// test users; their activity must not count as user activity in the funnel.
const INTERNAL_USER_EMAIL = /^carvio\.team(\+[^@\s]+)?@gmail\.com$/i;
export function isInternalAnalyticsUser(email: string | null | undefined): boolean {
  return typeof email === "string" && INTERNAL_USER_EMAIL.test(email.trim());
}

export function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isReturningVisit(lastVisit: string | null, today = localDateKey()) {
  return Boolean(lastVisit && lastVisit !== today);
}

export function emitProductEvent(eventName: string, properties: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(PRODUCT_EVENT_CHANNEL, {
    detail: { eventName, properties: sanitizeAnalyticsProperties(properties) },
  }));
}

const growthChannels = new Set(["direct", "linkedin", "meta", "whatsapp", "community", "search", "referral", "email", "telegram"]);
export function guestChannel(value: unknown): string | null {
  return typeof value === "string" && growthChannels.has(value) ? value : null;
}

/** Map only known categories; never return a URL, arbitrary UTM value, or campaign name. */
export function guestAttribution(search = "", referrer = "") {
  const params = new URLSearchParams(search);
  const normalize = (v: string | null) => (v || "").trim().toLowerCase();
  const source = normalize(params.get("utm_source"));
  const medium = normalize(params.get("utm_medium"));
  if (["linkedin", "meta", "whatsapp", "community", "telegram"].includes(source)) return source;
  if (["facebook", "instagram", "fb", "ig"].includes(source)) return "meta";
  if (["google", "bing", "duckduckgo"].includes(source)) return "search";
  if (medium === "email") return "email";
  if (medium === "community") return "community";
  if (source || medium) return "referral";
  let host = "";
  try { host = new URL(referrer).hostname.toLowerCase(); } catch { return referrer ? "referral" : "direct"; }
  const from = (domain: string) => host === domain || host.endsWith(`.${domain}`);
  if (from("linkedin.com")) return "linkedin";
  if (["facebook.com", "instagram.com"].some(from)) return "meta";
  if (["wa.me", "whatsapp.com"].some(from)) return "whatsapp";
  if (from("t.me") || from("telegram.org")) return "telegram";
  if (["google.com", "google.co.il", "bing.com", "duckduckgo.com"].some(from)) return "search";
  return "referral";
}
