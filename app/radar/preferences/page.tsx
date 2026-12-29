import Link from 'next/link';
import {JobRadar,RadarGuestSignIn} from '@/components/job-radar';
import {emptySearchProfile,suggestedRoleAlternatives,providerCountry} from '@/lib/job-search';
export const dynamic='force-dynamic';
export const metadata={robots:{index:false,follow:false},referrer:'no-referrer'};
export default async function RadarPreferences({searchParams}:{searchParams:Promise<{lang?:string;action?:string;q?:string;country?:string;city?:string;auth?:string}>}) {
  const params=await searchParams;
  const language=params.lang==='en'?'en':'he';
  const he=language==='he';
  // The invitation cards carry the search the visitor just ran, so the Radar form opens with it filled in.
  const bounded=(value:string|undefined)=>typeof value==='string'?value.trim().slice(0,80):'';
  const invitedRole=bounded(params.q), invitedCity=bounded(params.city), invitedCountry=providerCountry(bounded(params.country));
  const invitedProfile={...emptySearchProfile,role:invitedRole,alternativeRoles:suggestedRoleAlternatives(invitedRole).slice(0,3).join(', '),country:invitedCountry,location:invitedCity};
  if (params.action === 'signin') {
    const search = `/find?${new URLSearchParams({lang:language,q:bounded(params.q),country:bounded(params.country),city:bounded(params.city)})}`;
    return <main lang={language} dir={he?'rtl':'ltr'} className="min-h-screen bg-[#f0faf7] px-5 py-8 text-[#134e4a]">
      <section className="mx-auto grid w-full max-w-xl gap-3" aria-labelledby="radar-signin-title">
        <p className="font-bold tracking-widest text-teal-700">CARVIO · Job Radar</p>
        <h1 className="text-2xl font-black" id="radar-signin-title">{he?'התחברו כדי לאשר התראות משרות':'Sign in to confirm job alerts'}</h1>
        <p>{he?'אחרי הכניסה תוכלו לבדוק את החיפוש ולאשר את ההתראות. עדיין לא נרשמתם לקבלת מיילים.':'After signing in, review your search and confirm alerts. No job-alert emails have been requested yet.'}</p>
        <RadarGuestSignIn language={language} returnSearch={search} />
      </section>
    </main>;
  }
  if (params.action === 'review') {
    return <main lang={language} dir={he?'rtl':'ltr'} className="min-h-screen bg-[#f0faf7] px-4 py-8 text-[#134e4a]">
      <div className="mx-auto max-w-5xl"><h1 className="text-3xl font-bold">{he?'אישור התראות משרות':'Review job alerts'}</h1>
      {params.auth !== 'connected' ? <><p role="alert" className="my-3">{he?'הכניסה לא הושלמה. לא הופעלו התראות. בקשו קישור חדש ופתחו אותו בדפדפן שבו ביקשתם אותו.':'Sign-in was not completed. No alerts were turned on. Request a new link and open it in the browser where you requested it.'}</p><RadarGuestSignIn language={language} returnSearch={`/find?lang=${language}`} /></> : <JobRadar language={language} profile={invitedProfile} openSettings authReview />}
      <Link className="inline-flex min-h-11 items-center underline" href={`/find?lang=${language}`}>{he?'חזרה לחיפוש משרות':'Back to job search'}</Link></div>
    </main>;
  }
  const stop=params.action==='stop';
  return <main lang={language} dir={he?'rtl':'ltr'} className="min-h-screen bg-[#f0faf7] px-4 py-10 text-[#134e4a]">
    <div className="mx-auto max-w-5xl"><p className="mb-5 font-bold tracking-widest text-teal-700">CARVIO · Job Radar</p><h1 className="text-3xl font-bold">{stop?(he?'הפסקת התראות משרות':'Stop job alerts'):(he?'משרות חדשות שנשלח אליכם':'New jobs we send you')}</h1><p className="mt-4 leading-7">{stop?(he?'להפסקת התראות, התחברו לחשבון ובחרו ״הפסקת התראות״. פתיחת הקישור לבדה אינה משנה את ההעדפות.':'To stop alerts, sign in and choose “Stop alerts”. Opening this link alone does not change your preferences.'):(he?'כאן אפשר לעדכן את החיפוש ואת התדירות, או להפסיק התראות. יש להתחבר לחשבון כדי לשמור שינויים.':'Update your search and frequency, or stop alerts here. Sign in to save changes.')}</p></div>
    <JobRadar language={language} profile={invitedProfile} openSettings/>
    <div className="mx-auto max-w-5xl"><Link className="underline" href={`/find?lang=${language}`}>{he?'לחיפוש משרות':'Search jobs'}</Link></div>
  </main>;
}
