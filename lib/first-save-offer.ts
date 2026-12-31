/**
 * The offer shown right after a guest saves their first job.
 *
 * The save itself must already be on the device before this appears: the offer is the reward for
 * the action, never a condition for it. Nothing here asks for an account, and "continue without an
 * account" is always on screen. Once a visitor declines, the offer is not shown again on that
 * browser; the small sync line takes over instead.
 */

export const FIRST_SAVE_OFFER_KEY = "carvio.first-save-offer.v1";

export type FirstSaveOfferLanguage = "he" | "en";
export type FirstSaveOfferState = "offer" | "quiet" | "hidden";

const clean = (value: unknown, limit = 120) => (typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, limit) : "");

export type FirstSaveOfferInput = {
  signedIn: boolean;
  configured: boolean;
  dismissed: boolean;
  role: string;
  company: string;
};

/**
 * "offer"  the inline card with the three choices.
 * "quiet"  the small sync line only, after the visitor declined once.
 * "hidden" nothing: a signed-in visitor, a save without a role/company, or no sign-in available.
 */
export function firstSaveOfferState(input: FirstSaveOfferInput): FirstSaveOfferState {
  if (input.signedIn) return "hidden";
  if (!clean(input.role) || !clean(input.company)) return "hidden";
  if (!input.configured) return "hidden";
  return input.dismissed ? "quiet" : "offer";
}

export type FirstSaveOfferCopy = { saved: string; role: string; value: string };

export function firstSaveOfferCopy(input: { language: FirstSaveOfferLanguage; role: string; company: string }): FirstSaveOfferCopy {
  const role = clean(input.role);
  const company = clean(input.company);
  if (input.language === "he") {
    return {
      saved: company ? `המשרה ב${company} נשמרה בהצלחה!` : "המשרה נשמרה בהצלחה!",
      role,
      value: "רוצה לגשת למשרות ששמרת גם מהטלפון וגם מהמחשב ולעקוב אחרי ההתקדמות שלך?",
    };
  }
  return {
    saved: company ? `Your job at ${company} has been saved!` : "Your job has been saved!",
    role,
    value: "Access your saved jobs on any device and keep track of your applications.",
  };
}

type ReadableStorage = Pick<Storage, "getItem">;
type WritableStorage = Pick<Storage, "setItem"> & Pick<Storage, "getItem">;

/** A stored "no thanks" is a real answer: it is kept until the visitor signs in or clears storage. */
export function readFirstSaveOfferDismissed(storage: ReadableStorage | null | undefined): boolean {
  try {
    return storage?.getItem(FIRST_SAVE_OFFER_KEY) === "dismissed";
  } catch {
    return false;
  }
}

export function rememberFirstSaveOfferDismissed(storage: WritableStorage | null | undefined): boolean {
  try {
    storage?.setItem(FIRST_SAVE_OFFER_KEY, "dismissed");
    return storage?.getItem(FIRST_SAVE_OFFER_KEY) === "dismissed";
  } catch {
    return false;
  }
}
