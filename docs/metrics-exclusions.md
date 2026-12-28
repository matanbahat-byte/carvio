# Test and internal activity in Carvio metrics

Every number we report about growth, conversion, retention or alert demand has to drop Carvio's own accounts first. They are ordinary rows in `auth.users`, so a query that forgets them counts us as customers.

`lib/metrics-exclusions.ts` holds the list and the rules:

- `INTERNAL_ACCOUNTS`: the owner's account, every QA alias on our own mailbox, and the QA accounts deleted on 2026-12-28 (kept in the list so their historical rows stay excluded).
- `INTERNAL_ACCOUNT_PATTERNS`: `carvio.team+…`, `carvio.team@…`, `carvioqa@…`, so a new QA alias is excluded before anyone remembers to add it.
- `isInternalAccount(email)` and `filterExternalAccounts(rows)` for TypeScript paths.
- `INTERNAL_ACCOUNT_SQL` and `internalUserIdSql(column)` for SQL.

## Applying it

Accounts:

```sql
select count(*) filter (where email_confirmed_at is not null) as confirmed_external
from auth.users
where <INTERNAL_ACCOUNT_SQL>;
```

Rows that only carry a user id (`applications`, `product_events`, `job_radar_deliveries`, `job_radar_dispatches`, `user_workspaces`, `contacts`, the `next_step_*` tables):

```sql
select count(*) from public.product_events where <internalUserIdSql('user_id')>;
```

In the 22:00 report, the exclusion belongs in the source query, not in the sentence: a report that excludes afterwards still shows the inflated number in any chart built from the raw view.

## Deletion of test accounts

A test account is removed only with the owner's explicit word, only after proving it is ours, listing every row attached to it, and exporting the records (no password hashes) somewhere durable. Historical analytics stay: the account id is detached from the person, not from the day.
