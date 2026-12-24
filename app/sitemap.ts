import type { MetadataRoute } from "next";
import { SEO_ORIGIN, JOBS_HUB, jobsAlternates } from "@/lib/israel-jobs-seo";
import { ISRAEL_PROFESSIONS } from "@/lib/israel-job-professions";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = SEO_ORIGIN;
  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/find`, alternates: { languages: jobsAlternates("/find", "he").languages }, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}${JOBS_HUB}`, alternates: { languages: jobsAlternates(JOBS_HUB, "he").languages }, changeFrequency: "daily", priority: 0.8 },
    ...ISRAEL_PROFESSIONS.map(p => ({ url: `${base}/israel-jobs/${p.slug}`, changeFrequency: "daily" as const, priority: 0.7, alternates: { languages: jobsAlternates(`${JOBS_HUB}/${p.slug}`, "he").languages } })),
    { url: `${base}/privacy`, changeFrequency: "monthly", priority: 0.3 },
  ];
}
