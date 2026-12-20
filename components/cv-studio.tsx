"use client";
/* eslint-disable react-hooks/set-state-in-effect, react-hooks/refs, react-hooks/purity, react-hooks/exhaustive-deps -- the studio syncs a debounced autosave and a latest-value ref with the shared profile */

import "./cv-studio.css";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { type CvDocument, type CvLang, type SectionKey, defaultHeading, detectLang, parseCv, serializeCv } from "@/lib/cv-parse";
import { type Check, analyzeCv, buildInsights, pick } from "@/lib/cv-analysis";
import { type RewriteAction, applyChange } from "@/lib/cv-rewrite";
import { phase2Observe } from "@/lib/phase2-product-events";
import type { JobInput } from "@/lib/cv-job-match";
import { type Density, estimatePages, renderCvHtml, templates } from "@/lib/cv-templates";
import { buildDocx } from "@/lib/cv-export";
import { type CareerFact, type CvStudioState, docText, normalizeFacts, normalizeStudio, snapshot, upsertDoc } from "@/lib/cv-studio-state";
import { CoachPanel, JobPanel, Preview, ProfilePanel, ReviewPanel, RewritePanel, StartScreen, VersionsPanel, loadInitial as loadInitialRaw } from "./cv-studio-panels";
import { emitProductEvent, activeDurationBucket } from "@/lib/product-analytics";

export type StudioProfile = { name?: string; targetRole?: string; seniority?: string; professionalSummary?: string; cvStudio?: unknown; careerDna?: unknown };
type Props = {
  language: "he" | "en"; signedIn: boolean;
  resumes: { id: string; name: string; extractedText?: string }[];
  jobs: JobInput[]; contextJobId?: string; profile: StudioProfile;
  onProfile: (patch: { cvStudio?: CvStudioState; careerDna?: CareerFact[]; professionalSummary?: string }) => void;
  extractFile: (file: File) => Promise<string>;
  onSaveResume: (name: string, text: string) => void;
  storage: () => Storage;
};
type Tab = "review" | "coach" | "rewrite" | "job" | "versions" | "profile";
type Mobile = "edit" | "tips" | "preview";
const BACKUP_KEY = "carvio.cv-studio.backup.v1";
const uid = () => Math.random().toString(36).slice(2, 9);
const fixAction: Record<string, RewriteAction> = { "w-weak": "improve", "i-verbs": "improve", "cl-bulletlen": "shorten", "cl-avglen": "shorten", "c-length": "shorten", "w-cliche": "natural", "w-dup": "dedupe", "w-repeat": "dedupe", "cl-firstperson": "improve" };
const loadInitial = (v: unknown, st: () => Storage) => loadInitialRaw(v, st, normalizeStudio);

export function CvStudio({ language, signedIn, resumes, jobs, contextJobId, profile, onProfile, extractFile, onSaveResume, storage }: Props) {
  const ui = (en: string, he: string) => (language === "he" ? he : en);
  const lang: CvLang = language;
  const openedAt = useRef(Date.now());
  const [studio, setStudio] = useState<CvStudioState>(() => loadInitial(profile.cvStudio, storage));
  const emitted = useRef<unknown>(profile.cvStudio);
  const lastProp = useRef<unknown>(profile.cvStudio);
  if (profile.cvStudio !== lastProp.current) {
    lastProp.current = profile.cvStudio;
    if (profile.cvStudio !== emitted.current) setStudio(normalizeStudio(profile.cvStudio));
  }
  const facts = useMemo(() => normalizeFacts(profile.careerDna), [profile.careerDna]);
  const doc = studio.docs.find(d => d.id === studio.activeId) || null;
  const [view, setView] = useState<"start" | "work">(() => (studio.docs.length ? "work" : "start"));
  const [tab, setTab] = useState<Tab>("review");
  const [mobile, setMobile] = useState<Mobile>("edit");
  const [assistantOpen, setAssistantOpen] = useState(true);
  const [sectionId, setSectionId] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<{ state: "saved" | "saving" | "error"; at?: string }>({ state: "saved" });
  const [showInsights, setShowInsights] = useState(false);
  const [undo, setUndo] = useState<CvDocument[]>([]);
  const firstValue = useRef(false);
  const [pendingAction, setPendingAction] = useState<RewriteAction | null>(null);
  const [scopeSection, setScopeSection] = useState("");
  const [presetJob, setPresetJob] = useState("");
  const explicitJobEntry = useRef(false);
  useEffect(() => {
    if(!contextJobId) return;
    explicitJobEntry.current = !doc;
    setPresetJob(contextJobId); setTab('job'); setMobile('tips');
  }, [contextJobId]);
  useEffect(() => {
    // Job page handoff: pick the job whose role and company were just saved, once it shows up in the list.
    try {
      const raw = sessionStorage.getItem("carvio.cv-job-hint.v1"); if (!raw) return;
      const hint = JSON.parse(raw) as { applicationId?: string; role?: string; company?: string };
      const match = hint.applicationId ? jobs.find(j => j.id === hint.applicationId) : jobs.find(j => j.role === hint.role && j.company === hint.company);
      if (!match) return;
      explicitJobEntry.current = Boolean(hint.applicationId) && !doc;
      sessionStorage.removeItem("carvio.cv-job-hint.v1");
      setPresetJob(match.id); setTab("job"); setMobile("tips");
    } catch { /* A missing or invalid hint never changes the CV. */ }
  }, [jobs]);

  // Persist: debounced into the profile (the existing workspace save and cloud sync), plus a synchronous local backup.
  const latest = useRef(studio); latest.current = studio;
  const onProfileRef = useRef(onProfile); onProfileRef.current = onProfile;
  const flush = (value: CvStudioState) => {
    try { emitted.current = value; onProfileRef.current({ cvStudio: value }); storage().setItem(BACKUP_KEY, JSON.stringify({ at: Date.now(), studio: value })); setSaved({ state: "saved", at: new Date().toLocaleTimeString(language === "he" ? "he-IL" : "en-US", { hour: "2-digit", minute: "2-digit" }) }); }
    catch { setSaved({ state: "error" }); }
  };
  const mounted = useRef(false);
  useEffect(() => {
    if (!mounted.current) { mounted.current = true; return; }
        setSaved(s => ({ ...s, state: "saving" }));
    const h = window.setTimeout(() => flush(studio), 600);
    return () => window.clearTimeout(h);
      }, [studio]);
  useEffect(() => {
    const onHide = () => { try { storage().setItem(BACKUP_KEY, JSON.stringify({ at: Date.now(), studio: latest.current })); } catch { /* best effort */ } };
    const onVis = () => { if (document.visibilityState === "hidden") { onHide(); emitted.current = latest.current; onProfileRef.current({ cvStudio: latest.current }); } };
    window.addEventListener("pagehide", onHide); document.addEventListener("visibilitychange", onVis);
    return () => { window.removeEventListener("pagehide", onHide); document.removeEventListener("visibilitychange", onVis); if (mounted.current && latest.current.docs.length) { emitted.current = latest.current; onProfileRef.current({ cvStudio: latest.current }); } };
      }, []);
  useEffect(() => { emitProductEvent("cv_studio_opened", { method: latest.current.docs.length ? "returning" : "new" }); if (latest.current.docs.length && (latest.current.sessions || 0) > 0) emitProductEvent("cv_studio_returned", { count: latest.current.sessions || 1 });
    setStudio(s => ({ ...s, sessions: (s.sessions || 0) + 1, firstSeenAt: s.firstSeenAt || new Date().toISOString(), guestCreated: s.guestCreated ?? !signedIn }));   }, []);
  useEffect(() => { if (signedIn && studio.guestCreated && studio.docs.length) { emitProductEvent("cv_guest_to_registered", { count: studio.docs.length }); setStudio(s => ({ ...s, guestCreated: false })); } }, [signedIn, studio.guestCreated, studio.docs.length]);

  const deferred = useDeferredValue(doc);
  const analysis = useMemo(() => (deferred ? analyzeCv(deferred, { targetRole: profile.targetRole }) : null), [deferred, profile.targetRole]);
  const insights = useMemo(() => (analysis ? buildInsights(analysis) : null), [analysis]);
  const activeSection = doc?.sections.find(s => s.id === sectionId) || null;

  const commit = (next: CvDocument, label?: string) => {
    setStudio(s => { const base = label && doc ? snapshot(s, doc, label) : s; return upsertDoc(base, { ...next, updatedAt: new Date().toISOString() }); });
  };
  const withUndo = (next: CvDocument, label: string) => { if (doc) setUndo(u => [...u.slice(-9), doc]); commit(next, label); };
  const noteFirstValue = (count: number) => {
    if (firstValue.current) return; firstValue.current = true;
    const sec = Math.round((Date.now() - openedAt.current) / 1000);
    emitProductEvent("cv_analysis_completed", { count }); emitProductEvent("cv_first_value", { elapsedSeconds: sec, durationBucket: activeDurationBucket(sec) });
  };

  // ---- Entry paths ----
  const startFromText = (text: string, title: string, save = false) => {
    const clean = text.replace(/\r\n?/g, "\n").trim().slice(0, 30000);
    if (!clean) { setError(ui("No text found. Paste your CV text instead.", "לא נמצא טקסט. הדביקו את הטקסט של קורות החיים.")); return; }
    const parsed = parseCv(clean, detectLang(clean), title);
    const openMatch = explicitJobEntry.current && jobs.some(job => job.id === presetJob);
    explicitJobEntry.current = false;
    setStudio(s => upsertDoc(s, parsed)); setSectionId(parsed.sections[0]?.id || ""); setView("work"); setTab(openMatch ? "job" : "review"); setMobile("tips"); setShowInsights(true); setError("");
    if (save) onSaveResume(title, clean);
    emitProductEvent("cv_uploaded", { method: save ? "file" : "text" });
    const a = analyzeCv(parsed, { targetRole: profile.targetRole }); if (!openMatch) { phase2Observe('tool_started'); phase2Observe('tool_completed'); } noteFirstValue(a.recommendations.length); emitProductEvent("cv_recommendations_shown", { count: a.recommendations.length });
  };
  const handleFile = async (file: File | undefined) => {
    if (!file) return; setError(""); setBusy(true);
    try {
      if (file.size > 10_000_000) throw new Error("size");
      const text = await extractFile(file);
      if (!text.trim()) throw new Error("empty");
      startFromText(text, file.name.replace(/\.[^.]+$/, ""), true);
    } catch (e) {
      setError((e as Error).message === "size" ? ui("This file is over 10 MB. Paste the text instead.", "הקובץ גדול מ־10MB. הדביקו את הטקסט במקום.") : ui("We could not read text from this file (a scanned PDF or an old Word file). Paste the text instead. Nothing was lost.", "לא הצלחנו לקרוא טקסט מהקובץ (PDF סרוק או Word ישן). הדביקו את הטקסט במקום. שום דבר לא אבד."));
    } finally { setBusy(false); }
  };

  const switchDoc = (id: string) => { setStudio(s => ({ ...s, activeId: id })); setSectionId(""); setUndo([]); };

  if (view === "start" || !doc) return <StartScreen {...{ ui, lang, resumes, jobs, studio, busy, error, setError, handleFile, startFromText, onContinue: () => setView("work"), profile, presetJob }} onSelectJob={(id) => { if (explicitJobEntry.current) setPresetJob(id); }} onMatch={(id) => { explicitJobEntry.current = false; setPresetJob(id); setView("work"); setTab("job"); setMobile("tips"); }} onScratch={(d) => { setStudio(s => upsertDoc(s, d)); setSectionId(d.sections[0]?.id || ""); setView("work"); setTab("coach"); setMobile("edit"); emitProductEvent("cv_uploaded", { method: "scratch" }); }} />;

  // ---- Document editing ----
  const setDoc = (patch: Partial<CvDocument>) => commit({ ...doc, ...patch });
  const setSection = (id: string, patch: Partial<{ heading: string; body: string; key: SectionKey }>) => commit({ ...doc, sections: doc.sections.map(s => s.id === id ? { ...s, ...patch } : s) });
  const addSection = (key: SectionKey) => { const s = { id: "sec-" + uid(), key, heading: defaultHeading(key, detectLang(docText(doc)) || lang), body: "" }; commit({ ...doc, sections: [...doc.sections, s] }); setSectionId(s.id); };
  const moveSection = (id: string, dir: -1 | 1) => { const i = doc.sections.findIndex(s => s.id === id); const j = i + dir; if (i < 0 || j < 0 || j >= doc.sections.length) return; const arr = [...doc.sections]; [arr[i], arr[j]] = [arr[j], arr[i]]; commit({ ...doc, sections: arr }); };
  const deleteSection = (id: string) => { const s = doc.sections.find(x => x.id === id); if (!s) return; if (s.body.trim() && !window.confirm(ui("Delete this section? A snapshot is saved so you can restore it.", "למחוק את הסעיף? נשמר גיבוי שאפשר לשחזר ממנו."))) return; withUndo({ ...doc, sections: doc.sections.filter(x => x.id !== id) }, "Before delete"); setSectionId(""); };
  const snapshotNow = (label: string) => setStudio(s => snapshot(s, doc, label));

  // ---- Export ----
  const exportPdf = () => {
    const frame = document.createElement("iframe"); frame.setAttribute("aria-hidden", "true"); frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
    frame.srcdoc = renderCvHtml(doc, doc.templateId, doc.density);
    frame.onload = () => { try { frame.contentWindow?.focus(); frame.contentWindow?.print(); } finally { window.setTimeout(() => frame.remove(), 60000); } };
    document.body.appendChild(frame); markExport("pdf");
  };
  const download = (blob: Blob, name: string) => { const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 2000); };
  const safeName = (doc.title || "cv").replace(/[^\p{L}\p{N}\-_. ]+/gu, "").trim().replace(/\s+/g, "-").slice(0, 60) || "cv";
  const exportDocx = () => { try { download(new Blob([buildDocx(doc, doc.templateId, doc.density) as BlobPart], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }), safeName + ".docx"); markExport("docx"); } catch { setError(ui("Export failed. Your CV is safe. Try again.", "הייצוא נכשל. קורות החיים שמורים. נסו שוב.")); } };
  const markExport = (method: string) => { emitProductEvent("cv_exported", { method }); if (!studio.completed) { emitProductEvent("cv_flow_completed", { method }); setStudio(s => ({ ...s, completed: true })); } };

  const rec = (c: Check) => ({ title: pick(c.action, lang), problem: pick(c.problem, lang), why: pick(c.why, lang) });
  const goFix = (c: Check) => {
    if (c.fix === "ask") { setTab("coach"); setMobile("tips"); }
    else if (c.fix === "rewrite") { setTab("rewrite"); setMobile("tips"); setPendingAction(fixAction[c.id] || "improve"); }
    else { const s = doc.sections.find(x => x.key === c.section) || doc.sections[0]; if (s) setSectionId(s.id); else if (c.section) addSection(c.section as SectionKey); setMobile("edit"); }
  };
  const pagesEst = estimatePages(doc, doc.density);
  return (
    <div className="cvs" data-cv-studio dir={language === "he" ? "rtl" : "ltr"}>
      <header className="cvs-bar">
        <div className="cvs-bar-main">
          <label className="cvs-sr" htmlFor="cvs-doc">{ui("CV version", "גרסת קורות חיים")}</label>
          <select id="cvs-doc" className="cvs-select" value={doc.id} onChange={e => switchDoc(e.target.value)}>{studio.docs.map(d => <option key={d.id} value={d.id}>{d.jobLabel ? "🎯 " : ""}{d.title}</option>)}</select>
          <button type="button" className="cvs-btn" onClick={() => setView("start")}>{ui("New or import", "חדש או ייבוא")}</button>
        </div>
        <div className="cvs-bar-tools">
          <span className="cvs-save" role="status" aria-live="polite" data-state={saved.state}>{saved.state === "saving" ? ui("Saving…", "שומר…") : saved.state === "error" ? ui("Not saved. Check browser storage.", "לא נשמר. בדקו את האחסון בדפדפן.") : ui("Saved", "נשמר") + (saved.at ? " " + saved.at : "")}</span>
          <button type="button" className="cvs-btn" disabled={!undo.length} onClick={() => { const prev = undo[undo.length - 1]; if (prev) { setUndo(u => u.slice(0, -1)); commit(prev); } }}>{ui("Undo", "ביטול")}</button>
          <button type="button" className="cvs-btn" aria-pressed={assistantOpen} onClick={() => setAssistantOpen(v => !v)} data-ai>{assistantOpen ? ui("Hide assistant", "הסתר עוזר") : ui("Show assistant", "הצג עוזר")}</button>
        </div>
      </header>
      {error && <p className="cvs-error" role="alert">{error}</p>}
      {showInsights && insights && analysis && (
        <section className="cvs-wow" aria-label={ui("First insights", "תובנות ראשונות")}>
          <div><strong>{pick(insights.headline, lang)}</strong><p>{ui("Start with the three most valuable actions:", "התחילו משלוש הפעולות החשובות ביותר:")}</p></div>
          <ol>{insights.actions.map(a => { const c = analysis.checks.find(x => x.id === a.checkId)!; return <li key={a.id}><span>{pick(a.detail, lang)}</span><button type="button" className="cvs-btn cvs-primary" onClick={() => { goFix(c); setShowInsights(false); }}>{pick(a.title, lang).length > 48 ? ui("Start", "התחלה") : pick(a.title, lang)}</button></li>; })}</ol>
          <button type="button" className="cvs-link" onClick={() => setShowInsights(false)}>{ui("Dismiss", "סגירה")}</button>
        </section>
      )}
      <div className="cvs-tabs" role="tablist" aria-label={ui("Workspace views", "תצוגות עבודה")}>{(["edit", "tips", "preview"] as Mobile[]).map(m => <button key={m} role="tab" aria-selected={mobile === m} type="button" onClick={() => setMobile(m)}>{m === "edit" ? ui("Edit", "עריכה") : m === "tips" ? ui("Suggestions", "המלצות") : ui("Preview", "תצוגה")}</button>)}</div>
      <div className="cvs-grid" data-mobile={mobile} data-assistant={assistantOpen ? "open" : "closed"}>
        <nav className="cvs-nav" aria-label={ui("CV sections", "חלקי קורות החיים")}>
          <button type="button" className="cvs-nav-item" aria-current={sectionId === "" ? "true" : undefined} onClick={() => setSectionId("")}>{ui("Name and contact", "שם ופרטי קשר")}</button>
          {doc.sections.map(s => <div className="cvs-nav-row" key={s.id}><button type="button" className="cvs-nav-item" aria-current={sectionId === s.id ? "true" : undefined} onClick={() => { setSectionId(s.id); setMobile("edit"); }}>{s.heading || defaultHeading(s.key, lang)}</button></div>)}
          <label className="cvs-sr" htmlFor="cvs-add">{ui("Add section", "הוספת סעיף")}</label>
          <select id="cvs-add" className="cvs-select cvs-add" value="" onChange={e => { if (e.target.value) addSection(e.target.value as SectionKey); }}><option value="">+ {ui("Add section", "הוספת סעיף")}</option>{(["summary", "experience", "education", "skills", "other"] as SectionKey[]).map(k => <option key={k} value={k}>{defaultHeading(k, lang)}</option>)}</select>
        </nav>
        <section className="cvs-editor" aria-label={ui("Editor", "עריכה")}>
          {!activeSection ? (
            <div className="cvs-card">
              <label className="cvs-label" htmlFor="cvs-name">{ui("Full name", "שם מלא")}</label>
              <input id="cvs-name" className="cvs-input" dir="auto" value={doc.name} onChange={e => setDoc({ name: e.target.value })} />
              <label className="cvs-label" htmlFor="cvs-contact">{ui("Contact (one item per line: email, phone, city, LinkedIn)", "פרטי קשר (פריט בכל שורה: מייל, טלפון, עיר, לינקדאין)")}</label>
              <textarea id="cvs-contact" className="cvs-input" dir="auto" rows={4} value={doc.contact} onChange={e => setDoc({ contact: e.target.value })} />
              <label className="cvs-label" htmlFor="cvs-title">{ui("Version name (only you see this)", "שם הגרסה (רק אתם רואים)")}</label>
              <input id="cvs-title" className="cvs-input" value={doc.title} onChange={e => setDoc({ title: e.target.value })} />
            </div>
          ) : (
            <div className="cvs-card">
              <label className="cvs-label" htmlFor="cvs-heading">{ui("Section title", "כותרת הסעיף")}</label>
              <input id="cvs-heading" className="cvs-input" dir="auto" value={activeSection.heading} onChange={e => setSection(activeSection.id, { heading: e.target.value })} />
              <label className="cvs-label" htmlFor="cvs-body">{ui("Content", "תוכן")}</label>
              <textarea id="cvs-body" className="cvs-input cvs-body" dir="auto" value={activeSection.body} onChange={e => setSection(activeSection.id, { body: e.target.value.slice(0, 20000) })} onBlur={() => snapshotNow("Edit")} placeholder={activeSection.key === "experience" ? ui("Role, company, years\n• What you did and the result", "תפקיד, חברה, שנים\n• מה עשיתם ומה השתנה") : ""} />
              <div className="cvs-row">
                <button type="button" className="cvs-btn" data-ai onClick={() => { setTab("rewrite"); setMobile("tips"); setScopeSection(activeSection.id); }}>{ui("Improve this section", "שפר את הסעיף")}</button>
                <button type="button" className="cvs-btn" onClick={() => moveSection(activeSection.id, -1)}>{ui("Move up", "הזז למעלה")}</button>
                <button type="button" className="cvs-btn" onClick={() => moveSection(activeSection.id, 1)}>{ui("Move down", "הזז למטה")}</button>
                <button type="button" className="cvs-btn cvs-danger" onClick={() => deleteSection(activeSection.id)}>{ui("Delete", "מחיקה")}</button>
              </div>
            </div>
          )}
          <p className="cvs-hint">{ui("Your text is saved automatically on this device", "הטקסט נשמר אוטומטית במכשיר זה")}{signedIn ? ui(" and in your account.", " ובחשבון שלכם.") : ui(". Sign in any time to keep it across devices.", ". אפשר להתחבר בכל שלב כדי לשמור בין מכשירים.")}</p>
        </section>
        <aside className="cvs-preview" aria-label={ui("Live preview", "תצוגה מקדימה חיה")}>
          <div className="cvs-preview-tools">
            <label className="cvs-sr" htmlFor="cvs-tpl">{ui("Template", "תבנית")}</label>
            <select id="cvs-tpl" className="cvs-select" value={doc.templateId} onChange={e => setDoc({ templateId: e.target.value })}>{templates.map(t => <option key={t.id} value={t.id}>{pick(t.name, lang)}</option>)}</select>
            <label className="cvs-sr" htmlFor="cvs-dens">{ui("Spacing", "ריווח")}</label>
            <select id="cvs-dens" className="cvs-select" value={doc.density} onChange={e => setDoc({ density: e.target.value as Density })}><option value="compact">{ui("Compact", "דחוס")}</option><option value="normal">{ui("Normal", "רגיל")}</option><option value="airy">{ui("Airy", "מרווח")}</option></select>
            <span className="cvs-pages" data-over={pagesEst > 2.2 ? "true" : undefined}>{ui("About", "כ־")}{pagesEst}{ui(" pages", " עמודים")}</span>
          </div>
          <Preview html={renderCvHtml(doc, doc.templateId, doc.density)} pages={Math.max(1, Math.ceil(pagesEst))} title={ui("CV preview", "תצוגת קורות חיים")} />
          <div className="cvs-row">
            <button type="button" className="cvs-btn cvs-primary" onClick={exportPdf}>{ui("Export PDF", "ייצוא PDF")}</button>
            <button type="button" className="cvs-btn" onClick={exportDocx}>{ui("Export DOCX", "ייצוא DOCX")}</button>
          </div>
          <p className="cvs-hint">{ui("PDF opens your browser print dialog: choose Save as PDF. Text stays selectable.", "PDF פותח את חלון ההדפסה של הדפדפן: בחרו שמירה כ־PDF. הטקסט נשאר ניתן לבחירה.")}</p>
        </aside>
        <aside className="cvs-assistant" aria-label={ui("CV assistant", "עוזר קורות החיים")}>
          <div className="cvs-atabs" role="tablist">{([["review", ui("Review", "ניתוח")], ["coach", ui("Coach", "מאמן")], ["rewrite", ui("Rewrite", "שכתוב")], ["job", ui("Job match", "התאמה למשרה")], ["versions", ui("Versions", "גרסאות")], ["profile", ui("My profile", "הפרופיל שלי")]] as [Tab, string][]).map(([id, label]) => <button key={id} role="tab" aria-selected={tab === id} type="button" onClick={() => setTab(id)}>{label}</button>)}</div>
          <div className="cvs-apanel">
            {tab === "review" && analysis && <ReviewPanel {...{ ui, lang, analysis, rec, goFix }} />}
            {tab === "coach" && analysis && <CoachPanel {...{ ui, lang, doc, analysis, facts, onProfile, withUndo, profile, onApplied: (kind: string) => emitProductEvent("cv_suggestion_approved", { method: "coach_" + kind }) }} />}
            {tab === "rewrite" && <RewritePanel {...{ ui, lang, doc, withUndo, pendingAction, clearPending: () => setPendingAction(null), scopeSection, clearScope: () => setScopeSection(""), onApproved: (a: string) => emitProductEvent("cv_suggestion_approved", { method: a }), onRejected: (a: string) => emitProductEvent("cv_suggestion_rejected", { method: a }), facts, onProfile }} />}
            {tab === "job" && <JobPanel {...{ ui, lang, doc, jobs, facts, onProfile, preset: presetJob, contextJobId, onSelectJob: setPresetJob, onInsert: (line: string) => { const sec = doc.sections.find(x => x.key === "experience"); const next = sec ? applyChange(doc, { id: "i", kind: "insert", sectionId: sec.id, before: "", after: line, action: "improve" }) : null; if (next) withUndo(next, "Before added line"); }, onCreate: (d: CvDocument) => { setStudio(s => upsertDoc(snapshot(s, doc, "Before job version"), d)); setUndo([]); setSectionId(""); emitProductEvent("cv_job_version_created", { method: "job" }); setMobile("edit"); } }} />}
            {tab === "versions" && <VersionsPanel {...{ ui, lang, doc, studio, setStudio, onSaveResume: () => onSaveResume(doc.title, serializeCv(doc)), snapshotNow }} />}
            {tab === "profile" && <ProfilePanel {...{ ui, doc, facts, onProfile }} />}
          </div>
        </aside>
      </div>
    </div>
  );
                                                             }
