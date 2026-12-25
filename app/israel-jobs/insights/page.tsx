import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { publicIsraelJobsIndex as israelJobsIndex } from '@/lib/israel-jobs-data';
import { searchIsraelJobs } from '@/lib/israel-jobs-index';
import { employerKey, intakeJobs } from '@/lib/public-job-inventory';
import { ISRAEL_PROFESSIONS } from '@/lib/israel-job-professions';

// Hidden for now: the route returns 404 unless NEXT_PUBLIC_SHOW_MARKET_SNAPSHOT=1 is set at build time. Code kept so it can be turned on later.
export const metadata: Metadata = { title: 'Israel job market snapshot | CARVIO', description: 'Open jobs by field, company and city, from employer career pages in Israel.', robots: { index: false, follow: false } };
const langOf = (v: string | string[] | undefined) => (v === 'en' ? 'en' : 'he');
const CITIES: { he: string; en: string; match: string }[] = [
  { he: 'תל אביב', en: 'Tel Aviv', match: 'tel aviv' }, { he: 'הרצליה', en: 'Herzliya', match: 'herzliya' }, { he: 'רעננה', en: 'Raanana', match: 'ra\'anana' },
  { he: 'פתח תקווה', en: 'Petah Tikva', match: 'petah' }, { he: 'חיפה', en: 'Haifa', match: 'haifa' }, { he: 'ירושלים', en: 'Jerusalem', match: 'jerusalem' }, { he: 'באר שבע', en: 'Beer Sheva', match: 'beer' },
];

const pct = (n: number, d: number, he: boolean) => (d ? (n / d) * 100 : 0).toLocaleString(he ? 'he-IL' : 'en-US', { maximumFractionDigits: n / d < 0.1 ? 1 : 0 }) + '%';

function Shares({ rows, total, he }: { rows: { label: string; value: number; href?: string }[]; total: number; he: boolean }) {
  const max = Math.max(1, ...rows.map(r => r.value));
  return <ul className="grid gap-2.5">{rows.map(r => <li key={r.label} className="grid gap-1">
    <div className="flex items-baseline justify-between gap-3 text-sm"><span className="font-bold">{r.href ? <Link href={r.href} className="text-[#0f766e] underline-offset-2 hover:underline"><bdi>{r.label}</bdi></Link> : <bdi>{r.label}</bdi>}</span><span><strong className="text-base">{pct(r.value, total, he)}</strong></span></div>
    <div className="h-2 rounded-full bg-[#e6f7f3]"><div className="h-2 rounded-full bg-[#14b8a6]" style={{ width: `${Math.max(3, Math.round((r.value / max) * 100))}%` }} /></div>
  </li>)}</ul>;
}

export default async function IsraelJobsInsights({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (process.env.NEXT_PUBLIC_SHOW_MARKET_SNAPSHOT !== '1') notFound();
  const language = langOf((await searchParams).lang); const he = language === 'he';
  const t = (a: string, b: string) => (he ? a : b);
  const jobs = israelJobsIndex.jobs;
  const generated = Date.parse(israelJobsIndex.generatedAt);
  if (!jobs.length || !Number.isFinite(generated)) return <main lang={language} dir={he ? "rtl" : "ltr"} className="p-6"><p role="status">{t("נתוני המאגר אינם זמינים כרגע.", "Inventory data is not available right now.")}</p><Link href={`/israel-jobs?lang=${language}`}>{t("חיפוש משרות", "Search jobs")}</Link></main>;
  const weekAgo = generated - 7 * 86400000;
  const fresh = intakeJobs(israelJobsIndex).complete ? jobs.filter(j => Date.parse(j.firstSeenAt || '') >= weekAgo).length : null;
  const byCompany = new Map<string, { label: string; count: number }>();
  for (const j of jobs) { const key = employerKey(j.company); const current = byCompany.get(key); byCompany.set(key,{label: current?.label || j.company, count: (current?.count || 0) + 1}); }
  const topCompaniesAll = [...byCompany.values()].map(({label,count}) => [label,count] as const).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const topCompanies = topCompaniesAll.slice(0, 10).map(([label, value]) => ({ label, value }));
  const topCompaniesJobs = topCompanies.reduce((n, r) => n + r.value, 0);
  const matchedIds = new Set<string>();
  const fields = ISRAEL_PROFESSIONS.map(p => { const r = searchIsraelJobs(israelJobsIndex, { role: p.role, limit: 5000, exact: true }); for (const j of r.jobs) matchedIds.add(j.id); return { label: he ? p.he : p.en, value: r.total, href: `/israel-jobs/${p.slug}?lang=${language}` }; }).filter(r => r.value > 0).sort((a, b) => b.value - a.value);
  const cityRows = CITIES.map(c => ({ label: he ? c.he : c.en, value: jobs.filter(j => j.location.toLowerCase().includes(c.match)).length })).filter(r => r.value > 0).sort((a, b) => b.value - a.value);
  const cityJobs = jobs.filter(j => CITIES.some(c => j.location.toLowerCase().includes(c.match))).length;
  const cities = [...cityRows, { label: t('ערים אחרות או לא מצוין', 'Other or unspecified'), value: jobs.length - cityJobs }];
  const updated = new Date(israelJobsIndex.generatedAt).toLocaleDateString(he ? 'he-IL' : 'en-GB', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'long' });
  const card = 'rounded-2xl border border-[#ccfbf1] bg-white p-4 shadow-sm sm:p-5';
  return <main lang={language} dir={he ? 'rtl' : 'ltr'} className="min-h-screen bg-[#f0faf7] px-4 py-6 text-[#18223c] sm:px-8">
    <div className="mx-auto max-w-3xl space-y-4">
      <nav className="text-sm font-bold text-[#0f766e]"><Link href={`/israel-jobs?lang=${language}`}>CARVIO · {t('כל המשרות', 'All jobs')}</Link></nav>
      <header><h1 className="text-3xl font-black">{t('תמונת שוק העבודה בישראל', 'Israel job market snapshot')}</h1>
        <p className="mt-2 text-[#526b63]">{t(`מבוסס על ${jobs.length.toLocaleString('he-IL')} משרות פתוחות מ־${israelJobsIndex.companyCount} חברות. עודכן ${updated}.`, `Based on ${jobs.length.toLocaleString('en-US')} open jobs at ${israelJobsIndex.companyCount} companies. Updated ${updated}.`)}</p></header>
      <section className={card}><p className="text-sm text-[#526b63]">{t('במבט אחד', 'At a glance')}</p>
        <p className="mt-1 text-lg font-black leading-snug">{t(`${fresh === null ? "" : `${pct(fresh, jobs.length, he)} מהמשרות נוספו למאגר בשבוע שלפני הסריקה. `}${pct(topCompaniesJobs, jobs.length, he)} מהן אצל 10 חברות בלבד. ${pct(cities.find(c => c.label === 'תל אביב' || c.label === 'Tel Aviv')?.value || 0, jobs.length, he)} בתל אביב.`, `${fresh === null ? "" : `${pct(fresh, jobs.length, he)} were added in the 7 days before the scan. `}${pct(topCompaniesJobs, jobs.length, he)} sit at just 10 companies. ${pct(cities.find(c => c.label === 'Tel Aviv')?.value || 0, jobs.length, he)} are in Tel Aviv.`)}</p></section>
      <section className={card}><h2 className="font-black">{t('חלק כל תחום מכלל המשרות', 'Share of all jobs by field')}</h2><p className="mb-3 mt-1 text-xs text-[#526b63]">{t(`${pct(matchedIds.size, jobs.length, he)} מהמשרות משויכות לאחד התחומים האלה. השאר הן תפקידים אחרים.`, `${pct(matchedIds.size, jobs.length, he)} of jobs match one of these fields. The rest are other roles.`)}</p><Shares rows={fields} total={jobs.length} he={he} /></section>
      <section className={card}><h2 className="font-black">{t('חלק כל עיר מכלל המשרות', 'Share of all jobs by city')}</h2><div className="mt-3"><Shares rows={cities} total={jobs.length} he={he} /></div></section>
      <section className={card}><h2 className="font-black">{t('ריכוז אצל חברות גדולות', 'Concentration at larger companies')}</h2><p className="mb-3 mt-1 text-xs text-[#526b63]">{t('חלק כל חברה מכלל המשרות הפתוחות', 'Each company as a share of all open jobs')}</p><Shares rows={topCompanies} total={jobs.length} he={he} /></section>
      <p className="text-xs text-[#526b63]">{t('הנתונים נאספים מדפי הקריירה הציבוריים של החברות בלבד. תחומים נספרים לפי התאמת כותרת המשרה, ולכן משרה יכולה להופיע ביותר מתחום אחד.', 'Data comes only from public company career pages. Fields are counted by job-title match, so one job can count in more than one field.')}</p>
    </div>
  </main>;
}
