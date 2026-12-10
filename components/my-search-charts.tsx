"use client";
import "./my-search-charts.css";
import { useEffect, useRef, useState } from "react";

type Lang = "he" | "en";
type TrackedApplication = { status: string; appliedDate?: string };

// Fictional sample applications, shown only as a labelled demo when the visitor tracks nothing yet.
// Never saved, never counted as the visitor's data.
const now = Date.now();
const week = 7 * 86400000;
const d = (weeksAgo: number) => new Date(now - weeksAgo * week - 2 * 86400000).toISOString().slice(0, 10);
const DEMO: TrackedApplication[] = [
  { status: "Applied", appliedDate: d(0) },
  { status: "Applied", appliedDate: d(1) },
  { status: "Applied", appliedDate: d(1) },
  { status: "Follow-up due", appliedDate: d(2) },
  { status: "Applied", appliedDate: d(3) },
  { status: "Interview", appliedDate: d(3) },
  { status: "Interview", appliedDate: d(4) },
  { status: "Offer", appliedDate: d(4) },
  { status: "Rejected", appliedDate: d(5) },
];

const STAGES = [
  { id: "applied", he: "הוגשו", en: "Applied", match: (s: string) => s === "Applied", color: "#0d9488" },
  { id: "contact", he: "בקשר ומעקב", en: "In contact", match: (s: string) => s === "Follow-up due", color: "#0ea5e9" },
  { id: "interview", he: "ראיונות", en: "Interviews", match: (s: string) => s === "Interview", color: "#2563eb" },
  { id: "offer", he: "הצעות", en: "Offers", match: (s: string) => s === "Offer", color: "#f59e0b" },
  { id: "closed", he: "נסגרו", en: "Closed", match: (s: string) => ["Accepted", "Rejected", "Withdrawn"].includes(s), color: "#94a3b8" },
];

function useInView<T extends HTMLElement>(ready = true) {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el || !ready) return;
    if (typeof IntersectionObserver === "undefined") { Promise.resolve().then(() => setSeen(true)); return; }
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) { setSeen(true); io.disconnect(); } }, { threshold: 0.2 });
    io.observe(el); return () => io.disconnect();
  }, [ready]);
  return [ref, seen] as const;
}

export function MySearchCharts({ language, applications, onAddFirst }: { language: Lang; applications: TrackedApplication[]; onAddFirst: () => void }) {
  const he = language === "he";
  const demo = applications.length === 0;
  const rows = demo ? DEMO : applications;
  const [stagePick, setStagePick] = useState<string | null>(null);
  const [r1, in1] = useInView<HTMLElement>();
  const [r2, in2] = useInView<HTMLElement>();

  const counts = STAGES.map((s) => ({ ...s, n: rows.filter((a) => s.match(a.status)).length }));
  const total = rows.filter((a) => a.status !== "Considering").length;
  const maxStage = Math.max(1, ...counts.map((c) => c.n));
  const picked = counts.find((c) => c.id === stagePick) ?? counts[0];

  const weeks: { label: string; n: number; current: boolean }[] = [];
  for (let i = 5; i >= 0; i--) {
    const from = now - (i + 1) * week;
    const to = now - i * week;
    const n = rows.filter((a) => { const t = Date.parse(a.appliedDate || ""); return !Number.isNaN(t) && t > from && t <= to && a.status !== "Considering"; }).length;
    const date = new Date(to);
    weeks.push({ label: date.toLocaleDateString(he ? "he-IL" : "en-GB", { day: "numeric", month: "numeric" }), n, current: i === 0 });
  }
  const maxWeek = Math.max(1, ...weeks.map((w) => w.n));
  const thisWeek = weeks[weeks.length - 1].n;

  return (
    <section className="msc" dir={he ? "rtl" : "ltr"} aria-label={he ? "המועמדויות שלי" : "My applications"}>
      <header className="mkt-head">
        <p className="mkt-eyebrow">{he ? "החיפוש שלי" : "My search"}</p>
        <h2>{he ? "המועמדויות שלי במבט אחד" : "My applications at a glance"}</h2>
      </header>

      <article className="mkt-card" ref={r1} data-seen={in1} data-chart="journey">
        <div className="msc-card-head">
          <h3>{he ? "איפה המועמדויות שלי עומדות" : "Where my applications stand"}</h3>
          {demo && <span className="msc-demo-tag">{he ? "נתוני דוגמה" : "Sample data"}</span>}
        </div>
        <p className="mkt-note">{demo
          ? (he ? "המחשה בלבד עם נתוני דוגמה, לא הנתונים שלכם." : "Illustration with sample data, not your data.")
          : (he ? `ספירה מתוך ${rows.length} מועמדויות שאתם מתעדים באפליקציה.` : `Counted from the ${rows.length} applications you track in the app.`)}</p>
        <ul className="msc-funnel">
          {counts.map((c, i) => (
            <li key={c.id}>
              <button type="button" aria-pressed={picked.id === c.id} className={picked.id === c.id ? "is-on" : ""} onClick={() => setStagePick(c.id)}>
                <span className="mkt-bar-label">{he ? c.he : c.en}</span>
                <span className="mkt-track msc-funnel-track"><i style={{ background: c.color, width: in1 ? `${Math.max(c.n ? 8 : 2, (c.n / maxStage) * 100)}%` : "0%", transitionDelay: `${i * 110}ms` }} /></span>
                <b>{c.n}</b>
              </button>
            </li>
          ))}
        </ul>
        <p className="mkt-detail" role="status">{he ? `${picked.he}: ${picked.n} מתוך ${total || rows.length}.` : `${picked.en}: ${picked.n} of ${total || rows.length}.`}</p>
        {demo && (
          <div className="msc-empty">
            <p>{he ? "עוד לא מתעדים מועמדויות? מתחילים מאחת." : "Not tracking applications yet? Start with one."}</p>
            <button type="button" className="msc-cta" onClick={onAddFirst}>{he ? "הוספת המועמדות הראשונה" : "Add your first application"}</button>
          </div>
        )}
      </article>

      <article className="mkt-card" ref={r2} data-seen={in2} data-chart="momentum">
        <div className="msc-card-head">
          <h3>{he ? "כמה הגשתי בכל שבוע" : "Applications per week"}</h3>
          {demo && <span className="msc-demo-tag">{he ? "נתוני דוגמה" : "Sample data"}</span>}
        </div>
        <p className="mkt-note">{he ? "שישה השבועות האחרונים, לפי תאריך ההגשה שתיעדתם." : "The last six weeks, by the application date you recorded."}</p>
        <div className="msc-bars-wrap">
          <ul className="msc-bars">
            {weeks.map((w, i) => (
              <li key={i} className={w.current ? "is-current" : ""}>
                <b>{w.n || ""}</b>
                <span className="msc-col"><i style={{ height: in2 ? `${Math.max(w.n ? 10 : 2, (w.n / maxWeek) * 100)}%` : "0%", transitionDelay: `${i * 100}ms` }} /></span>
                <span className="msc-wlabel">{w.label}</span>
              </li>
            ))}
          </ul>
          <div className="msc-momentum-num">
            <b>{thisWeek}</b>
            <span>{he ? "הגשות השבוע" : "this week"}</span>
          </div>
        </div>
      </article>
    </section>
  );
}
