"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { FOLLOW_KEY, readFollowed } from "@/components/follow-company";
import { openTotalFromApi, cappedNote } from "@/lib/career-today-view";

type Job = { id: string; title: string; company: string; location: string; postedAt: string | null; firstSeenAt?: string | null; isNew: boolean };
const VISIT_KEY = "carvio.followed-last-visit.v1";
export function FollowingJobs({ language }: { language: "he" | "en" }) {
  const he = language === "he";
  const [state, setState] = useState<{ companies: string[]; jobs: Job[]; ready: boolean; openTotal: number }>({ companies: [], jobs: [], ready: false, openTotal: 0 });
  useEffect(() => {
    const companies = readFollowed();
    if (!companies.length) { Promise.resolve().then(() => setState({ companies, jobs: [], ready: true, openTotal: 0 })); return; }
    const since = localStorage.getItem(VISIT_KEY) || "";
    const q = new URLSearchParams(); companies.forEach(c => q.append("c", c)); if (since) q.set("since", since);
    fetch("/api/israel-jobs/following?" + q, { cache: "no-store" }).then(r => r.json()).then(d => { const jobs = d.jobs || []; setState({ companies, jobs, ready: true, openTotal: openTotalFromApi(d.byCompany, jobs.length) }); try { localStorage.setItem(VISIT_KEY, new Date().toISOString()); } catch {} }).catch(() => setState({ companies, jobs: [], ready: true, openTotal: 0 }));
  }, []);
  const unfollow = (c: string) => { const next = readFollowed().filter(x => x !== c); try { localStorage.setItem(FOLLOW_KEY, JSON.stringify(next)); } catch {} setState(s => ({ ...s, companies: next, jobs: s.jobs.filter(j => j.company !== c) })); };
  if (!state.ready) return <p role="status" className="text-sm text-[#526b63]">{he ? "טוען…" : "Loading…"}</p>;
  if (!state.companies.length) return <p role="status" className="rounded-2xl bg-white p-4 text-sm">{he ? "עוד לא עוקבים אחרי חברות. לחצו על \"מעקב אחרי החברה\" ליד משרה." : "You are not following any company yet. Tap \"Follow company\" on a job."} <Link className="font-bold text-[#0f766e]" href={`/israel-jobs?lang=${language}`}>{he ? "לחיפוש משרות" : "Find jobs"}</Link></p>;
  const fresh = state.jobs.filter(j => j.isNew);
  return <div className="space-y-4">
    <div className="flex flex-wrap gap-2">{state.companies.map(c => <button key={c} type="button" onClick={() => unfollow(c)} className="rounded-full border border-[#99f6e4] bg-white px-3 py-2 text-xs font-bold text-[#0f766e]">{c} ✕</button>)}</div>
    <p role="status" className="text-sm font-bold text-[#0f766e]">{he ? `${fresh.length} משרות חדשות מאז הביקור האחרון, ${state.openTotal} פתוחות בחברות שבמעקב` : `${fresh.length} new since your last visit, ${state.openTotal} open at followed companies`}{cappedNote(state.jobs.length, state.openTotal, he) ? ` (${cappedNote(state.jobs.length, state.openTotal, he)})` : ""}</p>
    <ul className="grid gap-3">{state.jobs.map(j => <li key={j.id} className="rounded-2xl border border-[#ccfbf1] bg-white p-4"><h2 className="font-black"><bdi>{j.title}</bdi>{j.isNew && <span className="ms-2 rounded-full bg-[#0f766e] px-2 py-0.5 text-xs text-white">{he ? "חדש" : "New"}</span>}</h2><p className="text-sm text-[#526b63]">{j.company} · <bdi>{j.location}</bdi></p>
      <form action="/api/israel-jobs/open" method="POST" className="mt-2"><input type="hidden" name="id" value={j.id} /><input type="hidden" name="q" value="" /><input type="hidden" name="city" value="" /><input type="hidden" name="lang" value={language} /><button type="submit" className="min-h-11 rounded-xl bg-[#0f766e] px-4 text-sm font-extrabold text-white">{he ? "פתיחה באתר החברה" : "Open at the employer"}</button></form></li>)}</ul>
  </div>;
}
