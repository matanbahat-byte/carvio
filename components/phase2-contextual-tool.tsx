'use client';

import { FileText } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CONTEXT_JOB_KEY, type ContextJob } from '@/lib/phase2-job-context';
import { phase2Observe } from '@/lib/phase2-product-events';

export function ContextualOffer({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node || !window.IntersectionObserver) return;
    let visible = false;
    const record = () => {
      if (!visible || document.visibilityState !== 'visible') return;
      try {
        const key = 'carvio.phase2-context-seen.v1';
        const seen = JSON.parse(sessionStorage.getItem(key) || '[]');
        if (Array.isArray(seen) && seen.includes(id)) return;
        sessionStorage.setItem(key, JSON.stringify([...(Array.isArray(seen) ? seen.slice(-49) : []), id]));
      } catch { return; }
      phase2Observe('contextual_tool_impression');
    };
    const observer = new IntersectionObserver(entries => { visible = entries.some(e => e.isIntersecting); record(); });
    observer.observe(node);
    document.addEventListener('visibilitychange', record);
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', record); };
  }, [id]);
  return <div ref={ref} data-phase2-contextual-offer><p className="mb-1 text-sm font-bold" aria-hidden={!label}>{label}</p>{children}</div>;
}

export function IndexedCareerTool({ job, language, kind = 'cv' }: { job: ContextJob; language: 'he' | 'en'; kind?: 'cv' | 'message' }) {
  const he = language === 'he';
  const [error, setError] = useState(false);
  const opened = useRef(false);
  return <><button type="button" data-phase2-indexed-tool={kind} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-teal-300 bg-white px-3 py-2 text-sm font-bold text-teal-900" onClick={() => {
    if (opened.current) return;
    try {
      sessionStorage.setItem(CONTEXT_JOB_KEY, JSON.stringify({ id: job.id, role: job.role, company: job.company, jobUrl: job.jobUrl, location: job.location, until: Date.now() + 5 * 60_000 }));
      opened.current = true;
      phase2Observe('contextual_tool_opened');
      window.location.assign('/?' + new URLSearchParams({ workspace: '1', careerContext: kind, lang: language }));
    } catch { setError(true); }
  }}><FileText size={16} aria-hidden="true"/>{kind === 'message' ? (he ? 'הכנת הודעה למגייס' : 'Draft a recruiter message') : (he ? 'בדיקת התאמה בחינם' : 'Check CV fit for free')}</button>{error && <p role="status" className="text-sm">{he ? 'לא הצלחנו להעביר את פרטי המשרה. אפשר לפתוח את הכלי מתפריט הכלים.' : 'We couldn’t bring over the job details. You can open the tool from Tools.'}</p>}</>;
}
