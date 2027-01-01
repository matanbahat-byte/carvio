import {respectsAnalyticsPrivacy} from "@/lib/advanced-analytics-dimensions";
import {advancedPublicSearchEnabled,entryForCollector,searchProofForCollector,workspaceForCollector} from "@/lib/advanced-analytics-transport-server";
import {NextRequest,NextResponse} from "next/server";
import {validateGuestEvent} from "@/lib/guest-analytics";
import {guestCookie,guestRateKey,verifiedGuestCookie} from "@/lib/guest-cookie";
import {countryFromEdge} from "@/lib/country-activity";
import {guestGateway,guestGatewayRpc} from "@/lib/guest-gateway";
import {isWhatsAppBannerEvent} from "@/lib/whatsapp-channel-banner";
import {classifyGuestRequest,matchesAgentEgress,type EgressFingerprint} from "@/lib/guest-trust";
import {createServerSupabaseClient} from "@/lib/supabase/server";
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
 let input;
 try { input=JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch { return reply(400); }
 if(!input||typeof input!=="object"||Array.isArray(input))return reply(400);
 const ip=request.headers.get("x-vercel-forwarded-for")||"unknown";
 if(Object.hasOwn(input,"whatsappBanner")){
  if(Object.keys(input).length!==1||!isWhatsAppBannerEvent(input.whatsappBanner))return reply(400);
  if(!respectsAnalyticsPrivacy(request.headers,true))return new NextResponse(null,{status:204});
  // The existing gateway counts these separately, without a visitor, account, cookie, or country.
  try{
   const upstream=await guestGatewayRpc(config,"carvio_count_whatsapp_banner",{
    p_event:input.whatsappBanner,p_ip:guestRateKey(config.secret,ip),p_test:config.isTest,
   });
   if(!upstream.ok)return reply(503);
   return (await upstream.json()).limited?reply(429):reply(200,{accepted:true});
  }catch{return reply(503);}
 }
 // #191 follow-up: link the guest visit to the account that just signed in, so a signup can be
 // attributed to the channel that produced it. Off until CARVIO_GUEST_IDENTIFY_ENABLED is set.
 if(Object.hasOwn(input,"action")){
  // identify links the visitor to the account that just signed in; signed_visit records that a
  // signed-in account came back on a later day. Both are server-side rows, never client events.
  const action=input.action;
  if(action!=="identify"&&action!=="signed_visit")return reply(400);
  // Every outcome of this branch is logged, because until now a failed link left no trace at all:
  // the route answered {linked:false} or 403 and wrote nothing, which is why a signup could go
  // unattributed for days without anyone noticing. Outcome words only, never an address or an id.
  const outcome=(name:string,extra:Record<string,unknown>={})=>{
   try{console.log(JSON.stringify({event:"carvio.guest_identify",action,outcome:name,...extra}));}catch{/* logging never blocks */} 
  };
  if(process.env.CARVIO_GUEST_IDENTIFY_ENABLED!=="true"){outcome("disabled");return reply(404);}
  // Its own switch, off by default: the migration existing is not consent to start collecting.
  if(action==="signed_visit"&&process.env.CARVIO_SIGNED_VISIT_ENABLED!=="true")return reply(404);
  if(Object.keys(input).length!==1)return reply(400);
  try{
   const client=await createServerSupabaseClient();
   const {data:{user},error}=await client.auth.getUser();
   if(error||!user||user.is_anonymous){outcome("not_signed_in");return reply(403);}
   // The collector compares auth.uid() with p_expected, so this call must carry the person's own
   // access token; the anon key would leave auth.uid() null and the link would never happen.
   const {data:{session}}=await client.auth.getSession();
   const userToken=session?.user?.id===user.id?session.access_token:null;
   if(!userToken){outcome("no_user_token");return reply(403);}
   // Only a visitor the browser already holds can be linked. Without this guard a signed-in
   // person who never visited as a guest would create a visitor row on their first page load.
   const visitor=verifiedGuestCookie(config.secret,request.cookies.get("carvio_guest")?.value);
   if(!visitor){outcome("no_guest_cookie");return reply(200,{linked:false,skipped:"no-guest-cookie"});}
   const geoEnabled=process.env.NEXT_PUBLIC_COUNTRY_ACTIVITY_ENABLED==="true";
   const upstream=await guestGatewayRpc(config, geoEnabled ? "carvio_collect_guest_country" : "carvio_collect_guest", {
    p_guest:visitor.id,p_action:action,p_events:[],p_ip:guestRateKey(config.secret,ip),p_test:config.isTest,p_expected:user.id,
    ...(geoEnabled ? {p_country:countryFromEdge(request.headers,process.env.VERCEL_ENV)} : {}),
   }, userToken);
   if(!upstream.ok){outcome("collector_refused");return reply(503);}
   const result=await upstream.json();
   // Echo the collector's own outcome: accepted counts stored events and says nothing about the link,
   // while rotate means the visitor row belongs to another identity or a test row and was not linked.
   const linked=!result.rotate&&!result.limited;
   outcome(linked?"linked":result.rotate?"rotate":"limited");
   const response=reply(result.limited?429:200,{linked,collector:result});
   response.cookies.set("carvio_guest",visitor.value,{httpOnly:true,secure:true,sameSite:"lax",path:"/",maxAge:60*60*24*180});
   return response;
  }catch{return reply(503);}
 }
 if(!Array.isArray(input.events)||input.events.length<1||input.events.length>10)return reply(400);
 const events:ReturnType<typeof validateGuestEvent>[]=input.events.map(validateGuestEvent);
 if(events.some((event)=>event===null))return reply(400);
 const visitor=guestCookie(config.secret,request.cookies.get("carvio_guest")?.value);
 // #191: request-level trust. Recording and the automatic test flag stay behind the flag,
 // so nothing changes in production until this is switched on deliberately.
 const trustEnabled=process.env.CARVIO_GUEST_TRUST_ENABLED==="true";
 const agentFingerprints:EgressFingerprint[]=(()=>{try{const parsed=JSON.parse(process.env.CARVIO_AGENT_EGRESS||"[]");return Array.isArray(parsed)?parsed:[];}catch{return [];}})();
 const requestAddress=(request.headers.get("x-vercel-forwarded-for")||"").split(",")[0]?.trim()||null;
 const ja4=request.headers.get("x-vercel-ja4-digest");
 const trust=classifyGuestRequest({
  userAgent:request.headers.get("user-agent"),
  acceptLanguage:request.headers.get("accept-language"),
  secFetchSite:request.headers.get("sec-fetch-site"),
  origin:request.headers.get("origin"),
  requestOrigin:new URL(request.url).origin,
  asn:request.headers.get("x-vercel-ip-as-number"),
  ja4,
  ja4RequestCount:null,
  eventCount:events.length,
  agentEgressMatch:matchesAgentEgress({userAgent:request.headers.get("user-agent"),address:requestAddress,ja4},agentFingerprints),
 });
 const requestIsTest=config.isTest||(trustEnabled&&trust.isTest);
 // Only a keyed rate limit bucket derived from the platform address leaves this handler.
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
   p_guest:visitor.id,p_action:"events",p_events:readyEvents,p_ip:guestRateKey(config.secret,ip),p_test:requestIsTest,p_expected:null,
   ...(geoEnabled ? {p_country:countryFromEdge(request.headers,process.env.VERCEL_ENV)} : {}),
  });
  if(!upstream.ok)return reply(503);
  const result=await upstream.json();if(result.limited)return reply(429);
  if(result.rotate)return reply(409);
  if(trustEnabled){
   try{
    await guestGatewayRpc(config,"carvio_record_guest_trust",{
     p_request:crypto.randomUUID(),p_guest:visitor.id,p_verdict:trust.verdict,p_score:trust.score,
     p_signals:trust.signals,p_ja4:ja4,p_ip:ip,p_event_count:events.length,
     p_country:geoEnabled?countryFromEdge(request.headers,process.env.VERCEL_ENV):null,p_test:requestIsTest,
    });
   }catch{/* Classification is diagnostic; it never blocks ingestion. */}
  }
  const response=reply(200,{accepted:true});
  response.cookies.set("carvio_guest",visitor.value,{httpOnly:true,secure:true,sameSite:"lax",path:"/",maxAge:60*60*24*180});
  return response;
 }catch{return reply(503);}
}
