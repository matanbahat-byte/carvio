import { emitProductEvent } from './product-analytics.ts';
export const HOME_UX_METHODS = [
  'landing_home', 'signup_impression_header', 'signup_tap_header', 'signup_impression_results', 'signup_tap_results', 'signup_tap_board',
  'signup_started_results', 'signup_started_header', 'signup_started_radar', 'signup_started_board',
  'radar_impression_home', 'radar_impression_results', 'radar_impression_zero', 'radar_open_home', 'radar_open_results', 'radar_open_zero', 'radar_abandon_home', 'radar_abandon_results', 'radar_abandon_zero',
  'new_jobs_home', 'quick_search_home', 'job_open_results', 'job_open_profession', 'job_open_browse', 'job_save_attempt_results',
  'tool_match_home', 'tool_studio_home', 'tool_interview_home', 'tool_outreach_home', 'tool_paste_home', 'profession_home', 'profession_directory',
  'whatsapp_impression_inline', 'whatsapp_impression_footer', 'whatsapp_tap_inline', 'whatsapp_tap_footer', 'whatsapp_tap_results',
  'insights_open_home', 'chart_tap_home', 'active_jobs_insights', 'scroll_25_home', 'scroll_50_home', 'scroll_75_home', 'scroll_100_home',
  'first_action_home', 'first_action_results', 'results_30s_results', 'results_later_results',
] as const;
export type HomeUXMethod = typeof HOME_UX_METHODS[number];
const methods = new Set<string>(HOME_UX_METHODS.map(key => `ux_${key}`));
export const isHomeUXMetric = (value: unknown): value is `ux_${HomeUXMethod}` => typeof value === 'string' && methods.has(value);
export const HOME_UX_STARTED = 'carvio.home-ux-start.v1';
export const HOME_UX_ACTION = 'carvio.home-ux-action.v1';
export function trackHomeUX(method: HomeUXMethod, elapsedSeconds?: number) {
  if (typeof window === 'undefined' || process.env.NEXT_PUBLIC_CARVIO_HOME_UX_METRICS !== 'true' || navigator.doNotTrack === '1' || (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl || new URLSearchParams(location.search).get('demo') === '1') return;
  emitProductEvent('landing_cta_clicked', { method: `ux_${method}`, ...(elapsedSeconds === undefined ? {} : { elapsedSeconds }) });
}
export function trackFirstHomeAction(surface: 'home' | 'results') {
  try {
    if (sessionStorage.getItem(HOME_UX_ACTION)) return;
    const start = Number(sessionStorage.getItem(HOME_UX_STARTED));
    const elapsed = Math.floor((Date.now() - start) / 1000);
    if (start <= 0 || !Number.isFinite(elapsed) || elapsed < 0 || elapsed > 1800) return;
    sessionStorage.setItem(HOME_UX_ACTION, '1');
    trackHomeUX(`first_action_${surface}`, elapsed);
  } catch { /* Optional telemetry must not affect product actions. */ }
}
