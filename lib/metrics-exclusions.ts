/**
 * Accounts that must never count as growth, conversion, retention or alert demand.
 *
 * Carvio's own accounts, QA aliases on our mailbox and the owner's account are real
 * rows in auth.users, so any metric that reads accounts, applications, product events
 * or Radar deliveries has to drop them first. Keep this list as the single source of
 * truth: the SQL predicate below is generated from it, so a query and the TypeScript
 * path can never disagree.
 *
 * Deleted QA accounts stay listed here with `deletedOn` so historical rows that still
 * reference them (analytics kept as test activity) are excluded too.
 */
export type InternalAccountReason = 'owner' | 'qa' | 'internal-tooling';

export type InternalAccount = {
  email: string;
  reason: InternalAccountReason;
  /** First day this account existed, Israel date. */
  since: string;
  /** Set when the account was removed from production auth; its history stays excluded. */
  deletedOn?: string;
  note?: string;
};

export const INTERNAL_ACCOUNTS: InternalAccount[] = [
  { email: 'matanbahat@gmail.com', reason: 'owner', since: '2026-07-19', note: 'Founder account. Counted as internal activity, never deleted.' },
  { email: 'carvio.team+qa28dec@gmail.com', reason: 'qa', since: '2026-12-28', deletedOn: '2026-12-28', note: 'Signup E2E, deleted after the check.' },
  { email: 'carvio.team+qa28dec-prod@gmail.com', reason: 'qa', since: '2026-12-28', deletedOn: '2026-12-28', note: 'SMTP sender test, deleted after the check.' },
  { email: 'carvio.team+qa28dec-email-he@gmail.com', reason: 'qa', since: '2026-12-28', deletedOn: '2026-12-28', note: 'Confirmation email test, deleted after the check.' },
  { email: 'carvio.team+qa-sync-20261126@gmail.com', reason: 'qa', since: '2026-11-26' },
  { email: 'carvio.team+carvioqa-423fd717@gmail.com', reason: 'qa', since: '2026-11-26' },
  { email: 'carvio.team+carvioqa-549e3ae2@gmail.com', reason: 'qa', since: '2026-11-26' },
  { email: 'carvio.team+qa1@gmail.com', reason: 'qa', since: '2026-11-27' },
  { email: 'carvio.team+qa2@gmail.com', reason: 'qa', since: '2026-11-29' },
  { email: 'carvio.team+qa30nov@gmail.com', reason: 'qa', since: '2026-11-30' },
  { email: 'carvio.team+qa03dec@gmail.com', reason: 'qa', since: '2026-12-03' },
  { email: 'carvio.team+qa04dec@gmail.com', reason: 'qa', since: '2026-12-04' },
  { email: 'carvio.team+qa26dec-p0@gmail.com', reason: 'qa', since: '2026-12-26' },
  { email: 'carvio.team+test20261227@gmail.com', reason: 'qa', since: '2026-12-27' },
  { email: 'carvioqa@gmail.com', reason: 'qa', since: '2026-12-26', note: 'Google-provider QA account.' },
  { email: 'carvioqa28a@yopmail.com', reason: 'qa', since: '2026-12-28', deletedOn: '2026-12-28', note: 'Audit 19:38-19:44, deleted.' },
  { email: 'carvioqa28b@mailinator.com', reason: 'qa', since: '2026-12-28', deletedOn: '2026-12-28', note: 'Audit 19:38-19:44, deleted.' },
  { email: 'yigora5013@beykoo.com', reason: 'qa', since: '2026-12-28', deletedOn: '2026-12-28', note: 'Audit 19:38-19:44, deleted.' },
  { email: 'carvioqa1@guerrillamailblock.com', reason: 'qa', since: '2026-12-28', note: 'Audit 19:38-19:44. Still in production, unconfirmed, awaiting the owner\'s word to delete.' },
];

/** Patterns that cover any future alias on our own mailbox, so a new QA account cannot leak into a metric. */
export const INTERNAL_ACCOUNT_PATTERNS: RegExp[] = [/^carvio\.team\+/i, /^carvioqa/i, /^carvio\.team@/i];

const normalise = (email: string | null | undefined) => (email || '').trim().toLowerCase();

export function isInternalAccount(email: string | null | undefined): boolean {
  const value = normalise(email);
  if (!value) return false;
  if (INTERNAL_ACCOUNTS.some(account => account.email.toLowerCase() === value)) return true;
  return INTERNAL_ACCOUNT_PATTERNS.some(pattern => pattern.test(value));
}

/** Keep only rows that belong to real external people. Rows without an email are not counted as external. */
export function filterExternalAccounts<T extends { email?: string | null }>(rows: T[]): T[] {
  return rows.filter(row => Boolean(normalise(row.email)) && !isInternalAccount(row.email));
}

const sqlLiteral = (value: string) => `'${value.replace(/'/g, "''")}'`;

/**
 * SQL predicate for aggregate views, reports and one-off reads. Apply it wherever an
 * account-level source (auth.users, applications, product_events, job_radar_deliveries,
 * user_workspaces) is turned into a number a person will read.
 */
export const INTERNAL_ACCOUNT_SQL = [
  `lower(coalesce(email, '')) not in (${INTERNAL_ACCOUNTS.map(account => sqlLiteral(account.email.toLowerCase())).join(', ')})`,
  "lower(coalesce(email, '')) not like 'carvio.team+%'",
  "lower(coalesce(email, '')) not like 'carvioqa%'",
  "lower(coalesce(email, '')) not like 'carvio.team@%'",
  "coalesce(email, '') <> ''",
].join(' and ');

/** Same predicate for a joined user id, for tables that only carry `user_id`. */
export function internalUserIdSql(userIdColumn: string) {
  const safe = /^[a-z_][a-z0-9_.]*$/i.test(userIdColumn) ? userIdColumn : 'user_id';
  return `${safe} not in (select id from auth.users where not (${INTERNAL_ACCOUNT_SQL}))`;
}
