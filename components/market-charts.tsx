"use client";
import "./market-charts.css";
import { useEffect, useRef, useState } from "react";
import { SECTORS, OTHER_SECTOR, type MarketStats } from "@/lib/israel-market-stats";

type Lang = "he" | "en";
// Blues with warm accents; never purple.
const PALETTE = ["#0d9488", "#2563eb", "#0ea5e9", "#f59e0b", "#fb7185", "#06b6d4", "#64748b", "#a8b8c4"];
const sectorName = (id: string, he: boolean) =>
  id === OTHER_SECTOR ? (he ? "אחר" : "Other") : (SECTORS.find((s) => s.id === id)?.[he ? "he" : "en"] ?? id);
const pct = (n: number) => `${Math.round(n)}%`;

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

export function MarketCharts({ language }: { language: Lang }) {
  const he = language === "he";
  const [stats, setStats] = useState<MarketStats | null>(null);
  const [sectorPick, setSectorPick] = useState<string | null>(null);
  const [theme] = useState<"a" | "b">(() => {
    try { return new URLSearchParams(window.location.search).get("mkt") === "b" ? "b" : "a"; } catch { return "a"; }
  });
  useEffect(() => { fetch("/api/israel-jobs/market").then((r) => r.json()).then(setStats).catch(() => setStats(null)); }, []);
  const [r1, in1] = useInView<HTMLElement>(!!stats);
  const pickedSector = stats?.sectors.find((s) => s.id === sectorPick) ?? stats?.sectors[0];
  const rawSectors = stats?.sectors ?? [];
  const segs = rawSectors.map((s, i) => ({
    ...s,
    start: rawSectors.slice(0, i).reduce((a, x) => a + x.pct, 0),
    color: PALETTE[i % PALETTE.length],
  }));
  const pickedColor = segs.find((s) => s.id === pickedSector?.id)?.color ?? PALETTE[0];
  return (
    <section className="mkt" data-theme={theme} dir={he ? "rtl" : "ltr"} aria-label={he ? "משרות וחיפוש עבודה" : "Jobs and job search"}>
      <header className="mkt-head">
        <p className="mkt-eyebrow">{he ? "במאגר המשרות של CARVIO" : "Inside the CARVIO job index"}</p>
        <h2>{he ? "המשרות לפי תחום" : "Jobs by field"}</h2>
        <p className="mkt-sub">{he ? "לחצו על פריט כדי לראות פרטים." : "Tap an item for details."}</p>
      </header>

      {stats && (
        <article className="mkt-card" ref={r1} data-seen={in1} data-chart="sectors">
          <h3>{he ? "באילו תחומים יש משרות פתוחות" : "Which fields have open jobs"}</h3>
          <p className="mkt-note">{he ? `אחוז מהמשרות ש־CARVIO מאנדקס: ${stats.totalJobs.toLocaleString("he-IL")} משרות ב־${stats.companies} חברות, לפי כותרת התפקיד.` : `Share of the jobs CARVIO indexes: ${stats.totalJobs.toLocaleString("en-US")} jobs at ${stats.companies} companies, by job title.`}</p>
          <a className="my-3 inline-flex min-h-11 items-center rounded-xl bg-teal-800 px-5 font-bold !text-white" href={he ? "/find" : "/find?lang=en"}>{he ? "לחיפוש משרות בתחום שלי" : "Find jobs in my field"}</a>
          <div className="mkt-donut-wrap">
            <div className="mkt-donut" role="img" aria-label={he ? "טבעת התפלגות התחומים" : "Field share ring"}>
              <svg viewBox="0 0 42 42" aria-hidden="true">
                <circle className="mkt-donut-bg" cx="21" cy="21" r="15.9155" pathLength={100} />
                {segs.map((s, i) => (
                  <circle key={s.id} cx="21" cy="21" r="15.9155" pathLength={100} fill="none"
                    stroke={s.color} strokeWidth={pickedSector?.id === s.id ? 7.5 : 6} strokeLinecap="butt"
                    className="mkt-seg"
                    strokeDasharray={in1 ? `${Math.max(0.6, s.pct - 0.35)} ${100 - Math.max(0.6, s.pct - 0.35)}` : "0 100"}
                    strokeDashoffset={25 - s.start}
                    style={{ transitionDelay: `${i * 90}ms`, opacity: sectorPick && pickedSector?.id !== s.id ? 0.35 : 1 }}
                  />
                ))}
              </svg>
              <div className="mkt-donut-center" style={{ color: pickedColor }}>
                <b>{pickedSector ? pct(pickedSector.pct) : ""}</b>
                <span>{pickedSector ? sectorName(pickedSector.id, he) : ""}</span>
              </div>
            </div>
            <ul className="mkt-legend">
              {segs.map((s) => (
                <li key={s.id}>
                  <button type="button" aria-pressed={pickedSector?.id === s.id} className={pickedSector?.id === s.id ? "is-on" : ""} onClick={() => setSectorPick(s.id)}>
                    <i style={{ background: s.color }} />
                    <span className="mkt-bar-label">{sectorName(s.id, he)}</span>
                    <b>{pct(s.pct)}</b>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          {pickedSector && <p className="mkt-detail" role="status">{he ? `${sectorName(pickedSector.id, true)}: ${pct(pickedSector.pct)} מהמשרות במאגר.` : `${sectorName(pickedSector.id, false)}: ${pct(pickedSector.pct)} of indexed jobs.`}</p>}
          <p className="mkt-foot">{he ? "המדד מבוסס על חברות עם דף קריירה ציבורי, בעיקר הייטק, ולכן הוא לא משקף את כל המשק." : "Based on companies with a public career page, mostly tech, so it does not cover the whole economy."}</p>
        </article>
      )}

    </section>
  );
}
