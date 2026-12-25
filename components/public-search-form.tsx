"use client";

import { useEffect, useRef, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { publicSearchHandoffProfile } from "@/lib/job-search";
import { LOCAL_WORKSPACE_OWNER_KEY } from "@/lib/workspace-access";
import { browserAllowsAdvancedSearch } from "@/lib/search-analytics-transport";
import { emitProductEvent } from "@/lib/product-analytics";
import { PUBLIC_SEARCH_RECEIPT, publicSearchReceipt, type PublicSearchSurface } from "@/lib/public-search-measurement";

function subscribeToSearch(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}
function savedSearchSnapshot() {
  try {
    // The public page cannot verify the owner of a signed-in workspace.
    return localStorage.getItem(LOCAL_WORKSPACE_OWNER_KEY) ? null : localStorage.getItem("carvio.search-profile.v1");
  } catch { return null; }
}

export function PublicSearchForm({ children, className, countries, cities, hasExplicitSearch, resumeLabel, surface = "find", resumeBelow = false }: {
  children: ReactNode; className: string; countries: Record<string, string>; cities: Record<string, string>; hasExplicitSearch: boolean; resumeLabel: string; surface?: PublicSearchSurface; resumeBelow?: boolean;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const started = useRef(false);
  useEffect(() => {
    if (surface !== "home") return;
    function resetPending() {
      formRef.current?.removeAttribute("aria-busy");
    }
    window.addEventListener("pageshow", resetPending);
    return () => window.removeEventListener("pageshow", resetPending);
  }, [surface]);
  const countrySelection = useRef<"explicit"|"restored"|null>(null);
  function recordSearchStart() {
    const advanced=process.env.NEXT_PUBLIC_CARVIO_ADVANCED_SEARCH_ANALYTICS_ENABLED==="true"&&process.env.NEXT_PUBLIC_COUNTRY_ACTIVITY_ENABLED==="true"&&browserAllowsAdvancedSearch(navigator);
    if (started.current || (!advanced&&process.env.NEXT_PUBLIC_CARVIO_P0_FUNNEL_ENABLED!=="true")) return;
    started.current = true;
    try {emitProductEvent("search_started",{screen:surface},advanced?{eventId:crypto.randomUUID(),step:"search_start",searchId:null,shown:null}:undefined);} catch { /* Native search is unaffected. */ }
  }
  const snapshot = useSyncExternalStore(subscribeToSearch, savedSearchSnapshot, () => null);
  let saved: { role: string; country: string; location: string } | null = null;
  try {
    const profile = snapshot ? JSON.parse(snapshot) : null;
    if (!hasExplicitSearch && typeof profile?.role === "string" && profile.role.trim() && typeof profile.country === "string" && profile.country.trim()) {
      saved = { role: profile.role.trim().slice(0, 80), country: profile.country.trim().slice(0, 80), location: typeof profile.location === "string" ? profile.location.trim().slice(0, 80) : "" };
    }
  } catch { /* Invalid local preferences must not block searching. */ }
  function resumeSearch() {
    const form = formRef.current;
    if (!saved || !form) return;
    for (const [name, value] of [["q", saved.role], ["country", saved.country], ["city", saved.location]]) {
      (form.elements.namedItem(name) as HTMLInputElement).value = value;
    }
    countrySelection.current="restored";
    recordSearchStart();
    form.requestSubmit();
  }
  function rememberSearch(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    const searchedAt = new Date().toISOString();
    (form.elements.namedItem("searchedAt") as HTMLInputElement).value = searchedAt;
    const fields = new FormData(form);
    const role = String(fields.get("q") || "").trim();
    const country = String(fields.get("country") || "").trim();
    const city = String(fields.get("city") || "").trim();
    if (!role || !country) return;
    if (surface === "home") {
      form.setAttribute("aria-busy", "true");
      recordSearchStart();
    }
    const restoredCountry = (form.elements.namedItem("country") as HTMLSelectElement | null)?.dataset.countrySelection === "restored";
    try {
      const attempt=process.env.NEXT_PUBLIC_CARVIO_ADVANCED_SEARCH_ANALYTICS_ENABLED==="true" && process.env.NEXT_PUBLIC_COUNTRY_ACTIVITY_ENABLED==="true" &&
        browserAllowsAdvancedSearch(navigator)
        ? {searchId:crypto.randomUUID(),countrySelection:countrySelection.current ?? (restoredCountry?"restored" as const:hasExplicitSearch?null:"default" as const)} : undefined;
      sessionStorage.setItem(PUBLIC_SEARCH_RECEIPT, publicSearchReceipt(searchedAt, surface,attempt));
    } catch { /* Native GET still works. */ }
    try {
      // Public pages must never overwrite a workspace owned by a signed-in account.
      // The explicit URL handoff is applied only after the workspace access gate.
      if (localStorage.getItem(LOCAL_WORKSPACE_OWNER_KEY)) return;
      const profile = publicSearchHandoffProfile(role, countries[country] || country, cities[city] || city, searchedAt);
      localStorage.setItem("carvio.search-profile.v1", JSON.stringify(profile));
    } catch { /* Native GET navigation and URL handoff still work without storage. */ }
  }
  const resume = saved && <button type="button" onClick={resumeSearch} className={resumeBelow ? "home-search-resume" : "mb-4 grid w-full gap-1 rounded-2xl border border-teal-200 bg-teal-50 p-3 text-start text-sm text-teal-900"}><strong>{resumeLabel}</strong><span className="break-words">{saved.role} · {[saved.country, saved.location].filter(Boolean).join(" · ")}</span></button>;
  return <>
    {!resumeBelow && resume}
    <form ref={formRef} data-find-search data-search-surface={surface} action="/find" method="get" className={className} onSubmit={rememberSearch} onChange={event => {
      if (event.target instanceof HTMLSelectElement && event.target.name === "country") {
        if (event.nativeEvent.isTrusted) countrySelection.current = "explicit";
        const city = event.currentTarget.elements.namedItem("city");
        // A city belongs to the previous destination. Never carry it into the new country.
        if (city instanceof HTMLInputElement) city.value = "";
      }
      if (event.nativeEvent.isTrusted) recordSearchStart();
    }}>
    <input type="hidden" name="searchedAt" />
    {children}
  </form>
    {resumeBelow && resume}
  </>;
}
