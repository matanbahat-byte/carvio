"use client";
import "./market-charts.css";
import { useEffect, useRef, useState } from "react";
import { trackHomeUX } from "@/lib/home-ux-metrics";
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
// Blues with warm accents; never purple.
const PALETTE = ["#0d9488", "#2563eb", "#0ea5e9", "#f59e0b", "#fb7185", "#06b6d4", "#64748b", "#a8b8c4"];
const sectorName = (id: string, he: boolean) =>
  id === OTHER_SECTOR ? (he ? "אחר" : "Other") : (SECTORS.find((s) => s.id === id)?.[he ? "he" : "en"] ?? id);
const pct = (n: number) => `${Math.round(n)}%`;
const fmtMonths = (n: number, he: boolean) => n.toLocaleString(he ? "he-IL" : "en-US", { minimumFractionDigits: 1 });
const RACE = [...SEARCH_TIME].sort((a, b) => a.months - b.months);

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
  const [stats, setStats] = useState<(MarketStats & { sample?: boolean }) | null>(null);
  const [sectorPick, setSectorPick] = useState<string | null>(null);
  const [timePick, setTimePick] = useState<string>("il");
  const [theme] = useState<"a" | "b">(() => {
    try { return new URLSearchParams(window.location.search).get("mkt") === "b" ? "b" : "a"; } catch { return "a"; }
  });
  const [section, near] = useInView<HTMLElement>();
  useEffect(() => {
    if (!near) return;
    const request = new AbortController();
    fetch("/api/israel-jobs/market", { signal: request.signal }).then(r => r.ok ? r.json() : null).then((data: (MarketStats & { sample?: boolean }) | null) => {
      if (request.signal.aborted || !data || !Number.isFinite(Date.parse(data.generatedAt)) || !Number.isFinite(data.totalJobs) || data.totalJobs < 1 || !Array.isArray(data.sectors) || !data.sectors.length) return;
      setStats(data);
    }).catch(() => { /* External benchmark remains available if CARVIO has no data. */ });
    return () => request.abort();
  }, [near]);
  const sample = stats?.sample === true;
  const asOf = stats ? new Intl.DateTimeFormat(he ? "he-IL" : "en-GB", { dateStyle: "medium", timeZone: "Asia/Jerusalem" }).format(new Date(stats.generatedAt)) : null;
  const [r1, in1] = useInView<HTMLElement>(!!stats);
  const [r3, in3] = useInView<HTMLElement>();
  const maxMonths = Math.max(...SEARCH_TIME.map((x) => x.months));
  const pickedSector = stats?.sectors.find((s) => s.id === sectorPick) ?? stats?.sectors[0];
  const picked = SEARCH_TIME.find((x) => x.id === timePick) ?? SEARCH_TIME[0];
  const rawSectors = stats?.sectors ?? [];
  const segs = rawSectors.map((s, i) => ({
    ...s,
    start: rawSectors.slice(0, i).reduce((a, x) => a + x.pct, 0),
    color: PALETTE[i % PALETTE.length],
  }));
  const pickedColor = segs.find((s) => s.id === pickedSector?.id)?.color ?? PALETTE[0];
  return (
    <section ref={section} className="mkt" data-home-section="insights" data-theme={theme} dir={he ? "rtl" : "ltr"} aria-label={he ? "משרות וחיפוש עבודה" : "Jobs and job search"}>
      <header className="mkt-head">
        <p className="mkt-eyebrow">{he ? "מקורות ומתודולוגיה" : "Sources and methodology"}</p>
        <h2>{he ? "שוק העבודה במספרים" : "Job Market Insights"}</h2>
        <p className="mkt-sub">{he ? "גלו מגמות בגיוס ובחיפוש עבודה." : "Explore hiring trends and job search data."}</p>
      </header>

      {stats && (
        <article className="mkt-card" ref={r1} data-seen={in1} data-chart="sectors">
          <h3>{he ? "תחומים במאגר CARVIO" : "Fields in the CARVIO index"}</h3>
          <p className="mkt-note">{he ? `אחוז מהמשרות ש־CARVIO מאנדקס: ${stats.totalJobs.toLocaleString("he-IL")} משרות ב־${stats.companies} חברות, לפי כותרת התפקיד.` : `Share of the jobs CARVIO indexes: ${stats.totalJobs.toLocaleString("en-US")} jobs at ${stats.companies} companies, by job title.`}</p>
          <p className="mkt-note">{sample ? (he ? "מדגם לסביבת הבדיקה · " : "Review sample · ") : null}{he ? "מקור: אינדקס CARVIO · " : "Source: CARVIO index · "}<time dateTime={stats.generatedAt}>{asOf}</time></p>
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
                  <button type="button" aria-pressed={pickedSector?.id === s.id} className={pickedSector?.id === s.id ? "is-on" : ""} data-ux-action="chart_tap_home" onClick={() => setSectorPick(s.id)}>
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

      <div className="mkt-home-actions"><a href={`/israel-jobs?lang=${language}&browse=active`} data-ux-action="active_jobs_insights">{he ? 'למשרות הפעילות עכשיו' : 'Explore available jobs'} <bdi aria-hidden="true">↗</bdi></a></div>
      <details className="mkt-expand" onToggle={e=>{ if(e.currentTarget.open) trackHomeUX('insights_open_home'); }}>
      <summary>{he ? 'לכל תובנות שוק העבודה' : 'See all job market insights'}</summary>
      <article className="mkt-card" ref={r3} data-seen={in3} data-chart="time">
        <h3>{he ? "כמה זמן מובטלים כבר מחפשים עבודה" : "How long unemployed people have been searching"}</h3>
        <p className="mkt-note">{he ? "חציון החודשים של החיפוש עד היום, 2025. זה לא הזמן עד קבלת הצעה." : "Median months searched so far, 2025. This is not the time to an offer."}</p>
        <div className="mkt-race-wrap">
          <div className="mkt-race-num" style={{ color: picked.me ? "#fb7185" : "#2563eb" }}>
            <b>{fmtMonths(picked.months, he)}</b>
            <span>{he ? "חודשים" : "months"} · {he ? picked.he : picked.en}</span>
          </div>
          <ul className="mkt-race">
            {RACE.map((x, i) => (
              <li key={x.id}>
                <button type="button" aria-pressed={timePick === x.id} className={`${timePick === x.id ? "is-on" : ""} ${x.me ? "is-me" : ""}`} data-ux-action="chart_tap_home" onClick={() => setTimePick(x.id)}>
                  <span className="mkt-bar-label">{he ? x.he : x.en}</span>
                  <span className="mkt-track"><i style={{ width: in3 ? `${(x.months / maxMonths) * 100}%` : "0%", transitionDelay: `${i * 140}ms` }} /></span>
                  <b>{fmtMonths(x.months, he)}</b>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <p className="mkt-detail" role="status">{he ? `${picked.he}: ${fmtMonths(picked.months, true)} חודשים.` : `${picked.en}: ${picked.months.toFixed(1)} months.`}</p>
        <p className="mkt-foot">{he ? <>זה משך החיפוש עד כה של מובטלים, לא הזמן עד קבלת הצעה. המקור: נתוני OECD 2025 בדירוג של <a href={SOURCE_URL} target="_blank" rel="noreferrer">Visual Capitalist</a>.</> : <>This is the search time so far of unemployed people, not time to an offer. Source: 2025 OECD data, as ranked by <a href={SOURCE_URL} target="_blank" rel="noreferrer">Visual Capitalist</a>.</>}</p>
      </article>
      </details>
    </section>
  );
}
