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
    return { url: parsed.origin, key, secret, isTest: environment === "preview" };
  } catch {
    return null;
  }
}

export function guestGatewayRpc(config: NonNullable<ReturnType<typeof guestGateway>>, rpc: string, args: Record<string, unknown>, userToken?: string) {
  // A signed-in call carries the person's own JWT so the collector can see auth.uid(); every other
  // call stays on the gateway's anon key. The apikey stays the gateway key either way.
  return fetch(config.url + "/rest/v1/rpc/" + rpc, {
    method: "POST",
    headers: { apikey: config.key, Authorization: "Bearer " + (userToken || config.key), "Content-Type": "application/json" },
    body: JSON.stringify({ ...args, p_key: config.secret }),
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });
}
