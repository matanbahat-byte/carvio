"use client";
import { createElement, useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { emitProductEvent } from "../lib/product-analytics.ts";

// Above-fold hero entry to the public Israel jobs index, as an explicit
// direct-employer alternative to the /find external-source search. Counts come
// from the read-only market API; on failure the link still works without them.
type Stats = { totalJobs: number; companies: number };

export function HomeIndexHeroLink({ language }: { language: "he" | "en" }) {
  const he = language === "he";
  const [stats, setStats] = useState<Stats | null>(null);
  useEffect(() => {
    fetch("/api/israel-jobs/market")
      .then((r) => r.json())
      .then((s) => setStats({ totalJobs: s.totalJobs, companies: s.companies }))
      .catch(() => setStats(null));
  }, []);
  const text = stats
    ? he
      ? `משרות ישירות ממעסיקים: ${stats.totalJobs.toLocaleString("he-IL")} משרות פתוחות מאתרי הקריירה של חברות בישראל`
      : `Direct from employers: ${stats.totalJobs.toLocaleString("en-US")} open jobs from Israeli company career sites`
    : he
      ? "משרות ישירות ממעסיקים: המשרות הפתוחות מאתרי הקריירה של חברות בישראל"
      : "Direct from employers: open jobs from Israeli company career sites";
  return createElement(
    "p",
    { className: "welcome-index-entry mt-2 text-sm" },
    createElement(
      "a",
      {
        href: `/israel-jobs?lang=${language}`,
        onClick: () => emitProductEvent("landing_cta_clicked", { method: "jobs_index_hero" }),
        className:
          "inline-flex items-center gap-1.5 font-bold text-[#0f766e] underline decoration-teal-300 underline-offset-4 transition hover:text-[#115e59]",
      },
      text,
      createElement(ArrowUpRight, { className: "h-4 w-4 shrink-0", "aria-hidden": true }),
    ),
  );
}
