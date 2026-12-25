import { NextRequest } from "next/server";
import { respectsAnalyticsPrivacy } from "@/lib/advanced-analytics-dimensions";
import { guestGateway, guestGatewayRpc } from "@/lib/guest-gateway";
import { guestRateKey } from "@/lib/guest-cookie";

export const runtime = "nodejs";
const ok = () => new Response(null, { status:204, headers:{ "Cache-Control":"no-store" } });
const events = new Set(["impression", "open", "view", "progress_25", "progress_50", "progress_75", "completion", "abandonment", "abandon_0", "abandon_25", "abandon_50", "abandon_75", "rewatch", "search_click", "radar_click", "search", "signup", "playback_error"]);
export async function POST(request: NextRequest) {
  const config=guestGateway();
  if (!config || process.env.CARVIO_DEMO_METRICS_FINAL_ENABLED !== "true") return ok();
  if (request.headers.get("origin") !== new URL(request.url).origin || request.headers.get("sec-fetch-site") === "cross-site") return new Response(null,{status:403});
  if (!respectsAnalyticsPrivacy(request.headers,true)) return ok();
  if (!request.headers.get("content-type")?.startsWith("application/json")) return new Response(null,{status:415});
  const limit=256;
  if (Number(request.headers.get("content-length")) > limit) return new Response(null,{status:413});
  const reader=request.body?.getReader();
  if (!reader) return new Response(null,{status:400});
  let size=0; const chunks: Uint8Array[]=[];
  try {
    while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>limit){await reader.cancel();return new Response(null,{status:413});}chunks.push(value);}
    const fields: unknown=JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (fields===null || typeof fields!=="object" || Array.isArray(fields) || ![3,4].includes(Object.keys(fields).length) || Object.keys(fields).some(k=>!["event","language","layout","visitor"].includes(k))) return new Response(null,{status:400});
    const { event, language, layout, visitor="unknown" }=fields as Record<string,unknown>;
    if (typeof event!=="string" || !events.has(event) || (language!=="he"&&language!=="en") || (layout!=="mobile"&&layout!=="desktop") || (visitor!=="new"&&visitor!=="returning"&&visitor!=="unknown")) return new Response(null,{status:400});
    try {
      const upstream=await guestGatewayRpc(config,"carvio_count_demo_metric_final",{p_event:event,p_language:language,p_layout:layout,p_visitor:visitor,p_test:config.isTest,p_ip:guestRateKey(config.secret,request.headers.get("x-vercel-forwarded-for") || "unknown")});
      if (!upstream.ok) return new Response(null,{status:503});
      return (await upstream.json()).limited ? new Response(null,{status:429}) : ok();
    } catch { return new Response(null,{status:503}); }
  } catch { return new Response(null,{status:400}); }
}
