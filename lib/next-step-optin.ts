// Browser-side helpers for the reminder opt-in checkbox. The checkbox is unchecked by default.
// Before sign-in the choice is only a local "pending" flag. It becomes a stored consent only after a real
// (non-anonymous) sign-in, when the user's own session calls save_next_step_optin.
export const NEXT_STEP_PENDING_KEY = 'carvio.next-step-optin.v1';
type Store = {getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void};
export function setPendingNextStepOptin(store: Store, wanted: boolean) {
  try { if (wanted) store.setItem(NEXT_STEP_PENDING_KEY, '1'); else store.removeItem(NEXT_STEP_PENDING_KEY); } catch { /* sign-in still works without it */ }
}
export const hasPendingNextStepOptin = (store: Store) => { try { return store.getItem(NEXT_STEP_PENDING_KEY) === '1'; } catch { return false; } };
export async function flushPendingNextStepOptin(
  client: {rpc: (name: string, args: Record<string, unknown>) => PromiseLike<{error: unknown}>},
  user: {email_confirmed_at?: string | null; is_anonymous?: boolean} | null | undefined,
  language: 'he' | 'en', store: Store,
): Promise<'saved' | 'none' | 'failed'> {
  if (!user?.email_confirmed_at || user.is_anonymous || !hasPendingNextStepOptin(store)) return 'none';
  const {error} = await client.rpc('save_next_step_optin', {p_enabled: true, p_language: language});
  if (error) return 'failed'; // keep the pending flag so a later load can retry
  try { store.removeItem(NEXT_STEP_PENDING_KEY); } catch { /* nothing to clear */ }
  return 'saved';
}
export const nextStepConsentText = (language: 'he' | 'en') => language === 'he'
  ? 'כן, שלחו לי למייל תזכורת קצרה למחרת, "הצעד הבא שלך להיום". אפשר להפסיק בלחיצה אחת בכל מייל.'
  : 'Yes, email me a short reminder the next day, "your next step for today". I can stop it with one click in any email.';
