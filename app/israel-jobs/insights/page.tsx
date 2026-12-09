import Link from 'next/link';
import type { Metadata } from 'next';
import { israelJobsIndex } from '@/lib/israel-jobs-data';
import { searchIsraelJobs, jobFreshAt } from '@/lib/israel-jobs-index';
import { ISRAEL_PROFESSIONS } from '@/lib/israel-job-professions';

export const metadata: Metadata = { title: 'Israel job market snapshot | CARVIO', description: 'Open jobs by field, company and city, from employer career pages in Israel.' };
const langOf = (v: string | string[] | undefined) => (v === 'en' ? 'en' : 'he');
const CITIES: { he: string; en: string; match: string }[] = [
  { he: 'תל אביב', en: 'Tel Aviv', match: 'tel aviv' }, { he: 'הרצליה', en: 'Herzliya', match: 'herzliya' }, { he: 'רעננה', en: 'Raanana', match: 'ra\'anana' },
  { he: 'פתח תקווה', en: 'Petah Tikva', match: 'petah' }, { he: 'חיפה', en: 'Haifa', match: 'haifa' }, { he: 'ירושלים', en: 'Jerusalem', match: 'jerusalem' }, { he: 'באר שבע', en: 'Beer Sheva', match: 'beer' },
];

function Bars({ rows, he }: { rows: { label: string; value: number; href?: string }[]; he: boolean }) {
  const max = Math.max(1, ...rows.map(r => r.value));
  return <ul className="grid gap-2">{rows.map(r => <li key={r.label} className="grid gap-1">
    <div className="flex items-baseline justify-between gap-3 text-sm"><span className="font-bold">{r.href ? <Link href={r.href} className="text-[#0f766e] underline-offset-2 hover:underline"><bdi>{r.label}</bdi></Link> : <bdi>{r.label}</bdi>}</span><span className="text-[#526b63]">{r.value.toLocaleString(he ? 'he-IL' : 'en-US')}</span></div>
    <div className="h-2 rounded-full bg-[#e6f7f3]"><div className="h-2 rounded-full bg-[#14b8a6]" style={{ width: `${Math.max(4, Math.round((r.value / max) * 100))}%` }} /></div>
  </li>)}</ul>;
}

export default async function IsraelJobsInsights({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const language = langOf((await searchParams).lang); const he = language === 'he';
  const t = (a: string, b: string) => (he ? a : b);
  const jobs = israelJobsIndex.jobs;
  const generated = Date.parse(israelJobsIndex.generatedAt);
  const weekAgo = generated - 7 * 86400000;
  const fresh = jobs.filter(j => jobFreshAt(j) >= weekAgo).length;
  const byCompany = new Map<string, number>();
  for (const j of jobs) byCompany.set(j.company, (byCompany.get(j.company) || 0) + 1);
  const topCompanies = [...byCompany.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 10).map(([label, value]) => ({ label, value }));
  const fields = ISRAEL_PROFESSIONS.map(p => ({ label: he ? p.he : p.en, value: searchIsraelJobs(israelJobsIndex, { role: p.role, limit: 1, exact: true }).total, href: `/israel-jobs/${p.slug}?lang=${language}` })).filter(r => r.value > 0).sort((a, b) => b.value - a.value);
  const cities = CITIES.map(c => ({ label: he ? c.he : c.en, value: jobs.filter(j => j.location.toLowerCase().includes(c.match)).length })).filter(r => r.value > 0).sort((a, b) => b.value - a.value);
  const updated = new Date(israelJobsIndex.generatedAt).toLocaleDateString(he ? 'he-IL' : 'en-GB', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'long' });
  const card = 'rounded-2xl border border-[#ccfbf1] bg-white p-4 shadow-sm sm:p-5';
  return <main lang={language} dir={he ? 'rtl' : 'ltr'} className="min-h-screen bg-[#f0faf7] px-4 py-6 text-[#18223c] sm:px-8">
    <div className="mx-auto max-w-3xl space-y-4">
      <nav className="text-sm font-bold text-[#0f766e]"><Link href={`/israel-jobs?lang=${language}`}>CARVIO · {t('כל המשרות', 'All jobs')}</Link></nav>
      <header><h1 className="text-3xl font-black">{t('תמונת שוק העבודה בישראל', 'Israel job market snapshot')}</h1>
        <p className="mt-2 text-[#526b63]">{t(`מבוסס על ${jobs.length.toLocaleString('he-IL')} משרות פתוחות מ־${israelJobsIndex.companyCount} חברות. עודכן ${updated}.`, `Based on ${jobs.length.toLocaleString('en-US')} open jobs at ${israelJobsIndex.companyCount} companies. Updated ${updated}.`)}</p></header>
      <section className="grid grid-cols-2 gap-3"><div className={card}><strong className="block text-3xl font-black text-[#0f766e]">{jobs.length.toLocaleString(he ? 'he-IL' : 'en-US')}</strong><span className="text-sm text-[#526b63]">{t('משרות פתוחות', 'open jobs')}</span></div>
        <div className={card}><strong className="block text-3xl font-black text-[#0f766e]">{fresh.toLocaleString(he ? 'he-IL' : 'en-US')}</strong><span className="text-sm text-[#526b63]">{t('פורסמו או נראו ב־7 ימים', 'posted or seen in 7 days')}</span></div></section>
      <section className={card}><h2 className="mb-3 font-black">{t('משרות לפי תחום', 'Jobs by field')}</h2><Bars rows={fields} he={he} /></section>
      <section className={card}><h2 className="mb-3 font-black">{t('החברות עם הכי הרבה משרות', 'Companies with the most open jobs')}</h2><Bars rows={topCompanies} he={he} /></section>
      <section className={card}><h2 className="mb-3 font-black">{t('משרות לפי עיר', 'Jobs by city')}</h2><Bars rows={cities} he={he} /></section>
      <p className="text-xs text-[#526b63]">{t('הנתונים נאספים מדפי הקריירה הציבוריים של החברות בלבד. תחומים נספרים לפי התאמת כותרת המשרה, ולכן משרה יכולה להופיע ביותר מתחום אחד.', 'Data comes only from public company career pages. Fields are counted by job-title match, so one job can count in more than one field.')}</p>
    </div>
  </main>;
}
