// The one adapter between the mail gate and the SMTP client. Credentials come from
// the environment, never from code, and a missing credential is a clear error rather
// than a silent skip: a launch that cannot send should say so.
import { smtpSend, type SmtpConfig } from './camvio-smtp.ts';

export const MAILEROO_SMTP_HOST = 'smtp.maileroo.com';
export const MAILEROO_SMTP_PORT = 587;

export function smtpConfigFromEnv(env: Record<string, string | undefined>): SmtpConfig | null {
  const user = env.CAMVIO_SMTP_USER || '';
  const pass = env.CAMVIO_SMTP_PASS || '';
  if (!user || !pass) return null;
  return { host: env.CAMVIO_SMTP_HOST || MAILEROO_SMTP_HOST, port: Number(env.CAMVIO_SMTP_PORT || MAILEROO_SMTP_PORT), user, pass, timeoutMs: 20000 };
}

export function mailerooTransport(env: Record<string, string | undefined>) {
  const config = smtpConfigFromEnv(env);
  if (!config) throw new Error('smtp_credentials_missing');
  return async (payload: { from: { address: string; name: string }; to: string; subject: string; text: string; html?: string; headers?: Record<string, string> }) => {
    const result = await smtpSend(config, payload);
    return { id: result.id };
  };
}
