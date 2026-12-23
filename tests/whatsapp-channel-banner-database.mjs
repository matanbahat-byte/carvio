// Run against disposable PostgreSQL/PGlite only, using the real guest and country schema migrations.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { WHATSAPP_BANNER_EVENTS } from "../lib/whatsapp-channel-banner.ts";
const path = process.env.CARVIO_PGLITE_MODULE;
const { PGlite } = await import(path || "@electric-sql/pglite");
const { pgcrypto } = await import(path ? new URL("./contrib/pgcrypto.js", pathToFileURL(path)).href : "@electric-sql/pglite/contrib/pgcrypto");
const db = new PGlite({ extensions: { pgcrypto } });
const key = "synthetic-fixture-key-does-not-access-any-live-service";
const ip = "b".repeat(64);
const count = async (name, test = false, rateKey = ip, gatewayKey = key) => (
  await db.query("select public.carvio_count_whatsapp_banner($1,$2,$3,$4) as result", [name, rateKey, test, gatewayKey])
).rows[0].result;
try {
  await db.exec(`create role anon; create role authenticated; create schema auth; create schema extensions;
    create extension pgcrypto with schema extensions;
    create table auth.users (id uuid primary key, created_at timestamptz not null default now(), email_confirmed_at timestamptz, is_anonymous boolean not null default false);
    create function auth.uid() returns uuid language sql stable as 'select null::uuid';`);
  for (const migration of ["20261129043235_guest_funnel_preview.sql", "20261204203000_country_activity.sql", "20261223070000_whatsapp_banner_counts.sql"]) {
    await db.exec(await readFile(new URL(`../supabase/migrations/${migration}`, import.meta.url), "utf8"));
  }
  await db.query("insert into carvio_telemetry.config values ('gateway', encode(extensions.digest($1, 'sha256'), 'hex'))", [key]);
  await db.exec("set role anon");
  await assert.rejects(count("guest_visit"), { code: "22023" });
  await assert.rejects(count(null), { code: "22023" });
  await assert.rejects(count(WHATSAPP_BANNER_EVENTS[0], false, "192.0.2.1"), { code: "22023" });
  await assert.rejects(count(WHATSAPP_BANNER_EVENTS[0], false, ip, "bad-key"), { code: "42501" });
  await assert.rejects(db.exec("select * from carvio_telemetry.whatsapp_banner_daily"), { code: "42501" });
  for (const name of WHATSAPP_BANNER_EVENTS) assert.deepEqual(await count(name), { accepted: true });
  assert.deepEqual(await count(WHATSAPP_BANNER_EVENTS[0]), { accepted: true });
  assert.deepEqual(await count(WHATSAPP_BANNER_EVENTS[0], true), { accepted: true });
  await db.exec("reset role");
  const { rows } = await db.query("select event_name, is_test, total from carvio_telemetry.whatsapp_banner_daily order by is_test, event_name");
  assert.equal(rows.length, 5);
  assert.deepEqual(rows.filter(row => row.total === 2), [{ event_name: WHATSAPP_BANNER_EVENTS[0], is_test: false, total: 2 }]);
  assert.equal((await db.query("select count(*) as count from carvio_telemetry.visitors")).rows[0].count, 0);
  assert.equal((await db.query("select count(*) as count from carvio_telemetry.events")).rows[0].count, 0);
  await db.query("update carvio_telemetry.limits set used=120 where bucket=$1", ["whatsapp:ip:" + ip]);
  await db.exec("set role anon");
  assert.deepEqual(await count(WHATSAPP_BANNER_EVENTS[1]), { limited: true });
  await db.exec("reset role");
  assert.deepEqual((await db.query("select event_name, is_test, total from carvio_telemetry.whatsapp_banner_daily order by is_test, event_name")).rows, rows);
  console.log("PASS: real schema, exact allowlist and gateway authorization, dev/prod split, no visitor or account rows, shared rate limits");
} finally { await db.close(); }
