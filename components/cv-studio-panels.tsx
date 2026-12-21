"use client";
/* eslint-disable react-hooks/set-state-in-effect, react-hooks/exhaustive-deps -- the studio syncs a debounced autosave and a latest-value ref with the shared profile */

import Image from "next/image";
import { phase2Observe } from "@/lib/phase2-product-events";
import { Check as CheckIcon, FileUp, PenLine, Target } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { type CvDocument, type CvLang, defaultHeading, experienceBullets, parseCv, serializeCv } from "@/lib/cv-parse";
import { type Analysis, type Check, type Tier, hasMetric, pick } from "@/lib/cv-analysis";
import { type Change, type RewriteAction, applyChange, proposeChanges, rewriteActions, rewriteHonesty } from "@/lib/cv-rewrite";
import { type AiLine } from "@/lib/cv-ai-guard";
import { isBullet, stripBullet } from "@/lib/cv-parse";
import { type Draft, type Question, coachQuestions, draftFromAnswer } from "@/lib/cv-coach";
import { type JobInput, createJobVersion, matchJob } from "@/lib/cv-job-match";
import { skillList } from "@/lib/cv-parse";
import { type CareerFact, type CvStudioState, addFact, duplicateDoc, newFact, removeDoc, restoreSnapshot, upsertDoc } from "@/lib/cv-studio-state";
import type { StudioProfile } from "./cv-studio";

type UI = (en: string, he: string) => string;
type Patch = { cvStudio?: CvStudioState; careerDna?: CareerFact[]; professionalSummary?: string };
const uid = () => Math.random().toString(36).slice(2, 9);
const tierLabel: Record<Tier, { en: string; he: string }> = { critical: { en: "Critical fixes", he: "תיקונים קריטיים" }, high: { en: "High-value improvements", he: "שיפורים בעלי ערך גבוה" }, optional: { en: "Optional improvements", he: "שיפורים אופציונליים" } };

export function loadInitial(profileValue: unknown, storage: () => Storage, normalize: (raw: unknown) => CvStudioState): CvStudioState {
  const fromProfile = normalize(profileValue);
  try {
    const raw = storage().getItem("carvio.cv-studio.backup.v1");
    if (raw) {
      const parsed = JSON.parse(raw) as { studio?: unknown };
      const backup = normalize(parsed?.studio);
      const newest = (s: CvStudioState) => Math.max(0, ...s.docs.map(d => Date.parse(d.updatedAt) || 0));
      if (newest(backup) > newest(fromProfile)) return backup;
    }
  } catch { /* unreadable backup: use the saved profile copy */ }
  return fromProfile;
}

export function Preview({ html, pages, title }: { html: string; pages: number; title: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(340);
  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth || 340)); ro.observe(el); setWidth(el.clientWidth || 340);
    return () => ro.disconnect();
  }, []);
  const scale = Math.min(1, width / 794);
  return <div className="cvs-sheet" ref={wrap} style={{ height: 1123 * pages * scale }}><iframe title={title} sandbox="" srcDoc={html} style={{ width: 794, height: 1123 * pages, transform: `scale(${scale})` }} /></div>;
}

export function StartScreen({ ui, lang, resumes, jobs, studio, busy, error, setError, handleFile, startFromText, onContinue, onScratch, onMatch, onSelectJob, profile, presetJob }: {
  ui: UI; lang: CvLang; resumes: { id: string; name: string; extractedText?: string }[]; jobs: JobInput[]; studio: CvStudioState; busy: boolean; error: string; setError: (s: string) => void;
  handleFile: (f: File | undefined) => void; startFromText: (text: string, title: string, save?: boolean) => void; onContinue: () => void; onScratch: (d: CvDocument) => void; onMatch: (jobId: string) => void; onSelectJob: (jobId: string) => void; profile: StudioProfile; presetJob?: string;
}) {
  const [paste, setPaste] = useState(""); const [saved, setSaved] = useState(""); const [jobId, setJobId] = useState(presetJob || "");
  useEffect(() => { if (presetJob) setJobId(presetJob); }, [presetJob]);
  const [f, setF] = useState({ name: profile.name || "", email: "", phone: "", role: profile.targetRole || "", title: "", company: "", years: "", l1: "", l2: "", l3: "", edu: "", skills: "" });
  const upd = (k: keyof typeof f) => (e: { target: { value: string } }) => setF(v => ({ ...v, [k]: e.target.value }));
  const usable = resumes.filter(r => (r.extractedText || "").trim());
  const buildScratch = () => {
    const lines = [f.l1, f.l2, f.l3].map(s => s.trim()).filter(Boolean).map(s => "• " + s);
    const head = [f.title.trim(), f.company.trim()].filter(Boolean).join(", ") + (f.years.trim() ? " " + f.years.trim() : "");
    const text = [f.name.trim(), [f.email.trim(), f.phone.trim()].filter(Boolean).join(" | "), "", head || lines.length ? (lang === "he" ? "ניסיון מקצועי" : "Experience") + "\n" + [head, ...lines].filter(Boolean).join("\n") : "", f.edu.trim() ? "\n" + (lang === "he" ? "השכלה" : "Education") + "\n" + f.edu.trim() : "", f.skills.trim() ? "\n" + (lang === "he" ? "כישורים" : "Skills") + "\n" + f.skills.trim() : ""].filter(s => s !== "").join("\n");
    if (!f.name.trim() && !head && !lines.length) { setError(ui("Add at least your name or one role to begin. Everything else can wait.", "הוסיפו לפחות שם או תפקיד אחד כדי להתחיל. את השאר אפשר אחר כך.")); return; }
    const d = parseCv(text, lang, f.name.trim() || (lang === "he" ? "קורות חיים חדשים" : "New CV"));
    if (f.role.trim() && !d.sections.some(s => s.key === "summary")) d.sections.unshift({ id: "sec-" + uid(), key: "summary", heading: defaultHeading("summary", lang), body: "" });
    onScratch(d);
  };
  return (
    <div className="cvs" data-cv-studio data-start dir={lang === "he" ? "rtl" : "ltr"}>
      <div className="cvs-hero"><figure className="cvs-art"><Image alt={ui("Illustration of CV versions improving step by step", "איור של גרסאות קורות חיים שמשתפרות שלב אחר שלב")} height={112} loading="lazy" sizes="112px" src="/carvio-cv-review-versions-v2.webp" width={112} /></figure><span className="cvs-free"><CheckIcon aria-hidden="true" size={14} />{ui("All tools are free", "כל הכלים בחינם")}</span><h3>{ui("Build a resume that opens doors.", "בנו קורות חיים שיפתחו לכם דלתות")}</h3><p>{ui("Pick a starting point. First insights in seconds, free, with no sign-up.", "בחרו נקודת פתיחה. תובנות ראשונות תוך שניות, בחינם ובלי הרשמה.")}</p>
        {studio.docs.length > 0 && <button type="button" className="cvs-btn cvs-primary" onClick={onContinue}>{ui("Continue where you left off", "המשך מהמקום שעצרתם")}</button>}</div>
      {error && <p className="cvs-error" role="alert">{error}</p>}
      <div className="cvs-paths">
        <section className="cvs-card" data-featured aria-labelledby="cvs-p1"><span className="cvs-ico" aria-hidden="true"><FileUp size={22} /></span><span className="cvs-mini" data-kind="improve" aria-hidden="true"><i /><i /><i /><b /></span><h4 id="cvs-p1">{ui("Improve my CV", "שפר את קורות החיים שלי")}</h4><p>{ui("Upload a PDF or DOCX, or use a saved version.", "העלו PDF או DOCX, או השתמשו בגרסה שמורה.")}</p>
          <label className="cvs-btn cvs-primary cvs-file">{busy ? ui("Reading your CV…", "קורא את קורות החיים…") : ui("Upload PDF or DOCX", "העלאת PDF או DOCX")}<input type="file" accept=".pdf,.docx,.txt,.md,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" disabled={busy} onChange={e => { handleFile(e.target.files?.[0]); e.target.value = ""; }} /></label>
          {usable.length > 0 && <div className="cvs-row"><label className="cvs-sr" htmlFor="cvs-saved">{ui("Saved CV", "קורות חיים שמורים")}</label><select id="cvs-saved" className="cvs-select" value={saved} onChange={e => setSaved(e.target.value)}><option value="">{ui("Use a saved CV…", "שימוש בקורות חיים שמורים…")}</option>{usable.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select><button type="button" className="cvs-btn" disabled={!saved} onClick={() => { const r = usable.find(x => x.id === saved); if (r) startFromText(r.extractedText || "", r.name.replace(/\.[^.]+$/, "")); }}>{ui("Open", "פתיחה")}</button></div>}
          <details><summary>{ui("Or paste the text", "או הדביקו טקסט")}</summary><label className="cvs-sr" htmlFor="cvs-paste">{ui("CV text", "טקסט קורות החיים")}</label><textarea id="cvs-paste" className="cvs-input" rows={6} dir="auto" value={paste} onChange={e => setPaste(e.target.value)} /><button type="button" className="cvs-btn" disabled={!paste.trim()} onClick={() => startFromText(paste, lang === "he" ? "קורות חיים" : "My CV")}>{ui("Analyze", "ניתוח")}</button></details>
        </section>
        <section className="cvs-card" aria-labelledby="cvs-p2"><span className="cvs-ico" aria-hidden="true"><PenLine size={22} /></span><span className="cvs-mini" data-kind="scratch" aria-hidden="true"><i /><i /><i /><b /></span><h4 id="cvs-p2">{ui("Build from scratch", "בנייה מאפס")}</h4><p>{ui("Short guided form. Write only what you have. The coach asks for the rest.", "טופס מודרך קצר. כתבו רק מה שיש. המאמן ישאל על השאר.")}</p>
          <details><summary>{ui("Start the guided form", "התחלת הטופס המודרך")}</summary>
            {([["name", ui("Full name", "שם מלא")], ["email", ui("Email", "מייל")], ["phone", ui("Phone", "טלפון")], ["title", ui("Latest job title", "תפקיד אחרון")], ["company", ui("Company", "חברה")], ["years", ui("Years (for example 2020 - 2024)", "שנים (לדוגמה 2020 - 2024)")]] as [keyof typeof f, string][]).map(([k, l]) => <div key={k}><label className="cvs-label" htmlFor={"cvs-f-" + k}>{l}</label><input id={"cvs-f-" + k} className="cvs-input" dir="auto" value={f[k]} onChange={upd(k)} /></div>)}
            {([["l1", ui("What did you do? Line 1, in your words", "מה עשיתם? שורה 1, במילים שלכם")], ["l2", ui("Line 2 (optional)", "שורה 2 (רשות)")], ["l3", ui("Line 3 (optional)", "שורה 3 (רשות)")], ["edu", ui("Education (optional)", "השכלה (רשות)")], ["skills", ui("Skills, separated by commas (optional)", "כישורים, מופרדים בפסיקים (רשות)")]] as [keyof typeof f, string][]).map(([k, l]) => <div key={k}><label className="cvs-label" htmlFor={"cvs-f-" + k}>{l}</label><input id={"cvs-f-" + k} className="cvs-input" dir="auto" value={f[k]} onChange={upd(k)} /></div>)}
            <button type="button" className="cvs-btn cvs-primary" onClick={buildScratch}>{ui("Create my draft", "יצירת הטיוטה")}</button></details>
        </section>
        <section className="cvs-card" aria-labelledby="cvs-p3"><span className="cvs-ico" aria-hidden="true"><Target size={22} /></span><span className="cvs-mini" data-kind="match" aria-hidden="true"><i /><i /><i /><b /></span><h4 id="cvs-p3">{ui("Match a CV to a job", "התאם קורות חיים למשרה")}</h4><p>{ui("Use a job you saved in Carvio. Requirements come from the saved job, so you do not retype them.", "השתמשו במשרה ששמרתם ב־Carvio. הדרישות נלקחות מהמשרה השמורה, בלי להקליד שוב.")}</p>
          {jobs.length ? <div className="cvs-row"><label className="cvs-sr" htmlFor="cvs-jobsel">{ui("Saved job", "משרה שמורה")}</label><select id="cvs-jobsel" className="cvs-select" value={jobId} onChange={e => { setJobId(e.target.value); onSelectJob(e.target.value); }}><option value="">{ui("Choose a saved job…", "בחרו משרה שמורה…")}</option>{jobs.map(j => <option key={j.id} value={j.id}>{j.role} · {j.company}</option>)}</select><button type="button" className="cvs-btn cvs-primary" disabled={!jobId || !studio.docs.length} onClick={() => onMatch(jobId)}>{ui("Match", "התאמה")}</button></div> : <p className="cvs-hint">{ui("No saved jobs yet. You can paste a job description inside the match view.", "אין עדיין משרות שמורות. אפשר להדביק תיאור משרה בתוך מסך ההתאמה.")}</p>}
          {!studio.docs.length && <p className="cvs-hint">{ui("Start with step 1 or 2 first: the match needs a CV.", "התחילו קודם בשלב 1 או 2: ההתאמה צריכה קורות חיים.")}</p>}
          {studio.docs.length > 0 && !jobs.length && <button type="button" className="cvs-btn" onClick={() => onMatch("")}>{ui("Open job match", "פתיחת התאמה למשרה")}</button>}
        </section>
      </div>
      <p className="cvs-hint">{ui("The analysis is rule-based and runs on this device, and your CV text is not sent to analytics. Optional AI suggestions live in the Rewrite tab and only run if you turn them on.", "הניתוח מבוסס כללים ופועל במכשיר זה, וטקסט קורות החיים לא נשלח לאנליטיקה. הצעות AI אופציונליות נמצאות בלשונית שכתוב ופועלות רק אם הפעלתם אותן.")}</p>
    </div>
  );
}

export function ReviewPanel({ ui, lang, analysis, rec, goFix }: { ui: UI; lang: CvLang; analysis: Analysis; rec: (c: Check) => { title: string; problem: string; why: string }; goFix: (c: Check) => void }) {
  const [open, setOpen] = useState("");
  const tiers: Tier[] = ["critical", "high", "optional"];
  return (
    <div>
      <div className="cvs-score" role="group" aria-label={ui("Text-check score", "ציון בדיקות טקסט")}>
        <div className="cvs-gauge" style={{ ["--p" as string]: analysis.overall }}><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" className="cvs-g-bg" /><circle cx="60" cy="60" r="52" className="cvs-g-fg" pathLength={100} strokeDasharray={`${analysis.overall} 100`} /></svg><div><strong>{analysis.overall}</strong><span>/100</span></div></div>
        <p>{ui("Score from text checks on your CV. It is not a hiring prediction or a verified ATS score.", "ציון מבדיקות טקסט בקורות החיים. זה לא תחזית לגיוס ולא ציון ATS מאומת.")}</p></div>
      <details className="cvs-explain"><summary>{ui("How is this calculated?", "איך זה מחושב?")}</summary><p>{pick(analysis.explain, lang)}</p></details>
      <ul className="cvs-criteria">{analysis.criteria.map(c => <li key={c.id}>
        <button type="button" aria-expanded={open === c.id} onClick={() => setOpen(open === c.id ? "" : c.id)}><span>{pick(c.label, lang)}</span><b>{c.score}</b><i style={{ width: c.score + "%" }} /></button>
        {open === c.id && <div className="cvs-crit-detail"><p>{pick(c.basis, lang)} ({c.passed}/{c.checks})</p></div>}
      </li>)}</ul>
      {analysis.strengths.length > 0 && <div className="cvs-strengths"><h5>{ui("Already strong", "כבר חזק")}</h5><ul>{analysis.strengths.map((s, i) => <li key={i}>{pick(s, lang)}</li>)}</ul></div>}
      {tiers.map(t => { const list = analysis.recommendations.filter(r => r.tier === t); if (!list.length) return null; return <div key={t} className="cvs-tier" data-tier={t}><h5><span className="cvs-dot" aria-hidden="true" />{pick(tierLabel[t], lang)} <em>{list.length}</em></h5>{list.map(c => { const r = rec(c); return <article key={c.id} className="cvs-rec"><p><strong>{ui("What we noticed:", "מה זוהה:")}</strong> {r.problem}</p><p><strong>{ui("Why it matters:", "למה זה חשוב:")}</strong> {r.why}</p><p><strong>{ui("What to improve:", "מה לשפר:")}</strong> {r.title}</p><button type="button" className="cvs-btn" data-ai={c.fix !== "edit" ? "" : undefined} onClick={() => goFix(c)}>{c.fix === "rewrite" ? ui("Suggest rewrites", "הצע שכתובים") : c.fix === "ask" ? ui("Answer a few questions", "ענו על כמה שאלות") : ui("Go to the section", "מעבר לסעיף")}</button></article>; })}</div>; })}
      {!analysis.recommendations.length && <p className="cvs-hint">{ui("No open recommendations. Review the preview once more.", "אין המלצות פתוחות. עברו שוב על התצוגה המקדימה.")}</p>}
    </div>
  );
}

function BeforeAfter({ ui, before, after, editing, text, setText }: { ui: UI; before: string; after: string; editing: boolean; text: string; setText: (s: string) => void }) {
  return <div className="cvs-ba"><div><small>{ui("Before", "לפני")}</small><p dir="auto" className="cvs-before">{before || ui("(empty)", "(ריק)")}</p></div><div><small>{ui("After", "אחרי")}</small>{editing ? <textarea className="cvs-input" dir="auto" rows={3} value={text} onChange={e => setText(e.target.value)} aria-label={ui("Edit the suggested text", "עריכת הטקסט המוצע")} /> : <p dir="auto" className="cvs-after">{after || ui("(line removed)", "(השורה תוסר)")}</p>}</div></div>;
}

export function CoachPanel({ ui, lang, doc, analysis, facts, onProfile, withUndo, onApplied, profile }: { ui: UI; lang: CvLang; doc: CvDocument; analysis: Analysis; facts: CareerFact[]; onProfile: (p: Patch) => void; withUndo: (d: CvDocument, label: string) => void; onApplied: (kind: string) => void; profile: StudioProfile }) {
  const [answers, setAnswers] = useState<Record<string, string>>({}); const [drafts, setDrafts] = useState<Record<string, Draft>>({}); const [texts, setTexts] = useState<Record<string, string>>({}); const [done, setDone] = useState<string[]>([]); const [msg, setMsg] = useState("");
  const qs = useMemo(() => coachQuestions(doc, analysis).filter(q => !done.includes(q.id)), [doc, analysis, done]);
  const parts = { role: answers["sum-role"], proof: answers["sum-proof"] };
  const mk = (q: Question) => { const d = draftFromAnswer(q, answers[q.id] || "", doc, lang, parts); if (!d) { setMsg(q.kind.startsWith("summary") ? ui("Answer both summary questions to create the draft.", "ענו על שתי שאלות התקציר כדי ליצור טיוטה.") : ui("Nothing to add from that answer.", "אין מה להוסיף מהתשובה הזו.")); return; } setMsg(""); const key = q.kind.startsWith("summary") ? "sum" : q.id; setDrafts(x => ({ ...x, [key]: d })); setTexts(x => ({ ...x, [key]: d.after })); };
  const approve = (key: string, q: Question) => {
    const d = drafts[key]; const final = (texts[key] ?? d.after).trim(); if (!d || !final) return;
    const exp = doc.sections.find(s => s.key === "experience");
    let next: CvDocument | null = null;
    if (d.kind === "replace") { const sec = doc.sections.find(s => s.body.split("\n").some(l => l.replace(/^\s*[•\-*]\s*/, "").trim() === d.before)) || exp; next = sec ? applyChange(doc, { id: uid(), kind: "replace", sectionId: sec.id, before: d.before || "", after: final, action: "improve" }) : null; }
    else if (d.kind === "insert") { const sec = exp; next = sec ? applyChange(doc, { id: uid(), kind: "insert", sectionId: sec.id, before: "", after: final, action: "improve" }) : { ...doc, sections: [...doc.sections, { id: "sec-" + uid(), key: "experience", heading: defaultHeading("experience", lang), body: "• " + final }] }; }
    else if (d.kind === "summary") { const s = doc.sections.find(x => x.key === "summary"); next = s ? { ...doc, sections: doc.sections.map(x => x.id === s.id ? { ...x, body: final } : x) } : { ...doc, sections: [{ id: "sec-" + uid(), key: "summary", heading: defaultHeading("summary", lang), body: final }, ...doc.sections] }; }
    else if (d.kind === "skills") { const have = skillList(doc); const add = final.split(/[,;\n]+/).map(s => s.trim()).filter(s => s && !have.some(h => h.toLowerCase() === s.toLowerCase())); const s = doc.sections.find(x => x.key === "skills"); const body = [...have, ...add].join(", "); next = s ? { ...doc, sections: doc.sections.map(x => x.id === s.id ? { ...x, body } : x) } : { ...doc, sections: [...doc.sections, { id: "sec-" + uid(), key: "skills", heading: defaultHeading("skills", lang), body }] }; }
    if (!next) { setMsg(ui("The text changed since the draft. Create the draft again.", "הטקסט השתנה מאז הטיוטה. צרו טיוטה מחדש.")); return; }
    withUndo(next, "Before coach change"); onApplied(d.kind);
    const patch: Patch = {};
    if (d.factKind !== "summary") patch.careerDna = addFact(facts, newFact(d.factKind, final, "answer")); else patch.professionalSummary = final;
    onProfile(patch);
    setDone(x => [...x, ...(d.kind === "summary" ? ["sum-role", "sum-proof"] : [q.id])]); setDrafts(x => { const c = { ...x }; delete c[key]; return c; });
  };
  const reject = (key: string) => setDrafts(x => { const c = { ...x }; delete c[key]; return c; });
  return (
    <div>
      <p className="cvs-hint">{ui("Short questions instead of writing paragraphs. Only your real answers become text, and you approve each line.", "שאלות קצרות במקום לכתוב פסקאות. רק התשובות האמיתיות שלכם הופכות לטקסט, ואתם מאשרים כל שורה.")}</p>
      {msg && <p className="cvs-error" role="alert">{msg}</p>}
      {qs.map(q => { const key = q.kind.startsWith("summary") ? "sum" : q.id; const d = drafts[key]; return (
        <article key={q.id} className="cvs-q"><label htmlFor={"cvs-q-" + q.id}><strong>{pick(q.text, lang)}</strong></label><small>{pick(q.hint, lang)}</small>
          <textarea id={"cvs-q-" + q.id} className="cvs-input" dir="auto" rows={2} value={answers[q.id] || ""} onChange={e => setAnswers(a => ({ ...a, [q.id]: e.target.value }))} />
          <div className="cvs-row"><button type="button" className="cvs-btn" data-ai onClick={() => mk(q)} disabled={!(answers[q.id] || "").trim()}>{ui("Create a draft line", "יצירת שורה מוצעת")}</button><button type="button" className="cvs-link" onClick={() => setDone(x => [...x, q.id])}>{ui("Skip", "דלג")}</button></div>
          {d && (q.kind.startsWith("summary") ? q.kind === "summary-proof" : true) && <div className="cvs-draft"><BeforeAfter ui={ui} before={d.before || (d.kind === "summary" ? doc.sections.find(s => s.key === "summary")?.body || "" : "")} after={d.after} editing text={texts[key] ?? d.after} setText={t => setTexts(x => ({ ...x, [key]: t }))} /><p className="cvs-hint">{pick(d.note, lang)}</p><div className="cvs-row"><button type="button" className="cvs-btn cvs-primary" onClick={() => approve(key, q)}>{ui("Add to my CV", "הוספה לקורות החיים")}</button><button type="button" className="cvs-btn" onClick={() => reject(key)}>{ui("Reject", "דחייה")}</button></div></div>}
        </article>); })}
      {!qs.length && <p className="cvs-hint">{ui("Nothing more to ask right now. Check the Review tab for other improvements.", "אין עוד שאלות כרגע. בדקו בלשונית הניתוח שיפורים נוספים.")}</p>}
      <p className="cvs-hint">{profile.name ? "" : ""}</p>
    </div>
  );
}

export function RewritePanel({ ui, lang, doc, withUndo, pendingAction, clearPending, scopeSection, clearScope, onApproved, onRejected, facts, onProfile, jobKeywords }: { ui: UI; lang: CvLang; doc: CvDocument; withUndo: (d: CvDocument, label: string) => void; pendingAction: RewriteAction | null; clearPending: () => void; scopeSection: string; clearScope: () => void; onApproved: (a: string) => void; onRejected: (a: string) => void; facts: CareerFact[]; onProfile: (p: Patch) => void; jobKeywords?: string[] }) {
  const [scope, setScope] = useState<string>("doc"); const [action, setAction] = useState<RewriteAction | null>(null); const [changes, setChanges] = useState<Change[]>([]); const [editing, setEditing] = useState<string>(""); const [texts, setTexts] = useState<Record<string, string>>({}); const [answers, setAnswers] = useState<Record<string, string>>({}); const [msg, setMsg] = useState("");
  const run = (a: RewriteAction, sc: string) => { const s = sc === "doc" ? ({ kind: "doc" } as const) : ({ kind: "section", sectionId: sc } as const); setAction(a); setChanges(proposeChanges(doc, a, s, { jobKeywords })); setMsg(""); setEditing(""); };
  const [aiConsent, setAiConsent] = useState(false); const [aiBusy, setAiBusy] = useState(false); const [aiMsg, setAiMsg] = useState("");
  useEffect(() => { try { setAiConsent(localStorage.getItem("carvio.cv-ai.consent.v1") === "1"); } catch {} }, []);
  const runAi = async () => {
    setAiMsg(""); setAiBusy(true);
    try {
      const secs = doc.sections.filter(s => scope === "doc" ? (s.key === "experience" || s.key === "summary") : s.id === scope);
      const meta = new Map<string, { sectionId: string; text: string }>(); const lines: AiLine[] = [];
      for (const s of secs) for (const raw of s.body.split("\n")) {
        const t = raw.trim(); if (!t) continue; const text = isBullet(t) ? stripBullet(t) : t;
        if (text.split(/\s+/).length < 5 || lines.length >= 12) continue;
        const id = "ai" + lines.length; meta.set(id, { sectionId: s.id, text }); lines.push({ id, text });
      }
      if (!lines.length) { setAiMsg(ui("No lines to improve in this scope.", "אין שורות לשיפור בטווח הזה.")); return; }
      const res = await fetch("/api/cv-ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lines, job: (jobKeywords || []).join(", "), lang, consent: true }) });
      if (!res.ok) {
        const e = await res.json().catch(() => ({} as { error?: string }));
        setAiMsg(res.status === 401 ? ui("AI suggestions need a signed-in account. The rule-based actions above still work.", "הצעות AI דורשות חשבון מחובר. הפעולות מבוססות הכללים למעלה ממשיכות לעבוד.")
          : e.error === "user-limit" ? ui("You used today's AI suggestions. Try again tomorrow, or use the rule-based actions.", "ניצלתם את הצעות ה-AI להיום. נסו מחר או השתמשו בפעולות מבוססות הכללים.")
          : ui("AI suggestions are unavailable right now. The rule-based actions above still work.", "הצעות AI לא זמינות כרגע. הפעולות מבוססות הכללים למעלה ממשיכות לעבוד."));
        return;
      }
      const data = await res.json() as { items: { id: string; after: string; ask?: string; note?: string }[]; rejected: number };
      const out: Change[] = [];
      for (const it of data.items) {
        const m = meta.get(it.id); if (!m) continue;
        const note = { en: "AI suggestion. " + (it.note || ""), he: "הצעת AI. " + (it.note || "") };
        if (it.ask) out.push({ id: uid(), kind: "ask", sectionId: m.sectionId, before: m.text, after: m.text, ask: { en: it.ask, he: it.ask }, action: "improve" });
        if (it.after.trim() && it.after.trim() !== m.text) out.push({ id: uid(), kind: "replace", sectionId: m.sectionId, before: m.text, after: it.after.trim(), note, action: "improve" });
      }
      setAction("improve"); setChanges(out); setMsg(""); setEditing("");
      setAiMsg(out.length ? ui("Check each suggestion. Nothing changes until you approve it." + (data.rejected ? " " + (data.rejected === 1 ? "One suggestion was dropped because it did not pass the safety checks." : data.rejected + " suggestions were dropped because they did not pass the safety checks.") : ""), "בדקו כל הצעה. שום דבר לא משתנה עד שתאשרו." + (data.rejected ? " " + (data.rejected === 1 ? "הצעה אחת הוסרה כי לא עברה את בדיקות הבטיחות." : data.rejected + " הצעות הוסרו כי לא עברו את בדיקות הבטיחות.") : "")) : ui("No safe suggestions this time.", "אין הצעות בטוחות הפעם."));
    } catch { setAiMsg(ui("AI suggestions are unavailable right now.", "הצעות AI לא זמינות כרגע.")); } finally { setAiBusy(false); }
  };
  useEffect(() => { if (pendingAction) { run(pendingAction, scope); clearPending(); }  }, [pendingAction]);
  useEffect(() => { if (scopeSection) { setScope(scopeSection); clearScope(); }  }, [scopeSection]);
  const drop = (id: string) => setChanges(c => c.filter(x => x.id !== id));
  const approve = (c: Change) => { const next = applyChange(doc, c, texts[c.id] ?? c.after); if (!next) { setMsg(ui("This line changed since the suggestion. Run the action again.", "השורה השתנתה מאז ההצעה. הריצו את הפעולה שוב.")); return; } withUndo(next, "Before " + c.action); onApproved(c.action); drop(c.id); };
  const answer = (c: Change) => { const a = (answers[c.id] || "").trim(); if (!a) return; const q: Question = { id: c.id, kind: "result", forLine: c.before, sectionId: c.sectionId, text: { en: "", he: "" }, hint: { en: "", he: "" }, checkId: "" }; const d = draftFromAnswer(q, a, doc, lang); if (!d) return; setChanges(list => list.map(x => x.id === c.id ? { ...x, kind: "replace", after: d.after, note: d.note, ask: undefined } : x)); setTexts(t => ({ ...t, [c.id]: d.after })); setEditing(c.id); onProfile({ careerDna: addFact(facts, newFact("achievement", d.after, "answer")) }); };
  return (
    <div>
      <p className="cvs-honest" role="note">{pick(rewriteHonesty, lang)}</p>
      <label className="cvs-label" htmlFor="cvs-scope">{ui("Apply to", "החל על")}</label>
      <select id="cvs-scope" className="cvs-select" value={scope} onChange={e => setScope(e.target.value)}><option value="doc">{ui("Whole CV", "כל המסמך")}</option>{doc.sections.map(s => <option key={s.id} value={s.id}>{s.heading || defaultHeading(s.key, lang)}</option>)}</select>
      <div className="cvs-actions" role="group" aria-label={ui("Quick actions", "פעולות מהירות")}>{rewriteActions.map(a => <button key={a.id} type="button" className="cvs-chip" aria-pressed={action === a.id} data-ai onClick={() => run(a.id, scope)}>{pick(a.label, lang)}</button>)}</div>
      <section className="cvs-ai" aria-label={ui("AI suggestions", "הצעות AI")}>
        <h5>{ui("AI suggestions (beta)", "הצעות AI (בטא)")}</h5>
        {!aiConsent ? <>
          <p className="cvs-hint">{ui("Optional. Sends the CV lines you selected (job titles, employer names, dates, achievements) and the job keywords to Groq, an outside AI provider, to suggest wording. Email, phone and links are removed; names, employers and dates inside the lines are not, so this text can still identify you. Our Groq account has Zero Data Retention turned on, so Groq should not store them. Carvio does not store them either. Nothing changes until you approve each suggestion.", "אופציונלי. שולח את שורות קורות החיים שבחרתם (תפקידים, שמות מעסיקים, תאריכים, הישגים) ואת מילות המפתח של המשרה אל Groq, ספק AI חיצוני, לצורך הצעת ניסוח. אימייל, טלפון וקישורים מוסרים; שמות, מעסיקים ותאריכים בתוך השורות לא, ולכן הטקסט עדיין עלול לזהות אתכם. בחשבון ה-Groq שלנו מופעלת מדיניות אפס שמירת נתונים, ולכן Groq אמורה לא לשמור אותם. גם Carvio לא שומרת אותם. שום דבר לא משתנה עד שתאשרו כל הצעה.")}</p>
          <button type="button" className="cvs-btn" data-ai onClick={() => { try { localStorage.setItem("carvio.cv-ai.consent.v1", "1"); } catch {} setAiConsent(true); }}>{ui("I agree, enable AI suggestions", "אני מסכים/ה, הפעל הצעות AI")}</button>
        </> : <>
          <button type="button" className="cvs-btn" data-ai disabled={aiBusy} onClick={runAi}>{aiBusy ? ui("Working…", "מעבד…") : ui("Suggest wording with AI", "הצע ניסוח עם AI")}</button>
          <button type="button" className="cvs-link" onClick={() => { try { localStorage.removeItem("carvio.cv-ai.consent.v1"); } catch {} setAiConsent(false); }}>{ui("Turn off", "כיבוי")}</button>
        </>}
        {aiMsg && <p className="cvs-hint" role="status">{aiMsg}</p>}
      </section>
      {msg && <p className="cvs-error" role="alert">{msg}</p>}
      {action && !changes.length && <p className="cvs-hint">{ui("Nothing to change with this action. That is a good sign.", "אין מה לשנות בפעולה הזו. זה סימן טוב.")}</p>}
      {changes.map(c => <article key={c.id} className="cvs-change">
        {c.kind === "ask" ? <>
          <p dir="auto" className="cvs-before">{c.before}</p><p><strong>{pick(c.ask!, lang)}</strong></p>
          {c.action === "achievements" || c.action === "managerial" ? <><label className="cvs-sr" htmlFor={"ans-" + c.id}>{ui("Your answer", "התשובה שלכם")}</label><textarea id={"ans-" + c.id} className="cvs-input" dir="auto" rows={2} value={answers[c.id] || ""} onChange={e => setAnswers(a => ({ ...a, [c.id]: e.target.value }))} /><div className="cvs-row"><button type="button" className="cvs-btn" data-ai disabled={!(answers[c.id] || "").trim()} onClick={() => answer(c)}>{ui("Create a draft", "יצירת טיוטה")}</button><button type="button" className="cvs-link" onClick={() => drop(c.id)}>{ui("Skip", "דלג")}</button></div></> : <button type="button" className="cvs-link" onClick={() => drop(c.id)}>{ui("Dismiss", "סגירה")}</button>}
        </> : <>
          <BeforeAfter ui={ui} before={c.before} after={texts[c.id] ?? c.after} editing={editing === c.id} text={texts[c.id] ?? c.after} setText={t => setTexts(x => ({ ...x, [c.id]: t }))} />
          {c.note && <p className="cvs-hint">{pick(c.note, lang)}</p>}
          <div className="cvs-row"><button type="button" className="cvs-btn cvs-primary" onClick={() => approve(c)}>{c.kind === "remove" ? ui("Remove line", "הסרת השורה") : ui("Approve", "אישור")}</button>{c.kind !== "remove" && <button type="button" className="cvs-btn" onClick={() => { setEditing(editing === c.id ? "" : c.id); setTexts(t => ({ ...t, [c.id]: t[c.id] ?? c.after })); }}>{editing === c.id ? ui("Done editing", "סיום עריכה") : ui("Edit", "עריכה")}</button>}<button type="button" className="cvs-btn" onClick={() => { onRejected(c.action); drop(c.id); }}>{ui("Reject", "דחייה")}</button></div>
        </>}
      </article>)}
    </div>
  );
}

export function JobPanel({ ui, lang, doc, jobs, facts, preset, contextJobId, onSelectJob, onCreate, onInsert, onProfile }: { ui: UI; lang: CvLang; doc: CvDocument; jobs: JobInput[]; facts: CareerFact[]; preset: string; contextJobId?: string; onSelectJob: (id: string) => void; onCreate: (d: CvDocument) => void; onInsert: (line: string) => void; onProfile: (p: Patch) => void }) {
  const id = preset || jobs[0]?.id || ""; const [custom, setCustom] = useState({ role: "", company: "", jobDescription: "" }); const [answers, setAnswers] = useState<Record<string, string>>({});
  const saved = jobs.find(j => j.id === id);
  const job: JobInput | null = id === "custom" || (!saved && !jobs.length) ? { id: "custom", ...custom } : saved || null;
  const dna = useMemo(() => facts.filter(f => f.kind === "achievement" || f.kind === "management" || f.kind === "story").map(f => f.text), [facts]);
  const needsReview = Boolean(job && job.id === contextJobId);
  const [checkedInputs, setCheckedInputs] = useState('');
  const signature = needsReview ? JSON.stringify([job, doc.id, doc.updatedAt]) : '';
  const hasInput = Boolean(job && ((job.requirements || '').trim() || (job.jobDescription || '').trim()));
  const m = useMemo(() => (job && hasInput && (!needsReview || checkedInputs === signature) ? matchJob(doc, job, dna) : null), [doc, job, dna, hasInput, needsReview, checkedInputs, signature]);
  const label = { match: ui("Match", "התאמה"), partial: ui("Partial", "התאמה חלקית"), gap: ui("Gap", "פער") };
  const yearsUnverified = m?.rows.filter(r => r.experienceYearsUnverified && r.status === "partial").length ?? 0;
  const yearsLabel = ui("Years not verified", "שנות הניסיון לא אומתו");
  return (
    <div>
      <label className="cvs-label" htmlFor="cvs-jobpick">{ui("Job", "משרה")}</label>
      <select id="cvs-jobpick" className="cvs-select" value={job ? job.id : ""} onChange={e => { onSelectJob(e.target.value); setAnswers({}); }}>{jobs.map(j => <option key={j.id} value={j.id}>{j.role} · {j.company}</option>)}<option value="custom">{ui("Paste a new job…", "הדבקת משרה חדשה…")}</option></select>
      {job?.id === "custom" && <div><label className="cvs-label" htmlFor="cj-role">{ui("Job title", "שם התפקיד")}</label><input id="cj-role" className="cvs-input" dir="auto" value={custom.role} onChange={e => setCustom(c => ({ ...c, role: e.target.value }))} /><label className="cvs-label" htmlFor="cj-co">{ui("Company", "חברה")}</label><input id="cj-co" className="cvs-input" dir="auto" value={custom.company} onChange={e => setCustom(c => ({ ...c, company: e.target.value }))} /><label className="cvs-label" htmlFor="cj-desc">{ui("Job description (job text is treated as data only)", "תיאור המשרה (טקסט המשרה מטופל כמידע בלבד)")}</label><textarea id="cj-desc" className="cvs-input" dir="auto" rows={6} value={custom.jobDescription} onChange={e => setCustom(c => ({ ...c, jobDescription: e.target.value.slice(0, 12000) }))} /></div>}
      {needsReview && hasInput && <button data-context-cv-run type="button" className="cvs-btn cvs-primary" disabled={checkedInputs===signature} onClick={() => {
        if (!job || checkedInputs===signature) return;
        if(job.role&&job.company)phase2Observe('autofill_used');
        phase2Observe('tool_started');
        const result = matchJob(doc, job, dna);
        setCheckedInputs(signature);
        if (result.rows.length > 0) phase2Observe('tool_completed');
      }}>{ui("Check this CV against the job", "בדיקת קורות החיים מול המשרה")}</button>}
      {!m && (!needsReview || !hasInput || checkedInputs===signature) && <p className="cvs-hint">{job ? ui("This job has no saved requirements or description yet. Add the description in the job, or paste it here.", "למשרה הזו אין עדיין דרישות או תיאור שמורים. הוסיפו תיאור במשרה או הדביקו כאן.") : ui("Choose a job to compare.", "בחרו משרה להשוואה.")}</p>}
      {m && job && <>
        {m.usedDescription && <p className="cvs-hint">{ui("Requirements were read from the saved job description. You do not need to enter them again.", "הדרישות נקראו מתיאור המשרה השמור. אין צורך להזין אותן שוב.")}</p>}
        <p className="cvs-counts"><b data-s="match">{m.counts.match}</b> {label.match} · <b data-s="partial">{m.counts.partial - yearsUnverified}</b> {label.partial}{yearsUnverified > 0 && <> · <b data-s="partial">{yearsUnverified}</b> {yearsLabel}</>} · <b data-s="gap">{m.counts.gap}</b> {label.gap}</p>
        {m.seniority && <p className="cvs-hint">{pick(m.seniority, lang)}</p>}
        <p className="cvs-hint">{ui("A word match shows where your CV talks about the same thing. It is not proof you meet the requirement.", "התאמת מילים מראה היכן קורות החיים מדברים על אותו עניין. זו אינה הוכחה שהדרישה מתקיימת.")}</p>
        <ul className="cvs-reqs">{m.rows.map((r, i) => <li key={i} data-status={r.status} data-experience-years-unverified={r.experienceYearsUnverified || undefined}><span className="cvs-badge" data-s={r.status}>{r.experienceYearsUnverified && r.status === "partial" ? yearsLabel : label[r.status]}</span><span className="cvs-level">{r.level === "must" ? ui("Required", "חובה") : ui("Advantage", "יתרון")}</span><p dir="auto">{r.text}</p>{r.experienceYearsUnverified && <small>{ui("The CV does not verify the number of years required for this experience.", "קורות החיים לא מאמתים את מספר שנות הניסיון הנדרש בתחום הזה.")}</small>}{r.evidence && <small dir="auto">{r.source === "dna" ? ui("From your profile: ", "מהפרופיל שלכם: ") : ui("In your CV: ", "בקורות החיים: ")}{r.evidence}</small>}</li>)}</ul>
        {m.suggestions.length > 0 && <div><h5>{ui("Focused changes", "שינויים ממוקדים")}</h5>{m.suggestions.map(s => <article key={s.id} className="cvs-rec"><p><strong>{pick(s.title, lang)}</strong></p><p>{pick(s.why, lang)}</p>
          {s.kind === "confirm" && <><label className="cvs-sr" htmlFor={"conf-" + s.id}>{ui("Describe your real experience", "תארו את הניסיון האמיתי שלכם")}</label><textarea id={"conf-" + s.id} className="cvs-input" dir="auto" rows={2} placeholder={ui("Only if you really have it. One factual line.", "רק אם באמת יש לכם. שורה עובדתית אחת.")} value={answers[s.id] || ""} onChange={e => setAnswers(a => ({ ...a, [s.id]: e.target.value }))} /><button type="button" className="cvs-btn" disabled={!(answers[s.id] || "").trim()} onClick={() => { const t = answers[s.id].trim(); onInsert(t); onProfile({ careerDna: addFact(facts, newFact("achievement", t, "answer")) }); setAnswers(a => ({ ...a, [s.id]: "" })); }}>{ui("Add this line to my CV", "הוספת השורה לקורות החיים")}</button></>}
        </article>)}</div>}
        <button type="button" className="cvs-btn cvs-primary" onClick={() => { onCreate(createJobVersion(doc, job, m)); }}>{ui("Create a CV version for this job", "יצירת גרסה ייעודית למשרה")}</button>
        <p className="cvs-hint">{ui("The original stays untouched. The new version only reorders your own lines and never adds a requirement you did not write.", "הגרסה המקורית נשארת. הגרסה החדשה רק מסדרת מחדש שורות שלכם ולעולם לא מוסיפה דרישה שלא כתבתם.")}</p>
      </>}
    </div>
  );
}

export function VersionsPanel({ ui, lang, doc, studio, setStudio, onSaveResume, snapshotNow }: { ui: UI; lang: CvLang; doc: CvDocument; studio: CvStudioState; setStudio: Dispatch<SetStateAction<CvStudioState>>; onSaveResume: () => void; snapshotNow: (label: string) => void }) {
  const mine = studio.history.filter(h => h.docId === doc.id).slice().reverse();
  const fmt = (iso: string) => new Date(iso).toLocaleString(lang === "he" ? "he-IL" : "en-US", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const [note, setNote] = useState("");
  return (
    <div>
      <div className="cvs-row"><button type="button" className="cvs-btn" onClick={() => { snapshotNow("Saved by you"); setNote(ui("Snapshot saved.", "גרסה נשמרה.")); }}>{ui("Save a snapshot", "שמירת גרסה")}</button><button type="button" className="cvs-btn" onClick={() => setStudio(s => duplicateDoc(s, doc.id))}>{ui("Duplicate this version", "שכפול הגרסה")}</button><button type="button" className="cvs-btn" onClick={() => { onSaveResume(); setNote(ui("Saved to your CV versions, so Interview Prep and Messages can use it.", "נשמר בגרסאות קורות החיים, כך שהכנה לראיון והודעות יכולים להשתמש בו.")); }}>{ui("Use in other tools", "שימוש בכלים אחרים")}</button></div>
      {note && <p className="cvs-hint" role="status">{note}</p>}
      <h5>{ui("Your CV versions", "גרסאות קורות החיים שלכם")}</h5>
      <ul className="cvs-list">{studio.docs.map(d => <li key={d.id}><button type="button" className="cvs-link" aria-current={d.id === doc.id ? "true" : undefined} onClick={() => setStudio(s => ({ ...s, activeId: d.id }))}>{d.jobLabel ? "🎯 " : ""}{d.title}</button>{d.jobLabel && <small>{ui("For: ", "למשרה: ")}{d.jobLabel}</small>}{studio.docs.length > 1 && <button type="button" className="cvs-link cvs-danger" onClick={() => { if (window.confirm(ui("Delete this version and its history?", "למחוק את הגרסה וההיסטוריה שלה?"))) setStudio(s => removeDoc(s, d.id)); }}>{ui("Delete", "מחיקה")}</button>}</li>)}</ul>
      <h5>{ui("History of this version", "היסטוריית הגרסה")}</h5>
      {!mine.length && <p className="cvs-hint">{ui("Snapshots appear here after you edit or approve changes.", "גרסאות מופיעות כאן אחרי עריכה או אישור שינויים.")}</p>}
      <ul className="cvs-list">{mine.map(h => <li key={h.id}><span>{fmt(h.at)} · {({ Edit: ui("Edit", "עריכה"), "Saved by you": ui("Saved by you", "נשמר על ידכם") } as Record<string, string>)[h.label] || h.label.replace(/^Before /, ui("Before ", "לפני "))}</span><button type="button" className="cvs-btn" onClick={() => { if (window.confirm(ui("Restore this version? Your current text is saved first.", "לשחזר את הגרסה? הטקסט הנוכחי נשמר קודם."))) setStudio(s => restoreSnapshot(s, h.id)); }}>{ui("Restore", "שחזור")}</button></li>)}</ul>
    </div>
  );
}

export function ProfilePanel({ ui, doc, facts, onProfile }: { ui: UI; doc: CvDocument; facts: CareerFact[]; onProfile: (p: Patch) => void }) {
  const [text, setText] = useState(""); const [kind, setKind] = useState<CareerFact["kind"]>("achievement");
  const suggestions = useMemo(() => experienceBullets(doc).filter(hasMetric).filter(b => !facts.some(f => f.text === b)).slice(0, 5), [doc, facts]);
  const kinds: [CareerFact["kind"], string][] = [["achievement", ui("Achievement", "הישג")], ["management", ui("Management", "ניהול")], ["skill", ui("Skill", "כישור")], ["story", ui("Success story", "סיפור הצלחה")], ["preference", ui("Preference", "העדפה")]];
  return (
    <div>
      <p className="cvs-hint">{ui("Your Career profile holds facts you confirmed once. Interview Prep, Messages and Job Match read it. Nothing is added without your confirmation.", "הפרופיל המקצועי מחזיק עובדות שאישרתם פעם אחת. הכנה לראיון, הודעות והתאמה למשרה קוראים ממנו. דבר לא נוסף ללא אישור.")}</p>
      {suggestions.length > 0 && <div><h5>{ui("Confirm from your CV", "אישור מתוך קורות החיים")}</h5>{suggestions.map(s => <article key={s} className="cvs-rec"><p dir="auto">{s}</p><button type="button" className="cvs-btn" onClick={() => onProfile({ careerDna: addFact(facts, newFact("achievement", s, "cv")) })}>{ui("Yes, this is true. Add to my profile", "כן, זה נכון. הוספה לפרופיל")}</button></article>)}</div>}
      <h5>{ui("Confirmed facts", "עובדות מאושרות")} ({facts.length})</h5>
      <ul className="cvs-list">{facts.map(f => <li key={f.id}><span dir="auto"><small>{kinds.find(k => k[0] === f.kind)?.[1]}</small> {f.text}</span><button type="button" className="cvs-link cvs-danger" onClick={() => onProfile({ careerDna: facts.filter(x => x.id !== f.id) })}>{ui("Remove", "הסרה")}</button></li>)}</ul>
      {!facts.length && <p className="cvs-hint">{ui("No confirmed facts yet. Answer coach questions or add one below.", "אין עדיין עובדות מאושרות. ענו לשאלות המאמן או הוסיפו אחת למטה.")}</p>}
      <label className="cvs-label" htmlFor="dna-kind">{ui("Add a fact", "הוספת עובדה")}</label>
      <select id="dna-kind" className="cvs-select" value={kind} onChange={e => setKind(e.target.value as CareerFact["kind"])}>{kinds.map(k => <option key={k[0]} value={k[0]}>{k[1]}</option>)}</select>
      <label className="cvs-sr" htmlFor="dna-text">{ui("Fact", "עובדה")}</label>
      <textarea id="dna-text" className="cvs-input" dir="auto" rows={2} value={text} onChange={e => setText(e.target.value)} />
      <button type="button" className="cvs-btn" disabled={!text.trim()} onClick={() => { onProfile({ careerDna: addFact(facts, newFact(kind, text, "manual")) }); setText(""); }}>{ui("Save", "שמירה")}</button>
    </div>
  );
}
export { serializeCv, upsertDoc };
