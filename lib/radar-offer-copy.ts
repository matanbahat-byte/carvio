/**
 * The Job Radar offer that follows a search.
 *
 * It quotes the count the search actually returned, and it says which kind of match those jobs
 * are: direct matches, related roles, or nothing yet. A visitor whose search the index does not
 * cover gets no claim about results at all - the index covers Israel only, so "we found nothing"
 * would be untrue there.
 */

export type RadarOfferLanguage = "he" | "en";
export type RadarOfferState = "direct" | "related" | "empty" | "neutral";

const clean = (value: unknown, limit = 80) => (typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, limit) : "");
const count = (value: unknown) => (Number.isFinite(value) && Number(value) > 0 ? Math.floor(Number(value)) : 0);

export type RadarOfferInput = {
  language: RadarOfferLanguage;
  role: string;
  city?: string;
  country?: string;
  direct: number;
  related: number;
  covered: boolean;
};

export function radarOfferState(input: Pick<RadarOfferInput, "covered" | "direct" | "related">): RadarOfferState {
  if (!input.covered) return "neutral";
  if (count(input.direct) > 0) return "direct";
  if (count(input.related) > 0) return "related";
  return "empty";
}

export type RadarOfferCopy = { state: RadarOfferState; direct: number; related: number; headline: string; ask: string; cta: string; support: string };

function directHeadline(n: number, role: string, place: string, he: boolean) {
  if (he) {
    if (!role) return "מצאנו התאמות ישירות לחיפוש שלך.";
    return n === 1
      ? `מצאנו משרה אחת ${role} שמתאימה ישירות לחיפוש שלך ב${place}.`
      : `מצאנו ${n} משרות ${role} שמתאימות ישירות לחיפוש שלך ב${place}.`;
  }
  if (!role) return "We found direct matches for your search.";
  return n === 1 ? `We found 1 direct match for ${role} in ${place}.` : `We found ${n} direct matches for ${role} in ${place}.`;
}

export function radarOfferCopy(input: RadarOfferInput): RadarOfferCopy {
  const he = input.language === "he";
  const state = radarOfferState(input);
  const counts = { direct: count(input.direct), related: count(input.related) };
  const role = clean(input.role);
  const place = clean(input.city) || (he ? "ישראל" : clean(input.country) || "Israel");
  const cta = he ? "עדכנו אותי בחינם" : "Get free job alerts";
  const support = he ? "רק משרות חדשות ורלוונטיות. אפשר להפסיק בכל רגע." : "Only new, relevant jobs. You can stop at any time.";
  if (state === "direct") {
    return {
      state,
      ...counts,
      headline: directHeadline(count(input.direct), role, place, he),
      ask: he ? "רוצה לקבל עדכון כשמתפרסמות משרות חדשות שמתאימות לך?" : "Get notified when new matching jobs are published.",
      cta,
      support,
    };
  }
  if (state === "related") {
    return {
      state,
      ...counts,
      headline: he ? "מצאנו משרות קרובות לחיפוש שלך." : "We found related jobs for your search.",
      ask: he ? "רוצה לקבל עדכון כשנפתחת משרה מתאימה יותר?" : "Want an update when a better match opens?",
      cta,
      support,
    };
  }
  if (state === "empty") {
    return {
      state,
      ...counts,
      headline: he ? "עדיין לא מצאנו משרה מתאימה לחיפוש הזה." : "We have not found a matching job for this search yet.",
      ask: he ? "נוכל לעדכן אותך כשמשרה חדשה תתפרסם?" : "We can let you know when a new one is published.",
      cta,
      support,
    };
  }
  return {
    state,
    ...counts,
    headline: he ? (role ? `רוצה לדעת כשמתפרסמת משרה חדשה של ${role}?` : "רוצה לדעת כשמתפרסמת משרה חדשה שמתאימה לחיפוש שלך?") : role ? `Want to know when a new ${role} job is published?` : "Want to know when a new job matching your search is published?",
    ask: he ? "נשלח לך עדכון כשנמצא משהו מתאים." : "We will email you when something matches.",
    cta,
    support,
  };
}
