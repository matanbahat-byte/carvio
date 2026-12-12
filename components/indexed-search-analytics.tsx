"use client";

import {useEffect} from "react";
import {emitProductEvent} from "@/lib/product-analytics";
import {consumeIndexedSearchAttempt, INDEXED_SEARCH_ATTEMPT, INDEXED_SEARCH_FORM, isUnchangedIndexedSearchResubmission, storeIndexedSearchAttempt} from "@/lib/indexed-search-analytics";

/** Mount on the dedicated index search route only. Leave disabled without an isolated gateway. */
export function IndexedSearchAnalytics({total, enabled}: {total: number; enabled: boolean}) {
  useEffect(() => {
    if (!enabled || navigator.doNotTrack === "1" || (navigator as Navigator & {globalPrivacyControl?: boolean}).globalPrivacyControl === true) return;
    const link = new URL(location.href);
    if (link.pathname !== "/israel-jobs" || link.searchParams.get("demo") === "1") return;
    let storage: Storage;
    try { storage = window.sessionStorage; } catch { return; }
    const timer = window.setTimeout(() => {
      const hash = new URLSearchParams(link.hash.slice(1));
      const token = hash.get(INDEXED_SEARCH_ATTEMPT);
      if (!token) return;
      try {
        const event = consumeIndexedSearchAttempt(storage, token, total, Date.now());
        hash.delete(INDEXED_SEARCH_ATTEMPT);
        window.history.replaceState(window.history.state, "", link.pathname + link.search + (hash.size ? `#${hash}` : ""));
        if (event) emitProductEvent(event.eventName, event.properties);
      } catch { /* Never interfere with navigation if analytics or storage is blocked. */ }
    }, 0);
    const submit = (event: SubmitEvent) => {
      const form = event.target;
      if (!event.isTrusted || event.defaultPrevented || !(form instanceof HTMLFormElement) || !form.matches(INDEXED_SEARCH_FORM)) return;
      if (form.method.toLowerCase() !== "get" || (form.target && form.target !== "_self") || event.submitter?.hasAttribute("formtarget") || event.submitter?.hasAttribute("formaction")) return;
      try {
        const role = new FormData(form).get("q");
        const action = new URL(form.action, location.href);
        if (typeof role !== "string" || action.origin !== location.origin || action.pathname !== link.pathname || action.hash) return;
        // An unchanged re-submission stays a same-document navigation: no new response renders, so arm nothing.
        if (isUnchangedIndexedSearchResubmission(action.href, Array.from(new FormData(form).entries()) as [string, string][], location.href)) return;
        const id = crypto.randomUUID();
        if (!storeIndexedSearchAttempt(storage, role, id, Date.now())) return;
        // Fragments are not sent in the navigation request. Do not put the marker in the query string.
        const previous = form.getAttribute("action");
        action.hash = new URLSearchParams({[INDEXED_SEARCH_ATTEMPT]: id}).toString();
        form.action = action.href;
        window.setTimeout(() => previous === null ? form.removeAttribute("action") : form.setAttribute("action", previous), 0);
      } catch { /* Search submits even if measurement cannot run. */ }
    };
    window.addEventListener("submit", submit);
    return () => { window.clearTimeout(timer); window.removeEventListener("submit", submit); };
  }, [enabled,total]);
  return null;
}
