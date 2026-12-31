import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { guestCookie, verifiedGuestCookie } from "../lib/guest-cookie.ts";

const secret = "test-only-secret".repeat(5);

test("a cookie the browser actually holds verifies; a missing or forged one does not", () => {
  const issued = guestCookie(secret);
  assert.equal(verifiedGuestCookie(secret, issued.value)?.id, issued.id);
  assert.equal(verifiedGuestCookie(secret, undefined), null);
  assert.equal(verifiedGuestCookie(secret, ""), null);
  assert.equal(verifiedGuestCookie(secret, issued.id), null);
  assert.equal(verifiedGuestCookie(secret, issued.value + "x"), null);
  assert.equal(verifiedGuestCookie(secret, issued.value.slice(0, -1) + (issued.value.endsWith("0") ? "1" : "0")), null);
  assert.equal(verifiedGuestCookie("another-secret".repeat(4), issued.value), null);
  assert.notEqual(guestCookie(secret).id, guestCookie(secret).id);
});

test("the identify route links only a visitor the browser already holds", async () => {
  const route = await readFile(new URL("../app/api/guest-events/route.ts", import.meta.url), "utf8");
  const start = route.indexOf('if(Object.hasOwn(input,"action"))');
  const end = route.indexOf("if(!Array.isArray(input.events)");
  assert.ok(start > -1 && end > start, "identify branch is present");
  const identify = route.slice(start, end);
  assert.match(identify, /verifiedGuestCookie\(config\.secret,request\.cookies\.get\("carvio_guest"\)\?\.value\)/);
  // The response is unchanged; the outcome is now logged first, so the guard is read as a block.
  assert.match(identify, /if\(!visitor\)\{outcome\("no_guest_cookie"\);return reply\(200,\{linked:false,skipped:"no-guest-cookie"\}\);\}/);
  assert.ok(identify.indexOf("skipped:") < identify.indexOf("carvio_collect_guest"), "the no-cookie guard runs before the collector call");
});

test("a signed-in mount that never saw a guest transition still asks the server to link", async () => {
  const client = await readFile(new URL("../components/guest-analytics.tsx", import.meta.url), "utf8");
  assert.match(client, /signedIn&&\(mode==="guest"\|\|mode==="pending"\)&&identify\(\)/);
  assert.match(client, /let mode:"pending"\|"guest"\|"signed"="pending"/);
});
