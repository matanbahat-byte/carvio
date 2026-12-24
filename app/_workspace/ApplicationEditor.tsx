import type { ReactNode } from "react";
import { JobAvailabilityCheck } from "@/components/job-availability-check";
import { JobTrackFields } from "@/components/job-track-fields";
import Image from "next/image";
import { localizedSearchFilter } from "@/lib/job-search";
import { extractJobRequirements, splitRequirementText, requirementCategory } from "@/lib/job-requirements";
import { ArrowRight, CalendarPlus, CheckCircle2, ChevronDown, FileText, MessagesSquare, Plus, Scale, Sparkles, Target, Trash2, UploadCloud, X, WandSparkles } from "lucide-react";

import { Field, Modal, TrafficLightPicker } from "./SharedViews";
import { Application, ApplicationDraft, ApplicationStatus, NegotiationStatus, OfferDecisionOutcome, OfferDetails, RequirementCategory, TrafficLight, applicationStatuses, companyLogoFromWebsite, formatDate, makeId, negotiationStatusLabel, negotiationTopicLabel, offerDecisionLabel, priorities, syncRequirementEvidence, workModels } from "./WorkspaceModel";
import type { WorkspaceProps } from "./useWorkspace";

type SmartCaptureProps = WorkspaceProps<
  | "activeView"
  | "applicationDraft"
  | "applications"
  | "applyVerifiedCaptureDetails"
  | "captureEditedFields"
  | "language"
  | "openCapturedApplicationDetails"
  | "openCvSupport"
  | "openInterviewPreparation"
  | "openOutreachForApplication"
  | "openSavedCapture"
  | "resetSmartCapture"
  | "saveQuickAdd"
  | "saveSmartCapture"
  | "searchDraftChanged"
  | "setApplicationDraft"
  | "setSmartCaptureError"
  | "setSmartCaptureStep"
  | "setSmartCaptureText"
  | "setSmartCaptureUrl"
  | "shareCarvio"
  | "showSmartCapture"
  | "smartCaptureApplication"
  | "smartCaptureError"
  | "smartCaptureStep"
  | "smartCaptureText"
  | "smartCaptureUrl"
  | "statusLabel"
  | "submittedSearch"
  | "updateQuickAdd"
> & { firstSaveInvite: ReactNode };

export function SmartCapture({ workspace, firstSaveInvite }: SmartCaptureProps) {
  const {
    activeView,
    applicationDraft,
    applications,
    applyVerifiedCaptureDetails,
    captureEditedFields,
    language,
    openCapturedApplicationDetails,
    openCvSupport,
    openInterviewPreparation,
    openOutreachForApplication,
    openSavedCapture,
    resetSmartCapture,
    saveQuickAdd,
    saveSmartCapture,
    searchDraftChanged,
    setApplicationDraft,
    setSmartCaptureError,
    setSmartCaptureStep,
    setSmartCaptureText,
    setSmartCaptureUrl,
    shareCarvio,
    showSmartCapture,
    smartCaptureApplication,
    smartCaptureError,
    smartCaptureStep,
    smartCaptureText,
    smartCaptureUrl,
    statusLabel,
    submittedSearch,
    updateQuickAdd,
  } = workspace;
  return (
    showSmartCapture && (
        <Modal title={smartCaptureStep === "success" ? (language === "he" ? "המשרה נשמרה" : "Job saved") : smartCaptureStep === "quick" ? (language === "he" ? "ניהול מועמדויות" : "Manage applications") : (language === "he" ? "שמירת משרה ב־CARVIO" : "Save a job to CARVIO")} description={smartCaptureStep === "quick" ? (language === "he" ? "תפקיד וחברה מספיקים. את השאר אפשר להשלים אחר כך." : "Role and company are enough. You can fill in the rest later.") : smartCaptureStep === "link" ? (language === "he" ? "הדביקו קישור למשרה. בשלב הבא תבדקו את הפרטים לפני השמירה." : "Paste a job link. You will review the details before saving.") : smartCaptureStep === "review" ? (language === "he" ? "בדקו רק את הפרטים החשובים. אפשר להשלים את השאר בהמשך." : "Review only the essentials. You can complete everything else later.") : (language === "he" ? "ההזדמנות נוספה ל־CARVIO." : "The opportunity is now in CARVIO.")} closeLabel={language === "he" ? "סגירת החלון" : "Close modal"} onClose={resetSmartCapture}>
          <div className="smart-capture">
            {smartCaptureStep !== "quick" && <ol hidden={smartCaptureStep === "success"} aria-label={language === "he" ? "שלבי שמירת המשרה" : "Job save steps"} className="smart-capture-steps"><li aria-current={smartCaptureStep === "link" ? "step" : undefined}><span>1</span>{language === "he" ? "קישור" : "Link"}</li><li aria-current={smartCaptureStep === "review" ? "step" : undefined}><span>2</span>{language === "he" ? "בדיקה" : "Review"}</li><li aria-current={smartCaptureStep === "success" ? "step" : undefined}><span>3</span>{language === "he" ? "שמירה" : "Save"}</li></ol>}
            {smartCaptureStep === "quick" ? <>
              <JobTrackFields language={language} idPrefix="quick-add" value={{ role: applicationDraft.role, company: applicationDraft.company, status: applicationDraft.status === "Applied" ? "Applied" : "Considering" }} onChange={updateQuickAdd} error={smartCaptureError} />
              <div className="job-track-actions"><button className="primary-button job-track-submit" onClick={() => saveQuickAdd()} type="button"><CheckCircle2 className="h-4 w-4" />{applicationDraft.status === "Applied" ? (language === "he" ? "שמירה וסימון כהוגשה" : "Save as applied") : (language === "he" ? "שמירה למעקב" : "Save to tracking")}</button></div>
            </> : smartCaptureStep === "link" ? <>
              <div className="smart-capture-icon"><WandSparkles className="h-7 w-7" /></div>
              <Field label={language === "he" ? "קישור למשרה" : "Job URL"}><input autoFocus className="form-control" onChange={(event) => { setSmartCaptureUrl(event.target.value); setSmartCaptureError(""); }} onKeyDown={(event) => { if (event.key === "Enter") smartCaptureApplication(); }} placeholder="https://www.linkedin.com/jobs/view/…" type="url" value={smartCaptureUrl} /></Field>
              <button type="button" className="secondary-button w-full" onClick={async () => { try { const value = await navigator.clipboard.readText(); if (!/^https?:\/\//i.test(value.trim())) { setSmartCaptureError(language === "he" ? "בלוח ההעתקה לא נמצא קישור למשרה." : "No job URL found on your clipboard."); return; } setSmartCaptureUrl(value.trim()); setSmartCaptureError(""); } catch { setSmartCaptureError(language === "he" ? "לא ניתן לקרוא מהלוח. הדביקו את הקישור בשדה למעלה." : "Clipboard access unavailable. Paste the link above."); } }} >{language === "he" ? "הדבקת קישור מהלוח" : "Paste link from clipboard"}</button>
              <p className="text-xs text-slate-400">{language === "he" ? "בחלק מאתרי המשרות CARVIO יכול לזהות תפקיד ומיקום באופן אוטומטי. אם המידע אינו זמין, משלימים רק את החסר." : "CARVIO can detect role and location from some job boards. Fill only what cannot be verified."}</p>
              <details className="smart-capture-optional"><summary>{language === "he" ? "הוספת תיאור המשרה (אופציונלי)" : "Add the job description (optional)"}</summary><Field label={language === "he" ? "תיאור המשרה" : "Job description"}><textarea className="form-control smart-capture-description" onChange={(event) => setSmartCaptureText(event.target.value)} placeholder={language === "he" ? "אפשר להדביק את תוכן המודעה כדי לשמור צילום מצב ולזהות דרישות." : "Paste the listing to keep a snapshot and detect requirements."} value={smartCaptureText} /></Field></details>
              {smartCaptureText.trim() && <div className="smart-capture-detection"><span>{extractJobRequirements(smartCaptureText).length ? (language === "he" ? `${extractJobRequirements(smartCaptureText).length} דרישות זוהו מקומית. בדקו אותן לפני השמירה.` : `${extractJobRequirements(smartCaptureText).length} requirements detected locally. Review before saving.`) : (language === "he" ? "אין מספיק מידע לזיהוי דרישות ברורות. אפשר להדביק את סעיף הדרישות או להוסיף אותן ידנית." : "Not enough information to identify clear requirements. Paste the requirements section or add them manually.")}</span></div>}
              {smartCaptureError && <p id="capture-error" role="alert" className="form-error">{smartCaptureError}</p>}
              <p>{language === "he" ? "הקישור נשמר כמקור. CARVIO לא ימציא פרטים שלא נמצאו." : "The link stays as the source. CARVIO will not invent missing details."}</p>
              <button className="primary-button w-full" onClick={() => smartCaptureApplication()} type="button"><ArrowRight className="h-4 w-4" />{language === "he" ? "בדיקת הפרטים" : "Review details"}</button>
            </> : smartCaptureStep === "review" ? <>
              <div className="smart-capture-review-heading"><CheckCircle2 className="h-5 w-5" /><div><strong>{language === "he" ? "הקישור נקלט" : "Link captured"}</strong><small>{localizedSearchFilter(applicationDraft.source, language)} · {language === "he" ? "בדקו ותקנו לפי הצורך" : "Review and correct as needed"}</small></div></div>
              {activeView === "search" && !searchDraftChanged && submittedSearch?.role && <p className="text-sm text-slate-500">{language === "he" ? "בדקו את הפרטים המוצעים מול המודעה. כאשר הפרטים זמינים במקור, נציג אותם במקום פרטי החיפוש." : "Check suggested details against the listing. When the source provides details, they replace the search suggestions."}</p>}
              <div className="smart-capture-review-grid">
                <Field label={language === "he" ? "מקור (ניתן לתיקון)" : "Source (editable)"}><input list="capture-source-options" className="form-control" value={language === "he" && ["Company careers", "Company careers page"].includes(applicationDraft.source) ? localizedSearchFilter(applicationDraft.source, language) : applicationDraft.source} onChange={(event) => { const value = event.target.value; setApplicationDraft((current) => ({ ...current, source: language === "he" && value === localizedSearchFilter("Company careers", language) ? (["Company careers", "Company careers page"].includes(current.source) ? current.source : "Company careers") : value })); }} /><datalist id="capture-source-options">{["LinkedIn", "Google", "Company careers", "Manual", "Referral", "Recruiter", "Other"].map(source => <option key={source} value={source} label={localizedSearchFilter(source, language)} />)}</datalist></Field>
                <Field label={language === "he" ? "תפקיד (חובה)" : "Role (required)"}><input autoFocus={!applicationDraft.role} id="capture-role" aria-invalid={Boolean(smartCaptureError) && !applicationDraft.role.trim()} aria-describedby={smartCaptureError ? "capture-error" : undefined} className="form-control" onChange={(event) => { captureEditedFields.current.add("role"); setApplicationDraft((current) => ({ ...current, role: event.target.value })); setSmartCaptureError(""); }} placeholder={language === "he" ? "למשל: מנהל/ת משאבי אנוש" : "Senior HR Business Partner"} value={applicationDraft.role} /></Field>
                <Field label={language === "he" ? "חברה (חובה)" : "Company (required)"}><input autoFocus={Boolean(applicationDraft.role)} id="capture-company" aria-invalid={Boolean(smartCaptureError) && !applicationDraft.company.trim()} aria-describedby={smartCaptureError ? "capture-error" : undefined} className="form-control" onChange={(event) => { captureEditedFields.current.add("company"); setApplicationDraft((current) => ({ ...current, company: event.target.value })); setSmartCaptureError(""); }} placeholder={language === "he" ? "שם החברה" : "Company name"} value={applicationDraft.company} /></Field>
                <Field label={language === "he" ? "מיקום (אופציונלי)" : "Location (optional)"}><input className="form-control" onChange={(event) => { captureEditedFields.current.add("location"); setApplicationDraft((current) => ({ ...current, location: event.target.value })); }} placeholder={language === "he" ? "עיר או אזור" : "City or area"} value={applicationDraft.location} /></Field>
                <Field label={language === "he" ? "שלב" : "Stage"}><select className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, status: event.target.value as ApplicationStatus }))} value={applicationDraft.status}>{["Considering", "Applied"].map((status) => <option key={status} value={status}>{statusLabel(status as ApplicationStatus)}</option>)}</select></Field>
                <Field label={applications.length === 0 ? (language === "he" ? "הפעולה הבאה (חובה)" : "Next action (required)") : (language === "he" ? "הפעולה הבאה (אופציונלי)" : "Next action (optional)")}><input className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, nextStep: event.target.value, captureNextStepEdited: true }))} value={applicationDraft.nextStep} /></Field>
                <Field label={applications.length === 0 ? (language === "he" ? "מתי ממשיכים? (חובה)" : "When will you continue? (required)") : (language === "he" ? "תאריך ושעת יעד (אופציונלי)" : "Due date and time (optional)")}><input className="form-control" type="datetime-local" onInput={(event) => { const nextStepDue = event.currentTarget.value; setApplicationDraft((current) => ({ ...current, nextStepDue })); }} value={applicationDraft.nextStepDue} /></Field>
              </div>
              {applicationDraft.jobDescription.trim() && <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3"><p className="text-sm font-semibold text-emerald-200">{language === "he" ? "תיאור המשרה יישמר עם המועמדות" : "Job description will be saved with this application"}</p><p className="mt-1 text-xs text-slate-300">{language === "he" ? "כך תוכלו לחזור לדרישות גם אם המודעה תוסר. התוכן מבוסס על הטקסט שהדבקתם." : "Revisit the requirements even if the listing disappears. Based on the text you pasted."}</p><details className="mt-2"><summary className="cursor-pointer text-sm text-white">{language === "he" ? "תצוגה מקדימה של התיאור" : "Preview description"}</summary><p className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap text-xs text-slate-200">{applicationDraft.jobDescription}</p></details></div>}
              {!applicationDraft.jobDescription.trim() && <p className="text-xs text-amber-200">{language === "he" ? "לא נשמר תיאור משרה. אם תרצו לחזור לדרישות גם אחרי שהמודעה תוסר, חזרו לשלב הקודם והדביקו את תיאור המשרה." : "No job description saved. To retain requirements after the listing disappears, go back and paste the description."}</p>}
              {smartCaptureError && <p id="capture-error" role="alert" className="form-error">{smartCaptureError}</p>}
              <div className="smart-capture-review-actions"><button className="secondary-button" onClick={() => { setSmartCaptureStep("link"); setSmartCaptureError(""); }} type="button">{language === "he" ? "חזרה" : "Back"}</button><button className="secondary-button" onClick={openCapturedApplicationDetails} type="button">{language === "he" ? "פרטים נוספים" : "More details"}</button><button className="primary-button" onClick={() => saveSmartCapture()} type="button"><CheckCircle2 className="h-4 w-4" />{language === "he" ? "שמירת המשרה" : "Save job"}</button></div>
              <JobAvailabilityCheck url={applicationDraft.jobUrl} language={language} onVerifiedDetails={applyVerifiedCaptureDetails} />
            </> : <div className="smart-capture-success">{firstSaveInvite}<div className="smart-capture-success-icon"><CheckCircle2 className="h-9 w-9" /></div><div><strong>{applicationDraft.role}</strong><span>{applicationDraft.company}</span></div><p className="job-track-status-line" data-testid="capture-saved-status">{language === "he" ? "נוספה ללוח המעקב · מצב: " : "Added to your board · Status: "}<strong>{statusLabel(applicationDraft.status)}</strong></p><p>{applicationDraft.nextStep.trim() ? (language === "he" ? `הצעד הבא שלכם מוכן: ${applicationDraft.nextStep}` : `Your next move is ready: ${applicationDraft.nextStep}`) : (language === "he" ? "המשרה נשמרה. אפשר להגדיר פעולה הבאה כשתהיו מוכנים." : "Your job is saved. Set a next action when you are ready.")}{applicationDraft.nextStepDue && <small style={{ display: "block", marginTop: 4 }}><bdi dir={language === "he" ? "rtl" : "ltr"} style={{ whiteSpace: "nowrap" }}>{formatDate(language, applicationDraft.nextStepDue, true)}</bdi> · {language === "he" ? "כשתחזרו, הפעולה תחכה לכם בסקירה." : "When you return, this move will be waiting in Overview."}</small>}</p><div className="grid gap-3" data-testid="capture-career-tools">
<button className="primary-button" type="button" onClick={() => { resetSmartCapture(); openCvSupport(applicationDraft as Application, true); }}>{language === "he" ? "התאמת קורות חיים" : "Match CV"}</button>
<button className="secondary-button" type="button" onClick={() => { resetSmartCapture(); openOutreachForApplication(applicationDraft as Application); }}>{language === "he" ? "כתיבת פנייה" : "Write outreach"}</button>
<button className="secondary-button" type="button" onClick={() => { resetSmartCapture(); openInterviewPreparation(applicationDraft as Application, "workspace"); }}>{language === "he" ? "הכנה לראיון" : "Prepare for interview"}</button>
</div><button className="primary-button" onClick={openSavedCapture} type="button">{language === "he" ? "פתיחת המועמדות בלוח" : "Open it on my board"}<ArrowRight className="h-4 w-4" /></button><div className="smart-capture-share"><span>{language === "he" ? "מכירים מישהו שזה יעזור לו?" : "Know someone this could help?"}</span><button onClick={() => void shareCarvio("whatsapp")} type="button">WhatsApp</button><button onClick={() => void shareCarvio("copy")} type="button">{language === "he" ? "העתקת קישור" : "Copy link"}</button></div><button className="smart-capture-not-now" onClick={resetSmartCapture} type="button">{language === "he" ? "חזרה לסקירה" : "Back to overview"}</button></div>}
          </div>
        </Modal>
      )
  );
}

type QuickUpdateProps = WorkspaceProps<
  | "applications"
  | "applyQuickUpdate"
  | "completeApplicationAction"
  | "language"
  | "quickUpdateDraft"
  | "quickUpdateId"
  | "setNotice"
  | "setQuickUpdateDraft"
  | "setQuickUpdateId"
  | "statusLabel"
>;

export function QuickUpdate({ workspace }: QuickUpdateProps) {
  const {
    applications,
    applyQuickUpdate,
    completeApplicationAction,
    language,
    quickUpdateDraft,
    quickUpdateId,
    setNotice,
    setQuickUpdateDraft,
    setQuickUpdateId,
    statusLabel,
  } = workspace;
  return (
    quickUpdateId && quickUpdateDraft && (
        <Modal title={language === "he" ? "עדכון מהיר" : "Quick update"} description={language === "he" ? "עדכנו רק את מה שהשתנה. כל שינוי נשמר מיד ומעדכן את לוח הבקרה והתובנות." : "Change only what moved. Every update saves immediately and refreshes the dashboard and Insights."} closeLabel={language === "he" ? "סגירת החלון" : "Close modal"} onClose={() => { setQuickUpdateId(null); setQuickUpdateDraft(null); }}>
          <div className="quick-update-panel">
            <figure className="workflow-illustration workflow-illustration-compact"><Image alt={language === "he" ? "איור של כרטיס תהליך ורמזור ברור" : "Illustration of a process card and clear traffic light"} fill sizes="150px" src="/carvio-quick-update-v1.jpg" /></figure>
            <div className="quick-update-fields">
              <Field label={language === "he" ? "שלב הגיוס" : "Hiring stage"}><select className="form-control" onChange={(event) => applyQuickUpdate({ status: event.target.value as ApplicationStatus })} value={quickUpdateDraft.status}>{applicationStatuses.filter((status) => status !== "Follow-up due" || quickUpdateDraft.status === status).map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}</select></Field>
              <TrafficLightPicker label={language === "he" ? "מצב השלב" : "Stage signal"} language={language} onChange={(trafficLight) => applyQuickUpdate({ trafficLight })} value={quickUpdateDraft.trafficLight} />
              <div className="grid gap-3 sm:grid-cols-[1fr_190px]"><Field label={language === "he" ? "הפעולה הבאה" : "Next action"}><input className="form-control" onChange={(event) => applyQuickUpdate({ nextStep: event.target.value })} value={quickUpdateDraft.nextStep} /></Field><Field label={language === "he" ? "תאריך ושעת יעד" : "Due date and time"}><input className="form-control" onChange={(event) => applyQuickUpdate({ nextStepDue: event.target.value })} type="datetime-local" value={quickUpdateDraft.nextStepDue} /></Field></div>
              <div className="quick-update-meeting"><div><CalendarPlus className="h-4 w-4" /><strong>{language === "he" ? "ראיון או פגישה" : "Interview or meeting"}</strong></div><div className="grid gap-3 sm:grid-cols-2"><Field label={language === "he" ? "סוג האירוע" : "Event type"}><input className="form-control" list="application-event-options" onChange={(event) => applyQuickUpdate({ eventType: event.target.value })} value={quickUpdateDraft.eventType} /></Field><Field label={language === "he" ? "תאריך ושעה" : "Date and time"}><input className="form-control" onChange={(event) => applyQuickUpdate({ eventDateTime: event.target.value })} type="datetime-local" value={quickUpdateDraft.eventDateTime} /></Field></div></div>
            </div>
            <div className="quick-update-actions"><button className="secondary-button" onClick={() => { const application = applications.find((item) => item.id === quickUpdateId); if (application) completeApplicationAction(application); setQuickUpdateDraft((current) => current ? { ...current, nextStep: "", nextStepDue: "" } : current); }} type="button"><CheckCircle2 className="h-4 w-4" />{language === "he" ? "סימון פעולת ההמשך כבוצעה" : "Mark follow-up complete"}</button><button className="primary-button" onClick={() => { setNotice(language === "he" ? "העדכון נשמר ומתבטא בכל Carvio." : "Update saved across Carvio."); setQuickUpdateId(null); setQuickUpdateDraft(null); }} type="button">{language === "he" ? "סיום" : "Done"}</button></div>
          </div>
        </Modal>
      )
  );
}

type ApplicationEditorProps = WorkspaceProps<
  | "applicationDraft"
  | "applicationValidationAttempted"
  | "detectDraftRequirements"
  | "editingApplicationId"
  | "language"
  | "mergeDraftRequirement"
  | "replaceDraftRequirements"
  | "saveApplication"
  | "setApplicationDraft"
  | "setApplicationValidationAttempted"
  | "setShowApplicationDetails"
  | "setShowApplicationModal"
  | "showApplicationDetails"
  | "showApplicationModal"
  | "splitDraftRequirement"
  | "statusLabel"
  | "updateDraftRequirement"
  | "uploadCompanyLogo"
>;

export function ApplicationEditor({ workspace }: ApplicationEditorProps) {
  const {
    applicationDraft,
    applicationValidationAttempted,
    detectDraftRequirements,
    editingApplicationId,
    language,
    mergeDraftRequirement,
    replaceDraftRequirements,
    saveApplication,
    setApplicationDraft,
    setApplicationValidationAttempted,
    setShowApplicationDetails,
    setShowApplicationModal,
    showApplicationDetails,
    showApplicationModal,
    splitDraftRequirement,
    statusLabel,
    updateDraftRequirement,
    uploadCompanyLogo,
  } = workspace;
  return (
    showApplicationModal && (
        <Modal title={language === "he" ? (editingApplicationId ? "עריכת מועמדות" : "הוספה למעקב") : (editingApplicationId ? "Edit application" : "Add to tracking")} description={language === "he" ? "תעדו את ההזדמנות, מצב התהליך, לוחות הזמנים והצעד הבא." : "Capture the opportunity, its signal, timing, and your next move."} closeLabel={language === "he" ? "סגירת החלון" : "Close modal"} onClose={() => setShowApplicationModal(false)}>
          <form className="application-form-compact space-y-4" onInvalid={() => setApplicationValidationAttempted(true)} onSubmit={saveApplication}>
            {!editingApplicationId && <div className="workflow-help"><figure className="workflow-illustration"><Image alt={language === "he" ? "איור של הוספת מועמדות במהירות למסלול מסודר" : "Illustration of quickly adding an application to an organized path"} fill sizes="180px" src="/carvio-fast-capture-v1.jpg" /></figure><div><strong>{language === "he" ? "מתחילים רק במה שחשוב עכשיו" : "Start with only what matters now"}</strong><small>{language === "he" ? "חברה, תפקיד והפעולה הבאה. אפשר להשלים פרטים נוספים בהמשך." : "Company and role are required. Next action and other details can be added now or later."}</small></div></div>}
            <datalist id="application-source-options">{["LinkedIn", "Company careers page", "Referral", "Recruiter", "Indeed", "Google Jobs", "Networking", "Job board", "Other"].map((option) => <option key={option} value={option} />)}</datalist>
            <datalist id="application-action-options">{["Prepare for interview", "Send follow-up", "Complete assignment", "Research company", "Contact recruiter", "Contact hiring manager", "Ask for referral", "Wait for response", "Review offer"].map((option) => <option key={option} value={option} />)}</datalist>
            <datalist id="application-event-options">{["Recruiter screen", "Hiring manager interview", "Professional interview", "HR interview", "Panel interview", "Assignment", "Presentation", "Offer conversation", "Follow-up call"].map((option) => <option key={option} value={option} />)}</datalist>
            <datalist id="process-stage-options">{["Application submitted", "Initial screen", "Recruiter call", "Hiring manager interview", "Professional interview", "Assignment", "Panel interview", "References", "Offer", "Closed"].map((option) => <option key={option} value={option} />)}</datalist>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={language === "he" ? "חברה (חובה)" : "Company (required)"}><input autoFocus id="application-company" aria-invalid={applicationValidationAttempted && !applicationDraft.company.trim()} aria-describedby={applicationValidationAttempted && !applicationDraft.company.trim() ? "application-company-error" : undefined} className="form-control" onChange={(e) => setApplicationDraft({ ...applicationDraft, company: e.target.value })} required value={applicationDraft.company} />{applicationValidationAttempted && !applicationDraft.company.trim() && <span role="alert" id="application-company-error" className="text-sm text-rose-400">{language === "he" ? "יש להזין שם החברה." : "Enter the company name."}</span>}</Field>
              <Field label={language === "he" ? "תפקיד (חובה)" : "Role (required)"}><input id="application-role" aria-invalid={applicationValidationAttempted && !applicationDraft.role.trim()} aria-describedby={applicationValidationAttempted && !applicationDraft.role.trim() ? "application-role-error" : undefined} className="form-control" onChange={(e) => setApplicationDraft({ ...applicationDraft, role: e.target.value })} required value={applicationDraft.role} />{applicationValidationAttempted && !applicationDraft.role.trim() && <span role="alert" id="application-role-error" className="text-sm text-rose-400">{language === "he" ? "יש להזין שם התפקיד." : "Enter the role title."}</span>}</Field>
            </div>
            <div className="application-stage-signal">
              <Field label={language === "he" ? "שלב הגיוס" : "Hiring stage"}><select className="form-control" onChange={(e) => { const status = e.target.value as ApplicationStatus; setApplicationDraft((current) => ({ ...current, status, ...(status === "Applied" && !current.appliedDate ? { appliedDate: new Date().toISOString().slice(0, 10) } : {}) })); }} value={applicationDraft.status}>{applicationStatuses.filter((status) => status !== "Follow-up due" || applicationDraft.status === status).map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}</select></Field>
              <p className="text-sm leading-6 text-slate-400 sm:col-span-2">{language === "he" ? "שלב הגיוס מתאר היכן אתם בתהליך. הפעולה הבאה היא מה שתרצו לעשות עכשיו." : "Hiring stage is where you are in the process. Next action is what you plan to do next."}</p>
              <details className="sm:col-span-2"><summary className="cursor-pointer text-sm font-semibold">{language === "he" ? "מצב נוכחי (אופציונלי)" : "Current situation (optional)"}</summary><div className="mt-3"><TrafficLightPicker label={language === "he" ? "למשל: ממתין לתשובה" : "For example: waiting for a reply"} language={language} onChange={(trafficLight) => setApplicationDraft((current) => ({ ...current, trafficLight }))} value={applicationDraft.trafficLight} /></div></details>
            </div>
            <div className="grid gap-4 sm:grid-cols-[1fr_210px]"><Field label={language === "he" ? "הפעולה הבאה (אופציונלי)" : "Next action (optional)"}><input className="form-control" id="application-next-action" list="application-action-options" onChange={(e) => setApplicationDraft({ ...applicationDraft, nextStep: e.target.value, captureNextStepEdited: true })} placeholder={language === "he" ? "בחרו הצעה או כתבו פעולה" : "Choose a suggestion or type an action"} value={applicationDraft.nextStep} /></Field><Field label={language === "he" ? "תאריך ושעת יעד" : "Due date and time"}><input className="form-control" onChange={(e) => setApplicationDraft({ ...applicationDraft, nextStepDue: e.target.value })} type="datetime-local" value={applicationDraft.nextStepDue} /></Field></div>
            <button aria-expanded={showApplicationDetails} className="progressive-toggle" onClick={() => setShowApplicationDetails((current) => !current)} type="button"><span><Sparkles className="h-4 w-4" /><strong>{language === "he" ? (showApplicationDetails ? "הסתרת פרטים נוספים" : "הוספת פרטים נוספים") : (showApplicationDetails ? "Hide optional details" : "Add more details")}</strong><small>{language === "he" ? "שכר, מקור, פגישה, הערות וקישור למשרה" : "Salary, source, event, notes and job link"}</small></span><ChevronDown className={`h-5 w-5 transition ${showApplicationDetails ? "rotate-180" : ""}`} /></button>
            {showApplicationDetails && <div className="progressive-content space-y-5">
            <div className="company-logo-picker company-logo-picker-compact">
              <div aria-hidden="true" className={`company-logo-preview ${applicationDraft.logoUrl ? "company-logo-preview-image" : ""}`} style={applicationDraft.logoUrl ? { backgroundImage: `url("${applicationDraft.logoUrl}")` } : undefined}>{applicationDraft.logoUrl ? "" : applicationDraft.company.slice(0, 1).toUpperCase() || "🏢"}</div>
              <div className="min-w-0 flex-1">
                <Field label={language === "he" ? "אתר החברה או לוגו" : "Company website or logo"}><input className="form-control" onChange={(event) => { const companyWebsite = event.target.value; const existingIsAutomatic = !applicationDraft.logoUrl || applicationDraft.logoUrl.includes("google.com/s2/favicons"); setApplicationDraft((current) => ({ ...current, companyWebsite, logoUrl: existingIsAutomatic ? companyLogoFromWebsite(companyWebsite) : current.logoUrl })); }} onBlur={() => { if (applicationDraft.companyWebsite && !applicationDraft.logoUrl) setApplicationDraft((current) => ({ ...current, logoUrl: companyLogoFromWebsite(current.companyWebsite) })); }} placeholder="company.com" value={applicationDraft.companyWebsite} /></Field>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button className="logo-choice-button" disabled={!applicationDraft.companyWebsite} onClick={() => setApplicationDraft((current) => ({ ...current, logoUrl: companyLogoFromWebsite(current.companyWebsite) }))} type="button"><Sparkles className="h-3.5 w-3.5" />{language === "he" ? "לוגו מהאתר" : "Website logo"}</button>
                  <label className="logo-choice-button"><UploadCloud className="h-3.5 w-3.5" />{language === "he" ? "העלאת לוגו" : "Upload logo"}<input accept="image/*" className="sr-only" onChange={uploadCompanyLogo} type="file" /></label>
                  <button className="logo-choice-button" onClick={() => setApplicationDraft((current) => ({ ...current, logoUrl: "" }))} type="button"><X className="h-3.5 w-3.5" />{language === "he" ? "ללא לוגו" : "No logo"}</button>
                </div>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2"><Field label={language === "he" ? "עיר / מיקום" : "City / location"}><input className="form-control" onChange={(e) => setApplicationDraft({ ...applicationDraft, location: e.target.value })} value={applicationDraft.location} /></Field><Field label={language === "he" ? "מדינה" : "Country"}><input className="form-control" onChange={(e) => setApplicationDraft({ ...applicationDraft, country: e.target.value })} value={applicationDraft.country} /></Field></div>
            <Field label={language === "he" ? "קישור למשרה" : "Job link"}><input className="form-control" id="application-job-url" onChange={(e) => setApplicationDraft({ ...applicationDraft, jobUrl: e.target.value })} placeholder="https://…" type="url" value={applicationDraft.jobUrl} /></Field>
            <section className="application-snapshot-fields">
              <div><p><FileText className="h-4 w-4" />{language === "he" ? "צילום מצב של המשרה" : "Job snapshot"}</p><small>{language === "he" ? "הטקסט המקורי נשמר כמקור אמת. הדרישות המסודרות נשארות נפרדות וניתנות לעריכה." : "The original text stays as the source of truth. Organized requirements remain separate and editable."}</small></div>
              <Field label={language === "he" ? "תיאור המשרה המקורי" : "Original job description"}><textarea className="form-control min-h-32 resize-y" id="application-job-description" onChange={(e) => setApplicationDraft({ ...applicationDraft, jobDescription: e.target.value })} placeholder={language === "he" ? "הדביקו את תוכן המודעה כפי שפורסם" : "Paste the listing exactly as published"} value={applicationDraft.jobDescription} /></Field>
              <div className="requirements-detection-bar"><div><strong>{language === "he" ? "חילוץ דרישות מקומי" : "Local requirement extraction"}</strong><small>{language === "he" ? "הצעות מתוך רשימות, משפטים ונקודה־פסיק. בדקו שאין חוסרים; המקור נשמר." : "Suggestions from lists, sentences, and semicolons. Review for omissions; your original text is preserved."}</small></div><button className="secondary-button" disabled={!applicationDraft.jobDescription.trim()} onClick={detectDraftRequirements} type="button"><WandSparkles className="h-4 w-4" />{language === "he" ? "זיהוי וסידור דרישות" : "Detect and organize"}</button></div>
              <Field label={language === "he" ? "דרישות מסודרות" : "Organized requirements"}><textarea className="form-control min-h-24 resize-y" id="application-requirements" onChange={(e) => { const requirements = e.target.value; setApplicationDraft((current) => ({ ...current, requirements, requirementEvidence: syncRequirementEvidence(requirements, current.requirementEvidence) })); }} placeholder={language === "he" ? "דרישה אחת בכל שורה, או טקסט המופרד בנקודה־פסיק" : "One requirement per line, or text separated by semicolons"} value={applicationDraft.requirements} /></Field>
              <div className="requirement-evidence-editor">
                <div className="requirement-editor-heading"><div><p><Target className="h-4 w-4" />{language === "he" ? "עורך דרישות וראיות" : "Requirements and evidence editor"}</p><small>{language === "he" ? "תקנו ניסוח, סווגו, פצלו או מזגו—והוסיפו רק ראיות אמיתיות." : "Refine, categorize, split, or merge—and add only real evidence."}</small></div><button className="text-button" onClick={() => replaceDraftRequirements([...applicationDraft.requirementEvidence, { requirement: language === "he" ? "דרישה חדשה" : "New requirement", evidence: "", category: "Other" }])} type="button"><Plus className="h-4 w-4" />{language === "he" ? "הוספת דרישה" : "Add requirement"}</button></div>
                {applicationDraft.requirementEvidence.length === 0 ? <p className="requirements-empty">{language === "he" ? "הדביקו תיאור ולחצו על זיהוי, או הוסיפו דרישה ידנית." : "Paste a description and detect requirements, or add one manually."}</p> : applicationDraft.requirementEvidence.map((item, index) => <article className="requirement-editor-row" key={index}>
                  <div className="requirement-editor-main"><input aria-label={language === "he" ? `דרישה ${index + 1}` : `Requirement ${index + 1}`} className="form-control" onChange={(event) => updateDraftRequirement(index, { requirement: event.target.value })} value={item.requirement} /><select aria-label={language === "he" ? `סוג דרישה ${index + 1}` : `Requirement ${index + 1} category`} className="form-control requirement-category" onChange={(event) => updateDraftRequirement(index, { category: event.target.value as RequirementCategory })} value={item.category || requirementCategory(item.requirement)}>{(["Experience", "Skills", "Tools", "Education", "Other"] as RequirementCategory[]).map((category) => <option key={category} value={category}>{language === "he" ? ({ Experience: "ניסיון", Skills: "כישורים", Tools: "כלים", Education: "השכלה", Other: "אחר" } as Record<RequirementCategory, string>)[category] : category}</option>)}</select></div>
                  <textarea aria-label={language === "he" ? `ראיה לדרישה ${index + 1}` : `Evidence for requirement ${index + 1}`} className="form-control" id={index === 0 ? "application-evidence" : undefined} onChange={(event) => updateDraftRequirement(index, { evidence: event.target.value })} placeholder={language === "he" ? "דוגמה, הישג או תוצאה מהניסיון שלכם (אופציונלי)" : "Example, achievement, or result from your experience (optional)"} value={item.evidence} />
                  <div className="requirement-row-actions"><button disabled={splitRequirementText(item.requirement).length < 2} onClick={() => splitDraftRequirement(index)} type="button">{language === "he" ? "פיצול" : "Split"}</button><button disabled={index === 0} onClick={() => mergeDraftRequirement(index)} type="button">{language === "he" ? "מיזוג לקודמת" : "Merge above"}</button><button aria-label={language === "he" ? `מחיקת דרישה ${index + 1}` : `Delete requirement ${index + 1}`} onClick={() => replaceDraftRequirements(applicationDraft.requirementEvidence.filter((_, itemIndex) => itemIndex !== index))} type="button"><Trash2 className="h-3.5 w-3.5" />{language === "he" ? "מחיקה" : "Delete"}</button></div>
                </article>)}
              </div>
            </section>
            <div className="grid gap-4 sm:grid-cols-2"><Field label={language === "he" ? "מקור" : "Source"}><input className="form-control" list="application-source-options" onChange={(e) => setApplicationDraft({ ...applicationDraft, source: e.target.value })} placeholder={language === "he" ? "בחרו או כתבו מקור" : "Choose or type a source"} value={applicationDraft.source} /></Field><Field label={applicationDraft.status === "Considering" ? (language === "he" ? "תאריך שמירה" : "Saved date") : (language === "he" ? "תאריך הגשה" : "Applied date")}><input className="form-control" onChange={(e) => setApplicationDraft({ ...applicationDraft, appliedDate: e.target.value })} type="date" value={applicationDraft.appliedDate} /></Field></div>
            <div className="grid gap-4 sm:grid-cols-2"><Field label={language === "he" ? "רמת התאמה" : "Fit level"}><select className="form-control" onChange={(e) => setApplicationDraft({ ...applicationDraft, priority: e.target.value as ApplicationDraft["priority"] })} value={applicationDraft.priority}>{priorities.map((priority) => <option key={priority} value={priority}>{language === "he" ? ({ Low: "נמוכה", Medium: "בינונית", High: "גבוהה" } as Record<string, string>)[priority] : priority}</option>)}</select></Field><Field label={language === "he" ? "מודל עבודה" : "Work model"}><select className="form-control" onChange={(e) => setApplicationDraft({ ...applicationDraft, workModel: e.target.value as ApplicationDraft["workModel"] })} value={applicationDraft.workModel}>{workModels.map((model) => <option key={model || "unset"} value={model}>{model || (language === "he" ? "לא צוין" : "Not specified")}</option>)}</select></Field></div>
            <Field label={language === "he" ? "איש או אשת קשר בחברה" : "Company contact"}><input className="form-control" id="application-contact" onChange={(e) => setApplicationDraft({ ...applicationDraft, contactName: e.target.value })} placeholder={language === "he" ? "מגייסת, מנהל מגייס או רפרל" : "Recruiter, hiring manager, or referral"} value={applicationDraft.contactName} /></Field>
            <div className="grid gap-4 sm:grid-cols-[110px_1fr_1fr]"><Field label={language === "he" ? "מטבע" : "Currency"}><select className="form-control" onChange={(e) => setApplicationDraft({ ...applicationDraft, salaryCurrency: e.target.value as ApplicationDraft["salaryCurrency"] })} value={applicationDraft.salaryCurrency}>{["ILS", "USD", "EUR", "GBP", "Other"].map((currency) => <option key={currency}>{currency}</option>)}</select></Field><Field label={language === "he" ? "ציפיות שכר" : "Salary expectation"}><input className="form-control" inputMode="decimal" onChange={(e) => setApplicationDraft({ ...applicationDraft, salary: e.target.value })} value={applicationDraft.salary} /></Field><Field label={language === "he" ? "טווח החברה" : "Company budget range"}><input className="form-control" onChange={(e) => setApplicationDraft({ ...applicationDraft, budgetRange: e.target.value })} value={applicationDraft.budgetRange} /></Field></div>
            {(applicationDraft.status === "Offer" || applicationDraft.status === "Accepted" || applicationDraft.offerDetails.decisionOutcome !== "Undecided") && <section className="offer-terms-editor"><div><p><Scale className="h-4 w-4" />{language === "he" ? "תנאי ההצעה המאומתים" : "Verified offer terms"}</p><small>{language === "he" ? "העתיקו רק פרטים מההצעה הכתובה או כאלה שאומתו מול החברה. כל השדות אופציונליים." : "Enter only terms from the written offer or details confirmed by the company. Every field is optional."}</small></div><div className="grid gap-4 sm:grid-cols-[110px_1fr_1fr]"><Field label={language === "he" ? "מטבע ההצעה" : "Offer currency"}><select className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, currency: event.target.value as OfferDetails["currency"] } }))} value={applicationDraft.offerDetails.currency}>{["ILS", "USD", "EUR", "GBP", "Other"].map((currency) => <option key={currency}>{currency}</option>)}</select></Field><Field label={language === "he" ? "שכר בסיס מוצע" : "Offered base salary"}><input className="form-control" inputMode="decimal" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, baseSalary: event.target.value } }))} value={applicationDraft.offerDetails.baseSalary} /></Field><Field label={language === "he" ? "בונוס / משתנה" : "Bonus / variable"}><input className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, bonus: event.target.value } }))} value={applicationDraft.offerDetails.bonus} /></Field></div><div className="grid gap-4 sm:grid-cols-2"><Field label={language === "he" ? "הון / מניות" : "Equity"}><input className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, equity: event.target.value } }))} value={applicationDraft.offerDetails.equity} /></Field><Field label={language === "he" ? "תפקיד או דרגה מוצעים" : "Offered title or level"}><input className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, titleLevel: event.target.value } }))} value={applicationDraft.offerDetails.titleLevel} /></Field></div><Field label={language === "he" ? "הטבות" : "Benefits"}><textarea className="form-control min-h-20 resize-y" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, benefits: event.target.value } }))} value={applicationDraft.offerDetails.benefits} /></Field><div className="grid gap-4 sm:grid-cols-3"><Field label={language === "he" ? "תאריך התחלה" : "Start date"}><input className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, startDate: event.target.value } }))} type="date" value={applicationDraft.offerDetails.startDate} /></Field><Field label={language === "he" ? "מועד החלטה רשמי" : "Official response deadline"}><input className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, responseDeadline: event.target.value } }))} type="date" value={applicationDraft.offerDetails.responseDeadline} /></Field><Field label={language === "he" ? "מודל עבודה מאומת" : "Confirmed work model"}><input className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, workModel: event.target.value } }))} value={applicationDraft.offerDetails.workModel} /></Field></div><Field label={language === "he" ? "תנאים מאומתים נוספים" : "Additional verified terms"}><textarea className="form-control min-h-20 resize-y" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, additionalTerms: event.target.value } }))} value={applicationDraft.offerDetails.additionalTerms} /></Field><Field label={language === "he" ? "תאריך אימות אחרון" : "Last verified date"}><input className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, verifiedAt: event.target.value } }))} type="date" value={applicationDraft.offerDetails.verifiedAt} /></Field><div className="negotiation-editor"><div><p><MessagesSquare className="h-4 w-4" />{language === "he" ? "מעקב משא ומתן" : "Negotiation tracker"}</p><small>{language === "he" ? "תעדו רק בקשות ותוצאות אמיתיות. שדה ריק נשאר לא ידוע." : "Record only real requests and outcomes. A blank field remains unknown."}</small></div><div className="negotiation-editor-list">{applicationDraft.offerDetails.negotiationTopics.map((item) => <article key={item.id}><strong>{negotiationTopicLabel(item.topic, language)}</strong><select aria-label={`${negotiationTopicLabel(item.topic, language)} — ${language === "he" ? "סטטוס" : "status"}`} className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, negotiationTopics: current.offerDetails.negotiationTopics.map((entry) => entry.id === item.id ? { ...entry, status: event.target.value as NegotiationStatus } : entry) } }))} value={item.status}>{(["Not discussed", "In discussion", "Agreed", "Declined"] as NegotiationStatus[]).map((status) => <option key={status} value={status}>{negotiationStatusLabel(status, language)}</option>)}</select><input aria-label={`${negotiationTopicLabel(item.topic, language)} — ${language === "he" ? "הצעה מקורית" : "original"}`} className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, negotiationTopics: current.offerDetails.negotiationTopics.map((entry) => entry.id === item.id ? { ...entry, original: event.target.value } : entry) } }))} placeholder={language === "he" ? "הצעה מקורית" : "Original"} value={item.original} /><input aria-label={`${negotiationTopicLabel(item.topic, language)} — ${language === "he" ? "יעד" : "target"}`} className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, negotiationTopics: current.offerDetails.negotiationTopics.map((entry) => entry.id === item.id ? { ...entry, target: event.target.value } : entry) } }))} placeholder={language === "he" ? "היעד שלי" : "My target"} value={item.target} /><input aria-label={`${negotiationTopicLabel(item.topic, language)} — ${language === "he" ? "תוצאה" : "outcome"}`} className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, negotiationTopics: current.offerDetails.negotiationTopics.map((entry) => entry.id === item.id ? { ...entry, outcome: event.target.value } : entry) } }))} placeholder={language === "he" ? "מה סוכם" : "Agreed outcome"} value={item.outcome} /></article>)}</div></div><div className="decision-editor"><div><p><CheckCircle2 className="h-4 w-4" />{language === "he" ? "החלטה סופית" : "Final decision"}</p><small>{language === "he" ? "Carvio מתעד את ההחלטה שלכם ואינו מחליט במקומכם." : "Carvio records your decision and never makes it for you."}</small></div><div className="grid gap-4 sm:grid-cols-[1fr_180px]"><Field label={language === "he" ? "סטטוס החלטה" : "Decision status"}><select className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, decisionOutcome: event.target.value as OfferDecisionOutcome } }))} value={applicationDraft.offerDetails.decisionOutcome}>{(["Undecided", "Accepted", "Declined", "More time requested"] as OfferDecisionOutcome[]).map((outcome) => <option key={outcome} value={outcome}>{offerDecisionLabel(outcome, language)}</option>)}</select></Field><Field label={language === "he" ? "תאריך החלטה" : "Decision date"}><input className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, decisionDate: event.target.value } }))} type="date" value={applicationDraft.offerDetails.decisionDate} /></Field></div><Field label={language === "he" ? "נימוק ההחלטה" : "Decision rationale"}><textarea className="form-control min-h-20 resize-y" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, decisionReason: event.target.value } }))} placeholder={language === "he" ? "מה הכריע את ההחלטה? כתבו לעצמכם, לא לאלגוריתם." : "What shaped the decision? Write it for yourself, not an algorithm."} value={applicationDraft.offerDetails.decisionReason} /></Field><Field label={language === "he" ? "מה למדתי מהתהליך" : "What I learned"}><textarea className="form-control min-h-20 resize-y" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, decisionLearning: event.target.value } }))} placeholder={language === "he" ? "תובנה אחת שכדאי לקחת לתהליך הבא" : "One useful insight to carry into the next process"} value={applicationDraft.offerDetails.decisionLearning} /></Field></div></section>}
            <div className="rounded-2xl border border-teal-700/15 bg-teal-700/5 p-4"><p className="mb-4 flex items-center gap-2 text-sm font-semibold text-teal-700"><CalendarPlus className="h-4 w-4" />{language === "he" ? "ראיון או פגישה" : "Interview or meeting"}</p><div className="grid gap-4 sm:grid-cols-2"><Field label={language === "he" ? "סוג האירוע" : "Event type"}><input className="form-control" list="application-event-options" onChange={(e) => setApplicationDraft({ ...applicationDraft, eventType: e.target.value })} placeholder={language === "he" ? "בחרו או כתבו סוג אירוע" : "Choose or type an event"} value={applicationDraft.eventType} /></Field><Field label={language === "he" ? "תאריך ושעה" : "Date & time"}><input className="form-control" onChange={(e) => setApplicationDraft({ ...applicationDraft, eventDateTime: e.target.value })} type="datetime-local" value={applicationDraft.eventDateTime} /></Field></div><p className="mt-3 text-xs leading-5 text-slate-400">{language === "he" ? "לאחר השמירה אפשר להוסיף ל־Google Calendar או להוריד קובץ ‎.ics עבור Apple, Outlook, Samsung ויומנים נוספים." : "After saving, use Google Calendar or download a universal .ics file for Apple, Outlook, Samsung, and other calendars."}</p></div>
            <Field label={language === "he" ? "הערות" : "Notes"}><textarea className="form-control min-h-20 resize-y" onChange={(e) => setApplicationDraft({ ...applicationDraft, notes: e.target.value })} value={applicationDraft.notes} /></Field>
            <div className="process-stage-editor">
              <div className="process-stage-heading"><div><strong>🚦 {language === "he" ? "שלבי התהליך" : "Process stages"}</strong><small>{language === "he" ? "תאריך ורמזור נפרד לכל שלב" : "A date and traffic light for every stage"}</small></div><button className="secondary-button" onClick={() => setApplicationDraft((current) => ({ ...current, processStages: [...current.processStages, { id: makeId("stage"), name: "", date: "", trafficLight: "none" }] }))} type="button"><Plus className="h-4 w-4" />{language === "he" ? "הוספת שלב" : "Add stage"}</button></div>
              {applicationDraft.processStages.length === 0 ? <p className="process-stage-empty">{language === "he" ? "אפשר להוסיף כאן שיחת סינון, ראיון, משימה או כל שלב אחר." : "Add a screen, interview, assignment, or any other stage when needed."}</p> : <div className="process-stage-list">{applicationDraft.processStages.map((stage) => <div className="process-stage-row" key={stage.id}><input aria-label={language === "he" ? "שם השלב" : "Stage name"} className="form-control" list="process-stage-options" onChange={(event) => setApplicationDraft((current) => ({ ...current, processStages: current.processStages.map((item) => item.id === stage.id ? { ...item, name: event.target.value } : item) }))} placeholder={language === "he" ? "בחרו או כתבו שם שלב" : "Choose or type a stage"} value={stage.name} /><input aria-label={language === "he" ? "תאריך השלב" : "Stage date"} className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, processStages: current.processStages.map((item) => item.id === stage.id ? { ...item, date: event.target.value } : item) }))} type="date" value={stage.date} /><select aria-label={language === "he" ? "רמזור השלב" : "Stage traffic light"} className={`form-control stage-signal-select stage-signal-${stage.trafficLight}`} onChange={(event) => setApplicationDraft((current) => ({ ...current, processStages: current.processStages.map((item) => item.id === stage.id ? { ...item, trafficLight: event.target.value as TrafficLight } : item) }))} value={stage.trafficLight}><option value="none">⚪ {language === "he" ? "ללא סטטוס" : "No signal"}</option><option value="green">🟢 {language === "he" ? "עבר / מתקדם" : "Passed / progressing"}</option><option value="yellow">🟡 {language === "he" ? "ממתין" : "Waiting"}</option><option value="red">🔴 {language === "he" ? "נדחה / נסגר" : "Rejected / closed"}</option></select><button aria-label={language === "he" ? "מחיקת שלב" : "Delete stage"} className="icon-button" onClick={() => setApplicationDraft((current) => ({ ...current, processStages: current.processStages.filter((item) => item.id !== stage.id) }))} type="button"><Trash2 className="h-4 w-4" /></button></div>)}</div>}
            </div>
            </div>}
            <div className="modal-actions"><button className="secondary-button" onClick={() => setShowApplicationModal(false)} type="button">{language === "he" ? "ביטול" : "Cancel"}</button><button className="primary-button" type="submit">{language === "he" ? (editingApplicationId ? "שמירת השינויים" : "הוספת המועמדות") : (editingApplicationId ? "Save changes" : "Add application")}</button></div>
          </form>
        </Modal>
      )
  );
}
