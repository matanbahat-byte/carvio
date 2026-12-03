import {NextRequest,NextResponse} from "next/server";
import {validateGuestEvent} from "@/lib/guest-analytics";
import {guestCookie,guestRateKey} from "@/lib/guest-cookie";
export const runtime="nodejs";
export const dynamic="force-dynamic";
function configuration(){
 if(process.env.VERCEL_ENV!=="preview"&&process.env.VERCEL_ENV!=="production")return null;
 const url=process.env.CARVIO_GUEST_SUPABASE_URL,key=process.env.CARVIO_GUEST_SUPABASE_ANON_KEY,secret=process.env.CARVIO_GUEST_GATEWAY_KEY;
 if(!url||!key||!secret||secret.length<40)return null;
 try{const parsed=new URL(url);if(parsed.protocol!=="https:"||!parsed.hostname.endsWith(".supabase.co")||parsed.username||parsed.password)return null;}catch{return null;}
 return {url,key,secret};
}
function reply(status:number,data:Record<string,unknown>={}){
 return NextResponse.json(data,{status,headers:{"Cache-Control":"no-store"}});
}
export async function POST(request:NextRequest){
 const config=configuration();if(!config)return reply(404);
 if(request.headers.get("origin")!==new URL(request.url).origin)return reply(403);
 if(request.headers.get("sec-fetch-site")==="cross-site")return reply(403);
 if(!request.headers.get("content-type")?.startsWith("application/json"))return reply(415);
 if(Number(request.headers.get("content-length"))>8192)return reply(413);
 if(/bot|crawler|spider|slurp|headlesschrome/i.test(request.headers.get("user-agent")||""))return new NextResponse(null,{status:204});
 const reader=request.body?.getReader();if(!reader)return reply(400);
 let size=0;const chunks:Uint8Array[]=[];
 while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>8192){await reader.cancel();return reply(413);}chunks.push(value);}
 let events;
 try{const input=JSON.parse(Buffer.concat(chunks).toString("utf8"));if(!Array.isArray(input.events)||input.events.length<1||input.events.length>10)return reply(400);events=input.events.map(validateGuestEvent);if(events.some((e:unknown)=>e===null))return reply(400);}catch{return reply(400);}
 const visitor=guestCookie(config.secret,request.cookies.get("carvio_guest")?.value);
 // Use only the platform-supplied address. Raw addresses never leave this handler.
 const ip=request.headers.get("x-vercel-forwarded-for")||"unknown";
 try{
  const upstream=await fetch(config.url+"/rest/v1/rpc/carvio_collect_guest",{method:"POST",headers:{apikey:config.key,Authorization:"Bearer "+config.key,"Content-Type":"application/json"},body:JSON.stringify({p_key:config.secret,p_guest:visitor.id,p_action:"events",p_events:events,p_ip:guestRateKey(config.secret,ip),p_test:process.env.VERCEL_ENV!=="production",p_expected:null}),signal:AbortSignal.timeout(8000),cache:"no-store"});
  if(!upstream.ok)return reply(503);
  const result=await upstream.json();if(result.limited)return reply(429);
  if(result.rotate)return reply(409);
  const response=reply(200,{accepted:true});
  response.cookies.set("carvio_guest",visitor.value,{httpOnly:true,secure:true,sameSite:"lax",path:"/",maxAge:60*60*24*180});
  return response;
 }catch{return reply(503);}
}
