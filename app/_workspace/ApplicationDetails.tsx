import { dnaEvidenceLines } from "@/lib/career-dna";
import { interviewSuggestions } from "@/lib/interview-preparation";
import { buildInterviewQuickBrief, interviewBriefReadiness, interviewKinds, type InterviewKind } from "@/lib/interview-quick-brief";
import { EvidenceLinksEditor } from "@/components/evidence-links-editor";
import { readinessStates, safeSourceUrl } from "@/lib/decision-support";
import Image from "next/image";
import { useRef } from "react";
import { localizedSearchFilter } from "@/lib/job-search";
import { ArrowUpRight, CalendarPlus, CheckCircle2, ChevronDown, ChevronRight, CircleAlert, CircleHelp, Copy, Clock3, Download, ExternalLink, FileCheck2, FileText, MessagesSquare, Pencil, Plus, Scale, Search, ShieldCheck, Sparkles, Target, WandSparkles, User as UserIcon, MessageSquare as MessageSquareIcon, Star as StarIcon, Building2 as BuildingIcon } from "lucide-react";

import { InterviewStudio } from "./CareerTools";
import { ApplicationCalendarMenu, Field, Modal } from "./SharedViews";
import { Language, OFFER_REVIEW_ENABLED, TrafficLight, downloadICS, formatDate, googleCalendarUrl, negotiationStatusLabel, negotiationTopicLabel, offerDecisionLabel, outlookCalendarUrl, statusStyles, trafficLightMeta, workspaceActionReason } from "./WorkspaceModel";
import { AiEvidenceForm } from "./WritingTools";
import type { WorkspaceProps } from "./useWorkspace";

type InterviewPreparationDialogProps = WorkspaceProps<
  | "addInterviewSuggestion"
  | "interviewPrepApplication"
  | "interviewPreparationDraft"
  | "interviewPrepFromWorkspace"
  | "language"
  | "resumes"
  | "resumeText"
  | "saveInterviewPreparation"
  | "selectedResumeId"
  | "setInterviewPrepApplicationId"
  | "setInterviewPreparationDraft"
  | "setNotice"
  | "setWorkspaceApplicationId"
  | "updateQuickInterviewChoice"
  | "userProfile"
>;

export function InterviewPreparationDialog({ workspace }: InterviewPreparationDialogProps) {
  const {
    addInterviewSuggestion,
    interviewPrepApplication,
    interviewPreparationDraft,
    interviewPrepFromWorkspace,
    language,
    resumes,
    resumeText,
    saveInterviewPreparation,
    selectedResumeId,
    setInterviewPrepApplicationId,
    setInterviewPreparationDraft,
    setNotice,
    setWorkspaceApplicationId,
    updateQuickInterviewChoice,
    userProfile,
  } = workspace;
  return (
    interviewPrepApplication && (
        <Modal title={language === "he" ? "מרכז הכנה לראיון" : "Interview preparation workspace"} description={`${interviewPrepApplication.role} · ${interviewPrepApplication.company}`} closeLabel={language === "he" ? "סגירת מרכז ההכנה" : "Close preparation workspace"} onClose={() => { setInterviewPrepApplicationId(null); if (interviewPrepFromWorkspace) setWorkspaceApplicationId(interviewPrepApplication.id); }} wide>
          <div className="interview-preparation-editor">
            <header><div><span>{language === "he" ? "הכנה ממוקדת ואמיתית" : "Focused, evidence-led preparation"}</span><h3>{interviewPrepApplication.eventType || (language === "he" ? "הראיון הבא" : "Your next interview")}</h3><p>{interviewPrepApplication.eventDateTime ? formatDate(language, interviewPrepApplication.eventDateTime, true) : (language === "he" ? "לא נקבע מועד — אפשר להתחיל להתכונן כבר עכשיו." : "No date is set—you can still start preparing now.")}</p></div><figure className="workflow-illustration workflow-illustration-compact"><Image alt={language === "he" ? "איור של הכנה רגועה לראיון" : "Illustration of calm interview preparation"} fill sizes="150px" src="/carvio-interview-preparation-v1.jpg" /></figure></header>
            {(() => {
              const he = language === "he";
              const cvForStatus = (interviewPrepApplication.linkedResumeId ? resumes.find(item => item.id === interviewPrepApplication.linkedResumeId)?.extractedText : "") || (resumes.find(item => item.id === selectedResumeId)?.extractedText || "") || (resumes.length === 1 ? resumes[0].extractedText : "") || resumeText || "";
              const r = interviewBriefReadiness(interviewPrepApplication, userProfile, cvForStatus);
              const pct = r.total ? Math.round((r.withSource / r.total) * 100) : 0;
              const items: [string, boolean][] = [[he ? "תפקיד וחברה" : "Role and company", r.hasRole], [he ? "דרישות המשרה" : "Job requirements", r.total > 0], [he ? "קורות חיים שמורים" : "Saved CV", r.hasCv], [he ? "תקציר מקצועי" : "Professional summary", r.hasSummary], [he ? "מועד הראיון" : "Interview date", r.hasDate]];
              const needs = [r.total - r.withOutcome > 0 ? (he ? `תוצאה מוכחת ב־${r.total - r.withOutcome} מתוך ${r.total} דרישות (מה השתנה בעקבות העבודה)` : `A stated result for ${r.total - r.withOutcome} of ${r.total} requirements (what changed because of your work)`) : "", !r.hasSummary ? (he ? "תקציר מקצועי להצגה עצמית" : "A professional summary for your introduction") : "", !r.hasDate ? (he ? "מועד הראיון (לא חובה)" : "Interview date (optional)") : "", he ? "מידע על החברה: לאמת מקורות לפני הראיון" : "Company facts: verify from sources before the interview"].filter(Boolean);
              return <section className="interview-status-panel" aria-label={he ? "מצב ההכנה" : "Preparation status"}>
                <div className="interview-status-head"><Sparkles className="h-4 w-4" /><strong>{he ? "מה כבר נמצא במידע השמור" : "What we found in your saved information"}</strong></div>
                <p className="interview-status-note">{he ? "טיוטות שנבנו ממה ששמור. מה שחסר מסומן, ואותו תשלימו." : "Drafts built from what you saved. Whatever is missing is marked, and only that is left for you."}</p>
                <ul className="interview-status-list">{items.map(([label, ok]) => <li data-ok={ok ? "true" : "false"} key={label}>{ok ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : <span className="interview-status-dash" aria-hidden="true">–</span>}<span>{label}</span><small>{ok ? (he ? "נמצא" : "Found") : (he ? "חסר" : "Missing")}</small></li>)}</ul>
                <h5>{he ? "מה עדיין חסר ממך" : "Still needed from you"}</h5>
                <ul className="interview-status-needs">{needs.map(n => <li key={n}>{n}</li>)}</ul>
              </section>;
            })()}
            <section className="workspace-evidence-map interview-quick-panel" aria-label={language === "he" ? "הכנה מהירה לראיון" : "Quick interview preparation"}>
              <h4>{language === "he" ? "ערכת הכנה אישית בלחיצה" : "Your personalized interview brief"}</h4>
              <p>{language === "he" ? "המשרה, הדרישות, הדוגמאות והתקציר המקצועי השמור נטענים אוטומטית. בחרו רק את סוג הראיון והשפה. הכלי מכין שאלות לתרגול ולא חוזה את שאלות המראיינים." : "Your saved role, requirements, examples and career summary are reused. Just choose the interview type and language. These are practice prompts, not predicted questions."}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={language === "he" ? "סוג הראיון" : "Interview type"}><select className="form-control" value={interviewPreparationDraft.quickKind || "General"} onChange={event => updateQuickInterviewChoice(interviewPrepApplication, { quickKind: event.target.value as InterviewKind })}>{interviewKinds.map(kind => <option key={kind} value={kind}>{language === "he" ? ({ General: "כללי", Recruiter: "משאבי אנוש / גיוס", "Hiring manager": "מנהל מגייס", Executive: "הנהלה בכירה", Professional: "מקצועי" } as Record<InterviewKind,string>)[kind] : kind}</option>)}</select></Field>
                <Field label={language === "he" ? "שפת הראיון" : "Interview language"}><select className="form-control" value={interviewPreparationDraft.quickLanguage || language} onChange={event => updateQuickInterviewChoice(interviewPrepApplication, { quickLanguage: event.target.value as Language })}><option value="he">עברית</option><option value="en">English</option></select></Field>
              </div>
              <button className="primary-button" type="button" onClick={() => { if (interviewPreparationDraft.quickBrief && interviewPreparationDraft.quickBrief !== interviewPreparationDraft.quickBriefAutoText && !window.confirm(language === "he" ? "להחליף את ערכת ההכנה הנוכחית? השדות האחרים יישמרו." : "Replace this brief? Your other preparation fields will be preserved.")) return; setInterviewPreparationDraft(current => ({ ...current, quickKind: current.quickKind || "General", quickLanguage: current.quickLanguage || language, quickBriefLanguage: current.quickLanguage || language, quickBriefAutoText: undefined, quickBrief: buildInterviewQuickBrief(interviewPrepApplication, userProfile, current.quickKind || "General", current.quickLanguage || language, (interviewPrepApplication.linkedResumeId ? resumes.find(item => item.id === interviewPrepApplication.linkedResumeId)?.extractedText : "") || (resumes.find(item => item.id === selectedResumeId)?.extractedText || "") || (resumes.length === 1 ? resumes[0].extractedText : "") || resumeText || "") })); }}><WandSparkles className="h-4 w-4" />{language === "he" ? "הכנת ערכת הראיון שלי" : "Create my interview brief"}</button>
              {interviewPreparationDraft.quickBrief !== undefined && <div className="interview-brief-result">
                <div className="interview-brief-toolbar"><div><strong>{language === "he" ? "ערכת ההכנה שלך" : "Your interview brief"}</strong><small>{language === "he" ? "מבוססת על המידע ששמרתם" : "Based on your saved information"}</small></div><button className="secondary-button" type="button" onClick={async () => { try { await navigator.clipboard.writeText(interviewPreparationDraft.quickBrief || ""); setNotice(language === "he" ? "ערכת ההכנה הועתקה." : "Interview brief copied."); } catch { setNotice(language === "he" ? "אפשר לסמן ולהעתיק את הטקסט ידנית." : "Select and copy the text manually."); } }}><Copy className="h-4 w-4" />{language === "he" ? "העתקה" : "Copy brief"}</button></div>
                <div className="interview-brief-cards" dir={(interviewPreparationDraft.quickBriefLanguage || interviewPreparationDraft.quickLanguage || language) === "he" ? "rtl" : "ltr"}>{interviewPreparationDraft.quickBrief.split(/\n\n+/).filter(Boolean).map((section,index) => { const [heading,...body] = section.split("\n"); if (index < 2) return <article className="interview-brief-card interview-brief-meta" key={index}><h5>{heading}</h5>{body.length > 0 && <p>{body.join("\n")}</p>}</article>; const Icon = [UserIcon, MessageSquareIcon, StarIcon, FileText, Target, CircleHelp, BuildingIcon][Math.min(index - 2, 6)]; return <details className="interview-brief-row" key={index} open={index === 2}><summary><span className="interview-brief-icon"><Icon className="h-4 w-4" aria-hidden="true" /></span><span>{heading}</span><ChevronDown className="interview-brief-chevron h-4 w-4" aria-hidden="true" /></summary><p>{body.join("\n")}</p></details>; })}</div>
                <details className="message-premium-disclosure interview-brief-edit"><summary>{language === "he" ? "עריכת ערכת ההכנה" : "Edit interview brief"}</summary><Field label={language === "he" ? "ערכת הכנה אישית לעריכה" : "Editable personal interview brief"}><textarea dir={(interviewPreparationDraft.quickBriefLanguage || interviewPreparationDraft.quickLanguage || language) === "he" ? "rtl" : "ltr"} rows={12} className="form-control resize-y" value={interviewPreparationDraft.quickBrief} onChange={event => setInterviewPreparationDraft(current => ({ ...current, quickBrief: event.target.value }))} /></Field></details>
                <p className="message-template-caption">{language === "he" ? "הערכה נשמרת עם המועמדות בעת שמירת ההכנה." : "Save preparation to keep this brief with your application."}</p>
              </div>}
            </section>
            <InterviewStudio application={interviewPrepApplication} kind={(interviewPreparationDraft.quickKind || "General") as InterviewKind} interviewLanguage={(interviewPreparationDraft.quickLanguage || language) as Language} uiLanguage={language} cvText={[(interviewPrepApplication.linkedResumeId ? resumes.find(item => item.id === interviewPrepApplication.linkedResumeId)?.extractedText : "") || (resumes.length === 1 ? resumes[0].extractedText : "") || resumeText || "", userProfile.professionalSummary || "", ...dnaEvidenceLines(userProfile as never)].filter(Boolean).join("\n")} summary={userProfile.professionalSummary || ""} />
            <section className="workspace-evidence-map" aria-label={language === "he" ? "הצעות הכנה לעריכה" : "Editable preparation suggestions"}>
              <h4>{language === "he" ? "הצעות הכנה מהדרישות והדוגמאות השמורות" : "Preparation suggestions from saved requirements and examples"}</h4>
              <p>{language === "he" ? "שאלות לתרגול, לא תחזית לשאלות החברה או הערכה של היכולות שלכם. דוגמה חסרה פירושה שלא נשמרה דוגמה מקושרת. הוסיפו הצעה לשדות למטה, ערכו ושמרו." : "Practice prompts, not predicted company questions or an assessment of your abilities. A missing example means no linked example is saved. Add a suggestion to the fields below, edit, and save."}</p>
              <div className="workspace-evidence-list">
                {interviewSuggestions(interviewPrepApplication, language).map((suggestion, index) => <article key={index}>
                  <div><strong>{suggestion.requirement}</strong><p className="whitespace-pre-wrap">{suggestion.question}</p><p className="whitespace-pre-wrap">{suggestion.context}</p>
                    <button className="secondary-button" type="button" aria-controls={`interview-preparation-${suggestion.field}`} onClick={() => addInterviewSuggestion(suggestion)}>{language === "he" ? "הוספה להכנה לעריכה" : "Add to preparation for editing"}</button>
                  </div>
                </article>)}
                {!interviewPrepApplication.requirementEvidence.length && <p>{language === "he" ? "שמרו דרישות במשרה כדי לקבל הצעות ממוקדות." : "Save role requirements to get focused suggestions."}</p>}
              </div>
            </section>
            <div className="interview-preparation-grid">
              <Field label={language === "he" ? "מחקר על החברה והתפקיד" : "Company and role research"}><textarea className="form-control" onChange={(event) => setInterviewPreparationDraft((current) => ({ ...current, companyResearch: event.target.value }))} placeholder={language === "he" ? "המוצר, השוק, הצוות, האתגר המרכזי ומה ידוע על המראיינים…" : "Product, market, team, core challenge, and what you know about the interviewers…"} value={interviewPreparationDraft.companyResearch} /></Field>
              <Field label={language === "he" ? "סיפורי STAR שכדאי לספר" : "STAR stories to prepare"}><textarea id="interview-preparation-starStories" className="form-control" onChange={(event) => setInterviewPreparationDraft((current) => ({ ...current, starStories: event.target.value }))} placeholder={language === "he" ? "מצב · משימה · פעולה · תוצאה. השתמשו רק בדוגמאות אמיתיות." : "Situation · Task · Action · Result. Use only real examples."} value={interviewPreparationDraft.starStories} /></Field>
              <Field label={language === "he" ? "שאלות למראיינים" : "Questions for the interviewers"}><textarea className="form-control" onChange={(event) => setInterviewPreparationDraft((current) => ({ ...current, interviewerQuestions: event.target.value }))} placeholder={language === "he" ? "איך נראית הצלחה? מהו האתגר המרכזי? כיצד הצוות עובד יחד?" : "What does success look like? What is the main challenge? How does the team work together?"} value={interviewPreparationDraft.interviewerQuestions} /></Field>
              <Field label={language === "he" ? "פערים שכדאי להסביר בכנות" : "Gaps to explain honestly"}><textarea id="interview-preparation-gapsToExplain" className="form-control" onChange={(event) => setInterviewPreparationDraft((current) => ({ ...current, gapsToExplain: event.target.value }))} placeholder={language === "he" ? "מה עדיין לא עשיתם ישירות, ואיזה ניסיון משיק או יכולת למידה כן קיימים?" : "What have you not done directly, and what adjacent experience or learning ability can you show?"} value={interviewPreparationDraft.gapsToExplain} /></Field>
              <div className="interview-debrief-heading"><MessagesSquare className="h-5 w-5" /><div><h4>{language === "he" ? "סיכום לאחר הראיון" : "Post-interview debrief"}</h4><p>{language === "he" ? "כתבו עובדות כשהן עדיין טריות, ואז הגדירו צעד המשך אחד." : "Capture facts while they are fresh, then choose one follow-up action."}</p></div></div>
              <Field label={language === "he" ? "מה נשאל ומה למדתי" : "What was asked and what I learned"}><textarea className="form-control" onChange={(event) => setInterviewPreparationDraft((current) => ({ ...current, questionsAsked: event.target.value }))} placeholder={language === "he" ? "שאלות מרכזיות, נושאים שחזרו ומידע חדש על התפקיד או הצוות…" : "Key questions, recurring themes, and new information about the role or team…"} value={interviewPreparationDraft.questionsAsked} /></Field>
              <Field label={language === "he" ? "סימנים חיוביים" : "Positive signals"}><textarea className="form-control" onChange={(event) => setInterviewPreparationDraft((current) => ({ ...current, positiveSignals: event.target.value }))} placeholder={language === "he" ? "עניין הדדי, בהירות לגבי השלב הבא, התאמה לצוות או לתפקיד…" : "Mutual interest, clarity about next steps, team or role alignment…"} value={interviewPreparationDraft.positiveSignals} /></Field>
              <Field label={language === "he" ? "חששות או נקודות לבדיקה" : "Concerns or points to verify"}><textarea className="form-control" onChange={(event) => setInterviewPreparationDraft((current) => ({ ...current, concerns: event.target.value }))} placeholder={language === "he" ? "מידע חסר, ציפיות לא ברורות או שאלות שדורשות אימות…" : "Missing information, unclear expectations, or questions that need verification…"} value={interviewPreparationDraft.concerns} /></Field>
              <Field label={language === "he" ? "נקודה שאפשר להזכיר בהודעת התודה" : "Point to reference in the thank-you note"}><textarea className="form-control" onChange={(event) => setInterviewPreparationDraft((current) => ({ ...current, thankYouHighlight: event.target.value }))} placeholder={language === "he" ? "רק פרט שנוח לכם להעביר לנמען, למשל נושא מעניין מהשיחה או חיבור לניסיון שלכם." : "Only something you are comfortable sharing, such as a useful topic from the conversation or a connection to your experience."} value={interviewPreparationDraft.thankYouHighlight} /></Field>
              {interviewPreparationDraft.thankYouSentAt && <div className="interview-thank-you-record"><CheckCircle2 className="h-4 w-4" /><span><strong>{language === "he" ? "הודעת התודה תועדה כנשלחה" : "Thank-you recorded as sent"}</strong><small>{formatDate(language, interviewPreparationDraft.thankYouSentAt, true)} · {language === "he" ? "תזכורת מעקב" : "Follow-up reminder"} {formatDate(language, interviewPreparationDraft.thankYouFollowUpDue)}</small></span></div>}
              <Field label={language === "he" ? "סיכום אישי" : "Personal debrief notes"}><textarea className="form-control" onChange={(event) => setInterviewPreparationDraft((current) => ({ ...current, postInterviewNotes: event.target.value }))} placeholder={language === "he" ? "מה עבד היטב, מה אשפר בפעם הבאה ומה חשוב לזכור?" : "What worked, what will I improve next time, and what should I remember?"} value={interviewPreparationDraft.postInterviewNotes} /></Field>
              <div className="interview-follow-up-fields"><Field label={language === "he" ? "פעולת ההמשך" : "Follow-up action"}><input className="form-control" onChange={(event) => setInterviewPreparationDraft((current) => ({ ...current, followUpAction: event.target.value }))} placeholder={language === "he" ? "לשלוח הודעת תודה ולחדד את הניסיון הרלוונטי" : "Send a thank-you note and reinforce relevant experience"} value={interviewPreparationDraft.followUpAction} /></Field><Field label={language === "he" ? "תאריך יעד" : "Due date"}><input className="form-control" onChange={(event) => setInterviewPreparationDraft((current) => ({ ...current, followUpDue: event.target.value }))} type="date" value={interviewPreparationDraft.followUpDue} /></Field></div>
            </div>
            <footer><p><ShieldCheck className="h-4 w-4" />{language === "he" ? "המידע נשמר בתוך המועמדות. רק השדה הייעודי מועבר לטיוטת התודה." : "This stays inside the application. Only the dedicated highlight is handed to the thank-you draft."}</p><div><button className="secondary-button" onClick={() => { setInterviewPrepApplicationId(null); setWorkspaceApplicationId(interviewPrepApplication.id); }} type="button">{language === "he" ? "ביטול" : "Cancel"}</button><button className="secondary-button interview-thank-you-button" onClick={() => saveInterviewPreparation(true)} type="button"><MessagesSquare className="h-4 w-4" />{language === "he" ? "שמירה וכתיבת תודה" : "Save & write thank-you"}</button><button className="primary-button" onClick={() => saveInterviewPreparation()} type="button"><CheckCircle2 className="h-4 w-4" />{language === "he" ? "שמירת ההכנה" : "Save preparation"}</button></div></footer>
          </div>
        </Modal>
      )
  );
}

type ApplicationDetailsProps = WorkspaceProps<
  | "activeCalendarMenu"
  | "addTimelineEvent"
  | "closeApplicationBeforeApplying"
  | "completeApplicationAction"
  | "language"
  | "linkExistingContact"
  | "markApplicationApplied"
  | "openApplyReadinessItem"
  | "openContactForApplication"
  | "openCvSupport"
  | "openEditApplication"
  | "openInterviewPreparation"
  | "openOfferDecision"
  | "openOutreachForApplication"
  | "openReadinessItem"
  | "resumes"
  | "saveAiEvidence"
  | "setActiveCalendarMenu"
  | "setApplications"
  | "setTimelineDraft"
  | "setWorkspaceApplicationId"
  | "snoozeApplication"
  | "statusLabel"
  | "timelineDraft"
  | "updateEvidenceLinks"
  | "workspaceApplication"
  | "workspaceApplyReadiness"
  | "workspaceEvidence"
  | "workspaceLinkableContacts"
  | "workspaceLinkedContacts"
  | "workspaceNegotiation"
  | "workspaceOfferReadiness"
  | "workspaceReadiness"
  | "workspaceTool"
>;

export function ApplicationDetails({ workspace }: ApplicationDetailsProps) {
  const {
    activeCalendarMenu,
    addTimelineEvent,
    closeApplicationBeforeApplying,
    completeApplicationAction,
    language,
    linkExistingContact,
    markApplicationApplied,
    openApplyReadinessItem,
    openContactForApplication,
    openCvSupport,
    openEditApplication,
    openInterviewPreparation,
    openOfferDecision,
    openOutreachForApplication,
    openReadinessItem,
    resumes,
    saveAiEvidence,
    setActiveCalendarMenu,
    setApplications,
    setTimelineDraft,
    setWorkspaceApplicationId,
    snoozeApplication,
    statusLabel,
    timelineDraft,
    updateEvidenceLinks,
    workspaceApplication,
    workspaceApplyReadiness,
    workspaceEvidence,
    workspaceLinkableContacts,
    workspaceLinkedContacts,
    workspaceNegotiation,
    workspaceOfferReadiness,
    workspaceReadiness,
    workspaceTool,
  } = workspace;
  const appliedActionRef = useRef<HTMLButtonElement>(null);

  function jumpToAppliedAction() {
    const action = appliedActionRef.current;
    if (!action) return;
    action.focus({ preventScroll: true });
    action.scrollIntoView({ block: "center", inline: "nearest" });
  }

  return (
    workspaceApplication && (
        <Modal title={language === "he" ? "סביבת המועמדות" : "Application workspace"} description={language === "he" ? "הבינו מה קורה, למה זה חשוב ומה כדאי לעשות עכשיו." : "See what is happening, why it matters, and what to do next."} closeLabel={language === "he" ? "סגירת החלון" : "Close modal"} onClose={() => setWorkspaceApplicationId(null)} wide>
          <div className="application-workspace application-workspace-v2">
            <header>
              <span aria-hidden="true" className={`application-company-logo ${workspaceApplication.logoUrl ? "application-company-logo-image" : ""}`} style={workspaceApplication.logoUrl ? { backgroundImage: `url("${workspaceApplication.logoUrl}")` } : undefined}>{workspaceApplication.logoUrl ? "" : workspaceApplication.company.slice(0, 1)}</span>
              <div>
                <span className={statusStyles[workspaceApplication.status]}>{statusLabel(workspaceApplication.status)}</span>
                <h3>{workspaceApplication.role}</h3>
                <p>{workspaceApplication.company}{workspaceApplication.location ? ` · ${workspaceApplication.location}` : ""}</p>
                {workspaceApplyReadiness && <button className="workspace-applied-shortcut" onClick={jumpToAppliedAction} type="button">{language === "he" ? "כבר הגשתם? סמנו במעקב" : "Already applied? Mark it"}<ChevronDown aria-hidden="true" className="h-4 w-4" /></button>}
              </div>
              <i className={trafficLightMeta[workspaceApplication.trafficLight].dot} />
            </header>
            <section className="workspace-next-action"><div><span>⚡ {language === "he" ? "הפעולה המומלצת עכשיו" : "Recommended now"}</span><strong>{workspaceApplication.nextStep || (language === "he" ? "הגדירו את הצעד הבא" : "Define the next move")}</strong><small>{workspaceApplication.nextStepDue ? formatDate(language, workspaceApplication.nextStepDue) : (language === "he" ? "ללא תאריך יעד" : "No due date")}</small><p className="workspace-action-reason"><CircleHelp className="h-4 w-4" /><span><b>{language === "he" ? "למה עכשיו?" : "Why this?"}</b>{workspaceActionReason(workspaceApplication, language)}</span></p></div><div className="workspace-primary-action"><button className="workspace-action-primary" onClick={() => workspaceApplication.nextStep ? completeApplicationAction(workspaceApplication) : openEditApplication(workspaceApplication)} type="button">{workspaceApplication.nextStep ? <CheckCircle2 className="h-4 w-4" /> : <Plus className="h-4 w-4" />}{workspaceApplication.nextStep ? (language === "he" ? "סימון כבוצע" : "Mark done") : (language === "he" ? "הגדרת פעולה" : "Set action")}</button></div></section>
            {workspaceTool && (OFFER_REVIEW_ENABLED || workspaceTool !== "offer") && <button className="primary-button workspace-context-tool" data-application-context-tool={workspaceTool} type="button" onClick={() => {
              if (workspaceTool === "interview") openInterviewPreparation(workspaceApplication, "workspace");
              else if (workspaceTool === "offer") openOfferDecision(workspaceApplication);
              else if (workspaceTool === "cv") openCvSupport(workspaceApplication, true);
              else openOutreachForApplication(workspaceApplication, true);
            }}>{workspaceTool === "interview" ? <Target className="h-4 w-4" /> : workspaceTool === "offer" ? <Scale className="h-4 w-4" /> : workspaceTool === "cv" ? <FileCheck2 className="h-4 w-4" /> : <MessagesSquare className="h-4 w-4" />}{language === "he" ? ({ interview: "הכנה לראיון הזה", offer: "בדיקת ההצעה", cv: "התאמת קורות חיים למשרה", followUp: "ניסוח הודעת מעקב" })[workspaceTool] : ({ interview: "Prepare for this interview", offer: "Review this offer", cv: "Tailor CV to this role", followUp: "Draft a follow-up message" })[workspaceTool]}</button>}
            <section className="workspace-contact-summary min-w-0 rounded-2xl border border-teal-700/20 p-3" aria-labelledby="workspace-contacts-heading" key={workspaceApplication.id}>
              <h4 id="workspace-contacts-heading" className="text-sm font-semibold">{language === "he" ? "אנשי קשר במועמדות" : "Application contacts"}</h4>
              {workspaceLinkedContacts.map(contact => (
                <div className="mt-2 flex min-w-0 flex-wrap items-center justify-between gap-x-3" key={contact.id}>
                  <bdi className="min-w-0 break-words text-sm">{contact.name}</bdi>
                  <button className="text-button min-h-11" onClick={() => openOutreachForApplication(workspaceApplication, false, contact)} type="button"><MessagesSquare className="h-4 w-4" />{language === "he" ? "כתיבת הודעה" : "Write message"}</button>
                </div>
              ))}
              {!workspaceLinkedContacts.length && workspaceApplication.contactName && (
                <div className="mt-2 flex min-w-0 flex-wrap items-center justify-between gap-x-3">
                  <bdi className="min-w-0 break-words text-sm">{workspaceApplication.contactName}</bdi>
                  <button className="text-button min-h-11" onClick={() => openOutreachForApplication(workspaceApplication)} type="button"><MessagesSquare className="h-4 w-4" />{language === "he" ? "כתיבת הודעה" : "Write message"}</button>
                </div>
              )}
              <details className="message-premium-disclosure mt-2">
                <summary>{language === "he" ? "קישור איש קשר" : "Link a contact"}</summary>
                {workspaceLinkableContacts.length > 0 && <form className="mt-2 flex flex-wrap items-end gap-2" onSubmit={event => {
                  event.preventDefault();
                  const id = new FormData(event.currentTarget).get("contactId");
                  if (typeof id !== "string" || !workspaceLinkableContacts.some(contact => contact.id === id)) return;
                  linkExistingContact(workspaceApplication.id, id, true);
                  event.currentTarget.reset();
                }}>
                  <div className="min-w-0 grow"><Field label={language === "he" ? "בחירה מאנשי הקשר" : "Choose an existing contact"}>
                    <select className="form-control" name="contactId" required defaultValue=""><option value="">{language === "he" ? "בחירת איש קשר" : "Select a contact"}</option>{workspaceLinkableContacts.map(contact => <option key={contact.id} value={contact.id}>{[contact.name, contact.company].filter(Boolean).join(" · ")}</option>)}</select>
                  </Field></div>
                  <button className="secondary-button min-h-11" type="submit">{language === "he" ? "קישור" : "Link"}</button>
                </form>}
                <button className="text-button mt-2 min-h-11" onClick={() => openContactForApplication(workspaceApplication)} type="button"><Plus className="h-4 w-4" />{language === "he" ? "הוספה וקישור של איש קשר חדש" : "Add and link a new contact"}</button>
                {workspaceLinkedContacts.map(contact => <button className="text-button min-h-11" key={contact.id} onClick={() => linkExistingContact(workspaceApplication.id, contact.id, false)} type="button">{language === "he" ? "הסרת הקישור: " : "Unlink: "}<bdi>{contact.name}</bdi></button>)}
              </details>
            </section>
            {workspaceApplyReadiness && <section className={`apply-readiness apply-readiness-${workspaceApplyReadiness.state}`} aria-label={language === "he" ? "מוכנות לפני הגשה" : "Apply readiness"}>
              <div className="apply-readiness-heading"><div><span>{language === "he" ? "לפני שמגישים" : "Before you apply"}</span><h4>{workspaceApplyReadiness.state === "ready" ? (language === "he" ? "יש מספיק הקשר להחלטה" : "Enough context to decide") : (language === "he" ? "כדאי להשלים בדיקה קצרה" : "A short review will improve the decision")}</h4><p>{language === "he" ? "בדיקה עובדתית של המידע ששמרתם — ללא ציון התאמה מומצא." : "A factual check of what you saved—without an invented fit score."}</p></div><strong>{workspaceApplyReadiness.state === "ready" ? (language === "he" ? "מוכן להחלטה" : "Decision ready") : (language === "he" ? "מחקר קודם" : "Research first")}</strong></div>
              <p>{language === "he" ? "מה תומך בהחלטה, מה דורש בדיקה, ומה הצעד הבא? הסימנים הבאים מבוססים על המידע שהזנתם, ולא על ניתוח אוטומטי של קורות החיים." : "What supports this decision, what needs checking, and what comes next? These signals use information you entered, not an automated CV match."}</p>
              <div className="apply-readiness-signals">{workspaceApplyReadiness.signals.map((signal) => <article className={`apply-signal apply-signal-${signal.tone}`} key={signal.key}><span>{signal.tone === "positive" ? <CheckCircle2 className="h-4 w-4" /> : signal.tone === "attention" ? <CircleAlert className="h-4 w-4" /> : <CircleHelp className="h-4 w-4" />}</span><div><strong>{signal.title}</strong><p>{signal.detail}</p></div></article>)}</div>
              <div className="apply-readiness-actions">{!workspaceApplyReadiness.missingTarget && <span>{language === "he" ? "בדקו את פרטי המשרה במקור לפני הגשה." : "Verify the listing at its source before applying."}</span>}{workspaceApplyReadiness.missingTarget && <button className="secondary-button" onClick={() => openApplyReadinessItem(workspaceApplication, workspaceApplyReadiness.missingTarget!)} type="button"><Search className="h-4 w-4" />{language === "he" ? "מחקר והשלמת הפער" : "Research the gap"}</button>}{workspaceApplication.jobUrl && <a className="primary-button" href={workspaceApplication.jobUrl} rel="noreferrer" target="_blank">{language === "he" ? "פתיחת המקור והגשה" : "Open source & apply"}<ArrowUpRight className="h-4 w-4" /></a>}<button className="secondary-button workspace-applied-action" ref={appliedActionRef} onClick={() => markApplicationApplied(workspaceApplication)} type="button"><CheckCircle2 className="h-4 w-4" />{language === "he" ? "הגשתי" : "I applied"}</button><button className="text-button apply-skip" onClick={() => closeApplicationBeforeApplying(workspaceApplication)} type="button">{language === "he" ? "לא מתאים לי" : "Not for me"}</button></div>
            </section>}
            <section className="workspace-snapshot" aria-label={language === "he" ? "תמונת מצב" : "Opportunity snapshot"}><div><span>{language === "he" ? "שלב" : "Stage"}</span><strong>{statusLabel(workspaceApplication.status)}</strong></div><div><span>{language === "he" ? "עדיפות" : "Priority"}</span><strong>{localizedSearchFilter(workspaceApplication.priority, language) || (language === "he" ? "לא הוגדרה" : "Not set")}</strong></div><div><span>{language === "he" ? "מקור" : "Source"}</span><strong>{localizedSearchFilter(workspaceApplication.source, language) || (language === "he" ? "לא צוין" : "Not provided")}</strong></div><div><span>{language === "he" ? "מודל עבודה" : "Work model"}</span><strong>{workspaceApplication.workModel || (language === "he" ? "לא צוין" : "Not provided")}</strong></div></section>
            {safeSourceUrl(workspaceApplication.sourceUrl || workspaceApplication.jobUrl) && <a className="text-button" href={safeSourceUrl(workspaceApplication.sourceUrl || workspaceApplication.jobUrl)} target="_blank" rel="noopener noreferrer">{language === "he" ? "אימות במקור" : "Verify at source"}<ExternalLink className="h-4 w-4" /></a>}
            <details className="workspace-more-context">
              <summary><span><strong>{language === "he" ? "פרטים וכלים נוספים" : "More details and tools"}</strong><small>{language === "he" ? "מוכנות, ציר זמן, הכנה והערות" : "Readiness, timeline, preparation, and notes"}</small></span><ChevronDown className="h-5 w-5" /></summary>
              <button className="text-button" type="button" onClick={() => setApplications(items => items.map(item => item.id === workspaceApplication.id ? { ...item, assessedAt: new Date().toISOString() } : item))}>{workspaceApplication.assessedAt ? (language === "he" ? "ההזדמנות סומנה כנבחנה" : "Opportunity marked assessed") : (language === "he" ? "סימון ההזדמנות כנבחנה" : "Mark opportunity assessed")}</button>
              <section aria-label={language === "he" ? "מוכנות לפי משימה" : "Readiness by task"}><h4>{language === "he" ? "מה אפשר לעשות עם המידע שנשמר?" : "What can you do with the saved information?"}</h4><p>{language === "he" ? "אלה תנאים למעקב, בחינה והכנה — לא ציון התאמה או המלצה לקבל החלטה מסוימת." : "These are prerequisites for tracking, assessment and preparation — not a fit score or a recommendation to make a particular decision."}</p>{readinessStates({ ...workspaceApplication, requirementEvidence: workspaceEvidence }).map(state => <div key={state.key}><strong>{language === "he" ? ({track:"מספיק למעקב",decide:"מספיק לבחינת החלטה",tailor:"מספיק להתאמה למשרה",interview:"מוכן להתחלת הכנה לראיון"} as Record<string,string>)[state.key] : state.label}</strong><p>{state.ready ? (language === "he" ? "המידע הבסיסי קיים; עדיין יש לבדוק את נכונותו." : "The basic information is available; verify its accuracy.") : (language === "he" ? "כדי להתקדם, השלימו: " : "To proceed, add: ") + state.missing.map(field => language === "he" ? ({company:"חברה",role:"תפקיד",source:"מקור",description:"תיאור משרה",requirements:"דרישות",evidence:"ראיה קונקרטית"} as Record<string,string>)[field] : field).join(", ")}</p></div>)}</section>
              <AiEvidenceForm key={workspaceApplication.id} language={language} requirements={workspaceApplication.requirementEvidence} onSave={(text, ids) => saveAiEvidence(workspaceApplication.id, text, ids)} />
              <EvidenceLinksEditor applicationId={workspaceApplication.id} items={workspaceApplication.evidenceItems || []} requirements={workspaceApplication.requirementEvidence} language={language} onSave={(id, ids) => updateEvidenceLinks(workspaceApplication.id, id, ids)} />
              <section><h4>{language === "he" ? "קישורים מפורשים למשרה" : "Explicit application links"}</h4><Field label={language === "he" ? "גרסת קורות חיים למשרה" : "CV version for this application"}><select className="form-control" value={workspaceApplication.linkedResumeId || ""} onChange={(event) => setApplications(items => items.map(item => item.id === workspaceApplication.id ? { ...item, linkedResumeId: event.target.value || undefined } : item))}><option value="">{language === "he" ? "ללא קישור" : "No linked CV"}</option>{resumes.map(resume => <option key={resume.id} value={resume.id}>{resume.name}</option>)}</select></Field></section>
              <div className="workspace-quick-tools"><button onClick={() => snoozeApplication(workspaceApplication)} type="button"><Clock3 className="h-4 w-4" />{language === "he" ? "דחיית הפעולה" : "Snooze action"}</button></div>
              <div className="workspace-grid">
              {workspaceOfferReadiness && <section className="workspace-offer-readiness"><div className="workspace-section-heading"><div><h4><Scale className="h-4 w-4" />{language === "he" ? "מוכנות להחלטה" : "Offer readiness"}</h4><small>{language === "he" ? "בדיקה של התנאים שנשמרו ושל מועד ההחלטה — לא דירוג של איכות ההצעה." : "Readiness reflects completeness and timing—not offer quality."}</small></div><strong className="workspace-evidence-score">{workspaceOfferReadiness.missingLabels.length ? (language === "he" ? "חסרים תנאים" : "Terms missing") : (language === "he" ? "התנאים הבסיסיים תועדו" : "Basic terms recorded")}</strong></div><div className="offer-readiness-state"><strong>{workspaceOfferReadiness.state}</strong>{workspaceApplication.offerDetails.responseDeadline && <span>{language === "he" ? "מועד החלטה" : "Decision deadline"}: {formatDate(language, workspaceApplication.offerDetails.responseDeadline)}</span>}</div>{workspaceOfferReadiness.missingLabels.length > 0 && <p className="workspace-snapshot-missing"><CircleAlert className="h-4 w-4" />{language === "he" ? `חסר: ${workspaceOfferReadiness.missingLabels.slice(0, 3).join(", ")}` : `Missing: ${workspaceOfferReadiness.missingLabels.slice(0, 3).join(", ")}`}</p>}<button className="text-button workspace-offer-action" onClick={() => { setWorkspaceApplicationId(null); openEditApplication(workspaceApplication); }} type="button"><Pencil className="h-4 w-4" />{workspaceOfferReadiness.score ? (language === "he" ? "עריכת תנאי ההצעה" : "Edit offer terms") : (language === "he" ? "הוספת תנאי הצעה" : "Add offer terms")}</button></section>}
              {workspaceNegotiation && <section className="workspace-negotiation"><div className="workspace-section-heading"><div><h4><MessagesSquare className="h-4 w-4" />{language === "he" ? "משא ומתן והחלטה" : "Negotiation & decision"}</h4><small>{language === "he" ? "תיעוד עובדתי של מה שביקשתם ומה שסוכם — ללא המלצה אוטומטית." : "A factual record of what you requested and what was agreed—without an automated recommendation."}</small></div><span className={`decision-pill decision-${workspaceApplication.offerDetails.decisionOutcome.toLowerCase().replaceAll(" ", "-")}`}>{offerDecisionLabel(workspaceApplication.offerDetails.decisionOutcome, language)}</span></div><div className="negotiation-summary"><div><strong>{workspaceNegotiation.tracked}</strong><span>{language === "he" ? "נושאים במעקב" : "topics tracked"}</span></div><div><strong>{workspaceNegotiation.active}</strong><span>{language === "he" ? "בדיון" : "in discussion"}</span></div><div><strong>{workspaceNegotiation.resolved}</strong><span>{language === "he" ? "הוכרעו" : "resolved"}</span></div></div>{workspaceNegotiation.tracked > 0 ? <div className="negotiation-topic-list">{workspaceApplication.offerDetails.negotiationTopics.filter((item) => item.status !== "Not discussed" || item.target.trim() || item.outcome.trim()).map((item) => <article key={item.id}><div><strong>{negotiationTopicLabel(item.topic, language)}</strong><span className={`negotiation-status status-${item.status.toLowerCase().replaceAll(" ", "-")}`}>{negotiationStatusLabel(item.status, language)}</span></div><p>{item.original && <span>{language === "he" ? "מקורי" : "Original"}: {item.original}</span>}{item.target && <span>{language === "he" ? "יעד" : "Target"}: {item.target}</span>}{item.outcome && <span>{language === "he" ? "תוצאה" : "Outcome"}: {item.outcome}</span>}</p></article>)}</div> : <p className="workspace-empty">{language === "he" ? "עדיין לא תועדו נושאים למשא ומתן." : "No negotiation topics are tracked yet."}</p>}{workspaceApplication.offerDetails.decisionReason && <p className="decision-reason"><strong>{language === "he" ? "נימוק ההחלטה" : "Decision rationale"}</strong>{workspaceApplication.offerDetails.decisionReason}</p>}{workspaceApplication.offerDetails.decisionLearning && <p className="decision-reason decision-learning"><strong>{language === "he" ? "מה למדתי מהתהליך" : "What I learned"}</strong>{workspaceApplication.offerDetails.decisionLearning}</p>}<button className="text-button workspace-offer-action" onClick={() => { setWorkspaceApplicationId(null); openEditApplication(workspaceApplication); }} type="button"><Pencil className="h-4 w-4" />{language === "he" ? "עדכון המשא ומתן וההחלטה" : "Update negotiation and decision"}</button></section>}
              {(workspaceApplication.status === "Interview" || Object.values(workspaceApplication.interviewPreparation).some((value) => value.trim())) && <section className="workspace-interview-prep"><div className="workspace-section-heading"><div><h4><Target className="h-4 w-4" />{language === "he" ? "מרכז הכנה לראיון" : "Interview preparation workspace"}</h4><small>{workspaceApplication.eventDateTime ? `${workspaceApplication.eventType || (language === "he" ? "ראיון" : "Interview")} · ${formatDate(language, workspaceApplication.eventDateTime, true)}` : (language === "he" ? "מחקר, סיפורי STAR ושאלות — במקום אחד." : "Research, STAR stories, and questions—in one place.")}</small></div><strong className="workspace-evidence-score">{language === "he" ? "רשימת הכנה" : "Preparation checklist"}</strong></div><div className="interview-prep-checklist">{[[language === "he" ? "מחקר חברה ותפקיד" : "Company & role research", workspaceApplication.interviewPreparation.companyResearch], [language === "he" ? "סיפורי STAR" : "STAR stories", workspaceApplication.interviewPreparation.starStories], [language === "he" ? "שאלות למראיינים" : "Questions for interviewers", workspaceApplication.interviewPreparation.interviewerQuestions], [language === "he" ? "פערים להסבר" : "Gaps to explain", workspaceApplication.interviewPreparation.gapsToExplain]].map(([label, value]) => <span className={value.trim() ? "is-ready" : ""} key={label}>{value.trim() ? <CheckCircle2 className="h-4 w-4" /> : <CircleAlert className="h-4 w-4" />}{label}</span>)}</div><button className="text-button interview-prep-action" onClick={() => openInterviewPreparation(workspaceApplication, "workspace")} type="button"><Pencil className="h-4 w-4" />{Object.values(workspaceApplication.interviewPreparation).some((value) => value.trim()) ? (language === "he" ? "המשך הכנה" : "Continue preparation") : (language === "he" ? "פתיחת מרכז ההכנה" : "Open preparation workspace")}</button></section>}
              <section className="workspace-role-snapshot workspace-readiness-card">
                <div className="workspace-section-heading"><div><h4><FileCheck2 className="h-4 w-4" />{language === "he" ? "רשימת מוכנות" : "Readiness checklist"}</h4><small>{language === "he" ? "במקום ציון כללי: מה מוכן, מה חסר ומה כדאי לשפר." : "Instead of a generic score: what is ready, missing, or worth improving."}</small></div><div className="workspace-readiness-summary"><strong>{workspaceReadiness?.ready || 0}/{workspaceReadiness?.items.length || 0}</strong><span>{language === "he" ? "פריטים מוכנים" : "items ready"}</span>{workspaceApplication.jobUrl && <a aria-label={language === "he" ? "פתיחת מודעת המקור" : "Open source listing"} href={workspaceApplication.jobUrl} rel="noreferrer" target="_blank"><ArrowUpRight className="h-4 w-4" /></a>}</div></div>
                {(["role", "application"] as const).map((group) => <div className="readiness-group" key={group}><h5>{group === "role" ? (language === "he" ? "מידע על המשרה" : "Role information") : (language === "he" ? "מוכנות לפעולה" : "Action readiness")}</h5><div className="readiness-list">{workspaceReadiness?.items.filter((item) => item.group === group).map((item) => <article className={`readiness-item readiness-${item.status}`} key={item.target}><span className="readiness-icon">{item.status === "complete" ? <CheckCircle2 className="h-4 w-4" /> : item.status === "improve" ? <CircleAlert className="h-4 w-4" /> : <Plus className="h-4 w-4" />}</span><div><strong>{item.label}</strong><p>{item.detail}</p></div>{item.status === "complete" ? <span className="readiness-state">{language === "he" ? "הושלם" : "Complete"}</span> : <button onClick={() => item.target === "contact" ? (setWorkspaceApplicationId(null), openContactForApplication(workspaceApplication)) : openReadinessItem(workspaceApplication, item.target)} type="button">{item.action}<ChevronRight className="h-3.5 w-3.5" /></button>}</article>)}</div></div>)}
              </section>
              {workspaceEvidence.length > 0 && <section className="workspace-evidence-map"><div className="workspace-section-heading"><div><h4><Target className="h-4 w-4" />{language === "he" ? "דרישות מול ראיות" : "Requirements to evidence"}</h4><small>{language === "he" ? `${workspaceEvidence.filter((item) => item.evidence.trim()).length} מתוך ${workspaceEvidence.length} דרישות עם ראיה שמורה. יש לבדוק את הרלוונטיות.` : `${workspaceEvidence.filter((item) => item.evidence.trim()).length} of ${workspaceEvidence.length} requirements with saved evidence. Verify relevance.`}</small></div></div><div className="workspace-evidence-list">{workspaceEvidence.slice(0, 8).map((item, index) => <article className={item.evidence.trim() ? "has-evidence" : "needs-evidence"} key={`${item.requirement}-${index}`}><span>{item.evidence.trim() ? <CheckCircle2 className="h-4 w-4" /> : <CircleAlert className="h-4 w-4" />}</span><div><strong>{item.requirement}</strong><p>{item.evidence.trim() || (language === "he" ? "עדיין חסרה דוגמה שמוכיחה התאמה." : "A proof point is still missing.")}</p></div></article>)}</div><button className="text-button" onClick={() => { setWorkspaceApplicationId(null); openEditApplication(workspaceApplication); }} type="button"><Pencil className="h-4 w-4" />{language === "he" ? "הוספת ראיות מהניסיון" : "Add evidence from experience"}</button></section>}
              <section className="workspace-timeline-section"><div className="workspace-section-heading"><div><h4>{language === "he" ? "ציר הזמן של המועמדות" : "Application timeline"}</h4><small>{language === "he" ? "שלבי גיוס בלבד — שיחות נטוורקינג נשמרות בנפרד." : "Recruiting stages only—networking conversations stay separate."}</small></div><figure className="workflow-illustration workflow-illustration-tiny"><Image alt={language === "he" ? "איור של מסלול תהליך מחובר" : "Illustration of a connected application journey"} fill sizes="96px" src="/carvio-application-timeline-v1.jpg" /></figure></div>
                <div className="workspace-timeline">{workspaceApplication.appliedDate && <div><i /><span><strong>{language === "he" ? "המועמדות נוספה" : "Application tracked"}</strong><small>{formatDate(language, workspaceApplication.appliedDate)}</small></span></div>}{workspaceApplication.processStages.map((stage) => { const dateTime = stage.dateTime || stage.date; const title = `${stage.name}: ${workspaceApplication.role} at ${workspaceApplication.company}`; const details = [stage.note, stage.nextTask, workspaceApplication.jobUrl].filter(Boolean).join("\n"); return <div key={stage.id}><i className={trafficLightMeta[stage.trafficLight].dot} /><span><strong>{stage.name || (language === "he" ? "שלב מותאם" : "Custom stage")}</strong><small>{stage.dateTime ? formatDate(language, stage.dateTime, true) : stage.date ? formatDate(language, stage.date) : (language === "he" ? "ללא תאריך" : "No date")}</small>{stage.note && <em>{stage.note}</em>}{stage.nextTask && <em>{language === "he" ? `המשך: ${stage.nextTask}` : `Next: ${stage.nextTask}`}</em>}</span>{dateTime && <span className="timeline-event-actions"><a aria-label={`Google Calendar · ${stage.name}`} href={googleCalendarUrl(title, dateTime, details, workspaceApplication.location)} rel="noreferrer" target="_blank">G</a><a aria-label={`Outlook Calendar · ${stage.name}`} href={outlookCalendarUrl(title, dateTime, details, workspaceApplication.location)} rel="noreferrer" target="_blank">O</a><button aria-label={language === "he" ? `הורדת אירוע ${stage.name}` : `Download ${stage.name} calendar event`} onClick={() => downloadICS(title, dateTime, details, workspaceApplication.location)} type="button"><Download className="h-3.5 w-3.5" /></button></span>}</div>; })}{workspaceApplication.eventDateTime && <div><i /><span><strong>{workspaceApplication.eventType || (language === "he" ? "פגישה" : "Meeting")}</strong><small>{formatDate(language, workspaceApplication.eventDateTime, true)}</small></span><button aria-label={language === "he" ? "הוספת הפגישה ליומן" : "Add meeting to calendar"} onClick={() => setActiveCalendarMenu(`workspace-${workspaceApplication.id}`)} type="button"><CalendarPlus className="h-4 w-4" /></button></div>}</div>
                <details className="timeline-add"><summary><Plus className="h-4 w-4" />{language === "he" ? "הוספת שלב או אירוע" : "Add stage or event"}</summary><div><input aria-label={language === "he" ? "שם השלב" : "Stage name"} className="form-control" list="process-stage-options" onChange={(event) => setTimelineDraft((current) => ({ ...current, name: event.target.value }))} value={timelineDraft.name} /><input aria-label={language === "he" ? "תאריך ושעת השלב" : "Stage date and time"} className="form-control" onChange={(event) => setTimelineDraft((current) => ({ ...current, dateTime: event.target.value }))} type="datetime-local" value={timelineDraft.dateTime} /><select aria-label={language === "he" ? "מצב השלב" : "Stage signal"} className="form-control" onChange={(event) => setTimelineDraft((current) => ({ ...current, trafficLight: event.target.value as TrafficLight }))} value={timelineDraft.trafficLight}><option value="none">⚪ {language === "he" ? "ללא סימון" : "No signal"}</option><option value="green">🟢 {language === "he" ? "מתקדם" : "Progressing"}</option><option value="yellow">🟡 {language === "he" ? "ממתין" : "Waiting"}</option><option value="red">🔴 {language === "he" ? "חסום או נסגר" : "Blocked or closed"}</option></select><input aria-label={language === "he" ? "הערה קצרה" : "Short note"} className="form-control" onChange={(event) => setTimelineDraft((current) => ({ ...current, note: event.target.value }))} placeholder={language === "he" ? "הערה קצרה" : "Short note"} value={timelineDraft.note} /><input aria-label={language === "he" ? "פעולת המשך" : "Next task"} className="form-control" onChange={(event) => setTimelineDraft((current) => ({ ...current, nextTask: event.target.value }))} placeholder={language === "he" ? "פעולת המשך" : "Next task or follow-up"} value={timelineDraft.nextTask} /><button className="primary-button" onClick={() => addTimelineEvent(workspaceApplication)} type="button"><Plus className="h-4 w-4" />{language === "he" ? "הוספה לציר הזמן" : "Add to timeline"}</button></div></details>
                {activeCalendarMenu === `workspace-${workspaceApplication.id}` && <ApplicationCalendarMenu application={workspaceApplication} language={language} onClose={() => setActiveCalendarMenu(null)} onEdit={() => { setWorkspaceApplicationId(null); openEditApplication(workspaceApplication); }} />}
              </section>
              <section><div className="workspace-section-heading"><div><h4>{language === "he" ? "הכנה, הודעות וקורות חיים" : "Preparation, messages & CV"}</h4><small>{language === "he" ? "תבניות מקומיות ושקופות המבוססות רק על הנתונים ששמרתם." : "Transparent local templates based only on the context you saved."}</small></div><figure className="workflow-illustration workflow-illustration-tiny"><Image alt={language === "he" ? "איור של הכנה רגועה לראיון" : "Illustration of calm interview preparation"} fill sizes="96px" src="/carvio-interview-preparation-v1.jpg" /></figure></div>{resumes.some(resume => resume.id === workspaceApplication.linkedResumeId) ? resumes.filter(resume => resume.id === workspaceApplication.linkedResumeId).map((resume) => <div className="workspace-file" key={resume.id}><FileText className="h-4 w-4" /><span><strong>{resume.name}</strong><small>{new Date(resume.addedAt).toLocaleDateString()}</small></span></div>) : <p className="workspace-empty">{language === "he" ? "טרם קושרה גרסת קורות חיים למשרה הזו." : "No CV version linked to this application yet."}</p>}<div className="workspace-context-actions">{workspaceApplication.status === "Offer" && <button className="text-button workspace-offer-action" onClick={() => openOfferDecision(workspaceApplication)} type="button"><Scale className="h-4 w-4" />{language === "he" ? "בדיקת ההצעה" : "Review offer"}</button>}<button className="text-button" onClick={() => openInterviewPreparation(workspaceApplication, "workspace")} type="button"><Target className="h-4 w-4" />{language === "he" ? "מרכז הכנה לראיון" : "Interview preparation workspace"}</button><button className="text-button" onClick={() => openCvSupport(workspaceApplication, true)} type="button"><FileCheck2 className="h-4 w-4" />{language === "he" ? "התאמת קורות חיים לדרישות" : "Tailor CV to requirements"}</button></div></section>
              <section><h4>📝 {language === "he" ? "הערות" : "Notes"}</h4><p className="workspace-notes">{workspaceApplication.notes || (language === "he" ? "אין עדיין הערות להזדמנות הזו." : "No notes for this opportunity yet.")}</p></section>
              </div>
            </details>
            <footer><button className="secondary-button" onClick={() => { setWorkspaceApplicationId(null); openEditApplication(workspaceApplication); }} type="button"><Pencil className="h-4 w-4" />{language === "he" ? "עריכת המועמדות" : "Edit application"}</button>{workspaceApplication.eventDateTime && <button className="secondary-button" onClick={() => downloadICS(`${workspaceApplication.eventType}: ${workspaceApplication.role} at ${workspaceApplication.company}`, workspaceApplication.eventDateTime, workspaceApplication.notes, workspaceApplication.location)} type="button"><CalendarPlus className="h-4 w-4" />{language === "he" ? "הוספה ליומן" : "Add to calendar"}</button>}{workspaceApplication.jobUrl && <a className="primary-button" href={workspaceApplication.jobUrl} rel="noreferrer" target="_blank">{language === "he" ? "פתיחת המשרה" : "Open job"}<ArrowUpRight className="h-4 w-4" /></a>}</footer>
          </div>
        </Modal>
      )
  );
}
