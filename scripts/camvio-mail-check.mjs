// Proves the CAMVIO sending credentials work, without sending a message: connect,
// STARTTLS, log in, hang up. Reads the credentials from the environment only, so
// nothing here can print or store them.
// Usage: CAMVIO_SMTP_USER=... CAMVIO_SMTP_PASS=... node scripts/camvio-mail-check.mjs [host] [port]
import { smtpVerify } from '../lib/camvio-smtp.ts';

const host = process.argv[2] || 'smtp.maileroo.com';
const port = Number(process.argv[3] || 587);
const user = process.env.CAMVIO_SMTP_USER || '';
const pass = process.env.CAMVIO_SMTP_PASS || '';
if (!user || !pass) {
  console.error('missing credentials: set CAMVIO_SMTP_USER and CAMVIO_SMTP_PASS');
  process.exit(2);
}
const result = await smtpVerify({ host, port, user, pass, timeoutMs: 15000 });
console.log(JSON.stringify({ host, port, user_is_email: /@/.test(user), ok: result.ok, stage: result.stage, error: result.error || null }));
process.exit(result.ok ? 0 : 1);
