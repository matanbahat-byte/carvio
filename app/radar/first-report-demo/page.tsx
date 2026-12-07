import {notFound} from 'next/navigation';
import {DemoCard} from './demo-card';
export const dynamic='force-dynamic';
export const metadata={robots:{index:false,follow:false}};
// Visual QA fixture for the Job Radar first-report card. Not available in production. Shows saved-preference style sample text only.
export default async function Demo({searchParams}:{searchParams:Promise<{lang?:string;enabled?:string}>}){
  if(process.env.VERCEL_ENV==='production')notFound();
  const p=await searchParams;const he=p.lang!=='en';
  return <main dir={he?'rtl':'ltr'} className="min-h-screen bg-[#f0faf7] px-4 py-6"><DemoCard he={he} enabled={p.enabled==='1'}/></main>;
}
