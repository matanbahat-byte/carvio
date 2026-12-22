"use client";

import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { createAnalyticsDelivery, safeAnalyticsStorage } from "@/lib/analytics-delivery";
import { validateSearchStep,type SearchStepTransport } from "@/lib/search-funnel-transport";
import { validateWorkspaceSearch,type WorkspaceSearchTransport } from "@/lib/workspace-search-transport";
import { entryTransport,type EntryTransport } from "@/lib/advanced-entry-transport";
import { browserAllowsAdvancedSearch,searchTransportProof,type SearchTransportProof } from "@/lib/search-analytics-transport";
import { countryEvent } from "@/lib/country-activity";
import { createAccountSession } from "@/lib/analytics-account-session";
import { createActiveTimeClock } from "@/lib/analytics-active-time";
import { acquisitionProperties, classifyAcquisition, parseAcquisitionState, recordAcquisitionTouch } from "@/lib/acquisition-attribution";
import {
  PRODUCT_EVENT_CHANNEL,
  activeDurationBucket,
  isInternalAnalyticsUser,
  localDateKey,
} from "@/lib/product-analytics";

const LAST_ACTIVE_DAY_KEY = "carvio.analytics-last-active-day.v1";
const ACQUISITION_RECORDED_KEY = "carvio.analytics-acquisition-recorded.v1";
const PENDING_TOUCH_KEY = "carvio.analytics-pending-touch.v2";

function makeSessionId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `session-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function ProductAnalytics() {
  const supabaseRef = useRef<ReturnType<typeof createClient>>(null);

  useEffect(() => {
    try { supabaseRef.current = createClient(); } catch { return; }
    const supabase = supabaseRef.current;
    if (!supabase || new URLSearchParams(window.location.search).get("demo") === "1") return;

    let clock = createActiveTimeClock(performance.now(), document.visibilityState === "visible" && document.hasFocus());

    let disposed = false;
    const sessionStorage = safeAnalyticsStorage(() => window.sessionStorage);
    const localStorage = safeAnalyticsStorage(() => window.localStorage);
    const accountSession = createAccountSession(sessionStorage, makeSessionId);
    const acquisitionRecorded = new Set<string>();
    let acquisitionQueued = false;
    const pendingSearchProofs=new Map<string,SearchTransportProof>();
    const pendingWorkspaceSearches=new Map<string,WorkspaceSearchTransport>();
    const pendingEntries=new Map<string,EntryTransport>();
    const pendingSteps=new Map<string,SearchStepTransport>();
    let advancedDelivery:Promise<unknown>=Promise.resolve();
    let advancedOwnerEpoch=0;
    const delivery = createAnalyticsDelivery({
      id: () => crypto.randomUUID(),
      // Stable row IDs make retries idempotent even if the original acknowledgement was lost.
      send: (rows) => supabase.from("product_events").upsert(rows, { onConflict: "id", ignoreDuplicates: true }),
      acknowledged: (rows) => {
        const countryEnabled=process.env.NEXT_PUBLIC_COUNTRY_ACTIVITY_ENABLED==="true";
        const optionalPrivacy=browserAllowsAdvancedSearch(navigator);
        const eligible=optionalPrivacy&&countryEnabled?rows.filter(row=>countryEvent(row)||
          (process.env.NEXT_PUBLIC_CARVIO_ADVANCED_SEARCH_ANALYTICS_ENABLED==="true"&&(row.event_name==="session_heartbeat"||pendingSteps.has(row.id)))):[];
        const pending:string[]=[];
        const sendCountry=(ids:string[],proof?:SearchTransportProof,entry?:EntryTransport,workspace?:WorkspaceSearchTransport,step?:SearchStepTransport)=>{
          const epoch=advancedOwnerEpoch;
          const send=()=>disposed||epoch!==advancedOwnerEpoch?Promise.resolve():fetch("/api/country-events", {
            method: "POST",headers: { "Content-Type": "application/json" },
            body:JSON.stringify({ids,owner:rows[0].user_id,...(proof?{searchProof:proof}:{}),...(entry?{entry}:{}),...(workspace?{workspaceSearch:workspace}:{}),...(step?{searchStep:step}:{})}),
            signal:AbortSignal.timeout(10_000),keepalive:true,
          }).catch(()=>{ /* Country reporting never blocks product delivery. */ });
          if(proof||entry||workspace||step) advancedDelivery=advancedDelivery.then(send);
          else void send();
        };
        for(const row of eligible) {
          const proof=pendingSearchProofs.get(row.id);
          const entry=pendingEntries.get(row.id);
          const workspace=pendingWorkspaceSearches.get(row.id);
          const step=pendingSteps.get(row.id);
          if(proof||entry||workspace||step) sendCountry([row.id],proof,entry,workspace,step);
          else pending.push(row.id);
        }
        if(pending.length) sendCountry(pending);
        for(const row of rows) {pendingSearchProofs.delete(row.id);pendingEntries.delete(row.id);pendingWorkspaceSearches.delete(row.id);pendingSteps.delete(row.id);}
        if (!rows.some((event) => event.event_name === "acquisition_attributed")) return;
        acquisitionRecorded.add(rows[0].user_id);
        localStorage.set(`${ACQUISITION_RECORDED_KEY}:${rows[0].user_id}`, "1");
        sessionStorage.remove(PENDING_TOUCH_KEY);
        acquisitionQueued = false;
      },
    });
    const enqueue = (eventName: string, properties: Record<string, unknown> = {}, eventId?: string) => {
      if (!disposed) delivery.enqueue(eventName, { ...properties, sessionId: accountSession.id }, eventId);
    };
    const flush = () => delivery.flush();

    const recordHeartbeat = () => {
      const activeSeconds = clock.takeHeartbeat(performance.now());
      if (activeSeconds === null) { void flush(); return; }
      enqueue("session_heartbeat", {
        activeSeconds,
        durationBucket: activeDurationBucket(activeSeconds),
      });
      void flush();
    };

    const onProductEvent = (event: Event) => {
      const detail = (event as CustomEvent<{ eventName?: unknown; properties?: unknown; searchProof?:unknown;workspaceSearch?:unknown;searchStep?:unknown }>).detail;
      if (!detail || typeof detail.eventName !== "string") return;
      const proof=detail.eventName==="search_submitted"&&process.env.NEXT_PUBLIC_CARVIO_ADVANCED_SEARCH_ANALYTICS_ENABLED==="true"&&browserAllowsAdvancedSearch(navigator)?searchTransportProof(detail.searchProof):null;
      if(proof){
        if(pendingSearchProofs.size>=100) pendingSearchProofs.delete(pendingSearchProofs.keys().next().value!);
        pendingSearchProofs.set(proof.eventId,proof);
      }
      const workspace=!proof&&detail.eventName==="search_submitted"&&process.env.NEXT_PUBLIC_CARVIO_ADVANCED_SEARCH_ANALYTICS_ENABLED==="true"&&browserAllowsAdvancedSearch(navigator)?validateWorkspaceSearch(detail.workspaceSearch):null;
      if(workspace){if(pendingWorkspaceSearches.size>=100)pendingWorkspaceSearches.delete(pendingWorkspaceSearches.keys().next().value!);pendingWorkspaceSearches.set(workspace.eventId,workspace);}
      const step=process.env.NEXT_PUBLIC_CARVIO_ADVANCED_SEARCH_ANALYTICS_ENABLED==="true"&&browserAllowsAdvancedSearch(navigator)?validateSearchStep(detail.searchStep):null;
      if(step){if(pendingSteps.size>=100)pendingSteps.delete(pendingSteps.keys().next().value!);pendingSteps.set(step.eventId,step);}
      enqueue(detail.eventName, detail.properties && typeof detail.properties === "object" ? detail.properties as Record<string, unknown> : {},proof?.eventId??workspace?.eventId??step?.eventId);
      // Retention actions are relatively rare and should not wait for five
      // more events or a heartbeat that may never happen if the tab closes.
      void flush();
    };

    const updateActive = () => {
      clock.setActive(performance.now(), document.visibilityState === "visible" && document.hasFocus());
      if (document.visibilityState === "hidden" || !document.hasFocus()) recordHeartbeat();
    };
    const onInteraction = () => clock.interact(performance.now());
    const activityEvents = ["pointerdown", "keydown", "scroll", "touchstart"] as const;

    window.addEventListener(PRODUCT_EVENT_CHANNEL, onProductEvent);
    document.addEventListener("visibilitychange", updateActive);
    window.addEventListener("focus", updateActive);
    window.addEventListener("blur", updateActive);
    for (const name of activityEvents) window.addEventListener(name, onInteraction, { passive: true });

    const heartbeatTimer = window.setInterval(recordHeartbeat, 60_000);

    // Only categorical evidence stays in the current tab. This is not an auth
    // credential and must never be used as proof of account ownership.
    const captureAcquisition = navigator.doNotTrack !== "1" && !/bot|crawler|spider|slurp|headlesschrome/i.test(navigator.userAgent);
    const now = Date.now();
    const previousTouch = parseAcquisitionState(sessionStorage.get(PENDING_TOUCH_KEY), now);
    const params = new URLSearchParams(window.location.search);
    const fromAuth = params.get("cloud") === "connected" || params.has("auth");
    const currentTouch = classifyAcquisition({
      search: window.location.search, referrer: document.referrer, origin: window.location.origin,
      pathname: window.location.pathname, userAgent: navigator.userAgent,
    });
    const touch = !captureAcquisition ? null : fromAuth
      ? previousTouch
      : recordAcquisitionTouch(previousTouch, currentTouch, now);
    if (touch) sessionStorage.set(PENDING_TOUCH_KEY, JSON.stringify(touch));
    else sessionStorage.remove(PENDING_TOUCH_KEY);
    let activeTouch = touch;
    const recordAcquisitionIfNeeded = (userId: string) => {
      if (!activeTouch || acquisitionQueued) return;
      if (!acquisitionRecorded.has(userId) && !localStorage.get(`${ACQUISITION_RECORDED_KEY}:${userId}`)) {
        acquisitionQueued = true;
        enqueue("acquisition_attributed", acquisitionProperties(activeTouch), userId);
      }
      // Never reassign this landing to another account on a shared tab.
      activeTouch = null;
      sessionStorage.remove(PENDING_TOUCH_KEY);
    };

    let authRevision = 0;
    const applySession = (userId: string | null, email?: string | null) => {
      if (disposed) return;
      // Internal dev/QA accounts never record product events.
      if (userId && isInternalAnalyticsUser(email)) { activeTouch = null; sessionStorage.remove(PENDING_TOUCH_KEY); applySession(null, null); return; }
      const changed = delivery.setOwner(userId);
      accountSession.setOwner(userId);
      if (!userId) { acquisitionQueued = false; return; }
      if(changed) {advancedOwnerEpoch++;pendingSearchProofs.clear();pendingEntries.clear();pendingWorkspaceSearches.clear();pendingSteps.clear();}
      if (changed) {
        clock = createActiveTimeClock(performance.now(), document.visibilityState === "visible" && document.hasFocus());
        acquisitionQueued = false;
        const sessionId = accountSession.id;
        const eventId=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sessionId)?sessionId:undefined;
        if(eventId&&process.env.NEXT_PUBLIC_CARVIO_ADVANCED_SEARCH_ANALYTICS_ENABLED==="true"&&browserAllowsAdvancedSearch(navigator)){
          pendingEntries.set(eventId,entryTransport({search:location.search,pathname:location.pathname,referrer:document.referrer,origin:location.origin,userAgent:navigator.userAgent,isAuthContinuation:fromAuth}));
        }
        enqueue("session_started", { method: "authenticated" },eventId);
        const today = localDateKey();
        const key = `${LAST_ACTIVE_DAY_KEY}:${userId}`;
        const priorDay = localStorage.get(key);
        if (priorDay && priorDay !== today) enqueue("return_visit", { method: "new_day" });
        localStorage.set(key, today);
      }
      recordAcquisitionIfNeeded(userId);
      queueMicrotask(() => { if (!disposed) void flush(); });
    };
    const initialRevision = authRevision;
    void supabase.auth.getSession().then(({ data }) => {
      if (authRevision === initialRevision) applySession(data.session?.user.id || null, data.session?.user.email);
    }).catch(() => { /* Missing analytics auth must never affect the product. */ });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      authRevision++;
      applySession(session?.user.id || null, session?.user.email);
    });

    return () => {
      recordHeartbeat();
      disposed = true;
      delivery.setOwner(null);
      window.clearInterval(heartbeatTimer);
      window.removeEventListener(PRODUCT_EVENT_CHANNEL, onProductEvent);
      document.removeEventListener("visibilitychange", updateActive);
      window.removeEventListener("focus", updateActive);
      window.removeEventListener("blur", updateActive);
      for (const name of activityEvents) window.removeEventListener(name, onInteraction);
      authListener.subscription.unsubscribe();
    };
  }, []);

  return null;
}
