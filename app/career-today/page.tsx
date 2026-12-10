import Link from 'next/link';
import { CareerToday } from '@/components/career-today';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'CARVIO | My Career Today', robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const p = await searchParams;
  const language = p.lang === 'en' ? 'en' : 'he';
  const he = language === 'he';
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' });
  return <main lang={language} dir={he ? 'rtl' : 'ltr'} className="min-h-screen bg-[#f0faf7] px-4 py-6 text-[#18223c] sm:px-8"><div className="mx-auto max-w-2xl space-y-4">
    <Link href={`/israel-jobs?lang=${language}`} className="inline-flex min-h-11 items-center text-sm font-bold text-[#0f766e]">CARVIO</Link>
    <h1 className="text-3xl font-black">{he ? 'הקריירה שלי היום' : 'My Career Today'}</h1>
    <p className="text-[#526b63]">{he ? 'מה לעשות היום, משרות חדשות בחברות שבמעקב, והמסע מחיפוש ועד ראיון. הנתונים נשמרים רק בדפדפן הזה.' : 'What to do today, new jobs at companies you follow, and your journey from search to interview. Data stays in this browser.'}</p>
    <CareerToday language={language} today={today} />
  </div></main>;
}
