// Next-day reminder dispatcher. Same safety shape as the Job Radar dispatcher: claim, gate, send, finish. Dry-run by default.
import {RADAR_SENDER} from './job-radar-schedule.ts';
import {nextStepSlot, nextStepEligible} from './next-step-schedule.ts';
import {renderNextStepEmail} from './next-step-email.ts';
import type {RadarMessage} from './job-radar-gmail.ts';
export type NextStepMode = 'dry-run' | 'live';
export type NextStepSubject = {version: string; language: 'he' | 'en'; unsubscribeToken?: string; role?: string; email: string; verified: boolean; lastSignInAt: string | null};
export type NextStepOutcome = 'dry_run_ready' | 'sent' | 'failed' | 'unknown' | 'skipped' | 'cancelled';
export type NextStepStore = {
  read(userId: string): Promise<NextStepSubject | null>;
  claim(userId: string, slot: string, mode: NextStepMode, version: string): Promise<string | null>;
  gate(id: string, version: string): Promise<boolean>;
  finish(id: string, state: NextStepOutcome, code: string, providerId?: string): Promise<void>;
};
export type NextStepDeps = {store: NextStepStore; transport?: {verifySender: () => Promise<string>; send: (to: string, message: RadarMessage, id: string) => Promise<string>}; now?: () => Date; liveEnabled?: boolean};
export async function runNextStepDispatch(userId: string, deps: NextStepDeps, mode: NextStepMode = 'dry-run') {
  if (!['dry-run', 'live'].includes(mode)) return {status: 'blocked', code: 'invalid_mode'};
  if (mode === 'live' && !deps.liveEnabled) return {status: 'blocked', code: 'live_disabled'};
  const now = () => deps.now?.() || new Date();
  let id: string | null = null; let sendStarted = false; let providerId: string | undefined;
  try {
    const s = await deps.store.read(userId);
    if (!s || !s.verified || !s.email) return {status: 'skipped', code: 'consent_or_verified_account_required'};
    if (mode === 'live' && !s.unsubscribeToken) return {status: 'blocked', code: 'unsubscribe_required'};
    const slot = nextStepSlot(now());
    if (!slot) return {status: 'skipped', code: 'outside_schedule'};
    if (!nextStepEligible(slot, s.lastSignInAt)) return {status: 'skipped', code: 'not_a_return_day'};
    id = await deps.store.claim(userId, slot, mode, s.version);
    if (!id) return {status: 'skipped', code: 'duplicate_spacing_or_revoked'};
    const message = renderNextStepEmail({language: s.language, role: s.role, unsubscribeToken: s.unsubscribeToken});
    if (mode === 'live' && (!deps.transport || await deps.transport.verifySender() !== RADAR_SENDER)) throw new Error('wrong_sender');
    // Re-read consent and activity right before the durable gate. Coming back today, or any consent change, cancels the send.
    const latest = await deps.store.read(userId);
    const same = !!latest && latest.verified && latest.version === s.version && latest.email === s.email && nextStepSlot(now()) === slot && nextStepEligible(slot, latest.lastSignInAt);
    if (!same || !await deps.store.gate(id, s.version)) { await deps.store.finish(id, 'cancelled', 'preferences_or_activity_changed'); return {status: 'cancelled', code: 'preferences_or_activity_changed'}; }
    if (mode === 'dry-run') { await deps.store.finish(id, 'dry_run_ready', 'simulated_success'); return {status: 'dry_run_ready'}; }
    sendStarted = true;
    providerId = await deps.transport!.send(latest!.email, message, id);
    await deps.store.finish(id, 'sent', 'gmail_accepted', providerId);
    return {status: 'sent'};
  } catch (error) {
    const allowed = new Set(['wrong_sender', 'gmail_oauth_missing', 'gmail_oauth_failed', 'gmail_identity_unavailable', 'dispatch_database_unavailable', 'account_unavailable']);
    const code = sendStarted ? 'delivery_requires_reconciliation' : error instanceof Error && allowed.has(error.message) ? error.message : 'preparation_failed';
    if (id) { try { await deps.store.finish(id, sendStarted ? 'unknown' : 'failed', code, providerId); } catch { /* claim stays; the 7-day rule and unique slot prevent a resend */ } }
    return {status: sendStarted ? 'unknown' : 'failed', code};
  }
}
