"use client";
import { useState } from 'react';
import { FileText } from 'lucide-react';
import { CV_JOB_ENTRY_KEY } from '@/lib/cv-job-entry';

/** Carries public job metadata, not CV data. Opening CV Match never saves a job. */
export function TailorCvForJob({ role, company, url, jobId, language }: { role: string; company: string; url: string; jobId?: string; language: 'he' | 'en' }) {
  const he = language === 'he';
  const [error, setError] = useState(false);
  return <div>
    <button type="button" data-tailor-cv-for-job className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#99f6e4] bg-[#f0fdfa] px-3 text-sm font-bold text-[#0f766e]" onClick={() => {
      try {
        sessionStorage.setItem(CV_JOB_ENTRY_KEY, JSON.stringify({ role, company, url, expiresAt: Date.now() + 10 * 60_000 }));
        window.location.assign('/?' + new URLSearchParams({ workspace: '1', cvMatch: '1', lang: language, ...(jobId ? { job: jobId } : {}), return: window.location.pathname + window.location.search }));
      } catch { setError(true); }
    }}><FileText size={16} aria-hidden="true" />{he ? 'בדיקת התאמה למשרה' : 'Check CV match'}</button>
    {error && <p role="alert" className="text-sm">{he ? 'לא ניתן להעביר את פרטי המשרה בדפדפן הזה.' : 'This browser could not carry the job details.'}</p>}
  </div>;
}
