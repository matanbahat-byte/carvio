// The established carvio-dev project is the only allowed destination for Preview telemetry.
const ISOLATED_CARVIO_DEV = "https://pzykndfxenwqnpvrbkby.supabase.co";

export function guestGateway() {
  const environment = process.env.VERCEL_ENV;
  if (environment !== "preview" && environment !== "production") return null;
  const url = process.env.CARVIO_GUEST_SUPABASE_URL;
  const key = process.env.CARVIO_GUEST_SUPABASE_ANON_KEY;
  const secret = process.env.CARVIO_GUEST_GATEWAY_KEY;
  if (!url || !key || !secret || secret.length < 40) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || !parsed.hostname.endsWith(".supabase.co") || parsed.origin !== url.replace(/\/$/, "")) return null;
    if (environment === "preview" && !previewTelemetryIsIsolated(parsed.origin)) return null;
    return { url: parsed.origin, key, secret, isTest: environment === "preview" };
  } catch {
    return null;
  }
}

export function guestGatewayRpc(config: NonNullable<ReturnType<typeof guestGateway>>, rpc: string, args: Record<string, unknown>) {
  return fetch(config.url + "/rest/v1/rpc/" + rpc, {
    method: "POST",
    headers: { apikey: config.key, Authorization: "Bearer " + config.key, "Content-Type": "application/json" },
    body: JSON.stringify({ ...args, p_key: config.secret }),
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });
}

function previewTelemetryIsIsolated(telemetryUrl: string) {
  return process.env.CARVIO_GROWTH_ANALYTICS_ENABLED === "true"
    && telemetryUrl === ISOLATED_CARVIO_DEV
    && process.env.CARVIO_GROWTH_PREVIEW_DATABASE_URL?.replace(/\/$/, "") === ISOLATED_CARVIO_DEV
    && process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") === ISOLATED_CARVIO_DEV
    && Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
    && process.env.NEXT_PUBLIC_COUNTRY_ACTIVITY_ENABLED === "true"
    && process.env.NEXT_PUBLIC_GUEST_ANALYTICS_ENABLED === "true";
}

export function firstPartyAnalyticsEnabled() {
  return process.env.VERCEL_ENV === "production" || guestGateway()?.isTest === true;
}

export function growthGateway(config: NonNullable<ReturnType<typeof guestGateway>>) {
  if (process.env.CARVIO_GROWTH_ANALYTICS_ENABLED !== "true") return false;
  // Preview must deliberately point at an isolated telemetry database.
  if (config.isTest && config.url !== process.env.CARVIO_GROWTH_PREVIEW_DATABASE_URL?.replace(/\/$/, "")) return false;
  return true;
}

/** Mount gate for isolated-Preview indexed-search analytics: true only on an explicitly authorized, isolated Preview. Never true in production or local development. */
export function indexedSearchAnalyticsEnabled(): boolean {
  const config = guestGateway();
  return config !== null && config.isTest && growthGateway(config);
}
