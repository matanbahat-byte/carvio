"use client";

import { useState } from "react";

/**
 * Sharing is how a job seeker brings another job seeker. Every link points at the
 * page it was shared from (never the home page), carries a campaign tag so we can
 * see which share brought the visit, and carries nothing about the person sharing.
 */
export function JobShare({ language, title, campaign = "job" }: { language: "he" | "en"; title: string; campaign?: string }) {
  const he = language === "he";
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  function shareUrl(channel: string) {
    const url = new URL(window.location.pathname, window.location.origin);
    url.searchParams.set("utm_source", "share");
    url.searchParams.set("utm_medium", channel);
    url.searchParams.set("utm_campaign", campaign);
    return url.toString();
  }
  function open(channel: "whatsapp" | "linkedin") {
    const target = shareUrl(channel);
    const href = channel === "whatsapp"
      ? `https://wa.me/?text=${encodeURIComponent(`${title} ${target}`)}`
      : `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(target)}`;
    window.open(href, "_blank", "noopener,noreferrer");
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(shareUrl("copy"));
      setCopied(true);
      setFailed(false);
      window.setTimeout(() => setCopied(false), 2500);
    } catch { setFailed(true); }
  }
  const button = "inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#99f6e4] bg-white px-3 text-sm font-bold text-[#0f766e]";
  return <section data-job-share aria-label={he ? "שיתוף המשרה" : "Share this job"} className="mt-4 rounded-2xl border border-teal-100 bg-white p-4">
    <h2 className="text-sm font-black text-[#134e4a]">{he ? "מכירים מישהו שמחפש? שלחו לו את המשרה" : "Know someone looking? Send them this job"}</h2>
    <div className="mt-2 flex flex-wrap gap-2">
      <button type="button" className={button} onClick={() => open("whatsapp")} data-share="whatsapp">WhatsApp</button>
      <button type="button" className={button} onClick={() => open("linkedin")} data-share="linkedin">LinkedIn</button>
      <button type="button" className={button} onClick={() => void copy()} data-share="copy">{copied ? (he ? "הקישור הועתק" : "Link copied") : (he ? "העתקת קישור" : "Copy link")}</button>
    </div>
    <p role="status" className="mt-2 text-xs text-[#526b63]">{failed ? (he ? "לא ניתן להעתיק. אפשר להעתיק את הכתובת מהדפדפן." : "Could not copy. You can copy the address from the browser.") : (he ? "הקישור מוביל למשרה הזאת, בלי שום מידע אישי עליכם." : "The link opens this job, with nothing personal about you in it.")}</p>
  </section>;
}
