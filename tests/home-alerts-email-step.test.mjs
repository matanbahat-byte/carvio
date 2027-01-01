import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("../components/job-alerts-landing.tsx", import.meta.url), "utf8");

test("the alerts form asks for the email instead of navigating a guest away", () => {
  // The old handler treated a missing email like a missing Supabase client and sent the visitor to
  // the signed-out workspace, so "continue to turn on alerts" ended on a sign-in banner.
  assert.match(source, /if \(supabase && !email\.trim\(\)\) \{/);
  assert.match(source, /emailRef\.current\?\.focus\(\)/);
  assert.match(source, /if \(!supabase\) \{ window\.location\.assign/);
  assert.doesNotMatch(source, /if \(!supabase \|\| !email\.trim\(\)\)/);
});

test("the missing-email message is inline, announced and bilingual", () => {
  assert.match(source, /role="alert" className="text-sm font-bold text-\[#a3271f\]"/);
  assert.match(source, /כדי להפעיל התראות צריך מייל לאישור/);
  assert.match(source, /Alerts need an email to confirm/);
  assert.match(source, /aria-invalid=\{emailError \? true : undefined\}/);
});

test("the submit label always says what the button does", () => {
  assert.match(source, /t\("שלחו לי קישור לאישור", "Email me a confirmation link"\)\}<\/button>/);
  assert.doesNotMatch(source, /להמשיך להפעלת ההתראות", "Continue to turn on alerts"/);
});
