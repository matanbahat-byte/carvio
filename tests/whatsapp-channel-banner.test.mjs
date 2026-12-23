import assert from "node:assert/strict";
import { test } from "node:test";
import { claimWhatsAppBanner, dismissWhatsAppBanner, isWhatsAppBannerEvent, WHATSAPP_BANNER_EVENTS, WHATSAPP_BANNER_STORAGE_KEY } from "../lib/whatsapp-channel-banner.ts";
import { WHATSAPP_BANNER_COPY, WHATSAPP_CHANNEL_LINK, WHATSAPP_SHARE_LINK } from "../lib/whatsapp-channel-copy.ts";

const DAY = 86_400_000;
const now = Date.parse("2026-12-23T06:16:00Z");
const old = "2026-11-15T06:30:00Z";
const recent = new Date(now - 300_000).toISOString();
function storage() {
  const contents = new Map();
  return { getItem: (k) => contents.get(k) ?? null, setItem: (k, v) => contents.set(k, v) };
}

test("existing account gets one claim in seven days per local workspace", () => {
  const browser = storage();
  assert.equal(claimWhatsAppBanner(browser, old, now), "regular");
  assert.equal(claimWhatsAppBanner(browser, old, now), null);
  assert.equal(claimWhatsAppBanner(browser, old, now + 7 * DAY - 1), null);
  assert.equal(claimWhatsAppBanner(browser, old, now + 7 * DAY), "regular");
  assert.deepEqual(JSON.parse(browser.getItem(WHATSAPP_BANNER_STORAGE_KEY)), { seenAt: now + 7 * DAY });
});

test("signup welcome shares the normal cap and the skip starts a 30-day pause", () => {
  const browser = storage();
  const dismissedAt = now + 65_000;
  assert.equal(claimWhatsAppBanner(browser, recent, now), "welcome");
  assert.equal(claimWhatsAppBanner(browser, recent, now + 10_000), null);
  dismissWhatsAppBanner(browser, dismissedAt);
  assert.deepEqual(JSON.parse(browser.getItem(WHATSAPP_BANNER_STORAGE_KEY)), { seenAt: now, dismissedAt });
  assert.equal(claimWhatsAppBanner(browser, recent, dismissedAt + 7 * DAY), null);
  assert.equal(claimWhatsAppBanner(browser, recent, dismissedAt + 30 * DAY - 1), null);
  assert.equal(claimWhatsAppBanner(browser, recent, dismissedAt + 30 * DAY), "regular");
});

test("invalid or missing signup metadata does not create a welcome; blocked storage doesn't nag", () => {
  assert.equal(claimWhatsAppBanner(storage(), "", now), "regular");
  assert.equal(claimWhatsAppBanner(storage(), new Date(now + 1).toISOString(), now), "regular");
  const bad = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };
  assert.equal(claimWhatsAppBanner(bad, recent, now), null);
  assert.doesNotThrow(() => dismissWhatsAppBanner(bad, now));
});

test("only the four event names and the exact approved share destination", () => {
  assert.equal(WHATSAPP_BANNER_EVENTS.length, 4);
  for (const value of WHATSAPP_BANNER_EVENTS) assert.equal(isWhatsAppBannerEvent(value), true);
  for (const value of [null, 1, "guest_visit", "whatsapp_banner_view ", { event: "whatsapp_banner_view" }]) assert.equal(isWhatsAppBannerEvent(value), false);
  const share = new URL(WHATSAPP_SHARE_LINK);
  assert.equal(share.origin, "https://wa.me");
  assert.equal(share.pathname, "/");
  const message = share.searchParams.get("text");
  const urls = message.match(/https:\/\/\S+/g);
  assert.equal(urls[0], WHATSAPP_CHANNEL_LINK);
  const carvio = new URL(urls[1]);
  assert.equal(carvio.origin, "https://carvio-pi.vercel.app");
  assert.deepEqual(Object.fromEntries(carvio.searchParams), { workspace: "1", utm_source: "whatsapp_share", utm_medium: "organic", utm_campaign: "inapp_banner_dec2026" });
  assert.equal(WHATSAPP_BANNER_COPY.he.join, "להצטרפות לערוץ");
  assert.equal(WHATSAPP_BANNER_COPY.en.join, "Join the channel");
});
