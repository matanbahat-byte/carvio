"use client";
import { useEffect, useRef, type ReactNode } from 'react';
import Link from 'next/link';
import { emitProductEvent } from '@/lib/product-analytics';
import { consumeIndexedSearchAttempt } from '@/lib/indexed-search-analytics';

export function PhaseOneLandingExposure(){
  useEffect(()=>{
    function emit(){
      if(document.visibilityState!=='visible')return;
      try {if(sessionStorage.getItem('carvio.phase1-landing-view.v1'))return;sessionStorage.setItem('carvio.phase1-landing-view.v1','1');}catch{/* No tracking without session storage. */return;}
      emitProductEvent('landing_view');
    }
    const timer=window.setTimeout(emit,0);
    document.addEventListener('visibilitychange',emit);
    return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',emit);};
  },[]);
  return null;
}
export function PhaseOneSearchResult({attempt,total}:{attempt:string|null;total:number|null}){
  useEffect(()=>{
    const timer=window.setTimeout(()=>{
      try{
        const receipt=consumeIndexedSearchAttempt(sessionStorage,attempt,total,Date.now());
        if(!receipt)return;
        emitProductEvent(receipt.properties.usableResult?'indexed_search_concrete':'indexed_search_empty');
      }catch{/* Do not manufacture result impressions. */}
    },0);
    return ()=>window.clearTimeout(timer);
  },[attempt,total]);
  return null;
}
export function PhaseOneDetailExposure({jobId}:{jobId:string}){
  const marker=useRef<HTMLSpanElement>(null);
  useEffect(()=>{
    const node=marker.current;
    if(!node)return;
    let visible=false;
    const record=()=>{
      if(!visible||document.visibilityState!=='visible')return;
      try{
        const key='carvio.phase1-job-view.v1';
        const parsed=JSON.parse(sessionStorage.getItem(key)||'[]');
        const history=Array.isArray(parsed)?parsed.filter((v:unknown)=>typeof v==='string'):[];
        if(history.includes(jobId))return;
        sessionStorage.setItem(key,JSON.stringify([...history.slice(-63),jobId]));
      }catch{return;}
      emitProductEvent('job_opened');
    };
    const observer=new IntersectionObserver(entries=>{visible=entries.some(entry=>entry.isIntersecting);record();});
    observer.observe(node);document.addEventListener('visibilitychange',record);
    return ()=>{observer.disconnect();document.removeEventListener('visibilitychange',record);};
  },[jobId]);
  return <span ref={marker} aria-hidden="true" className="block h-px w-px" />;
}
export function PhaseOneSearchLink({eventName,href,className,children,showMore=false}:{eventName:'show_more_clicked'|'return_to_results';href:string;className?:string;children:ReactNode;showMore?:boolean}){
  const clicked=useRef(false);
  return <Link href={href} scroll={showMore?false:undefined} data-search-show-more={showMore?true:undefined} data-indexed-back-to-search={!showMore?true:undefined} className={className} onClick={e=>{
    if(e.button!==0||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
    if(clicked.current){e.preventDefault();return;}
    clicked.current=true;
    emitProductEvent(eventName);
    window.setTimeout(()=>{clicked.current=false;},1500);
  }}>{children}</Link>;
}
