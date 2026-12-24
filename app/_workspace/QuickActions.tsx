import type { ReactNode } from "react";
import { CalendarPlus, CheckCircle2, ChevronDown, ChevronRight, Clock3, Cloud, Search } from "lucide-react";

import { Field, Modal, renderFirstSaveInvite } from "./SharedViews";
import { emptyApplication, formatDate } from "./WorkspaceModel";
import type { WorkspaceProps } from "./useWorkspace";

type FirstSavedApplicationProps = WorkspaceProps<
  | "applications"
  | "cloudAccountStatus"
  | "firstSaveInviteId"
  | "firstUseSaved"
  | "language"
  | "openCvSupport"
  | "openInterviewPreparation"
  | "openOutreachForApplication"
  | "saveInviteCount"
  | "searchProfile"
  | "setActiveView"
  | "setFirstSaveInviteId"
  | "setFirstUseSaved"
  | "setWorkspaceApplicationId"
  | "statusLabel"
> & { firstSaveInvite: ReactNode };

export function FirstSavedApplication({ workspace, firstSaveInvite }: FirstSavedApplicationProps) {
  const {
    cloudAccountStatus,
    firstUseSaved,
    language,
    openCvSupport,
    openInterviewPreparation,
    openOutreachForApplication,
    setActiveView,
    setFirstSaveInviteId,
    setFirstUseSaved,
    setWorkspaceApplicationId,
    statusLabel,
  } = workspace;
  return (
    firstUseSaved && <section data-first-use-saved className="mx-auto my-4 grid max-w-xl gap-3 rounded-2xl border border-teal-200 bg-[#f0fdfa] p-4 text-[#134e4a]">
        <div role="status" className="grid gap-1"><strong className="text-lg">{cloudAccountStatus.email ? (language === "he" ? "המשרה נשמרה למעקב" : "Job saved to tracking") : (language === "he" ? "המשרה נשמרה במכשיר הזה" : "Job saved on this device")}</strong><span className="break-words"><bdi>{firstUseSaved.role}</bdi> · <bdi>{firstUseSaved.company}</bdi></span><span data-testid="capture-saved-status" className="text-sm">{statusLabel(firstUseSaved.status)}</span></div>
        <button type="button" className="primary-button min-h-11 w-fit rounded-xl" onClick={() => { setActiveView("applications"); setWorkspaceApplicationId(firstUseSaved.id); setFirstUseSaved(null); setFirstSaveInviteId(null); }}>{language === "he" ? "למשרה ששמרתי" : "Open the job I saved"}</button>
        {firstSaveInvite && cloudAccountStatus.configured && <details data-post-save-signup className="group min-w-0">
          <summary className="flex min-h-11 w-fit max-w-full cursor-pointer list-none items-center gap-2 rounded-xl border border-teal-700 bg-white px-3 py-2 text-sm font-semibold text-teal-900 hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 [&::-webkit-details-marker]:hidden">
            <Cloud aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span>{language === "he" ? "פתיחת חשבון חינם לסנכרון המשרה" : "Create a free account to sync"}</span>
            <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 group-open:rotate-180" />
          </summary>
          {renderFirstSaveInvite(workspace, true)}
        </details>}
        <details className="min-h-11"><summary className="cursor-pointer py-3 text-sm underline underline-offset-2">{language === "he" ? "כלים למשרה ששמרתי" : "Tools for this job"}</summary>
          <div className="flex flex-wrap gap-2" data-testid="capture-career-tools">
            <button type="button" className="min-h-11 rounded-xl border border-teal-700 px-3" onClick={() => { openCvSupport(firstUseSaved, true); setFirstUseSaved(null); setFirstSaveInviteId(null); }}>{language === "he" ? "התאמת קורות חיים" : "Match CV"}</button>
            <button type="button" className="min-h-11 rounded-xl border border-teal-700 px-3" onClick={() => { openOutreachForApplication(firstUseSaved); setFirstUseSaved(null); setFirstSaveInviteId(null); }}>{language === "he" ? "כתיבת פנייה" : "Write outreach"}</button>
            <button type="button" className="min-h-11 rounded-xl border border-teal-700 px-3" onClick={() => { openInterviewPreparation(firstUseSaved, "workspace"); setFirstUseSaved(null); setFirstSaveInviteId(null); }}>{language === "he" ? "הכנה לראיון" : "Prepare for interview"}</button>
          </div>
        </details>
      </section>
  );
}

type QuickActionsProps = WorkspaceProps<
  | "confirmMessageFollowUp"
  | "dismissCompletionLoop"
  | "language"
  | "nextActionLoop"
  | "nextActionLoopApplication"
  | "nextActionLoopOptions"
  | "openNewContact"
  | "openQuickAdd"
  | "pendingFollowUp"
  | "resolveStaleApplication"
  | "saveCompletionLoopAction"
  | "setApplicationDraft"
  | "setEditingApplicationId"
  | "setNextActionLoop"
  | "setPendingFollowUp"
  | "setShowApplicationDetails"
  | "setShowApplicationModal"
  | "setShowGoalTarget"
  | "setShowQuickAdd"
  | "setShowStaleReview"
  | "setUserProfile"
  | "showGoalTarget"
  | "showQuickAdd"
  | "showStaleReview"
  | "staleApplications"
  | "userProfile"
>;

export function QuickActions({ workspace }: QuickActionsProps) {
  const {
    confirmMessageFollowUp,
    dismissCompletionLoop,
    language,
    nextActionLoop,
    nextActionLoopApplication,
    nextActionLoopOptions,
    openNewContact,
    openQuickAdd,
    pendingFollowUp,
    resolveStaleApplication,
    saveCompletionLoopAction,
    setApplicationDraft,
    setEditingApplicationId,
    setNextActionLoop,
    setPendingFollowUp,
    setShowApplicationDetails,
    setShowApplicationModal,
    setShowGoalTarget,
    setShowQuickAdd,
    setShowStaleReview,
    setUserProfile,
    showGoalTarget,
    showQuickAdd,
    showStaleReview,
    staleApplications,
    userProfile,
  } = workspace;
  return (
    <>
      {showQuickAdd && (
        <Modal title={language === "he" ? "מה תרצו להוסיף? ✨" : "What would you like to add? ✨"} description={language === "he" ? "בחרו פעולה מהירה אחת. תמיד אפשר להשלים פרטים בהמשך." : "Choose one quick action. You can add more details later."} closeLabel={language === "he" ? "סגירת החלון" : "Close modal"} onClose={() => setShowQuickAdd(false)}>
          <div className="grid gap-3 sm:grid-cols-2">
            <button className="quick-add-card" onClick={() => { setShowQuickAdd(false); openQuickAdd(); }} type="button"><span>💼</span><strong>{language === "he" ? "מועמדות" : "Application"}</strong><small>{language === "he" ? "תיעוד הזדמנות חדשה" : "Track a new opportunity"}</small></button>
            <button className="quick-add-card" onClick={() => { setShowQuickAdd(false); openNewContact(); }} type="button"><span>🤝</span><strong>{language === "he" ? "איש קשר" : "Contact"}</strong><small>{language === "he" ? "שמירת קשר מקצועי חשוב" : "Save a warm connection"}</small></button>
            <button className="quick-add-card" onClick={() => { setShowQuickAdd(false); setEditingApplicationId(null); setApplicationDraft({ ...emptyApplication, status: "Interview", eventType: "Interview", nextStep: "Prepare for interview" }); setShowApplicationDetails(true); setShowApplicationModal(true); }} type="button"><span>📅</span><strong>{language === "he" ? "ראיון" : "Interview"}</strong><small>{language === "he" ? "הוספה והכנה רגועה" : "Add it and prepare calmly"}</small></button>
            <button className="quick-add-card" onClick={() => { setShowQuickAdd(false); setEditingApplicationId(null); setApplicationDraft({ ...emptyApplication, status: "Applied", nextStep: language === "he" ? "שליחת הודעת מעקב" : "Send a follow-up" }); setShowApplicationDetails(false); setShowApplicationModal(true); }} type="button"><span>✉️</span><strong>{language === "he" ? "פעולת המשך" : "Follow-up"}</strong><small>{language === "he" ? "תיעוד הצעד הבא" : "Capture the next move"}</small></button>
          </div>
        </Modal>
      )}
      {showStaleReview && <Modal title={language === "he" ? "סקירה מהירה של תהליכים ישנים" : "Quick review of old processes"} description={language === "he" ? "בחרו החלטה אחת לכל תהליך. שום פריט לא נמחק." : "Choose one decision for each process. Nothing is deleted."} closeLabel={language === "he" ? "סגירת הסקירה" : "Close review"} onClose={() => setShowStaleReview(false)} wide>
        <div className="stale-review-list">
          {staleApplications.length ? staleApplications.map(({ application, age }) => <article className="stale-review-item" key={application.id}>
            <div><span>{language === "he" ? `${age} ימים ללא פעילות` : `${age} days without activity`}</span><strong>{application.role} · {application.company}</strong><p>{application.nextStep || (language === "he" ? "לא הוגדרה פעולה הבאה" : "No next action is defined")}</p></div>
            <div className="stale-review-actions"><button onClick={() => resolveStaleApplication(application, "active")} type="button"><CheckCircle2 className="h-4 w-4" />{language === "he" ? "עדיין פעיל" : "Still active"}</button><button onClick={() => resolveStaleApplication(application, "later")} type="button"><Clock3 className="h-4 w-4" />{language === "he" ? "להזכיר בעוד שבוע" : "Remind in a week"}</button><button onClick={() => resolveStaleApplication(application, "withdrawn")} type="button">{language === "he" ? "סגירה כ־Withdrawn" : "Close as Withdrawn"}</button></div>
          </article>) : <div className="dashboard-v2-empty"><CheckCircle2 className="h-5 w-5" /><span><strong>{language === "he" ? "הסקירה הושלמה" : "Review complete"}</strong><small>{language === "he" ? "אין עוד תהליכים ישנים שמחכים להחלטה." : "No old processes are waiting for a decision."}</small></span></div>}
        </div>
      </Modal>}
      {nextActionLoop && nextActionLoopApplication && <Modal title={language === "he" ? "מעולה. מה הצעד הבא?" : "Nice work. What comes next?"} description={`${nextActionLoopApplication.role} · ${nextActionLoopApplication.company}`} onClose={dismissCompletionLoop} closeLabel={language === "he" ? "סגירת בחירת הפעולה הבאה" : "Close next-action choice"}>
        <div className="completion-loop">
          <div className="completion-loop-success"><CheckCircle2 className="h-5 w-5" /><span><strong>{language === "he" ? "הפעולה הושלמה" : "Action completed"}</strong><small>{nextActionLoop.completedAction || (language === "he" ? "ההתקדמות נשמרה" : "Your progress is saved")}</small></span></div>
          <fieldset><legend>{language === "he" ? "בחרו פעולה אחת" : "Choose one next move"}</legend><div className="completion-loop-options">{nextActionLoopOptions.map((option) => <button aria-pressed={nextActionLoop.nextAction === option} className={nextActionLoop.nextAction === option ? "is-selected" : ""} key={option} onClick={() => setNextActionLoop((current) => current ? { ...current, nextAction: option } : current)} type="button">{option}</button>)}</div></fieldset>
          <Field label={language === "he" ? "או כתבו פעולה משלכם" : "Or write your own"}><input autoFocus className="form-control" onChange={(event) => setNextActionLoop((current) => current ? { ...current, nextAction: event.target.value } : current)} value={nextActionLoop.nextAction} /></Field>
          <Field label={language === "he" ? "מתי ממשיכים?" : "When will you continue?"}><input className="form-control" onChange={(event) => setNextActionLoop((current) => current ? { ...current, due: event.target.value } : current)} type="datetime-local" value={nextActionLoop.due} /></Field>
          <p>{language === "he" ? "הפעולה תופיע בסקירה כשתחזרו." : "This move will be waiting in Overview when you return."}</p>
          <div className="modal-actions"><button className="secondary-button" onClick={dismissCompletionLoop} type="button">{language === "he" ? "לא עכשיו" : "Not now"}</button><button className="primary-button" disabled={!nextActionLoop.nextAction.trim() || !nextActionLoop.due} onClick={saveCompletionLoopAction} type="button"><CalendarPlus className="h-4 w-4" />{language === "he" ? "קביעת הפעולה הבאה" : "Schedule next move"}</button></div>
        </div>
      </Modal>}
      {pendingFollowUp && <Modal title={language === "he" ? "להחליף את הפעולה המתוכננת?" : "Replace the planned action?"} description={pendingFollowUp.label} onClose={() => setPendingFollowUp(null)} closeLabel={language === "he" ? "ביטול ההחלפה" : "Cancel replacement"}>
        <div className="space-y-4">
          <div><strong>{language === "he" ? "הפעולה הקיימת" : "Existing action"}</strong><p>{pendingFollowUp.existing}</p><p>{pendingFollowUp.existingDue ? formatDate(language, pendingFollowUp.existingDue) : (language === "he" ? "ללא תאריך יעד" : "No due date")}</p></div>
          <div><strong>{language === "he" ? "התזכורת המוצעת" : "Proposed reminder"}</strong><p>{pendingFollowUp.action}</p><p>{formatDate(language, pendingFollowUp.due)}</p></div>
          <p>{language === "he" ? "רק הפעולה ותאריך היעד יוחלפו. ההודעה לא תסומן כנשלחה." : "Only the action and due date will change. The message will not be marked as sent."}</p>
          <div className="flex flex-wrap gap-3"><button autoFocus className="secondary-button" onClick={() => setPendingFollowUp(null)} type="button">{language === "he" ? "ביטול" : "Cancel"}</button><button className="primary-button" onClick={confirmMessageFollowUp} type="button">{language === "he" ? "החלפת התזכורת" : "Replace reminder"}</button></div>
        </div>
      </Modal>}
      {showGoalTarget && <Modal title={language === "he" ? "ההזדמנות הבאה שלי" : "My next opportunity"} onClose={() => setShowGoalTarget(false)} closeLabel={language === "he" ? "סגירה" : "Close"}>
        <Field label={language === "he" ? "תפקיד יעד" : "Target role"}><input className="form-control" value={userProfile.targetRole} onChange={(event) => setUserProfile((current) => ({ ...current, targetRole: event.target.value }))} /></Field>
        <Field label={language === "he" ? "תקציר מקצועי לשימוש בכלי הקריירה (רשות)" : "Professional summary for career tools (optional)"}><textarea className="form-control" value={userProfile.professionalSummary || ""} maxLength={500} onChange={event => setUserProfile(current => ({ ...current, professionalSummary: event.target.value }))} placeholder={language === "he" ? "ניסיון והישגים שאפשר להשתמש בהם בפניות מקצועיות" : "Real experience and achievements you can reuse in outreach"} /></Field>
        <Field label={language === "he" ? "מה חשוב לי ולא ארצה להתפשר עליו?" : "What are my non-negotiables?"}><textarea className="form-control" value={userProfile.nonNegotiables || ""} onChange={(event) => setUserProfile((current) => ({ ...current, nonNegotiables: event.target.value }))} /></Field>
        <p>{language === "he" ? "היעדים נשמרים בפרופיל. בחירתם אינה משנה מסנני חיפוש או משרות קיימות." : "Saved to your profile; this does not change search filters or existing jobs."}</p>
        <button type="button" className="primary-button" onClick={() => setShowGoalTarget(false)}>{language === "he" ? "סיום ושמירה" : "Done and saved"}</button>
      </Modal>}
    </>
  );
}

type CommandBarProps = WorkspaceProps<
  | "applications"
  | "commandQuery"
  | "contacts"
  | "language"
  | "openNewContact"
  | "openQuickAdd"
  | "setCommandQuery"
  | "setContactQuery"
  | "setShowCommandBar"
  | "setShowSmartCapture"
  | "setWorkspaceApplicationId"
  | "showCommandBar"
  | "switchView"
>;

export function CommandBar({ workspace }: CommandBarProps) {
  const {
    applications,
    commandQuery,
    contacts,
    language,
    openNewContact,
    openQuickAdd,
    setCommandQuery,
    setContactQuery,
    setShowCommandBar,
    setShowSmartCapture,
    setWorkspaceApplicationId,
    showCommandBar,
    switchView,
  } = workspace;
  return (
    showCommandBar && (
        <Modal title={language === "he" ? "מה תרצו לעשות?" : "What do you want to do?"} description={language === "he" ? "חפשו מועמדות או איש קשר, או עברו ישירות לפעולה." : "Find an application or contact, or jump directly to an action."} closeLabel={language === "he" ? "סגירת החלון" : "Close modal"} onClose={() => { setShowCommandBar(false); setCommandQuery(""); }}>
          <div className="command-palette">
            <label><Search className="h-5 w-5" /><input autoFocus onChange={(event) => setCommandQuery(event.target.value)} placeholder={language === "he" ? "חיפוש או פקודה…" : "Search or type a command…"} value={commandQuery} /><kbd>ESC</kbd></label>
            <div className="command-results">
              {[
                { label: language === "he" ? "הוספה למעקב" : "Add to tracking", icon: "💼", action: () => openQuickAdd() },
                { label: language === "he" ? "לכידה חכמה מקישור" : "Smart capture from URL", icon: "✨", action: () => setShowSmartCapture(true) },
                { label: language === "he" ? "הוספת איש קשר" : "Add networking contact", icon: "🤝", action: () => openNewContact() },
                { label: language === "he" ? "חיפוש משרות" : "Search jobs", icon: "🔎", action: () => switchView("search") },
                { label: language === "he" ? "מרכז התובנות" : "Open insights", icon: "📊", action: () => switchView("more") },
              ].filter((item) => !commandQuery || item.label.toLowerCase().includes(commandQuery.toLowerCase())).map((item) => <button key={item.label} onClick={() => { setShowCommandBar(false); setCommandQuery(""); item.action(); }} type="button"><span>{item.icon}</span><strong>{item.label}</strong><ChevronRight className="h-4 w-4" /></button>)}
              {applications.filter((item) => commandQuery && `${item.company} ${item.role}`.toLowerCase().includes(commandQuery.toLowerCase())).slice(0, 5).map((application) => <button key={application.id} onClick={() => { setShowCommandBar(false); setWorkspaceApplicationId(application.id); }} type="button"><span>🏢</span><span><strong>{application.role}</strong><small>{application.company}</small></span><ChevronRight className="h-4 w-4" /></button>)}
              {contacts.filter((item) => commandQuery && `${item.name} ${item.company} ${item.role}`.toLowerCase().includes(commandQuery.toLowerCase())).slice(0, 4).map((contact) => <button key={contact.id} onClick={() => { setShowCommandBar(false); setCommandQuery(""); setContactQuery(contact.name); switchView("networking"); }} type="button"><span>👤</span><span><strong>{contact.name}</strong><small>{contact.role} · {contact.company}</small></span><ChevronRight className="h-4 w-4" /></button>)}
            </div>
          </div>
        </Modal>
      )
  );
}
