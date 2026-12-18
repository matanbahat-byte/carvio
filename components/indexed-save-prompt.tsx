"use client";

import { useId, useRef } from "react";
import { WelcomeAccountAccess } from "@/components/cloud-account";

export function IndexedSavePrompt({ language, role, company, manual=false, onClose, authRedirect, onSignedIn }: {
  language: "he" | "en"; role: string; company: string; manual?: boolean; onClose: () => void;
  authRedirect: () => string | null; onSignedIn: () => void;
}) {
  const id = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const he = language === "he";
  function dismiss() { dialogRef.current?.close(); onClose(); }
  return <dialog ref={node => { dialogRef.current = node; if (node && !node.open) node.showModal(); }}
      data-indexed-save-prompt onCancel={event => { event.preventDefault(); dismiss(); }}
      aria-labelledby={`${id}-heading`} dir={he ? "rtl" : "ltr"}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(28rem,calc(100%-2rem))] overflow-auto rounded-2xl border border-teal-200 bg-white p-5 text-[#183c36] shadow-2xl [&_button]:!min-h-11 [&_button]:!transition-none [&_input]:!min-h-11 backdrop:bg-[#173b36]/50">
      <div className="mb-2 flex items-start justify-between gap-3">
        <h2 id={`${id}-heading`} className="text-xl font-extrabold">{manual ? (he ? "שמרו את המועמדות בחשבון חינם" : "Save your application with a free account") : (he ? "שמרו את המשרה בחשבון חינם" : "Save this job with a free account")}</h2>
        <button type="button" className="min-h-11 min-w-11 rounded-lg border border-teal-200" onClick={dismiss} aria-label={he ? "סגירה והמשך חיפוש" : "Close and keep browsing"}>×</button>
      </div>
      <p className="mb-2 break-words text-sm font-bold"><bdi>{role}</bdi> · <bdi>{company}</bdi></p>
      <p className="mb-3 text-sm">{manual ? (he ? "התחברו או הירשמו באותו דפדפן. לא תצטרכו למלא שוב את הפרטים." : "Sign in or create an account in this browser. You won’t have to enter these details again.") : (he ? "התחברו או הירשמו, ובאותו דפדפן נשלים את השמירה בלי לחפש מחדש." : "Sign in or create an account in this browser. We’ll finish saving this job without making you search again.")}</p>
      <WelcomeAccountAccess language={language} contextual contextualManual={manual} authRedirect={authRedirect} onContinueLocal={dismiss} onContinueSignedIn={onSignedIn} />
    </dialog>;
}
