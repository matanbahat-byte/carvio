"use client";
import { useEffect, type ReactNode } from 'react';
import Link from 'next/link';
import { searchJobAnchor } from '@/lib/public-search-context';
const RETURN_LOCATION = 'carvio.public-results-location.v1';
export function SearchDetailLink({href,jobId,className,children}: {href:string;jobId:string;className?:string;children:ReactNode}) {
  return <Link href={href} data-search-detail-link onClick={() => {
    try { sessionStorage.setItem(RETURN_LOCATION, JSON.stringify({jobId, scrollY: window.scrollY, until: Date.now()+30*60_000})); } catch { /* Explicit return still works. */ }
  }} className={className}>{children}</Link>;
}
export function SearchResultRecall({jobId}: {jobId:string}) {
  useEffect(() => {
    if (!jobId) return;
    const frame = window.requestAnimationFrame(() => {
      const card = document.getElementById(searchJobAnchor(jobId));
      if (!card) return;
      let restored = false;
      try {
        const v = JSON.parse(sessionStorage.getItem(RETURN_LOCATION)||'null');
        if (v?.jobId===jobId && v.until>Date.now() && Number.isFinite(v.scrollY) && v.scrollY>=0) { window.scrollTo({top:v.scrollY,behavior:'instant'}); restored=true; }
      } catch { /* Storage not available. */ }
      if (!restored) card.scrollIntoView({block:'center',behavior:'instant'});
      card.querySelector<HTMLAnchorElement>('[data-search-detail-link]')?.focus({preventScroll:true});
    });
    return () => window.cancelAnimationFrame(frame);
  },[jobId]);
  return null;
}
