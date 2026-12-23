import {respectsAnalyticsPrivacy} from "@/lib/advanced-analytics-dimensions";
import {advancedPublicSearchEnabled,entryForCollector,searchProofForCollector,workspaceForCollector} from "@/lib/advanced-analytics-transport-server";
import {NextRequest,NextResponse} from "next/server";
import {validateGuestEvent} from "@/lib/guest-analytics";
import {guestCookie,guestRateKey} from "@/lib/guest-cookie";
import {countryFromEdge} from "@/lib/country-activity";
import {guestGateway,guestGatewayRpc} from "@/lib/guest-gateway";
export const runtime="nodejs";
export const dynamic="force-dynamic";
function reply(status:number,data:Record<string,unknown>={}){
 return NextResponse.json(data,{status,headers:{"Cache-Control":"no-store"}});
}
export async function POST(request:NextRequest){
 const config=guestGateway();if(!config)return reply(404);
 if(request.headers.get("origin")!==new URL(request.url).origin)return reply(403);
 if(request.headers.get("sec-fetch-site")==="cross-site")return reply(403);
 if(!request.headers.get("content-type")?.startsWith("application/json"))return reply(415);
 if(Number(request.headers.get("content-length"))>8192)return reply(413);
 if(/bot|crawler|spider|slurp|headlesschrome/i.test(request.headers.get("user-agent")||""))return new NextResponse(null,{status:204});
 const reader=request.body?.getReader();if(!reader)return reply(400);
 let size=0;const chunks:Uint8Array[]=[];
 while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>8192){await reader.cancel();return reply(413);}chunks.push(value);}
 let events:ReturnType<typeof validateGuestEvent>[];
 try{const input=JSON.parse(Buffer.concat(chunks).toString("utf8"));if(!Array.isArray(input.events)||input.events.length<1||input.events.length>10)return reply(400);events=input.events.map(validateGuestEvent);if(events.some((e:unknown)=>e===null))return reply(400);}catch{return reply(400);}
 const visitor=guestCookie(config.secret,request.cookies.get("carvio_guest")?.value);
 // Use only the platform-supplied address. Raw addresses never leave this handler.
 const ip=request.headers.get("x-vercel-forwarded-for")||"unknown";
 try{
  const geoEnabled = process.env.NEXT_PUBLIC_COUNTRY_ACTIVITY_ENABLED === "true";
  const readyEvents=events.flatMap<Record<string,unknown>>(event=>{
   if(!event)return [];
   const {searchProof,workspaceSearch,entry,heartbeat,searchStep,...base}=event;
   if(base.eventName==='search_started'||base.eventName==='search_results_viewed'){
    return searchStep&&geoEnabled&&advancedPublicSearchEnabled()&&respectsAnalyticsPrivacy(request.headers,true)?[{...base,searchStep}]:[];
   }
   if(base.eventName==='guest_activity_heartbeat'){
    return heartbeat&&geoEnabled&&advancedPublicSearchEnabled()&&respectsAnalyticsPrivacy(request.headers,true)?[{...base,heartbeat}]:[];
   }
   const advanced=geoEnabled&&advancedPublicSearchEnabled()&&base.eventName==='search_submitted'
    ? searchProofForCollector(config.secret,request.headers,base.id,searchProof)||
     ((base.method==='standard'||base.method==='broadened')?workspaceForCollector(request.headers,base.id,workspaceSearch):null):null;
   const advancedEntry=geoEnabled&&advancedPublicSearchEnabled()&&base.eventName==='guest_visit'?entryForCollector(request.headers,entry):null;
   return [{...base,...(advanced?{advanced}:{}),...(advancedEntry?{entry:advancedEntry}:{})}];
  });
  if(!readyEvents.length)return new NextResponse(null,{status:204});
  const upstream = await guestGatewayRpc(config, geoEnabled ? "carvio_collect_guest_country" : "carvio_collect_guest", {
   p_guest:visitor.id,p_action:"events",p_events:readyEvents,p_ip:guestRateKey(config.secret,ip),p_test:config.isTest,p_expected:null,
   ...(geoEnabled ? {p_country:countryFromEdge(request.headers,process.env.VERCEL_ENV)} : {}),
  });
  if(!upstream.ok)return reply(503);
  const result=await upstream.json();if(result.limited)return reply(429);
  if(result.rotate)return reply(409);
  const response=reply(200,{accepted:true});
  response.cookies.set("carvio_guest",visitor.value,{httpOnly:true,secure:true,sameSite:"lax",path:"/",maxAge:60*60*24*180});
  return response;
 }catch{return reply(503);}
}
