import type { Claim, FinalState, Store } from './hook.ts';
import type { Fetch } from './gmail.ts';
export type StoreConfig = { supabaseUrl: string; serviceRole: string; hourlyLimit: number; dailyLimit: number; perRecipient15Min: number };
const claims = new Set<Claim>(['reserved', 'sent', 'busy', 'ambiguous', 'rejected', 'limited']);
export function postgresStore(config: StoreConfig, fetcher: Fetch = fetch): Store {
  const u = new URL(config.supabaseUrl);
  if ((u.protocol !== 'https:' && !(u.protocol === 'http:' && ['127.0.0.1','localhost'].includes(u.hostname))) ||
      u.pathname !== '/' || u.search || u.hash || u.username || u.password || !config.serviceRole) throw new Error('invalid_store_config');
  const url = u.origin;
  async function rpc(name: 'carvio_auth_mail_claim' | 'carvio_auth_mail_finish', args: Record<string, unknown>, signal: AbortSignal): Promise<unknown> {
    const response = await fetcher(`${url}/rest/v1/rpc/${name}`, { method: 'POST', redirect: 'error', signal, headers: {
      apikey: config.serviceRole, authorization: `Bearer ${config.serviceRole}`, 'content-type': 'application/json',
    }, body: JSON.stringify(args) });
    if (!response.ok) { void response.body?.cancel().catch(() => {}); throw new Error('auth_mail_state_unavailable'); }
    return response.json();
  }
  return {
    async claim(key, actor, attempt, signal) {
      const value = await rpc('carvio_auth_mail_claim', { p_key: key, p_actor: actor, p_attempt: attempt,
        p_hourly: config.hourlyLimit, p_daily: config.dailyLimit, p_recipient: config.perRecipient15Min }, signal);
      if (typeof value !== 'string' || !claims.has(value as Claim)) throw new Error('auth_mail_state_invalid');
      return value as Claim;
    },
    async finish(key: string, attempt: string, state: FinalState, signal: AbortSignal) {
      const value = await rpc('carvio_auth_mail_finish', { p_key: key, p_attempt: attempt, p_state: state }, signal);
      return value === true;
    },
  };
}
