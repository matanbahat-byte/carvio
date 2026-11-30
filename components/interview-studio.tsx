"use client";

import "./interview-studio.css";
import { useEffect, useMemo, useState } from "react";
import { analyzeAnswer, buildFeedback, comparePoints, improvedStructure, nextFollowUp, openingQuestions, type StudioAttempt, type StudioQuestion, type StudioSession, type StudioTurn } from "@/lib/interview-studio";
import { interviewSuggestions } from "@/lib/interview-preparation";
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

export function InterviewStudio({ application, kind, interviewLanguage, uiLanguage }: { application: Application; kind: InterviewKind; interviewLanguage: "he" | "en"; uiLanguage: "he" | "en" }) {
  const ui = (he: string, en: string) => (uiLanguage === "he" ? he : en);
  const lang = interviewLanguage;
  const [session, setSession] = useState<StudioSession | null>(null);
  const [draft, setDraft] = useState("");
  const [retrying, setRetrying] = useState(false);
  const [loadedFor, setLoadedFor] = useState("");
  // Reload saved practice when the application changes (storage is an external system).
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setSession(load(application.id)); setDraft(""); setRetrying(false); setLoadedFor(application.id); }, [application.id]);
  const requirements = useMemo(() => interviewSuggestions(application, lang).map(item => item.requirement), [application, lang]);
  const evidenceFor = (requirement?: string) => application.requirementEvidence.find(row => row.requirement === requirement)?.evidence || "";
  const turns = session?.turns || [];
  const current: StudioTurn | undefined = turns[turns.length - 1];
  const latest: StudioAttempt | undefined = current?.attempts[current.attempts.length - 1];
  const original = current?.attempts[0];
  const commit = (next: StudioSession | null) => { setSession(next); save(application.id, next); };
  const start = () => { const first = openingQuestions(requirements, kind, lang)[0]; commit({ startedAt: new Date().toISOString(), turns: [{ id: uid(), question: first, attempts: [] }] }); setDraft(""); };
  const asked = turns.map(turn => turn.question.id);
  const covered = turns.filter(turn => turn.attempts.length && turn.question.requirement).map(turn => turn.question.requirement as string);

  const submit = () => {
    if (!session || !current || !draft.trim()) return;
    const signals = analyzeAnswer(draft, current.question, lang);
    const attempt: StudioAttempt = { id: uid(), answer: draft, at: new Date().toISOString(), signals, feedback: buildFeedback(signals, current.question, lang) };
    const updated = session.turns.map(turn => turn.id === current.id ? { ...turn, attempts: [...turn.attempts, attempt] } : turn);
    commit({ ...session, turns: updated });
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
  const structure = latest && current?.question.type === "behavioral" ? improvedStructure(latest.answer, evidenceFor(current.question.requirement), lang) : null;
  const retryDraft = () => { setRetrying(true); setDraft(latest?.answer || ""); };
  const dir = lang === "he" ? "rtl" : "ltr";

  if (loadedFor !== application.id) return null;
  return (
    <section className="interview-studio" data-interview-studio aria-label={ui("תרגול ראיון", "Interview practice")}>
      <div className="interview-studio-head">
        <div><h4>{ui("תרגול ראיון עם משוב", "Practice with feedback")}</h4>
          <p>{ui("שאלה אחת בכל פעם. אחרי כל תשובה תקבלו משוב קצר ושאלת המשך. הבדיקה מקומית ומבוססת כללים, בלי שירות חיצוני ובלי עלות. היא בודקת מבנה ובהירות, לא את נכונות הניסיון.", "One question at a time. After each answer you get short feedback and a follow-up. The check is local and rule-based, with no outside service and no cost. It checks structure and clarity, not whether your experience is right.")}</p></div>
      </div>
      {!session && <button className="primary-button" type="button" data-studio-start onClick={start}>{ui("התחלת תרגול", "Start practice")}</button>}
      {session && current && <div className="interview-studio-body" dir={dir}>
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
    </section>
  );
}
