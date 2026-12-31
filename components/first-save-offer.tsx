"use client";

import { ReactNode, useEffect, useRef, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { WelcomeAccountAccess } from "@/components/cloud-account";
import { emitProductEvent } from "@/lib/product-analytics";
import { emitSignupStarted, flushSignupStarted } from "@/lib/signup-intent";
import {
  firstSaveOfferCopy,
  firstSaveOfferState,
  readFirstSaveOfferDismissed,
  rememberFirstSaveOfferDismissed,
  type FirstSaveOfferLanguage,
} from "@/lib/first-save-offer";

/**
 * The signup offer that follows a guest's first saved job.
 *
 * It is an inline card next to the confirmation, not a modal and not a gate: the job is already
 * saved on the device, every result stays available, and "continue without an account" is a real
 * choice that is remembered. Sign-in is offered once per browser; after a decline only the small
 * sync line remains, and a signed-in visitor never sees it at all.
 */
export function FirstSaveOffer({
  language,
  role,
  company,
  signedIn,
  configured,
  quiet,
  onBeforeSignIn,
}: {
  language: FirstSaveOfferLanguage;
  role: string;
  company: string;
  signedIn: boolean;
  configured: boolean;
  quiet: ReactNode;
  onBeforeSignIn: () => boolean;
}) {
  const [dismissed, setDismissed] = useState<boolean | null>(null);
  const card = useRef<HTMLElement>(null);
  const viewed = useRef(false);
  // The stored answer is read after mount: the server cannot know it, and rendering it during
  // hydration would mismatch. Until then the card is treated as not yet declined.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional post-mount read of a browser-only choice
    setDismissed(readFirstSaveOfferDismissed(typeof window === "undefined" ? null : window.localStorage));
  }, []);

  const state = firstSaveOfferState({ signedIn, configured, dismissed: dismissed === true, role, company });
  const copy = firstSaveOfferCopy({ language, role, company });

  // An impression is a card that was really on screen, counted once per save.
  useEffect(() => {
    if (state !== "offer" || viewed.current || !card.current || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting || document.visibilityState !== "visible" || viewed.current) return;
      viewed.current = true;
      emitProductEvent("signup_cta_viewed", { screen: "first_save" });
      observer.disconnect();
    }, { threshold: 0.5 });
    observer.observe(card.current);
    return () => observer.disconnect();
  }, [state]);

  function decline() {
    if (!viewed.current) { viewed.current = true; emitProductEvent("signup_cta_viewed", { screen: "first_save" }); }
    rememberFirstSaveOfferDismissed(typeof window === "undefined" ? null : window.localStorage);
    emitProductEvent("signup_offer_dismissed", { screen: "first_save" });
    setDismissed(true);
  }

  function beforeSignIn() {
    emitProductEvent("signup_cta_clicked", { screen: "first_save" });
    emitSignupStarted("first_save");
    const preserved = onBeforeSignIn();
    flushSignupStarted();
    return preserved;
  }

  if (state === "hidden") return null;
  if (state === "quiet") return <>{quiet}</>;

  return <section ref={card} data-first-save-offer data-offer-state="offer" aria-labelledby="first-save-offer-title" className="mt-3 grid gap-2 rounded-2xl border border-teal-300 bg-white p-4 text-[#134e4a]">
    <p id="first-save-offer-title" role="status" className="flex items-start gap-2 text-base font-extrabold">
      <CheckCircle2 aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-[#0f766e]" />
      <span className="break-words">{copy.saved}</span>
    </p>
    {copy.role && <p data-first-save-offer-role className="break-words text-sm font-bold"><bdi>{copy.role}</bdi></p>}
    <p data-first-save-offer-value className="text-sm leading-6 text-[#18223c]">{copy.value}</p>
    <WelcomeAccountAccess language={language} onBeforeSignIn={beforeSignIn} onContinueLocal={decline} />
  </section>;
}
