import {phase2GuestStage} from "@/lib/growth-phase2-stages";
import {isPhase1ObservedStage} from "@/lib/growth-phase1-stages";
import {NextRequest,NextResponse} from "next/server";
import {validateGuestEvent,type GuestEvent} from "@/lib/guest-analytics";
import {guestCookie,guestRateKey} from "@/lib/guest-cookie";
import {countryFromEdge} from "@/lib/country-activity";
import {guestChannel} from "@/lib/product-analytics";
import {guestGateway,guestGatewayRpc,growthGateway} from "@/lib/guest-gateway";
export const runtime="nodejs";
export const dynamic="force-dynamic";
function reply(status:number,data:Record<string,unknown>={}){
 return NextResponse.json(data,{status,headers:{"Cache-Control":"no-store"}});
}
export async function POST(request:NextRequest){
 const config=guestGateway();if(!config)return reply(404);
  if (request.headers.get("dnt") === "1" || request.headers.get("sec-gpc") === "1") return new Response(null, { status: 204 });
 if(request.headers.get("origin")!==new URL(request.url).origin)return reply(403);
 if(request.headers.get("sec-fetch-site")==="cross-site")return reply(403);
 if(!request.headers.get("content-type")?.startsWith("application/json"))return reply(415);
 if(Number(request.headers.get("content-length"))>8192)return reply(413);
 if(/bot|crawler|spider|slurp|headlesschrome/i.test(request.headers.get("user-agent")||""))return new NextResponse(null,{status:204});
 const reader=request.body?.getReader();if(!reader)return reply(400);
 let size=0;const chunks:Uint8Array[]=[];
 while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>8192){await reader.cancel();return reply(413);}chunks.push(value);}
 let events:(GuestEvent|null)[];let channel:string|null=null;
 try{const input=JSON.parse(Buffer.concat(chunks).toString("utf8"));if(!Array.isArray(input.events)||input.events.length<1||input.events.length>10)return reply(400);events=input.events.map(validateGuestEvent);if(events.some((e:unknown)=>e===null))return reply(400);channel=guestChannel(input.channel);}catch{return reply(400);}
 const visitor=guestCookie(config.secret,request.cookies.get("carvio_guest")?.value);
 // Use only the platform-supplied address. Raw addresses never leave this handler.
 const ip=request.headers.get("x-vercel-forwarded-for")||"unknown";
 try{
  const geoEnabled = process.env.NEXT_PUBLIC_COUNTRY_ACTIVITY_ENABLED === "true";
  const growthEnabled = geoEnabled && growthGateway(config);
  const eligibleEvents = (config.isTest && growthEnabled) ? events : events.filter(event => !isPhase1ObservedStage(event?.eventName) && !phase2GuestStage(event?.eventName));
  const compatibleEvents = growthEnabled ? eligibleEvents : eligibleEvents.filter(event => event?.eventName !== "job_opened" && event?.eventName !== "indexed_search_concrete" && event?.eventName !== "indexed_search_empty");
  if (!compatibleEvents.length) return new NextResponse(null, {status:204});
  const upstream = await guestGatewayRpc(config, growthEnabled ? "carvio_collect_growth_guests" : geoEnabled ? "carvio_collect_guest_country" : "carvio_collect_guest", {
   p_guest:visitor.id,p_events:compatibleEvents,p_ip:guestRateKey(config.secret,ip),p_test:config.isTest,
   ...(growthEnabled ? {p_channel:channel} : {p_action:"events",p_expected:null}),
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
