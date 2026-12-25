'use client';
import { useEffect } from 'react';
import { HOME_UX_ACTION, HOME_UX_STARTED, isHomeUXMetric, trackFirstHomeAction, trackHomeUX, type HomeUXMethod } from '@/lib/home-ux-metrics';

/** One visibility, click and scroll tracker. Controls are explicitly tagged with fixed labels, never read from field values. */
export function HomeUXObserver({ surface }: { surface: 'home' | 'results' | 'directory' }) {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_CARVIO_HOME_UX_METRICS !== 'true' || navigator.doNotTrack === '1' || (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl || new URLSearchParams(location.search).get('demo') === '1') return;
    const seen = new Set<string>();
    const observed = new WeakSet<Element>();
    const inView = new Set<Element>();
    const pending = new Set<string>();
    let firstTime: ReturnType<typeof setTimeout> | undefined;
    let frame = 0;
    const track = (node: Element, key: 'data-ux-action'|'data-ux-view') => {
      const value = node.getAttribute(key) || '';
      if (isHomeUXMetric(`ux_${value}`)) trackHomeUX(value as HomeUXMethod);
    };
    const visibility = () => {
      if (document.visibilityState !== 'visible') return;
      for (const node of inView) {
        if (!node.isConnected) { inView.delete(node); continue; }
        const label = node.getAttribute('data-ux-view');
        if (label && !seen.has(label)) { seen.add(label); track(node,'data-ux-view'); }
      }
      if (surface === 'home' && !seen.has('landing')) {
        try {
          const start = Number(sessionStorage.getItem(HOME_UX_STARTED));
          if (start > 0 && Date.now() - start < 30 * 60_000) { seen.add('landing'); return; }
          sessionStorage.setItem(HOME_UX_STARTED, String(Date.now())); sessionStorage.removeItem(HOME_UX_ACTION);
        } catch { /* DOM-only dedup remains. */ }
        seen.add('landing'); trackHomeUX('landing_home');
      }
    };
    const observe = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
      entries.forEach(entry => { if (entry.isIntersecting && entry.intersectionRatio >= .5) inView.add(entry.target); else inView.delete(entry.target); }); visibility();
    }, { threshold: .5 });
    const enroll = () => document.querySelectorAll('[data-ux-view]').forEach(el => { if (!observed.has(el)) { observed.add(el); observe?.observe(el); } });
    const mutation = typeof MutationObserver !== 'undefined' && observe ? new MutationObserver(() => { cancelAnimationFrame(frame); frame = requestAnimationFrame(enroll); }) : null;
    if (mutation) mutation.observe(document.querySelector(surface === 'home' ? '.carvio-welcome' : 'main') || document.body, { childList: true, subtree: true });
    const click = (event: MouseEvent) => {
      if (!event.isTrusted || !(event.target instanceof Element)) return;
      const node = event.target.closest('[data-ux-action]');
      if (!node) return;
      track(node,'data-ux-action');
      const action = node.getAttribute('data-ux-action') || '';
      if (surface !== 'directory' && /^(job_open_|tool_|quick_search_|active_jobs_|job_save_attempt_)/.test(action)) trackFirstHomeAction(surface);
    };
    const scroll = () => {
      if (surface !== 'home' || document.visibilityState !== 'visible' || window.scrollY <= 0 || firstTime) return;
      firstTime = setTimeout(() => {
        firstTime = undefined;
        const height = Math.max(1, document.documentElement.scrollHeight - innerHeight);
        const rate = Math.floor((window.scrollY + 2) / height * 100);
        for (const n of [25, 50, 75, 100] as const) if (rate >= n && !pending.has(String(n))) { pending.add(String(n)); trackHomeUX(`scroll_${n}_home`); }
      }, 130);
    };
    document.addEventListener('visibilitychange', visibility);document.addEventListener('click', click, true);window.addEventListener('scroll', scroll, { passive: true });
    enroll(); visibility();
    return () => { observe?.disconnect(); mutation?.disconnect(); cancelAnimationFrame(frame); clearTimeout(firstTime); document.removeEventListener('visibilitychange', visibility); document.removeEventListener('click', click, true); window.removeEventListener('scroll', scroll); };
  }, [surface]);
  return null;
}
