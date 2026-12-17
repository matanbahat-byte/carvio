"use client";

import { useState, useSyncExternalStore } from "react";

const subscribe = () => () => {};
const inApp = () => /Instagram|WhatsApp|LinkedInApp|\bLinkedIn\/|FBAN|FBAV|;\s*wv\)/i.test(navigator.userAgent);
const onServer = () => false;

/** Optional on a public listing, before the visitor saves anything in an isolated browser. */
export function IndexedJobBrowserHelp({ language, path }: { language: "en" | "he"; path: string }) {
  const embedded = useSyncExternalStore(subscribe, inApp, onServer);
  const [status, setStatus] = useState<"idle" | "copied" | "manual">("idle");
  const he = language === "he";
  if (!embedded) return null;
  const url = new URL(path, window.location.origin).href;
  async function copy() {
    try { await navigator.clipboard.writeText(url); setStatus("copied"); }
    catch { setStatus("manual"); }
  }
  return <details data-job-browser-help className="rounded-xl border border-teal-200 bg-white px-3 text-sm text-[#134e4a]">
    <summary className="min-h-11 cursor-pointer py-3 font-bold">{he ? "לפתוח את המשרה בדפדפן הרגיל?" : "Open this job in your browser?"}</summary>
    <p className="pb-1 leading-6">{he ? "בתפריט האפליקציה (⋯) בחרו ״פתיחה בדפדפן״. אם אין אפשרות כזאת, העתיקו את הקישור ופתחו אותו ב־Chrome או Safari. החיפוש והמשרה ייפתחו שוב, ותוכלו לשמור שם." : "Choose Open in browser in the app menu (⋯), or copy this link into Chrome or Safari. It opens the same job and keeps your search, so you can save it there."}</p>
    <button type="button" className="min-h-11 font-bold underline underline-offset-2" onClick={() => void copy()}>{he ? "העתקת הקישור למשרה" : "Copy this job link"}</button>
    {status === "copied" && <p className="pb-3" role="status">{he ? "הקישור הועתק." : "Job link copied."}</p>}
    {status === "manual" && <label className="block pb-3">{he ? "בחרו והעתיקו את הקישור:" : "Select and copy the link:"}<input dir="ltr" className="mt-1 min-h-11 w-full rounded-lg border border-teal-300 px-2" readOnly value={url} onFocus={event => event.currentTarget.select()} /></label>}
  </details>;
}
