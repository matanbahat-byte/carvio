import type { MetadataRoute } from "next";
import { ISRAEL_PROFESSIONS } from "@/lib/israel-job-professions";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://carvio-pi.vercel.app";
  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/find`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/israel-jobs`, changeFrequency: "daily", priority: 0.8 },
    ...ISRAEL_PROFESSIONS.map(p => ({ url: `${base}/israel-jobs/${p.slug}`, changeFrequency: "daily" as const, priority: 0.7, alternates: { languages: { he: `${base}/israel-jobs/${p.slug}`, en: `${base}/israel-jobs/${p.slug}?lang=en` } } })),
    { url: `${base}/privacy`, changeFrequency: "monthly", priority: 0.3 },
  ];
}
