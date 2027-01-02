// Every CAMVIO email goes through this door. It is shut unless the mail switch is
// on, the live switch is on, a launch approval reference exists, and a Maileroo key
// is present: four independent things, so no single flag can start sending mail.
export type MailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
  unsubscribeUrl?: string;
  kind: 'signup' | 'alert';
};

export type MailMode = { mode: 'off' | 'dry-run' | 'live'; reason: string };

export const CAMVIO_SENDER_DOMAIN = 'carviojobs.com';
export const CAMVIO_SENDER = `noreply@${CAMVIO_SENDER_DOMAIN}`;

export function camvioMailMode(env: Record<string, string | undefined>): MailMode {
  if (env.CAMVIO_MAIL_ENABLED !== 'true') return { mode: 'off', reason: 'mail switch is off' };
  if (env.CAMVIO_MAIL_LIVE !== 'true') return { mode: 'dry-run', reason: 'live sending is off' };
  if (!env.CAMVIO_MAIL_APPROVAL) return { mode: 'dry-run', reason: 'no launch approval reference' };
  if (!env.MAILEROO_API_KEY) return { mode: 'dry-run', reason: 'no sending credential' };
  return { mode: 'live', reason: 'approved' };
}

// The sender is not configurable by accident: a CAMVIO message leaves from the
// domain that has SPF and DKIM set up, and the product shows in the display name.
export function camvioSender(from = CAMVIO_SENDER): { address: string; name: string } {
  const domain = from.split('@')[1] || '';
  if (domain.toLowerCase() !== CAMVIO_SENDER_DOMAIN) throw new Error('sender_must_be_on_the_verified_domain');
  return { address: from, name: 'CAMVIO' };
}

export function validRecipient(to: string): boolean {
  return typeof to === 'string' && to.length <= 254 && /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(to) && !/[\r\n]/.test(to);
}

// An alert without a working unsubscribe link is not a compliant alert, so the
// message is refused rather than sent without one.
export function messageProblem(message: MailMessage): string {
  if (!validRecipient(message.to)) return 'invalid recipient';
  if (!message.subject.trim() || /[\r\n]/.test(message.subject)) return 'invalid subject';
  if (!message.text.trim()) return 'empty body';
  if (message.kind === 'alert' && !/^https:\/\/[^\s<>\r\n]+$/.test(message.unsubscribeUrl || '')) return 'alert needs an unsubscribe link';
  return '';
}

export type SendResult = { sent: boolean; reason: string; id?: string };

// `transport` is injected so a dry run cannot reach the network by accident: in
// off and dry-run modes it is never called at all.
export async function sendCamvioMail(
  message: MailMessage,
  env: Record<string, string | undefined>,
  transport: (payload: { from: { address: string; name: string }; to: string; subject: string; text: string; html?: string; headers?: Record<string, string> }) => Promise<{ id?: string }>,
): Promise<SendResult> {
  const gate = camvioMailMode(env);
  if (gate.mode === 'off') return { sent: false, reason: gate.reason };
  const problem = messageProblem(message);
  if (problem) return { sent: false, reason: problem };
  if (gate.mode === 'dry-run') return { sent: false, reason: gate.reason };
  const headers: Record<string, string> = {};
  if (message.unsubscribeUrl) {
    headers['List-Unsubscribe'] = `<${message.unsubscribeUrl}>`;
    headers['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click';
  }
  const result = await transport({
    from: camvioSender(), to: message.to, subject: message.subject,
    text: message.text, html: message.html, headers,
  });
  return { sent: true, reason: 'sent', id: result.id };
}
