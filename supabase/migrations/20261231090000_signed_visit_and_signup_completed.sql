-- #191 follow-up: measure signup completion and the signed-in return (D1/D7).
--
-- Two things could not be seen before this: whether a visitor who started a signup finished it,
-- and whether an account comes back in the days after. Guest collection stops the moment a
-- session exists, so neither could be counted from the guest stream.
--
-- Both new rows are written by the server inside the collector, never sent by a client:
--   * signup_completed - one row per visitor, written on the identify call that links the visitor
--     to an account created after its first visit (the same condition that already sets
--     visitors.signup_conversion). Repeat identify calls collapse onto one deterministic id.
--   * signed_visit     - one row per visitor per UTC day, written by an authenticated page load.
--     Day-level only: no URL, no query, no page path, no duration, no email.
-- Neither name is added to the client allowlist in lib/guest-analytics.ts, so a browser cannot
-- submit them.
--
-- The action list, the identity guard and the two inserts are the only changes to the function;
-- everything else is the production definition verbatim.
-- Deploy order: this migration first, then the app build that calls the signed_visit action.
-- The app change is inert until the function accepts the action.
-- Rollback, in this order and in one transaction:
--   1. delete from carvio_telemetry.events where event_name in ('signup_completed','signed_visit');
--   2. recreate the constraint with the fifteen names from 20261229030000_funnel_event_allowlist.sql;
--   3. CREATE OR REPLACE the function with that migration's definition.
--   The app change is inert without the function, because it only sends the signed_visit action.

begin;

alter table carvio_telemetry.events drop constraint if exists allowed_guest_events;
alter table carvio_telemetry.events add constraint allowed_guest_events check (event_name in (
  'guest_visit','search_submitted','search_opened_by_source','return_visit','search_return_observed',
  'job_link_pasted','job_link_review_started','opportunity_saved','first_meaningful_action',
  'career_tool_opened','landing_cta_clicked',
  'job_opened','signup_cta_viewed','signup_cta_clicked','signup_started',
  'signup_completed','signed_visit'
));

CREATE OR REPLACE FUNCTION carvio_telemetry.collect(p_key text, p_guest uuid, p_action text, p_events jsonb, p_ip text, p_test boolean, p_expected uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
    declare actor uuid := auth.uid(); visitor carvio_telemetry.visitors%rowtype; e jsonb;
     amount integer; max_requests integer; limit_key text; requests integer; added integer:=0;
      minute_at timestamptz:=date_trunc('minute',now()); was_return boolean; row_id uuid;
      begin
       if length(p_key)<40 or not exists(select 1 from carvio_telemetry.config where name='gateway' and secret_hash=encode(extensions.digest(p_key,'sha256'),'hex')) then
         raise insufficient_privilege using message='Telemetry gateway required';
          end if;
           if p_action not in ('bootstrap','events','identify','signed_visit') or p_guest is null or p_ip !~ '^[a-f0-9]{64}$'
             or jsonb_typeof(p_events)<>'array' or jsonb_array_length(p_events)>10 then raise invalid_parameter_value; end if;
              -- Shared database counters: cannot be bypassed by selecting another serverless instance.
               foreach limit_key in array array['global','ip:'||p_ip,'visitor:'||p_guest::text] loop
                 max_requests:=case when limit_key='global' then 600 when limit_key like 'ip:%' then 120 else 60 end;
                   insert into carvio_telemetry.limits values(limit_key,minute_at,1)
                     on conflict(bucket) do update set used=case when carvio_telemetry.limits.window_at=minute_at then carvio_telemetry.limits.used+1 else 1 end,window_at=minute_at returning used into requests;
                       if requests>max_requests then return jsonb_build_object('limited',true); end if;
                        end loop;
                         delete from carvio_telemetry.limits where window_at<now()-interval '1 hour';
                          -- Bounded cleanup; no raw IP, UA, URL, query, email or CV text is stored.
                           delete from carvio_telemetry.events where id in(select id from carvio_telemetry.events where created_at<now()-interval '90 days' limit 100);
                            delete from carvio_telemetry.visitors where id in(select id from carvio_telemetry.visitors where last_seen<now()-interval '180 days' limit 20);
                             insert into carvio_telemetry.visitors(id,is_test) values(p_guest,p_test) on conflict do nothing;
                              select * into visitor from carvio_telemetry.visitors where id=p_guest for update;
                               if visitor.is_test<>p_test then return jsonb_build_object('rotate',true); end if;
                                if visitor.user_id is not null and visitor.user_id is distinct from actor then return jsonb_build_object('rotate',true); end if;
                                 if p_action in ('identify','signed_visit') and (actor is null or actor is distinct from p_expected) then raise insufficient_privilege using message='Verified identity required'; end if;
                                  foreach e in array array(select value from jsonb_array_elements(p_events)) loop
                                    -- Defense in depth behind the server validator, not an arbitrary JSON ingestion function.
                                      if e->>'id' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
                                         or e->>'eventName' not in ('guest_visit','search_submitted','search_opened_by_source','return_visit','search_return_observed','job_link_pasted','job_link_review_started','opportunity_saved','first_meaningful_action','career_tool_opened','landing_cta_clicked','job_opened','signup_cta_viewed','signup_cta_clicked','signup_started')
                                            or (e->>'eventName'='search_opened_by_source' and coalesce(e->>'sourceType','') not in ('linkedin','indeed','google','company','company-careers')) then raise invalid_parameter_value; end if;
                                              if e->>'eventName'='return_visit' then continue; end if; -- Returns are determined by server time, never by client claims.
                                                row_id:=(e->>'id')::uuid;
                                                  if exists(select 1 from carvio_telemetry.events where id=row_id) then continue; end if;
                                                    if e->>'eventName'='guest_visit' then
                                                       if visitor.last_visit is not null and visitor.last_seen>now()-interval '30 minutes' then continue; end if;
                                                          was_return:=visitor.last_visit is not null;
                                                             update carvio_telemetry.visitors set last_visit=now() where id=p_guest;
                                                                visitor.last_visit:=now();
                                                                   if was_return then insert into carvio_telemetry.events(id,visitor_id,event_name) values(md5(row_id::text||':return')::uuid,p_guest,'return_visit') on conflict do nothing; end if;
                                                                     end if;
                                                                       insert into carvio_telemetry.events(id,visitor_id,event_name,source_type,method,elapsed_seconds)
                                                                          values(row_id,p_guest,e->>'eventName',case when e->>'eventName'='search_opened_by_source' then e->>'sourceType' end,e->>'method',(e->>'elapsedSeconds')::integer) on conflict do nothing;
                                                                            get diagnostics amount=row_count; added:=added+amount;
                                                                             end loop;
                                                                              if p_action<>'bootstrap' then update carvio_telemetry.visitors set last_seen=now() where id=p_guest; end if;
                                                                               if p_action='identify' then
                                                                                 begin
                                                                                   update carvio_telemetry.visitors set user_id=actor,linked_at=coalesce(linked_at,now()),
                                                                                      signup_conversion=case when user_id is null then exists(select 1 from auth.users u where u.id=actor and u.created_at>=visitor.first_seen)
                                                                                          and exists(select 1 from carvio_telemetry.events where visitor_id=p_guest)
                                                                                              and not exists(select 1 from carvio_telemetry.visitors v where v.user_id=actor and v.signup_conversion and v.id<>p_guest) else signup_conversion end
                                                                                                 where id=p_guest and (user_id is null or user_id=actor);
                                                                                                   exception when unique_violation then
                                                                                                      update carvio_telemetry.visitors set user_id=actor,linked_at=coalesce(linked_at,now()),signup_conversion=false where id=p_guest and user_id is null;
                                                                                                        end;
                                                                                                         end if;
                                                                                                          -- #191 follow-up: the two rows below are written by the server, never sent by a
                                                                                                          -- client. signup_completed is one row per visitor, on the identify call that links it
                                                                                                          -- to an account created after its first visit; signed_visit is one row per visitor per
                                                                                                          -- UTC day, so repeat page loads collapse onto the same id.
                                                                                                          if p_action='identify' then
                                                                                                            insert into carvio_telemetry.events(id,visitor_id,event_name)
                                                                                                              select md5(p_guest::text||':signup_completed')::uuid,p_guest,'signup_completed'
                                                                                                                where exists(select 1 from carvio_telemetry.visitors v where v.id=p_guest and v.user_id=actor and v.signup_conversion)
                                                                                                                on conflict do nothing;
                                                                                                          end if;
                                                                                                          if p_action='signed_visit' then
                                                                                                            begin
                                                                                                              update carvio_telemetry.visitors set user_id=actor,linked_at=coalesce(linked_at,now())
                                                                                                                where id=p_guest and user_id is null;
                                                                                                            exception when unique_violation then
                                                                                                              null;
                                                                                                            end;
                                                                                                            insert into carvio_telemetry.events(id,visitor_id,event_name)
                                                                                                              values(md5(p_guest::text||':signed_visit:'||to_char(now() at time zone 'UTC','YYYY-MM-DD'))::uuid,p_guest,'signed_visit')
                                                                                                              on conflict do nothing;
                                                                                                          end if;
                                                                                                          return jsonb_build_object('accepted',added);
                                                                                                          end $function$;

commit;
