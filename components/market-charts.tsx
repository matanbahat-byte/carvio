"use client";
import "./market-charts.css";
import { useEffect, useRef, useState } from "react";
import { SECTORS, OTHER_SECTOR, type MarketStats } from "@/lib/israel-market-stats";

type Lang = "he" | "en";
const SOURCE_URL = "https://www.visualcapitalist.com/cp/ranked-how-long-it-takes-to-find-a-job-in-42-countries/";
// Median months unemployed people had already spent searching, 2025 OECD unemployment-duration data, as ranked by Visual Capitalist.
const SEARCH_TIME = [
  { id: "il", he: "ישראל", en: "Israel", months: 2.6, me: true },
  { id: "ca", he: "קנדה", en: "Canada", months: 2.4 },
  { id: "us", he: "ארה״ב", en: "United States", months: 2.2 },
  { id: "med", he: "חציון 42 מדינות", en: "Median of 42 countries", months: 4.7 },
];
const sectorName = (id: string, he: boolean) => id === OTHER_SECTOR ? (he ? "אחר" : "Other") : (SECTORS.find((s) => s.id === id)?.[he ? "he" : "en"] ?? id);
const pct = (n: number) => `${Math.round(n)}%`;

function useInView<T extends HTMLElement>(ready = true) {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el || !ready) return;
    if (typeof IntersectionObserver === "undefined") { Promise.resolve().then(() => setSeen(true)); return; }
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) { setSeen(true); io.disconnect(); } }, { threshold: 0.25 });
    io.observe(el); return () => io.disconnect();
  }, [ready]);
  return [ref, seen] as const;
}

export function MarketCharts({ language }: { language: Lang }) {
  const he = language === "he";
  const [stats, setStats] = useState<MarketStats | null>(null);
  const [sectorPick, setSectorPick] = useState<string | null>(null);
  const [timePick, setTimePick] = useState<string>("il");
  useEffect(() => { fetch("/api/israel-jobs/market").then((r) => r.json()).then(setStats).catch(() => setStats(null)); }, []);
  const [r1, in1] = useInView<HTMLElement>(!!stats); const [r3, in3] = useInView<HTMLElement>();
  const maxSector = stats ? Math.max(...stats.sectors.map((s) => s.pct)) : 1;
  const maxMonths = Math.max(...SEARCH_TIME.map((x) => x.months));
  const pickedSector = stats?.sectors.find((s) => s.id === sectorPick) ?? stats?.sectors[0];
  const picked = SEARCH_TIME.find((x) => x.id === timePick) ?? SEARCH_TIME[0];
  return (
    <section className="mkt" dir={he ? "rtl" : "ltr"} aria-label={he ? "משרות וחיפוש עבודה" : "Jobs and job search"}>
      <header className="mkt-head">
        <p className="mkt-eyebrow">{he ? "במאגר המשרות של CARVIO" : "Inside the CARVIO job index"}</p>
        <h2>{he ? "שתי תמונות קצרות על משרות וחיפוש" : "Two quick pictures of jobs and searching"}</h2>
        <p className="mkt-sub">{he ? "לחצו על עמודה כדי לראות פרטים." : "Tap a bar for details."}</p>
      </header>

      {stats && (
        <article className="mkt-card" ref={r1} data-seen={in1} data-chart="sectors">
          <h3>{he ? "באילו תחומים יש משרות פתוחות" : "Which fields have open jobs"}</h3>
          <p className="mkt-note">{he ? `אחוז מהמשרות ש־CARVIO מאנדקס: ${stats.totalJobs.toLocaleString("he-IL")} משרות ב־${stats.companies} חברות, לפי כותרת המשרה.` : `Share of the jobs CARVIO indexes: ${stats.totalJobs.toLocaleString("en-US")} jobs at ${stats.companies} companies, by job title.`}</p>
          <ul className="mkt-bars">
            {stats.sectors.map((s, i) => (
              <li key={s.id}>
                <button type="button" aria-pressed={pickedSector?.id === s.id} className={pickedSector?.id === s.id ? "is-on" : ""} onClick={() => setSectorPick(s.id)}>
                  <span className="mkt-bar-label">{sectorName(s.id, he)}</span>
                  <span className="mkt-track"><i className={s.id === OTHER_SECTOR ? "is-other" : ""} style={{ width: in1 ? `${Math.max(4, (s.pct / maxSector) * 100)}%` : "0%", transitionDelay: `${i * 70}ms` }} /></span>
                  <b>{pct(s.pct)}</b>
                </button>
              </li>
            ))}
          </ul>
          {pickedSector && <p className="mkt-detail" role="status">{he ? `${sectorName(pickedSector.id, true)}: ${pct(pickedSector.pct)} מהמשרות במאגר.` : `${sectorName(pickedSector.id, false)}: ${pct(pickedSector.pct)} of indexed jobs.`}</p>}
          <p className="mkt-foot">{he ? "המדד מבוסס על חברות עם דף קריירה ציבורי, בעיקר הייטק, ולכן הוא לא משקף את כל המשק." : "Based on companies with a public career page, mostly tech, so it does not cover the whole economy."}</p>
        </article>
      )}

      <article className="mkt-card" ref={r3} data-seen={in3} data-chart="time">
        <h3>{he ? "כמה זמן מובטלים כבר מחפשים עבודה" : "How long unemployed people have been searching"}</h3>
        <p className="mkt-note">{he ? "חציון החודשים של החיפוש עד היום, 2025. זה לא הזמן עד קבלת הצעה." : "Median months searched so far, 2025. This is not the time to an offer."}</p>
        <ul className="mkt-bars mkt-time">
          {SEARCH_TIME.map((x, i) => (
            <li key={x.id}>
              <button type="button" aria-pressed={timePick === x.id} className={`${timePick === x.id ? "is-on" : ""} ${x.me ? "is-me" : ""}`} onClick={() => setTimePick(x.id)}>
                <span className="mkt-bar-label">{he ? x.he : x.en}</span>
                <span className="mkt-track"><i style={{ width: in3 ? `${(x.months / maxMonths) * 100}%` : "0%", transitionDelay: `${i * 120}ms` }} /></span>
                <b>{x.months.toLocaleString(he ? "he-IL" : "en-US", { minimumFractionDigits: 1 })}</b>
              </button>
            </li>
          ))}
        </ul>
        <p className="mkt-detail" role="status">{he ? `${picked.he}: ${picked.months.toLocaleString("he-IL", { minimumFractionDigits: 1 })} חודשים.` : `${picked.en}: ${picked.months.toFixed(1)} months.`}</p>
        <p className="mkt-foot">{he ? "זה משך החיפוש עד כה של מובטלים, לא הזמן עד קבלת הצעה. המקור: נתוני OECD 2025 בדירוג של " : "This is the search time so far of unemployed people, not time to an offer. Source: 2025 OECD data, as ranked by "}<a href={SOURCE_URL} target="_blank" rel="noopener noreferrer">Visual Capitalist</a>.</p>
      </article>
    </section>
  );
}
