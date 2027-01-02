// One account, two products. The tag decides which product's mail a person gets,
// and it is written server-side on the first CAMVIO sign-in: a value the browser
// sends is a claim, not a record.
export type CamvioProduct = 'carvio' | 'camvio';

export type ProductTag = { userId: string; product: CamvioProduct; taggedAt: string };

export type AlertConsent = {
  userId: string;
  product: CamvioProduct;
  consent: boolean;
  at: string;
  source: 'signup' | 'settings';
};

export const CAMVIO_CONSENT_SOURCE: AlertConsent['source'][] = ['signup', 'settings'];

// A CAMVIO email may only go to someone who signed in to CAMVIO. An account that
// only ever used CARVIO has no tag, and no tag means no CAMVIO mail.
export function hasCamvioTag(tags: ProductTag[], userId: string): boolean {
  return tags.some((tag) => tag.userId === userId && tag.product === 'camvio');
}

export function shouldSendCamvioMail(tags: ProductTag[], userId: string): boolean {
  return hasCamvioTag(tags, userId);
}

// Consent is per product, explicit, and recorded with its source. A CARVIO alert
// consent never counts for CAMVIO, which is what "per product" has to mean.
export function validConsent(input: Partial<AlertConsent>): { ok: boolean; reason: string } {
  if (!input.userId) return { ok: false, reason: 'no user' };
  if (input.product !== 'camvio') return { ok: false, reason: 'not a CAMVIO consent' };
  if (input.consent !== true) return { ok: false, reason: 'consent was not given' };
  if (!input.at || !Number.isFinite(Date.parse(input.at))) return { ok: false, reason: 'no timestamp' };
  if (!input.source || !CAMVIO_CONSENT_SOURCE.includes(input.source)) return { ok: false, reason: 'no source' };
  return { ok: true, reason: 'ok' };
}

// The one question every alert send asks: is this person tagged, and did they say
// yes for this product? Either answer missing, and nothing is sent.
export function alertEligible(tags: ProductTag[], consents: AlertConsent[], userId: string): { eligible: boolean; reason: string } {
  if (!shouldSendCamvioMail(tags, userId)) return { eligible: false, reason: 'no CAMVIO tag' };
  const consent = consents.filter((row) => row.userId === userId && row.product === 'camvio').at(-1);
  if (!consent) return { eligible: false, reason: 'no consent' };
  const check = validConsent(consent);
  if (!check.ok) return { eligible: false, reason: check.reason };
  return { eligible: true, reason: 'ok' };
}

// Withdrawing consent is a record of its own, not a deletion, so the history of
// what was allowed stays readable.
export function withdrawConsent(userId: string, at: string): AlertConsent {
  return { userId, product: 'camvio', consent: false, at, source: 'settings' };
}
