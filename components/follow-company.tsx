"use client";
import { useSyncExternalStore } from "react";
import { emitProductEvent } from "@/lib/product-analytics";

export const FOLLOW_KEY = "carvio.followed-companies.v1";
export function readFollowed(): string[] {
  try { const v = JSON.parse(localStorage.getItem(FOLLOW_KEY) || "[]"); return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 30) : []; } catch { return []; }
}
const CHANGED = "carvio:followed-changed";
function subscribe(cb: () => void) { window.addEventListener("storage", cb); window.addEventListener(CHANGED, cb); return () => { window.removeEventListener("storage", cb); window.removeEventListener(CHANGED, cb); }; }
/** Follow a company. Stored only in this browser until the user signs in and enables Job Radar. */
export function FollowCompany({ company, language }: { company: string; language: "he" | "en" }) {
  const he = language === "he";
  const on = useSyncExternalStore(subscribe, () => readFollowed().includes(company), () => false);
  return <button type="button" data-follow-company aria-pressed={on} className={`inline-flex min-h-11 items-center rounded-xl border px-4 py-2 text-sm font-bold ${on ? "border-[#0f766e] bg-[#0f766e] text-white" : "border-[#99f6e4] bg-white text-[#0f766e]"}`} onClick={() => {
    try {
      const list = readFollowed(); const next = on ? list.filter(c => c !== company) : [...list.filter(c => c !== company), company];
      localStorage.setItem(FOLLOW_KEY, JSON.stringify(next.slice(0, 30))); window.dispatchEvent(new Event(CHANGED));
      emitProductEvent(on ? "company_unfollowed" : "company_followed", { method: "israel_jobs_index" });
    } catch { window.alert(he ? "לא ניתן לשמור במכשיר הזה." : "Could not save on this device."); }
  }}>{on ? (he ? "במעקב ✓" : "Following ✓") : (he ? "מעקב אחרי החברה" : "Follow company")}</button>;
}
