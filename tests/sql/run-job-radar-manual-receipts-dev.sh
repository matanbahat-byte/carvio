#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
root=${PG_TEST_DIST:?set PG_TEST_DIST to a local PostgreSQL 14 distribution}/usr
bin=$root/lib/postgresql/14/bin
box=$(mktemp -d /tmp/radar-rpc-exact.XXXXXX)
trap '"$bin/pg_ctl" -D "$box/db" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$box"' EXIT
"$bin/initdb" -D "$box/db" -L "$root/share/postgresql/14" -A trust --no-locale >"$box/init.log"
"$bin/pg_ctl" -D "$box/db" -o "-k $box -h ''" -l "$box/server.log" -w start
p=(psql -XqAt -v ON_ERROR_STOP=1 -h "$box" -d postgres)
"${p[@]}" -c 'create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous bool); create function auth.uid() returns uuid language sql as $$select null::uuid$$;'
for date in 20261127070436 20261127090000 20261127090001 20261127102450 20261127105630 20261201100000 20261201200000 20261201210000 20261215100500; do
 "${p[@]}" -f supabase/migrations/${date}*.sql
done
"${p[@]}" -c 'alter role service_role bypassrls; grant update on public.job_radar_preferences to service_role; grant select on auth.users to service_role; grant usage on schema auth to service_role;'
"${p[@]}" -f tests/sql/job-radar-manual-receipts-dev.sql
RADAR_RECEIPT_DEV_SOCKET="$box" python3 tests/sql/job-radar-manual-receipts-race.py
