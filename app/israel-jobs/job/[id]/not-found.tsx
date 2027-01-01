import Link from 'next/link';
import { SEO_ORIGIN, JOBS_HUB } from '@/lib/israel-jobs-seo';

// A job that has left the pool answers 404 with a page that says so, rather than the generic
// site-wide not-found: the person followed a real link and deserves to know what happened and
// where the rest of the jobs are. Owner decision 2026-01-01: 404, one mechanism, keep the path on.
export default function JobGone() {
  const copy = {
    he: {
      heading: 'המשרה הזאת כבר לא פתוחה',
      body: 'המשרה יצאה מהמאגר שלנו, או שהמעסיק סגר אותה. יש עוד משרות פתוחות במאגר, ואפשר לחפש תפקיד דומה.',
      hub: 'לכל המשרות הפתוחות',
      find: 'חיפוש לפי תפקיד',
    },
    en: {
      heading: 'This job is no longer open',
      body: 'It has left our index, or the employer has closed it. There are other open jobs in the index, and you can search for a similar role.',
      hub: 'See all open jobs',
      find: 'Search by job title',
    },
  } as const;
  const t = copy.he;
  const tEn = copy.en;
  return (
    <main dir="rtl" className="mx-auto max-w-2xl px-4 py-16">
      <h1 className="text-2xl font-black text-[#134e4a]" data-job-gone>{t.heading}</h1>
      <p className="mt-2 text-sm leading-6 text-[#526b63]">{t.body}</p>
      <p className="mt-2 text-sm leading-6 text-[#526b63]" lang="en" dir="ltr">{tEn.heading}. {tEn.body}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link className="inline-flex min-h-11 items-center rounded-xl bg-[#0f766e] px-4 text-sm font-bold text-white" href={JOBS_HUB} data-job-gone-hub>{t.hub}</Link>
        <Link className="inline-flex min-h-11 items-center rounded-xl border border-[#99f6e4] px-4 text-sm font-bold text-[#0f766e]" href="/find" data-job-gone-find>{t.find}</Link>
      </div>
      <p className="mt-6 text-xs text-[#526b63]"><bdi dir="ltr">{SEO_ORIGIN}</bdi></p>
    </main>
  );
}
