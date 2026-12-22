"use client";

import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { createAnalyticsDelivery, safeAnalyticsStorage } from "@/lib/analytics-delivery";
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
    const delivery = createAnalyticsDelivery({
      id: () => crypto.randomUUID(),
      // Stable row IDs make retries idempotent even if the original acknowledgement was lost.
      send: (rows) => supabase.from("product_events").upsert(rows, { onConflict: "id", ignoreDuplicates: true }),
      acknowledged: (rows) => {
        if (process.env.NEXT_PUBLIC_COUNTRY_ACTIVITY_ENABLED === "true" && navigator.doNotTrack !== "1") {
          const ids = rows.filter(countryEvent).map(row => row.id);
          if (ids.length) {
            void fetch("/api/country-events", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ ids, owner: rows[0].user_id }),
              signal: AbortSignal.timeout(10_000),
              keepalive: true,
            }).catch(() => { /* Country delivery is optional. */ });
          }
        }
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
      const detail = (event as CustomEvent<{ eventName?: unknown; properties?: unknown }>).detail;
      if (!detail || typeof detail.eventName !== "string") return;
      enqueue(detail.eventName, detail.properties && typeof detail.properties === "object" ? detail.properties as Record<string, unknown> : {});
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
      if (changed) {
        clock = createActiveTimeClock(performance.now(), document.visibilityState === "visible" && document.hasFocus());
        acquisitionQueued = false;
        const sessionId = accountSession.id;
        enqueue("session_started", { method: "authenticated" }, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sessionId) ? sessionId : undefined);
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
