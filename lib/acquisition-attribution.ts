export type AcquisitionSource = "linkedin" | "whatsapp" | "facebook" | "instagram" | "youtube" | "google" | "email" | "referral" | "direct" | "unknown";
export type AcquisitionBrowser = "linkedin" | "whatsapp" | "facebook" | "instagram" | "embedded_other" | "browser" | "unknown";
export type AcquisitionConfidence = "tagged" | "referrer" | "inferred" | "none";
export type AcquisitionLanding = "home" | "workspace" | "find" | "jobs" | "other";
export type AcquisitionPlacement = "comment" | "post" | "channel" | "group";
export type AcquisitionTouch = {
  source: AcquisitionSource;
  browser: AcquisitionBrowser;
  confidence: AcquisitionConfidence;
  landing: AcquisitionLanding;
  placement?: AcquisitionPlacement;
};

const social = ["linkedin", "whatsapp", "facebook", "instagram"] as const;
// YouTube is a source, never a browser: it is recognised from a tag or a referrer only.
const taggedSources = [...social, "youtube"] as const;
const sources = [...social, "google", "email", "referral", "direct", "unknown"] as const;
const browsers = [...social, "embedded_other", "browser", "unknown"] as const;
const confidences = ["tagged", "referrer", "inferred", "none"] as const;
const landings = ["home", "workspace", "find", "jobs", "other"] as const;
const appReferrers: ReadonlyMap<string, AcquisitionSource> = new Map([
  ["com.linkedin.android", "linkedin"], ["com.whatsapp", "whatsapp"],
  ["com.facebook.katana", "facebook"], ["com.instagram.android", "instagram"],
]);
const MAX_AGE = 30 * 24 * 60 * 60 * 1000;

function member<T extends string>(set: readonly T[], value: unknown): value is T {
  return typeof value === "string" && (set as readonly string[]).includes(value);
}
function placementFor(source: AcquisitionSource, value: unknown): AcquisitionPlacement | undefined {
  if (source === "linkedin" && (value === "comment" || value === "post")) return value;
  if (source === "whatsapp" && (value === "channel" || value === "group")) return value;
}
function browserType(ua: string): AcquisitionBrowser {
  if (/Instagram/i.test(ua)) return "instagram";
  if (/WhatsApp/i.test(ua)) return "whatsapp";
  if (/LinkedInApp|\bLinkedIn\//i.test(ua)) return "linkedin";
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) return "facebook";
  if (/;\s*wv\)|WebView/i.test(ua)) return "embedded_other";
  return ua ? "browser" : "unknown";
}
function referrerSource(host: string): AcquisitionSource {
  const at = (domain: string) => host === domain || host.endsWith(`.${domain}`);
  if (at("linkedin.com") || at("lnkd.in")) return "linkedin";
  if (at("whatsapp.com") || at("wa.me")) return "whatsapp";
  if (at("facebook.com") || at("fb.com")) return "facebook";
  if (at("instagram.com")) return "instagram";
  if (at("youtube.com") || at("youtu.be")) return "youtube";
  if (["mail.google.com", "outlook.live.com", "outlook.office.com", "mail.yahoo.com"].includes(host)) return "email";
  if (["google.com", "google.co.il", "google.co.uk", "google.ca", "google.com.au", "google.de", "google.fr", "google.co.in"].some(at)) return "google";
  return "referral";
}

export function classifyAcquisition({ search = "", referrer = "", origin = "", pathname = "/", userAgent = "" } = {}): AcquisitionTouch {
  const params = new URLSearchParams(search);
  const browser = browserType(userAgent);
  const landing: AcquisitionLanding = pathname === "/" ? params.get("workspace") === "1" ? "workspace" : "home"
    : /^\/find(?:\/|$)/.test(pathname) ? "find" : /^\/(?:jobs|israel-jobs)(?:\/|$)/.test(pathname) ? "jobs" : "other";
  const tagged = (params.get("utm_source") || "").trim().toLowerCase();
  const medium = (params.get("utm_medium") || "").trim().toLowerCase();
  const campaign = params.get("utm_campaign");
  const tagSource = member(taggedSources, tagged) || tagged === "google" || tagged === "email" ? tagged
    : medium === "email" ? "email" : tagged === "community" || medium === "referral" ? "referral" : undefined;
  if (tagSource) {
    const placement = campaign === "carvio_p0" ? placementFor(tagSource, params.get("utm_content")) : undefined;
    return { source: tagSource, browser, confidence: "tagged", landing, ...(placement ? { placement } : {}) };
  }
  if (referrer) {
    try {
      const url = new URL(referrer);
      if (url.protocol === "android-app:") {
        const source = appReferrers.get(url.hostname);
        return { source: source || "unknown", browser, confidence: source ? "referrer" : "none", landing };
      }
      if (/^https?:$/.test(url.protocol) && url.origin !== origin) return { source: referrerSource(url.hostname), browser, confidence: "referrer", landing };
    } catch { /* Malformed links are not Direct evidence. */ }
    return { source: "unknown", browser, confidence: "none", landing };
  }
  if (member(social, browser)) return { source: browser, browser, confidence: "inferred", landing };
  return { source: tagged || medium || browser === "embedded_other" ? "unknown" : "direct", browser, confidence: "none", landing };
}

type TouchState = { first: AcquisitionTouch; last: AcquisitionTouch; firstAt: number; lastAt: number };
function safeTouch(value: unknown): AcquisitionTouch | null {
  if (!value || typeof value !== "object") return null;
  const { source, browser, confidence, landing, placement } = value as Record<string, unknown>;
  if (!member(sources, source) || !member(browsers, browser) || !member(confidences, confidence) || !member(landings, landing)) return null;
  const allowedPlacement = confidence === "tagged" ? placementFor(source, placement) : undefined;
  return { source, browser, confidence, landing, ...(allowedPlacement ? { placement: allowedPlacement } : {}) };
}
export function parseAcquisitionState(raw: string | null, now: number): TouchState | null {
  if (!raw || raw.length > 1024) return null;
  try {
    const { first, last, firstAt, lastAt } = JSON.parse(raw);
    const a = safeTouch(first), b = safeTouch(last);
    if (!a || !b || !Number.isSafeInteger(firstAt) || !Number.isSafeInteger(lastAt) || firstAt > lastAt || lastAt > now || now - firstAt > MAX_AGE) return null;
    return { first: a, last: b, firstAt, lastAt };
  } catch { return null; }
}
export function recordAcquisitionTouch(previous: TouchState | null, touch: AcquisitionTouch, now: number): TouchState {
  if (!previous) return { first: touch, last: touch, firstAt: now, lastAt: now };
  return touch.source === "direct" || touch.source === "unknown" ? previous : { ...previous, last: touch, lastAt: now };
}

export function legacyAcquisitionChannel(source: AcquisitionSource) {
  return source === "facebook" || source === "instagram" ? "meta" : source === "google" ? "search" : source;
}

export function acquisitionProperties(touch: TouchState): Record<string, string> {
  return {
    channel: legacyAcquisitionChannel(touch.first.source),
    firstSource: touch.first.source, firstBrowser: touch.first.browser, firstConfidence: touch.first.confidence, firstLanding: touch.first.landing,
    lastSource: touch.last.source, lastBrowser: touch.last.browser, lastConfidence: touch.last.confidence, lastLanding: touch.last.landing,
    ...(touch.first.placement ? { firstPlacement: touch.first.placement } : {}),
    ...(touch.last.placement ? { lastPlacement: touch.last.placement } : {}),
  };
}

const fieldValues: ReadonlyMap<string, readonly string[]> = new Map<string, readonly string[]>([
  ["firstSource", sources], ["lastSource", sources],
  ["firstBrowser", browsers], ["lastBrowser", browsers],
  ["firstConfidence", confidences], ["lastConfidence", confidences],
  ["firstLanding", landings], ["lastLanding", landings],
  ["firstPlacement", ["comment", "post", "channel", "group"]],
  ["lastPlacement", ["comment", "post", "channel", "group"]],
]);
export function validAcquisitionProperty(key: string, value: unknown): boolean {
  const values = fieldValues.get(key);
  return !values || member(values, value);
}
