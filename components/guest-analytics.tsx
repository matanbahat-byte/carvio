"use client";
import {useEffect} from "react";
import {createClient} from "@/lib/supabase/client";
import {createGuestDelivery} from "@/lib/guest-delivery";
import {createActiveTimeClock} from "@/lib/analytics-active-time";
import {validateActiveTimeTransport} from "@/lib/analytics-session-heartbeat";
import {israelMetricDay} from "@/lib/advanced-retention-funnel";
import {validateSearchStep} from "@/lib/search-funnel-transport";
import {validateWorkspaceSearch} from "@/lib/workspace-search-transport";
import {entryTransport} from "@/lib/advanced-entry-transport";
import {browserAllowsAdvancedSearch,searchTransportProof} from "@/lib/search-analytics-transport";
import {ANALYTICS_FLUSH_CHANNEL,PRODUCT_EVENT_CHANNEL} from "@/lib/product-analytics";
import {GUEST_IDENTIFY_KEY,guestIdentifyDelayMs,guestIdentifyOutcome,readGuestIdentifyBudget,recordGuestIdentifyAttempt,shouldRetryGuestIdentify,type GuestIdentifyBudget,type GuestIdentifyOutcome} from "@/lib/guest-identify-retry";
export function GuestAnalytics(){
 useEffect(()=>{
  if(process.env.NEXT_PUBLIC_GUEST_ANALYTICS_ENABLED!=="true"||new URLSearchParams(location.search).get("demo")==="1"||navigator.doNotTrack==="1")return;
  let disposed=false;let ready=false;let mode:"pending"|"guest"|"signed"="pending";let attempts=0;let timer:ReturnType<typeof setTimeout>|undefined;
  let supabase;try{supabase=createClient();}catch{return;}
  let storage:Storage;try{storage=window.sessionStorage;storage.getItem("carvio.guest-pending.v1");}catch{return;}
  const delivery=createGuestDelivery({storage,id:()=>crypto.randomUUID(),send:async(events)=>{
   const response=await fetch("/api/guest-events",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({events}),keepalive:true});
   if(response.ok)return "accepted";
   return [400,403,404,415].includes(response.status)?"disabled":"retry";
  }});
  const schedule=()=>{if(disposed||!ready||timer||attempts>=3)return;timer=setTimeout(async()=>{timer=undefined;attempts++;await delivery.flush();if(delivery.count())schedule();},attempts?1000:100);};
  const onEvent=(event:Event)=>{
   if(disposed||mode==="signed")return;const detail=(event as CustomEvent).detail;if(typeof detail?.eventName!=="string")return;
   const properties={...detail.properties};
   if(typeof properties.sourceType==="string"){properties.sourceType=properties.sourceType.toLowerCase();if(properties.sourceType==="careers")properties.sourceType="company-careers";}
   const candidate=process.env.NEXT_PUBLIC_CARVIO_ADVANCED_SEARCH_ANALYTICS_ENABLED==="true"&&browserAllowsAdvancedSearch(navigator)?searchTransportProof(detail.searchProof):null;
   const workspace=!candidate&&detail.eventName==="search_submitted"&&process.env.NEXT_PUBLIC_CARVIO_ADVANCED_SEARCH_ANALYTICS_ENABLED==="true"&&browserAllowsAdvancedSearch(navigator)?validateWorkspaceSearch(detail.workspaceSearch):null;
   if(candidate && detail.eventName==="search_submitted") properties.searchProof=candidate;
   if(workspace)properties.workspaceSearch=workspace;
   const step=process.env.NEXT_PUBLIC_CARVIO_ADVANCED_SEARCH_ANALYTICS_ENABLED==="true"&&browserAllowsAdvancedSearch(navigator)?validateSearchStep(detail.searchStep):null;
   if(step){properties.searchStep=step;delete properties.method;}
   delivery.enqueue(detail.eventName,properties,detail.eventName==="search_submitted"?(candidate?.eventId||workspace?.eventId):step?.eventId);attempts=0;schedule();
  };
  const pagehide=()=>{if(ready){recordActive();void delivery.flush();}};
  // A sign-in intent is emitted right before a full-page redirect to the identity provider, so the
  // caller asks for the flush and waits for it instead of relying on the pagehide best effort.
  const onFlush=(event:Event)=>{
   const done=(event as CustomEvent).detail?.resolve as (()=>void)|undefined;
   void (async()=>{try{if(ready)recordActive();await delivery.flush();}catch{}finally{done?.();}})();
  };
  window.addEventListener(PRODUCT_EVENT_CHANNEL,onEvent);window.addEventListener("pagehide",pagehide);window.addEventListener(ANALYTICS_FLUSH_CHANNEL,onFlush);
  const advancedEntry=process.env.NEXT_PUBLIC_CARVIO_ADVANCED_SEARCH_ANALYTICS_ENABLED==="true"&&browserAllowsAdvancedSearch(navigator)?entryTransport({
   search:location.search,pathname:location.pathname,referrer:document.referrer,origin:location.origin,userAgent:navigator.userAgent,
   isAuthContinuation:new URLSearchParams(location.search).get("cloud")==="connected"||new URLSearchParams(location.search).has("auth"),
  }):null;
  const activeKey="carvio.guest-activity.v1";
  let baseSeconds=0,activeSession:string|null=null;
  let activeDay="",clock:createClock|null=null;
  type createClock=ReturnType<typeof createActiveTimeClock>;
  const isActive=()=>document.visibilityState==="visible"&&document.hasFocus();
  const readActivity=()=>{
   const now=Date.now(),day=israelMetricDay(new Date(now));
   let saved:unknown=null;
   try{const raw=storage.getItem(activeKey);if(raw&&raw.length<180)saved=JSON.parse(raw);}catch{}
   const data=saved&&typeof saved==="object"?saved as Record<string,unknown>:null;
   const eligible=data&&data.day===day&&typeof data.at==="number"&&data.at<=now&&now-data.at<30*60*1000;
   const sample=eligible?validateActiveTimeTransport({sessionId:data?.sessionId,activeSeconds:Math.max(1,Number(data?.activeSeconds))}):null;
   activeSession=sample?.sessionId||crypto.randomUUID();activeDay=day;
   baseSeconds=sample&&typeof data?.activeSeconds==="number"?data.activeSeconds:0;
   clock=createActiveTimeClock(performance.now(),isActive());
   try{storage.setItem(activeKey,JSON.stringify({sessionId:activeSession,activeSeconds:baseSeconds,at:now,day}));}catch{}
  };
  const recordActive=()=>{
   if(!ready||!activeSession||!clock||!browserAllowsAdvancedSearch(navigator))return;
   const now=Date.now(),day=israelMetricDay(new Date(now));
   if(day!==activeDay){readActivity();delivery.enqueue("guest_visit",advancedEntry?{entry:advancedEntry}:{},activeSession||undefined);schedule();return;}
   const local=clock.takeHeartbeat(performance.now());if(local===null)return;
   const activeSeconds=Math.min(86400,baseSeconds+local);
   const heartbeat=validateActiveTimeTransport({sessionId:activeSession,activeSeconds});if(!heartbeat)return;
   try{storage.setItem(activeKey,JSON.stringify({...heartbeat,at:now,day}));}catch{}
   delivery.enqueue("guest_activity_heartbeat",{heartbeat});attempts=0;schedule();
  };
  const activeChange=()=>{if(clock)clock.setActive(performance.now(),isActive());if(!isActive())recordActive();};
  const activeInput=()=>clock?.interact(performance.now());
  const interactions=["pointerdown","keydown","scroll","touchstart"] as const;
  const activeTimer=advancedEntry?window.setInterval(recordActive,60_000):null;
  if(advancedEntry){
   document.addEventListener("visibilitychange",activeChange);window.addEventListener("focus",activeChange);window.addEventListener("blur",activeChange);
   for(const type of interactions)window.addEventListener(type,activeInput,{passive:true});
  }
  let authRevision=0;
  let identifyTimer:ReturnType<typeof setTimeout>|undefined;
  const identify=()=>{
   // Send what is still pending first, then ask the server to link this visitor to the account that
   // just signed in. Best effort: a failure never blocks sign-in, and pending events are discarded
   // afterwards exactly as they are today.
   if(process.env.NEXT_PUBLIC_GUEST_IDENTIFY_ENABLED!=="true")return false;
   // A call that lands before the session or the visitor cookie is ready is lost for good, and the
   // signup keeps no channel. The budget lets the next signed-in loads try again, and stops as soon
   // as the server answers definitively.
   let budget:GuestIdentifyBudget;
   try{budget=readGuestIdentifyBudget(window.localStorage);}catch{budget={attempts:0,at:0,done:false};}
   if(!shouldRetryGuestIdentify(budget))return false;
   void (async()=>{
    try{await delivery.flush();}catch{}
    let outcome:GuestIdentifyOutcome="retry";
    try{
     const response=await fetch("/api/guest-events",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"identify"}),keepalive:true});
     outcome=guestIdentifyOutcome({ok:response.ok,status:response.status,body:await response.json().catch(()=>null)});
    }catch{outcome="retry";}
    let next:GuestIdentifyBudget;
    try{
     next=recordGuestIdentifyAttempt(budget,outcome);
     window.localStorage.setItem(GUEST_IDENTIFY_KEY,JSON.stringify(next));
    }catch{next=recordGuestIdentifyAttempt(budget,"final");}
    if(outcome==="retry"&&shouldRetryGuestIdentify(next)&&!disposed)identifyTimer=setTimeout(()=>{identifyTimer=undefined;identify();},guestIdentifyDelayMs(next.attempts));
    else delivery.setEnabled(false,true);
   })();
   return true;
  };
  // One row per visitor per UTC day, written by the server, so a returning signed-in account is
  // countable in the days after signup. Fired only when this load is not the sign-in itself: the
  // linking call already writes the completion row.
  const signedVisit=()=>{
   if(process.env.NEXT_PUBLIC_GUEST_IDENTIFY_ENABLED!=="true"||process.env.NEXT_PUBLIC_CARVIO_SIGNED_VISIT_ENABLED!=="true")return;
   void fetch("/api/guest-events",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"signed_visit"}),keepalive:true}).catch(()=>{});
  };
  const apply=(signedIn:boolean)=>{
   if(disposed)return;const entering=mode!=="guest";
   // A full-page return from the auth callback (Google OAuth or an email link) mounts already
   // signed in with mode still "pending", so a guest-to-signed transition never happens; link
   // on that first signed-in mount too. The route ignores the call when no guest cookie exists.
   const linking=signedIn&&(mode==="guest"||mode==="pending")&&identify();
   // A browser that signed in elsewhere comes back with no guest cookie at all, and a call that ran
   // before the cookie was readable has already failed. Both are retried here, on the first signed-in
   // loads only, until the budget runs out.
   if(signedIn&&!linking)identify();
   mode=signedIn?"signed":"guest";ready=!signedIn;delivery.setEnabled(ready,signedIn&&!linking);
   if(ready&&entering){
    if(advancedEntry)try{readActivity();}catch{clock=null;activeSession=null;}
    delivery.enqueue("guest_visit",advancedEntry?{entry:advancedEntry}:{},activeSession||undefined);schedule();
   } else if(signedIn){clock=null;activeSession=null;try{storage.removeItem(activeKey);}catch{}if(!linking)signedVisit();}

  };
  const initial=authRevision;
  if(supabase){
   void supabase.auth.getSession().then(({data,error})=>{if(authRevision===initial&&!error)apply(Boolean(data.session));}).catch(()=>{});
  }else apply(false);
  const listener=supabase?.auth.onAuthStateChange((_event,session)=>{authRevision++;apply(Boolean(session));});
  return ()=>{disposed=true;if(timer)clearTimeout(timer);if(identifyTimer)clearTimeout(identifyTimer);window.removeEventListener(PRODUCT_EVENT_CHANNEL,onEvent);window.removeEventListener("pagehide",pagehide);window.removeEventListener(ANALYTICS_FLUSH_CHANNEL,onFlush);listener?.data.subscription.unsubscribe();
   if(activeTimer!==null)window.clearInterval(activeTimer);
   document.removeEventListener("visibilitychange",activeChange);window.removeEventListener("focus",activeChange);window.removeEventListener("blur",activeChange);
   for(const type of interactions)window.removeEventListener(type,activeInput);
  };
 },[]);
 return null;
}
