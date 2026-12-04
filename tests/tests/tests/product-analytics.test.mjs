import test from "node:test";
import assert from "node:assert/strict";
import { isInternalAnalyticsUser } from "../lib/product-analytics.ts";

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
