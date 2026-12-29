"use client";
import { useEffect, useState } from "react";

/**
 * One-line, dismissible language offer for a phone visitor in Israel whose browser is English.
 *
 * Evidence (2026-12-29, live analytics): 13 of the day's 52 Israeli guests arrived on a phone with an
 * English browser language, one of them interacted and none searched, against 2 of 6 phone visitors
 * with a Hebrew browser who did search. The site follows the browser language, so those 13 got an
 * English first screen. This offers the Hebrew screen in one tap without forcing it on anyone, keeps
 * the existing toggle, and disappears for good once used or dismissed.
 */
const KEY = "carvio.hebrew-offer.v1";

export function HebrewOffer({ language }: { language: "he" | "en" }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (language !== "en") return;
    if (!window.matchMedia("(max-width: 767px)").matches) return;
    try { if (localStorage.getItem(KEY)) return; } catch { return; }
    const controller = new AbortController();
    fetch("/api/israel-jobs/inventory", { signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((data) => { if (data?.countryHint === "Israel") setShow(true); })
      .catch(() => { /* No country hint means no offer; the page is unchanged. */ });
    return () => controller.abort();
  }, [language]);
  if (!show) return null;
  const dismiss = () => { try { localStorage.setItem(KEY, "1"); } catch { /* private mode */ } setShow(false); };
  const href = typeof window === "undefined" ? "?lang=he" : window.location.pathname + "?lang=he";
  return <div className="hebrew-offer" role="note">
    <a className="hebrew-offer-link" href={href} dir="rtl" onClick={() => { try { localStorage.setItem(KEY, "1"); } catch { /* private mode */ } }}>מעדיפים עברית? עברו לעברית</a>
    <button type="button" className="hebrew-offer-close" aria-label="Dismiss" onClick={dismiss}>×</button>
  </div>;
}
