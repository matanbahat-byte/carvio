import { CV_INDEXED_JOB_ID } from "@/lib/cv-job-entry";
import { InterviewRolePicker } from "@/components/interview-role-picker";
import { buildCvJobFit } from "@/lib/cv-job-fit";
import { EvidenceLinksEditor } from "@/components/evidence-links-editor";
import Image from "next/image";
import dynamic from "next/dynamic";
import { reviewResumeText } from "@/lib/resume-review";
import { extractJobRequirements, splitRequirementText } from "@/lib/job-requirements";
import { Fragment } from "react";
import { emitProductEvent } from '@/lib/product-analytics';
import { ArrowUpRight, Check, ChevronDown, Copy, FileCheck2, FileText, Link2, LoaderCircle, MessagesSquare, Scale, Sparkles, Target, UploadCloud, X, WandSparkles, Wrench } from "lucide-react";

import { Field } from "./SharedViews";
import { CareerTool, HOME_TOOL_IDS, OFFER_REVIEW_ENABLED, PICKER_TOOL_IDS, careerToolMeta, extractResumeText, formatFileSize, isClosedApplicationStatus, makeId, workspaceStorage } from "./WorkspaceModel";
import { AiEvidenceForm } from "./WritingTools";
import type { WorkspaceProps } from "./useWorkspace";

export const InterviewStudio = dynamic(() => import("@/components/interview-studio").then(m => m.InterviewStudio), { ssr: false });

const CvStudio = dynamic(() => import("@/components/cv-studio").then(m => m.CvStudio), { ssr: false });

type RenderCareerToolsSectionProps = WorkspaceProps<
  | "enterWorkspace"
  | "language"
  | "openCareerTool"
  | "switchView"
>;

export function renderCareerToolsSection(workspace: RenderCareerToolsSectionProps["workspace"], where: "workspace" | "landing") {
  const {
    enterWorkspace,
    language,
    openCareerTool,
    switchView,
  } = workspace;

  const he = language === "he";
  const meta = careerToolMeta(language);
  const launch = (id: CareerTool, cvPath?: "match" | "studio") => {
    if (where === "landing") {
      emitProductEvent("landing_cta_clicked", { method: cvPath ? `career_cv_${cvPath}` : `career_${id}`, screen: "home" });
      enterWorkspace();
    }
    switchView("tools"); openCareerTool(id, cvPath);
  };
  const cards = [
    { key: "cv-entry", ...meta.cv, onClick: () => launch("cv", "match") },
    { key: "cv-studio", Icon: FileText, title: "CV Studio", detail: he ? "יצירה ושיפור של קורות חיים" : "Build and improve your CV", onClick: () => launch("cv", "studio") },
    { key: "interview", ...meta.interview, onClick: () => launch("interview") },
    { key: "studio", ...meta.studio, onClick: () => launch("studio") },
  ];
  return (
    <section data-home-section={where === "landing" ? "tools" : undefined} className="home-career-tools" id={where === "workspace" ? "home-career-tools" : "home-career-tools-landing"} aria-labelledby={`home-career-tools-title-${where}`}>
      <div className="home-career-tools-heading">
        <div>
          <div className="home-career-tools-eyebrow"><p className="home-career-tools-kicker"><Sparkles aria-hidden="true" /> CARVIO INSIDER</p><span className="home-career-tools-free"><Check size={14} aria-hidden="true" />{language === "he" ? "כל הכלים בחינם" : "All tools are free"}</span></div>
          <h2 id={`home-career-tools-title-${where}`}>{language === "he" ? "הצעד הבא בקריירה שלך" : "Your next career move"}</h2>
          <p>{language === "he" ? "להתבלט, להגיע מוכנים ולהתקדם בקריירה." : "Stand out. Feel prepared. Get ahead."}</p>
        </div>

      </div>
      <div className="home-career-tools-grid">
        {where === "landing" ? <>{cards.map(({ key, Icon, title, detail, onClick }) => <button type="button" className="home-career-tool" data-home-career-tool={key} onClick={onClick} key={key}><span className="home-career-tool-icon"><Icon aria-hidden="true" /></span><span className="home-career-tool-copy"><strong>{title}</strong><small>{detail}</small></span><ArrowUpRight className="home-career-tool-arrow" aria-hidden="true" /></button>)}
        <a href={`/find?lang=${language}#paste-job`} className="home-career-tool" data-landing-action="paste" onClick={() => emitProductEvent("landing_cta_clicked", { method: "add_by_job_link", screen: "home" })}><span className="home-career-tool-icon"><Link2 aria-hidden="true" /></span><span className="home-career-tool-copy"><strong>{he ? "הוספת משרה מקישור" : "Add a job by link"}</strong><small>{he ? "כבר יש לכם קישור למשרה?" : "Already have a job link?"}</small></span><ArrowUpRight className="home-career-tool-arrow" aria-hidden="true" /></a></> : (HOME_TOOL_IDS.map(id => ({ id, ...careerToolMeta(language)[id] })) as { id: CareerTool; Icon: typeof MessagesSquare; title: string; detail: string }[]).map(({ id, Icon, title }) => (
          <button key={id} type="button" data-home-career-tool={id} className="home-career-tool" onClick={() => { launch(id); }}>
            <span className="home-career-tool-icon"><Icon aria-hidden="true" /></span>
            <span className="home-career-tool-copy"><strong>{title}</strong><small>{language === "he" ? (id === HOME_TOOL_IDS[0] ? "ליצור רושם ראשוני חזק" : id === HOME_TOOL_IDS[1] ? "להתכונן בביטחון" : "לגלות חוזקות ופערים") : (id === HOME_TOOL_IDS[0] ? "Make a stronger first impression" : id === HOME_TOOL_IDS[1] ? "Practice with confidence" : "Discover your strengths and gaps")}</small></span>
            <ArrowUpRight className="home-career-tool-arrow" aria-hidden="true" />
          </button>
        ))}
      </div>
    </section>
  );
}

type CareerToolPickerProps = WorkspaceProps<
  | "activeView"
  | "language"
  | "openCareerTool"
>;

export function CareerToolPicker({ workspace }: CareerToolPickerProps) {
  const {
    activeView,
    language,
    openCareerTool,
  } = workspace;
  return (
    <section className={`calm-view panel tools-hub ${activeView !== "tools" ? "calm-view-hidden" : ""}`} id="career-tools">
          <div className="tools-hub-heading"><div><p className="eyebrow"><Wrench className="h-4 w-4" />{language === "he" ? "כלי קריירה" : "Career tools"}</p><h2>{language === "he" ? "מה תרצו לעשות עכשיו?" : "What do you want to do now?"}</h2><p>{language === "he" ? "בחרו משימה אחת. רק הכלי הנחוץ ייפתח." : "Choose one task. Only the tool you need will open."}</p></div></div>
          <div className="tools-picker" role="list">
            {PICKER_TOOL_IDS.map(id => { const meta = careerToolMeta(language)[id]; return <button key={id} onClick={() => openCareerTool(id)} role="listitem" type="button"><span className="tools-picker-icon tools-picker-icon-pink"><meta.Icon className="h-5 w-5" /></span><span><strong>{meta.title}</strong><small>{meta.detail}</small></span></button>; })}
          </div>
        </section>
  );
}

type CareerToolsProps = WorkspaceProps<
  | "activeView"
  | "applications"
  | "cloudAccountStatus"
  | "copy"
  | "createPracticeRole"
  | "createRewriteDraft"
  | "cvEvidenceApplicationId"
  | "cvJobEntry"
  | "cvMatchJobId"
  | "cvEntryPath"
  | "expandedTools"
  | "hydrated"
  | "interviewPrepDraft"
  | "language"
  | "offerDecisionApplicationId"
  | "offerDecisionDraft"
  | "openEditApplication"
  | "openInterviewPreparation"
  | "openOfferDecision"
  | "removeResume"
  | "restoreRewriteDraft"
  | "resumeProcessing"
  | "resumes"
  | "resumeText"
  | "rewriteDraft"
  | "rewriteReady"
  | "rewriteState"
  | "rewriteStorageError"
  | "saveAiEvidence"
  | "savedCvJob"
  | "savePastedResume"
  | "saveRewriteState"
  | "selectedResumeId"
  | "selectedResumeReadState"
  | "selectResume"
  | "setApplications"
  | "setCvEvidenceApplicationId"
  | "setExpandedTools"
  | "setInterviewPrepDraft"
  | "setNotice"
  | "setOfferDecisionDraft"
  | "setResumes"
  | "setResumeText"
  | "setUserProfile"
  | "switchView"
  | "updateEvidenceLinks"
  | "uploadResumes"
  | "userProfile"
>;

export function CareerTools({ workspace }: CareerToolsProps) {
  const {
    activeView,
    applications,
    cloudAccountStatus,
    copy,
    createPracticeRole,
    createRewriteDraft,
    cvEvidenceApplicationId,
    cvJobEntry,
    cvMatchJobId,
    cvEntryPath,
    expandedTools,
    hydrated,
    interviewPrepDraft,
    language,
    offerDecisionApplicationId,
    offerDecisionDraft,
    openEditApplication,
    openInterviewPreparation,
    openOfferDecision,
    removeResume,
    restoreRewriteDraft,
    resumeProcessing,
    resumes,
    resumeText,
    rewriteDraft,
    rewriteReady,
    rewriteState,
    rewriteStorageError,
    saveAiEvidence,
    savedCvJob,
    savePastedResume,
    saveRewriteState,
    selectedResumeId,
    selectedResumeReadState,
    selectResume,
    setApplications,
    setCvEvidenceApplicationId,
    setExpandedTools,
    setInterviewPrepDraft,
    setNotice,
    setOfferDecisionDraft,
    setResumes,
    setResumeText,
    setUserProfile,
    switchView,
    updateEvidenceLinks,
    uploadResumes,
    userProfile,
  } = workspace;
  return (
    <>
      <section className={`calm-view panel overflow-hidden ${activeView !== "tools" || !expandedTools.cv ? "calm-view-hidden" : ""}`} id="cv-lab">
          {expandedTools.cv && <CvStudio key={cvMatchJobId || cvEntryPath || "cv-workspace"} initialMatch={cvEntryPath === "match"} language={language} signedIn={Boolean(cloudAccountStatus.email)} resumes={resumes.map(item => ({ id: item.id, name: item.name, extractedText: item.extractedText }))} initialJobId={cvMatchJobId} jobs={[...(cvJobEntry && !savedCvJob ? [{ id: CV_INDEXED_JOB_ID, role: cvJobEntry.role, company: cvJobEntry.company }] : []), ...applications.map(item => ({ id: item.id, role: item.role, company: item.company, requirements: item.requirements, jobDescription: item.jobDescription }))]} profile={{ name: userProfile.name, targetRole: userProfile.targetRole, seniority: userProfile.seniority, professionalSummary: userProfile.professionalSummary, cvStudio: userProfile.cvStudio, careerDna: userProfile.careerDna }} storage={workspaceStorage} extractFile={async (file) => { if (file.size > 10_000_000) throw new Error("too-large"); return extractResumeText(file); }} onSaveResume={(name, text) => setResumes((items) => items.some((item) => item.extractedText === text) || items.length >= 6 ? items : [...items, { id: makeId("resume"), name, size: text.length, type: "text/plain", addedAt: new Date().toISOString(), extractedText: text, readState: "ready" }])} onProfile={(patch) => setUserProfile((current) => ({ ...current, ...patch }))} />}
          <details className="panel" id="cv-evidence-details"><summary>{language === "he" ? "מיפוי ראיות למשרה" : "Map evidence to an application"}</summary><Field label={language === "he" ? "בחירת משרה לראיה" : "Choose an application for evidence"}><select className="form-control" value={cvEvidenceApplicationId} onChange={event => setCvEvidenceApplicationId(event.target.value)}><option value="">{language === "he" ? "בחירה" : "Choose"}</option>{applications.map(item => <option key={item.id} value={item.id}>{item.role} · {item.company}</option>)}</select></Field>{applications.filter(item => item.id === cvEvidenceApplicationId).map(item => { const he = language === "he"; const reqs = item.requirementEvidence?.length ? item.requirementEvidence.map(r => r.requirement) : item.requirements?.trim() ? splitRequirementText(item.requirements) : extractJobRequirements(item.jobDescription || ""); const fit = buildCvJobFit(reqs, resumeText, userProfile.professionalSummary || ""); return <section className="cv-job-fit" key={"fit-" + item.id} aria-label={he ? "התאמה בין קורות החיים למשרה" : "CV fit for this job"}>
            <h4>{he ? "התאמת קורות החיים למשרה" : "CV fit for this job"}</h4>
            {!reqs.length ? <><p>{he ? "אם הדרישות לא מופיעות כאן, אפשר להדביק אותן ידנית." : "If the requirements do not appear here, you can paste them manually."}</p><button type="button" className="secondary-button" onClick={() => openEditApplication(item)}>{he ? "הדבקת דרישות המשרה" : "Paste job requirements"}</button></> : !resumeText.trim() ? <ul data-cv-saved-requirements aria-label={he ? "דרישות מהמשרה השמורה" : "Requirements from the saved job"}>{reqs.map((requirement, index) => <li key={index} dir="auto">{requirement}</li>)}</ul> : <>
              <p className="cv-job-fit-note">{he ? "בחירה וסידור מחדש של שורות מקורות החיים שלכם, בלי שינוי ניסוח. התאמת מילים אינה הוכחה." : "Selects and reorders your own CV lines without rewording. A word match is not proof."}</p>
              <h5>{he ? "שורות שנראות רלוונטיות" : "Lines that look relevant"}</h5>
              <ul>{fit.matches.map(m => <li key={m.requirement + m.line}><strong>{m.requirement}</strong><span dir="auto">{m.line}</span><small>{he ? "מילים תואמות: " : "Matched words: "}{m.shared.join(", ")}</small></li>)}</ul>
              {fit.gaps.length > 0 && <><h5>{he ? "דרישות ללא שורה תואמת" : "Requirements with no matching line"}</h5><ul>{fit.gaps.map(g => <li key={g}><strong>{g}</strong><small>{he ? "הוסיפו ניסיון רק אם הוא נכון." : "Add experience only if it is true."}</small></li>)}</ul></>}
              {fit.keywordsMissing.length > 0 && <p><strong>{he ? "מילים מהמשרה שלא מופיעות בקורות החיים: " : "Job words not found in your CV: "}</strong><span dir="auto">{fit.keywordsMissing.join(", ")}</span></p>}
              <h5>{he ? "סדר מוצע לקורות החיים (ניתן לעריכה)" : "Suggested CV order (editable)"}</h5>
              <textarea className="form-control" dir="auto" key={"order-" + item.id + "-" + fit.reordered.length} defaultValue={fit.reordered} rows={8} aria-label={he ? "סדר מוצע לקורות החיים" : "Suggested CV order"} />
            </>}
          </section>; })}{applications.filter(item => item.id === cvEvidenceApplicationId).map(item => <Fragment key={item.id}><AiEvidenceForm language={language} requirements={item.requirementEvidence} onSave={(text, ids) => saveAiEvidence(item.id, text, ids)} /><EvidenceLinksEditor applicationId={item.id} items={item.evidenceItems || []} requirements={item.requirementEvidence} language={language} onSave={(id, ids) => updateEvidenceLinks(item.id, id, ids)} /></Fragment>)}</details>
          <div className="section-heading tool-card-heading">
            <div className="tool-card-copy"><p className="eyebrow flex items-center gap-2 text-emerald-300"><FileText className="h-4 w-4" /> {copy.cv}</p><h2 className="section-title">{language === "he" ? "הפכו כל גרסה של קורות החיים לסיפור מקצועי חזק יותר" : "Turn every CV version into a stronger story"}</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">{language === "he" ? "שמרו עד שש גרסאות, קבלו בדיקת מבנה פרטית ובנו שכתוב אמין בלי להמציא ניסיון." : "Keep up to six versions, receive a private structure review, and build a grounded rewrite without inventing experience."}</p></div>
            <figure className="tool-card-illustration tool-card-illustration-cv"><Image alt={language === "he" ? "איור של השוואת מספר גרסאות קורות חיים ושיפורן בהדרגה" : "Illustration of comparing several CV versions and improving them step by step"} fill sizes="(max-width: 767px) 92px, 176px" src="/carvio-cv-review-versions-v2.webp" /><span aria-hidden="true"><FileCheck2 className="h-4 w-4" /></span></figure>
            <div className="tool-card-actions"><label className={`primary-button ${resumes.length >= 6 || resumeProcessing ? "pointer-events-none opacity-50" : ""}`}>{resumeProcessing ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />} {language === "he" ? (resumeProcessing ? "קורא את קורות החיים…" : "העלאת קורות חיים") : (resumeProcessing ? "Reading CV…" : "Upload CV")}<input accept=".pdf,.docx,.txt,.md,.rtf,text/*,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="sr-only" disabled={resumes.length >= 6 || resumeProcessing} multiple onChange={(event) => { void uploadResumes(event.target.files); event.target.value = ""; }} type="file" /></label><button aria-expanded={expandedTools.cv} className="secondary-button" onClick={() => setExpandedTools((current) => ({ ...current, cv: !current.cv, studio: false, social: false, interview: false, offer: false }))} type="button">{language === "he" ? (expandedTools.cv ? "הסתרת הבדיקה" : "פתיחת מעבדת קורות החיים") : (expandedTools.cv ? "Hide review" : "Explore CV Lab")}<ChevronDown className={`h-4 w-4 transition ${expandedTools.cv ? "rotate-180" : ""}`} /></button></div>
          </div>
          {expandedTools.cv && (() => { const he = language === "he"; const hasCv = Boolean(resumeText.trim()); const hasJob = Boolean(cvEvidenceApplicationId); const openEvidence = () => { const d = document.getElementById("cv-evidence-details") as HTMLDetailsElement | null; if (d) { d.open = true; d.scrollIntoView({ behavior: "auto", block: "start" }); } }; const steps: { label: string; hint: string; state: "done" | "now" | "next"; action?: () => void; cta?: string }[] = [
            { label: he ? "קורות חיים" : "Your CV", state: hasCv ? "done" : "now", hint: hasCv ? (he ? "נטענו וניתנים לעריכה." : "Loaded and editable.") : (he ? "העלו קובץ או הדביקו טקסט." : "Upload a file or paste the text.") },
            { label: he ? "בחירת משרה" : "Choose the job", state: !hasCv ? "next" : hasJob ? "done" : "now", hint: hasJob ? (he ? "המשרה נבחרה." : "Job selected.") : (he ? "ההשוואה נעשית מול דרישות המשרה שנשמרו." : "The comparison uses the requirements you saved."), action: hasCv && !hasJob ? openEvidence : undefined, cta: he ? "בחירת משרה" : "Choose a job" },
            { label: he ? "התאמה וסדר השורות" : "Fit and line order", state: hasCv && hasJob ? "now" : "next", hint: he ? "שורות רלוונטיות, פערים וסדר מוצע. הניסוח לא משתנה." : "Relevant lines, gaps and a suggested order. Wording is not changed.", action: hasCv && hasJob ? openEvidence : undefined, cta: he ? "מעבר להתאמה" : "Go to the fit" },
          ]; return <ol className="flow-steps" aria-label={he ? "שלבי התאמת קורות החיים" : "CV tailoring steps"}>{steps.map((st, i) => <li key={st.label} data-state={st.state}><span className="flow-steps-dot" aria-hidden="true">{st.state === "done" ? "✓" : i + 1}</span><span className="flow-steps-copy"><strong>{st.label}</strong><small>{st.hint}</small></span>{st.action && st.state === "now" && <button type="button" className="flow-steps-cta" onClick={st.action}>{st.cta}</button>}</li>)}</ol>; })()}
          {expandedTools.cv && (
          <div className="mt-6 grid gap-5 xl:grid-cols-[0.8fr_1.2fr]">
            <div className="space-y-3">
              <div className="flex items-center justify-between text-sm"><span className="text-slate-400">{language === "he" ? "גרסאות שמורות" : "Saved versions"}</span><span className="rounded-full bg-emerald-400/10 px-2.5 py-1 text-xs text-emerald-300">{resumes.length}/6</span></div>
              {resumes.length === 0 ? <div className="rounded-2xl border border-dashed border-emerald-400/20 bg-emerald-400/5 p-8 text-center"><FileText className="mx-auto h-9 w-9 text-emerald-300" /><p className="mt-3 font-medium">{language === "he" ? "העלאת קורות החיים הראשונים" : "Upload your first CV"}</p><p className="mt-2 text-sm leading-6 text-slate-400">{language === "he" ? "ניתן לקרוא PDF עם טקסט, DOCX וקובצי טקסט במכשיר. מקבצים סרוקים יש להדביק טקסט." : "Text-based PDF, DOCX, and text files can be read on this device. For scanned files, paste the text."}</p></div> : resumes.map((resume) => <div className={`content-card flex w-full items-center gap-3 text-left ${selectedResumeId === resume.id ? "border-emerald-400/35 bg-emerald-400/5" : ""}`} key={resume.id}><button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => selectResume(resume)} type="button"><div className="rounded-xl bg-emerald-400/10 p-2.5 text-emerald-300"><FileCheck2 className="h-5 w-5" /></div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-slate-100">{resume.name}</p><p className="mt-1 text-xs text-slate-500"><bdi>{formatFileSize(resume.size)}</bdi> · {language === "he" ? (resume.extractedText ? "מוכן לבדיקה" : "נדרש טקסט לעריכה") : (resume.extractedText ? "Review ready" : "Needs editable text")}</p></div></button><button aria-label={language === "he" ? "הסרת קורות החיים" : "Remove CV"} className="icon-button h-8 w-8" onClick={() => removeResume(resume)} type="button"><X className="h-4 w-4" /></button></div>)}
            </div>
            <div className="cv-review-surface rounded-2xl border border-white/10 bg-slate-950/55 p-5">
              <div className="flex items-center gap-3"><div className="rounded-xl bg-teal-700/10 p-2.5 text-teal-700"><WandSparkles className="h-5 w-5" /></div><div><h3 className="font-semibold">{language === "he" ? "בדיקה מקצועית של קורות החיים" : "Professional CV review"}</h3><p className="text-xs text-slate-500">{language === "he" ? "בדיקת פיילוט פרטית, מבוססת כללים, במכשיר הזה" : "Private, rules-based pilot review on this device"}</p></div></div>
              <div className="mt-5 rounded-2xl border border-emerald-400/20 bg-emerald-400/5 p-4" role="status">
                {!resumeProcessing && !resumeText.trim() && selectedResumeReadState && <p className="text-sm">{selectedResumeReadState === "too-large" ? (language === "he" ? "הקובץ גדול מ־10MB. העלו קובץ קטן יותר או הדביקו טקסט." : "This file exceeds 10 MB. Upload a smaller file or paste text.") : selectedResumeReadState === "unsupported" ? (language === "he" ? "פורמט הקובץ אינו נתמך. הדביקו את התוכן כטקסט." : "This file format is unsupported. Paste its text instead.") : selectedResumeReadState === "error" ? (language === "he" ? "קריאת הקובץ נכשלה. אפשר לנסות קובץ אחר או להדביק טקסט." : "The file couldn’t be read. Try another file or paste text.") : (language === "he" ? "לא נמצא טקסט קריא; ייתכן שזהו קובץ סרוק." : "No readable text was found; this may be a scanned file.")}</p>}
                <p className="text-sm font-semibold">{resumeProcessing ? (language === "he" ? "קוראים את הקובץ…" : "Reading your file…") : resumeText.trim() ? (language === "he" ? "הטקסט מוכן לבדיקה" : "Your text is ready for review") : selectedResumeId ? (language === "he" ? "לא חולץ טקסט מהקובץ שנבחר" : "No text could be extracted from the selected file") : (language === "he" ? "העלו קובץ או הדביקו טקסט כדי להתחיל" : "Upload a file or paste text to begin")}</p>
                <p className="mt-1 text-xs leading-5 text-slate-400">{language === "he" ? "ניתן לקרוא PDF עם טקסט, DOCX וקובצי טקסט. PDF סרוק, תמונות וקובצי Word ישנים מצריכים הדבקת טקסט. הקובץ המקורי נשאר במכשיר." : "Text-based PDF, DOCX, and text files are supported. Scanned PDFs, images, and older Word files need pasted text. The original file stays on your device."}</p>
              </div>
              <details className="mt-4" open><summary className="cursor-pointer text-sm font-medium text-slate-400 hover:text-slate-200">{language === "he" ? "הדבקת טקסט או עריכת הטקסט שחולץ" : "Paste text or edit extracted text"}</summary><Field label={language === "he" ? "טקסט קורות החיים לבדיקה" : "CV text for review"}><textarea className="form-control mt-1 min-h-44 resize-y" onChange={(event) => setResumeText(event.target.value)} placeholder={language === "he" ? "הדביקו את טקסט קורות החיים כאן" : "Paste CV text here if the file is scanned or could not be read."} value={resumeText} /></Field></details><button className="secondary-button mt-2" type="button" disabled={!resumeText.trim() || !hydrated || resumeProcessing} onClick={savePastedResume}>{language === "he" ? "שמירת גרסת קורות חיים" : "Save CV version"}</button>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">{reviewResumeText(resumeText, language).map((item, index) => <div className="insight-box" key={item}><p className="text-xs font-semibold text-cyan-300">{language === "he" ? `נקודת בדיקה ${index + 1}` : `Review point ${index + 1}`}</p><p className="mt-2 text-sm leading-6 text-slate-300">{item}</p></div>)}</div>
              <div className="mt-5 flex flex-wrap items-center gap-3"><button className="primary-button bg-teal-700 hover:bg-teal-700" disabled={!rewriteReady} onClick={createRewriteDraft} type="button"><WandSparkles className="h-4 w-4" /> {language === "he" ? "יצירת טיוטה נקייה" : "Create clean draft"}</button><span className="text-xs leading-5 text-slate-500">{language === "he" ? "עריכת ריווח בלבד, ללא שינוי עובדות או שכתוב באמצעות AI." : "Spacing cleanup only; no factual changes or AI rewriting."}</span></div>
              {rewriteStorageError && <p className="mt-3 text-sm" role="alert">{language === "he" ? "לא ניתן לקרוא או לשמור את הטיוטה במכשיר. הטיוטה השמורה לא הוחלפה. בדקו את האחסון ורעננו לפני ניסיון נוסף." : "The draft could not be read or saved on this device. The saved draft was not replaced. Check storage and reload before retrying."}</p>}
              {rewriteState.previous !== null && <details className="mt-4 rounded-2xl border border-teal-700/20 p-4" data-cv-draft-recovery><summary className="cursor-pointer font-medium">{language === "he" ? "עותק קודם ושחזור טיוטה" : "Previous copy and draft recovery"}</summary><p className="my-3 text-sm">{language === "he" ? "עותק קודם אחד נשמר במכשיר, גם לאחר רענון. שחזור מחליף את הטיוטה הנוכחית ושומר אותה כעותק הקודם." : "One previous copy is saved on this device, including after refresh. Restoring replaces the current draft and keeps it as the previous copy."}</p><Field label={language === "he" ? "תצוגת העותק הקודם" : "Previous draft preview"}><textarea className="form-control min-h-32" readOnly value={rewriteState.previous} /></Field><button className="secondary-button mt-3" disabled={!rewriteReady} onClick={restoreRewriteDraft} type="button">{language === "he" ? "שחזור הטיוטה הקודמת" : "Restore previous draft"}</button></details>}
              {rewriteDraft && <div className="mt-5"><Field label={language === "he" ? "טיוטה נקייה להעתקה" : "Clean draft to copy"}><textarea className="form-control min-h-64 resize-y" onChange={(event) => { saveRewriteState({ ...rewriteState, current: event.target.value }); }} value={rewriteDraft} /></Field><button className="secondary-button mt-3" onClick={() => { void navigator.clipboard.writeText(rewriteDraft); setNotice(language === "he" ? "הטיוטה הועתקה." : "Draft copied."); }} type="button">📋 {language === "he" ? "העתקת טיוטה" : "Copy draft"}</button></div>}
            </div>
          </div>
          )}
        </section>
      <section className={`calm-view panel interview-prep-panel ${activeView !== "tools" || !expandedTools.interview ? "calm-view-hidden" : ""}`} id="interview-prep">
          <div className="section-heading tool-card-heading">
            <div className="tool-card-copy"><p className="eyebrow flex items-center gap-2 text-amber-300"><Target className="h-4 w-4" />{language === "he" ? "הכנה ממוקדת־ראיות" : "Evidence-led preparation"}</p><h2 className="section-title">{language === "he" ? "הגיעו לראיון עם סיפורים שמוכיחים התאמה" : "Enter the interview with stories that prove your fit"}</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">{language === "he" ? "Carvio מחבר בין דרישות המשרה, ראיות אמיתיות ופערים שכדאי להסביר—ללא המצאת ניסיון." : "Carvio connects role requirements, real proof points, and gaps worth explaining—without inventing experience."}</p></div>
            <figure className="tool-card-illustration"><Image alt={language === "he" ? "איור של הכנה לראיון מקצועי" : "Illustration of professional interview preparation"} fill sizes="(max-width: 767px) 92px, 176px" src="/carvio-interview-preparation-v1.jpg" /></figure>
            <div className="tool-card-actions"><button aria-expanded={expandedTools.interview} className="secondary-button" onClick={() => setExpandedTools((current) => ({ ...current, interview: !current.interview, cv: false, offer: false, studio: false, social: false }))} type="button">{expandedTools.interview ? (language === "he" ? "סגירת ההכנה" : "Close preparation") : (language === "he" ? "פתיחת הכנת ראיון" : "Open interview preparation")}<ChevronDown className={`h-4 w-4 transition ${expandedTools.interview ? "rotate-180" : ""}`} /></button></div>
          </div>
          {expandedTools.interview && <div className="interview-prep-workspace"><div><h3>{language === "he" ? "מסמך ההכנה שלכם" : "Your preparation brief"}</h3><p>{language === "he" ? "ערכו את הסיפורים והשאלות עד שהם מדויקים, קצרים ואמיתיים." : "Edit the stories and questions until they are specific, concise, and true."}</p></div><InterviewRolePicker roles={applications.map((item) => ({ id: item.id, role: item.role, company: item.company, closed: isClosedApplicationStatus(item.status) }))} language={language} onOpen={(id) => { const application = applications.find((item) => item.id === id); if (application) openInterviewPreparation(application); }} onCreate={createPracticeRole} />{interviewPrepDraft ? <><textarea aria-label={language === "he" ? "מסמך הכנה לראיון" : "Interview preparation brief"} className="form-control" onChange={(event) => setInterviewPrepDraft(event.target.value)} value={interviewPrepDraft} /><div className="workspace-context-actions"><button className="secondary-button" onClick={() => { void navigator.clipboard.writeText(interviewPrepDraft); setNotice(language === "he" ? "מסמך ההכנה הועתק." : "Preparation brief copied."); }} type="button"><Copy className="h-4 w-4" />{language === "he" ? "העתקה" : "Copy brief"}</button></div></> : <div className="interview-prep-empty"><Target className="h-7 w-7" /><strong>{language === "he" ? "בחרו משרה כדי להתחיל" : "Choose a role to start"}</strong><p>{language === "he" ? "ההכנה נבנית אוטומטית ממה ששמרתם: משרה, דרישות וקורות חיים." : "Your brief is built automatically from what you saved: role, requirements and CV."}</p></div>}</div>}
        </section>
      <section hidden={!OFFER_REVIEW_ENABLED} className={`calm-view panel interview-prep-panel offer-decision-panel ${!OFFER_REVIEW_ENABLED || activeView !== "tools" || !expandedTools.offer ? "calm-view-hidden" : ""}`} id="offer-decision">
          <div className="section-heading tool-card-heading">
            <div className="tool-card-copy"><p className="eyebrow flex items-center gap-2 text-emerald-300"><Scale className="h-4 w-4" />{language === "he" ? "החלטה מבוססת־מידע" : "Grounded offer decision"}</p><h2 className="section-title">{language === "he" ? "הבינו את ההצעה לפני שאתם משיבים" : "Understand the offer before you respond"}</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">{language === "he" ? "Carvio מרכז את מה שכבר נשמר, מציף פרטים חסרים ומכין שאלות לשיחה—בלי להמציא תנאים." : "Carvio brings together what you saved, surfaces missing terms, and prepares questions for the conversation—without inventing details."}</p></div>
            <div className="offer-decision-visual" aria-hidden="true"><Scale className="h-8 w-8" /><span>{language === "he" ? "בהירות לפני החלטה" : "Clarity before commitment"}</span></div>
            <div className="tool-card-actions"><button aria-expanded={expandedTools.offer} className="secondary-button" onClick={() => setExpandedTools((current) => ({ ...current, offer: !current.offer, interview: false, cv: false, studio: false, social: false }))} type="button">{expandedTools.offer ? (language === "he" ? "סגירת המסמך" : "Close decision brief") : (language === "he" ? "פתיחת מסמך החלטה" : "Open decision brief")}<ChevronDown className={`h-4 w-4 transition ${expandedTools.offer ? "rotate-180" : ""}`} /></button></div>
          </div>
          <Field label={language === "he" ? "בחירת הצעה לבדיקה" : "Choose an offer to review"}><select className="form-control" value={offerDecisionApplicationId} onChange={(event) => { const application = applications.find((item) => item.id === event.target.value); if (application) openOfferDecision(application); }}><option value="">{language === "he" ? "בחרו הצעה…" : "Choose an offer…"}</option>{applications.filter((item) => item.status === "Offer").map((item) => <option key={item.id} value={item.id}>{item.role} · {item.company}</option>)}</select></Field>{!applications.some((item) => item.status === "Offer") && <button className="secondary-button" onClick={() => switchView("applications")} type="button">{language === "he" ? "למועמדויות ולעדכון שלב" : "Review applications and update a stage"}</button>}
          {expandedTools.offer && <div className="interview-prep-workspace offer-decision-workspace"><div><h3>{language === "he" ? "מסמך ההחלטה שלכם" : "Your offer decision brief"}</h3><p>{language === "he" ? "השלימו את החסר, כתבו מה חשוב לכם ואמתו כל תנאי מול ההצעה הרשמית." : "Fill the gaps, capture what matters to you, and verify every term against the official offer."}</p></div>{offerDecisionApplicationId ? <><textarea aria-label={language === "he" ? "מסמך החלטה על הצעה" : "Offer decision brief"} className="form-control" onChange={(event) => { const value = event.target.value; setOfferDecisionDraft(value); setApplications((items) => items.map((item) => item.id === offerDecisionApplicationId ? { ...item, offerDetails: { ...item.offerDetails, decisionBrief: value, decisionBriefUpdatedAt: new Date().toISOString() } } : item)); }} value={offerDecisionDraft} /><p role="status">{language === "he" ? "העריכה נשמרת אוטומטית בתוך המשרה שנבחרה." : "Edits are saved automatically inside the selected role."}</p><div className="workspace-context-actions"><button className="secondary-button" onClick={() => { void navigator.clipboard.writeText(offerDecisionDraft); setNotice(language === "he" ? "מסמך ההחלטה הועתק." : "Offer decision brief copied."); }} type="button"><Copy className="h-4 w-4" />{language === "he" ? "העתקה" : "Copy brief"}</button></div></> : <div className="interview-prep-empty"><Scale className="h-7 w-7" /><strong>{language === "he" ? "פתחו הצעה כדי להתחיל" : "Open an offer to begin"}</strong><p>{language === "he" ? "מתוך סביבת מועמדות בשלב הצעה, בחרו ‘בדיקת ההצעה’." : "From an application at Offer stage, choose ‘Review offer’."}</p></div>}</div>}
        </section>
    </>
  );
}
