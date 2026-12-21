"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { emitProductEvent } from "@/lib/product-analytics";
import { storeIndexedSearchAttempt, INDEXED_SEARCH_ATTEMPT } from "@/lib/indexed-search-analytics";
import { SEARCH_UTM_KEYS } from "@/lib/public-search-context";
import { FIND_RADAR_RECEIPT } from "@/lib/phase2-radar-offer";
import { SEARCH_RECEIPT_KEY } from "@/lib/phase2-returning";
import { publicSearchHandoffProfile } from "@/lib/job-search";
import { LOCAL_WORKSPACE_OWNER_KEY } from "@/lib/workspace-access";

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

export function PublicSearchForm({ children, className, countries, cities, hasExplicitSearch, resumeLabel, pendingLabel }: {
  children: ReactNode; className: string; countries: Record<string, string>; cities: Record<string, string>; hasExplicitSearch: boolean; resumeLabel: string; pendingLabel?: string;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const started = useRef(false);
  const submitting = useRef(false);
  const [pending, setPending] = useState(false);
  useEffect(() => {
    const reset = () => {submitting.current=false;setPending(false);};
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);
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
    form.requestSubmit();
  }
  function markStarted(){if(!started.current){started.current=true;emitProductEvent("search_started");}}
  function rememberSearch(event: FormEvent<HTMLFormElement>) {
    if(submitting.current){event.preventDefault();return;}
    const form = event.currentTarget;
    const searchedAt = new Date().toISOString();
    const campaign = new URLSearchParams(window.location.search);
    for (const name of SEARCH_UTM_KEYS) {
      const value = campaign.get(name)?.trim().slice(0, 120);
      const input = form.elements.namedItem(name) as HTMLInputElement | null;
      if (input && value) { input.value = value; input.disabled = false; }
    }
    (form.elements.namedItem("searchedAt") as HTMLInputElement).value = searchedAt;
    const fields = new FormData(form);
    const role = String(fields.get("q") || "").trim();
    const country = String(fields.get("country") || "").trim();
    const city = String(fields.get("city") || "").trim();
    if (!role || !country) return;
    markStarted();
    submitting.current=true;
    setPending(true);
    emitProductEvent("phase1_search_submitted");
    try{
      sessionStorage.setItem(FIND_RADAR_RECEIPT,searchedAt);
      const hidden=form.elements.namedItem(INDEXED_SEARCH_ATTEMPT) as HTMLInputElement|null;
      const id=crypto.randomUUID();
      if(hidden&&storeIndexedSearchAttempt(sessionStorage,role,id,Date.now())){hidden.value=id;hidden.disabled=false;}
    }catch{/* Search works without telemetry. */}
    try {
      // Public pages must never overwrite a workspace owned by a signed-in account.
      // The explicit URL handoff is applied only after the workspace access gate.
      const owner = localStorage.getItem(LOCAL_WORKSPACE_OWNER_KEY);
      if (owner) { sessionStorage.setItem(SEARCH_RECEIPT_KEY, JSON.stringify({owner,at:searchedAt})); return; }
      const profile = publicSearchHandoffProfile(role, countries[country] || country, cities[city] || city, searchedAt);
      localStorage.setItem("carvio.search-profile.v1", JSON.stringify(profile));
    } catch { /* Native GET navigation and URL handoff still work without storage. */ }
  }
  return <>
    {saved && <button type="button" onClick={resumeSearch} className="mb-4 grid w-full gap-1 rounded-2xl border border-teal-200 bg-teal-50 p-3 text-start text-sm text-teal-900"><strong>{resumeLabel}</strong><span className="break-words">{saved.role} · {[saved.country, saved.location].filter(Boolean).join(" · ")}</span></button>}
    <form ref={formRef} data-find-search action="/find" method="get" className={className} onSubmit={rememberSearch} onInput={event=>{if(event.target instanceof HTMLInputElement&&event.target.name==="q"&&event.target.value.trim())markStarted();}} aria-busy={pending || undefined}>
    <input type="hidden" name="searchedAt" />
    <input type="hidden" name={INDEXED_SEARCH_ATTEMPT} disabled />
    {SEARCH_UTM_KEYS.map(name => <input key={name} type="hidden" name={name} disabled />)}
    {children}
    {pendingLabel && <p role="status" className={pending ? "col-span-full text-xs font-medium text-teal-900" : "sr-only"}>{pending ? pendingLabel : ""}</p>}
  </form></>;
}
