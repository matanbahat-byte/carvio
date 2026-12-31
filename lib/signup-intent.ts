import { emitProductEvent, flushAnalytics } from "./product-analytics.ts";

/**
 * One signup intent per click, whichever component starts the sign-in.
 *
 * The find page's offer and the account panel both call this from the same click: the offer's
 * onBeforeSignIn runs first and names the entry point, the panel's own call is swallowed. A
 * visitor who retries after an error is a new intent once the window has passed.
 */
export const SIGNUP_STARTED_KEY = "carvio.signup-started.v1";
const DEDUPE_MS = 15_000;

export function emitSignupStarted(screen: string, now = Date.now()): boolean {
  try {
    const raw = window.sessionStorage.getItem(SIGNUP_STARTED_KEY);
    if (raw) {
      const previous = JSON.parse(raw) as { at?: number };
      if (typeof previous?.at === "number" && now - previous.at >= 0 && now - previous.at < DEDUPE_MS) return false;
    }
    window.sessionStorage.setItem(SIGNUP_STARTED_KEY, JSON.stringify({ screen, at: now }));
  } catch {
    // Storage can be blocked. Record the intent anyway: a duplicate is better than a blind spot.
  }
  emitProductEvent("signup_started", { screen });
  return true;
}

/** Record the intent, then make sure the queue has sent it before the page navigates away. */
export async function emitSignupStartedAndFlush(screen: string): Promise<void> {
  emitSignupStarted(screen);
  await flushAnalytics();
}

/**
 * Same, for a caller that cannot wait: the delivery fetch is created with keepalive, so a request
 * started here still completes while the browser navigates to the identity provider.
 */
export function flushSignupStarted(): void {
  void flushAnalytics();
}
