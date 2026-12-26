import type { MetadataRoute } from "next";
import { JOBS_HUB, jobsAlternates } from "@/lib/israel-jobs-seo";
import { ISRAEL_PROFESSIONS } from "@/lib/israel-job-professions";

export default function sitemap(): MetadataRoute.Sitemap {

  const localized = (path: string, changeFrequency: 'weekly' | 'daily' | 'monthly', priority: number): MetadataRoute.Sitemap => {
    const { languages } = jobsAlternates(path, 'he');
    return [languages.he, languages.en].map(url => ({ url, alternates: { languages }, changeFrequency, priority }));
  };
  return [
    ...localized("/", "weekly", 1),
    ...localized("/find", "weekly", 0.8),
    ...localized(JOBS_HUB, "daily", 0.8),
    ...ISRAEL_PROFESSIONS.flatMap(p => localized(`${JOBS_HUB}/${p.slug}`, "daily", 0.7)),
    ...localized("/privacy", "monthly", 0.3),
  ];
}
