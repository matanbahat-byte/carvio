'use client';
import type { ReactNode } from 'react';
import { useCamvioTrack } from './camvio-analytics';

// The search form stays a plain GET form: without JavaScript it still works. With
// JavaScript it also reports that a search started, which the results page alone
// cannot tell apart from a page that was merely opened.
export function CamvioSearchForm({ children }: { children: ReactNode }) {
  const track = useCamvioTrack();
  return (
    <form
      action="/camvio/jobs"
      onSubmit={(event) => {
        const data = new FormData(event.currentTarget);
        track('camvio_search_started', {
          surface: 'search-form',
          area: String(data.get('area') || '') || undefined,
          degree: String(data.get('degree') || '') || undefined,
          track: String(data.get('track') || '') || undefined,
        });
      }}
      className="mt-6 grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2 lg:grid-cols-3"
    >
      {children}
    </form>
  );
}
