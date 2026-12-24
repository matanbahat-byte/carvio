import { directoryProfessions, JOBS_HUB, jobsUrl, type SeoLanguage } from '@/lib/israel-jobs-seo';

export function ProfessionDirectory({ language, featured = false }: { language: SeoLanguage; featured?: boolean }) {
  const he = language === 'he';
  const heading = he ? 'משרות לפי תחום' : 'Browse jobs by profession';
  return <nav aria-label={heading} className="mx-auto my-4 w-full max-w-5xl rounded-2xl border border-[#b9e5dc] bg-white px-4 py-3 text-start text-[#134e4a]" lang={language} dir={he ? 'rtl' : 'ltr'} data-profession-directory={featured ? 'featured' : 'all'}>
    <div className="flex flex-wrap items-center justify-between gap-x-3">
      <h2 className="text-base font-extrabold">{heading}</h2>
      {featured && <a className="inline-flex min-h-11 items-center text-sm font-bold underline underline-offset-4" href={`${jobsUrl(JOBS_HUB, language)}#professions`}>{he ? 'לכל התחומים' : 'All professions'}</a>}
    </div>
    <ul className="mt-1 flex flex-wrap gap-x-2 gap-y-1">{directoryProfessions(featured).map(p => <li key={p.slug}><a className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold underline decoration-[#78a49a] underline-offset-4 hover:bg-teal-50" href={jobsUrl(`${JOBS_HUB}/${p.slug}`, language)}>{he ? p.he : p.en}</a></li>)}</ul>
  </nav>;
}
