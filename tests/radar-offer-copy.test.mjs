import assert from "node:assert/strict";
import test from "node:test";

import { radarOfferCopy, radarOfferState } from "../lib/radar-offer-copy.ts";

const base = { language: "he", role: "HR Business Partner", city: "", country: "Israel", direct: 11, related: 38, covered: true };

test("the offer names the kind of match the search really returned", () => {
  assert.equal(radarOfferState({ covered: true, direct: 11, related: 38 }), "direct");
  assert.equal(radarOfferState({ covered: true, direct: 0, related: 38 }), "related");
  assert.equal(radarOfferState({ covered: true, direct: 0, related: 0 }), "empty");
  assert.equal(radarOfferState({ covered: false, direct: 0, related: 0 }), "neutral");
});

test("the headline quotes the real direct count, in both languages", () => {
  assert.equal(radarOfferCopy(base).headline, "מצאנו 11 משרות HR Business Partner שמתאימות ישירות לחיפוש שלך בישראל.");
  assert.equal(radarOfferCopy({ ...base, language: "en" }).headline, "We found 11 direct matches for HR Business Partner in Israel.");
  assert.equal(radarOfferCopy({ ...base, direct: 1 }).headline, "מצאנו משרה אחת HR Business Partner שמתאימה ישירות לחיפוש שלך בישראל.");
  assert.equal(radarOfferCopy({ ...base, direct: 1, language: "en" }).headline, "We found 1 direct match for HR Business Partner in Israel.");
});

test("a city search names the city instead of the country", () => {
  assert.equal(radarOfferCopy({ ...base, city: "Tel Aviv" }).headline, "מצאנו 11 משרות HR Business Partner שמתאימות ישירות לחיפוש שלך בTel Aviv.");
});

test("related-only and empty searches get their own wording, never a direct-match claim", () => {
  const related = radarOfferCopy({ ...base, direct: 0 });
  assert.equal(related.state, "related");
  assert.match(related.headline, /קרובות/);
  assert.doesNotMatch(related.headline, /ישירות/);
  const empty = radarOfferCopy({ ...base, direct: 0, related: 0 });
  assert.equal(empty.state, "empty");
  assert.match(empty.headline, /עדיין לא מצאנו/);
});

test("an uncovered country is never told the search found nothing", () => {
  const neutral = radarOfferCopy({ ...base, direct: 0, related: 0, covered: false });
  assert.equal(neutral.state, "neutral");
  assert.doesNotMatch(neutral.headline, /לא מצאנו/);
  assert.match(neutral.headline, /HR Business Partner/);
  assert.equal(neutral.direct, 0);
});

test("the call to action and the promise stay the approved ones, and the counts are never negative", () => {
  const copy = radarOfferCopy({ ...base, direct: -4, related: Number.NaN });
  assert.equal(copy.cta, "עדכנו אותי בחינם");
  assert.equal(copy.support, "רק משרות חדשות ורלוונטיות. אפשר להפסיק בכל רגע.");
  assert.equal(copy.direct, 0);
  assert.equal(copy.related, 0);
  assert.equal(copy.state, "empty");
  assert.equal(radarOfferCopy({ ...base, language: "en" }).cta, "Get free job alerts");
});
