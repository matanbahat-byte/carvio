import { advancedPublicSearchEnabled,entryForCollector,searchProofForCollector,workspaceForCollector } from "@/lib/advanced-analytics-transport-server";
import { respectsAnalyticsPrivacy } from "@/lib/advanced-analytics-dimensions";
import { validateSearchStep } from "@/lib/search-funnel-transport";
import { validateActiveTimeTransport } from "@/lib/analytics-session-heartbeat";
import { countryEvent, countryFromEdge } from "@/lib/country-activity";
import { guestGateway, guestGatewayRpc } from "@/lib/guest-gateway";
import { isInternalAnalyticsUser } from "@/lib/product-analytics";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const config = guestGateway();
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
    const { ids, owner, searchProof, workspaceSearch, entry, searchStep } = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!Array.isArray(ids) || ids.length < 1 || ids.length > 25 || ids.some(id => !countryEvent({ id, event_name: "session_started" }))) {
      return new Response(null, { status: 400 });
    }
    const client = await createServerSupabaseClient();
    const { data: { user }, error } = await client.auth.getUser();
    if (error || !user || user.id !== owner || user.is_anonymous) return new Response(null, { status: 403 });
    if (isInternalAnalyticsUser(user.email)) return new Response(null, { status: 204 });

    const result = await client.from("product_events").select("id,event_name,session_ref:properties->>sessionId,active_seconds:properties->>activeSeconds,search_method:properties->>method").eq("user_id", user.id).in("id", ids);
    if (result.error) return new Response(null, { status: 503 });
    const advancedEnabled=Boolean(user.email_confirmed_at)&&advancedPublicSearchEnabled()&&respectsAnalyticsPrivacy(request.headers,true);
    const events = result.data.flatMap<Record<string,unknown>>(row => {
      const event = countryEvent(row);
      if(!event) {
        if((row.event_name==='search_started'||row.event_name==='search_results_viewed')&&advancedEnabled){
          const step=validateSearchStep(searchStep);
          if(step&&step.eventId===row.id&&((row.event_name==='search_started'&&step.step==='search_start')||(row.event_name==='search_results_viewed'&&step.step==='results_viewed'))){
            return [{id:row.id,kind:'advanced_search_step',searchStep:step}];
          }
        }
        if(row.event_name!=="session_heartbeat"||!advancedEnabled)return [];
        const heartbeat=validateActiveTimeTransport({sessionId:row.session_ref,activeSeconds:Number(row.active_seconds)});
        return heartbeat?[{id:row.id,kind:'advanced_heartbeat',heartbeat}]:[];
      }
      const advanced=event.kind==="search"&&advancedEnabled
        ? searchProofForCollector(config.secret,request.headers,event.id,searchProof)||
          ((row.search_method==='standard'||row.search_method==='broadened')?workspaceForCollector(request.headers,event.id,workspaceSearch):null):null;
      const session=typeof row.session_ref==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(row.session_ref)?row.session_ref:null;
      const advancedEntry=event.kind==='visit'&&ids.length===1&&advancedEnabled?entryForCollector(request.headers,entry):null;
      return [{...event,...(advanced?{advanced:{...advanced,entryId:session}}:{}),...(advancedEntry?{entry:advancedEntry}:{})}];
    });
    if (!events.length) return new Response(null, { status: 204 });
    const upstream = await guestGatewayRpc(config, "carvio_collect_account_country", {
      p_actor: user.id,
      p_events: events,
      p_country: countryFromEdge(request.headers, process.env.VERCEL_ENV),
      p_test: config.isTest,
    });
    return new Response(null, { status: upstream.ok ? 204 : 503 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
