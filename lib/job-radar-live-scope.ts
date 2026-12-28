// Owner-only live scope for the Supabase-native radar sender.
//
// A live run normally sends to every enabled, due subscriber. RADAR_LIVE_ONLY_USER_IDS narrows a
// live run to an explicit list of user ids, which is how a single-inbox proof can run against the
// real send window without touching subscribers. Unset means normal behaviour; set-but-unusable
// means refuse to run at all (fail closed), never "ignore and send to everyone".
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type RadarLiveScope = {users: string[]; invalid: boolean};

export function radarLiveOnlyUsers(env: (key: string) => string | undefined): RadarLiveScope {
  const raw = (env('RADAR_LIVE_ONLY_USER_IDS') || '').trim();
  if (!raw) return {users: [], invalid: false};
  const parts = raw.split(',').map(value => value.trim()).filter(Boolean);
  const users = parts.filter(value => UUID.test(value));
  // Any malformed entry poisons the whole list: a typo must never widen a scoped run.
  return {users, invalid: parts.length === 0 || users.length !== parts.length};
}
