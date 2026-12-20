import test from "node:test";
import assert from "node:assert/strict";
import { acquisitionChannel, activeDurationBucket, isInternalAnalyticsUser, isReturningVisit, localDateKey, sanitizeAnalyticsProperties } from "../lib/product-analytics.ts";

test("analytics properties keep funnel dimensions and remove personal content", () => {
  assert.deepEqual(
    sanitizeAnalyticsProperties({
      screen: "applications",
      status: "Applied",
      sourceType: "Company careers",
      company: "Private company",
      role: "Private role",
      email: "person@example.com",
      draft: "Private message",
    }),
    { screen: "applications", status: "Applied", sourceType: "Company careers" },
  );
});

test("acquisition attribution remains coarse and never stores full URLs", () => {
  assert.equal(acquisitionChannel("?utm_source=linkedin&utm_campaign=private-name", ""), "linkedin");
  assert.equal(acquisitionChannel("?utm_source=whatsapp", ""), "whatsapp");
  assert.equal(acquisitionChannel("?workspace=1&utm_source=community&utm_medium=referral&utm_campaign=job_search_reset", ""), "community");
  assert.equal(acquisitionChannel("?utm_source=linkedin&utm_medium=organic_social&utm_campaign=job_search_reset", ""), "linkedin");
  assert.equal(acquisitionChannel("?utm_source=facebook&utm_medium=organic_social&utm_campaign=job_search_reset", ""), "facebook");
  assert.equal(acquisitionChannel("", "https://www.google.com/search?q=carvio"), "search");
  assert.equal(acquisitionChannel("", ""), "direct");
});

test("duration buckets retain only coarse engagement ranges", () => {
  assert.equal(activeDurationBucket(29), "under_30s");
  assert.equal(activeDurationBucket(30), "30s_to_2m");
  assert.equal(activeDurationBucket(900), "15m_plus");
});

test("return-visit day keys use the browser local calendar", () => {
  const local = new Date(2026, 10, 14, 23, 30);
  assert.equal(localDateKey(local), "2026-11-14");
});

test("return prompt appears only after a visit on an earlier local day", () => {
  assert.equal(isReturningVisit(null, "2026-11-14"), false);
  assert.equal(isReturningVisit("2026-11-14", "2026-11-14"), false);
  assert.equal(isReturningVisit("2026-11-13", "2026-11-14"), true);
});


test("analytics properties reject nonfinite numbers and oversized values", () => {
  assert.deepEqual(sanitizeAnalyticsProperties({
    activeSeconds: Infinity,
    count: Number.NaN,
    method: "x".repeat(129),
    screen: "search",
    days: 7,
    readiness: false,
  }), { screen: "search", days: 7, readiness: false });
});

test("internal brand and QA inboxes are excluded from user analytics", () => {
  assert.equal(isInternalAnalyticsUser("carvio.team@gmail.com"), true);
  assert.equal(isInternalAnalyticsUser("CARVIO.TEAM@gmail.com"), true);
  assert.equal(isInternalAnalyticsUser("carvio.team+qa30nov@gmail.com"), true);
  assert.equal(isInternalAnalyticsUser(" carvio.team+qa1@gmail.com "), true);
});

test("regular and lookalike addresses are not excluded", () => {
  assert.equal(isInternalAnalyticsUser("user@gmail.com"), false);
  assert.equal(isInternalAnalyticsUser("evilcarvio.team@gmail.com"), false);
  assert.equal(isInternalAnalyticsUser("carvio.team@gmail.com.evil.example"), false);
  assert.equal(isInternalAnalyticsUser("carvio.team@other.com"), false);
  assert.equal(isInternalAnalyticsUser(""), false);
  assert.equal(isInternalAnalyticsUser(null), false);
  assert.equal(isInternalAnalyticsUser(undefined), false);
});

test("guest channel attribution never copies UTM values, URL paths or referrer query", async () => {
  const { guestAttribution, guestChannel } = await import("../lib/product-analytics.ts");
  assert.equal(guestAttribution("?utm_source=linkedin&utm_campaign=private"), "linkedin");
  assert.equal(guestAttribution("?utm_source=private@example.com&utm_medium=email"), "email");
  assert.equal(guestAttribution("", "https://example.com/linkedin.com?q=person"), "referral");
  assert.equal(guestAttribution("", "https://www.google.co.il/search?q=private"), "search");
  assert.equal(guestAttribution(), "direct");
  assert.equal(guestChannel("person@example.com"), null);
  assert.equal(guestChannel("toString"), null);
});

test('email is a coarse traffic source, independent of Radar authentication', () => {
  assert.equal(acquisitionChannel('?utm_source=email'), 'email');
  assert.equal(acquisitionChannel('?utm_source=job_radar&utm_medium=email&token=synthetic'), 'email');
  assert.equal(acquisitionChannel('?token=synthetic'), 'direct');
  assert.equal(acquisitionChannel('', 'https://m.facebook.com/private'), 'facebook');
  assert.equal(acquisitionChannel('', 'https://linkedin.com.example.test/'), 'referral');
  assert.equal(acquisitionChannel('', 'https://carvio.example.test/find?q=private', 'https://carvio.example.test'), 'direct');
});
