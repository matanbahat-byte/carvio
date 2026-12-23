export const WHATSAPP_BANNER_STORAGE_KEY = "carvio.whatsapp-channel-banner.v1";
const DAY = 86_400_000;
const SHOW_INTERVAL = 7 * DAY;
const DISMISS_INTERVAL = 30 * DAY;

type BannerStorage = Pick<Storage, "getItem" | "setItem">;

function readBanner(storage: BannerStorage) {
  const raw = storage.getItem(WHATSAPP_BANNER_STORAGE_KEY);
  if (!raw || raw.length > 150) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const { seenAt, dismissedAt } = value as Record<string, unknown>;
    return {
      seenAt: typeof seenAt === "number" && Number.isSafeInteger(seenAt) && seenAt > 0 ? seenAt : undefined,
      dismissedAt: typeof dismissedAt === "number" && Number.isSafeInteger(dismissedAt) && dismissedAt > 0 ? dismissedAt : undefined,
    };
  } catch { return {}; }
}

// The workspace is already locked to one authenticated account per browser.
// This key stores timestamps only, without copying an account ID or an email.
export function claimWhatsAppBanner(storage: BannerStorage, createdAt: string, now = Date.now()): "welcome" | "regular" | null {
  try {
    const data = readBanner(storage);
    if (data.dismissedAt && now - data.dismissedAt < DISMISS_INTERVAL) return null;
    if (data.seenAt && now - data.seenAt < SHOW_INTERVAL) return null;
    storage.setItem(WHATSAPP_BANNER_STORAGE_KEY, JSON.stringify({ seenAt: now }));
    const age = now - Date.parse(createdAt);
    return !data.seenAt && age >= 0 && age < DAY ? "welcome" : "regular";
  } catch { return null; } // Don't show a card we can't reliably cap or dismiss.
}

export function dismissWhatsAppBanner(storage: BannerStorage, now = Date.now()) {
  try { storage.setItem(WHATSAPP_BANNER_STORAGE_KEY, JSON.stringify({ ...readBanner(storage), dismissedAt: now })); }
  catch { /* Still dismiss in the current visit. */ }
}

export const WHATSAPP_BANNER_EVENTS = [
  "whatsapp_banner_view", "whatsapp_banner_click", "whatsapp_share_click", "whatsapp_banner_dismiss",
] as const;
export type WhatsAppBannerEvent = typeof WHATSAPP_BANNER_EVENTS[number];

export function isWhatsAppBannerEvent(value: unknown): value is WhatsAppBannerEvent {
  return WHATSAPP_BANNER_EVENTS.some((event) => value === event);
}
