// The signup request, validated before anything reaches the auth provider. Two rules
// matter here: the answer never says whether an address already has an account, and
// alert consent is separate from signing up.
import { validRecipient } from './camvio-mail.ts';

export type SignupInput = { email: string; consent: boolean };

export type SignupRequest = {
  ok: boolean;
  reason: string;
  email: string;
  // Sent to the auth provider. `camvio: true` is what marks the product on the user
  // record; the server writes the tag as well, because a client value is a claim.
  data: { camvio: boolean; product: 'camvio' };
  consent: boolean;
};

export const CAMVIO_SIGNUP_REDIRECT = '/camvio/welcome';

export function signupRequest(input: Partial<SignupInput>): SignupRequest {
  const email = (input.email || '').trim().toLowerCase();
  const consent = input.consent === true;
  if (!email) return { ok: false, reason: 'email required', email: '', data: { camvio: true, product: 'camvio' }, consent };
  if (!validRecipient(email)) return { ok: false, reason: 'invalid email', email: '', data: { camvio: true, product: 'camvio' }, consent };
  return { ok: true, reason: 'ok', email, data: { camvio: true, product: 'camvio' }, consent };
}

// One answer for every address, so the form cannot be used to discover who has an
// account. The wording is the product's, not the provider's.
export const SIGNUP_ANSWER = 'If that address can be used, a sign-in link is on its way.';

export function signupStatus(configured: boolean): { status: number; message: string } {
  return configured ? { status: 202, message: SIGNUP_ANSWER } : { status: 503, message: 'Signup is not configured on this build yet.' };
}
