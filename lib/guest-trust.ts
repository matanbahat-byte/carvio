// Request-level trust classification for guest analytics (#191).
//
// The growth metrics need to know which guest requests come from a real person,
// which come from automation, and which cannot be told apart. This module is the
// pure scoring layer: it reads only what the request already carries, returns a
// verdict with the signals that produced it, and never decides alone whether a
// row is test traffic - that stays a caller decision (see `isTest`).

export type TrustVerdict = "human" | "automated" | "unclassified";

export type TrustSignalCode =
  | "agent_egress"
  | "headless_ua"
  | "missing_language"
  | "missing_sec_fetch"
  | "cloud_asn"
  | "high_ja4_volume"
  | "single_event"
  | "browser_language_present"
  | "same_origin_post";

export type TrustSignal = { code: TrustSignalCode; weight: number };

export type TrustInput = {
  userAgent: string | null;
  acceptLanguage: string | null;
  secFetchSite: string | null;
  origin: string | null;
  requestOrigin: string;
  /** AS number from the platform header, when the plan exposes it. */
  asn: string | null;
  /** TLS fingerprint digest, when the platform exposes it. */
  ja4: string | null;
  /** Requests already seen for this JA4 inside the counting window. */
  ja4RequestCount: number | null;
  eventCount: number;
  /** True when the request matches a known agent egress/UA fingerprint. */
  agentEgressMatch: boolean;
};

export type TrustResult = {
  verdict: TrustVerdict;
  score: number;
  signals: TrustSignal[];
  /** Only agent traffic is our own test traffic; automation is not "test". */
  isTest: boolean;
};

/** Networks we expect for crawlers, previews and synthetic traffic. */
export const CLOUD_ASNS = new Set([
  "8075", // Microsoft
  "15169", // Google
  "16509", // Amazon
  "32934", // Meta
  "16276", // OVH
  "14061", // DigitalOcean
  "24940", // Hetzner
  "9009", // M247
  "13335", // Cloudflare
]);

const HEADLESS = /headlesschrome|phantomjs|slimerjs|puppeteer|playwright|bot|crawler|spider|slurp|scrapy|curl|wget|python-requests|go-http-client/i;

const WEIGHTS = {
  agentEgress: -100,
  headlessUa: -100,
  missingLanguage: -50,
  missingSecFetch: -15,
  cloudAsn: -25,
  highJa4Volume: -20,
  singleEvent: -10,
  languagePresent: 20,
  sameOriginPost: 15,
} as const;

/** Verdict thresholds, applied to the summed weights. */
export const AUTOMATED_AT = -40;
export const HUMAN_AT = 20;

export function classifyGuestRequest(input: TrustInput): TrustResult {
  const signals: TrustSignal[] = [];

  if (input.agentEgressMatch) signals.push({ code: "agent_egress", weight: WEIGHTS.agentEgress });
  if (input.userAgent && HEADLESS.test(input.userAgent)) signals.push({ code: "headless_ua", weight: WEIGHTS.headlessUa });

  const language = (input.acceptLanguage || "").trim();
  if (language) signals.push({ code: "browser_language_present", weight: WEIGHTS.languagePresent });
  else signals.push({ code: "missing_language", weight: WEIGHTS.missingLanguage });

  if (input.secFetchSite === "same-origin" && input.origin === input.requestOrigin) {
    signals.push({ code: "same_origin_post", weight: WEIGHTS.sameOriginPost });
  } else if (!input.secFetchSite) {
    signals.push({ code: "missing_sec_fetch", weight: WEIGHTS.missingSecFetch });
  }

  if (input.asn && CLOUD_ASNS.has(input.asn.trim())) signals.push({ code: "cloud_asn", weight: WEIGHTS.cloudAsn });
  if (input.ja4RequestCount !== null && input.ja4RequestCount >= 50) {
    signals.push({ code: "high_ja4_volume", weight: WEIGHTS.highJa4Volume });
  }
  if (input.eventCount <= 1) signals.push({ code: "single_event", weight: WEIGHTS.singleEvent });

  const score = signals.reduce((total, signal) => total + signal.weight, 0);
  const verdict: TrustVerdict = score <= AUTOMATED_AT ? "automated" : score >= HUMAN_AT ? "human" : "unclassified";
  return { verdict, score, signals, isTest: input.agentEgressMatch };
}

export type EgressFingerprint = {
  /** Lowercase UA fragment that identifies the browser build we run. */
  userAgentContains?: string;
  /** Address prefixes (IPv4 dotted or IPv6) used by our own environments. */
  addressPrefixes?: string[];
  /** TLS digests seen from our own environments. */
  ja4Digests?: string[];
};

/**
 * Per-request match against our own agents' egress. Country is deliberately not
 * used: the same environment has landed in different countries on the same day.
 */
export function matchesAgentEgress(
  request: { userAgent: string | null; address: string | null; ja4: string | null },
  fingerprints: EgressFingerprint[],
): boolean {
  const ua = (request.userAgent || "").toLowerCase();
  const ja4 = (request.ja4 || "").toLowerCase();
  return fingerprints.some((fingerprint) => {
    if (fingerprint.userAgentContains && ua.includes(fingerprint.userAgentContains.toLowerCase())) return true;
    if (ja4 && fingerprint.ja4Digests?.some((digest) => digest.toLowerCase() === ja4)) return true;
    if (request.address && fingerprint.addressPrefixes?.some((prefix) => request.address!.startsWith(prefix))) return true;
    return false;
  });
}

export type TrustSummary = {
  human: number;
  automated: number;
  unclassified: number;
  agentTest: number;
  total: number;
  /** Share of classified requests that look automated, 0-1, null when nothing is classified. */
  automationShare: number | null;
};

/** Counts for reporting: automation is shown next to the numbers, never inside them. */
export function summarizeTrust(rows: Array<{ verdict: TrustVerdict; isTest: boolean }>): TrustSummary {
  const summary: TrustSummary = { human: 0, automated: 0, unclassified: 0, agentTest: 0, total: rows.length, automationShare: null };
  for (const row of rows) {
    // Our own test traffic never enters any of the three buckets.
    if (row.isTest) { summary.agentTest += 1; continue; }
    if (row.verdict === "human") summary.human += 1;
    else if (row.verdict === "automated") summary.automated += 1;
    else summary.unclassified += 1;
  }
  const classified = summary.human + summary.automated;
  summary.automationShare = classified ? summary.automated / classified : null;
  return summary;
}
