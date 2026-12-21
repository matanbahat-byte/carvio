-- REVIEW / LOCAL QA ONLY: never execute against hosted state without separate setup approval.
-- Applies no test configuration or credential. During approved setup an operator must bind exactly
-- one row for the reviewed run, exact dev user and absolute times. No public/user-facing grants.
begin;
create schema radar_qa_live_oauth;
revoke all on schema radar_qa_live_oauth from public,anon,authenticated,service_role;
create table radar_qa_live_oauth.run (run_id text primary key check(run_id~'^[a-z0-9][a-z0-9-]{11,63}$'),qa_user_id uuid not null,setup_open timestamptz not null,setup_close timestamptz not null,tick timestamptz not null,stop timestamptz not null,
 check(setup_open<setup_close and setup_close<=tick and tick-setup_open<=interval '25 min' and stop>tick and stop-tick<=interval '3 min'),
 check(date_trunc('minute',tick)=tick and (tick at time zone 'Asia/Jerusalem')::time>=time '09:00' and (stop at time zone 'Asia/Jerusalem')::time<=time '10:30' and (tick at time zone 'Asia/Jerusalem')::date=(stop at time zone 'Asia/Jerusalem')::date));
create unique index qa_online_single_run on radar_qa_live_oauth.run ((true));
create table radar_qa_live_oauth.state(run_id text primary key references radar_qa_live_oauth.run,state_hash text not null,browser_hash text not null,proof text,expires_at bigint not null,spent boolean not null default false);
create table radar_qa_live_oauth.lease(run_id text primary key references radar_qa_live_oauth.run,sealed text,issued_at bigint not null,expires_at bigint not null,spent boolean not null default false);
create table radar_qa_live_oauth.catalog_once(run_id text primary key references radar_qa_live_oauth.run);
create table radar_qa_live_oauth.catalog_ownership(run_id text not null references radar_qa_live_oauth.catalog_once,listing_id text not null,inserted_snapshot jsonb not null,primary key(run_id,listing_id));
revoke all on all tables in schema radar_qa_live_oauth from public,anon,authenticated,service_role;

create function public.radar_qa_online_put_state(p_run text,p_state text,p_browser text,p_proof text,p_expiry bigint)
returns boolean language sql security definer set search_path='' as $$
 with wrote as (insert into radar_qa_live_oauth.state(run_id,state_hash,browser_hash,proof,expires_at)
 select r.run_id,p_state,p_browser,p_proof,p_expiry from radar_qa_live_oauth.run r
 where r.run_id=p_run and clock_timestamp()>=r.setup_open and clock_timestamp()<r.setup_close
 and to_timestamp(p_expiry::double precision/1000)>clock_timestamp() and to_timestamp(p_expiry::double precision/1000)<=r.setup_close
 and p_state~'^[a-f0-9]{64}$' and p_browser~'^[a-f0-9]{64}$' and octet_length(p_proof) between 16 and 4096
 on conflict do nothing returning 1) select exists(select 1 from wrote);
$$;

create function public.radar_qa_online_take_state(p_run text,p_state text,p_browser text)
returns table(run_id text,state_hash text,browser_hash text,proof text,expires_at bigint)
language sql security definer set search_path='' as $$
 with eligible as materialized (select q.run_id,q.state_hash,q.browser_hash,q.proof,q.expires_at
 from radar_qa_live_oauth.state q join radar_qa_live_oauth.run r using(run_id)
 where q.run_id=p_run and q.state_hash=p_state and q.browser_hash=p_browser and not q.spent
 and clock_timestamp()>=r.setup_open and clock_timestamp()<r.setup_close and to_timestamp(q.expires_at::double precision/1000)>clock_timestamp() for update of q),
 spent as (update radar_qa_live_oauth.state q set spent=true,proof=null from eligible x where q.run_id=x.run_id and not q.spent and to_timestamp(q.expires_at::double precision/1000)>clock_timestamp() returning x.*)
 select * from spent;
$$;

create function public.radar_qa_online_put_lease(p_run text,p_sealed text,p_issued bigint,p_expiry bigint)
returns boolean language sql security definer set search_path='' as $$
 with wrote as (insert into radar_qa_live_oauth.lease(run_id,sealed,issued_at,expires_at)
 select r.run_id,p_sealed,p_issued,p_expiry from radar_qa_live_oauth.run r
 where r.run_id=p_run and clock_timestamp()>=r.setup_open and clock_timestamp()<r.setup_close
 and to_timestamp(p_issued::double precision/1000)>=r.setup_open and to_timestamp(p_issued::double precision/1000)<=clock_timestamp()
 and to_timestamp(p_expiry::double precision/1000)=r.stop and octet_length(p_sealed) between 16 and 16384
 and exists(select 1 from radar_qa_live_oauth.state q where q.run_id=r.run_id and q.spent and q.proof is null)
 on conflict do nothing returning 1) select exists(select 1 from wrote);
$$;

create function public.radar_qa_online_take_lease(p_run text)
returns table(run_id text,sealed text,issued_at bigint,expires_at bigint)
language sql security definer set search_path='' as $$
 with eligible as materialized(select q.run_id,q.sealed,q.issued_at,q.expires_at
 from radar_qa_live_oauth.lease q join radar_qa_live_oauth.run r using(run_id)
 where q.run_id=p_run and not q.spent and clock_timestamp()>=r.tick and clock_timestamp()<r.stop and to_timestamp(q.expires_at::double precision/1000)>clock_timestamp() for update of q),
 spent as (update radar_qa_live_oauth.lease q set spent=true,sealed=null from eligible x where q.run_id=x.run_id and not q.spent and to_timestamp(q.expires_at::double precision/1000)>clock_timestamp() returning x.*)
 select * from spent;
$$;

create function public.radar_qa_online_insert_catalog(p_run text,p_dispatch uuid,p_records jsonb)
returns integer language plpgsql security definer set search_path='' as $$
declare inserted integer;
begin
 if jsonb_typeof(p_records) is distinct from 'array' or jsonb_array_length(p_records)<>3
 or not exists(select 1 from radar_qa_live_oauth.run r join public.job_radar_dispatches d on d.user_id=r.qa_user_id
 where r.run_id=p_run and d.id=p_dispatch and d.state='prepared' and d.mode='live' and d.slot_date=(r.tick at time zone 'Asia/Jerusalem')::date and clock_timestamp()>=r.tick and clock_timestamp()<r.stop
 and exists(select 1 from radar_qa_live_oauth.lease q where q.run_id=r.run_id and q.spent and q.sealed is null))
 then raise exception using message='qa_catalog_scope_refused'; end if;
 if exists(select 1 from jsonb_to_recordset(p_records) as x(id text,source_id text,provider text)
 where not exists(select 1 from public.job_radar_reservations j where j.dispatch_id=p_dispatch and j.job_id=x.source_id and j.mode='live'))
 then raise exception using message='qa_catalog_not_reserved'; end if;
 insert into radar_qa_live_oauth.catalog_once(run_id) values(p_run); -- no replay with a different group
 -- This is deliberately INSERT, never upsert. Any present ID/source, including a racing insert,
 -- aborts the whole statement/transaction, leaving existing rows byte-for-byte unchanged.
 with wrote as (insert into public.job_radar_listings(id,source_id,title,company,location,source_url,provider,posted_at,expires_at,is_active)
 select x.id,x.source_id,x.title,x.company,x.location,x.source_url,x.provider,x.posted_at,x.expires_at,x.is_active
 from jsonb_to_recordset(p_records) as x(id text,source_id text,title text,company text,location text,source_url text,provider text,posted_at timestamptz,expires_at timestamptz,is_active boolean) returning *),
 own as (insert into radar_qa_live_oauth.catalog_ownership select p_run,w.id,to_jsonb(w) from wrote w returning 1)
 select count(*)::integer into inserted from own;
 if inserted<>3 then raise exception using message='qa_catalog_count_refused'; end if;
 return inserted;
end $$;

revoke all on function public.radar_qa_online_put_state(text,text,text,text,bigint),public.radar_qa_online_take_state(text,text,text),public.radar_qa_online_put_lease(text,text,bigint,bigint),public.radar_qa_online_take_lease(text),public.radar_qa_online_insert_catalog(text,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.radar_qa_online_put_state(text,text,text,text,bigint),public.radar_qa_online_take_state(text,text,text),public.radar_qa_online_put_lease(text,text,bigint,bigint),public.radar_qa_online_take_lease(text),public.radar_qa_online_insert_catalog(text,uuid,jsonb) to service_role;

-- Admin-only cleanup helper. Independent transaction/approval; not exposed as RPC.
create function radar_qa_live_oauth.remove_owned_catalog(p_run text)
returns integer language plpgsql security invoker set search_path='' as $$
declare removed integer;
begin
 perform l.id from public.job_radar_listings l join radar_qa_live_oauth.catalog_ownership o on o.listing_id=l.id where o.run_id=p_run for update of l;
 if exists(select 1 from public.job_radar_listings l join radar_qa_live_oauth.catalog_ownership o on o.listing_id=l.id where o.run_id=p_run and to_jsonb(l) is distinct from o.inserted_snapshot)
 or exists(select 1 from radar_qa_live_oauth.catalog_ownership o join radar_qa_live_oauth.run r using(run_id) join public.job_radar_attribution_links a on a.listing_id=o.listing_id where o.run_id=p_run and a.user_id is distinct from r.qa_user_id)
 or exists(select 1 from radar_qa_live_oauth.catalog_ownership o join radar_qa_live_oauth.run r using(run_id) join public.job_radar_action_events e on e.listing_id=o.listing_id join public.job_radar_dispatches d on d.id=e.dispatch_id where o.run_id=p_run and d.user_id is distinct from r.qa_user_id)
 then raise exception using message='qa_catalog_cleanup_conflict'; end if;
 delete from public.job_radar_listings l using radar_qa_live_oauth.catalog_ownership o where o.run_id=p_run and o.listing_id=l.id and to_jsonb(l)=o.inserted_snapshot;
 get diagnostics removed=row_count;
 return removed;
end $$;
revoke all on function radar_qa_live_oauth.remove_owned_catalog(text) from public,anon,authenticated,service_role;
commit;
