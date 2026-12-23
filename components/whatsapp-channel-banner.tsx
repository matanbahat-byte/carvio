"use client";

import { useEffect, useRef, useState } from "react";
import { MessageCircle, X } from "lucide-react";
import { browserAllowsAdvancedSearch } from "@/lib/search-analytics-transport";
import { claimWhatsAppBanner, dismissWhatsAppBanner, WHATSAPP_BANNER_STORAGE_KEY, type WhatsAppBannerEvent } from "@/lib/whatsapp-channel-banner";
import { WHATSAPP_CHANNEL_LINK, WHATSAPP_SHARE_LINK, WHATSAPP_BANNER_COPY } from "@/lib/whatsapp-channel-copy";

function countBannerEvent(event: WhatsAppBannerEvent) {
  if (process.env.NEXT_PUBLIC_GUEST_ANALYTICS_ENABLED !== "true" || !browserAllowsAdvancedSearch(navigator)) return;
  // Never send this through account analytics or include account or guest cookies.
  void fetch("/api/guest-events", {
    method: "POST",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ whatsappBanner: event }),
    keepalive: true,
  }).catch(() => undefined);
}

export function WhatsAppChannelBanner({ language, mode, onDismiss }: {
  language: "he" | "en";
  mode: "welcome" | "regular";
  onDismiss: () => void;
}) {
  const text = WHATSAPP_BANNER_COPY[language];
  const cardRef = useRef<HTMLElement>(null);
  const viewed = useRef(false);
  useEffect(() => {
    const card = cardRef.current;
    if (!card || viewed.current) return;
    const record = () => {
      if (viewed.current) return;
      viewed.current = true;
      countBannerEvent("whatsapp_banner_view");
    };
    if (!window.IntersectionObserver) { record(); return; }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.intersectionRatio >= 0.5)) {
        record();
        observer.disconnect();
      }
    }, { threshold: 0.5, rootMargin: window.matchMedia("(max-width: 767px)").matches ? "0px 0px -70px 0px" : "0px" });
    observer.observe(card);
    return () => observer.disconnect();
  }, []);
  return (
    <aside ref={cardRef} aria-label={text.label} className="relative rounded-2xl border border-teal-200 bg-teal-50 px-4 py-3 text-teal-950 sm:px-5 sm:py-4" data-whatsapp-banner={mode} dir={language === "he" ? "rtl" : "ltr"} lang={language}>
      <div className="sm:flex sm:items-center sm:gap-4 sm:pe-11">
        <div className="flex min-w-0 items-start gap-2.5 pe-9 sm:items-center sm:gap-3 sm:pe-0">
          <MessageCircle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-teal-800 sm:mt-0" />
          <p className="min-w-0 text-base leading-6 !text-teal-950">{text.body}</p>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 sm:mt-0 sm:shrink-0">
          <a className="inline-flex min-h-11 items-center rounded-xl bg-teal-800 px-3 text-sm font-bold !text-white hover:bg-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800" href={WHATSAPP_CHANNEL_LINK} onClick={() => countBannerEvent("whatsapp_banner_click")} rel="noopener noreferrer" target="_blank">{text.join}</a>
          <a className="inline-flex min-h-11 items-center px-1 text-sm font-semibold !text-teal-900 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800" href={WHATSAPP_SHARE_LINK} onClick={() => countBannerEvent("whatsapp_share_click")} rel="noopener noreferrer" target="_blank">{text.share}</a>
        </div>
      </div>
      <button aria-label={mode === "welcome" ? text.skip : text.dismiss} className="absolute end-1.5 top-1.5 grid h-11 w-11 place-items-center rounded-xl !text-teal-900 hover:bg-teal-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-800" onClick={onDismiss} type="button">
        <X aria-hidden="true" className="h-5 w-5" />
      </button>
    </aside>
  );
}

export function WorkspaceWhatsAppChannelBanner({ language, createdAt }: { language: "he" | "en"; createdAt: string }) {
  const [mode, setMode] = useState<"welcome" | "regular" | null>(null);
  useEffect(() => {
    let active = true;
    const claim = () => {
      if (!active || document.visibilityState !== "visible") return;
      let next: ReturnType<typeof claimWhatsAppBanner>;
      try { next = claimWhatsAppBanner(window.localStorage, createdAt); } catch { return; }
      if (!next) return;
      setMode(next);
    };
    const check = () => {
      // Prevent two simultaneously opened tabs from both claiming the same show window.
      if (navigator.locks) void navigator.locks.request(WHATSAPP_BANNER_STORAGE_KEY, claim).catch(claim);
      else claim();
    };
    const timer = window.setTimeout(check, 0);
    document.addEventListener("visibilitychange", check);
    return () => {
      active = false;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [createdAt]);

  const dismiss = () => {
    try { dismissWhatsAppBanner(window.localStorage); } catch { /* Still hide it. */ }
    setMode(null);
    document.getElementById("home-search-first-title")?.focus({ preventScroll: true });
    countBannerEvent("whatsapp_banner_dismiss");
  };
  return mode ? <WhatsAppChannelBanner language={language} mode={mode} onDismiss={dismiss} /> : null;
}
