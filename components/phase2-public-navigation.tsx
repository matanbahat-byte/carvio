import Link from 'next/link';
import { Bookmark, BriefcaseBusiness, Search, Wrench } from 'lucide-react';
export function PublicMobileNavigation({language,searchHref,searchActive=false}:{language:'he'|'en';searchHref?:string;searchActive?:boolean}){
  const he=language==='he';
  return <nav aria-label={he?'ניווט במובייל':'Mobile navigation'} className="phase2-mobile-nav phase2-public-navigation">
    <Link aria-current={searchActive?'page':undefined} className={searchActive?'calm-mobile-tab-active':undefined} href={searchHref||`/find?lang=${language}`}><Search size={20} aria-hidden="true"/><span>{he?'חיפוש':'Search'}</span></Link>
    <Link href={`/?workspace=1&view=saved&lang=${language}`}><Bookmark size={20} aria-hidden="true"/><span>{he?'שמורות':'Saved'}</span></Link>
    <Link href={`/?workspace=1&view=applications&lang=${language}`}><BriefcaseBusiness size={20} aria-hidden="true"/><span>{he?'הגשות':'Applications'}</span></Link>
    <Link href={`/?workspace=1&view=tools&lang=${language}`}><Wrench size={20} aria-hidden="true"/><span>{he?'כלים':'Tools'}</span></Link>
  </nav>;
}
