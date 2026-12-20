import { countryEvent, countryFromEdge } from "@/lib/country-activity";
import { guestGateway, guestGatewayRpc, growthGateway } from "@/lib/guest-gateway";
import { isInternalAnalyticsUser } from "@/lib/product-analytics";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const config = guestGateway();
  if (request.headers.get("dnt") === "1" || request.headers.get("sec-gpc") === "1") return new Response(null, { status: 204 });
  if (!config || process.env.NEXT_PUBLIC_COUNTRY_ACTIVITY_ENABLED !== "true") return new Response(null, { status: 404 });
  if (request.headers.get("origin") !== new URL(request.url).origin || request.headers.get("sec-fetch-site") === "cross-site") {
    return new Response(null, { status: 403 });
  }
  const reader = request.body?.getReader();
  if (!reader) return new Response(null, { status: 400 });
  try {
    // The client sends only event IDs; reject over-sized streams before parsing.
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 2048) {
        await reader.cancel();
        return new Response(null, { status: 413 });
      }
      chunks.push(value);
    }
    const { ids, owner } = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!Array.isArray(ids) || ids.length < 1 || ids.length > 25 || ids.some(id => !countryEvent({ id, event_name: "session_started" }))) {
      return new Response(null, { status: 400 });
    }
    const client = await createServerSupabaseClient();
    const { data: { user }, error } = await client.auth.getUser();
    if (error || !user || user.id !== owner || user.is_anonymous) return new Response(null, { status: 403 });
    if (isInternalAnalyticsUser(user.email)) return new Response(null, { status: 204 });

    const result = await client.from("product_events").select("id,event_name").eq("user_id", user.id).in("id", ids);
    if (result.error) return new Response(null, { status: 503 });
    const events = result.data.flatMap(row => {
      const event = countryEvent(row);
      return event ? [event] : [];
    });
    // The isolated-funnel Preview has its own verifier, not the legacy country credential.
    const country = events.length && !config.isTest ? guestGatewayRpc(config, "carvio_collect_account_country", {
      p_actor: user.id,
      p_events: events,
      p_country: countryFromEdge(request.headers, process.env.VERCEL_ENV),
      p_test: config.isTest,
    }) : Promise.resolve(null);
    // Signed metrics are only collected when this deployment's Auth and telemetry
    // share a database. Do not assume a preview points at its own Auth database.
    if (growthGateway(config) &&
        config.url === process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") && result.data.length) {
      const [, growth] = await Promise.allSettled([country, guestGatewayRpc(config, "carvio_collect_growth_accounts", {
        p_actor: user.id, p_ids: result.data.map(row => row.id), p_test: config.isTest,
      })]);
      if (growth.status === "rejected" || !growth.value.ok) return new Response(null, { status: 503 });
    }
    const upstream = await country;
    return new Response(null, { status: upstream && !upstream.ok ? 503 : 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
