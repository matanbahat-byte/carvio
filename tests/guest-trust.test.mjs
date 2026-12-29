import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { classifyGuestRequest, matchesAgentEgress, summarizeTrust } from "../lib/guest-trust.ts";

const base = {
  userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36",
  acceptLanguage: "he-IL,he;q=0.9,en;q=0.8",
  secFetchSite: "same-origin",
  origin: "https://carviojobs.com",
  requestOrigin: "https://carviojobs.com",
  asn: null,
  ja4: null,
  ja4RequestCount: null,
  eventCount: 3,
  agentEgressMatch: false,
};

test("a real browser on our own origin with a language header reads as human", () => {
  const result = classifyGuestRequest(base);
  assert.equal(result.verdict, "human");
  assert.equal(result.isTest, false);
  assert.ok(result.signals.some(signal => signal.code === "browser_language_present"));
  assert.ok(result.signals.some(signal => signal.code === "same_origin_post"));
});

test("the burst fingerprint (no language header, single event) reads as automated", () => {
  const result = classifyGuestRequest({ ...base, acceptLanguage: null, eventCount: 1 });
  assert.equal(result.verdict, "automated");
  assert.equal(result.isTest, false, "automation is not our test traffic and must not be marked is_test");
  assert.ok(result.signals.some(signal => signal.code === "missing_language"));
});

test("missing language alone is not enough to call something automated", () => {
  const result = classifyGuestRequest({ ...base, acceptLanguage: null });
  assert.equal(result.verdict, "unclassified");
});

test("headless user agents are automated regardless of other signals", () => {
  const result = classifyGuestRequest({ ...base, userAgent: "Mozilla/5.0 HeadlessChrome/158.0.0.0 Safari/537.36" });
  assert.equal(result.verdict, "automated");
});

test("a cloud ASN with high TLS volume tips a borderline request to automated", () => {
  const result = classifyGuestRequest({ ...base, acceptLanguage: null, asn: "8075", ja4RequestCount: 120 });
  assert.equal(result.verdict, "automated");
  assert.ok(result.signals.some(signal => signal.code === "cloud_asn"));
  assert.ok(result.signals.some(signal => signal.code === "high_ja4_volume"));
});

test("only a known agent egress match sets isTest", () => {
  const result = classifyGuestRequest({ ...base, agentEgressMatch: true });
  assert.equal(result.isTest, true);
  assert.equal(result.verdict, "automated");
});

test("agent egress matching is per request and never uses country", () => {
  const fingerprints = [{ userAgentContains: "carvio-verify" }, { addressPrefixes: ["203.0.113."] }, { ja4Digests: ["t13d1011h2"] }];
  assert.equal(matchesAgentEgress({ userAgent: "Mozilla/5.0 carvio-verify", address: null, ja4: null }, fingerprints), true);
  assert.equal(matchesAgentEgress({ userAgent: "Mozilla/5.0", address: "203.0.113.9", ja4: null }, fingerprints), true);
  assert.equal(matchesAgentEgress({ userAgent: "Mozilla/5.0", address: null, ja4: "t13d1011h2" }, fingerprints), true);
  assert.equal(matchesAgentEgress({ userAgent: "Mozilla/5.0", address: "198.51.100.4", ja4: "t13d9999h2" }, fingerprints), false);
});

test("the summary keeps automation beside the numbers, never inside them", () => {
  const summary = summarizeTrust([
    { verdict: "human", isTest: false },
    { verdict: "human", isTest: false },
    { verdict: "automated", isTest: false },
    { verdict: "automated", isTest: false },
    { verdict: "automated", isTest: false },
    { verdict: "unclassified", isTest: false },
    { verdict: "automated", isTest: true },
  ]);
  assert.equal(summary.human, 2);
  assert.equal(summary.automated, 3);
  assert.equal(summary.unclassified, 1);
  assert.equal(summary.agentTest, 1);
  assert.equal(summary.automationShare, 0.6);
});

test("an empty day has no automation share instead of a zero", () => {
  assert.equal(summarizeTrust([]).automationShare, null);
});

test("the migration keeps the retention and reporting contract", async () => {
  const sql = await readFile(new URL("../supabase/migrations/20261229190000_guest_trust_classification.sql", import.meta.url), "utf8");
  assert.match(sql, /create table if not exists carvio_telemetry\.guest_request_trust/);
  assert.match(sql, /prune_guest_request_trust/);
  assert.match(sql, /make_interval\(days => p_days\)/);
  assert.match(sql, /extensions\.digest\(p_ip, 'sha256'\)/);
  assert.match(sql, /revoke all on carvio_telemetry\.guest_request_trust from public, anon, authenticated, service_role/);
  assert.match(sql, /create or replace view carvio_telemetry\.growth_daily_trust/);
  for (const column of ["human_visitors", "human_wau", "automated_visitors", "unclassified_requests", "agent_test_requests", "automation_share"]) {
    assert.match(sql, new RegExp(column), `${column} missing from the reporting view`);
  }
});
