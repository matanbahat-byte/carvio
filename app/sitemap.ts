import type { MetadataRoute } from "next";
import { SEO_ORIGIN, JOBS_HUB, jobsAlternates } from "@/lib/israel-jobs-seo";
import { ISRAEL_PROFESSIONS } from "@/lib/israel-job-professions";
import { SEO_CITY_PAGES, cityPagePath } from "@/lib/seo-city-paths";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = SEO_ORIGIN;
  const localized = (path: string, changeFrequency: 'weekly' | 'daily', priority: number): MetadataRoute.Sitemap => {
    const { languages } = jobsAlternates(path, 'he');
    return Object.values(languages).map(url => ({ url, alternates: { languages }, changeFrequency, priority }));
  };
  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    ...localized("/find", "weekly", 0.8),
    ...localized(JOBS_HUB, "daily", 0.8),
    ...ISRAEL_PROFESSIONS.flatMap(p => localized(`${JOBS_HUB}/${p.slug}`, "daily", 0.7)),
    ...SEO_CITY_PAGES.flatMap(page => localized(cityPagePath(page), "daily", 0.6)),
    { url: `${base}/privacy`, changeFrequency: "monthly", priority: 0.3 },
  ];
}
