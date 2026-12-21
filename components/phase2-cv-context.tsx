'use client';
import { useEffect, useState } from 'react';
import type { ContextJob } from '@/lib/phase2-job-context';
import type { Availability } from '@/lib/job-availability';
import { extractJobRequirements } from '@/lib/job-requirements';

export function ContextJobEditor({ job, onChange, language }: { job: ContextJob; onChange: (patch: Partial<ContextJob>) => void; language: 'he'|'en' }) {
  const [availability, setAvailability] = useState<'pending'|'ready'|'missing'>(() => job.jobDescription || job.requirements ? 'ready' : 'pending');
  const he = language === 'he';
  const t = (a: string, b: string) => he ? a : b;
  useEffect(() => {
    if (job.jobDescription || job.requirements) return;
    const controller = new AbortController();
    const key = job.jobUrl;
    // Only the listing link goes to the existing first-party route. No CV, account ID or profile.
    fetch('/api/job-availability', { method: 'POST', signal: controller.signal, headers: { 'Content-Type':'application/json' }, body: JSON.stringify({ url:key }) })
      .then(r => r.ok ? r.json() : null).then((result: Availability|null) => {
        if(controller.signal.aborted) return;
        const text = result?.status === 'published' ? result.details?.jobDescription?.trim().slice(0, 16500) : '';
        if (text) { onChange({ jobDescription: text, requirements: extractJobRequirements(text).join('\n') }); setAvailability('ready'); }
        else setAvailability('missing');
      }).catch(() => { if(!controller.signal.aborted) setAvailability('missing'); });
    return () => controller.abort();
    // Per original offer: editing must not re-fetch or override the chosen text.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job.id]);
  return <section className="phase2-cv-context rounded-2xl border border-teal-200 bg-teal-50 p-4 text-teal-950" aria-labelledby="phase2-cv-context-title" data-phase2-cv-context>
    <h3 id="phase2-cv-context-title" className="font-bold">{t('פרטי המשרה לבדיקה', 'Job details for your check')}</h3>
    <p className="text-sm">{t('אפשר לערוך את הפרטים לפני הבדיקה. קורות החיים לא נשלחים לבדיקה מחוץ למכשיר.', 'Edit the details before checking. Your CV does not leave this device for the match.')}</p>
    <div className="mt-2 grid min-w-0 gap-2 sm:grid-cols-2">
      {([['role',t('תפקיד','Role')],['company',t('חברה','Company')],['location',t('מיקום','Location')],['jobUrl',t('קישור למשרה','Job link')]] as const).map(([key,label]) => <label className="min-w-0 text-sm font-semibold" key={key}>{label}<input dir="auto" className="phase2-context-input" maxLength={key==='jobUrl'?2048:240} value={job[key]} onChange={e=>onChange({[key]:e.target.value})}/></label>)}
    </div>
    {availability === 'pending' && <p className="mt-2 text-sm" role="status">{t('בודקים אם תיאור המשרה זמין במקור…','Checking whether the listing has a description…')}</p>}
    {availability === 'missing' && <p className="mt-2 text-sm" role="status">{t('לא הצלחנו להביא את התיאור. אפשר להדביק תיאור או דרישות מהמודעה.','We couldn’t load the description. Paste the description or requirements from the listing.')}</p>}
    <label className="mt-2 block text-sm font-semibold">{t('תיאור המשרה','Job description')}<textarea className="phase2-context-input" dir="auto" rows={3} maxLength={16500} value={job.jobDescription||''} disabled={availability==='pending'} onChange={e=>onChange({jobDescription:e.target.value})}/></label>
    <label className="mt-2 block text-sm font-semibold">{t('דרישות התפקיד','Job requirements')}<textarea className="phase2-context-input" dir="auto" rows={3} maxLength={9000} value={job.requirements||''} disabled={availability==='pending'} onChange={e=>onChange({requirements:e.target.value})}/></label>
  </section>;
}
