import { validateSearchStep,type SearchStepTransport } from "./search-funnel-transport.ts";
import { validateWorkspaceSearch,type WorkspaceSearchTransport } from "./workspace-search-transport.ts";
import { searchTransportProof, type SearchTransportProof } from "./search-analytics-transport.ts";
import { validAcquisitionProperty } from "./acquisition-attribution.ts";

export const PRODUCT_EVENT_CHANNEL = "carvio:product-event";
export const ANALYTICS_FLUSH_CHANNEL = "carvio:analytics-flush";

export type AnalyticsProperty = string | number | boolean;
export type AnalyticsProperties = Record<string, AnalyticsProperty>;

const allowedProperties = new Set([
  "activeSeconds",
  "firstSource", "firstBrowser", "firstConfidence", "firstLanding", "firstPlacement",
  "lastSource", "lastBrowser", "lastConfidence", "lastLanding", "lastPlacement",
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
      ([key, value]) => allowedProperties.has(key) && validAcquisitionProperty(key, value)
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

export function emitProductEvent(eventName: string, properties: Record<string, unknown> = {}, transport?:SearchTransportProof|WorkspaceSearchTransport|SearchStepTransport) {
  if (typeof window === "undefined") return;
  const searchProof=eventName==="search_submitted" ? searchTransportProof(transport) : null;
  const workspaceSearch=eventName==="search_submitted"&&!searchProof?validateWorkspaceSearch(transport):null;
  const candidate=eventName==='search_started'||eventName==='search_results_viewed'?validateSearchStep(transport):null;
  const searchStep=candidate&&((eventName==='search_started'&&candidate.step==='search_start')||(eventName==='search_results_viewed'&&candidate.step==='results_viewed'))?candidate:null;
  window.dispatchEvent(new CustomEvent(PRODUCT_EVENT_CHANNEL, {
    detail: { eventName, properties: sanitizeAnalyticsProperties(properties), ...(searchProof?{searchProof}:{}),...(workspaceSearch?{workspaceSearch}:{}),...(searchStep?{searchStep}:{}) },
  }));
}

/**
 * Ask the guest delivery queue to send what is pending now.
 *
 * A sign-in intent is emitted immediately before a full-page redirect to the identity provider
 * (Google OAuth) or a magic-link round trip. The queue's own flush is scheduled, and its
 * pagehide flush is best effort, so the last batch - the signup itself - could be lost. Awaiting
 * this before the redirect makes the intent durable, and it never delays the visitor for longer
 * than the timeout.
 */
export function flushAnalytics(timeoutMs = 600): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  return new Promise<void>((resolve) => {
    let settled = false;
    const done = () => { if (!settled) { settled = true; resolve(); } };
    try {
      window.dispatchEvent(new CustomEvent(ANALYTICS_FLUSH_CHANNEL, { detail: { resolve: done } }));
    } catch { done(); return; }
    setTimeout(done, timeoutMs);
  });
}
