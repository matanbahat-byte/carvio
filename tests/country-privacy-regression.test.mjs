import assert from "node:assert/strict";
import { test } from "node:test";
import { countryEvent, countryFromEdge } from "../lib/country-activity.ts";

test("country collection ignores client locale, forwarded IP and arbitrary country headers", () => {
  const headers = new Headers({
    "accept-language": "he-IL",
    "x-forwarded-for": "192.0.2.1",
    "x-country": "IL",
    "cf-ipcountry": "NL"
  });
  assert.equal(countryFromEdge(headers, "production"), null);
  headers.set("x-vercel-ip-country", "NL");
  assert.equal(countryFromEdge(headers, "preview"), "NL");
  for (const env of [undefined, "test", "development", "local"]) {
    assert.equal(countryFromEdge(headers, env), null);
  }
});

test("country event projection drops sensitive and untrusted properties", () => {
  const id = "12345678-1234-4234-9234-123456789012";
  const input = { id, event_name: "search_submitted", email: "example@example.invalid",
    ip: "192.0.2.1", country: "IL", properties: { query: "private search", cv: "private CV" } };
  assert.deepEqual(countryEvent(input), { id, kind: "search" });
  for (const value of [null, undefined, 42, [], {}, { id, event_name: "toString" },
    { id, event_name: "hasOwnProperty" }, { id, event_name: "unknown" }]) {
    assert.equal(countryEvent(value), null);
  }
});

test("rejects malformed country codes and event IDs", () => {
  for (const code of ["XX", "ZZ", "AA", "QQ", "EU", "UK", "XK", "il", "ISR", "1L", ""]) {
    assert.equal(countryFromEdge(new Headers({"x-vercel-ip-country": code}), "preview"), null);
  }
  for (const id of ["", "not-a-uuid", 123, null]) {
    assert.equal(countryEvent({id, event_name: "session_started"}), null);
  }
});

test("accepts assigned country codes in both Vercel environments", () => {
  for (const code of ["IL", "NL", "US", "GB", "AX", "BQ", "PS", "TW"]) {
    for (const env of ["production", "preview"]) {
      assert.equal(countryFromEdge(new Headers({"x-vercel-ip-country": code}), env), code);
    }
  }
});
