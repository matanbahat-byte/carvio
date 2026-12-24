import { HeartHandshake } from "lucide-react";

import { Field, Modal } from "./SharedViews";
import { RecoveryNeed, emptyMessageProfile } from "./WorkspaceModel";
import type { WorkspaceProps } from "./useWorkspace";

type InsightsProps = WorkspaceProps<
  | "activeView"
  | "applications"
  | "insightPanel"
  | "language"
  | "openRecovery"
  | "recoveryEntries"
  | "setInsightPanel"
>;

export function Insights({ workspace }: InsightsProps) {
  const {
    activeView,
    applications,
    insightPanel,
    language,
    openRecovery,
    recoveryEntries,
    setInsightPanel,
  } = workspace;
  return (
    <>
      <section className={`calm-view insights-hub ${activeView !== "more" ? "calm-view-hidden" : ""}`} aria-label="Insights and support overview">
          <div className="insights-hub-grid">
            {([
              ["analytics", "📊", "תובנות החיפוש", "Search insights", "התקדמות והפעולה הבאה", "Progress and your next move"],
              ["reset", "🌿", "רגע לעצמכם", "Carvio Reset", "עצירה ובחירת צעד קטן", "Pause and choose a small next step"],
              ["preferences", "🎨", "הגדרות", "Settings", "מראה, שפה ופרטיות", "Appearance, language and privacy"],
              ["feedback", "💬", "שליחת משוב", "Send feedback", "עזרו לשפר את Carvio", "Help improve Carvio"],
            ] as const).map(([panel, icon, heTitle, enTitle, heDetail, enDetail]) => <button aria-pressed={insightPanel === panel} key={panel} onClick={() => setInsightPanel(panel)} type="button"><span aria-hidden="true">{icon}</span><strong>{language === "he" ? heTitle : enTitle}</strong><small>{language === "he" ? heDetail : enDetail}</small></button>)}
          </div>
        </section>
      <section className={`calm-view reset-panel ${activeView !== "more" || insightPanel !== "reset" ? "calm-view-hidden" : ""}`} id="carvio-reset">
          <div className="pointer-events-none absolute right-4 top-3 text-7xl opacity-10" aria-hidden="true">🌿</div>
          <div className="relative grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
            <div>
              <p className="eyebrow flex items-center gap-2 text-emerald-300"><HeartHandshake className="h-4 w-4" /> Carvio Reset</p>
              <h2 className="mt-3 text-2xl font-semibold sm:text-3xl">A closed process is not a verdict on your value.</h2>
              <p className="mt-3 max-w-2xl text-base leading-7 text-slate-300">Some opportunities matter, and rejection can hurt. Reset gives you room to pause, keep the progress that belongs to you, and choose one manageable next step—when you are ready.</p>
              <div className="mt-5 flex flex-wrap gap-2"><span className="reset-chip">🫶 No forced positivity</span><span className="reset-chip">🧭 One next step</span><span className="reset-chip">🔒 Private on this device</span></div>
            </div>
            <div className="reset-inner-card">
              <div className="flex items-center justify-between"><div><p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">Progress that stays with you</p><p className="mt-2 text-3xl font-semibold">{applications.filter((item) => item.status === "Interview" || item.status === "Offer" || item.status === "Accepted" || item.status === "Rejected").length}</p><p className="text-sm text-slate-400">processes that created interview experience or learning</p></div><span className="emoji-bounce text-4xl">🌱</span></div>
              {recoveryEntries[0] && <div className="mt-4 rounded-xl border border-emerald-400/15 bg-emerald-400/5 p-3"><p className="text-xs text-emerald-300">Your saved next step</p><p className="mt-1 text-sm text-slate-200">{recoveryEntries[0].nextAction}</p></div>}
              <button className="primary-button mt-4 w-full bg-emerald-500 hover:bg-emerald-400" onClick={() => openRecovery()} type="button"><HeartHandshake className="h-4 w-4" /> {recoveryEntries.length ? "Open my reset plan" : "Start a gentle reset"}</button>
              <p className="mt-3 text-center text-xs leading-5 text-slate-500">This is reflective career support, not medical or mental-health care.</p>
            </div>
          </div>
        </section>
    </>
  );
}

type RecoveryDialogProps = WorkspaceProps<
  | "activeRecoveryEntry"
  | "language"
  | "navigateToSection"
  | "recoveryApplication"
  | "recoveryNeed"
  | "setGeneratedMessage"
  | "setMessageContext"
  | "setMessageProfile"
  | "setMessageSubjectDraft"
  | "setRecoveryApplication"
  | "setRecoveryNeed"
  | "setShowEmailHandoff"
  | "submitRecovery"
  | "userProfile"
>;

export function RecoveryDialog({ workspace }: RecoveryDialogProps) {
  const {
    activeRecoveryEntry,
    language,
    navigateToSection,
    recoveryApplication,
    recoveryNeed,
    setGeneratedMessage,
    setMessageContext,
    setMessageProfile,
    setMessageSubjectDraft,
    setRecoveryApplication,
    setRecoveryNeed,
    setShowEmailHandoff,
    submitRecovery,
    userProfile,
  } = workspace;
  return (
    recoveryApplication && (
        <Modal title="Carvio Reset 🌿" description={`${recoveryApplication.role} at ${recoveryApplication.company} has ended. You do not have to turn this into a lesson immediately.`} closeLabel={language === "he" ? "סגירת החלון" : "Close modal"} onClose={() => setRecoveryApplication(null)}>
          <form className="space-y-5" onSubmit={submitRecovery}>
            <div className="reset-message"><span className="text-3xl">🫶</span><div><p className="font-semibold text-emerald-100">This one process does not measure your professional value.</p><p className="mt-1 text-sm leading-6 text-slate-300">You can pause here, reflect only if it helps, or choose one small action. There is no correct response.</p></div></div>
            <fieldset><legend className="text-sm font-semibold text-slate-200">What would feel most useful right now?</legend><div className="mt-3 grid gap-2 sm:grid-cols-2">{([
              ["I need a moment", "🌙", "Pause without adding pressure"],
              ["Help me learn", "🔍", "Keep useful lessons, not blame"],
              ["Help me close the loop", "💌", "Send a gracious final message"],
              ["Help me move forward", "🌱", "Choose one manageable action"],
            ] as [RecoveryNeed, string, string][]).map(([need, emoji, detail]) => <button aria-pressed={recoveryNeed === need} className={`recovery-choice ${recoveryNeed === need ? "recovery-choice-active" : ""}`} key={need} onClick={() => setRecoveryNeed(need)} type="button"><span className="text-2xl">{emoji}</span><span><strong className="block text-sm text-slate-100">{need}</strong><span className="mt-1 block text-xs text-slate-400">{detail}</span></span></button>)}</div></fieldset>
            {recoveryNeed === "I need a moment" ? <div className="rounded-2xl border border-indigo-400/15 bg-indigo-400/5 p-5 text-center"><span className="text-4xl">🌙</span><p className="mt-3 font-semibold">Pausing is a valid next step.</p><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-400">Carvio can hold the details. You do not need to solve the search today. Choose a gentle reminder below—or simply save this pause.</p></div> : <>
              <Field label="What worked well or felt stronger this time? (optional)"><textarea className="form-control min-h-20 resize-y" defaultValue={activeRecoveryEntry?.whatWorked} name="whatWorked" placeholder="A conversation, answer, connection, preparation step…" /></Field>
              <Field label="What would be useful to carry forward? (optional)"><textarea className="form-control min-h-20 resize-y" defaultValue={activeRecoveryEntry?.learning} name="learning" placeholder="One learning—not a judgment about yourself" /></Field>
              <Field label="What was outside your control? (optional)"><textarea className="form-control min-h-20 resize-y" defaultValue={activeRecoveryEntry?.outsideControl} name="outsideControl" placeholder="Internal candidate, changed budget, timing, team decision…" /></Field>
            </>}
            {recoveryNeed === "Help me close the loop" && <button className="secondary-button w-full border-teal-700/20 bg-teal-700/5" onClick={() => { setMessageProfile({ ...emptyMessageProfile, recipientType: "Recruiter", intent: "Thank them", tone: "Warm & professional", company: recoveryApplication.company, role: recoveryApplication.role, senderName: userProfile.name }); setMessageContext({ applicationLabel: `${recoveryApplication.role} · ${recoveryApplication.company}`, contactLabel: "", loadedFields: ["company", "role", userProfile.name && "sender"].filter(Boolean) as string[] }); setGeneratedMessage(""); setMessageSubjectDraft(""); setShowEmailHandoff(false); setRecoveryApplication(null); navigateToSection("message-studio"); }} type="button">💌 Open a thank-you message in Message Studio</button>}
      applicationId: application.id,
      contactId: linkedContact?.id,
            <Field label="One gentle next step"><input className="form-control" defaultValue={activeRecoveryEntry?.nextAction} name="nextAction" placeholder={recoveryNeed === "I need a moment" ? "Return to Carvio tomorrow afternoon" : "e.g. Send one thank-you note, then stop for today"} /></Field>
            <div className="rounded-xl bg-white/[0.03] p-3 text-xs leading-5 text-slate-500">If the feelings become overwhelming or extend beyond the job search, consider speaking with someone you trust or a qualified professional. Carvio is here to support reflection, not replace human care.</div>
            <div className="modal-actions"><button className="secondary-button" onClick={() => setRecoveryApplication(null)} type="button">Not now</button><button className="primary-button bg-emerald-500 hover:bg-emerald-400" type="submit"><HeartHandshake className="h-4 w-4" /> Save my reset</button></div>
          </form>
        </Modal>
      )
  );
}
