"use client";
import { createElement, useEffect, useState } from "react";

// Guidance-only hint for visitors arriving inside an in-app browser (LinkedIn,
// Facebook, Instagram, ...). Google blocks OAuth in embedded webviews, and a
// magic link requested in a webview is usually opened from the mail app in the
// default browser, where the PKCE verifier is missing. Neither sign-in method
// changes here; the note only suggests stepping out to a real browser first.

const IN_APP_MARKERS = [
  "LinkedInApp",
  "FBAN", "FBAV", "FB_IAB", // Facebook / Messenger
  "Instagram",
  "Twitter",
  "TikTok", "musical_ly",
];

export function isInAppWebView(ua: string) {
  return IN_APP_MARKERS.some((marker) => ua.includes(marker));
}

export function InAppBrowserHint({ language, ua }: { language: "he" | "en"; ua?: string }) {
  const [detected, setDetected] = useState<string | null>(ua ?? null);
  useEffect(() => {
    if (ua !== undefined || typeof navigator === "undefined") return;
    // Defer past mount so the server render (no navigator) stays hydration-clean.
    const timer = window.setTimeout(() => setDetected(navigator.userAgent), 0);
    return () => window.clearTimeout(timer);
  }, [ua]);
  if (!detected || !isInAppWebView(detected)) return null;
  const text = language === "he"
    ? "פתחתם מתוך אפליקציה? הכניסה במייל עובדת רק כשהקישור נפתח באותו דפדפן שממנו נשלחה הבקשה. אם בתפריט האפליקציה קיימת האפשרות ״פתיחה בדפדפן״, היא יכולה לעזור."
    : "Opened from an app? Email sign-in only works when the link opens in the same browser that sent the request. If the app's menu offers \"Open in browser\", that can help.";
  return createElement(
    "p",
    {
      className: "welcome-inapp-hint",
      role: "note",
      style: { margin: "0 0 10px", fontSize: 12.5, lineHeight: 1.5, color: "#526b63", background: "#f0fdfa", border: "1px solid #ccfbf1", borderRadius: 10, padding: "8px 10px" },
    },
    text,
  );
}
