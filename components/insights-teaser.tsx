"use client";
import { BarChart3, ArrowUpRight } from "lucide-react";

type Row = { label: string; value: number };
export function InsightsTeaser({ language, data, onOpen, compact = false }: { language: "he" | "en"; data: Row[]; onOpen: () => void; compact?: boolean }) {
  const he = language === "he";
  const real = data.some((row) => row.value > 0);
  const rows = real ? data : [
    { label: he ? "הוגשו" : "Applied", value: 3 },
    { label: he ? "בראיון" : "Interview", value: 2 },
    { label: he ? "הצעה" : "Offer", value: 1 },
  ];
  const max = Math.max(1, ...rows.map((row) => row.value));
  if (compact) return <button className="insights-teaser-strip" onClick={onOpen} type="button"><BarChart3 className="h-5 w-5" /><span><strong>{he ? "תובנות החיפוש" : "Search insights"}</strong><small>{he ? "ראו איפה החיפוש שלכם עומד ומה כדאי לעשות הבא" : "See where your search stands and what to do next"}</small></span><ArrowUpRight className="h-4 w-4" /></button>;
  return <section className="insights-teaser" aria-label={he ? "תובנות החיפוש" : "Search insights"}>
    <div className="insights-teaser-copy">
      <p className="insights-teaser-eyebrow"><BarChart3 className="h-4 w-4" />{he ? "תובנות החיפוש" : "Search insights"}</p>
      <h2>{he ? "איפה החיפוש שלכם עומד?" : "Where does your search stand?"}</h2>
      <p>{he ? "ראו בכמה שלבים כל הגשה נמצאת, כמה הגיעו לראיון, ומה הצעד הבא שכדאי לעשות." : "See which stage each application is in, how many reached interview, and the next move worth making."}</p>
    </div>
    <div className="insights-teaser-chart" aria-hidden="true">
      {rows.map((row, index) => <div key={row.label}><span>{row.label}</span><i style={{ width: `${Math.max(12, row.value / max * 100)}%`, background: ["#38bdf8", "#0f766e", "#34d399"][index % 3] }} /><b>{row.value}</b></div>)}
      {!real && <em>{he ? "דוגמה · הנתונים שלכם יופיעו כאן" : "Sample · your data will appear here"}</em>}
    </div>
    <button className="primary-button" onClick={onOpen} type="button">{he ? "לצפייה בתובנות" : "Open insights"}<ArrowUpRight className="h-4 w-4" /></button>
  </section>;
}
