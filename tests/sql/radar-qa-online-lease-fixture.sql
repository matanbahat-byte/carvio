-- DISPOSABLE LOCAL POSTGRES ONLY. This is not a migration. No provider or secret endpoints.
create schema radar_online_fixture;
revoke all on schema radar_online_fixture from public;
create table radar_online_fixture.state(run_id text primary key,state_hash text not null,browser_hash text not null,proof text,expires_at bigint not null,spent boolean not null default false);
create table radar_online_fixture.lease(run_id text primary key,sealed text,issued_at bigint not null,expires_at bigint not null,spent boolean not null default false);
revoke all on all tables in schema radar_online_fixture from public;
-- All takes filter by exact run, live interval and a still-unspent row; a consume clears ciphertext.
create function radar_online_fixture.take_state(r text,s text,b text,n bigint)
returns table(run_id text,state_hash text,browser_hash text,proof text,expires_at bigint)
language sql set search_path='' as $$
 with permitted as materialized (select q.run_id,q.state_hash,q.browser_hash,q.proof,q.expires_at from radar_online_fixture.state q where q.run_id=r and q.state_hash=s and q.browser_hash=b and not q.spent and q.expires_at>n for update),
 spent as (update radar_online_fixture.state q set spent=true,proof=null from permitted p where q.run_id=p.run_id and not q.spent returning p.*)
 select * from spent;
$$;
create function radar_online_fixture.take_lease(r text,n bigint)
returns table(run_id text,sealed text,issued_at bigint,expires_at bigint)
language sql set search_path='' as $$
 with permitted as materialized (select q.run_id,q.sealed,q.issued_at,q.expires_at from radar_online_fixture.lease q where q.run_id=r and not q.spent and q.issued_at<=n and q.expires_at>n for update),
 spent as (update radar_online_fixture.lease q set spent=true,sealed=null from permitted p where q.run_id=p.run_id and not q.spent returning p.*)
 select * from spent;
$$;
revoke all on all functions in schema radar_online_fixture from public;
