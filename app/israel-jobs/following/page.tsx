import Link from 'next/link';
import { FollowingJobs } from '@/components/following-jobs';
export const metadata = { title: 'CARVIO | Followed companies', robots: { index: false } };
export default async function Following({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const language = params.lang === 'en' ? 'en' : 'he';
  const he = language === 'he';
  return <main lang={language} dir={he ? 'rtl' : 'ltr'} className="min-h-screen bg-[#f0faf7] px-4 py-6 text-[#18223c] sm:px-8"><div className="mx-auto max-w-4xl space-y-5">
    <Link href={`/israel-jobs?lang=${language}`} className="text-sm font-bold text-[#0f766e]">CARVIO · {he ? 'כל המשרות' : 'All jobs'}</Link>
    <h1 className="text-3xl font-black">{he ? 'חברות במעקב' : 'Followed companies'}</h1>
    <p className="text-[#526b63]">{he ? 'משרות פתוחות בחברות שבחרתם, והחדשות מאז הביקור האחרון. המעקב נשמר רק בדפדפן הזה.' : 'Open jobs at the companies you chose, with the ones new since your last visit. Following is stored only in this browser.'}</p>
    <FollowingJobs language={language} />
  </div></main>;
}
