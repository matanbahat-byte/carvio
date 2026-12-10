"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { readFollowed } from "@/components/follow-company";
import { summarizeFresh, freshContextLine, moreLinkText, shouldMarkVisit, openTotalFromApi } from "@/lib/career-today-view";

type Job = { id: string; title: string; company: string; location: string; isNew: boolean };
type App = { id: string; company: string; role: string; status: string; nextStep: string; nextStepDue: string };
const CLOSED = ["Accepted", "Rejected", "Withdrawn"];
const VISIT_KEY = "carvio.followed-last-visit.v1";
function readApps(): App[] {
  try { const v = JSON.parse(localStorage.getItem("carvio.applications.v1") || "[]"); return Array.isArray(v) ? v.filter((a) => a && typeof a.company === "string" && !CLOSED.includes(a.status)) : []; } catch { return []; }
}
export function CareerToday({ language, today }: { language: "he" | "en"; today: string }) {
  const he = language === "he";
  const [s, setS] = useState<{ ready: boolean; apps: App[]; companies: string[]; jobs: Job[]; visited: string | null; openTotal: number }>({ ready: false, apps: [], companies: [], jobs: [], visited: null, openTotal: 0 });
  useEffect(() => {
    const apps = readApps(); const companies = readFollowed();
    if (!companies.length) { Promise.resolve().then(() => setS({ ready: true, apps, companies, jobs: [], visited: null, openTotal: 0 })); return; }
    const q = new URLSearchParams(); companies.forEach((c) => q.append("c", c));
    const since = localStorage.getItem(VISIT_KEY); if (since) q.set("since", since);
    fetch("/api/israel-jobs/following?" + q, { cache: "no-store" }).then((r) => r.json()).then((d) => {
      const jobs: Job[] = d.jobs || [];
      const openTotal = openTotalFromApi(d.byCompany, jobs.length);
      setS({ ready: true, apps, companies, jobs, visited: since, openTotal });
      // Count the visit only after the fresh list loaded and only when every new job
      // was listed, so a refresh never hides a listing the visitor did not see.
      if (shouldMarkVisit(summarizeFresh(jobs))) { try { localStorage.setItem(VISIT_KEY, new Date().toISOString()); } catch {} }
    }).catch(() => setS({ ready: true, apps, companies, jobs: [], visited: since, openTotal: 0 }));
  }, []);
  if (!s.ready) return <p role="status" className="text-sm text-[#526b63]">{he ? "טוען…" : "Loading…"}</p>;
  const due = s.apps.filter((a) => a.nextStep && a.nextStepDue && a.nextStepDue <= today).sort((a, b) => a.nextStepDue.localeCompare(b.nextStepDue));
  const later = s.apps.filter((a) => a.nextStep && a.nextStepDue && a.nextStepDue > today).sort((a, b) => a.nextStepDue.localeCompare(b.nextStepDue)).slice(0, 3);
  const summary = summarizeFresh(s.jobs, 5, s.openTotal);
  const fresh = s.jobs.filter((j) => j.isNew).slice(0, summary.shown);
  const card = "rounded-2xl border border-[#ccfbf1] bg-white p-4 shadow-sm";
  const btn = "inline-flex min-h-11 items-center rounded-xl bg-[#0f766e] px-4 text-sm font-extrabold text-white";
  const first = due[0]
    ? { text: he ? `השלימו: ${due[0].nextStep} (${due[0].company})` : `Do this: ${due[0].nextStep} (${due[0].company})`, href: `/?lang=${language}#applications` }
    : fresh[0]
      ? { text: he ? `בדקו משרה חדשה: ${fresh[0].title} ב${fresh[0].company}` : `Look at a new job: ${fresh[0].title} at ${fresh[0].company}`, href: `/israel-jobs/following?lang=${language}` }
      : { text: he ? "מצאו משרה אחת להגיש אליה היום" : "Find one job to apply to today", href: `/israel-jobs?lang=${language}&since=7d` };
  return <div className="space-y-4">
    <section className={`${card} border-[#0f766e]`} aria-label={he ? "הצעד להיום" : "Your one step today"}><p className="text-xs font-bold text-[#0f766e]">{he ? "הצעד להיום" : "Your step today"}</p><p className="mt-1 text-lg font-black"><bdi>{first.text}</bdi></p><Link href={first.href} className={`${btn} mt-3`}>{he ? "קדימה" : "Go"}</Link></section>
    <section className={card}><h2 className="font-black">{he ? "צעדים שמגיעים להיום" : "Steps due"} ({due.length})</h2>
      {due.length ? <ul className="mt-2 grid gap-2">{due.map((a) => <li key={a.id} className="rounded-xl bg-[#f0fdfa] px-3 py-2 text-sm"><b><bdi>{a.nextStep}</bdi></b><br /><span className="text-[#526b63]"><bdi>{a.role}</bdi> · {a.company} · {a.nextStepDue}</span></li>)}</ul> : <p className="mt-1 text-sm text-[#526b63]">{he ? "אין צעדים שמחכים. אפשר להוסיף צעד הבא בלוח ההגשות." : "Nothing is waiting. Add a next step on your application board."}</p>}
      {later.length > 0 && <p className="mt-2 text-xs text-[#526b63]">{he ? "בקרוב: " : "Coming up: "}{later.map((a) => `${a.nextStepDue} ${a.company}`).join(" · ")}</p>}</section>
    <section className={card}><h2 className="font-black">{he ? "חדש בחברות שבמעקב" : "New at followed companies"} ({summary.totalNew})</h2>
      {s.companies.length === 0 ? <p className="mt-1 text-sm text-[#526b63]">{he ? "עוד לא עוקבים אחרי חברות." : "You are not following any company yet."} <Link className="font-bold text-[#0f766e]" href={`/israel-jobs?lang=${language}`}>{he ? "בחרו חברות" : "Pick companies"}</Link></p>
        : <>
          <p className="mt-1 text-xs text-[#526b63]">{freshContextLine(summary, s.visited, he)}</p>
          {fresh.length ? <ul className="mt-2 grid gap-2">{fresh.map((j) => <li key={j.id} className="rounded-xl bg-[#f0fdfa] px-3 py-2 text-sm"><b><bdi>{j.title}</bdi></b><br /><span className="text-[#526b63]">{j.company} · <bdi>{j.location}</bdi></span></li>)}</ul> : <p className="mt-1 text-sm text-[#526b63]">{he ? "אין משרות חדשות מאז הביקור האחרון." : "No new jobs since your last visit."}</p>}
        </>}
      {summary.moreCount > 0 && <Link href={`/israel-jobs/following?lang=${language}`} className="mt-2 inline-flex min-h-11 items-center text-sm font-bold text-[#0f766e]">{moreLinkText(summary.moreCount, he)}</Link>}
      <Link href={`/israel-jobs/following?lang=${language}`} className="mt-3 inline-flex min-h-11 items-center text-sm font-bold text-[#0f766e]">{he ? "כל המשרות בחברות שבמעקב" : "All jobs at followed companies"}</Link></section>
    <Link href={`/?workspace=1&view=insights&lang=${language}`} className="insights-teaser-strip"><span><strong>{he ? "תובנות החיפוש" : "Search insights"}</strong><small>{he ? "ראו איפה החיפוש שלכם עומד ומה כדאי לעשות הבא" : "See where your search stands and what to do next"}</small></span></Link>
    <section className={card}><h2 className="font-black">{he ? "המסע שלכם" : "Your journey"}</h2><div className="mt-2 grid gap-2 sm:grid-cols-3">
      <Link href={`/israel-jobs?lang=${language}&since=7d`} className={btn}>{he ? "1. למצוא משרה" : "1. Find a job"}</Link>
      <Link href={`/?lang=${language}#applications`} className={btn}>{he ? "2. להגיש ולעקוב" : "2. Apply and track"}</Link>
      <Link href={`/?lang=${language}#applications`} className={btn}>{he ? "3. להתכונן לראיון" : "3. Prepare"}</Link></div></section>
  </div>;
}
