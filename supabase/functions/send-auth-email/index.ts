import { authMailHook } from './hook.ts';
import { gmailSender } from './gmail.ts';
import { postgresStore } from './store.ts';

function env(name: string): string {
  const s = Deno.env.get(name);
  if (!s) throw new Error(`Missing required configuration: ${name}`);
  return s;
}
function limit(name: string, max: number): number {
  const n = Number(env(name));
  if (!Number.isSafeInteger(n) || n < 1 || n > max) throw new Error(`Invalid limit: ${name}`);
  return n;
}
function init(): (request: Request) => Promise<Response> {
  if (Deno.env.get('CARVIO_AUTH_MAIL_ENABLED') !== 'true') return () => Promise.resolve(new Response(null, { status: 503 }));
  const url = env('SUPABASE_URL');
  // Explicit allowlist is needed even for a signed request; values are origin+path, without queries.
  const allowedRedirects = new Set(env('CARVIO_AUTH_MAIL_REDIRECTS').split(',').map(x => x.trim()).filter(Boolean));
  const sender = gmailSender({ sender: env('CARVIO_AUTH_GMAIL_SENDER'), clientId: env('CARVIO_AUTH_GMAIL_CLIENT_ID'),
    clientSecret: env('CARVIO_AUTH_GMAIL_CLIENT_SECRET'), refreshToken: env('CARVIO_AUTH_GMAIL_REFRESH_TOKEN') });
  const store = postgresStore({ supabaseUrl: url, serviceRole: env('SUPABASE_SERVICE_ROLE_KEY'),
    hourlyLimit: limit('CARVIO_AUTH_MAIL_LIMIT_HOUR', 100), dailyLimit: limit('CARVIO_AUTH_MAIL_LIMIT_DAY', 300),
    perRecipient15Min: limit('CARVIO_AUTH_MAIL_LIMIT_RECIPIENT_15M', 10) });
  return authMailHook({ signatureSecret: env('CARVIO_SEND_EMAIL_HOOK_SECRET'), dedupeSecret: env('CARVIO_AUTH_MAIL_DEDUPE_SECRET'),
    mail: { authOrigin: url, fallbackRedirect: env('CARVIO_AUTH_MAIL_FALLBACK_REDIRECT'), allowedRedirects } }, store, sender,
  (event, fields) => console.info(JSON.stringify({ component: 'carvio_auth_mail', event, ...fields })));
}
Deno.serve(init());
