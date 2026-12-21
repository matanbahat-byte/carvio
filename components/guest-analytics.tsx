"use client";
import {useEffect} from "react";
import {createClient} from "@/lib/supabase/client";
import {createGuestDelivery} from "@/lib/guest-delivery";
import {guestAttribution,PRODUCT_EVENT_CHANNEL} from "@/lib/product-analytics";
export function GuestAnalytics(){
 useEffect(()=>{
  if(process.env.NEXT_PUBLIC_GUEST_ANALYTICS_ENABLED!=="true"||new URLSearchParams(location.search).get("demo")==="1"||(navigator.doNotTrack==="1"||(navigator as Navigator & {globalPrivacyControl?:boolean}).globalPrivacyControl===true))return;
  let disposed=false;let ready=false;let mode:"pending"|"guest"|"signed"="pending";let attempts=0;let timer:ReturnType<typeof setTimeout>|undefined;
  let supabase;try{supabase=createClient();}catch{return;}
  let storage:Storage;try{storage=window.sessionStorage;storage.getItem("carvio.guest-pending.v1");}catch{return;}
  // Do not treat an internal page transition as an inbound referral.
  let referrer=document.referrer;
  try{if(new URL(referrer).origin===location.origin)referrer="";}catch{}
  const channel=guestAttribution(location.search,referrer);
  const delivery=createGuestDelivery({storage,id:()=>crypto.randomUUID(),send:async(events)=>{
   const response=await fetch("/api/guest-events",{method:"POST",credentials:"same-origin",referrerPolicy:"no-referrer",headers:{"Content-Type":"application/json"},body:JSON.stringify({events,channel}),keepalive:true});
   if(response.ok)return "accepted";
   return [400,403,404,415].includes(response.status)?"disabled":"retry";
  }});
  const schedule=()=>{if(disposed||!ready||timer||attempts>=3)return;timer=setTimeout(async()=>{timer=undefined;attempts++;await delivery.flush();if(delivery.count())schedule();},attempts?1000:100);};
  const onEvent=(event:Event)=>{
   if(disposed||mode==="signed")return;const detail=(event as CustomEvent).detail;if(typeof detail?.eventName!=="string")return;
   const properties={...detail.properties};
   if(typeof properties.sourceType==="string"){properties.sourceType=properties.sourceType.toLowerCase();if(properties.sourceType==="careers")properties.sourceType="company-careers";}
   delivery.enqueue(detail.eventName,properties);attempts=0;schedule();
  };
  const pagehide=()=>{if(ready)void delivery.flush();};
  window.addEventListener(PRODUCT_EVENT_CHANNEL,onEvent);window.addEventListener("pagehide",pagehide);
  let authRevision=0;
  const apply=(signedIn:boolean)=>{
   if(disposed)return;mode=signedIn?"signed":"guest";ready=!signedIn;delivery.setEnabled(ready,signedIn);if(ready){delivery.enqueue("guest_visit");schedule();}
  };
  const initial=authRevision;
  if(supabase){
   void supabase.auth.getSession().then(({data,error})=>{if(authRevision===initial&&!error)apply(Boolean(data.session));}).catch(()=>{});
  }else apply(false);
  const listener=supabase?.auth.onAuthStateChange((_event,session)=>{authRevision++;apply(Boolean(session));});
  return ()=>{disposed=true;if(timer)clearTimeout(timer);window.removeEventListener(PRODUCT_EVENT_CHANNEL,onEvent);window.removeEventListener("pagehide",pagehide);listener?.data.subscription.unsubscribe();};
 },[]);
 return null;
}
