"use client";
import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { emitProductEvent } from "@/lib/product-analytics";

// Home landing entry to the public Israel jobs index and the daily "my career today" page.
// Counts come from the read-only market API (the committed jobs index); on failure the card still links out.
type Stats = { totalJobs: number; companies: number; generatedAt: string };

const POPULAR = [
  { slug: "software-engineer", he: "פיתוח תוכנה", en: "Software" },
  { slug: "product-manager", he: "מוצר", en: "Product" },
  { slug: "data-analyst", he: "דאטה", en: "Data" },
  { slug: "marketing-manager", he: "שיווק", en: "Marketing" },
] as const;

export function HomeJobsIndexCard({ language }: { language: "he" | "en" }) {
  const he = language === "he";
  const [stats, setStats] = useState<Stats | null>(null);
  useEffect(() => { fetch("/api/israel-jobs/market").then((r) => r.json()).then((s) => setStats({ totalJobs: s.totalJobs, companies: s.companies, generatedAt: s.generatedAt })).catch(() => setStats(null)); }, []);
  const countLine = stats
    ? he
      ? `${stats.totalJobs.toLocaleString("he-IL")} משרות פתוחות מ-${stats.companies.toLocaleString("he-IL")} חברות, ישירות מאתרי הקריירה שלהן.`
      : `${stats.totalJobs.toLocaleString("en-US")} open jobs from ${stats.companies.toLocaleString("en-US")} companies, straight from their career pages.`
    : he ? "משרות פתוחות בישראל, ישירות מאתרי הקריירה של החברות." : "Open jobs in Israel, straight from company career pages.";
  return (
    <section aria-labelledby="home-jobs-index-title" className="my-4 rounded-2xl border border-teal-200 bg-[#f0fdfa] p-4 text-[#134e4a]">
      <h2 id="home-jobs-index-title" className="text-base font-black">{he ? "משרות פתוחות עכשיו בישראל" : "Open jobs in Israel right now"}</h2>
      <p className="mt-1 text-sm">{countLine} {he ? "חינם, בלי הרשמה." : "Free, no sign-up."}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <a
          href={`/israel-jobs?lang=${language}`}
          onClick={() => emitProductEvent("landing_cta_clicked", { method: "jobs_index" })}
          className="inline-flex min-h-11 items-center gap-1 rounded-xl bg-[#0f766e] px-4 text-sm font-extrabold text-white"
        >
          {he ? "לכל המשרות" : "Browse all jobs"}
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </a>
        {POPULAR.map((p) => (
          <a key={p.slug} href={`/israel-jobs/${p.slug}?lang=${language}`} onClick={() => emitProductEvent("landing_cta_clicked", { method: "jobs_index_profession", slug: p.slug })} className="rounded-full border border-teal-200 bg-white px-3 py-2 text-xs font-bold text-[#0f766e]">
            {he ? p.he : p.en}
          </a>
        ))}
      </div>
      <p className="mt-3 text-sm">
        <a href={`/career-today?lang=${language}`} onClick={() => emitProductEvent("landing_cta_clicked", { method: "career_today" })} className="font-bold text-[#0f766e] underline underline-offset-2">
          {he ? "מה לעשות היום בחיפוש? לעמוד היומי שלי" : "What to do today? My daily page"}
        </a>
      </p>
    </section>
  );
}
