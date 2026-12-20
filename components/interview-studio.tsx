"use client";

import "./interview-studio.css";
import { useEffect, useMemo, useState } from "react";
import { analyzeAnswer, buildFeedback, comparePoints, improvedStructure, nextFollowUp, openingQuestions, type StudioAttempt, type StudioQuestion, type StudioSession, type StudioTurn } from "@/lib/interview-studio";
import { interviewSuggestions } from "@/lib/interview-preparation";
import { analyzeRequirements, computeReadiness, credibleFrame, hardQuestions, interviewerLines, interviewerTarget, practiceTarget, type HardQuestion } from "@/lib/interview-readiness";
import { phase2Observe } from "@/lib/phase2-product-events";
import { emitProductEvent } from "@/lib/product-analytics";
import { buildPrepSummary } from "@/lib/interview-summary";
import { evidenceForRequirements } from "@/lib/evidence-links";
import type { InterviewKind } from "@/lib/interview-quick-brief";
import type { LinkedEvidence } from "@/lib/evidence-links";

type Application = { id: string; company: string; role: string; requirementEvidence: { id?: string; requirement: string; evidence: string }[]; evidenceItems?: LinkedEvidence[] };
const storageKey = (id: string) => `carvio.interview-studio.v1.${id}`;
const uid = () => Math.random().toString(36).slice(2, 9);

function load(id: string): StudioSession | null {
  try { const raw = window.localStorage.getItem(storageKey(id)); const parsed = raw ? JSON.parse(raw) : null; return parsed && Array.isArray(parsed.turns) ? parsed : null; } catch { return null; }
}
function save(id: string, session: StudioSession | null) {
  try { if (session) window.localStorage.setItem(storageKey(id), JSON.stringify(session)); else window.localStorage.removeItem(storageKey(id)); } catch { /* storage unavailable: practice still works for this visit */ }
}

const extrasKey = (id: string) => `carvio.interview-extras.v1.${id}`;
const draftKey = (id: string) => `carvio.interview-draft.v1.${id}`;
const readinessKey = (id: string) => `carvio.interview-readiness.v1.${id}`;
function loadExtras(id: string): string { try { const raw = window.localStorage.getItem(extrasKey(id)); const parsed = raw ? JSON.parse(raw) : null; return parsed && typeof parsed.interviewerQuestions === "string" ? parsed.interviewerQuestions : ""; } catch { return ""; } }

export function InterviewStudio({ application, kind, interviewLanguage, uiLanguage, cvText = "", summary = "" }: { application: Application; kind: InterviewKind; interviewLanguage: "he" | "en"; uiLanguage: "he" | "en"; cvText?: string; summary?: string }) {
  const ui = (he: string, en: string) => (uiLanguage === "he" ? he : en);
  const lang = interviewLanguage;
  const [session, setSession] = useState<StudioSession | null>(null);
  const [draft, setDraft] = useState("");
  const [retrying, setRetrying] = useState(false);
  const [loadedFor, setLoadedFor] = useState("");
  const [interviewerQuestions, setInterviewerQuestions] = useState("");
  const [resume, setResume] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [copied, setCopied] = useState(false);
  // Reload saved practice when the application changes (storage is an external system).
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { const stored = load(application.id); setSession(stored); setInterviewerQuestions(loadExtras(application.id)); setResume(Boolean(stored && stored.turns.length)); setShowSummary(false); setRetrying(false);
    let restored = ""; try { const raw = window.localStorage.getItem(draftKey(application.id)); const parsed = raw ? JSON.parse(raw) : null; const last = stored?.turns[stored.turns.length - 1]; if (parsed && last && parsed.turnId === last.id && typeof parsed.text === "string") restored = parsed.text; } catch { /* ignore */ }
    setDraft(restored); setLoadedFor(application.id); }, [application.id]);
  const requirements = useMemo(() => interviewSuggestions(application, lang).map(item => item.requirement), [application, lang]);
  const evidenceFor = (requirement?: string) => application.requirementEvidence.find(row => row.requirement === requirement)?.evidence || "";
  const turns = session?.turns || [];
  const current: StudioTurn | undefined = turns[turns.length - 1];
  const latest: StudioAttempt | undefined = current?.attempts[current.attempts.length - 1];
  const original = current?.attempts[0];
  const commit = (next: StudioSession | null) => { setSession(next); save(application.id, next); };
  const start = () => { phase2Observe('tool_started'); const first = openingQuestions(requirements, kind, lang)[0]; emitProductEvent("interview_practice_started", { method: "opening" }); commit({ startedAt: new Date().toISOString(), turns: [{ id: uid(), question: first, attempts: [] }] }); setDraft(""); };
  const asked = turns.map(turn => turn.question.id);
  const covered = turns.filter(turn => turn.attempts.length && turn.question.requirement).map(turn => turn.question.requirement as string);

  const statuses = useMemo(() => analyzeRequirements(evidenceForRequirements(application.requirementEvidence, application.evidenceItems || [], application.id), cvText), [application, cvText]);
  const hardList = hardQuestions({ statuses, role: application.role, kind, language: lang });
  const readiness = computeReadiness({ statuses, turns, interviewerQuestions, language: uiLanguage });
  useEffect(() => {
    if (loadedFor !== application.id) return;
    try { window.localStorage.setItem(readinessKey(application.id), JSON.stringify({ score: readiness.score, at: new Date().toISOString(), adjusted: readiness.adjusted, parts: readiness.components.map(item => [item.key, item.fraction === null ? null : Math.round(item.fraction * 100)]) })); } catch { /* storage unavailable */ }
  }, [readiness.score, readiness.adjusted, application.id, loadedFor]); // eslint-disable-line react-hooks/exhaustive-deps
  const saveInterviewerQuestions = (value: string) => { setInterviewerQuestions(value); try { window.localStorage.setItem(extrasKey(application.id), JSON.stringify({ interviewerQuestions: value })); } catch { /* storage unavailable */ } };
  const startWith = (question: StudioQuestion) => { if (!session) { phase2Observe('tool_started'); emitProductEvent("interview_practice_started", { method: question.type }); commit({ startedAt: new Date().toISOString(), turns: [{ id: uid(), question, attempts: [] }] }); setDraft(""); setRetrying(false); } else askNext(question); };
  const answeredIds = turns.filter(turn => turn.attempts.length).map(turn => turn.question.id);
  const goNext = () => {
    if (readiness.next.action === "hard") { const q = hardList.find(item => !answeredIds.includes(item.id)) || hardList[0]; if (q) startWith(q); }
    else if (readiness.next.action === "answer") { const q = openingQuestions(requirements, kind, lang).find(item => !asked.includes(item.id)); if (q) startWith(q); else if (!session) start(); }
    else if (readiness.next.action === "interviewer") document.getElementById(`interview-iq-${application.id}`)?.focus();
  };
  const prepSummary = buildPrepSummary({ role: application.role, company: application.company, professionalSummary: summary, statuses, turns, interviewerQuestions, language: uiLanguage });
  useEffect(() => {
    if (loadedFor !== application.id) return;
    try { if (draft.trim() && current) window.localStorage.setItem(draftKey(application.id), JSON.stringify({ turnId: current.id, text: draft })); else window.localStorage.removeItem(draftKey(application.id)); } catch { /* storage unavailable */ }
  }, [draft, current?.id, application.id, loadedFor]); // eslint-disable-line react-hooks/exhaustive-deps
  const copySummary = async () => { try { await navigator.clipboard.writeText(prepSummary.text); emitProductEvent("interview_summary_copied", { count: prepSummary.sections.filter(section => section.items.length).length }); setCopied(true); window.setTimeout(() => setCopied(false), 2500); } catch { setShowSummary(true); } };
  const printSummary = () => { emitProductEvent("interview_summary_printed", { count: prepSummary.sections.filter(section => section.items.length).length }); setShowSummary(true); window.setTimeout(() => window.print(), 150); };
  const submit = () => {
    if (!session || !current || !draft.trim()) return;
    const signals = analyzeAnswer(draft, current.question, lang);
    const attempt: StudioAttempt = { id: uid(), answer: draft, at: new Date().toISOString(), signals, feedback: buildFeedback(signals, current.question, lang) };
    const updated = session.turns.map(turn => turn.id === current.id ? { ...turn, attempts: [...turn.attempts, attempt] } : turn);
    commit({ ...session, turns: updated });
    if(!session.turns.some(turn=>turn.attempts.length))phase2Observe('tool_completed');
    emitProductEvent("interview_answer_checked", { method: current.question.type, count: current.attempts.length + 1 });
    setRetrying(false);
    setDraft("");
  };
  const followUp: StudioQuestion | null = current && latest
    ? nextFollowUp({ answer: latest.answer, signals: latest.signals, question: current.question, asked, requirements, coveredRequirements: covered, kind, language: lang })
    : null;
  const askNext = (question: StudioQuestion) => { if (!session) return; commit({ ...session, turns: [...session.turns, { id: uid(), question, attempts: [] }] }); setDraft(""); setRetrying(false); };
  const newQuestion = () => {
    const pool = openingQuestions(requirements, kind, lang).filter(question => !asked.includes(question.id));
    if (pool.length) askNext(pool[0]);
  };
  const remainingOpening = openingQuestions(requirements, kind, lang).filter(question => !asked.includes(question.id)).length;
  const currentHard = current?.question as HardQuestion | undefined;
  const isGapQuestion = currentHard?.type === "hard" && currentHard.gapKind === "gap";
  const structure = latest && (current?.question.type === "behavioral" || (currentHard?.type === "hard" && !isGapQuestion)) ? improvedStructure(latest.answer, evidenceFor(current?.question.requirement), lang) : null;
  const frame = isGapQuestion ? credibleFrame(statuses.find(item => item.requirement === currentHard?.requirement), lang) : null;
  const retryDraft = () => { setRetrying(true); setDraft(latest?.answer || ""); };
  const dir = lang === "he" ? "rtl" : "ltr";
  const clipText = (text: string) => (text.length > 110 ? `${text.slice(0, 109).trimEnd()}…` : text);

  if (loadedFor !== application.id) return null;
  return (
    <section className="interview-studio" data-interview-studio aria-label={ui("תרגול ראיון", "Interview practice")}>
      <div className="interview-studio-head">
        <div><h4>{ui("תרגול ראיון עם משוב", "Practice with feedback")}</h4>
          <p>{ui("שאלה אחת בכל פעם. אחרי כל תשובה תקבלו משוב קצר ושאלת המשך. הבדיקה מקומית ומבוססת כללים, בלי שירות חיצוני ובלי עלות. היא בודקת מבנה ובהירות, לא את נכונות הניסיון.", "One question at a time. After each answer you get short feedback and a follow-up. The check is local and rule-based, with no outside service and no cost. It checks structure and clarity, not whether your experience is right.")}</p></div>
      </div>
      <details className="interview-readiness" data-readiness aria-label={ui("מדד מוכנות לראיון", "Interview readiness")}>
        <summary className="interview-readiness-head" data-readiness-toggle>
          <div className="interview-readiness-score" data-readiness-score><strong>{readiness.score}</strong><span>/100</span></div>
          <div><h5>{ui("מדד מוכנות לראיון", "Interview readiness")}</h5><p>{ui("מודד עד כמה ההכנה שלמה. זה לא סיכוי להתקבל לעבודה.", "Measures how complete your preparation is. It is not a chance of getting the job.")}</p></div>
        </summary>
        {readiness.adjusted && <p className="interview-readiness-note" data-readiness-adjusted>{readiness.adjustedNote}</p>}
        <ul className="interview-readiness-parts">{readiness.components.map(item => <li key={item.key} data-part={item.key} data-na={item.fraction === null ? "true" : "false"}><span>{({ coverage: ui("כיסוי דרישות", "Requirement coverage"), practice: ui("תרגול שאלות", "Question practice"), examples: ui("דוגמאות מוכנות", "Ready examples"), structure: ui("שלמות ומבנה תשובות", "Answer completeness and structure"), hard: ui("שאלות קשות", "Challenging questions"), interviewer: ui("שאלות למראיין", "Questions for the interviewer") })[item.key]} <small>{item.weight}%</small></span><div className="interview-readiness-bar" aria-hidden="true"><i style={{ width: `${Math.round((item.fraction ?? 0) * 100)}%` }} /></div><small>{item.detail}</small></li>)}</ul>
        <div className="interview-readiness-lists">
          <article data-readiness-ready><h5>{ui("כבר מוכן", "Already ready")}</h5>{readiness.ready.length ? <ul>{readiness.ready.map(text => <li key={text}>{text}</li>)}</ul> : <p>{ui("עדיין כלום. זה בסדר, מתחילים.", "Nothing yet. That is fine, you are starting.")}</p>}</article>
          <article data-readiness-missing><h5>{ui("מה חסר", "What is missing")}</h5><ul>{readiness.missing.slice(0, 5).map(text => <li key={text}>{text}</li>)}</ul></article>
        </div>
        <div className="interview-readiness-next" data-readiness-next><strong>{ui("הפעולה המומלצת הבאה", "Recommended next action")}</strong><p>{readiness.next.text}</p>{readiness.next.action !== "evidence" && <button className="primary-button" type="button" data-readiness-go onClick={goNext}>{ui("בואו נעשה את זה", "Do it now")}</button>}</div>
        <label className="interview-studio-label">{ui(`שאלות שאשאל את המראיין (שורה לכל שאלה, לפחות ${interviewerTarget})`, `Questions I will ask the interviewer (one per line, aim for ${interviewerTarget})`)}
          <textarea className="form-control" id={`interview-iq-${application.id}`} data-readiness-iq rows={3} dir="auto" value={interviewerQuestions} onChange={event => saveInterviewerQuestions(event.target.value)} placeholder={ui("למשל: איך נראית הצלחה בתפקיד אחרי 90 יום?", "e.g. What does success look like after 90 days?")} /></label>
        <small className="interview-readiness-note" data-iq-count>{ui(`${interviewerLines(interviewerQuestions).length} שאלות נספרו (שורות קצרות מדי לא נספרות). המדד נשמר למשרה הזו ומתעדכן אחרי כל פעולה.`, `${interviewerLines(interviewerQuestions).length} counted (very short lines are not). The score is saved for this role and updates after every action.`)}</small>
      </details>
      <details className="interview-hard" data-hard-list>
        <summary>{ui("שאלות מאתגרות מותאמות אליכם", "Challenging questions matched to you")}</summary>
        <p className="interview-studio-note">{ui("נבנו מפערים שמתועדים בלבד (דרישה בלי דוגמה שמורה), מרמת הבכירות ומסוג הראיון. פער פירושו שעוד לא תועד ניסיון, לא שאין לכם אותו. ענו רק על מה שאמיתי.", "Built only from documented gaps (a requirement with no saved example), the role's seniority and the interview type. A gap means nothing is documented yet, not that you lack the experience. Answer only with what is true.")}</p>
        <ul>{hardList.map(item => <li key={item.id} data-hard-question={item.gapKind}><span dir={lang === "he" ? "rtl" : "ltr"}>{item.text}</span><small>{item.reason}{answeredIds.includes(item.id) ? ` · ${ui("תורגלה", "practiced")}` : ""}</small><button className="secondary-button" type="button" data-hard-practice onClick={() => startWith(item)}>{ui("תרגול", "Practice")}</button></li>)}</ul>
      </details>
      {resume && session && current && <div className="interview-resume" data-studio-resume>
        <div><strong>{ui("ממשיכים מאיפה שעצרתם", "Continue where you stopped")}</strong><p dir={dir}>{latest ? ui(`${answeredIds.length} שאלות תורגלו. השאלה האחרונה: `, `${answeredIds.length} question(s) practiced. Last question: `) : ui("שאלה פתוחה מחכה לכם: ", "An open question is waiting: ")}<span>{clipText(current.question.text)}</span></p></div>
        <button className="primary-button" type="button" data-studio-resume-go onClick={() => { setResume(false); document.getElementById(`studio-body-${application.id}`)?.scrollIntoView({ block: "start" }); }}>{ui("המשך", "Continue")}</button>
      </div>}
      {session && <div className="interview-progress" data-studio-progress role="progressbar" aria-valuemin={0} aria-valuemax={practiceTarget} aria-valuenow={Math.min(answeredIds.length, practiceTarget)} aria-label={ui("התקדמות בתרגול", "Practice progress")}><div className="interview-progress-bar"><i style={{ width: `${Math.round(Math.min(answeredIds.length / practiceTarget, 1) * 100)}%` }} /></div><small>{ui(`${Math.min(answeredIds.length, practiceTarget)} מתוך ${practiceTarget} שאלות תורגלו`, `${Math.min(answeredIds.length, practiceTarget)} of ${practiceTarget} questions practiced`)}</small></div>}
      {!session && <button className="primary-button" type="button" data-studio-start onClick={start}>{ui("התחלת תרגול", "Start practice")}</button>}
      {session && current && <div className="interview-studio-body" id={`studio-body-${application.id}`} dir={dir}>
        <p className="interview-studio-count" dir={uiLanguage === "he" ? "rtl" : "ltr"}>{ui(`שאלה ${turns.length}`, `Question ${turns.length}`)}{current.question.reason ? ` · ${current.question.reason}` : ""}</p>
        <p className="interview-studio-question" data-studio-question>{current.question.text}</p>
        {(!latest || retrying) && <>
          {retrying && original && <details className="interview-studio-original"><summary>{ui("התשובה המקורית (נשמרת)", "Your original answer (kept)")}</summary><p className="whitespace-pre-wrap">{original.answer}</p></details>}
          <label className="interview-studio-label">{retrying ? ui("הגרסה המשופרת", "Improved version") : ui("התשובה שלכם", "Your answer")}
            <textarea className="form-control" data-studio-answer rows={6} dir={dir} value={draft} onChange={event => setDraft(event.target.value)} placeholder={ui("כתבו בקול שלכם, רק מה שקרה באמת.", "Write in your own words, only what really happened.")} /></label>
          <div className="interview-studio-actions">
            <button className="primary-button" type="button" data-studio-submit disabled={!draft.trim()} onClick={submit}>{retrying ? ui("בדיקת הגרסה המשופרת", "Check improved version") : ui("קבלת משוב", "Get feedback")}</button>
            {retrying && <button className="secondary-button" type="button" onClick={() => { setRetrying(false); setDraft(""); }}>{ui("ביטול", "Cancel")}</button>}
          </div>
        </>}
        {latest && !retrying && <div className="interview-studio-result" dir={uiLanguage === "he" ? "rtl" : "ltr"}>
          <details className="interview-studio-original" open={current.attempts.length === 1}><summary>{current.attempts.length > 1 ? ui("התשובה המקורית (נשמרת)", "Your original answer (kept)") : ui("התשובה שלכם", "Your answer")}</summary><p className="whitespace-pre-wrap" dir={dir}>{original?.answer}</p></details>
          {current.attempts.length > 1 && <details className="interview-studio-original" open><summary>{ui(`הגרסה האחרונה (ניסיון ${current.attempts.length})`, `Latest version (attempt ${current.attempts.length})`)}</summary><p className="whitespace-pre-wrap" dir={dir}>{latest.answer}</p></details>}
          {current.attempts.length > 1 && original && <p className="interview-studio-compare" data-studio-compare>{comparePoints(original.signals, latest.signals, uiLanguage).join(" ")}</p>}
          <div className="interview-studio-feedback" data-studio-feedback>
            {([["good", ui("מה טוב", "What works"), latest.feedback.good], ["missing", ui("מה חסר", "What is missing"), latest.feedback.missing], ["improve", ui("מה כדאי לשפר", "What to improve"), latest.feedback.improve]] as const).map(([key, title, items]) => items.length > 0 && <article key={key} data-feedback={key} className={`interview-feedback-card interview-feedback-${key}`}><h5>{title}</h5><ul>{items.map(item => <li key={item}>{item}</li>)}</ul></article>)}
          </div>
          {structure && <details className="interview-studio-structure" data-studio-structure open={structure.missingCount > 0}><summary>{ui("מבנה מוצע לתשובה משופרת", "Suggested structure for a stronger answer")}</summary>
            <p className="interview-studio-note">{ui("מבוסס רק על מה שכתבתם. מה שחסר מסומן, ואותו רק אתם יכולים להשלים.", "Built only from what you wrote. Gaps are marked, and only you can fill them.")}</p>
            <ol>{structure.parts.map(part => <li key={part.key} data-part={part.key} data-filled={part.text ? "true" : "false"}><strong>{part.label}</strong>{part.text ? <span dir={dir}> {part.text}</span> : <em> {part.ask}</em>}</li>)}</ol>
            {evidenceFor(current.question.requirement) && <p className="interview-studio-note">{ui("דוגמה שכבר שמרתם לדרישה: ", "Example you already saved for this requirement: ")}<span dir="auto">{evidenceFor(current.question.requirement)}</span></p>}
          </details>}
          {frame && <details className="interview-studio-structure" data-credible-frame open><summary>{ui("מסגרת לתשובה כנה ואמינה", "Frame for an honest, credible answer")}</summary>
            <p className="interview-studio-note">{ui("רק מה שאמיתי. מה שמסומן להשלמה הוא שלכם לכתוב. לא ממציאים ניסיון.", "Only what is true. Items to fill are yours to write. Nothing is invented.")}</p>
            <ol>{frame.map(part => <li key={part.key} data-frame-part={part.key}><strong>{part.label}</strong>{part.text ? <span dir="auto"> {part.text}</span> : <em> {part.ask}</em>}</li>)}</ol></details>}
          <div className="interview-studio-actions">
            <button className="secondary-button" type="button" data-studio-retry onClick={retryDraft}>{ui("שיפור התשובה ותרגול שוב", "Improve and try again")}</button>
            {followUp && <button className="primary-button" type="button" data-studio-followup onClick={() => askNext(followUp)}>{ui("שאלת המשך", "Follow-up question")}</button>}
            {remainingOpening > 0 && <button className="secondary-button" type="button" data-studio-new onClick={newQuestion}>{ui("שאלה חדשה", "New question")}</button>}
          </div>
          {followUp && <p className="interview-studio-preview" dir={dir}>{followUp.text}</p>}
          {!followUp && <p className="interview-studio-note">{ui("אין שאלת המשך נוספת לתשובה הזו. אפשר לשפר אותה או לעבור לשאלה חדשה.", "No further follow-up for this answer. Improve it or move to a new question.")}</p>}
        </div>}
        {turns.length > 1 && <details className="interview-studio-history"><summary>{ui(`היסטוריית התרגול (${turns.length})`, `Practice history (${turns.length})`)}</summary><ol>{turns.map(turn => <li key={turn.id}><span dir={dir}>{turn.question.text}</span><small>{turn.attempts.length ? ui(` · ${turn.attempts.length} ניסיונות`, ` · ${turn.attempts.length} attempt(s)`) : ui(" · לא נענתה", " · not answered")}</small></li>)}</ol></details>}
        <button className="text-button interview-studio-clear" type="button" data-studio-clear onClick={() => { if (window.confirm(ui("למחוק את תרגול הראיון של המועמדות הזו? הכנה אחרת לא תושפע.", "Delete the practice for this application? Other preparation is not affected."))) { commit(null); setDraft(""); setRetrying(false); } }}>{ui("איפוס התרגול", "Reset practice")}</button>
      </div>}
      <details className="interview-summary" data-prep-summary open={showSummary} onToggle={event => setShowSummary((event.target as HTMLDetailsElement).open)}>
        <summary>{ui("סיכום ההכנה האישי שלכם", "Your personal preparation summary")}</summary>
        <div className="interview-summary-print" data-prep-summary-body dir={uiLanguage === "he" ? "rtl" : "ltr"}>
          <h5>{prepSummary.heading}</h5>
          {prepSummary.sections.map(section => <section key={section.key} data-summary-section={section.key}><h6>{section.title}</h6>{section.items.length ? <ul>{section.items.map((item, index) => <li key={`${section.key}-${index}`} dir="auto" className="whitespace-pre-wrap">{item}</li>)}</ul> : <p className="interview-studio-note">{section.empty}</p>}</section>)}
          <p className="interview-studio-note">{ui("הסיכום מכיל רק מה ששמרתם או כתבתם. כלום לא הומצא.", "This summary contains only what you saved or wrote. Nothing is invented.")}</p>
        </div>
        <div className="interview-studio-actions">
          <button className="secondary-button" type="button" data-summary-copy onClick={copySummary}>{copied ? ui("הועתק", "Copied") : ui("העתקת הסיכום", "Copy summary")}</button>
          <button className="secondary-button" type="button" data-summary-print onClick={printSummary}>{ui("הדפסה", "Print")}</button>
        </div>
      </details>
    </section>
  );
}
