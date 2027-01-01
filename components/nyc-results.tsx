import Link from 'next/link';
import inventory from '@/data/nyc-openings.json';
import { searchMetro, type MetroJob } from '@/lib/nyc-market';

export function MetroResults({area='',q='',track='',he=false,early=false,page=1,since='',preview=false}:{
 area?:string;q?:string;track?:string;he?:boolean;early?:boolean;page?:number;since?:string;preview?:boolean;
}) {
 const t=(h:string,e:string)=>he?h:e;
 const lang=he?'he':'en';
 const now=new Date().getTime();
 const current=now-Date.parse(inventory.checked)<72*3600000;
 const found=current?searchMetro(inventory.jobs,area,q,track,early,now,since):[];
 const size=preview?5:20;
 const last=Math.max(1,Math.ceil(found.length/size));
 const index=Math.min(last,Math.max(1,Math.floor(page)||1));
 const href=(n:number)=>'/nyc-jobs?'+new URLSearchParams({lang,area,q,track,early:early?'1':'0',page:String(n),since});
 const button='rounded-xl border border-teal-700 px-4 py-3 font-semibold text-teal-800 inline-block';
 const input='mt-1 block min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-slate-900';
 return <section data-nyc-inventory className="mx-auto my-5 max-w-5xl rounded-3xl border border-teal-100 bg-white p-5 text-slate-900 shadow-sm sm:p-8">
 <p className="text-sm font-bold text-teal-700">CAMVIO · NYC + NJ</p>
 <h2 className="mt-2 text-2xl font-bold">{t('משרות ישירות ממעסיקים','Direct employer openings')}</h2>
 {!preview&&<form action="/nyc-jobs" className="my-5 grid gap-3 sm:grid-cols-2">
 <input type="hidden" name="lang" value={lang}/>
 <label>{t('תפקיד או מעסיק באנגלית','Job title or employer')}<input name="q" dir="ltr" defaultValue={q} placeholder="Financial analyst" maxLength={80} className={input}/></label>
 <label>{t('אזור','Area')}<select name="area" defaultValue={area} className={input}>
 <option value="">{t('כל האזור','All locations')}</option><option value="NYC">New York City</option><option value="NJ">New Jersey</option>
 {[...new Set((inventory.jobs as MetroJob[]).flatMap(j=>j.location.split(' / ').map(c=>c.split(',')[0])))].sort().filter(c=>c!=='New York').map(c=><option key={c}>{c}</option>)}
 </select></label>
 <label>{t('תחום','Field')}<select className={input} name="track" defaultValue={track}><option value="">{t('כל התחומים','All fields')}</option>
 {[...new Set(inventory.jobs.map(j=>j.track))].sort().map(c=><option key={c}>{c}</option>)}</select></label>
 <label className="flex items-center gap-2"><input name="early" type="checkbox" defaultChecked={early} value="1" className="size-5 accent-teal-700"/>{t('סטודנטים ובוגרים, כולל משרות שעשויות לדרוש שנה או שנתיים של ניסיון','Students and graduates, including roles that may require 1–2 years of experience')}</label>
 <button className="min-h-12 rounded-xl bg-teal-700 px-4 font-bold text-white">{t('חיפוש','Search')}</button>
 <Link className={button} href={'/nyc-jobs?lang='+lang}>{t('ניקוי מסננים','Reset filters')}</Link>
 </form>}
 <p className="my-3 text-sm text-slate-600">{t('בדיקת מקורות','Feeds checked')} · {inventory.checked.slice(0,10)} · {t('הסיווג לפי כותרת או סימון המעסיק. יש לבדוק ניסיון נדרש ומועד סיום תואר במודעה.','Categories use titles or employer labels. Check experience and graduation dates in each listing.')}</p>
 {!current?<p>{t('המאגר ממתין לרענון','Listings paused pending refresh.')}</p>:<p className="font-bold">{found.length.toLocaleString('en-US')} {t('תוצאות','results')} {q&&<bdi> · {q}</bdi>} {area&&<bdi> · {area}</bdi>}</p>}
 <ul className="divide-y divide-slate-200">{found.slice((index-1)*size,index*size).map(j=><li dir="ltr" key={j.url} className="py-4">
 <a className="text-lg font-bold text-teal-800 underline underline-offset-4" href={j.url} target="_blank" rel="noopener noreferrer">{j.title} ↗</a>
 <p className="mt-1">{j.company} · {j.location}</p>
 <p className="text-sm text-slate-600">{j.track} · {j.date.slice(0,10)} {j.early&&<strong className="text-teal-700"> · {j.basis || 'Early career'}</strong>}</p></li>)}</ul>
 <div className="mt-3 flex flex-wrap items-center gap-3">
 {preview?<Link href={found.length?href(1):'/nyc-jobs?'+new URLSearchParams({lang,area})} className={button}>{t('לכל המשרות והמסננים','Browse openings & filters')}</Link>:<>
 {index>1&&<Link prefetch={false} href={href(index-1)} className={button}>{t('הקודם','Previous')}</Link>}
 {last>1&&<span>{index} / {last}</span>}
 {index<last&&<Link prefetch={false} href={href(index+1)} className={button}>{t('הבא','Next')}</Link>}</>}
 </div></section>;
}
