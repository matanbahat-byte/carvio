import assert from "node:assert/strict";
import { test } from "node:test";
import { countryEvent, countryFromEdge, reportDay } from "../lib/country-activity.ts";

test("country comes from Vercel's country header on hosted environments", () => {
  const headers = new Headers({ "x-vercel-ip-country": "IL", "x-country": "NL", "accept-language": "en-US" });
  assert.equal(countryFromEdge(headers, "production"), "IL");
  assert.equal(countryFromEdge(headers, "preview"), "IL");
  assert.equal(countryFromEdge(headers, "development"), null);
  for (const invalid of ["XX", "ZZ", "il", "IL, US", "Israel"]) {
    assert.equal(countryFromEdge(new Headers({ "x-vercel-ip-country": invalid }), "production"), null);
  }
  assert.equal(countryFromEdge(new Headers({ "accept-language": "he" }), "production"), null);
});

test("signed-in country collection projects only identifiers and tracked action kinds", () => {
  const id = "12345678-1234-4234-9234-123456789012";
  assert.deepEqual(countryEvent({ id, event_name: "session_started", properties: { country: "DE" } }), { id, kind: "visit" });
  assert.deepEqual(countryEvent({ id, event_name: "cv_analysis_completed" }), { id, kind: "tool_completion" });
  for (const event_name of ["session_heartbeat", "acquisition_attributed", "constructor", "__proto__"]) {
    assert.equal(countryEvent({ id, event_name }), null);
  }
  assert.equal(countryEvent({ id: "invalid", event_name: "session_started" }), null);
});

test("report date accepts past calendar dates and rejects normalized invalid dates", () => {
  assert.equal(reportDay("2024-02-29"), "2024-02-29");
  assert.equal(reportDay("2024-02-30"), reportDay());
  assert.equal(reportDay("2099-01-01"), reportDay());
});
