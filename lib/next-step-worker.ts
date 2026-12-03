// Internal server composition. Never expose as a browser endpoint.
import type {SupabaseClient} from '@supabase/supabase-js';
import {runNextStepDispatch, type NextStepMode, type NextStepStore} from './next-step-dispatch.ts';
import {createRadarGmailTransport, type GmailCredentials} from './job-radar-gmail.ts';
export function createNextStepStore(client: SupabaseClient): NextStepStore {
  async function rpc(name: string, args: Record<string, unknown>) { const r = await client.rpc(name, args).abortSignal(AbortSignal.timeout(10000)); if (r.error) throw new Error('dispatch_database_unavailable'); return r.data; }
  return {
    async read(userId) {
      const basis = await rpc('next_step_subject', {p_user: userId});
      if (!basis || typeof basis.version !== 'string') return null;
      const account = await client.auth.admin.getUserById(userId);
      if (account.error || !account.data.user) throw new Error('account_unavailable');
      const u = account.data.user;
      return {version: basis.version, language: basis.language === 'he' ? 'he' : 'en', unsubscribeToken: typeof basis.unsubscribe_token === 'string' ? basis.unsubscribe_token : undefined, role: typeof basis.role === 'string' ? basis.role : undefined, email: u.email || '', verified: !!u.email && !!u.email_confirmed_at && !u.is_anonymous, lastSignInAt: u.last_sign_in_at || null};
    },
    async claim(userId, slot, mode, version) { return await rpc('claim_next_step_reminder', {p_user: userId, p_slot: slot, p_mode: mode, p_version: version}); },
    async gate(id, version) { return (await rpc('gate_next_step_reminder', {p_dispatch: id, p_version: version})) === true; },
    async finish(id, state, code, providerId) { await rpc('finish_next_step_reminder', {p_dispatch: id, p_state: state, p_code: code, p_provider: providerId || null}); },
  };
}
export function createNextStepWorker(client: SupabaseClient, options: {credentials?: GmailCredentials; request?: typeof fetch; liveEnabled?: boolean} = {}) {
  const deps = {store: createNextStepStore(client), transport: options.credentials ? createRadarGmailTransport(options.credentials, options.request) : undefined, liveEnabled: options.liveEnabled === true};
  return {dispatch: (userId: string, mode: NextStepMode = 'dry-run') => runNextStepDispatch(userId, deps, mode)};
}
