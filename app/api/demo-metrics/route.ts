import { NextRequest } from "next/server";
import { respectsAnalyticsPrivacy } from "@/lib/advanced-analytics-dimensions";
import { guestGateway, guestGatewayRpc } from "@/lib/guest-gateway";
import { guestRateKey } from "@/lib/guest-cookie";

export const runtime = "nodejs";
const ok = () => new Response(null, { status:204, headers:{ "Cache-Control":"no-store" } });
const events = new Set(["view","completion","abandonment","search","signup"]);
export async function POST(request: NextRequest) {
  const config=guestGateway();
  if (!config || process.env.CARVIO_DEMO_METRICS_ENABLED !== "true") return ok();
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
    if (fields===null || typeof fields!=="object" || Array.isArray(fields) || Object.keys(fields).length!==3) return new Response(null,{status:400});
    const { event, language, layout }=fields as Record<string,unknown>;
    if (typeof event!=="string" || !events.has(event) || (language!=="he"&&language!=="en") || (layout!=="mobile"&&layout!=="desktop")) return new Response(null,{status:400});
    try {
      const upstream=await guestGatewayRpc(config,"carvio_count_demo_metric",{p_event:event,p_language:language,p_layout:layout,p_test:config.isTest,p_ip:guestRateKey(config.secret,request.headers.get("x-vercel-forwarded-for") || "unknown")});
      if (!upstream.ok) return new Response(null,{status:503});
      return (await upstream.json()).limited ? new Response(null,{status:429}) : ok();
    } catch { return new Response(null,{status:503}); }
  } catch { return new Response(null,{status:400}); }
}
