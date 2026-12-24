import { CalendarPlus, ChevronDown, MessageCircleMore, Send, Sparkles } from "lucide-react";

import { Field, Modal, TrafficLightPicker } from "./SharedViews";
import { pilotQuestions } from "./WorkspaceModel";
import type { WorkspaceProps } from "./useWorkspace";

type FeedbackCardProps = WorkspaceProps<
  | "activeView"
  | "copy"
  | "insightPanel"
  | "setFeedbackError"
  | "setShowFeedbackModal"
>;

export function FeedbackCard({ workspace }: FeedbackCardProps) {
  const {
    activeView,
    copy,
    insightPanel,
    setFeedbackError,
    setShowFeedbackModal,
  } = workspace;
  return (
    <section className={`calm-view compact-feedback-card ${activeView !== "more" || insightPanel !== "feedback" ? "calm-view-hidden" : ""}`} id="pilot-feedback">
          <div><span aria-hidden="true">🧪</span><div><strong>{copy.pilotQuestion}</strong><p>{copy.pilotHelp}</p></div></div>
          <button className="primary-button" onClick={() => { setFeedbackError(""); setShowFeedbackModal(true); }} type="button"><MessageCircleMore className="h-4 w-4" /> {copy.shareFeedback}</button>
        </section>
  );
}

type ContactEditorProps = WorkspaceProps<
  | "applications"
  | "contactDraft"
  | "contactNameError"
  | "editingContactId"
  | "language"
  | "saveContact"
  | "setContactDraft"
  | "setContactNameError"
  | "setShowContactDetails"
  | "setShowContactModal"
  | "showContactDetails"
  | "showContactModal"
>;

export function ContactEditor({ workspace }: ContactEditorProps) {
  const {
    applications,
    contactDraft,
    contactNameError,
    editingContactId,
    language,
    saveContact,
    setContactDraft,
    setContactNameError,
    setShowContactDetails,
    setShowContactModal,
    showContactDetails,
    showContactModal,
  } = workspace;
  return (
    showContactModal && (
        <Modal title={language === "he" ? (editingContactId ? "עריכת איש קשר" : "הוספת איש קשר") : (editingContactId ? "Edit contact" : "Add contact")} description={editingContactId ? undefined : (language === "he" ? "שם מספיק. אפשר להוסיף פרטים וצעד הבא גם אחר כך." : "A name is enough. Add more details and a next move later.")} closeLabel={language === "he" ? "סגירת החלון" : "Close modal"} onClose={() => setShowContactModal(false)}>
          <form className="space-y-5" onSubmit={saveContact}>
            <datalist id="relationship-options">{["Former colleague", "Current colleague", "Recruiter", "Hiring manager", "Referral", "Alumni connection", "Professional community", "Friend", "New connection"].map((option) => <option key={option} value={option} />)}</datalist>
            <datalist id="network-action-options">{["Send a thank-you", "Ask for a short call", "Share an update", "Follow up on referral", "Send relevant article", "Congratulate on milestone", "Schedule coffee chat", "Check in"].map((option) => <option key={option} value={option} />)}</datalist>
            <datalist id="network-event-options">{["Coffee chat", "Networking call", "Introductory call", "Mentoring conversation", "Industry event", "Follow-up meeting", "Informational interview"].map((option) => <option key={option} value={option} />)}</datalist>
            {!editingContactId && contactDraft.linkedApplicationId && <p className="text-sm">{language === "he" ? "איש הקשר יתווסף למועמדות: " : "This contact will be linked to: "}<bdi>{applications.find(item => item.id === contactDraft.linkedApplicationId)?.role} · {contactDraft.company}</bdi></p>}
            <Field label={language === "he" ? "שם איש קשר (חובה)" : "Name (required)"}><input aria-invalid={Boolean(contactNameError)} aria-describedby={contactNameError ? "contact-name-error" : undefined} onInvalid={() => setContactNameError(language === "he" ? "שם איש קשר הוא שדה חובה." : "A contact name is required.")} name="contactName" autoFocus className="form-control" onChange={(e) => { e.target.setCustomValidity(""); setContactNameError(""); setContactDraft({ ...contactDraft, name: e.target.value }); }} required value={contactDraft.name} /></Field>
            {contactNameError && <p id="contact-name-error" role="alert" className="text-sm text-red-500">{contactNameError}</p>}
            {editingContactId && (<>
            <div className="grid gap-4 sm:grid-cols-[1fr_190px]"><Field label={language === "he" ? "הפעולה הבאה" : "Next action"}><input className="form-control" list="network-action-options" onChange={(e) => setContactDraft({ ...contactDraft, nextAction: e.target.value })} placeholder={language === "he" ? "בחרו או כתבו פעולה" : "Choose or type an action"} value={contactDraft.nextAction} /></Field><Field label={language === "he" ? "תאריך יעד" : "Due date"}><input id="contact-next-action-due" className="form-control" onChange={(e) => setContactDraft({ ...contactDraft, nextActionDue: e.target.value })} type="date" value={contactDraft.nextActionDue} /></Field></div>
            </>)}
            <button aria-expanded={showContactDetails} className="progressive-toggle" onClick={() => setShowContactDetails((current) => !current)} type="button"><span><Sparkles className="h-4 w-4" /><strong>{language === "he" ? (showContactDetails ? "הסתרת פרטים נוספים" : "הוספת פרטים נוספים") : (showContactDetails ? "Hide optional details" : "Add more details")}</strong><small>{language === "he" ? "חברה, תפקיד, פרטי התקשרות והערות" : "Company, role, contact details and notes"}</small></span><ChevronDown className={`h-5 w-5 transition ${showContactDetails ? "rotate-180" : ""}`} /></button>
            {showContactDetails && <div className="progressive-content space-y-5">
            <div className="grid gap-4 sm:grid-cols-2"><Field label={language === "he" ? "חברה" : "Company"}><input className="form-control" onChange={(e) => setContactDraft({ ...contactDraft, company: e.target.value })} value={contactDraft.company} /></Field><Field label={language === "he" ? "תפקיד" : "Role"}><input className="form-control" onChange={(e) => setContactDraft({ ...contactDraft, role: e.target.value })} value={contactDraft.role} /></Field></div>
            <Field label={language === "he" ? "סוג הקשר" : "Relationship"}><input className="form-control" list="relationship-options" onChange={(e) => setContactDraft({ ...contactDraft, relationship: e.target.value })} placeholder={language === "he" ? "בחרו או כתבו סוג קשר" : "Choose or type a relationship"} value={contactDraft.relationship} /></Field>
            <TrafficLightPicker label={language === "he" ? "רמזור הקשר" : "Relationship signal"} language={language} onChange={(trafficLight) => setContactDraft({ ...contactDraft, trafficLight })} value={contactDraft.trafficLight} />
            <div className="grid gap-4 sm:grid-cols-2"><Field label={language === "he" ? "אימייל" : "Email"}><input className="form-control" onChange={(e) => setContactDraft({ ...contactDraft, email: e.target.value })} type="email" value={contactDraft.email} /></Field><Field label={language === "he" ? "טלפון" : "Phone"}><input className="form-control" onChange={(e) => setContactDraft({ ...contactDraft, phone: e.target.value })} type="tel" value={contactDraft.phone} /></Field></div>
            <Field label={language === "he" ? "פרופיל LinkedIn" : "LinkedIn profile"}><input className="form-control" onChange={(e) => setContactDraft({ ...contactDraft, linkedInUrl: e.target.value })} placeholder="https://linkedin.com/in/…" type="url" value={contactDraft.linkedInUrl} /></Field>
            <Field label={language === "he" ? "תאריך הקשר האחרון" : "Last contact date"}><input className="form-control" onChange={(e) => setContactDraft({ ...contactDraft, lastContactDate: e.target.value })} type="date" value={contactDraft.lastContactDate} /></Field>
            <div className="rounded-2xl border border-teal-700/15 bg-teal-700/5 p-4"><p className="mb-4 flex items-center gap-2 text-sm font-semibold text-teal-700"><CalendarPlus className="h-4 w-4" />{language === "he" ? "אירוע נטוורקינג" : "Networking event"}</p><div className="grid gap-4 sm:grid-cols-2"><Field label={language === "he" ? "סוג האירוע" : "Event type"}><input className="form-control" list="network-event-options" onChange={(e) => setContactDraft({ ...contactDraft, eventType: e.target.value })} placeholder={language === "he" ? "בחרו או כתבו סוג פגישה" : "Choose or type an event"} value={contactDraft.eventType} /></Field><Field label={language === "he" ? "תאריך ושעה" : "Date & time"}><input className="form-control" onChange={(e) => setContactDraft({ ...contactDraft, eventDateTime: e.target.value })} type="datetime-local" value={contactDraft.eventDateTime} /></Field></div><p className="mt-3 text-xs leading-5 text-slate-400">{language === "he" ? "שמרו תחילה, ואז הוסיפו את האירוע ליומן Google, Apple, Outlook, Samsung או ליומן אחר במכשיר." : "Save first, then add the event to Google, Apple, Outlook, Samsung, or another device calendar."}</p></div>
            <Field label={language === "he" ? "הערות (אופציונלי)" : "Notes (optional)"}><textarea className="form-control min-h-24 resize-y" onChange={(e) => setContactDraft({ ...contactDraft, notes: e.target.value })} value={contactDraft.notes} /></Field>
            </div>}
            <div className="modal-actions"><button className="secondary-button" onClick={() => setShowContactModal(false)} type="button">{language === "he" ? "ביטול" : "Cancel"}</button><button className="primary-button" type="submit">{language === "he" ? (editingContactId ? "שמירת השינויים" : "שמירת איש קשר") : (editingContactId ? "Save changes" : "Save contact")}</button></div>
          </form>
        </Modal>
      )
  );
}

type FeedbackDialogProps = WorkspaceProps<
  | "feedbackError"
  | "language"
  | "setShowFeedbackModal"
  | "showFeedbackModal"
  | "submitFeedback"
>;

export function FeedbackDialog({ workspace }: FeedbackDialogProps) {
  const {
    feedbackError,
    language,
    setShowFeedbackModal,
    showFeedbackModal,
    submitFeedback,
  } = workspace;
  return (
    showFeedbackModal && (
        <Modal title="Carvio Pilot Feedback 🧪" description="Eight focused questions. Be candid—the founders are using this feedback to decide what to improve next." closeLabel={language === "he" ? "סגירת החלון" : "Close modal"} onClose={() => setShowFeedbackModal(false)} wide>
          <form className="space-y-4" onSubmit={submitFeedback}>
            <div className="rounded-2xl border border-amber-400/15 bg-amber-400/5 p-4 text-sm leading-6 text-slate-300">Rate each item from <strong className="text-white">1 — needs major improvement</strong> to <strong className="text-white">5 — excellent</strong>. Every written comment is optional but extremely useful.</div>
            <div className="grid gap-4 lg:grid-cols-2">{pilotQuestions.map((question, index) => <fieldset className="feedback-question" key={question}><legend className="text-sm font-semibold leading-6 text-slate-100"><span className="mr-2 text-amber-300">{index + 1}.</span>{question}</legend><div className="mt-3 grid grid-cols-5 gap-1.5">{[1, 2, 3, 4, 5].map((score) => <label className="feedback-score" key={score}><input className="peer sr-only" defaultChecked={score === 4} name={`score-${index}`} required type="radio" value={score} /><span className="feedback-score-face">{score === 1 ? "😞" : score === 2 ? "😕" : score === 3 ? "😐" : score === 4 ? "🙂" : "🤩"}</span><span className="text-xs">{score}</span></label>)}</div><textarea aria-label={`Additional comment for: ${question}`} className="form-control mt-3 min-h-20 resize-y" name={`comment-${index}`} placeholder="Optional: tell us why you chose this score…" /></fieldset>)}</div>
            <Field label="9. Anything else you want the founders to know?"><textarea className="form-control min-h-32 resize-y" name="openFeedback" placeholder="Tell us anything about the product, interface, features, search quality, emotions, frustrations, or ideas. Nothing is too small." /></Field>
            <p className="rounded-xl border border-cyan-400/15 bg-cyan-400/5 p-3 text-sm leading-6 text-slate-300">Press the button below and Carvio will open Gmail with every answer already addressed to the founders. You only need to press <strong className="text-white">Send</strong>. A backup is also saved in this browser.</p>
            {feedbackError && <p className="rounded-xl border border-rose-400/20 bg-rose-400/10 p-3 text-sm text-rose-200" role="alert">{feedbackError}</p>}
            <div className="modal-actions"><button className="secondary-button" onClick={() => setShowFeedbackModal(false)} type="button">Maybe later</button><button className="primary-button bg-amber-400 hover:bg-amber-300" type="submit"><Send className="h-4 w-4" /> Open feedback in Gmail</button></div>
          </form>
        </Modal>
      )
  );
}
