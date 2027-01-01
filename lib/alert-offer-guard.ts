/**
 * "No thanks" has to mean something.
 *
 * The post-search alert offer is rendered on every search page load, and the dismiss button only
 * set component state — so the same person was asked again on the next search, and the one after
 * that. The brief is explicit: do not block the search and do not nag.
 *
 * This keeps one small record per device: when the offer was declined. Inside the cooldown the
 * offer is not rendered again, and the ordinary "manage alerts" control stays available, so a
 * person who changes their mind is never locked out — only left alone.
 */
export const ALERT_OFFER_KEY = "carvio.alert-offer.v1";
export const ALERT_OFFER_COOLDOWN_DAYS = 30;

export type AlertOfferRecord = { declinedAt: number | null };

type Readable = { getItem(key: string): string | null };

export function readAlertOffer(storage: Readable | null | undefined): AlertOfferRecord {
  if (!storage) return { declinedAt: null };
  try {
    const raw = storage.getItem(ALERT_OFFER_KEY);
    if (!raw || raw.length > 200) return { declinedAt: null };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const declinedAt = typeof parsed.declinedAt === "number" && Number.isFinite(parsed.declinedAt) ? parsed.declinedAt : null;
    return { declinedAt };
  } catch {
    return { declinedAt: null };
  }
}

export function shouldOfferAlert(record: AlertOfferRecord, now = Date.now(), cooldownDays = ALERT_OFFER_COOLDOWN_DAYS): boolean {
  if (!record.declinedAt) return true;
  const cooldown = cooldownDays * 24 * 60 * 60 * 1000;
  // A clock that went backwards must not lock the offer away for good.
  if (record.declinedAt > now) return true;
  return now - record.declinedAt >= cooldown;
}

export function alertOfferDeclinedValue(now = Date.now()): string {
  return JSON.stringify({ declinedAt: now } satisfies AlertOfferRecord);
}
