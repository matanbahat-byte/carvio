"use client";
import { useEffect } from "react";
import { PRODUCT_EVENT_CHANNEL } from "@/lib/product-analytics";
import { classifyAcquisition, parseAcquisitionState, recordAcquisitionTouch } from "@/lib/acquisition-attribution";
import { WHATSAPP_CHANNEL_LINK } from "@/lib/whatsapp-channel-copy";

// No Google tag on account pages. Only accept categorical attribution and fixed events.
export function GaEvents() {
  useEffect(() => {
    const id = process.env.NEXT_PUBLIC_GA4_ID;
    if (!id || !/^G-[A-Z0-9]+$/.test(id) || navigator.doNotTrack === "1" ||
      new URLSearchParams(location.search).has("demo") || !/^\/(?:find|israel-jobs(?:\/[a-z-]+)?)?$/.test(location.pathname)) return;
    const key = "carvio.ga.source.v1";
    const now = Date.now();
    const current = classifyAcquisition({search:location.search,referrer:document.referrer,origin:location.origin,pathname:location.pathname,userAgent:navigator.userAgent});
    let state = recordAcquisitionTouch(null,current,now);
    try {
      const previous = parseAcquisitionState(sessionStorage.getItem(key),now);
      state = previous && new URLSearchParams(location.search).has("cloud") ? previous : recordAcquisitionTouch(previous,current,now);
      sessionStorage.setItem(key,JSON.stringify(state));
    } catch { /* storage denied */ }
    const host = window as Window & {dataLayer?: unknown[]};
    const queue = host.dataLayer ??= [];
    function tag(...args:unknown[]) {
      // gtag consumes an Arguments object.
      void args;
      // eslint-disable-next-line prefer-rest-params -- gtag queues an Arguments object
      queue.push(arguments);
    }
    const page = {page_location:location.origin+location.pathname,page_referrer:"",page_title:"CARVIO"};
    if (!document.getElementById("carvio-ga")) {
      tag("js",new Date());
      tag("config",id,{...page,send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false});
      const script=document.createElement("script");
      script.id="carvio-ga";script.async=true;script.referrerPolicy="no-referrer";
      script.src="https://www.googletagmanager.com/gtag/js?id="+id;
      document.head.append(script);
      tag("event","page_view",{...page,campaign_source:state.first.source});
    }
    const send=(name:string)=>tag("event",name,{...page,campaign_source:state.first.source,first_source:state.first.source,last_source:state.last.source});
    function event(e:Event) {
      const d=(e as CustomEvent).detail;
      if(d?.eventName==="search_submitted") send("search");
      if(d?.eventName==="application_created") send("application_created");
      if(d?.eventName==="job_alert_consent_saved" && d.properties?.status==="success") send("job_radar_enabled");
      if(d?.eventName==="signup_completed") send("sign_up");
    }
    function click(e:MouseEvent) {
      const a=e.target instanceof Element && e.target.closest("a");
      if(a && a.href.split("?")[0]===WHATSAPP_CHANNEL_LINK) send("whatsapp_click");
    }
    window.addEventListener(PRODUCT_EVENT_CHANNEL,event);
    document.addEventListener("click",click,true);
    return ()=>{window.removeEventListener(PRODUCT_EVENT_CHANNEL,event);document.removeEventListener("click",click,true);};
  },[]);
  return null;
}
