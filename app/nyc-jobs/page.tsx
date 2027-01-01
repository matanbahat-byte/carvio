import Link from 'next/link';
import { MetroResults } from '@/components/nyc-results';
export const metadata={title:'CAMVIO | New York City & New Jersey jobs | CARVIO',robots:{index:false,follow:false}};
export default async function Jobs({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const p=await searchParams;
 const field=(k:string)=>typeof p[k]==='string'?p[k].trim().slice(0,80):'';
 const he=field('lang')==='he';
 const other=new URLSearchParams({lang:he?'en':'he'});
 for(const k of ['q','area','track','early','page','since'])if(field(k))other.set(k,field(k));
 return <main dir={he?'rtl':'ltr'} lang={he?'he':'en'} className="min-h-screen bg-teal-50 px-3 py-8 text-slate-900">
 <header className="mx-auto max-w-5xl"><div className="flex justify-between font-bold"><Link href={he?'/?lang=he':'/?lang=en'}>CARVIO</Link><Link href={'/nyc-jobs?'+other}>{he?'English':'עברית'}</Link></div>
 <h1 className="mt-5 text-3xl font-bold">CAMVIO · {he?'משרות בניו יורק ובניו ג׳רזי':'New York City & New Jersey jobs'}</h1></header>
 <MetroResults area={field('area')} q={field('q')} track={field('track')} he={he} early={field('early')==='1'} page={Number(field('page'))} since={field('since')}/>
 </main>;
}
