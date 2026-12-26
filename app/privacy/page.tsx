import { jobsAlternates, seoLanguage } from "@/lib/israel-jobs-seo";
export async function generateMetadata({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  const params = await searchParams;
  return { ...privacyMetadata, alternates: jobsAlternates("/privacy", seoLanguage(params.lang)) };
}
import Link from 'next/link';
export const dynamic='force-dynamic';
const privacyMetadata={title:'Carvio — Privacy Policy · מדיניות פרטיות'};
const he={
 title:'מדיניות פרטיות · CARVIO',
 updated:'עדכון אחרון: 4 בדצמבר 2026',
 sections:[
  ['מה אנחנו שומרים','כתובת המייל של החשבון, העדפות חיפוש המשרה (תפקיד, מדינה, עיר, תדירות התראות), והמידע שאתם שומרים בכלי (משרות, קורות חיים, הערות).'],
  ['למה','כדי להפעיל את השירות: חיפוש משרות, ניהול המעקב שלכם, ושליחת התראות משרות למייל בתדירות שבחרתם, רק לאחר הסכמה מפורשת.'],
  ['מיילים','התראות נשלחות מכתובת carvio.team@gmail.com. אפשר להפסיק בכל רגע בלחיצה אחת בקישור שבכל מייל, דרך ההגדרות, או במענה למייל.'],
  ['אחסון ואבטחה','המידע מאוחסן ב־Supabase (ענן מאובטח). אנחנו לא מוכרים מידע אישי ולא משתפים אותו עם מפרסמים.'],
  ['מדידה','אנחנו מודדים שימוש כללי במוצר כדי לשפר אותו, ללא תוכן אישי של חיפושים.'],
  ['מחיקה','אפשר למחוק את המידע בכל עת מתוך ההגדרות (מידע ופרטיות), או לבקש מחיקה במייל לכתובת carvio.team@gmail.com.'],
  ['קשר','שאלות על פרטיות: carvio.team@gmail.com.'],
 ],
 back:'חזרה ל־CARVIO',
};
const en={
 title:'Privacy Policy · CARVIO',
 updated:'Last updated: December 4, 2026',
 sections:[
  ['What we store','Your account email address, job search preferences (role, country, city, alert frequency), and the data you save in the tool (jobs, resumes, notes).'],
  ['Why','To run the service: job search, tracking your pipeline, and sending job alert emails at the frequency you chose, only after your explicit consent.'],
  ['Emails','Alerts are sent from carvio.team@gmail.com. You can stop them any time with one click in every email, in settings, or by replying.'],
  ['Storage and security','Data is stored on Supabase (secure cloud). We do not sell personal data and do not share it with advertisers.'],
  ['Measurement','We measure general product usage to improve the service, without the personal content of your searches.'],
  ['Deletion','You can delete your data any time in Settings (Data & privacy), or request deletion at carvio.team@gmail.com.'],
  ['Contact','Privacy questions: carvio.team@gmail.com.'],
 ],
 back:'Back to CARVIO',
};
export default async function PrivacyPage({searchParams}:{searchParams:Promise<{lang?:string}>}) {
  const params=await searchParams;
  const language=params.lang==='en'?'en':'he';
  const t=language==='he'?he:en;
  return <main lang={language} dir={language==='he'?'rtl':'ltr'} className="min-h-screen bg-[#f0faf7] px-4 py-10 text-[#134e4a]">
    <div className="mx-auto max-w-3xl">
      <p className="mb-5 font-bold tracking-widest text-teal-700">CARVIO</p>
      <h1 className="text-3xl font-bold">{t.title}</h1>
      <p className="mt-2 text-sm text-[#375c57]">{t.updated}</p>
      {t.sections.map(([h,body])=><section key={h} className="mt-6"><h2 className="text-lg font-bold">{h}</h2><p className="mt-1 leading-7 text-[#375c57]">{body}</p></section>)}
      <p className="mt-8"><Link className="underline" href={`/?lang=${language}`}>{t.back}</Link></p>
    </div>
  </main>;
}
