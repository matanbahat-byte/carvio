'use client';
import { useEffect, useRef } from 'react';
import { consumeSearchReturn } from '@/lib/auth-search-return';

export default function AuthSearchReturn() {
  const ran=useRef(false);
  useEffect(()=>{
    if(ran.current)return;
    ran.current=true;
    const p=new URLSearchParams(location.search);
    let target: string|null=null;
    try {target=consumeSearchReturn(localStorage);}catch{ /* storage unavailable */ }
    if(target && p.get('auth')!=='connected') {
      const failed=new URL(target,location.origin);failed.searchParams.set('accountLink','failed');target=failed.pathname+failed.search+failed.hash;
    }
    const language=p.get('lang')==='en'?'en':'he';
    location.replace(target || (p.get('auth')==='connected'?`/?workspace=1&cloud=connected&lang=${language}`:`/find?lang=${language}&accountLink=failed`));
  },[]);
  return <main className="p-6" aria-live="polite"><p lang="en">Returning to your search…</p><p lang="he" dir="rtl">חוזרים לחיפוש…</p></main>;
}
