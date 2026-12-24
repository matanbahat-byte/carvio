import { networkingOutreachAction } from "@/lib/networking-outreach";
import { MessageTrustCard } from "@/components/message-trust-card";
import { messageInputsChanged } from "@/lib/message-provenance";
import { careerCvOptions } from "@/lib/career-message-context";
import { hasPersonalAnchor, type MessageProfile } from "@/lib/decision-support";
import Image from "next/image";
import dynamic from "next/dynamic";
import { CalendarClock, CheckCircle2, ChevronDown, Copy, Clock3, ExternalLink, Mail, MessagesSquare, Send, Sparkles, WandSparkles, Briefcase, Camera, MessageCircle } from "lucide-react";

import { Field } from "./SharedViews";
import { PostProfile, SOCIAL_POST_ENABLED, SocialPlatform, formatDate, isClosedApplicationStatus } from "./WorkspaceModel";
import type { WorkspaceProps } from "./useWorkspace";

export const AiEvidenceForm = dynamic(() => import("@/components/ai-evidence-form").then(m => m.AiEvidenceForm), { ssr: false });

type WritingToolsProps = WorkspaceProps<
  | "activeView"
  | "applications"
  | "clearMessageContext"
  | "contacts"
  | "copy"
  | "copyMessageText"
  | "createOutreachDraft"
  | "createPostDraft"
  | "draftManuallyEdited"
  | "draftProvenance"
  | "expandedTools"
  | "generatedMessage"
  | "generatedPost"
  | "improveOutreachWithAi"
  | "language"
  | "markThankYouSent"
  | "messageApplication"
  | "messageContext"
  | "messageCoreFields"
  | "messageDraftRef"
  | "messageFieldIsPrefilled"
  | "messageProfile"
  | "messageSubjectDraft"
  | "openEmailProvider"
  | "openOutreachForApplication"
  | "openOutreachForContact"
  | "openSocialPlatform"
  | "outreachAi"
  | "outreachAiErrorText"
  | "planMessageFollowUp"
  | "postProfile"
  | "recordActionEvent"
  | "resumes"
  | "selectedResumeId"
  | "setDraftManuallyEdited"
  | "setExpandedTools"
  | "setGeneratedMessage"
  | "setGeneratedPost"
  | "setMessageContext"
  | "setMessageSubjectDraft"
  | "setNotice"
  | "setOutreachAi"
  | "setPostProfile"
  | "setShowEmailHandoff"
  | "sharePost"
  | "showEmailHandoff"
  | "updateMessageProfile"
>;

export function WritingTools({ workspace }: WritingToolsProps) {
  const {
    activeView,
    applications,
    clearMessageContext,
    contacts,
    copy,
    copyMessageText,
    createOutreachDraft,
    createPostDraft,
    draftManuallyEdited,
    draftProvenance,
    expandedTools,
    generatedMessage,
    generatedPost,
    improveOutreachWithAi,
    language,
    markThankYouSent,
    messageApplication,
    messageContext,
    messageCoreFields,
    messageDraftRef,
    messageFieldIsPrefilled,
    messageProfile,
    messageSubjectDraft,
    openEmailProvider,
    openOutreachForApplication,
    openOutreachForContact,
    openSocialPlatform,
    outreachAi,
    outreachAiErrorText,
    planMessageFollowUp,
    postProfile,
    recordActionEvent,
    resumes,
    selectedResumeId,
    setDraftManuallyEdited,
    setExpandedTools,
    setGeneratedMessage,
    setGeneratedPost,
    setMessageContext,
    setMessageSubjectDraft,
    setNotice,
    setOutreachAi,
    setPostProfile,
    setShowEmailHandoff,
    sharePost,
    showEmailHandoff,
    updateMessageProfile,
  } = workspace;
  const applicationPicker = <Field label={language === "he" ? "קישור הטיוטה למשרה (בחירה מפורשת)" : "Link draft to an application (explicit choice)"}><select className="form-control" value={messageContext?.applicationId || ""} onChange={(event) => { const selected = applications.find(item => item.id === event.target.value); if (!selected) { const contact = contacts.find(item => item.id === messageContext?.contactId); if (contact) { if (!generatedMessage || window.confirm(language === "he" ? "להסיר את המשרה ולהתחיל טיוטה חדשה?" : "Remove the application and start a new draft?")) openOutreachForContact(contact, true); return; } setMessageContext(current => current ? { ...current, applicationId: undefined, applicationLabel: "" } : null); return; } if (!messageContext?.applicationId && (generatedMessage || messageProfile.context.trim() || (!messageContext?.contactId && messageProfile.recipientName.trim())) && !window.confirm(language === "he" ? "לעבור למשרה שנבחרה ולהחליף את הטיוטה הנוכחית?" : "Switch to this role and replace the current draft?")) return; const existingContact = contacts.find(item => item.id === messageContext?.contactId && item.company.trim().toLowerCase() === selected.company.trim().toLowerCase()); openOutreachForApplication(selected, true, existingContact); }}><option value="">{language === "he" ? "ללא קישור" : "No linked application"}</option>{applications.filter(item => !isClosedApplicationStatus(item.status) || item.id === messageContext?.applicationId).map(item => <option key={item.id} value={item.id}>{item.role} · {item.company}</option>)}</select></Field>;

  return (
    <>
      <section className={`calm-view message-studio-panel message-premium ${activeView !== "tools" || !expandedTools.studio ? "calm-view-hidden" : ""}`} id="message-studio">
          <header className="message-premium-header">
            <div className="message-premium-icon"><MessagesSquare className="h-5 w-5" /></div>
            <div><p className="message-premium-kicker">CARVIO · {copy.studio}</p><h2>{messageContext && messageProfile.recipientName ? <>{language === "he" ? "פנייה ל" : "Message to "}<bdi>{messageProfile.recipientName}</bdi></> : language === "he" ? "פנייה מקצועית, בהתאמה אישית" : "Personalized professional outreach"}</h2><p>{messageContext?.contactNextAction ? <>{language === "he" ? "הפעולה הבאה ששמרתם: " : "Your saved next move: "}<bdi>{messageContext.contactNextAction}</bdi></> : messageProfile.standaloneContact ? (language === "he" ? "בחרו מטרה וקבלו טיוטה לעריכה." : "Choose a goal and get an editable draft.") : (language === "he" ? "בוחרים משרה, משלימים רק את החסר ומקבלים טיוטה מוכנה לעריכה." : "Choose an opportunity, fill only what is missing, and get an editable draft.")}</p></div>
            <button aria-label={language === "he" ? (expandedTools.studio ? "סגירת הסטודיו" : "פתיחת הסטודיו") : (expandedTools.studio ? "Close studio" : "Open studio")} aria-expanded={expandedTools.studio} className="secondary-button" onClick={() => setExpandedTools(current => ({ ...current, studio: !current.studio, social: false, cv: false, interview: false, offer: false }))} type="button">{language === "he" ? (expandedTools.studio ? "סגירה" : "פתיחה") : (expandedTools.studio ? "Close" : "Open")}<ChevronDown className="h-4 w-4" /></button>
          </header>
          {expandedTools.studio && (
          <div className="message-studio-workspace message-premium-workspace">
            <div className="message-premium-input">
              {!messageProfile.standaloneContact && <div className="message-step-heading"><span>01</span><div><h3>{language === "he" ? "המשרה וההקשר" : "Opportunity and context"}</h3><p>{language === "he" ? "פרטים מהחיפוש, הפרופיל והמשרות השמורות." : "Details from your search, profile and saved jobs."}</p></div></div>}
              {!messageProfile.standaloneContact && applicationPicker}
              {messageContext && <div className="message-premium-context"><div className="message-context-badge"><CheckCircle2 className="h-4 w-4" />{language === "he" ? "פרטים נטענו מהמידע השמור" : "Saved details loaded"}</div><strong>{[messageProfile.role, messageProfile.company].filter(Boolean).join(" · ") || (messageProfile.standaloneContact ? (language === "he" ? "פנייה ללא מועמדות" : "No linked application") : (language === "he" ? "פרופיל הקריירה שלך" : "Your career profile"))}</strong>{messageProfile.recipientName && <span>{language === "he" ? "איש קשר:" : "Contact:"} {messageProfile.recipientName}</span>}<div><small>{language === "he" ? `${messageContext.loadedFields.length} פרטים מולאו אוטומטית` : `${messageContext.loadedFields.length} details prefilled`}</small><button className="message-text-button" onClick={clearMessageContext} type="button">{language === "he" ? "התחלת הודעה ריקה" : "Start a blank message"}</button></div></div>}
              <div className="message-step-heading"><span>02</span><div><h3>{language === "he" ? "מטרת הפנייה" : "Message intent"}</h3><p>{language === "he" ? "בחרו את הנמען ואת הפעולה הרצויה." : "Choose the recipient and your goal."}</p></div></div>
              <fieldset><legend className="text-sm font-semibold text-slate-200">{language === "he" ? "1. למי פונים?" : "1. Who are you contacting?"}</legend><div aria-label={language === "he" ? "סוג הנמען" : "Recipient type"} className="message-choice-grid message-compact-options" role="radiogroup">{([{"label":"Recruiter","emoji":"🧲"},{"label":"Hiring manager","emoji":"🎯"},{"label":"Referral","emoji":"🤝"},{"label":"Networking contact","emoji":"☕"}] as { label: MessageProfile["recipientType"]; emoji: string }[]).map((item) => <button aria-checked={messageProfile.recipientType === item.label} className={`choice-card ${messageProfile.recipientType === item.label ? "choice-card-active" : ""}`} key={item.label} onClick={() => updateMessageProfile({ recipientType: item.label })} role="radio" type="button"><span>{language === "he" ? ({ Recruiter: "מגייס או מגייסת", "Hiring manager": "מנהל או מנהלת מגייסת", Referral: "בקשת הפניה", "Networking contact": "איש קשר מקצועי" } as Record<MessageProfile["recipientType"], string>)[item.label] : item.label}</span></button>)}</div></fieldset>
              <fieldset><legend className="text-sm font-semibold text-slate-200">{language === "he" ? "2. מה מטרת הפנייה?" : "2. What do you want?"}</legend><div aria-label={language === "he" ? "מטרת הפנייה" : "Message goal"} className="message-pill-group message-compact-options" role="radiogroup">{(["Introduce myself", "Ask for a referral", "Follow up after applying", "Request a conversation", "Thank them"] as MessageProfile["intent"][]).filter(intent => !messageProfile.standaloneContact || intent !== "Follow up after applying").map((intent) => <button aria-checked={!messageContext?.contactGoalPending && messageProfile.intent === intent} className={`message-pill ${!messageContext?.contactGoalPending && messageProfile.intent === intent ? "message-pill-active" : ""}`} key={intent} onClick={() => { const savedContext = networkingOutreachAction(messageContext?.contactNextAction || "", language).context; updateMessageProfile({ intent, ...(intent !== messageProfile.intent && savedContext && savedContext === messageProfile.context ? { context: "" } : {}) }); if (messageContext?.contactGoalPending) setMessageContext({ ...messageContext, contactGoalPending: false }); }} role="radio" type="button">{language === "he" ? ({ "Introduce myself": "להציג את עצמי", "Ask for a referral": "לבקש הפניה", "Follow up after applying": "פעולת המשך לאחר הגשה", "Request a conversation": "לבקש שיחה", "Thank them": "להודות" } as Record<MessageProfile["intent"], string>)[intent] : intent}</button>)}</div></fieldset>
              {messageCoreFields.some(field => !messageFieldIsPrefilled(field.source)) && <div className="message-missing-fields"><h4>{language === "he" ? "השלימו רק את הפרטים החסרים" : "Complete only missing details"}</h4><div className="grid gap-3 sm:grid-cols-2">{messageCoreFields.filter(field => !messageFieldIsPrefilled(field.source)).map(field => <Field key={field.key} label={field.label}><input className="form-control" dir="auto" value={messageProfile[field.key]} placeholder={field.placeholder} onChange={event => updateMessageProfile({ [field.key]: event.target.value })} /></Field>)}</div></div>}
              {careerCvOptions(resumes.find(item => item.id === selectedResumeId)?.extractedText || resumes[0]?.extractedText || "").length > 0 && <Field label={language === "he" ? "בחירת משפט מקורות החיים (רשות)" : "Choose a line from your saved CV (optional)"}><select className="form-control" value="" onChange={event => { if (event.target.value) updateMessageProfile({ value: event.target.value }); }}><option value="">{language === "he" ? "בחרו דוגמה אמיתית, רק אם רלוונטית" : "Choose a real example only if relevant"}</option>{careerCvOptions(resumes.find(item => item.id === selectedResumeId)?.extractedText || resumes[0]?.extractedText || "").map(line => <option key={line} value={line}>{line}</option>)}</select></Field>}
              <Field label={language === "he" ? "סיבה אישית לשיחה או שאלה ספציפית" : "Personal reason or specific question"}><textarea id="message-personal-anchor" className="form-control min-h-20 resize-y" onChange={(event) => updateMessageProfile({ context: event.target.value })} placeholder={language === "he" ? "קשר משותף, שיחה קודמת או סיבה ממוקדת לפנייה…" : "A shared connection, recent conversation, or specific reason for reaching out…"} value={messageProfile.context} /></Field>
              <details className="message-premium-disclosure"><summary>{language === "he" ? "עריכת הפרטים השמורים והעדפות נוספות" : "Edit saved details and preferences"}</summary>
                <div className="grid gap-3 sm:grid-cols-2">{messageCoreFields.filter(field => messageFieldIsPrefilled(field.source)).map(field => <Field key={field.key} label={field.label}><input className="form-control" dir="auto" value={messageProfile[field.key]} placeholder={field.placeholder} onChange={event => updateMessageProfile({ [field.key]: event.target.value })} /></Field>)}<Field label={language === "he" ? "כתובת המייל של הנמען" : "Recipient email"}><input className="form-control" dir="ltr" onChange={(event) => updateMessageProfile({ recipientEmail: event.target.value })} placeholder="dana@company.com" type="email" value={messageProfile.recipientEmail} /></Field><Field label={language === "he" ? "תפקיד איש הקשר — מ־Networking" : "Contact role — from Networking"}><input className="form-control" value={messageProfile.recipientRole || ""} onChange={event => updateMessageProfile({ recipientRole: event.target.value })} /></Field><Field label={language === "he" ? "הקשר עם האדם — מ־Networking" : "Relationship — from Networking"}><input className="form-control" value={messageProfile.relationship || ""} onChange={event => updateMessageProfile({ relationship: event.target.value })} /></Field></div>
                <fieldset><legend className="text-sm font-semibold text-slate-200">{language === "he" ? "בחירת הטון" : "Choose your tone"}</legend><div aria-label={language === "he" ? "טון ההודעה" : "Message tone"} className="message-pill-group mt-3 flex flex-wrap gap-2" role="radiogroup">{(["Warm & professional", "Direct & confident", "Friendly & concise", "Senior & strategic"] as MessageProfile["tone"][]).map((tone) => <button aria-checked={messageProfile.tone === tone} className={`message-pill ${messageProfile.tone === tone ? "message-pill-active" : ""}`} key={tone} onClick={() => updateMessageProfile({ tone })} role="radio" type="button">{language === "he" ? ({ "Warm & professional": "חם ומקצועי", "Direct & confident": "ישיר ובטוח", "Friendly & concise": "ידידותי ותמציתי", "Senior & strategic": "בכיר ואסטרטגי" } as Record<MessageProfile["tone"], string>)[tone] : tone}</button>)}</div></fieldset>
              </details>
              {messageProfile.standaloneContact && <details className="message-premium-disclosure"><summary>{language === "he" ? "קישור למועמדות (רשות)" : "Link an application (optional)"}</summary>{applicationPicker}</details>}
              {(() => { const he = language === "he"; const anchor = hasPersonalAnchor(messageProfile); if (messageContext?.contactGoalPending) return <p className="flow-next-step" data-state="needed" role="status">{he ? "כדי להכין טיוטה, בחרו את מטרת הפנייה." : "Choose a message goal to create a draft."}</p>; const empty = [!messageProfile.recipientName.trim() && (he ? "שם הנמען" : "recipient name"), !messageProfile.standaloneContact && !messageProfile.company.trim() && (he ? "חברה" : "company")].filter(Boolean) as string[]; return <p className="flow-next-step" data-state={anchor ? "ready" : "needed"} role="status"><strong>{anchor ? (he ? "מוכן ליצירה." : "Ready to create.") : (he ? "נדרש עכשיו:" : "Needed now:")}</strong> {anchor ? (empty.length ? (he ? `אפשר ליצור עכשיו. להוספת ${empty.join(" ו")} הפנייה תהיה אישית יותר.` : `You can create it now. Adding ${empty.join(" and ")} makes it more personal.`) : (he ? "לחצו על יצירה, ואז ערכו כל מילה." : "Press Create, then edit any word.")) : (he ? "דוגמה אמיתית מקורות החיים או סיבה אישית אחת." : "One real example from your CV or one personal reason.")}</p>; })()}
              <button className="primary-button message-generate-button w-full" disabled={messageContext?.contactGoalPending} onClick={createOutreachDraft} type="button"><WandSparkles className="h-4 w-4" />{language === "he" ? "יצירת הפנייה" : "Create my message"}</button>
              <p className="message-template-caption">{language === "he" ? "טיוטה מקומית, על בסיס המידע שלכם. תוכלו לערוך כל מילה." : "Local template based on your information. Every word is editable."}</p>
            </div>
            <div className="message-preview message-draft-panel">
              <div className="message-draft-heading"><div className="flex items-center gap-3"><div className="rounded-xl bg-teal-700/10 p-2.5 text-teal-700"><MessagesSquare className="h-5 w-5" /></div><div><h3 className="font-semibold">{language === "he" ? "טיוטת הפנייה שלך" : "Your outreach draft"}</h3><p className="text-xs text-slate-500">{language === "he" ? "הנושא וגוף ההודעה ניתנים לעריכה מלאה" : "Subject and message are fully editable"}</p></div></div>{generatedMessage && <span aria-live="polite" className="message-draft-count">{generatedMessage.trim() ? generatedMessage.trim().split(/\s+/).length : 0} {language === "he" ? "מילים" : "words"} · {generatedMessage.length} {language === "he" ? "תווים" : "characters"}</span>}</div>
              {generatedMessage ? <>
                <details className="message-premium-disclosure message-provenance-disclosure"><summary>{language === "he" ? "על מה מבוססת הטיוטה?" : "What is this draft based on?"}</summary><MessageTrustCard snapshot={draftProvenance} changed={Boolean(draftProvenance && messageInputsChanged(draftProvenance, messageProfile, language))} edited={draftManuallyEdited} language={language} /></details>
                <label className="message-subject-field"><span>{language === "he" ? "נושא" : "Subject"}</span><input className="form-control" dir={language === "he" ? "rtl" : "ltr"} onChange={(event) => { setMessageSubjectDraft(event.target.value); setDraftManuallyEdited(true); }} value={messageSubjectDraft} /></label>
                <textarea aria-label={language === "he" ? "טיוטת פנייה ניתנת לעריכה" : "Editable outreach message"} className="form-control message-draft-editor" dir={language === "he" ? "rtl" : "ltr"} onChange={(event) => { setGeneratedMessage(event.target.value); setDraftManuallyEdited(true); recordActionEvent("message_draft_edited", messageContext?.applicationId || messageContext?.contactId || "draft"); }} ref={messageDraftRef} value={generatedMessage} />
                <div className="outreach-ai" data-outreach-ai>
                  <div className="outreach-ai-actions">
                    <button className="secondary-button" disabled={outreachAi.status === "busy"} onClick={() => { void improveOutreachWithAi("polish"); }} type="button" data-outreach-ai-polish><Sparkles className="h-4 w-4" />{outreachAi.status === "busy" ? (language === "he" ? "מנסחים…" : "Writing…") : (language === "he" ? "ליטוש חכם" : "Polish with AI")}</button>
                    <button className="secondary-button" disabled={outreachAi.status === "busy"} onClick={() => { void improveOutreachWithAi("shorter"); }} type="button" data-outreach-ai-shorter>{language === "he" ? "גרסה קצרה" : "Make it shorter"}</button>
                  </div>
                  <small>{language === "he" ? "שירות AI חינמי מלטש את הטיוטה שלכם. פרטי קשר מוסרים לפני השליחה, ושום דבר לא נשלח לנמען." : "A free AI service polishes your draft. Contact details are removed first, and nothing is sent to the recipient."}</small>
                  {outreachAi.status === "error" && <p className="outreach-ai-note" role="status">{outreachAiErrorText(outreachAi.error || "")}</p>}
                  {outreachAi.suggestion && <div className="outreach-ai-suggestion" role="status">
                    <strong>{language === "he" ? "ההצעה לטיוטה" : "Suggested version"}</strong>
                    <p className="outreach-ai-subject" dir={language === "he" ? "rtl" : "ltr"}>{outreachAi.suggestion.subject}</p>
                    <pre dir={language === "he" ? "rtl" : "ltr"}>{outreachAi.suggestion.body}</pre>
                    <div className="outreach-ai-actions">
                      <button className="primary-button" onClick={() => { const next = outreachAi.suggestion; if (!next) return; setGeneratedMessage(next.body); setMessageSubjectDraft(next.subject); setDraftManuallyEdited(true); setOutreachAi({ status: "idle" }); setNotice(language === "he" ? "ההצעה הוחלפה בטיוטה. אפשר לערוך כל מילה." : "Suggestion applied. Every word is still editable."); }} type="button">{language === "he" ? "להשתמש בהצעה" : "Use this version"}</button>
                      <button className="secondary-button" onClick={() => setOutreachAi({ status: "idle" })} type="button">{language === "he" ? "להשאיר את שלי" : "Keep mine"}</button>
                    </div>
                  </div>}
                </div>
                <div className="message-draft-actions">
                  <button className="secondary-button" onClick={() => { void copyMessageText(false); }} type="button"><Copy className="h-4 w-4" /> {language === "he" ? "העתקת ההודעה" : "Copy message"}</button>
                  <div className="email-handoff-control">
                    <button aria-expanded={showEmailHandoff} aria-haspopup="menu" className="primary-button" onClick={() => setShowEmailHandoff((current) => !current)} type="button"><Mail className="h-4 w-4" /> {language === "he" ? "פתיחה בדוא״ל" : "Open in email"}<ChevronDown className={`h-4 w-4 transition ${showEmailHandoff ? "rotate-180" : ""}`} /></button>
                    {showEmailHandoff && <div aria-label={language === "he" ? "אפשרויות פתיחה בדוא״ל" : "Email handoff options"} className="email-handoff-menu" role="menu">
                      <button onClick={() => { void openEmailProvider("gmail"); }} role="menuitem" type="button"><ExternalLink className="h-4 w-4" /><span><strong>Gmail</strong><small>{language === "he" ? "פתיחת כתיבה בדפדפן" : "Compose in your browser"}</small></span></button>
                      <button onClick={() => { void openEmailProvider("outlook"); }} role="menuitem" type="button"><ExternalLink className="h-4 w-4" /><span><strong>Outlook</strong><small>{language === "he" ? "פתיחת Outlook באינטרנט" : "Compose in Outlook web"}</small></span></button>
                      <button onClick={() => { void openEmailProvider("default"); }} role="menuitem" type="button"><Mail className="h-4 w-4" /><span><strong>{language === "he" ? "אפליקציית ברירת המחדל" : "Default email app"}</strong><small>{language === "he" ? "שימוש ב־mailto במכשיר" : "Use the device mailto handler"}</small></span></button>
                      <button onClick={() => { void copyMessageText(true); setShowEmailHandoff(false); }} role="menuitem" type="button"><Copy className="h-4 w-4" /><span><strong>{language === "he" ? "העתקת הדוא״ל" : "Copy email"}</strong><small>{language === "he" ? "העתקת הנושא וגוף ההודעה" : "Copy subject and message"}</small></span></button>
                    </div>}
                  </div>
                  <button className="secondary-button" onClick={planMessageFollowUp} type="button"><CalendarClock className="h-4 w-4" /> {language === "he" ? "תכנון פעולת המשך" : "Plan follow-up"}</button>
                </div>
                {messageProfile.intent === "Thank them" && messageApplication && <div className={`thank-you-send-status ${messageApplication.interviewPreparation.thankYouSentAt ? "thank-you-send-status-complete" : ""}`}>
                  <div>{messageApplication.interviewPreparation.thankYouSentAt ? <CheckCircle2 className="h-5 w-5" /> : <Clock3 className="h-5 w-5" />}<span><strong>{messageApplication.interviewPreparation.thankYouSentAt ? (language === "he" ? "הודעת התודה סומנה כנשלחה" : "Thank-you marked as sent") : (language === "he" ? "שלחתם את ההודעה בשירות הדוא״ל?" : "Sent the message from your email service?")}</strong><small>{messageApplication.interviewPreparation.thankYouSentAt ? `${language === "he" ? "תועד בתאריך" : "Recorded"} ${formatDate(language, messageApplication.interviewPreparation.thankYouSentAt, true)} · ${language === "he" ? "מעקב" : "Follow-up"} ${formatDate(language, messageApplication.interviewPreparation.thankYouFollowUpDue)}` : (language === "he" ? "Carvio לא מניח שההודעה נשלחה עד שתאשרו זאת." : "Carvio will not assume delivery until you confirm it.")}</small></span></div>
                  {!messageApplication.interviewPreparation.thankYouSentAt && <button className="secondary-button" onClick={markThankYouSent} type="button"><CheckCircle2 className="h-4 w-4" />{language === "he" ? "סימון כנשלחה ותכנון מעקב" : "Mark sent & plan follow-up"}</button>}
                </div>}
                <p className="message-email-help">{language === "he" ? "הטיוטה לא נשלחה. בדקו את הנוסח ושלחו באמצעות שירות הדוא״ל שבחרתם." : "The draft has not been sent. Review it and send through your chosen email service."}</p>
              </> : <div className="message-draft-empty"><WandSparkles className="h-9 w-9" /><p>{language === "he" ? "הפנייה המלוטשת תופיע כאן" : "Your polished message will appear here"}</p><span>{language === "he" ? "בחרו נמען ומטרה, ואז צרו טיוטה. תוכלו לערוך אותה כאן." : "Choose a recipient and goal, then create an editable draft here."}</span></div>}
            </div>
          </div>
          )}
        </section>
      <section hidden={!SOCIAL_POST_ENABLED} className={`calm-view social-studio-panel ${!SOCIAL_POST_ENABLED || activeView !== "tools" || !expandedTools.social ? "calm-view-hidden" : ""}`} id="social-studio">
          <div className="section-heading tool-card-heading relative">
            <div className="tool-card-copy">
              <p className="eyebrow flex items-center gap-2 text-orange-300"><Send className="h-4 w-4" /> {language === "he" ? "סטודיו פוסטים חכם" : "Smart Post Studio"}</p>
              <h2 className="section-title">{language === "he" ? "הפכו רעיון לפוסט שאנשים ירצו לקרוא" : "Turn an idea into a post people want to read"}</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">{language === "he" ? "בחרו פלטפורמה, קהל, מטרה וטון. Carvio תיצור טיוטה מותאמת שתוכלו לערוך, לשתף ולפרסם." : "Choose the platform, audience, purpose and tone. Carvio creates a platform-aware draft you can edit, share and publish."}</p>
            </div>
            <figure className="tool-card-illustration tool-card-illustration-social"><Image alt={language === "he" ? "איור אנושי מופשט של הפיכת רעיון אחד למספר פוסטים" : "Abstract human illustration of turning one idea into several social posts"} fill sizes="(max-width: 767px) 92px, 176px" src="/carvio-smart-post-studio-v2.webp" /><span aria-hidden="true"><Send className="h-4 w-4" /></span></figure>
            <div className="tool-card-actions"><button aria-expanded={expandedTools.social} className="secondary-button" onClick={() => setExpandedTools((current) => ({ ...current, social: !current.social, studio: false, cv: false, interview: false, offer: false }))} type="button">{expandedTools.social ? (language === "he" ? "סגירת הסטודיו" : "Close studio") : (language === "he" ? "פתיחת הסטודיו" : "Open studio")}<ChevronDown className={`h-4 w-4 transition ${expandedTools.social ? "rotate-180" : ""}`} /></button></div>
          </div>
          {expandedTools.social && (
            <div className="relative mt-6 grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
              <div className="space-y-5">
                <fieldset>
                  <legend className="text-sm font-semibold text-slate-200">{language === "he" ? "1. איפה מפרסמים?" : "1. Where are you posting?"}</legend>
                  <div className="mt-3 grid grid-cols-3 gap-2">{([["LinkedIn", Briefcase], ["Instagram", Camera], ["Facebook", MessageCircle]] as [SocialPlatform, typeof Briefcase][]).map(([platform, PlatformIcon]) => <button aria-pressed={postProfile.platform === platform} className={`social-platform-card ${postProfile.platform === platform ? "social-platform-card-active" : ""}`} key={platform} onClick={() => setPostProfile({ ...postProfile, platform })} type="button"><PlatformIcon aria-hidden="true" className="h-6 w-6" /><span>{platform}</span></button>)}</div>
                </fieldset>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={language === "he" ? "נושא הפוסט" : "Post topic"}><input className="form-control" onChange={(event) => setPostProfile({ ...postProfile, topic: event.target.value })} placeholder={language === "he" ? "למשל: מנהיגות בתקופה של שינוי" : "Leading through change"} value={postProfile.topic} /></Field>
                  <Field label={language === "he" ? "למי הפוסט מיועד?" : "Who should this resonate with?"}><input className="form-control" onChange={(event) => setPostProfile({ ...postProfile, audience: event.target.value })} placeholder={language === "he" ? "מנהלים, אנשי HR, מחפשי עבודה..." : "Leaders, HR peers, job seekers…"} value={postProfile.audience} /></Field>
                  <Field label={language === "he" ? "מטרת הפוסט" : "Post goal"}><select className="form-control" onChange={(event) => setPostProfile({ ...postProfile, goal: event.target.value as PostProfile["goal"] })} value={postProfile.goal}>{(["Share expertise", "Tell a story", "Start a conversation", "Celebrate a milestone", "Job-search visibility"] as PostProfile["goal"][]).map((goal) => <option key={goal} value={goal}>{language === "he" ? ({ "Share expertise": "שיתוף מומחיות", "Tell a story": "סיפור אישי", "Start a conversation": "פתיחת שיחה", "Celebrate a milestone": "ציון הישג", "Job-search visibility": "חשיפה בחיפוש עבודה" } as Record<PostProfile["goal"], string>)[goal] : goal}</option>)}</select></Field>
                  <Field label={language === "he" ? "אורך" : "Length"}><select className="form-control" onChange={(event) => setPostProfile({ ...postProfile, length: event.target.value as PostProfile["length"] })} value={postProfile.length}><option value="Short">{language === "he" ? "קצר" : "Short"}</option><option value="Medium">{language === "he" ? "בינוני" : "Medium"}</option><option value="Long">{language === "he" ? "ארוך" : "Long"}</option></select></Field>
                </div>
                <fieldset><legend className="text-sm font-semibold text-slate-200">{language === "he" ? "2. בחירת סגנון" : "2. Choose the voice"}</legend><div className="mt-3 flex flex-wrap gap-2">{(["Thoughtful", "Bold", "Warm", "Practical", "Inspirational"] as PostProfile["tone"][]).map((tone) => <button aria-pressed={postProfile.tone === tone} className={`message-pill ${postProfile.tone === tone ? "message-pill-active" : ""}`} key={tone} onClick={() => setPostProfile({ ...postProfile, tone })} type="button">{language === "he" ? ({ Thoughtful: "מעורר מחשבה", Bold: "נועז", Warm: "חם ואישי", Practical: "מעשי", Inspirational: "מעורר השראה" } as Record<PostProfile["tone"], string>)[tone] : tone}</button>)}</div></fieldset>
                <Field label={language === "he" ? "המסר המרכזי" : "The one point people should remember"}><textarea className="form-control min-h-24 resize-y" onChange={(event) => setPostProfile({ ...postProfile, keyPoint: event.target.value })} placeholder={language === "he" ? "כתבו במשפט אחד מה תרצו שהקורא ייקח מהפוסט" : "Write the core takeaway in one sentence"} value={postProfile.keyPoint} /></Field>
                <Field label={language === "he" ? "קריאה לפעולה (אופציונלי)" : "Call to action (optional)"}><input className="form-control" onChange={(event) => setPostProfile({ ...postProfile, callToAction: event.target.value })} placeholder={language === "he" ? "למשל: מה דעתכם?" : "What do you think?"} value={postProfile.callToAction} /></Field>
                <button className="primary-button social-generate-button w-full sm:w-auto" onClick={createPostDraft} type="button"><WandSparkles className="h-4 w-4" /> {language === "he" ? "יצירת פוסט" : "Create my post"}</button>
              </div>
              <div className="social-preview">
                <div className="flex items-center justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wider text-orange-300">{postProfile.platform} preview</p><h3 className="mt-1 font-semibold">{language === "he" ? "הפוסט שלך" : "Your post draft"}</h3><p className="mt-1 text-xs text-slate-500">{language === "he" ? "אפשר לערוך כל מילה לפני הפרסום" : "Edit every word before publishing"}</p></div>{(() => { const PlatformIcon = postProfile.platform === "LinkedIn" ? Briefcase : postProfile.platform === "Instagram" ? Camera : MessageCircle; return <PlatformIcon aria-hidden="true" className="h-8 w-8" />; })()}</div>
                <textarea aria-label="Social post draft" className="form-control mt-5 min-h-96 resize-y text-base leading-7" onChange={(event) => setGeneratedPost(event.target.value)} placeholder={language === "he" ? "אפשר לכתוב כאן פוסט באופן עצמאי, או להשתמש באשף ליצירת טיוטה." : "Write your own post here, or use the assistant to create a draft."} value={generatedPost} />
                <div className="mt-4 flex flex-wrap gap-2">
                  <button className="secondary-button" disabled={!generatedPost.trim()} onClick={() => { void navigator.clipboard.writeText(generatedPost); setNotice(language === "he" ? "הפוסט הועתק 📋" : "Post copied 📋"); }} type="button"><Copy className="h-4 w-4" /> {language === "he" ? "העתקה" : "Copy"}</button>
                  <button className="primary-button bg-orange-500 hover:bg-orange-400" disabled={!generatedPost.trim()} onClick={() => { void sharePost(); }} type="button"><Send className="h-4 w-4" /> {language === "he" ? "שיתוף מהטלפון" : "Share from device"}</button>
                  <button className="secondary-button" onClick={() => { void openSocialPlatform(); }} type="button"><ExternalLink className="h-4 w-4" /> {language === "he" ? `פתיחת ${postProfile.platform}` : `Open ${postProfile.platform}`}</button>
                </div>
                <div className="mt-4 rounded-xl border border-orange-400/15 bg-orange-400/5 p-3 text-xs leading-5 text-slate-400"><strong className="text-orange-200">{language === "he" ? "פרסום בשליטתך:" : "You stay in control:"}</strong> {language === "he" ? "Carvio תעתיק את הפוסט ותפתח את הפלטפורמה. מטעמי פרטיות ובטיחות, רק אתם מאשרים את הפרסום הסופי." : "Carvio copies the post and opens the platform. For privacy and safety, only you approve the final publication."}</div>
              </div>
            </div>
          )}
        </section>
    </>
  );
}
